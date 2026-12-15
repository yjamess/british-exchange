"""Short-lived download links for big curated files held in private Supabase Storage.

Some curated files are too big to send through the API (Scotland's output areas are
1.6 million rows). They live in the private bucket ``bx-data-archive``. The browser
must never hold the service-role key, so the API asks Storage for a *signed URL*: a
link that works for a few minutes and then stops. The browser downloads straight from
Storage with that link.

Storage sign endpoint:
https://supabase.com/docs/reference/javascript/storage-from-createsignedurl
"""

from __future__ import annotations

import os
from dataclasses import dataclass

import httpx

from britain_exchange.archive_data import BUCKET, _headers, _load_index
from britain_exchange.db import load_repo_env
from britain_exchange.observation import CURATED_FIELDNAMES

SIGNED_URL_TTL_SECONDS = 300
_REQUEST_TIMEOUT_SECONDS = 15.0

# Allowlist: only these indicators have a big file the browser may fetch.
# Value = the path under data/ that the archive index knows the object by.
OUTPUT_AREA_FILES: dict[str, str] = {
    "scotland-census-households": "people/scotland-census-households/curated/output_areas.csv",
}


class StorageUnavailable(Exception):
    """The object cannot be offered right now. The message is safe to show to a caller."""


@dataclass(frozen=True, slots=True)
class StorageObject:
    """What the browser needs to fetch and check one stored file."""

    storage_key: str
    bytes: int
    sha256: str
    compression: str
    columns: tuple[str, ...]


def describe_output_areas(indicator_id: str) -> StorageObject:
    """Look the object up in the archive index (written when the file was pushed).

    Size and checksum come from the index, not from this code, so a re-push updates
    them without an API change. Columns are the shared curated-observation columns:
    the connector writes ``output_areas.csv`` with the same header as
    ``observations.csv`` (see ``write_observations_csv``).
    """
    rel = OUTPUT_AREA_FILES.get(indicator_id)
    if rel is None:
        raise KeyError(indicator_id)
    entry = _load_index().get(f"data/{rel}")
    if entry is None or entry.stored_size is None or not entry.stored_checksum_sha256:
        raise StorageUnavailable(
            f"{indicator_id} output areas are not in the archive index. "
            f"Push them with: uv run python -m britain_exchange.archive_data push data/{rel}"
        )
    return StorageObject(
        storage_key=entry.storage_key,
        bytes=entry.stored_size,
        sha256=entry.stored_checksum_sha256,
        compression=entry.compression or "none",
        columns=CURATED_FIELDNAMES,
    )


def _service_config() -> tuple[str, str]:
    """Project URL and service-role key from the environment. Raises if either is missing."""
    load_repo_env()
    url = (os.environ.get("SUPABASE_URL") or "").rstrip("/")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or ""
    if not url or not key:
        # Name the variables, never print their values.
        raise StorageUnavailable(
            "Signed downloads need SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the API server."
        )
    return url, key


def create_signed_url(storage_key: str, *, expires_in: int = SIGNED_URL_TTL_SECONDS) -> str:
    """Ask Storage for a link to a private object that expires after ``expires_in`` seconds."""
    project_url, key = _service_config()
    storage_base = f"{project_url}/storage/v1"
    try:
        response = httpx.post(
            f"{storage_base}/object/sign/{BUCKET}/{storage_key}",
            headers=_headers(key),
            json={"expiresIn": expires_in},
            timeout=_REQUEST_TIMEOUT_SECONDS,
        )
    except httpx.HTTPError as exc:
        # Only the exception class is reported: request details could carry headers.
        raise StorageUnavailable(
            f"Storage could not be reached ({exc.__class__.__name__})."
        ) from None
    if response.status_code in (400, 404):
        raise StorageUnavailable(f"Object {storage_key} was not found in Storage.")
    if response.status_code >= 400:
        raise StorageUnavailable(f"Storage refused the signing request (HTTP {response.status_code}).")
    try:
        # Storage answers {"signedURL": "/object/sign/<bucket>/<key>?token=..."}.
        signed_path = response.json()["signedURL"]
    except (ValueError, KeyError, TypeError):
        raise StorageUnavailable("Storage returned an unexpected signing response.") from None
    return f"{storage_base}{signed_path}"
