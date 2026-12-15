"""Choose which places to keep from a Nomis Census 2021 bulk zip.

Plain language:
Each zip has one CSV per geography. Both health tables use the same cut:

- country: England, Wales, and England and Wales
- English regions (nine)
- every lower-tier local authority (331)
- English counties (24 codes starting ``E10``), which exist only on the
  upper-tier file

Skipped on purpose:

- Wales on the region file repeats the country file, so it is kept once
- an upper-tier row whose code is also a lower-tier authority (the cells
  are the same numbers; storing both would double-count that place)
- output areas, LSOAs and MSOAs (in the count zip only; the age-standardised
  zip does not publish them)

An unexpected code raises. A new code must be a decision, not a silent drop.
See https://docs.python.org/3/library/csv.html
"""

from __future__ import annotations

import csv
import zipfile
from io import StringIO
from pathlib import Path

# file suffix inside the zip → the role used to decide keep / skip
_MEMBERS: tuple[tuple[str, str], ...] = (
    ("ctry", "country"),
    ("rgn", "region"),
    ("utla", "utla"),
    ("ltla", "la"),
)

# How many places we expect to keep. Same four files for TS037 and TS038.
EXPECTED_KEPT: dict[str, int] = {
    "country": 3,
    "region": 9,
    "utla": 24,
    "la": 331,
}

_COUNTRY_CODES = frozenset({"K04000001", "E92000001", "W92000004"})
_LTLA_PREFIXES = ("E06", "E07", "E08", "E09", "W06")
# Upper-tier codes that are the same authority as a lower-tier row.
_UTLA_SAME_AS_LTLA = ("E06", "E08", "E09", "W06")


def geo_level_for(file_role: str, code: str) -> str | None:
    """Return the stored ``geo_level``, or ``None`` when the row is a duplicate.

    Raises ``ValueError`` for a code this file is not supposed to contain.
    """
    if file_role == "country":
        if code not in _COUNTRY_CODES:
            raise ValueError(f"Unexpected country code {code}")
        return "country"
    if file_role == "region":
        if code == "W92000004":
            return None
        if not code.startswith("E12"):
            raise ValueError(f"Unexpected region code {code}")
        return "region"
    if file_role == "utla":
        if code.startswith("E10"):
            return "utla"
        if code.startswith(_UTLA_SAME_AS_LTLA):
            return None
        raise ValueError(f"Unexpected upper-tier code {code}")
    if file_role == "la":
        if not code.startswith(_LTLA_PREFIXES):
            raise ValueError(f"Unexpected lower-tier code {code}")
        return "la"
    raise ValueError(f"Unknown file role {file_role}")


def kept_rows(zip_path: Path, stem: str) -> list[tuple[str, dict[str, str]]]:
    """Read ``stem`` (for example ``census2021-ts037``) and return kept places.

    Each item is ``(geo_level, row)``. ``row`` is the CSV dict, unchanged.
    """
    kept: list[tuple[str, dict[str, str]]] = []
    counts = {level: 0 for level in EXPECTED_KEPT}
    with zipfile.ZipFile(zip_path) as archive:
        for suffix, file_role in _MEMBERS:
            member = f"{stem}-{suffix}.csv"
            text = archive.read(member).decode("utf-8-sig")
            for row in csv.DictReader(StringIO(text)):
                code = (row.get("geography code") or "").strip()
                if not code:
                    raise ValueError(f"{member}: row with no geography code")
                level = geo_level_for(file_role, code)
                if level is None:
                    continue
                if (row.get("date") or "").strip() != "2021":
                    raise ValueError(f"{member} {code}: date is {row.get('date')!r}, expected 2021")
                counts[level] += 1
                kept.append((level, row))
    for level, expected in EXPECTED_KEPT.items():
        got = counts[level]
        if got != expected:
            raise ValueError(f"{stem}: kept {got} {level} places, expected {expected}")
    return kept
