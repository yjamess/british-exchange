"""Validation QA — People PE-G2-02Q Census 2021 TS012 + nationality crosswalk.

Read-only. Independent of the connector: it re-reads ``census2021-ts012.zip``
itself and finds each column by its header text and place in the hierarchy
(the connector builds slugs), then compares every curated row to its cell.
It also cross-checks the broad groups against the separate TS004 indicator
(release 360) in every place, and checks the crosswalk by hand.
Does not edit People data.

Run::

    uv run python -m validation.qa_people_g2_02q_census_birthplace_detailed_2026_12_01
"""

from __future__ import annotations

import csv
import io
import json
import zipfile
from collections import Counter

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

INDICATOR = "census-country-of-birth-detailed"
EXPECTED_CHECKSUM = "8ab153570ede88607c4c34f2834f57b3ed23737a07cddb670c8575575649296d"
RAW = PEOPLE_DATA / INDICATOR / "raw/2026-12-01/census2021-ts012.zip"
CURATED = PEOPLE_DATA / INDICATOR / "curated/observations.csv"
TS004 = PEOPLE_DATA / "census-country-of-birth/curated/observations.csv"
CROSSWALK = PEOPLE_DATA / "reference/nationality_crosswalk.csv"
WORLD = REPO_ROOT / "web/src/brand/map/world-countries-display.json"
REPORT = REPO_ROOT / "data/qa/qa_report_people_g2_02q_census_birthplace_detailed_2026-12-01.md"

MEMBERS = {
    "census2021-ts012-ctry.csv": {"K04000001", "E92000001", "W92000004"},
    "census2021-ts012-rgn.csv": None,  # English regions (E12…)
    "census2021-ts012-ltla.csv": None,  # local authorities
}
PREFIX = "Country of birth: "
SUFFIX = "; measures: Value"


def field(notes: str, key: str) -> str:
    prefix = f"{key}="
    for part in notes.split(";"):
        chunk = part.strip()
        if chunk.startswith(prefix):
            return chunk.split("=", 1)[1]
    return ""


def keep_place(member: str, code: str) -> bool:
    if member.endswith("ctry.csv"):
        return code in {"K04000001", "E92000001", "W92000004"}
    if member.endswith("rgn.csv"):
        return code.startswith("E12")
    return code.startswith(("E06", "E07", "E08", "E09", "W06"))


def read_cells() -> dict[tuple[str, str, int, str], float]:
    """(place, birthplace, level, parent) → published value, read from the zip."""
    cells: dict[tuple[str, str, int, str], float] = {}
    with zipfile.ZipFile(RAW) as zf:
        for member in MEMBERS:
            reader = csv.DictReader(io.StringIO(zf.read(member).decode("utf-8-sig")))
            headers = [h for h in (reader.fieldnames or []) if h.startswith(PREFIX)]
            parsed = {}
            for h in headers:
                body = h[len(PREFIX) : -len(SUFFIX)]
                parts = ("Total",) if body.startswith("Total: ") else tuple(body.split(": "))
                parsed[h] = (parts[-1], len(parts), parts[-2] if len(parts) > 1 else "")
            for row in reader:
                code = row["geography code"].strip()
                if not keep_place(member, code):
                    continue
                for h, (leaf, level, parent) in parsed.items():
                    cells[(code, leaf, level, parent)] = float(row[h])
    return cells


def main() -> None:
    checks: list[tuple[str, str, str, str]] = []

    def add(cid: str, name: str, ok: bool, note: str = "", warn: bool = False) -> None:
        checks.append((cid, name, "pass" if ok else ("warn" if warn else "fail"), note))

    add("V1", "Raw checksum matches the pin", sha256_file(RAW) == EXPECTED_CHECKSUM,
        f"{sha256_file(RAW)[:16]}…")

    with CURATED.open(encoding="utf-8", newline="") as handle:
        obs = list(csv.DictReader(handle))
    add("V2", "Row count is 83 columns × 343 places", len(obs) == 83 * 343, f"{len(obs):,}")

    identities = Counter((r["geography_code"], r["notes"]) for r in obs)
    add("V3", "No duplicate observation identity", all(v == 1 for v in identities.values()))

    cells = read_cells()
    curated = {
        (
            r["geography_code"],
            field(r["notes"], "birthplace"),
            int(field(r["notes"], "level")),
            field(r["notes"], "parent"),
        ): float(r["value"])
        for r in obs
    }
    add("V4", "Same cells in the file and in the raw zip", set(curated) == set(cells),
        f"{len(set(cells) ^ set(curated))} differ")
    wrong = [k for k in cells if k in curated and curated[k] != cells[k]]
    add("V5", "Every curated value equals its raw cell", not wrong, f"{len(wrong)} differ of {len(cells):,}")

    # Headline: England and Wales usual residents.
    ew = curated[("K04000001", "Total", 1, "")]
    add("V6", "England and Wales total is 59,597,538", ew == 59_597_538.0, f"{ew:,.0f}")

    # Hierarchy: parent equals sum of children in every place.
    by_place: dict[str, dict[tuple[str, int, str], float]] = {}
    for (place, leaf, level, parent), v in curated.items():
        by_place.setdefault(place, {})[(leaf, level, parent)] = v
    bad_parent = 0
    tested = 0
    for place, cols in by_place.items():
        for (leaf, level, parent), v in cols.items():
            kids = [x for (l2, lv2, p2), x in cols.items() if p2 == leaf and lv2 == level + 1]
            if leaf == "Total":
                kids = [x for (l2, lv2, _p), x in cols.items() if lv2 == 1 and l2 != "Total"]
            if kids:
                tested += 1
                bad_parent += sum(kids) != v
    add("V7", "Every parent equals the sum of its children, in every place", bad_parent == 0,
        f"{tested:,} tests, {bad_parent} fail")

    # Cross-check broad groups against TS004 (release 360), every place.
    ts004: dict[tuple[str, str], float] = {}
    with TS004.open(encoding="utf-8", newline="") as handle:
        for r in csv.DictReader(handle):
            ts004[(r["geography_code"], field(r["notes"], "kind"))] = float(r["value"])
    # TS004 and TS012 use different classifications (12 vs 60 categories) and ONS
    # perturbs each table separately, so exact equality is not expected.
    #  - total, UK-born, Middle East and Asia: equal within disclosure-control noise
    #  - Africa: TS012 is never smaller (beyond noise); the gap is bounded by the
    #    separate "British Overseas" group that only TS004 has.
    NOISE = 15.0
    same = {
        "Total": ("Total", 1, "", "total"),
        "United Kingdom": ("United Kingdom", 2, "Europe", "uk_born"),
        "Middle East and Asia": ("Middle East and Asia", 1, "", "middle_east_and_asia"),
    }
    worst = 0.0
    over = 0
    compared = 0
    for place in by_place:
        for leaf, level, parent, kind in same.values():
            other = ts004.get((place, kind))
            if other is None:
                continue
            gap = abs(curated[(place, leaf, level, parent)] - other)
            compared += 1
            worst = max(worst, gap)
            over += gap > NOISE
    add("V8", "Total, UK-born and Middle East and Asia equal TS004 within disclosure-control noise (15)",
        over == 0, f"{compared:,} comparisons, largest gap {worst:,.0f}, {over} over {NOISE:.0f}")

    africa_bad = 0
    africa_n = 0
    for place in by_place:
        t4_africa = ts004.get((place, "africa"))
        t4_bo = ts004.get((place, "british_overseas"))
        if t4_africa is None or t4_bo is None:
            continue
        gap = curated[(place, "Africa", 1, "")] - t4_africa
        africa_n += 1
        africa_bad += not (-NOISE <= gap <= t4_bo + NOISE)
    ew_gap = curated[("K04000001", "Africa", 1, "")] - ts004[("K04000001", "africa")]
    add("V8b", "Africa: TS012 minus TS004 is never below noise and never above TS004's British Overseas group",
        africa_bad == 0,
        f"{africa_n:,} places, {africa_bad} outside; England and Wales gap {ew_gap:,.0f} "
        f"(British Overseas {ts004[('K04000001', 'british_overseas')]:,.0f})")

    # Named countries.
    named = {
        field(r["notes"], "birthplace"): field(r["notes"], "iso3")
        for r in obs
        if field(r["notes"], "named_country") == "true"
    }
    add("V9", "Exactly 34 named countries", len(named) == 34, f"{len(named)}")
    shapes = {s["id"] for s in json.loads(WORLD.read_text(encoding="utf-8"))["shapes"]}
    off_map = sorted(c for c in named.values() if c not in shapes)
    add("V10", "Named countries with a code but no shape on the 110m map (listed, not drawn)",
        True, f"{len(off_map)}: {', '.join(off_map)}")
    ew_india = curated[("K04000001", "India", 3, "Southern Asia")]
    ew_poland = curated[("K04000001", "Poland", 5, "Countries that joined the EU between April 2001 and March 2011")]
    add("V11", "Spot values: India and Poland born in England and Wales",
        ew_india > 800_000 and ew_poland > 500_000, f"India {ew_india:,.0f}; Poland {ew_poland:,.0f}")

    # Crosswalk.
    with CROSSWALK.open(encoding="utf-8", newline="") as handle:
        rows = list(csv.DictReader(handle))
    by_src = {(r["source"], r["source_name"]): r for r in rows}
    spot = [
        (("ltim", "Indian"), "India"),
        (("ltim", "Polish"), "Poland"),
        (("ltim", "Chinese"), "China"),
        (("home_office", "India"), "India"),
        (("ltim", "Nepalese"), ""),
        (("ltim", "Ukrainian"), ""),
    ]
    bad = [(k, by_src[k]["census_ts012_label"], want) for k, want in spot if by_src[k]["census_ts012_label"] != want]
    add("V12", "Crosswalk by hand: Indian/Polish/Chinese match; Nepalese and Ukrainian do not", not bad,
        f"{bad}" if bad else "6 of 6 as expected")
    add("V13", "Every crosswalk row says it is a different measure",
        all(r["same_name_different_measure"] == "true" for r in rows), f"{len(rows)} rows")
    labels = {r["census_ts012_label"] for r in rows if r["census_ts012_label"]}
    add("V14", "Every matched label is a real TS012 country name", labels <= set(named), str(sorted(labels - set(named))))
    add("V15", "Units are usual residents; stock; Census Day",
        all(r["unit"] == "persons (usual residents)" and field(r["notes"], "measure_type") == "stock" for r in obs)
        and all(r["period_end"] == "2021-03-21" for r in obs))
    sizes = Counter(field(r["notes"], "kind") for r in obs)
    add("V16", "Every kind slice fits one API request (limit 10,000)", max(sizes.values()) <= 10_000,
        f"{len(sizes)} kinds, largest {max(sizes.values())}")

    passed = sum(1 for c in checks if c[2] == "pass")
    warned = sum(1 for c in checks if c[2] == "warn")
    failed = sum(1 for c in checks if c[2] == "fail")
    lines = [
        "# QA report — 2026-12-01",
        "",
        "**Owner:** Validation (read-only)",
        "**Package:** People PE-G2-02Q Census 2021 TS012 country of birth (detailed) + crosswalk",
        "**Script:** `validation.qa_people_g2_02q_census_birthplace_detailed_2026_12_01`",
        "",
        "## Scope",
        f"- People file: `{INDICATOR}`; crosswalk `{CROSSWALK.relative_to(REPO_ROOT)}`",
        f"- Raw: `{RAW.relative_to(REPO_ROOT)}`",
        "- Method: independent re-read by header text; cross-check against TS004 in every place",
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
        "- Finding: TS004 (12 categories) and TS012 (60) are different classifications, perturbed separately. "
        "Totals differ by at most a few people per area; Africa differs by 2,383 nationally because TS004 "
        "carves out a British Overseas group. Never mix the two in one comparison.",
        "- Caveats: England and Wales only; country of birth is not nationality; only 34 countries named; "
        "parents and children overlap (use is_leaf=true); the crosswalk is a name match, not a statistical link.",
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
