"""Nationality crosswalk: published nationality names -> ISO3 country codes.

Source of truth is Postgres (``nationality_crosswalk``).
``data/people/reference/nationality_crosswalk.csv`` is the People agent's
connector pin; this module validates and loads it. The People agent still owns
the CSV. This module only moves it to the cloud and serves it.

A nationality is the citizenship a person holds. The crosswalk attaches a
country name and code so a view can label and join series. It never makes a
nationality a place of origin, so every row says
``same_name_different_measure = true``.

Usage:
  uv run python -m britain_exchange.nationality_crosswalk           # validate + load
  uv run python -m britain_exchange.nationality_crosswalk --check   # validate only
"""

from __future__ import annotations

import argparse
import csv
import re
import threading
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

from britain_exchange.db import REPO_ROOT, apply_migrations, close_pool, connect
from britain_exchange.store import using_postgres

CROSSWALK_PATH = REPO_ROOT / "data" / "people" / "reference" / "nationality_crosswalk.csv"

_SOURCES: frozenset[str] = frozenset({"ltim", "home_office"})
_ISO3 = re.compile(r"^[A-Z]{3}$")
_COLUMNS: tuple[str, ...] = (
    "source",
    "source_name",
    "country_name",
    "iso3",
    "census_ts012_label",
    "same_name_different_measure",
    "note",
)


@dataclass(frozen=True)
class CrosswalkRow:
    source: str
    source_name: str
    country_name: str
    iso3: str | None
    census_ts012_label: str | None
    same_name_different_measure: bool
    note: str

    def as_dict(self) -> dict[str, Any]:
        return asdict(self)


def _blank_to_none(value: str | None) -> str | None:
    """CSV has no NULL, so a blank cell means 'no value'. Store NULL, never ''."""
    text = (value or "").strip()
    return text or None


def load_crosswalk_csv(path: Path = CROSSWALK_PATH) -> list[CrosswalkRow]:
    """Read and validate the pinned CSV. Raises ValueError on the first bad row."""
    with path.open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        if tuple(reader.fieldnames or ()) != _COLUMNS:
            raise ValueError(
                f"crosswalk columns are {reader.fieldnames}, expected {list(_COLUMNS)}"
            )
        raw_rows = list(reader)

    out: list[CrosswalkRow] = []
    seen: set[tuple[str, str]] = set()
    for i, row in enumerate(raw_rows, start=2):  # line 1 is the header
        source = (row["source"] or "").strip()
        name = (row["source_name"] or "").strip()
        where = f"line {i} ({source}/{name})"
        if source not in _SOURCES:
            raise ValueError(f"{where}: bad source {source!r}")
        if not name:
            raise ValueError(f"line {i}: source_name is required")
        if (source, name) in seen:
            raise ValueError(f"{where}: duplicate (source, source_name)")
        seen.add((source, name))

        country = (row["country_name"] or "").strip()
        if not country:
            raise ValueError(f"{where}: country_name is required")

        iso3 = _blank_to_none(row["iso3"])
        if iso3 is not None and not _ISO3.match(iso3):
            raise ValueError(f"{where}: bad iso3 {iso3!r}")

        flag = (row["same_name_different_measure"] or "").strip().lower()
        if flag != "true":
            # The honesty rule is not optional: a nationality is never a place.
            raise ValueError(f"{where}: same_name_different_measure must be 'true'")

        out.append(
            CrosswalkRow(
                source=source,
                source_name=name,
                country_name=country,
                iso3=iso3,
                census_ts012_label=_blank_to_none(row["census_ts012_label"]),
                same_name_different_measure=True,
                note=(row["note"] or "").strip(),
            )
        )
    if not out:
        raise ValueError("crosswalk is empty")
    return out


def upsert_crosswalk(conn, rows: list[CrosswalkRow]) -> None:
    """Replace the table with the pinned set (rows removed from the CSV are deleted)."""
    conn.execute("DELETE FROM nationality_crosswalk")
    for r in rows:
        conn.execute(
            """
            INSERT INTO nationality_crosswalk (
                source, source_name, country_name, iso3, census_ts012_label,
                same_name_different_measure, note, updated_at
            ) VALUES (
                %(source)s, %(source_name)s, %(country_name)s, %(iso3)s,
                %(census_ts012_label)s, %(same_name_different_measure)s,
                %(note)s, now()
            )
            """,
            r.as_dict(),
        )


# ——— Read side (API) ———
_CACHE: dict[str, Any] = {"key": None, "rows": None}
_LOCK = threading.Lock()


def _rows_from_db() -> list[dict[str, Any]]:
    with connect() as conn:
        key = conn.execute(
            "SELECT COUNT(*) AS n, COALESCE(MAX(updated_at)::text, '') AS u "
            "FROM nationality_crosswalk"
        ).fetchone()
        key = (key["n"], key["u"])
        if _CACHE["key"] == key and _CACHE["rows"] is not None:
            return _CACHE["rows"]
        rows = conn.execute(
            """
            SELECT source, source_name, country_name, iso3, census_ts012_label,
                   same_name_different_measure, note
            FROM nationality_crosswalk
            ORDER BY source, source_name
            """
        ).fetchall()
    rows = [dict(r) for r in rows]
    with _LOCK:
        _CACHE.update(key=key, rows=rows)
    return rows


def list_crosswalk(source: str | None = None) -> list[dict[str, Any]]:
    """Crosswalk rows from Postgres when configured, else the pinned CSV (dev only)."""
    rows = _rows_from_db() if using_postgres() else [r.as_dict() for r in load_crosswalk_csv()]
    if source:
        rows = [r for r in rows if r["source"] == source]
    return rows


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="validate the CSV only")
    args = parser.parse_args()
    rows = load_crosswalk_csv()
    print(f"{len(rows)} crosswalk rows valid in {CROSSWALK_PATH.relative_to(REPO_ROOT)}")
    if args.check:
        return
    with connect() as conn:
        applied = apply_migrations(conn)
        if applied:
            print("applied migrations:", ", ".join(applied))
        upsert_crosswalk(conn, rows)
        conn.commit()
        n = conn.execute("SELECT COUNT(*) AS n FROM nationality_crosswalk").fetchone()["n"]
    close_pool()
    print(f"nationality_crosswalk now holds {n} rows")


if __name__ == "__main__":
    main()
