"""Validation — People PE-G2-01H population density (read-only).

Re-run: ``uv run python -m validation.qa_people_g2_01h_density_2026_12_01``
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

INDICATOR_ID = "population-density"
BASE = PEOPLE_DATA / INDICATOR_ID
REPORT = QA_DATA / "qa_report_people_g2_01h_density_2026-12-01.md"

# Official MYE5 mid-2025 rounded density (people per sq km)
SPOTS_2025 = {
    "K02000001": 287.0,  # United Kingdom
    "E92000001": 451.0,  # England
    "W92000004": 153.0,  # Wales
    "S92000003": 71.0,  # Scotland
    "N92000002": 142.0,  # Northern Ireland
    "E08000016": 768.0,  # Barnsley (predecessor code)
    "E08000019": 1575.0,  # Sheffield (predecessor code)
    "E09000001": 5409.0,  # City of London
}


def _check(results: list[tuple[str, str, str]], cid: str, ok: bool, notes: str) -> None:
    status = "pass" if ok else "fail"
    results.append((cid, status, notes))
    print(f"{cid}: {status} — {notes}")


def _warn(results: list[tuple[str, str, str]], cid: str, notes: str) -> None:
    results.append((cid, "warn", notes))
    print(f"{cid}: warn — {notes}")


def _note_val(notes: str, key: str) -> str:
    for part in notes.split("; "):
        if part.startswith(f"{key}="):
            return part.split("=", 1)[1]
    return ""


def _read_raw_mye5_spots(path) -> dict[str, tuple[float, float, float]]:
    """Independently read MYE5: code → (area, pop_2025, dens_2025)."""
    wb = load_workbook(path, read_only=True, data_only=True)
    try:
        ws = wb["MYE5"]
        header = None
        header_i = 0
        for i, row in enumerate(ws.iter_rows(values_only=True), start=1):
            if row and row[0] == "Code":
                header = row
                header_i = i
                break
        assert header is not None
        dens_idx = next(i for i, c in enumerate(header) if c == "2025 people per sq. km")
        pop_idx = next(i for i, c in enumerate(header) if c == "Estimated Population mid-2025")
        out: dict[str, tuple[float, float, float]] = {}
        for row in ws.iter_rows(min_row=header_i + 1, values_only=True):
            if not row or row[0] not in SPOTS_2025:
                continue
            code = str(row[0])
            out[code] = (float(row[3]), float(row[pop_idx]), float(row[dens_idx]))
        return out
    finally:
        wb.close()


def main() -> int:
    results: list[tuple[str, str, str]] = []
    man = yaml.safe_load((BASE / "manifest.yaml").read_text(encoding="utf-8"))
    raw = BASE / man["raw_evidence"][0]["path"]
    _check(results, "D1", raw.is_file(), man["raw_evidence"][0]["path"])
    _check(
        results,
        "D2",
        sha256_file(raw) == man["raw_evidence"][0]["checksum_sha256"],
        "checksum matches manifest",
    )
    _check(results, "D3", man.get("agent_owner") == "people", str(man.get("agent_owner")))
    _check(results, "D4", man.get("series_id") == "MYE5", str(man.get("series_id")))
    _check(results, "D5", man.get("unit") == "people per sq km", str(man.get("unit")))

    with (BASE / "curated/observations.csv").open(encoding="utf-8", newline="") as handle:
        rows = list(csv.DictReader(handle))
    _check(
        results,
        "D6",
        bool(rows) and tuple(rows[0].keys()) == CURATED_FIELDNAMES,
        f"rows={len(rows)}",
    )
    _check(results, "D7", len(rows) == 6060, f"got {len(rows)}")

    geos = {r["geography_code"] for r in rows}
    years = sorted({r["period_start"][:4] for r in rows})
    _check(results, "D8", len(geos) == 404, f"geos={len(geos)}")
    _check(
        results,
        "D9",
        years[0] == "2011" and years[-1] == "2025" and len(years) == 15,
        f"{years[0]}–{years[-1]} ({len(years)} years)",
    )

    # No LAD25 codes invent
    lad25 = {"E08000038", "E08000039"} & geos
    _check(results, "D10", not lad25, f"LAD25 present={sorted(lad25) or 'none'}")
    _check(
        results,
        "D11",
        {"E08000016", "E08000019"} <= geos,
        "Barnsley/Sheffield predecessor codes present",
    )

    bad_dims = [
        r["geography_code"]
        for r in rows
        if _note_val(r["notes"], "measurement_type") != "estimate"
        or _note_val(r["notes"], "series") != "MYE5"
        or not _note_val(r["notes"], "area_sq_km")
        or _note_val(r["notes"], "boundary_version") != "LAD24"
        or r["unit"] != "people per sq km"
    ]
    _check(results, "D12", not bad_dims, f"bad dims count={len(bad_dims)}")

    # Independent re-read of raw MYE5 spots vs curated
    raw_spots = _read_raw_mye5_spots(raw)
    curated_2025 = {
        r["geography_code"]: float(r["value"])
        for r in rows
        if r["period_start"] == "2025-06-30" and r["geography_code"] in SPOTS_2025
    }
    mismatches = []
    for code, expected in SPOTS_2025.items():
        raw_d = raw_spots[code][2]
        cur_d = curated_2025.get(code)
        if abs(raw_d - expected) > 0.01 or cur_d is None or abs(cur_d - expected) > 0.01:
            mismatches.append((code, expected, raw_d, cur_d))
    _check(results, "D13", not mismatches, f"spot mismatches={mismatches or 'none'}")

    # Rounding honesty: ONS dens ≈ round(pop/area); allow ±1 for published integer
    rounding_bad = []
    for code, (area, pop, dens) in raw_spots.items():
        implied = pop / area
        if abs(implied - dens) > 1.01:
            rounding_bad.append((code, dens, round(implied, 2)))
    _check(
        results,
        "D14",
        not rounding_bad,
        f"dens vs pop/area within ±1: {rounding_bad or 'ok'}",
    )

    # UK mid-2025 pop in MYE5 is LA-sum style 69483939 (known +39 vs UKPOP)
    uk_pop = raw_spots["K02000001"][1]
    if abs(uk_pop - 69_483_939) < 0.5:
        _warn(
            results,
            "D15",
            f"UK MYE5 pop mid-2025={uk_pop:,.0f} (+39 vs rounded UKPOP 69,483,900) — "
            "same known MYE rounding as components/age; density uses this table",
        )
    else:
        _check(results, "D15", False, f"unexpected UK pop {uk_pop}")

    # Density must not look like person counts
    insane = [r for r in rows if float(r["value"]) > 50_000]
    _check(results, "D16", not insane, f"implausible dens>50k={len(insane)}")

    # GSS code shape
    bad_codes = [r["geography_code"] for r in rows if not re.match(r"^[A-Z]\d{8}$", r["geography_code"])]
    _check(results, "D17", not bad_codes, f"bad codes={bad_codes[:3] or 'none'}")

    passes = sum(1 for _, s, _ in results if s == "pass")
    warns = sum(1 for _, s, _ in results if s == "warn")
    fails = sum(1 for _, s, _ in results if s == "fail")
    lines = [
        "# QA report — population-density — 2026-12-01",
        "",
        "**Owner:** Validation (read-only)",
        f"**Package:** `data/people/{INDICATOR_ID}/`",
        f"**Script:** `validation.qa_people_g2_01h_density_2026_12_01`",
        "",
        "## Scope",
        "- People MYE5 density pin (PE-G2-01H Gate 1 → Validation)",
        "- Independent re-read of raw MYE5 vs curated spots; no silent edits",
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
            "- Recommended next: Orchestrator cloud load + Growing/Data UI after owner Gate 2 OK",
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
