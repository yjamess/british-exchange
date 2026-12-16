"""Validation — People PE-G2-01I nation NPP (read-only).

Re-run: ``uv run python -m validation.qa_people_g2_01i_nation_npp_2026_12_01``
"""

from __future__ import annotations

import csv
import sys
import zipfile

import yaml

from britain_exchange.checksum import sha256_file
from britain_exchange.observation import CURATED_FIELDNAMES
from britain_exchange.paths import PEOPLE_DATA, QA_DATA

INDICATOR_ID = "population-projections-by-uk-nation"
BASE = PEOPLE_DATA / INDICATOR_ID
UK_BASE = PEOPLE_DATA / "national-population-projections"
REPORT = QA_DATA / "qa_report_people_g2_01i_nation_npp_2026-12-01.md"

EXPECTED_GEOS = {
    "E92000001",
    "W92000004",
    "S92000003",
    "N92000002",
}
EXPECTED_SCENARIOS = {
    "principal",
    "high_fertility",
    "low_fertility",
    "high_migration",
    "low_migration",
    "high_population",
    "low_population",
}
# Gate 1 owner spots (principal mid-2025)
SPOTS_2025 = {
    "E92000001": 58_829_244.0,
    "W92000004": 3_192_499.0,
    "S92000003": 5_549_297.0,
    "N92000002": 1_931_301.0,
}
EXPECTED_ROWS = 4 * 7 * 101  # 2828


def _check(results: list[tuple[str, str, str]], cid: str, ok: bool, notes: str) -> None:
    status = "pass" if ok else "fail"
    results.append((cid, status, notes))
    print(f"{cid}: {status} — {notes}")


def _warn(results: list[tuple[str, str, str]], cid: str, notes: str) -> None:
    results.append((cid, "warn", notes))
    print(f"{cid}: warn — {notes}")


def _scenario(notes: str) -> str:
    for part in notes.split("; "):
        if part.startswith("scenario="):
            return part.split("=", 1)[1]
    return ""


def _principal(rows: list[dict], code: str, year: int) -> float | None:
    for r in rows:
        if r["geography_code"] != code:
            continue
        if not r["period_start"].startswith(str(year)):
            continue
        if _scenario(r["notes"]) != "principal":
            continue
        return float(r["value"])
    return None


def main() -> int:
    results: list[tuple[str, str, str]] = []
    man = yaml.safe_load((BASE / "manifest.yaml").read_text(encoding="utf-8"))
    evidence = man.get("raw_evidence") or []
    _check(results, "N1", len(evidence) == 4, f"raw files={len(evidence)}")
    for i, ev in enumerate(evidence):
        path = BASE / ev["path"]
        ok_file = path.is_file() and zipfile.is_zipfile(path)
        ok_hash = sha256_file(path) == ev["checksum_sha256"] if path.is_file() else False
        _check(results, f"N2{chr(ord('a') + i)}", ok_file and ok_hash, ev["path"])

    _check(results, "N3", man.get("agent_owner") == "people", str(man.get("agent_owner")))
    _check(
        results,
        "N4",
        "Z3" in str(man.get("series_id", "")) and "Z6" in str(man.get("series_id", "")),
        str(man.get("series_id")),
    )

    with (BASE / "curated/observations.csv").open(encoding="utf-8", newline="") as handle:
        rows = list(csv.DictReader(handle))
    _check(
        results,
        "N5",
        bool(rows) and tuple(rows[0].keys()) == CURATED_FIELDNAMES,
        f"rows={len(rows)}",
    )
    _check(results, "N6", len(rows) == EXPECTED_ROWS, f"got {len(rows)}")

    geos = {r["geography_code"] for r in rows}
    scenarios = {_scenario(r["notes"]) for r in rows}
    _check(results, "N7", geos == EXPECTED_GEOS, f"geos={sorted(geos)}")
    _check(results, "N8", scenarios == EXPECTED_SCENARIOS, f"scenarios={sorted(scenarios)}")
    _check(results, "N9", "K02000001" not in geos, "UK code must not appear in nation pin")

    # Year span on England principal
    eng_p = [
        r
        for r in rows
        if r["geography_code"] == "E92000001" and _scenario(r["notes"]) == "principal"
    ]
    years = sorted(int(r["period_start"][:4]) for r in eng_p)
    _check(
        results,
        "N10",
        years[:1] == [2024] and years[-1:] == [2124] and len(years) == 101,
        f"{years[0]}–{years[-1]} ({len(years)})",
    )

    bad_dims = [
        r["geography_code"]
        for r in rows
        if "measurement_type=projection" not in r["notes"]
        or "not_a_forecast=true" not in r["notes"]
        or "do_not_sum_to_uk=true" not in r["notes"]
        or "base_year=2024" not in r["notes"]
        or r["unit"] != "persons (projected mid-year)"
    ]
    _check(results, "N11", not bad_dims, f"bad dims={len(bad_dims)}")

    mismatches = []
    for code, expected in SPOTS_2025.items():
        got = _principal(rows, code, 2025)
        if got is None or abs(got - expected) > 0.5:
            mismatches.append((code, expected, got))
    _check(results, "N12", not mismatches, f"spot mismatches={mismatches or 'none'}")

    # Consistency with UK Z1 (informational honesty — do not store sum as UK)
    uk_csv = UK_BASE / "curated/observations.csv"
    if uk_csv.is_file():
        with uk_csv.open(encoding="utf-8", newline="") as handle:
            uk_rows = list(csv.DictReader(handle))
        uk_2025 = _principal(uk_rows, "K02000001", 2025)
        nation_sum = sum(SPOTS_2025.values())
        if uk_2025 is not None and abs(nation_sum - uk_2025) < 0.5:
            _check(
                results,
                "N13",
                True,
                f"nation principal sum mid-2025 = UK Z1 ({uk_2025:,.0f}) — "
                "use Z1 for UK, never invent from sum",
            )
        else:
            _warn(
                results,
                "N13",
                f"nation sum {nation_sum:,.0f} vs UK Z1 {uk_2025} — investigate",
            )
    else:
        _warn(results, "N13", "UK Z1 curated missing; skipped sum check")

    # High/low population ordering at 2050 for England
    def eng(scenario: str, year: int) -> float:
        for r in rows:
            if (
                r["geography_code"] == "E92000001"
                and _scenario(r["notes"]) == scenario
                and r["period_start"].startswith(str(year))
            ):
                return float(r["value"])
        raise KeyError(scenario)

    _check(
        results,
        "N14",
        eng("high_population", 2050)
        > eng("principal", 2050)
        > eng("low_population", 2050),
        f"hhh={eng('high_population',2050):,.0f} ppp={eng('principal',2050):,.0f} "
        f"lll={eng('low_population',2050):,.0f}",
    )

    passes = sum(1 for _, s, _ in results if s == "pass")
    warns = sum(1 for _, s, _ in results if s == "warn")
    fails = sum(1 for _, s, _ in results if s == "fail")
    lines = [
        "# QA report — population-projections-by-uk-nation — 2026-12-01",
        "",
        "**Owner:** Validation (read-only)",
        f"**Package:** `data/people/{INDICATOR_ID}/`",
        f"**Script:** `validation.qa_people_g2_01i_nation_npp_2026_12_01`",
        "",
        "## Scope",
        "- People nation NPP pin (PE-G2-01I Gate 1 → Validation)",
        "- Z3–Z6 checksums + curated spots; UK Z1 consistency check only",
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
            "- Recommended next: Orchestrator cloud load + Futures Place control after owner Gate 2 OK",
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
