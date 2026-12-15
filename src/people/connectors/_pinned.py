"""Shared helpers for People connectors that pin one published workbook.

Plain-language approach:
1. A connector declares one or more ``Pin`` records (URL, where the raw copy
   lives, expected SHA-256, official release date).
2. ``PinnedConnector.ensure_pins`` reuses the file on disk when its checksum
   matches, otherwise downloads it and refuses to continue on a mismatch.
3. ``to_number`` turns ONS cell values (numbers, ``"1,234"``, ``"[x]"``) into
   a value plus a reason code, so "not available" is never turned into zero.

Why a base class: six Households connectors repeated this pin logic. One copy
means a checksum rule fixed once is fixed everywhere.
See https://docs.python.org/3/library/dataclasses.html
"""

from __future__ import annotations

import re
import shutil
import time
from abc import ABC
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Sequence

from britain_exchange.checksum import sha256_file
from britain_exchange.connector import Connector
from britain_exchange.manifest import RawEvidence

XLSX_CONTENT_TYPE = (
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
)

_NOTE_RE = re.compile(r"\s*\[note\s*\d+\]", re.IGNORECASE)
_SYMBOL_RE = re.compile(r"^\[([a-z][a-z0-9]*)\]$", re.IGNORECASE)  # [x], [low], [u1]


@dataclass(frozen=True, slots=True)
class Pin:
    """One archived source file."""

    url: str
    raw_path: str  # relative to the indicator's data root
    sha256: str
    release_date: str  # official publication date, ISO
    content_type: str = XLSX_CONTENT_TYPE
    # Optional: reuse an already-pinned file from another People indicator
    # (same publisher file feeding several indicators — no second download).
    copy_from: Path | None = None


def clean_label(raw: object) -> str:
    """Strip ``[note n]`` markers, line breaks and indentation from a label."""
    text = str(raw or "").replace("\n", " ").replace("\xa0", " ")
    text = _NOTE_RE.sub("", text)
    return re.sub(r"\s+", " ", text).strip()


def to_number(raw: object) -> tuple[float | None, str]:
    """Return ``(value, flag)``.

    ``flag`` is ``""`` for a real number, otherwise the ONS symbol that
    explains the gap (``x`` not available, ``z`` not applicable,
    ``low`` low reliability, ``c`` confidential ...). Empty cells give ``"blank"``.
    """
    if raw is None or raw == "":
        return None, "blank"
    if isinstance(raw, (int, float)) and not isinstance(raw, bool):
        return float(raw), ""
    text = str(raw).strip()
    match = _SYMBOL_RE.match(text)
    if match:
        return None, match.group(1).lower()
    try:
        return float(text.replace(",", "")), ""
    except ValueError:
        return None, "text"


# Symbols meaning "this cell does not exist": [x] not available, [z] not
# applicable, or an empty cell. Connectors skip these cells entirely. Symbols
# such as [u] (unreliable) or [c] (confidential) mean "exists but cannot be
# shown", so those stay as ``missing`` observations.
NOT_PUBLISHED_FLAGS = frozenset({"x", "z", "blank"})

_CV_CLASSES = frozenset("abcd")


def cv_class(raw: object) -> str:
    """Return the ONS CV quality class (``a``-``d``), or ``""`` if there is none.

    Why: the CV cell holds a class letter for real estimates but an ONS
    symbol (``[z]``, ``[u]``...) when there is no estimate. A symbol is not a
    quality class, so it must never be copied into the ``cv=`` note; the
    symbol is already recorded in ``gap=``.
    """
    text = clean_label(raw).lower()
    return text if text in _CV_CLASSES else ""


class PinnedConnector(Connector, ABC):
    """Connector whose raw evidence is one or more pinned files."""

    pins: tuple[Pin, ...] = ()

    def ensure_pins(self) -> list[RawEvidence]:
        evidence: list[RawEvidence] = []
        for pin in self.pins:
            path = self.data_root / pin.raw_path
            if not path.is_file() and pin.copy_from is not None:
                if not pin.copy_from.is_file():
                    raise FileNotFoundError(
                        f"Shared pin missing: {pin.copy_from} (run its connector first)"
                    )
                path.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(pin.copy_from, path)
            if path.is_file():
                digest = sha256_file(path)
                if digest != pin.sha256:
                    raise RuntimeError(
                        f"Checksum mismatch for {path}: expected {pin.sha256}, got {digest}"
                    )
                evidence.append(
                    RawEvidence(
                        path=pin.raw_path,
                        retrieved_at=datetime.now(timezone.utc).isoformat(),
                        checksum_sha256=digest,
                        content_type=pin.content_type,
                        official_release_date=pin.release_date,
                        source_url=pin.url,
                    )
                )
                continue
            if evidence:
                time.sleep(5)  # be polite: ONS rate-limits bursts (HTTP 429)
            result = self.fetch_url(
                pin.url, pin.raw_path, official_release_date=pin.release_date
            )
            digest = sha256_file(result.path)
            if digest != pin.sha256:
                raise RuntimeError(
                    f"Downloaded checksum {digest} != expected {pin.sha256} for {pin.url}"
                )
            evidence.append(result.evidence)
        return evidence


_TRIPLET_RE = re.compile(r"^(\d{4})\s+(Estimate|CV|CI\s*\+/-)$", re.IGNORECASE)


def estimate_triplets(header: Sequence[object]) -> dict[int, dict[str, int]]:
    """Map year → column index of ``est`` / ``cv`` / ``ci`` from an ONS header row.

    Handles ``"2025 Estimate"``, ``"2025 CV"``, ``"2025 CI+/-"`` and the
    ``"CI +/-"`` spelling. Extra words after ``Estimate`` are ignored.
    """
    out: dict[int, dict[str, int]] = {}
    for idx, cell in enumerate(header):
        if not isinstance(cell, str):
            continue
        text = re.sub(r"\s+", " ", cell.replace("\n", " ")).strip()
        text = re.sub(r"^(\d{4} (?:Estimate|CV|CI ?\+/-)).*$", r"\1", text)
        match = _TRIPLET_RE.match(text)
        if not match:
            continue
        key = match.group(2).lower()
        key = "ci" if key.startswith("ci") else ("cv" if key == "cv" else "est")
        out.setdefault(int(match.group(1)), {})[key] = idx
    return out


def ons_file_url(uri: str) -> str:
    """ONS file downloads live behind ``/file?uri=`` on www.ons.gov.uk."""
    return f"https://www.ons.gov.uk/file?uri={uri}"


def raw_workbook(data_root: Path, pin: Pin) -> Path:
    return data_root / pin.raw_path


def note_get(notes: str, key: str) -> str:
    """Read ``key=value`` from a ``;``-separated notes string."""
    prefix = f"{key}="
    for part in notes.split(";"):
        chunk = part.strip()
        if chunk.startswith(prefix):
            return chunk[len(prefix) :]
    return ""


def notes_line(**fields: object) -> str:
    """Build the ``k=v; k=v`` notes string in a stable order."""
    return "; ".join(f"{k}={v}" for k, v in fields.items() if v not in (None, ""))


def require(rows: Sequence[object], what: str) -> None:
    if not rows:
        raise ValueError(f"No observations parsed for {what}")
