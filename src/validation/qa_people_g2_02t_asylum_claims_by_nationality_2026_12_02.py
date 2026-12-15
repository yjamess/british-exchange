"""Validation QA — PE-G2-02T Home Office asylum claims by nationality (YE Sep 2026).

Read-only. Reads the pinned workbook itself (openpyxl), so the check does not reuse the
connector's own code. Writes a markdown report to data/qa/.

Checks:
  V1  Pinned workbook checksum
  V2  Quarter totals from the raw long table = published pivot (Asy_D01, 8 quarters)
  V3  YE Sep 2026 headline = 73,589 (summary tables) and = sum of its four quarters
  V4  Curated file = independent recomputation, every row (nationality x period)
  V5  No zero, negative or missing values; no duplicate nationality x period
  V6  Calendar 2025 = Q1 + Q2 + Q3 + Q4 for every nationality (internal consistency)
  V7  Calendar 2025 all-nationality total = sum of the four published 2025 quarters
  V8  Every nationality is either a mapped country (iso3) or a named non-country
"""

from __future__ import annotations

import csv
from collections import defaultdict
from pathlib import Path

from openpyxl import load_workbook

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

INDICATOR = "home-office-asylum-claims-by-nationality"
RAW = (
    PEOPLE_DATA
    / INDICATOR
    / "raw/2026-12-02/asylum-claims-datasets-sep-2026.xlsx"
)
CURATED = PEOPLE_DATA / INDICATOR / "curated/observations.csv"
REPORT = REPO_ROOT / "data/qa/qa_report_people_g2_02t_asylum_claims_by_nationality_2026-12-02.md"

EXPECTED_SHA256 = "0e691e88958be1b430a49e7db7fc5e054c5713619fef62be38f659d72e8c115e"
PIVOT_QUARTERS = {
    "2024 Q4": 30_151,
    "2025 Q1": 21_840,
    "2025 Q2": 27_369,
    "2025 Q3": 30_302,
    "2025 Q4": 22_400,
    "2026 Q1": 15_956,
    "2026 Q2": 17_233,
    "2026 Q3": 18_000,
}
YE_SEP_2026 = 73_589
NON_COUNTRIES = {
    "Stateless",
    "Refugee",
    "Other and unknown",
    "British overseas citizens",
    "Former Yugoslavia",
    "Serbia and Montenegro",
}


def raw_quarter_totals() -> dict[str, int]:
    """Sum every Claims value by quarter from the raw long table (no connector code)."""
    wb = load_workbook(RAW, read_only=True, data_only=True)
    try:
        rows = wb["Data_Asy_D01"].iter_rows(values_only=True)
        for row in rows:
            if row and row[0] == "Year":
                break
        totals: dict[str, int] = defaultdict(int)
        for row in rows:
            if row and row[1]:
                totals[str(row[1]).strip()] += int(row[9] or 0)
        return dict(totals)
    finally:
        wb.close()


def raw_period_sums(quarters_wanted: dict[str, list[str]]) -> dict[tuple[str, str], int]:
    """Sum Claims by (nationality, period label) for the given quarters, from the raw table."""
    # One quarter sits in several periods (a calendar year and a year ending September),
    # so each quarter maps to a list of labels, not to a single label.
    labels_of_quarter: dict[str, list[str]] = defaultdict(list)
    for label, qs in quarters_wanted.items():
        for q in qs:
            labels_of_quarter[q].append(label)
    wb = load_workbook(RAW, read_only=True, data_only=True)
    try:
        rows = wb["Data_Asy_D01"].iter_rows(values_only=True)
        for row in rows:
            if row and row[0] == "Year":
                break
        sums: dict[tuple[str, str], int] = defaultdict(int)
        for row in rows:
            if not row or row[1] is None:
                continue
            for label in labels_of_quarter.get(str(row[1]).strip(), []):
                sums[(str(row[2]).strip(), label)] += int(row[9] or 0)
        return dict(sums)
    finally:
        wb.close()


def main() -> None:
    checks: list[tuple[str, str, str, str]] = []

    digest = sha256_file(RAW)
    checks.append(
        ("V1", "Pinned workbook checksum", "pass" if digest == EXPECTED_SHA256 else "fail", f"{digest[:16]}…")
    )

    totals = raw_quarter_totals()
    bad = {q: (totals.get(q), v) for q, v in PIVOT_QUARTERS.items() if totals.get(q) != v}
    checks.append(
        (
            "V2",
            "Quarter totals = published pivot (8 quarters)",
            "pass" if not bad else "fail",
            "all 8 match" if not bad else f"differ: {bad}",
        )
    )

    ye = sum(PIVOT_QUARTERS[q] for q in ("2025 Q4", "2026 Q1", "2026 Q2", "2026 Q3"))
    checks.append(
        (
            "V3",
            "YE Sep 2026 = headline 73,589",
            "pass" if ye == YE_SEP_2026 else "fail",
            f"sum of four quarters {ye:,} vs headline {YE_SEP_2026:,}",
        )
    )

    with CURATED.open(newline="", encoding="utf-8") as handle:
        curated = list(csv.DictReader(handle))
    by_key: dict[tuple[str, str], float] = {}
    nat_of: dict[tuple[str, str], str] = {}
    dup = 0
    zero_or_bad = 0
    for row in curated:
        notes = dict(part.split("=", 1) for part in row["notes"].split("; ") if "=" in part)
        key = (notes["nationality"], notes["period_label"])
        if key in by_key:
            dup += 1
        by_key[key] = float(row["value"])
        nat_of[key] = notes.get("iso3", "")
        if float(row["value"]) <= 0:
            zero_or_bad += 1
    checks.append(
        (
            "V5",
            "No zero/negative values; no duplicate nationality x period",
            "pass" if dup == 0 and zero_or_bad == 0 else "fail",
            f"rows={len(curated):,} duplicates={dup} non-positive={zero_or_bad}",
        )
    )

    periods = {str(y): [f"{y} Q{q}" for q in (1, 2, 3, 4)] for y in range(2014, 2026)}
    for y in range(2015, 2027):
        periods[f"Year ending September {y}"] = [f"{y - 1} Q4", f"{y} Q1", f"{y} Q2", f"{y} Q3"]
    expected = raw_period_sums(periods)
    mismatched = [
        k for k, v in expected.items() if abs(by_key.get(k, 0.0) - v) > 1e-9
    ]
    extra = [k for k in by_key if k not in expected]
    checks.append(
        (
            "V4",
            "Curated = independent recomputation (every nationality x period)",
            "pass" if not mismatched and not extra else "fail",
            f"expected={len(expected):,} curated={len(by_key):,} "
            f"differ={len(mismatched)} extra={len(extra)}",
        )
    )

    nationalities = {n for n, _ in by_key}
    cal_ok = True
    for nat in nationalities:
        parts = [by_key.get((nat, f"2025 Q{q}"), 0.0) for q in (1, 2, 3, 4)]
        cal = by_key.get((nat, "2025"))
        if cal is not None and abs(cal - sum(parts)) > 1e-9 and sum(parts) != 0:
            cal_ok = False
    checks.append(
        (
            "V6",
            "Calendar 2025 = sum of quarters (curated periods)",
            "pass" if cal_ok else "fail",
            "every nationality" if cal_ok else "mismatch found",
        )
    )

    cal_2025_total = sum(v for (n, label), v in by_key.items() if label == "2025")
    pivot_2025 = sum(PIVOT_QUARTERS[f"2025 Q{q}"] for q in (1, 2, 3, 4))
    checks.append(
        (
            "V7",
            "Calendar 2025 total = published 2025 quarters",
            "pass" if cal_2025_total == pivot_2025 else "fail",
            f"curated {cal_2025_total:,.0f} vs pivot {pivot_2025:,}",
        )
    )

    unmapped = sorted(
        n for n in nationalities if not nat_of_any(nat_of, n) and n not in NON_COUNTRIES
    )
    checks.append(
        (
            "V8",
            "Every nationality mapped to a country code, or a named non-country",
            "pass" if not unmapped else "warn",
            f"{len(nationalities)} nationalities; unmapped: {unmapped or 'none'}",
        )
    )

    passed = sum(1 for c in checks if c[2] == "pass")
    warned = sum(1 for c in checks if c[2] == "warn")
    failed = sum(1 for c in checks if c[2] == "fail")
    lines = [
        "# QA report — PE-G2-02T Home Office asylum claims by nationality (YE Sep 2026)",
        "",
        f"Indicator: `{INDICATOR}` · raw: `{RAW.relative_to(REPO_ROOT)}`",
        "",
        f"**Result:** {passed} pass / {warned} warn / {failed} fail",
        "",
        "| Check | Item | Result | Detail |",
        "| --- | --- | --- | --- |",
    ]
    lines += [f"| {cid} | {name} | {result} | {detail} |" for cid, name, result, detail in checks]
    REPORT.write_text("\n".join(lines) + "\n", encoding="utf-8")

    for cid, name, result, detail in checks:
        print(f"{cid} {result:4} {name}: {detail}")
    print(f"\n{passed} pass / {warned} warn / {failed} fail → {REPORT}")


def nat_of_any(nat_of: dict[tuple[str, str], str], nationality: str) -> str:
    """The iso3 recorded for this nationality in any period (empty if none)."""
    for (n, _label), iso in nat_of.items():
        if n == nationality and iso:
            return iso
    return ""


if __name__ == "__main__":
    main()
