"""Write the per-indicator ``source_register.csv`` (one row per raw file).

Plain-language approach:
The agent hand-off protocol asks for "source URLs, retrieval date, checksums".
The manifest already holds that, but a flat CSV is easier to read and diff, so
each connector also writes one row per pinned file.

Why a separate small module: ``_pinned.py`` is edited by several People
orchestrators, so a new shared helper lives here instead.
See https://docs.python.org/3/library/csv.html
"""

from __future__ import annotations

import csv
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

from britain_exchange.manifest import RawEvidence

REGISTER_FIELDS: tuple[str, ...] = (
    "source_id",
    "publisher",
    "title",
    "landing_url",
    "file_url",
    "official_release_date",
    "retrieved_at",
    "raw_path",
    "sha256",
    "licence",
)


@dataclass(frozen=True, slots=True)
class SourceInfo:
    """Human facts about one raw file that ``RawEvidence`` does not carry."""

    raw_path: str  # must match ``RawEvidence.path``
    source_id: str
    title: str
    landing_url: str


def write_source_register(
    path: Path,
    *,
    publisher: str,
    licence: str,
    evidence: Sequence[RawEvidence],
    infos: Sequence[SourceInfo],
) -> Path:
    """Write one register row per evidence file; fail loudly if one is unknown."""
    by_path = {info.raw_path: info for info in infos}
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(REGISTER_FIELDS))
        writer.writeheader()
        for item in evidence:
            info = by_path[item.path]  # KeyError = a file with no description
            writer.writerow(
                {
                    "source_id": info.source_id,
                    "publisher": publisher,
                    "title": info.title,
                    "landing_url": info.landing_url,
                    "file_url": item.source_url,
                    "official_release_date": item.official_release_date,
                    "retrieved_at": item.retrieved_at,
                    "raw_path": item.path,
                    "sha256": item.checksum_sha256,
                    "licence": licence,
                }
            )
    return path
