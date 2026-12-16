"""Small helpers shared by the People Domain 04 (Health) connectors.

Plain-language approach:
1. ``_pinned.PinnedConnector`` already downloads a file once, checks its SHA-256
   and refuses to continue on a mismatch. We reuse it unchanged.
2. Its evidence stamps ``retrieved_at`` with "now" on every re-run, so a re-run
   would rewrite the manifest with a new time even though the file never
   changed. For raw evidence the retrieval time must be the time the file was
   really downloaded. ``HealthPinConnector`` therefore keeps a tiny
   ``retrieval_log.csv`` next to the raw files and reads the time back from it.
3. ``find_header_row`` and ``cell`` are tiny readers for ONS workbooks.

Why a new file and not an edit to ``_pinned.py``: that file is shared with the
Households domain, so this domain extends it instead of changing it.
See https://docs.python.org/3/library/csv.html and PEP 8 (naming).
"""

from __future__ import annotations

import csv
from datetime import datetime, timezone
from pathlib import Path
from typing import Sequence

from britain_exchange.manifest import RawEvidence

from ._pinned import PinnedConnector

LOG_NAME = "retrieval_log.csv"
LOG_FIELDS = ("file", "retrieved_at_utc", "http_status", "sha256", "bytes", "source_url")


def _read_log(log_path: Path) -> dict[str, dict[str, str]]:
    if not log_path.is_file():
        return {}
    with log_path.open(newline="", encoding="utf-8") as handle:
        return {row["file"]: row for row in csv.DictReader(handle)}


def _append_log(log_path: Path, row: dict[str, str]) -> None:
    is_new = not log_path.is_file()
    with log_path.open("a", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(LOG_FIELDS))
        if is_new:
            writer.writeheader()
        writer.writerow(row)


class HealthPinConnector(PinnedConnector):
    """``PinnedConnector`` whose evidence keeps the real download time."""

    def ensure_pins(self) -> list[RawEvidence]:
        evidence = super().ensure_pins()
        for item in evidence:
            raw_file = self.data_root / item.path
            log_path = raw_file.parent / LOG_NAME
            logged = _read_log(log_path).get(raw_file.name)
            if logged is None:
                # Fresh download made by this run: record it now.
                row = {
                    "file": raw_file.name,
                    "retrieved_at_utc": item.retrieved_at,
                    "http_status": str(item.http_status or ""),
                    "sha256": item.checksum_sha256,
                    "bytes": str(raw_file.stat().st_size),
                    "source_url": item.source_url,
                }
                _append_log(log_path, row)
                logged = row
            elif logged["sha256"] != item.checksum_sha256:
                raise RuntimeError(
                    f"{log_path} records {logged['sha256']} but the file hashes to "
                    f"{item.checksum_sha256}"
                )
            item.retrieved_at = logged["retrieved_at_utc"]
            item.http_status = int(logged["http_status"]) if logged["http_status"] else None
        return evidence


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def find_header_row(rows: Sequence[Sequence[object]], first_cell: str, *, start: int = 0) -> int:
    """Index of the first row at or after ``start`` whose first cell equals ``first_cell``."""
    for index in range(start, len(rows)):
        row = rows[index]
        if row and str(row[0]).strip().lower() == first_cell.lower():
            return index
    raise ValueError(f"No row starting with {first_cell!r}")


def cell(row: Sequence[object], index: int) -> object:
    """Cell ``index`` of a row, or ``None`` if the row is shorter."""
    return row[index] if index < len(row) else None
