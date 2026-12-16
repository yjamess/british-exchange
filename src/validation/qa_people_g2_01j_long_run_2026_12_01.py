"""Validation — People PE-G2-01J population-estimate-long-run (read-only).

Re-run: ``uv run python -m validation.qa_people_g2_01j_long_run_2026_12_01``
"""

from __future__ import annotations

import csv
import re
import sys

import yaml
from openpyxl import load_workbook

from britain_exchange.checksum import sha256_file
from britain_exchange.observation import CURATED_FIELDNAMES
from britain_exchange.paths import PEOPLE_DATA, QA_DATA

INDICATOR_ID = "population-estimate-long-run"
BASE = PEOPLE_DATA / INDICATOR_ID
UKPOP = PEOPLE_DATA / "uk-population-estimate"
REPORT = QA_DATA / "qa_report_people_g2_01j_long_run_2026-12-01.md"

EXPECTED_GEOS = {
    "K02000001",
    "K03000001",
    "K04000001",
    "E92000001",
    "W92000004",
    "S92000003",
    "N92000002",
}
EXPECTED_COUNTS = {
    "K02000001": 157,
    "K03000001": 89,
    "K04000001": 188,
    "E92000001": 55,
    "W92000004": 55,
    "S92000003": 154,
    "N92000002": 114,
}
SPOTS = {
    ("K02000001", 1851): 27_368_800.0,
    ("K02000001", 2025): 69_483_939.0,
    ("K04000001", 1838): 15_287_699.0,
    ("K04000001", 2025): 62_009_993.0,
    ("E92000001", 1971): 46_411_700.0,
    ("S92000003", 1872): 3_404_799.0,
    ("N92000002", 1912): 1_250_000.0,
}


def _check(results: list[tuple[str, str, str]], cid: str, ok: bool, notes: str) -> None:
    status = "pass" if ok else "fail"
    results.append((cid, status, notes))
    print(f"{cid}: {status} — {notes}")


def _warn(results: list[tuple[str, str, str]], cid: str, notes: str) -> None:
    results.append((cid, "warn", notes))
    print(f"{cid}: warn — {notes}")


def _val(rows: list[dict], code: str, year: int) -> float | None:
    for r in rows:
        if r["geography_code"] == code and r["period_start"].startswith(str(year)):
            return float(r["value"])
    return None


def _read_table1_uk(path) -> dict[int, float]:
    wb = load_workbook(path, read_only=True, data_only=True)
    try:
        ws = wb["Table 1"]
        out: dict[int, float] = {}
        for row in ws.iter_rows(min_row=3, values_only=True):
            if not row or not row[0]:
                break
            m = re.search(r"(18|19|20)\d{2}", str(row[0]))
            if not m or row[1] in (None, ""):
                continue
            out[int(m.group(0))] = float(row[1])
        return out
    finally:
        wb.close()


def main() -> int:
    results: list[tuple[str, str, str]] = []
    man = yaml.safe_load((BASE / "manifest.yaml").read_text(encoding="utf-8"))
    raw = BASE / man["raw_evidence"][0]["path"]
    _check(results, "L1", raw.is_file(), man["raw_evidence"][0]["path"])
    _check(
        results,
        "L2",
        sha256_file(raw) == man["raw_evidence"][0]["checksum_sha256"],
        "checksum",
    )
    _check(results, "L3", man.get("agent_owner") == "people", str(man.get("agent_owner")))

    with (BASE / "curated/observations.csv").open(encoding="utf-8", newline="") as handle:
        rows = list(csv.DictReader(handle))
    _check(
        results,
        "L4",
        bool(rows) and tuple(rows[0].keys()) == CURATED_FIELDNAMES,
        f"rows={len(rows)}",
    )
    _check(results, "L5", len(rows) == 812, f"got {len(rows)}")

    geos = {r["geography_code"] for r in rows}
    _check(results, "L6", geos == EXPECTED_GEOS, f"geos={sorted(geos)}")

    counts = {g: sum(1 for r in rows if r["geography_code"] == g) for g in EXPECTED_GEOS}
    _check(results, "L7", counts == EXPECTED_COUNTS, f"counts={counts}")

    # UK decade gaps preserved (no invented 1852–1860)
    uk_years = sorted(
        int(r["period_start"][:4]) for r in rows if r["geography_code"] == "K02000001"
    )
    _check(
        results,
        "L8",
        uk_years[:3] == [1851, 1861, 1871] and 1852 not in uk_years,
        f"start={uk_years[:3]}",
    )

    bad_dims = [
        r["geography_code"]
        for r in rows
        if "measurement_type=estimate" not in r["notes"]
        or "census_day=false" not in r["notes"]
        or "not_local_authority=true" not in r["notes"]
        or r["unit"] != "persons (mid-year estimate)"
    ]
    _check(results, "L9", not bad_dims, f"bad dims={len(bad_dims)}")

    mismatches = []
    for (code, year), expected in SPOTS.items():
        got = _val(rows, code, year)
        if got is None or abs(got - expected) > 0.5:
            mismatches.append((code, year, expected, got))
    _check(results, "L10", not mismatches, f"spot mismatches={mismatches or 'none'}")

    # Independent re-read Table 1 UK mid-2025 / mid-1851
    table1 = _read_table1_uk(raw)
    _check(
        results,
        "L11",
        abs(table1[2025] - 69_483_939) < 0.5 and abs(table1[1851] - 27_368_800) < 0.5,
        f"Table1 1851={table1.get(1851)} 2025={table1.get(2025)}",
    )
    _check(
        results,
        "L12",
        abs((_val(rows, "K02000001", 2025) or 0) - table1[2025]) < 0.5,
        "curated UK 2025 matches Table 1",
    )

    # Honesty vs UKPOP (rounded) — expect small difference
    ukpop_csv = UKPOP / "curated/observations.csv"
    if ukpop_csv.is_file():
        with ukpop_csv.open(encoding="utf-8", newline="") as handle:
            ukpop_rows = list(csv.DictReader(handle))
        ukpop_2025 = next(
            (
                float(r["value"])
                for r in ukpop_rows
                if r["period_start"].startswith("2025")
            ),
            None,
        )
        long_2025 = _val(rows, "K02000001", 2025)
        if ukpop_2025 is not None and long_2025 is not None:
            diff = long_2025 - ukpop_2025
            if abs(diff) <= 100:
                _warn(
                    results,
                    "L13",
                    f"UK long-run mid-2025={long_2025:,.0f} vs UKPOP={ukpop_2025:,.0f} "
                    f"(diff {diff:+.0f}) — expected MYE unrounded vs UKPOP rounding; "
                    "keep as separate indicators",
                )
            else:
                _check(results, "L13", False, f"unexpected UKPOP gap {diff}")
        else:
            _warn(results, "L13", "UKPOP 2025 missing locally")
    else:
        _warn(results, "L13", "UKPOP curated missing; skipped")

    # No LA codes
    la_like = [c for c in geos if re.match(r"^[EWSN]0[6-9]", c)]
    _check(results, "L14", not la_like, f"LA codes={la_like or 'none'}")

    # Mid-2025 must be provisional (same honesty as uk-population-estimate).
    mid_2025 = [r for r in rows if r["period_start"].startswith("2025")]
    bad_status = [
        f"{r['geography_code']}={r['observation_status']}"
        for r in mid_2025
        if r["observation_status"] != "provisional"
    ]
    _check(
        results,
        "L15",
        bool(mid_2025) and not bad_status,
        f"mid-2025 provisional ({len(mid_2025)} rows)"
        if not bad_status
        else f"non-provisional mid-2025: {bad_status}",
    )

    passes = sum(1 for _, s, _ in results if s == "pass")
    warns = sum(1 for _, s, _ in results if s == "warn")
    fails = sum(1 for _, s, _ in results if s == "fail")
    lines = [
        "# QA report — population-estimate-long-run — 2026-12-01",
        "",
        "**Owner:** Validation (read-only)",
        f"**Package:** `data/people/{INDICATOR_ID}/`",
        f"**Script:** `validation.qa_people_g2_01j_long_run_2026_12_01`",
        "",
        "## Scope",
        "- People long-run MYE totals (PE-G2-01J Gate 1 → Validation)",
        "- No People UI in this pass (Claude designing)",
        "",
        "## Checks",
        "| ID | Result | Notes |",
        "|----|--------|-------|",
    ]
    for cid, status, notes in results:
        lines.append(f"| {cid} | {status} | {notes} |")
    lines.extend(
        [
            "",
            "## Summary",
            f"- **{passes} pass / {warns} warn / {fails} fail**",
            "- Blockers: none" if fails == 0 else f"- Blockers: {fails} fail(s)",
            "- Recommended next: Orchestrator cloud load only after owner Gate 2 OK; no Explorer wiring",
            "",
        ]
    )
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text("\n".join(lines), encoding="utf-8")
    print(f"wrote {REPORT}")
    print(f"summary: {passes} pass / {warns} warn / {fails} fail")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
