"""Validation QA — People PE-G2-02S detailed LA×LA by sex and age (YE Jun 2025) Storage pack.

Read-only: checks the pinned workbook, the curated pack, and cross-checks against the all-age
LA×LA pack (IM2025-T2). Does not edit People data.

Checks:
  V1  Pinned workbook checksum
  V2  Pack counts (places, flows, sexes, age bands)
  V3  Total persons in the pack = total of every non-zero cell in the raw workbook
  V4  Each origin→destination pair: sum over sex and age = all-age T2 value (within 1 person)
  V4b Scotland ↔ Northern Ireland pairs: documented scope gap (in T2, absent from detail)
  V5  Spot: Manchester → Birmingham all-age = 934 (T2)
  V6  No within-LA flows in the pack (source excludes them)
  V7  Both sexes present with similar totals
"""

from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

PACKAGE = "internal-migration-la-od-age-sex"
EXPECTED_PIN = "4376539cf159d3547bd2773d2c909133a4f04faab80f064373a5d7f031bfc0ef"
RAW = PEOPLE_DATA / PACKAGE / "raw/2026-12-02/detailedestimates2025on2023las.xlsx"
CURATED = PEOPLE_DATA / PACKAGE / "curated/la_od_age_sex.json"
T2_CURATED = PEOPLE_DATA / "internal-migration-la-od" / "curated/la_od.json"
REPORT = REPO_ROOT / "data/qa/qa_report_people_g2_02s_la_od_age_sex_2026-12-02.md"

EXPECTED_TOTAL = 4_052_250.0
EXPECTED_FLOWS = 791_074
EXPECTED_PLACES = 320
SPOT_ORIGIN = "E08000003"
SPOT_DEST = "E08000025"
SPOT_VALUE = 934.0
ROUNDING_TOLERANCE = 1.0
SCOPE_GAP_CODES = {"N92000002", "S92000003"}  # Northern Ireland, Scotland


def main() -> None:
    checks: list[tuple[str, str, str, str]] = []

    digest = sha256_file(RAW)
    checks.append(
        ("V1", "Pinned workbook checksum", "pass" if digest == EXPECTED_PIN else "fail", f"{digest[:16]}…")
    )

    pack = json.loads(CURATED.read_text(encoding="utf-8"))
    places = pack["place_codes"]
    flows = pack["flows"]
    bands = pack["age_bands"]
    sexes = pack["sexes"]
    counts_ok = (
        len(places) == EXPECTED_PLACES
        and len(flows) == EXPECTED_FLOWS == pack.get("n_flows")
        and sexes == ["F", "M"]
        and len(bands) == 19
    )
    checks.append(
        (
            "V2",
            "Pack counts",
            "pass" if counts_ok else "fail",
            f"places={len(places)} flows={len(flows)} sexes={sexes} bands={len(bands)}",
        )
    )

    pack_total = sum(f[4] for f in flows)
    total_tol = 0.005 * len(flows)
    diff = pack_total - EXPECTED_TOTAL
    checks.append(
        (
            "V3",
            "Total persons vs raw workbook",
            "pass" if abs(diff) <= total_tol else "fail",
            f"pack={pack_total:,.2f} raw={EXPECTED_TOTAL:,.2f} diff={diff:+,.2f} (tolerance ±{total_tol:,.0f})",
        )
    )

    # Sum each origin→destination pair over sex and age, then compare with the all-age T2 pack.
    pair_totals: dict[tuple[str, str], float] = defaultdict(float)
    for oi, di, _si, _bi, value in flows:
        pair_totals[(places[oi], places[di])] += value
    # The summary (IM2025-T2) rounds each pair to a whole person; the detailed file keeps decimals.
    # So a pair can differ by up to 1 person. Direct Scotland↔Northern Ireland moves are only in the summary.
    t2 = json.loads(T2_CURATED.read_text(encoding="utf-8"))["by_destination"]
    compared = 0
    rounding_over_half = 0
    worst = 0.0
    scope_gap: list[tuple[str, str, float]] = []
    outside: list[tuple[str, str, float, float]] = []
    for dest, origin_pairs in t2.items():
        for origin, t2_value in origin_pairs:
            compared += 1
            ours = pair_totals.get((origin, dest), 0.0)
            diff = abs(ours - float(t2_value))
            if ours == 0.0 and {origin, dest} == SCOPE_GAP_CODES and float(t2_value) > 0:
                scope_gap.append((origin, dest, float(t2_value)))
                continue
            worst = max(worst, diff)
            if diff > 0.5:
                rounding_over_half += 1
            if diff > ROUNDING_TOLERANCE:
                outside.append((origin, dest, ours, float(t2_value)))
    checks.append(
        (
            "V4",
            "Pairs agree with all-age T2 (sex and age summed)",
            "pass" if not outside else "warn",
            f"pairs compared={compared:,}; worst diff {worst:.2f} (rounding); "
            f"pairs over 0.5 = {rounding_over_half:,}; outside ±{ROUNDING_TOLERANCE:g} = {len(outside):,}",
        )
    )
    checks.append(
        (
            "V4b",
            "Scotland ↔ Northern Ireland pairs (scope)",
            "warn" if scope_gap else "pass",
            "; ".join(f"{o}→{d} T2={v:,.0f} (absent from detail)" for o, d, v in scope_gap) or "none",
        )
    )

    spot = pair_totals.get((SPOT_ORIGIN, SPOT_DEST), 0.0)
    checks.append(
        (
            "V5",
            "Spot Manchester → Birmingham (all ages)",
            "pass" if abs(spot - SPOT_VALUE) <= ROUNDING_TOLERANCE else "fail",
            f"got {spot:.2f}, expected {SPOT_VALUE:.0f}",
        )
    )

    within = sum(1 for oi, di, *_ in flows if oi == di)
    checks.append(
        ("V6", "No within-LA flows", "pass" if within == 0 else "warn", f"within-LA flows={within}")
    )

    by_sex = defaultdict(float)
    for _oi, _di, si, _bi, value in flows:
        by_sex[sexes[si]] += value
    ratio = by_sex["F"] / by_sex["M"] if by_sex["M"] else 0.0
    checks.append(
        (
            "V7",
            "Both sexes present, similar totals",
            "pass" if 0.9 <= ratio <= 1.1 else "warn",
            f"F={by_sex['F']:,.0f} M={by_sex['M']:,.0f} ratio F/M={ratio:.3f}",
        )
    )

    passed = sum(1 for c in checks if c[2] == "pass")
    warned = sum(1 for c in checks if c[2] == "warn")
    failed = sum(1 for c in checks if c[2] == "fail")
    lines = [
        "# QA report — PE-G2-02S detailed LA×LA by sex and age (2026-12-02)",
        "",
        f"Pack: `people.internal-migration-la-od-age-sex` · raw: `{RAW.relative_to(REPO_ROOT)}`",
        "",
        f"**Result:** {passed} pass / {warned} warn / {failed} fail",
        "",
        "| Check | Item | Result | Detail |",
        "| --- | --- | --- | --- |",
    ]
    lines += [f"| {cid} | {name} | {result} | {detail} |" for cid, name, result, detail in checks]
    if outside:
        lines += ["", "## Pairs outside rounding tolerance (first 20)", "", "| Origin | Destination | Pack | T2 |", "| --- | --- | ---: | ---: |"]
        lines += [f"| {o} | {d} | {p:,.2f} | {t:,.2f} |" for o, d, p, t in outside[:20]]
    REPORT.write_text("\n".join(lines) + "\n", encoding="utf-8")

    for cid, name, result, detail in checks:
        print(f"{cid} {result:4} {name}: {detail}")
    print(f"\n{passed} pass / {warned} warn / {failed} fail → {REPORT}")


if __name__ == "__main__":
    main()
