"""Validation QA — People PE-G2-02P Home Office visas granted by nationality.

Read-only. Independent of the connector: it re-reads ``Data_Vis_D02`` itself
(matching columns by header text, mapping quarters to periods with its own
arithmetic) and compares **every** curated row to the sum it should be.
Headlines are then checked against two published tables the connector never
reads for values: the pinned summary workbook (Vis_01, read with a small ODS
reader written here) and the pivot sheet ``Vis_D02`` inside the same workbook.
Does not edit People data.

Run::

    uv run python -m validation.qa_people_g2_02p_home_office_visas_nationality_2026_12_01
"""

from __future__ import annotations

import csv
import json
import re
import zipfile
from collections import Counter, defaultdict
from xml.etree import ElementTree as ET

from openpyxl import load_workbook

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

INDICATOR = "home-office-visas-by-nationality"
EXPECTED_CHECKSUM = "e43c612005bca999558b8f0b9eca069e7f9c316c77b50816b79171a81bd28004"
RAW = (
    PEOPLE_DATA
    / INDICATOR
    / "raw/2026-12-01/entry-clearance-visa-outcomes-datasets-sep-2026.xlsx"
)
SUMMARY = (
    PEOPLE_DATA
    / "home-office-immigration-system"
    / "raw/2026-12-01/visas-summary-sep-2026-tables.ods"
)
CURATED = PEOPLE_DATA / INDICATOR / "curated/observations.csv"
WORLD = REPO_ROOT / "web/src/brand/map/world-countries-display.json"
REPORT = (
    REPO_ROOT
    / "data/qa/qa_report_people_g2_02p_home_office_visas_nationality_2026-12-01.md"
)

GROUP_TO_ROUTE = {
    "Work": "work",
    "Study": "study",
    "Family": "family",
    "Visitor": "visitor",
    "Other": "other",
}
SUMMARY_ROW_TO_ROUTE = {
    "Work visas": "work",
    "Study visas": "study",
    "Family visas": "family",
    "Visitor visas": "visitor",
    "Total entry clearance visas": "all",
}
# Names the publisher uses that are not countries on today's map.
NON_COUNTRIES = {
    "British overseas citizens",
    "Former Yugoslavia",
    "Other and unknown",
    "Refugee",
    "Serbia and Montenegro",
    "Stateless",
}
NS = {
    "office": "urn:oasis:names:tc:opendocument:xmlns:office:1.0",
    "table": "urn:oasis:names:tc:opendocument:xmlns:table:1.0",
    "text": "urn:oasis:names:tc:opendocument:xmlns:text:1.0",
}


def field(notes: str, key: str) -> str:
    prefix = f"{key}="
    for part in notes.split(";"):
        chunk = part.strip()
        if chunk.startswith(prefix):
            return chunk.split("=", 1)[1]
    return ""


def ods_sheet(path, sheet: str) -> list[list[str]]:
    """Minimal ODS reader (zip + XML), written here so QA does not import the connector."""
    with zipfile.ZipFile(path) as zf:
        root = ET.fromstring(zf.read("content.xml"))
    table = next(
        t
        for t in root.findall(".//table:table", NS)
        if t.attrib.get(f"{{{NS['table']}}}name") == sheet
    )
    out: list[list[str]] = []
    for tr in table.findall("table:table-row", NS):
        cells: list[str] = []
        for cell in tr.findall("table:table-cell", NS):
            repeat = min(int(cell.attrib.get(f"{{{NS['table']}}}number-columns-repeated", "1")), 40)
            value = cell.attrib.get(f"{{{NS['office']}}}value")
            if value is None:
                value = " ".join((n.text or "") for n in cell.findall(".//text:p", NS)).strip()
            cells.extend([value] * repeat)
        while cells and not cells[-1]:
            cells.pop()
        if any(c.strip() for c in cells):
            out.append(cells)
    return out


def read_source() -> tuple[dict[tuple[str, str, str, str], int], set[str], dict[str, int]]:
    """Expected sums by (nationality, route, period_type, period_end) from the raw rows.

    Also returns the set of nationalities with at least one Issued row, and the
    YE Sep 2026 sum per visa group straight from the long table.
    """
    expected: dict[tuple[str, str, str, str], int] = defaultdict(int)
    nationalities: set[str] = set()
    ye26_by_group: dict[str, int] = defaultdict(int)

    wb = load_workbook(RAW, read_only=True, data_only=True)
    try:
        rows = wb["Data_Vis_D02"].iter_rows(values_only=True)
        col: dict[str, int] = {}
        for row in rows:
            if row and row[0] == "Year":
                col = {str(h): i for i, h in enumerate(row)}
                break
        for row in rows:
            if not row or row[col["Quarter"]] is None or row[col["Case outcome"]] != "Issued":
                continue
            year_text, q_text = str(row[col["Quarter"]]).split(" Q")
            year, quarter = int(year_text), int(q_text)
            nat = str(row[col["Nationality"]]).strip()
            route = GROUP_TO_ROUTE[str(row[col["Visa type group"]]).strip()]
            n = int(row[col["Decisions"]])
            nationalities.add(nat)

            periods: list[tuple[str, str]] = []
            if 2014 <= year <= 2025:
                periods.append(("calendar", f"{year}-12-31"))
            ye_year = year + 1 if quarter == 4 else year
            if 2015 <= ye_year <= 2026:
                periods.append(("year_ending", f"{ye_year}-09-30"))
            for ptype, pend in periods:
                for r in (route, "all"):
                    expected[(nat, r, ptype, pend)] += n
            if ("year_ending", "2026-09-30") in periods:
                ye26_by_group[route] += n
    finally:
        wb.close()
    return dict(expected), nationalities, dict(ye26_by_group)


def read_pivot_ye26() -> dict[str, int]:
    """Visa-group sums for YE Sep 2026 from the published pivot sheet (last four quarters)."""
    wb = load_workbook(RAW, read_only=True, data_only=True)
    try:
        rows = list(wb["Vis_D02"].iter_rows(values_only=True))
    finally:
        wb.close()
    head = next(i for i, r in enumerate(rows) if r and r[0] == "Row Labels")
    quarters = [str(q) for q in rows[head][1:] if q is not None]
    assert quarters[-4:] == ["2025 Q4", "2026 Q1", "2026 Q2", "2026 Q3"], quarters
    out: dict[str, int] = {}
    for r in rows[head + 1 :]:
        if r and r[0] in GROUP_TO_ROUTE:
            out[GROUP_TO_ROUTE[str(r[0])]] = int(sum(v or 0 for v in r[1 : 1 + len(quarters)][-4:]))
    return out


def main() -> None:
    checks: list[tuple[str, str, str, str]] = []

    def add(cid: str, name: str, ok: bool, note: str = "", warn: bool = False) -> None:
        checks.append((cid, name, "pass" if ok else ("warn" if warn else "fail"), note))

    add("V1", "Raw checksum matches the pin", sha256_file(RAW) == EXPECTED_CHECKSUM,
        f"{sha256_file(RAW)[:16]}…")

    with CURATED.open(encoding="utf-8", newline="") as handle:
        obs = list(csv.DictReader(handle))
    add("V2", "Rows present", len(obs) > 0, f"{len(obs):,} rows")

    identities = Counter((r["notes"], r["period_end"]) for r in obs)
    dupes = sum(1 for v in identities.values() if v > 1)
    add("V3", "No duplicate observation identity", dupes == 0, f"{dupes} duplicates")

    curated: dict[tuple[str, str, str, str], float] = {}
    for r in obs:
        n = r["notes"]
        curated[(field(n, "nationality"), field(n, "kind"), field(n, "period_type"), r["period_end"])] = float(
            r["value"]
        )

    expected, nationalities, ye26_groups = read_source()

    missing = sorted(set(expected) - set(curated))
    extra = sorted(set(curated) - set(expected))
    add("V4", "Every source combination is in the curated file, and nothing extra",
        not missing and not extra,
        f"missing {len(missing)}, extra {len(extra)}"
        + (f"; first missing {missing[:2]}" if missing else ""))

    wrong = [(k, curated[k], expected[k]) for k in expected if k in curated and curated[k] != expected[k]]
    add("V5", "Every curated value equals the independently recomputed sum",
        not wrong, f"{len(expected) - len(wrong):,} of {len(expected):,} equal"
        + (f"; first wrong {wrong[:2]}" if wrong else ""))

    names = {k[0] for k in curated}
    in_window = {k[0] for k in expected}
    outside = sorted(nationalities - in_window)
    add("V6", "Nationalities equal those with Issued grants inside the 2014-2026 window",
        names == in_window,
        f"{len(names)} curated; {len(outside)} source names only have grants before 2014: "
        + ", ".join(outside))

    # "all" must equal the sum of the five routes, for every nationality and period.
    parts: dict[tuple[str, str, str], float] = defaultdict(float)
    for (nat, route, ptype, pend), v in curated.items():
        if route != "all":
            parts[(nat, ptype, pend)] += v
    bad_all = [
        k for k, v in parts.items() if curated.get((k[0], "all", k[1], k[2])) != v
    ]
    add("V7", "Route 'all' equals the sum of work, study, family, visitor and other",
        not bad_all, f"{len(bad_all)} mismatches over {len(parts):,} combinations")

    # Headline 1: published summary table Vis_01 (calendar 2014-2025, YE Sep 2025/2026).
    vis01 = ods_sheet(SUMMARY, "Vis_01")
    header = next(r for r in vis01 if r and r[0] == "Visa type")
    cols = {name: i for i, name in enumerate(header)}
    wanted = [str(y) for y in range(2014, 2026)] + [
        "Year ending September 2025",
        "Year ending September 2026",
    ]

    def total_for(route: str, ptype: str, pend: str) -> float:
        return sum(
            v for (n, r, t, e), v in curated.items() if r == route and t == ptype and e == pend
        )

    mismatches: list[str] = []
    compared = 0
    for row in vis01:
        route = SUMMARY_ROW_TO_ROUTE.get(row[0] if row else "")
        if route is None:
            continue
        for label in wanted:
            published = float(row[cols[label]])
            if label.startswith("Year ending"):
                ptype, pend = "year_ending", f"{label[-4:]}-09-30"
            else:
                ptype, pend = "calendar", f"{label}-12-31"
            ours = total_for(route, ptype, pend)
            compared += 1
            if ours != published:
                mismatches.append(f"{route} {label}: {ours:,.0f} vs {published:,.0f}")
    add("V8", "Totals equal the Home Office summary table Vis_01 (work, study, family, visitor, total)",
        not mismatches, f"{compared} comparisons, {len(mismatches)} differ"
        + (f"; {mismatches[:3]}" if mismatches else ""))

    # Headline 2: published pivot sheet Vis_D02 and the raw long table, YE Sep 2026 by group.
    pivot = read_pivot_ye26()
    curated_ye26 = {
        route: total_for(route, "year_ending", "2026-09-30") for route in GROUP_TO_ROUTE.values()
    }
    add("V9", "YE Sep 2026 by route equals the published pivot sheet and the raw long table",
        all(pivot.get(r) == curated_ye26[r] == ye26_groups.get(r) for r in curated_ye26),
        ", ".join(f"{r} {curated_ye26[r]:,.0f}" for r in curated_ye26))

    # Names and codes.
    by_name = {field(r["notes"], "nationality"): field(r["notes"], "iso3") for r in obs}
    blank = {n for n, code in by_name.items() if not code}
    add("V10", "Only non-country names have no map code",
        blank <= NON_COUNTRIES, f"blank: {sorted(blank)}")
    codes = {c for c in by_name.values() if c}
    bad_shape = [c for c in codes if not re.fullmatch(r"[A-Z]{3}", c)]
    add("V11", "Every code is three capital letters", not bad_shape, f"bad: {bad_shape}")
    shapes = {s["id"] for s in json.loads(WORLD.read_text(encoding="utf-8"))["shapes"]}
    undrawn = sorted(n for n, c in by_name.items() if c and c not in shapes)
    add("V12", "Nationalities with a code but no shape on the 110m map (listed, not drawn)",
        True, f"{len(undrawn)}: {', '.join(undrawn[:8])}…", warn=False)

    # Spot checks that must hold by hand.
    for nat, code in (("India", "IND"), ("China", "CHN"), ("Nigeria", "NGA"), ("Pakistan", "PAK")):
        if by_name.get(nat) != code:
            add("V13", "Spot name matches", False, f"{nat} -> {by_name.get(nat)}")
            break
    else:
        add("V13", "Spot name matches (India, China, Nigeria, Pakistan)", True)

    # Status and units.
    prov = {
        (field(r["notes"], "period_type"), r["period_end"])
        for r in obs
        if r["observation_status"] == "provisional"
    }
    add("V14", "Only YE Sep 2026 is provisional", prov == {("year_ending", "2026-09-30")}, str(sorted(prov)))
    add("V15", "Unit is visa grants; event=grant; measure_type=administrative",
        all(
            r["unit"] == "visa grants"
            and field(r["notes"], "event") == "grant"
            and field(r["notes"], "measure_type") == "administrative"
            for r in obs
        ))
    slice_max = max(Counter(field(r["notes"], "kind") for r in obs).values())
    add("V16", "Largest single-route slice fits one API request (limit 10,000)",
        slice_max <= 10_000, f"{slice_max:,} rows")

    top = sorted(
        ((n, v) for (n, r, t, e), v in curated.items() if r == "all" and t == "year_ending" and e == "2026-09-30"),
        key=lambda x: -x[1],
    )[:5]

    passed = sum(1 for c in checks if c[2] == "pass")
    warned = sum(1 for c in checks if c[2] == "warn")
    failed = sum(1 for c in checks if c[2] == "fail")
    lines = [
        "# QA report — 2026-12-01",
        "",
        "**Owner:** Validation (read-only)",
        "**Package:** People PE-G2-02P Home Office visas granted by nationality (Vis_D02)",
        "**Script:** `validation.qa_people_g2_02p_home_office_visas_nationality_2026_12_01`",
        "",
        "## Scope",
        f"- People file: `{INDICATOR}`",
        f"- Raw: `{RAW.relative_to(REPO_ROOT)}`",
        f"- Compared against: `{SUMMARY.relative_to(REPO_ROOT)}` (Vis_01) and the pivot sheet Vis_D02",
        "- Method: independent re-read of the long table; every curated row compared to its recomputed sum",
        "",
        "## Checks",
        "| ID | Check | Result | Notes |",
        "|----|-------|--------|-------|",
    ]
    for cid, name, result, note in checks:
        lines.append(f"| {cid} | {name} | {result} | {note} |")
    lines += [
        "",
        "## Summary",
        f"- **{passed} pass / {warned} warn / {failed} fail**",
        "- Blockers: none" if failed == 0 else "- Blockers: fix fails before Ready",
        "- Ready: recommended" if failed == 0 else "- Ready: not recommended",
        "- Largest nationalities, all routes, YE Sep 2026: "
        + "; ".join(f"{n} {v:,.0f}" for n, v in top),
        "- Caveats: unit is visa grants (not people, not arrivals); applicant nationality; "
        "includes dependants where recorded; visitor visas are about three quarters of all grants; "
        "a nationality with no row for a route and period is absent, not zero; "
        "do not compare with LTIM nationality counts.",
        "",
    ]
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text("\n".join(lines), encoding="utf-8")
    print(REPORT)
    print(f"{passed} pass / {warned} warn / {failed} fail")
    for cid, name, result, note in checks:
        if result != "pass":
            print(f"  {cid} {result}: {name} — {note}")
    if failed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
