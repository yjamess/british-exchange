"""Paging past the 10,000-row cap, and `status_note` on the indicator detail route.

The live tests read the real Supabase Postgres; they skip when DATABASE_URL is not set.
"""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from britain_exchange.api import MAX_PAGE_SIZE, _page, app
from britain_exchange.db import load_repo_env
from britain_exchange.store import using_postgres

client = TestClient(app)

load_repo_env()
needs_postgres = pytest.mark.skipif(not using_postgres(), reason="DATABASE_URL is not set")

PAGED_INDICATOR = "census-household-composition-extended"
PAGED_TOTAL = 14_413


def _identity(row: dict) -> tuple:
    """What makes one observation different from another (the API has no row id)."""
    dims = row["dimensions"]
    return (
        row["period_start"],
        row["period_end"],
        row["geography_code"],
        tuple(sorted(dims.items())),
        row["notes"],
    )


# --- offline: the paging rule itself -------------------------------------------------


def test_page_slices_by_offset_and_limit() -> None:
    rows = [{"n": i} for i in range(10)]
    assert _page(rows, limit=3, offset=0) == rows[0:3]
    assert _page(rows, limit=3, offset=9) == rows[9:10]
    assert _page(rows, limit=3, offset=10) == []


def test_page_without_limit_runs_to_the_end() -> None:
    rows = [{"n": i} for i in range(5)]
    assert _page(rows, limit=None, offset=2) == rows[2:]
    assert _page(rows, limit=None, offset=0) == rows


@pytest.mark.parametrize("params", [{"offset": -1}, {"limit": MAX_PAGE_SIZE + 1}])
def test_bad_paging_parameters_are_rejected(params: dict) -> None:
    response = client.get("/indicators/anything/observations", params=params)
    assert response.status_code == 422


# --- live: paging a 14,413-row indicator ---------------------------------------------


@needs_postgres
def test_pages_of_10000_add_up_to_the_total_without_duplicates() -> None:
    seen: list[tuple] = []
    offset = 0
    while True:
        response = client.get(
            f"/indicators/{PAGED_INDICATOR}/observations",
            params={"limit": MAX_PAGE_SIZE, "offset": offset},
        )
        assert response.status_code == 200
        payload = response.json()
        assert payload["count"] == PAGED_TOTAL
        assert payload["offset"] == offset
        assert payload["returned"] == len(payload["observations"]) <= MAX_PAGE_SIZE
        seen.extend(_identity(row) for row in payload["observations"])
        offset += MAX_PAGE_SIZE
        if offset >= payload["count"]:
            break

    assert len(seen) == PAGED_TOTAL
    assert len(set(seen)) == PAGED_TOTAL  # no row repeated across pages


@needs_postgres
def test_offset_defaults_to_zero_and_pages_do_not_overlap() -> None:
    first = client.get(
        f"/indicators/{PAGED_INDICATOR}/observations", params={"limit": 10}
    ).json()
    second = client.get(
        f"/indicators/{PAGED_INDICATOR}/observations", params={"limit": 10, "offset": 10}
    ).json()
    assert first["offset"] == 0
    assert second["offset"] == 10
    assert not {_identity(r) for r in first["observations"]} & {
        _identity(r) for r in second["observations"]
    }


@needs_postgres
def test_omitting_limit_still_caps_at_one_page() -> None:
    """Callers that omit `limit` used to get every row. The default is now the page cap."""
    response = client.get(f"/indicators/{PAGED_INDICATOR}/observations")
    assert response.status_code == 200
    payload = response.json()
    assert payload["count"] == PAGED_TOTAL
    assert payload["offset"] == 0
    assert payload["returned"] == MAX_PAGE_SIZE
    assert len(payload["observations"]) == MAX_PAGE_SIZE


# --- live: status_note on the detail route -------------------------------------------


@needs_postgres
@pytest.mark.parametrize("indicator_id", ["scotland-census-households", "ni-census-households"])
def test_detail_route_returns_the_same_status_note_as_the_list(indicator_id: str) -> None:
    detail = client.get(f"/indicators/{indicator_id}")
    assert detail.status_code == 200
    note = detail.json()["status_note"]
    assert isinstance(note, str) and note

    listed = {row["indicator_id"]: row for row in client.get("/indicators").json()}
    assert note == listed[indicator_id]["status_note"]
