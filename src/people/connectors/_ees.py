"""Shared helpers for DfE Explore education statistics connectors.

Plain-language approach:
1. A CSV pin is one Statistics API ``/csv`` download, or a data-catalogue CSV
   when that release is not on the API. httpx unwraps gzip Content-Encoding,
   so the archived file and its SHA-256 are the plain CSV.
2. A query extract is used when the open-data CSV is millions of rows and the
   indicator is England only. The connector re-runs a version-pinned query,
   writes a sorted CSV, and refuses to continue if the SHA-256 has changed.
3. Publisher edition labels map as Provisional → provisional, and Revised or
   Final → final. Suppressed symbols stay missing; they are never zero.

See https://api.education.gov.uk/statistics/v1 and
docs/connector-contract.md.
"""

from __future__ import annotations

import csv
import hashlib
import io
from datetime import datetime, timezone
from collections.abc import Callable, Mapping, Sequence

import httpx

from britain_exchange.checksum import sha256_file
from britain_exchange.connector import Connector
from britain_exchange.manifest import RawEvidence
from britain_exchange.observation import ObservationStatus

from ._pinned import notes_line

API_ROOT = "https://api.education.gov.uk/statistics/v1"
ENGLAND_CODE = "E92000001"
ENGLAND_LABEL = "England"
CSV_TYPE = "text/csv"

_MISSING = frozenset({"", "z", "x", "na"})
_SUPPRESSED = frozenset({"c"})


def academic_year_bounds(token: str) -> tuple[str, str]:
    """Map a DfE academic-year token to 1 September–31 August.

    Accepts ``202425``, ``2024/25`` and ``2024/2025``. The end year must be
    the start year plus one when both parts are present.
    """
    text = token.strip()
    if "/" in text:
        left, right = text.split("/", 1)
        start = int(left)
        end_token = int(right)
        end_year = end_token if end_token > 100 else 2000 + end_token
        if end_year != start + 1:
            raise ValueError(f"Academic year {token!r} does not span one year")
    else:
        digits = "".join(ch for ch in text if ch.isdigit())
        if len(digits) not in {4, 6}:
            raise ValueError(f"Unexpected academic year {token!r}")
        start = int(digits[:4])
        if len(digits) == 6:
            end_yy = int(digits[4:])
            if end_yy != (start + 1) % 100:
                raise ValueError(f"Academic year {token!r} does not span one year")
    return f"{start:04d}-09-01", f"{start + 1:04d}-08-31"


def edition_status(version: str) -> ObservationStatus:
    """Map a DfE ``version`` cell onto the Exchange observation status.

    Provisional editions stay provisional (drawn dotted). Revised and Final
    editions are final: Revised means the publisher has replaced the
    provisional figure, not that the figure is still provisional.
    """
    key = version.strip().lower()
    if key == "provisional":
        return "provisional"
    if key in {"revised", "final"}:
        return "final"
    raise ValueError(f"Unexpected DfE edition {version!r}")


def published_number(raw: object) -> tuple[float | None, ObservationStatus | None]:
    """Read one DfE cell.

    Returns ``(number, None)`` for a real figure (the caller sets provisional
    or final from the edition). Returns ``(None, "missing")`` for ``z`` / ``x``
    / blank, and ``(None, "suppressed")`` for ``c``. Any other token raises.
    """
    if raw is None:
        return None, "missing"
    text = str(raw).strip()
    key = text.lower()
    if key in _MISSING:
        return None, "missing"
    if key in _SUPPRESSED:
        return None, "suppressed"
    try:
        return float(text.replace(",", "")), None
    except ValueError as exc:
        raise ValueError(f"Unexpected DfE cell {raw!r}") from exc


def require_unique(rows: Sequence[Observation], what: str) -> None:
    """Fail if two observations share period, geography and notes."""
    if not rows:
        raise ValueError(f"No observations parsed for {what}")
    seen: set[tuple[str, str, str]] = set()
    for obs in rows:
        key = (obs.period_start, obs.geography_code, obs.notes)
        if key in seen:
            raise ValueError(f"Duplicate observation for {what}: {key}")
        seen.add(key)


def query_results(
    dataset_id: str,
    version: str,
    body: Mapping[str, object],
    *,
    timeout_s: float = 180.0,
) -> list[dict]:
    """POST a version-pinned data-set query and return every page of results."""
    url = f"{API_ROOT}/data-sets/{dataset_id}/query?dataSetVersion={version}"
    page = 1
    page_size = int(body.get("pageSize", 1000))  # type: ignore[arg-type]
    collected: list[dict] = []
    with httpx.Client(timeout=timeout_s, follow_redirects=True) as client:
        while True:
            payload = {**body, "page": page, "pageSize": page_size, "debug": False}
            response = client.post(url, json=payload)
            response.raise_for_status()
            data = response.json()
            warnings = data.get("warnings") or []
            if warnings:
                raise RuntimeError(f"DfE query warnings for {dataset_id}: {warnings}")
            collected.extend(data["results"])
            paging = data["paging"]
            if page >= paging["totalPages"]:
                break
            page += 1
    return collected


def table_csv(fieldnames: Sequence[str], rows: Sequence[Mapping[str, object]]) -> bytes:
    """Stable UTF-8 CSV: header order fixed, ``\\n`` line endings, sorted by caller."""
    buffer = io.StringIO(newline="")
    writer = csv.DictWriter(buffer, fieldnames=list(fieldnames), lineterminator="\n")
    writer.writeheader()
    for row in rows:
        writer.writerow({key: row[key] for key in fieldnames})
    return buffer.getvalue().encode("utf-8")


def evidence_for_pin(
    connector: Connector,
    *,
    relative_path: str,
    expected_sha256: str,
    release_date: str,
    source_url: str,
) -> RawEvidence | None:
    """Return evidence when the pinned file is already on disk and matches."""
    path = connector.data_root / relative_path
    if not path.is_file():
        return None
    digest = sha256_file(path)
    if digest != expected_sha256:
        raise RuntimeError(
            f"Checksum mismatch for {path}: expected {expected_sha256}, got {digest}"
        )
    return RawEvidence(
        path=relative_path,
        retrieved_at=datetime.now(timezone.utc).isoformat(),
        checksum_sha256=digest,
        content_type=CSV_TYPE,
        official_release_date=release_date,
        source_url=source_url,
    )


def pin_extract(
    connector: Connector,
    *,
    relative_path: str,
    expected_sha256: str,
    release_date: str,
    source_url: str,
    build: Callable[[], bytes],
) -> RawEvidence:
    """Reuse a national extract, or rebuild it and refuse a checksum change."""
    existing = evidence_for_pin(
        connector,
        relative_path=relative_path,
        expected_sha256=expected_sha256,
        release_date=release_date,
        source_url=source_url,
    )
    if existing is not None:
        return existing
    return pin_bytes(
        connector,
        relative_path=relative_path,
        content=build(),
        expected_sha256=expected_sha256,
        release_date=release_date,
        source_url=source_url,
    )


def pin_bytes(
    connector: Connector,
    *,
    relative_path: str,
    content: bytes,
    expected_sha256: str,
    release_date: str,
    source_url: str,
) -> RawEvidence:
    """Write ``content`` under the indicator raw folder if the SHA-256 matches."""
    digest = hashlib.sha256(content).hexdigest()
    if digest != expected_sha256:
        raise RuntimeError(
            f"Extract checksum {digest} != expected {expected_sha256} for {relative_path}"
        )
    path = connector.data_root / relative_path
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.is_file():
        on_disk = sha256_file(path)
        if on_disk != digest:
            raise RuntimeError(
                f"Checksum mismatch for {path}: expected {digest}, got {on_disk}"
            )
    else:
        path.write_bytes(content)
    return RawEvidence(
        path=relative_path,
        retrieved_at=datetime.now(timezone.utc).isoformat(),
        checksum_sha256=digest,
        content_type=CSV_TYPE,
        official_release_date=release_date,
        source_url=source_url,
    )


def ensure_csv_pin(
    connector: Connector,
    *,
    url: str,
    relative_path: str,
    expected_sha256: str,
    release_date: str,
) -> RawEvidence:
    """Reuse a pinned CSV, or download it and refuse a checksum mismatch."""
    path = connector.data_root / relative_path
    if path.is_file():
        digest = sha256_file(path)
        if digest != expected_sha256:
            raise RuntimeError(
                f"Checksum mismatch for {path}: expected {expected_sha256}, got {digest}"
            )
        return RawEvidence(
            path=relative_path,
            retrieved_at=datetime.now(timezone.utc).isoformat(),
            checksum_sha256=digest,
            content_type=CSV_TYPE,
            official_release_date=release_date,
            source_url=url,
        )
    result = connector.fetch_url(url, relative_path, official_release_date=release_date)
    digest = sha256_file(result.path)
    if digest != expected_sha256:
        raise RuntimeError(
            f"Downloaded checksum {digest} != expected {expected_sha256} for {url}"
        )
    return result.evidence


def observation_notes(**fields: object) -> str:
    return notes_line(**fields)
