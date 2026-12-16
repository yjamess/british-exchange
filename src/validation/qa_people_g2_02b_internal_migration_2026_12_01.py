"""Validation QA — People PE-G2-02B internal migration E&W.

Read-only: checksum + sample vs ONS IM2025-T1/T5. Does not edit People data.
"""

from __future__ import annotations

import csv
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

from openpyxl import load_workbook

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT


@dataclass(frozen=True)
class Row:
    geography_code: str
    value: float | None
    notes: str
    period_start: str
    period_end: str


def load_curated(path: Path) -> list[Row]:
    with path.open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        out: list[Row] = []
        for raw in reader:
            text = (raw.get("value") or "").strip()
            value = float(text) if text else None
            out.append(
                Row(
                    geography_code=raw["geography_code"],
                    value=value,
                    notes=raw.get("notes") or "",
                    period_start=raw["period_start"],
                    period_end=raw["period_end"],
                )
            )
        return out

INDICATOR = "internal-migration-england-wales"
EXPECTED_CHECKSUM = (
    "f3249f85fb995b49d9c8eb2a9fbf37cd251b5f63a103f2d9d8792fa0beafb698"
)
RAW = (
    PEOPLE_DATA
    / INDICATOR
    / "raw/2026-12-01/internalmigration2025tables.xlsx"
)
CURATED = PEOPLE_DATA / INDICATOR / "curated/observations.csv"
REPORT = REPO_ROOT / "data/qa/qa_report_people_g2_02b_internal_migration_2026-12-01.md"

# Official T1 / T5 spots (YE Jun 2025).
SPOTS = [
    ("E06000001", "net", 1370.0),  # Hartlepool T1
    ("E06000002", "net", -3630.0),  # Middlesbrough
    ("E12000007", "net", -131961.0),  # London T5
    ("W92000004", "net", 4875.0),  # Wales
    ("K04000001", "net", -5946.0),  # England and Wales
]


def _kind(notes: str) -> str:
    for part in notes.split(";"):
        chunk = part.strip()
        if chunk.startswith("kind="):
            return chunk.split("=", 1)[1]
    return ""


def _level(notes: str) -> str:
    for part in notes.split(";"):
        chunk = part.strip()
        if chunk.startswith("geo_level="):
            return chunk.split("=", 1)[1]
    return ""


def main() -> None:
    rows: list[tuple[str, str, str, str]] = []

    digest = sha256_file(RAW)
    rows.append(
        (
            "V1",
            "Raw checksum",
            "pass" if digest == EXPECTED_CHECKSUM else "fail",
            f"{digest[:16]}…",
        )
    )

    obs = load_curated(CURATED)
    rows.append(
        (
            "V2",
            "Row count",
            "pass" if len(obs) == 987 else "fail",
            f"{len(obs)} (expect 318 LA × 3 + 11 region/country × 3 = 987)",
        )
    )

    by_key = {(o.geography_code, _kind(o.notes)): o for o in obs}
    spot_ok = True
    for code, kind, expected in SPOTS:
        got = by_key.get((code, kind))
        if got is None or got.value != expected:
            spot_ok = False
            rows.append(
                (
                    "V3",
                    f"Spot {code} {kind}",
                    "fail",
                    f"got {None if got is None else got.value}, expected {expected}",
                )
            )
    if spot_ok:
        rows.append(("V3", "Headline spots vs T1/T5", "pass", "5/5 match"))

    geos = {o.geography_code for o in obs}
    uk = any(c.startswith("K02") for c in geos)
    rows.append(
        (
            "V4",
            "No UK K02 geography",
            "pass" if not uk else "fail",
            f"geographies={len(geos)}",
        )
    )

    levels = Counter(_level(o.notes) for o in obs)
    rows.append(
        (
            "V5",
            "geo_level coverage",
            "pass"
            if levels.get("la") == 954 and levels.get("region") == 30 and levels.get("country") == 3
            else "warn",
            str(dict(levels)),
        )
    )

    boundary = all("boundary_version=LAD23" in o.notes for o in obs)
    rows.append(
        (
            "V6",
            "boundary_version=LAD23 on every row",
            "pass" if boundary else "fail",
            "",
        )
    )

    periods = {(o.period_start, o.period_end) for o in obs}
    rows.append(
        (
            "V7",
            "Single YE Jun 2025 window",
            "pass" if periods == {("2024-07-01", "2025-06-30")} else "fail",
            str(periods),
        )
    )

    # Re-read T1 Hartlepool from workbook independently.
    wb = load_workbook(RAW, read_only=True, data_only=True)
    try:
        ws = wb["IM2025-T1"]
        hart = None
        for row in ws.iter_rows(min_row=9, max_row=12, values_only=True):
            if row and str(row[0]).strip() == "E06000001":
                hart = float(row[4])
                break
    finally:
        wb.close()
    curated_hart = by_key[("E06000001", "net")].value
    rows.append(
        (
            "V8",
            "Independent T1 Hartlepool net",
            "pass" if hart == curated_hart == 1370.0 else "fail",
            f"sheet={hart} curated={curated_hart}",
        )
    )

    passes = sum(1 for r in rows if r[2] == "pass")
    warns = sum(1 for r in rows if r[2] == "warn")
    fails = sum(1 for r in rows if r[2] == "fail")

    lines = [
        "# QA report — 2026-12-01",
        "",
        "**Owner:** Validation (read-only)",
        "**Package:** People PE-G2-02B internal migration E&W",
        "**Script:** `validation.qa_people_g2_02b_internal_migration_2026_12_01`",
        "",
        "## Scope",
        f"- People file: `{INDICATOR}`",
        f"- Raw: `{RAW.relative_to(REPO_ROOT)}`",
        "",
        "## Checks",
        "| ID | Check | Result | Notes |",
        "|----|-------|--------|-------|",
    ]
    for cid, check, result, notes in rows:
        lines.append(f"| {cid} | {check} | {result} | {notes} |")
    lines.extend(
        [
            "",
            "## Summary",
            f"- **{passes} pass / {warns} warn / {fails} fail**",
            f"- Blockers: {'none' if fails == 0 else 'see fails'}",
            "- Ready: "
            + (
                "recommended"
                if fails == 0
                else "not until fails cleared"
            ),
            "",
        ]
    )
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text("\n".join(lines), encoding="utf-8")
    print(f"{passes} pass / {warns} warn / {fails} fail → {REPORT}")
    if fails:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
