"""GET /storage/<indicator>/output-areas hands out a signed link, never the service key."""

from __future__ import annotations

import httpx
import pytest
from fastapi.testclient import TestClient

from britain_exchange import storage_objects
from britain_exchange.api import app
from britain_exchange.observation import CURATED_FIELDNAMES

client = TestClient(app)

ROUTE = "/storage/scotland-census-households/output-areas"
FAKE_KEY = "fake-service-role-key-for-tests"
STORAGE_KEY = "people/scotland-census-households/curated/output_areas.csv.gz"
SHA256 = "c417fbdd517daae3e1d8d6299f5d0f9e7cd30445b38281f3d0984807e639eba0"


@pytest.fixture(autouse=True)
def fake_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    """Never read the real .env or call the real Storage in these tests."""
    monkeypatch.setattr(storage_objects, "load_repo_env", lambda: None)
    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", FAKE_KEY)


def _fake_post(calls: list[dict], *, status: int = 200, body: dict | None = None):
    def post(url: str, **kwargs) -> httpx.Response:
        calls.append({"url": url, **kwargs})
        return httpx.Response(
            status,
            json=body if body is not None else {"signedURL": f"/object/sign/bx-data-archive/{STORAGE_KEY}?token=abc"},
            request=httpx.Request("POST", url),
        )

    return post


def test_returns_signed_url_and_file_facts(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[dict] = []
    monkeypatch.setattr(storage_objects.httpx, "post", _fake_post(calls))

    response = client.get(ROUTE)

    assert response.status_code == 200
    payload = response.json()
    assert set(payload) == {"url", "expires_in", "sha256", "bytes", "compression", "columns"}
    assert payload["url"] == (
        f"https://example.supabase.co/storage/v1/object/sign/bx-data-archive/{STORAGE_KEY}?token=abc"
    )
    assert payload["expires_in"] == 300
    assert payload["sha256"] == SHA256
    assert payload["bytes"] == 8_510_267
    assert payload["compression"] == "gzip"
    assert payload["columns"] == list(CURATED_FIELDNAMES)
    assert response.headers["cache-control"] == "no-store"

    # One sign call, to the sign endpoint for this object, asking for 300 seconds.
    assert len(calls) == 1
    assert calls[0]["url"] == f"https://example.supabase.co/storage/v1/object/sign/bx-data-archive/{STORAGE_KEY}"
    assert calls[0]["json"] == {"expiresIn": 300}


def test_service_key_is_sent_to_storage_but_never_returned(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[dict] = []
    monkeypatch.setattr(storage_objects.httpx, "post", _fake_post(calls))

    response = client.get(ROUTE)

    assert calls[0]["headers"]["Authorization"] == f"Bearer {FAKE_KEY}"  # server to Storage only
    assert FAKE_KEY not in response.text
    assert FAKE_KEY not in str(dict(response.headers))


@pytest.mark.parametrize("missing", ["SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_URL"])
def test_503_when_credentials_are_missing(monkeypatch: pytest.MonkeyPatch, missing: str) -> None:
    monkeypatch.delenv(missing)

    response = client.get(ROUTE)

    assert response.status_code == 503
    assert "SUPABASE_SERVICE_ROLE_KEY" in response.json()["detail"]
    assert FAKE_KEY not in response.text


def test_503_when_the_object_is_missing(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[dict] = []
    monkeypatch.setattr(
        storage_objects.httpx,
        "post",
        _fake_post(calls, status=404, body={"error": "not_found", "message": "Object not found"}),
    )

    response = client.get(ROUTE)

    assert response.status_code == 503
    assert "not found in Storage" in response.json()["detail"]
    assert FAKE_KEY not in response.text


def test_503_when_storage_is_unreachable(monkeypatch: pytest.MonkeyPatch) -> None:
    def boom(url: str, **kwargs) -> httpx.Response:
        raise httpx.ConnectTimeout("timed out", request=httpx.Request("POST", url, headers=kwargs["headers"]))

    monkeypatch.setattr(storage_objects.httpx, "post", boom)

    response = client.get(ROUTE)

    assert response.status_code == 503
    assert "ConnectTimeout" in response.json()["detail"]
    assert FAKE_KEY not in response.text


def test_503_when_the_archive_index_has_no_entry(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(storage_objects, "_load_index", lambda: {})

    response = client.get(ROUTE)

    assert response.status_code == 503
    assert "archive index" in response.json()["detail"]


def test_unknown_indicator_is_404() -> None:
    assert client.get("/storage/not-an-indicator/output-areas").status_code == 404
