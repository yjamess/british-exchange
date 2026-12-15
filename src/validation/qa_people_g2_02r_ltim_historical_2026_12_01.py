"""Validation QA -- People PE-G2-02R LTIM Table 2.02 (country of last or next residence).

Read-only. Independent of the connector: it re-reads both ONS workbooks and
finds every column by its **header text** (merged headers are forward-filled),
not by the column numbers the connector uses. Then it compares every curated
row to its raw cell, and cross-checks things the connector never looked at:

- the "Revised net migration" table on the workbook's Notes sheet;
- Table 2.02b of the 2016 edition (new groupings, 2004-2015) against the 2020
  edition, to size ONS's own revisions between editions;
- the old and new series in their overlap years (All countries must agree);
- the ONS bulletin statement that UK net migration has been positive since 1994.

It also shows, for information only, how far these survey figures sit from the
administrative LTIM series, to document why the two are never joined.
Does not edit People data.

Run::

    uv run python -m validation.qa_people_g2_02r_ltim_historical_2026_12_01
"""

from __future__ import annotations

import csv
import re
from collections import Counter, defaultdict
from pathlib import Path

import xlrd

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

INDICATOR = "ltim-historical-country-of-residence"
RAW_DIR = PEOPLE_DATA / INDICATOR / "raw/2026-12-01"
CURATED = PEOPLE_DATA / INDICATOR / "curated/observations.csv"
TABLE1 = PEOPLE_DATA / "long-term-international-net-migration/curated/observations.csv"
TABLE1_IMM = PEOPLE_DATA / "long-term-international-immigration/curated/observations.csv"
TABLE1_EMI = PEOPLE_DATA / "long-term-international-emigration/curated/observations.csv"
REPORT = REPO_ROOT / "data/qa/qa_report_people_g2_02r_ltim_historical_2026-12-01.md"

NEW_FILE = RAW_DIR / "2.02ltimcountryoflastornextresidence2004to2019.xls"
OLD_FILE = RAW_DIR / "2.02ltimcountryoflastornextresidence1991to2015.xls"
PINS = {
    NEW_FILE: "0ad65efb37d4c8db9ba5b6f1b7bda0be672856e73fc3079706a19cd61cac6fc0",
    OLD_FILE: "6d39a103741f58ef64fa4128b535c07039b637a98bb7b64266b41abbbb727f32",
}

AREAS = {"United Kingdom": "uk", "England and Wales": "ew"}
FLOWS = {"Inflow": "immigration", "Outflow": "emigration", "Balance": "net"}

# What each curated ``kind`` must be called in the sheet's own headers
# (deepest header texts, footnote digits removed, consecutive repeats merged).
NEW_PATHS: dict[str, tuple[str, ...]] = {
    "all": ("All countries",),
    "eu": ("European Union",),
    "eu15": ("European Union", "European Union EU15"),
    "eu8": ("European Union", "European Union EU8"),
    "eu2": ("European Union", "European Union EU2"),
    "eu_other": ("European Union", "European Union Other"),
    "non_eu": ("Non-European Union", "All"),
    "other_europe": ("Non-European Union", "Other Europe"),
    "asia": ("Non-European Union", "Asia", "All"),
    "middle_east_central_asia": ("Non-European Union", "Asia", "Middle East and Central Asia"),
    "east_asia": ("Non-European Union", "Asia", "East Asia"),
    "south_asia": ("Non-European Union", "Asia", "South Asia"),
    "south_east_asia": ("Non-European Union", "Asia", "South East Asia"),
    "rest_of_world": ("Non-European Union", "Rest of the World", "All"),
    "sub_saharan_africa": ("Non-European Union", "Rest of the World", "Sub-Saharan Africa"),
    "north_africa": ("Non-European Union", "Rest of the World", "North Africa"),
    "north_america": ("Non-European Union", "Rest of the World", "North America"),
    "central_south_america": ("Non-European Union", "Rest of the World", "Central and South America"),
    "oceania": ("Non-European Union", "Rest of the World", "Oceania"),
}
OLD_PATHS: dict[str, tuple[str, ...]] = {
    "all": ("All countries",),
    "eu": ("European Union",),
    "eu15": ("European Union", "European Union EU15"),
    "eu8": ("European Union", "European Union EU8"),
    "non_eu": ("Non-European Union", "All"),
    "commonwealth": ("Non-European Union", "Commonwealth", "All"),
    "old_commonwealth": ("Non-European Union", "Commonwealth", "Old Commonwealth", "All"),
    "australia": ("Non-European Union", "Commonwealth", "Old Commonwealth", "Australia"),
    "canada": ("Non-European Union", "Commonwealth", "Old Commonwealth", "Canada"),
    "new_zealand": ("Non-European Union", "Commonwealth", "Old Commonwealth", "New Zealand"),
    "south_africa": ("Non-European Union", "Commonwealth", "Old Commonwealth", "South Africa"),
    "new_commonwealth": ("Non-European Union", "Commonwealth", "New Commonwealth", "All"),
    "other_african": ("Non-European Union", "Commonwealth", "New Commonwealth", "Other African"),
    "indian_subcontinent": ("Non-European Union", "Commonwealth", "New Commonwealth", "Indian Subcontinent"),
    "new_commonwealth_other": ("Non-European Union", "Commonwealth", "New Commonwealth", "Other"),
    "other_foreign": ("Non-European Union", "Other Foreign", "All"),
    "remainder_of_europe": ("Non-European Union", "Other Foreign", "Remainder of Europe"),
    "united_states": ("Non-European Union", "Other Foreign", "United States of America"),
    "rest_of_america": ("Non-European Union", "Other Foreign", "Rest of America"),
    "middle_east": ("Non-European Union", "Other Foreign", "Middle East"),
    "other_foreign_other": ("Non-European Union", "Other Foreign", "Other"),
}

# Hierarchy, restated here by hand (not imported from the connector).
NEW_PARENT = {
    "eu": "all", "non_eu": "all",
    "eu15": "eu", "eu8": "eu", "eu2": "eu", "eu_other": "eu",
    "other_europe": "non_eu", "asia": "non_eu", "rest_of_world": "non_eu",
    "middle_east_central_asia": "asia", "east_asia": "asia", "south_asia": "asia",
    "south_east_asia": "asia",
    "sub_saharan_africa": "rest_of_world", "north_africa": "rest_of_world",
    "north_america": "rest_of_world", "central_south_america": "rest_of_world",
    "oceania": "rest_of_world",
}
OLD_PARENT = {
    "eu": "all", "non_eu": "all",
    "eu15": "eu", "eu8": "eu",
    "commonwealth": "non_eu", "other_foreign": "non_eu",
    "old_commonwealth": "commonwealth", "new_commonwealth": "commonwealth",
    "australia": "old_commonwealth", "canada": "old_commonwealth",
    "new_zealand": "old_commonwealth", "south_africa": "old_commonwealth",
    "other_african": "new_commonwealth", "indian_subcontinent": "new_commonwealth",
    "new_commonwealth_other": "new_commonwealth",
    "remainder_of_europe": "other_foreign", "united_states": "other_foreign",
    "rest_of_america": "other_foreign", "middle_east": "other_foreign",
    "other_foreign_other": "other_foreign",
}
OLD_INCOMPLETE = {"eu"}  # shows EU15 and EU8 only; EU2 and the rest are not listed

Key = tuple[str, str, str, str, int, str, str]  # grouping, area, flow, kind, year, bound, revision


def field(notes: str, key: str) -> str:
    prefix = f"{key}="
    for part in notes.split(";"):
        chunk = part.strip()
        if chunk.startswith(prefix):
            return chunk.split("=", 1)[1]
    return ""


def clean(text: str) -> str:
    """Remove footnote digits ("Asia3" -> "Asia") but keep real ones ("EU15")."""
    text = text.replace("\xa0", " ").strip()
    if re.search(r"EU\d+$", text):
        return text
    return re.sub(r"\d+$", "", text).strip()


def header_paths(
    sheet: xlrd.sheet.Sheet, first_row: int, est_row: int, stop_col: int | None = None
) -> dict[int, tuple[str, ...]]:
    """Map each *Estimate* column to its header path, from the header text alone.

    Header rows ``first_row`` .. ``est_row-1`` hold merged cells. A header applies
    to every column to its right until a new header appears in the same row,
    and a new header in a higher row clears the rows below it.
    Columns from ``stop_col`` onward (the "Original Estimates" block, which is
    labelled "All countries" too) are not groups and are read separately.
    """
    rows = range(first_row, est_row)
    current: dict[int, str] = {}
    out: dict[int, tuple[str, ...]] = {}
    for c in range(1, stop_col if stop_col is not None else sheet.ncols):
        for r in rows:
            text = clean(str(sheet.cell_value(r, c)))
            if text and "Census Revisions" not in text and "Original Estimates" not in text:
                current[r] = text
                for lower in rows:
                    if lower > r:
                        current.pop(lower, None)
        if str(sheet.cell_value(est_row, c)).strip() == "Estimate":
            path: list[str] = []
            for r in rows:
                if r in current and (not path or path[-1] != current[r]):
                    path.append(current[r])
            out[c] = tuple(path)
    return out


def original_col(sheet: xlrd.sheet.Sheet, first_row: int, est_row: int) -> int:
    for r in range(first_row, est_row):
        for c in range(sheet.ncols):
            if "Original Estimates" in str(sheet.cell_value(r, c)):
                return c
    raise ValueError("no Original Estimates column")


def read_sheet(path: Path, sheet_name: str, grouping: str, first_row: int, est_row: int) -> tuple[
    dict[Key, float], Counter[str], int
]:
    """Independent read: ``key -> thousands as published`` plus counts of z / : cells."""
    paths = NEW_PATHS if grouping == "new" else OLD_PATHS
    kind_of = {p: k for k, p in paths.items()}
    sheet = xlrd.open_workbook(path).sheet_by_name(sheet_name)
    orig = original_col(sheet, first_row, est_row)
    columns = header_paths(sheet, first_row, est_row, stop_col=orig)
    mapped = {c: kind_of[p] for c, p in columns.items() if p in kind_of}
    unmapped = [p for c, p in columns.items() if p not in kind_of]
    if unmapped:
        raise ValueError(f"{sheet_name}: unrecognised header paths {unmapped}")

    cells: dict[Key, float] = {}
    markers: Counter[str] = Counter()
    area = flow = None
    for r in range(sheet.nrows):
        first = str(sheet.cell_value(r, 0)).strip()
        if first in AREAS:
            area, flow = AREAS[first], None
            continue
        if first in FLOWS:
            flow = FLOWS[first]
            continue
        year_text = first.replace(".0", "")
        if not (year_text.isdigit() and len(year_text) == 4 and area and flow):
            continue
        year = int(year_text)
        original = sheet.cell_value(r, orig)
        for c, kind in mapped.items():
            for offset, bound in ((0, "central"), (1, "ci95")):
                value = sheet.cell_value(r, c + offset)
                if isinstance(value, str):
                    if value.strip():  # blank cells are not data and not markers
                        markers[value.strip()] += 1
                    continue
                revision = (
                    "census_2011_revised"
                    if kind == "all" and isinstance(original, float)
                    else "as_published"
                )
                cells[(grouping, area, flow, kind, year, bound, revision)] = value
        if isinstance(original, float):
            cells[(grouping, area, flow, "all", year, "central", "original")] = original
            cells[(grouping, area, flow, "all", year, "ci95", "original")] = sheet.cell_value(r, orig + 1)
    return cells, markers, len(mapped)


def notes_revision_table(path: Path) -> dict[int, tuple[float, float, float]]:
    """The Notes sheet's own table: year -> (revised, original, difference), thousands."""
    sheet = xlrd.open_workbook(path).sheet_by_name("Contents and Notes")
    out: dict[int, tuple[float, float, float]] = {}
    for r in range(sheet.nrows):
        # The table sits a couple of columns in; find the year cell, take the 3 numbers after it.
        for c in range(sheet.ncols - 3):
            year = str(sheet.cell_value(r, c)).strip().replace(".0", "")
            values = [sheet.cell_value(r, c + i) for i in (1, 2, 3)]
            if year.isdigit() and len(year) == 4 and all(isinstance(v, float) for v in values):
                out[int(year)] = (values[0], values[1], values[2])
                break
    return out


def main() -> None:
    checks: list[tuple[str, str, str, str]] = []

    def add(cid: str, name: str, ok: bool, note: str = "", warn: bool = False) -> None:
        checks.append((cid, name, "pass" if ok else ("warn" if warn else "fail"), note))

    add("V1", "Both raw workbooks match their pinned checksums",
        all(sha256_file(p) == s for p, s in PINS.items()),
        ", ".join(sha256_file(p)[:12] + "…" for p in PINS))

    with CURATED.open(encoding="utf-8", newline="") as handle:
        obs = list(csv.DictReader(handle))
    by_series = Counter(field(r["notes"], "series") for r in obs)
    add("V2", "Two series, nothing else", set(by_series) == {"LTIM-2.02-new", "LTIM-2.02-old"},
        f"{len(obs):,} rows: {dict(by_series)}")

    curated: dict[Key, float] = {}
    duplicate = 0
    for r in obs:
        n = r["notes"]
        key: Key = (
            field(n, "grouping"), field(n, "area"), field(n, "flow"), field(n, "kind"),
            int(r["period_start"][:4]), field(n, "bound"), field(n, "revision"),
        )
        if key in curated:
            duplicate += 1
        curated[key] = float(r["value"])
    add("V3", "No duplicate observation identity", duplicate == 0, f"{duplicate} duplicates")

    new_cells, new_marks, new_cols = read_sheet(NEW_FILE, "Table 2.02", "new", 15, 18)
    old_cells, old_marks, old_cols = read_sheet(OLD_FILE, "Table 2.02a", "old", 11, 15)
    add("V4", "Every column found by header text (19 new groups, 21 old groups)",
        (new_cols, old_cols) == (19, 21), f"new {new_cols}, old {old_cols}")

    # Independent cells are thousands as published; curated is persons, emigration positive.
    expected: dict[Key, float] = {}
    for source in (new_cells, old_cells):
        for key, thousands in source.items():
            flow, bound = key[2], key[5]
            sign = -1.0 if (flow == "emigration" and bound == "central") else 1.0
            expected[key] = sign * thousands * 1000.0
    missing = set(expected) - set(curated)
    extra = set(curated) - set(expected)
    add("V5", "Same cells in the file and in the raw workbooks",
        not missing and not extra, f"{len(missing)} missing, {len(extra)} extra of {len(expected):,}")
    wrong = [k for k in expected if k in curated and curated[k] != expected[k]]
    add("V6", "Every curated value equals its raw cell (thousands x 1,000; emigration positive)",
        not wrong, f"{len(wrong)} differ of {len(expected):,}")

    z_cells = new_marks.get("z", 0) + old_marks.get("z", 0)
    colon_cells = new_marks.get(":", 0) + old_marks.get(":", 0)
    other_marks = {m: n for m, n in (new_marks + old_marks).items() if m not in {"z", ":"}}
    zero_from_marker = [
        k for k, v in curated.items() if v == 0.0 and k not in expected
    ]
    add("V7", "z (not applicable) and : (not available) are absent, never zero",
        not other_marks and not zero_from_marker,
        f"{z_cells} 'z' and {colon_cells} ':' cells skipped; other markers {other_marks or 'none'}")

    # --- arithmetic on curated rows only ---------------------------------------------
    def get(grouping: str, area: str, flow: str, kind: str, year: int,
            revision: str = "as_published") -> float | None:
        return curated.get((grouping, area, flow, kind, year, "central", revision))

    revised_years = {"new": range(2004, 2012), "old": range(2001, 2012)}
    first_year = {"new": 2004, "old": 1991}
    last_year = {"new": 2019, "old": 2015}

    bad_net: list[str] = []
    gaps: list[str] = []
    for g in ("new", "old"):
        for area in ("uk", "ew"):
            for y in range(first_year[g], last_year[g] + 1):
                imm = get(g, area, "immigration", "all", y)
                emi = get(g, area, "emigration", "all", y)
                is_rev = area == "uk" and y in revised_years[g]
                net = get(g, area, "net", "all", y, "original" if is_rev else "as_published")
                if None in (imm, emi, net) or abs((imm - emi) - net) > 1500:
                    bad_net.append(f"{g}/{area}/{y}")
                if is_rev:
                    rev = get(g, area, "net", "all", y, "census_2011_revised")
                    gaps.append(f"{y}:{(rev - (imm - emi)) / 1000:+.0f}k")
    add("V8", "Inflow minus outflow equals published net (original figure where census-revised)",
        not bad_net, f"{len(bad_net)} fail; revised minus (in-out) shows the 2011 Census effect")

    parent_of = {"new": NEW_PARENT, "old": OLD_PARENT}
    bad_sum: list[str] = []
    checked_sums = 0
    for g in ("new", "old"):
        kids: dict[str, list[str]] = defaultdict(list)
        for kid, parent in parent_of[g].items():
            kids[parent].append(kid)
        for area in ("uk", "ew"):
            for flow in ("immigration", "emigration"):
                for y in range(first_year[g], last_year[g] + 1):
                    for parent, children in kids.items():
                        p = get(g, area, flow, parent, y)
                        total = sum(get(g, area, flow, k, y) or 0.0 for k in children)
                        tol = (len(children) + 1) * 500.0
                        checked_sums += 1
                        ok = (total <= (p or 0) + tol) if (g == "old" and parent in OLD_INCOMPLETE) \
                            else (p is not None and abs(p - total) <= tol)
                        if not ok:
                            bad_sum.append(f"{g}/{area}/{flow}/{y}/{parent}")
    add("V9", "Groups add up to their parent within rounding (old EU: children never exceed it)",
        not bad_sum, f"{checked_sums:,} sums, {len(bad_sum)} fail")

    # --- the Notes-sheet table (independent place in each workbook) -------------------
    table_new = notes_revision_table(NEW_FILE)
    table_old = notes_revision_table(OLD_FILE)
    problems: list[str] = []
    for grouping, table in (("new", table_new), ("old", table_old)):
        for y, (rev, orig, diff) in table.items():
            if y not in revised_years[grouping]:
                continue
            c_rev = get(grouping, "uk", "net", "all", y, "census_2011_revised")
            c_orig = get(grouping, "uk", "net", "all", y, "original")
            if (c_rev, c_orig) != (rev * 1000, orig * 1000) or abs((rev - orig) - diff) > 1:
                problems.append(f"{grouping}/{y}")
    add("V10", "Revised and original UK net match the Notes-sheet revision table, both editions",
        not problems and len(table_new) == 11 and len(table_old) == 11,
        f"{len(table_new)} + {len(table_old)} years compared; {len(problems)} differ")

    # --- 2016 edition's new-grouping table vs the 2020 edition ---------------------------
    # Table 2.02b has one header row fewer than 2.02a: headers rows 11-13, "Estimate" row 14.
    b_cells, _marks, b_cols = read_sheet(OLD_FILE, "Table 2.02b", "new", 11, 14)
    diffs = [
        (k, b_cells[k], new_cells[k]) for k in b_cells
        if k in new_cells and b_cells[k] != new_cells[k]
    ]
    shared = sum(1 for k in b_cells if k in new_cells)
    biggest = max((abs(a - b) for _k, a, b in diffs), default=0.0)
    # Exact count both editions must share (so a failed read cannot pass quietly):
    #   19 groups x 12 years (2004-2015) x 2 areas x 3 flows x 2 bounds   = 2,736
    #   less 36 "z" cells (EU2 before 2007: 3 years x 2 bounds x 6 blocks)
    #   less  8 ":" cells (no interval on the 2004-2011 census-revised UK net)
    #   plus 16 original-estimate cells (UK net, 2004-2011: 8 years x 2 bounds)
    expected_shared = 19 * 12 * 2 * 3 * 2 - 36 - 8 + 16
    add("V11", "2004-2015 new-grouping cells: 2016 edition vs 2020 edition (ONS revisions between editions)",
        b_cols == 19 and shared == expected_shared and len(diffs) / max(shared, 1) < 0.05,
        f"{b_cols} groups; {len(diffs)} of {shared:,} shared cells differ (largest {biggest:.0f}k); "
        "informational, the 2020 edition is the one stored", warn=True)

    # --- old and new agree on All countries where they overlap -----------------------------
    mismatch = [
        (area, flow, y)
        for area in ("uk", "ew") for flow in ("immigration", "emigration", "net") for y in range(2004, 2016)
        for rev in ("as_published", "census_2011_revised")
        if (a := get("old", area, flow, "all", y, rev)) is not None
        and (b := get("new", area, flow, "all", y, rev)) is not None and a != b
    ]
    add("V12", "Old and new series agree on All countries in 2004-2015", not mismatch,
        f"{len(mismatch)} differ; groups are not compared because the classifications differ")

    # --- the ONS bulletin claim -------------------------------------------------------------
    positive = {
        y: (get("old" if y <= 2015 else "new", "uk", "net", "all", y, "census_2011_revised")
            or get("old" if y <= 2015 else "new", "uk", "net", "all", y) or 0)
        for y in range(1991, 2020)
    }
    since_1994 = all(positive[y] > 0 for y in range(1994, 2020))
    early = {y: positive[y] / 1000 for y in (1991, 1992, 1993)}
    add("V13", "UK net migration is positive in every year 1994-2019 (ONS bulletin 2018)", since_1994,
        "1991-1993: " + ", ".join(f"{y} {v:+.0f}k" for y, v in early.items()))

    # --- shape, units, geography ------------------------------------------------------------
    add("V14", "Unit persons; final; UK or England and Wales; flows positive; ci95 non-negative",
        all(r["unit"] == "persons" and r["observation_status"] == "final"
            and r["geography_code"] in {"K02000001", "K04000001"} for r in obs)
        and all(float(r["value"]) >= 0 for r in obs if field(r["notes"], "flow") != "net")
        and all(float(r["value"]) >= 0 for r in obs if field(r["notes"], "bound") == "ci95"))
    pairs_ok = all(
        field(r["notes"], "grouping") == ("old" if "old" in field(r["notes"], "series") else "new")
        and (field(r["notes"], "kind") in (OLD_PATHS if field(r["notes"], "grouping") == "old" else NEW_PATHS))
        for r in obs
    )
    add("V15", "Each row's kind belongs to its own grouping's classification", pairs_ok)
    add("V16", "Every series fits one API request (limit 10,000); whole indicator also fits",
        max(by_series.values()) <= 10_000 and len(obs) <= 10_000,
        f"largest series {max(by_series.values()):,}; total {len(obs):,}")

    # --- information only: how far from the administrative series? ---------------------------
    def table1(path: Path) -> dict[int, float]:
        out: dict[int, float] = {}
        with path.open(encoding="utf-8", newline="") as handle:
            for r in csv.DictReader(handle):
                if field(r["notes"], "nationality") == "all" and r["period_end"].endswith("-12-31"):
                    out[int(r["period_end"][:4])] = float(r["value"])
        return out

    admin = {"immigration": table1(TABLE1_IMM), "emigration": table1(TABLE1_EMI), "net": table1(TABLE1)}
    gap_rows: list[str] = []
    for y in range(2012, 2020):
        series = "new"
        survey = {f: get(series, "uk", f, "all", y,
                         "census_2011_revised" if (f == "net" and y in revised_years["new"]) else "as_published")
                  for f in ("immigration", "emigration", "net")}
        if all(admin[f].get(y) is not None and survey[f] is not None for f in survey):
            gap_rows.append(
                f"| {y} | " + " | ".join(
                    f"{survey[f] / 1000:,.0f}k vs {admin[f][y] / 1000:,.0f}k" for f in ("immigration", "emigration", "net")
                ) + " |"
            )
    add("V17", "Information: survey series vs administrative series at year ending December (not a pass/fail)",
        True, f"{len(gap_rows)} overlapping years shown below; they differ by method, so are never joined")

    passed = sum(1 for c in checks if c[2] == "pass")
    warned = sum(1 for c in checks if c[2] == "warn")
    failed = sum(1 for c in checks if c[2] == "fail")
    lines = [
        "# QA report — 2026-12-01",
        "",
        "**Owner:** Validation (read-only)",
        "**Package:** People PE-G2-02R LTIM Table 2.02, country of last or next residence (1991-2019, discontinued)",
        "**Script:** `validation.qa_people_g2_02r_ltim_historical_2026_12_01`",
        "",
        "## Scope",
        f"- People file: `{INDICATOR}` (two series: `LTIM-2.02-new`, `LTIM-2.02-old`)",
        f"- Raw: `{NEW_FILE.relative_to(REPO_ROOT)}` and `{OLD_FILE.relative_to(REPO_ROOT)}`",
        "- Method: independent re-read by header text; cross-checks against the Notes-sheet "
        "revision table, the 2016 edition's Table 2.02b, the old/new overlap and the 2018 bulletin",
        "",
        "## Checks",
        "| ID | Check | Result | Notes |",
        "|----|-------|--------|-------|",
    ]
    for cid, name, result, note in checks:
        lines.append(f"| {cid} | {name} | {result} | {note} |")
    lines += [
        "",
        "## Survey vs administrative series (information only)",
        "UK, year ending December, All countries. Survey = this indicator (new series, "
        "census-revised net where applicable). Administrative = LTIM Table 1 (indicators "
        "`long-term-international-*`).",
        "",
        "| Year | Immigration | Emigration | Net |",
        "|------|-------------|------------|-----|",
        *gap_rows,
        "",
        "## 2011 Census effect on UK net migration",
        "Revised net minus (inflow minus outflow), thousands, by year: " + ", ".join(gaps[:8]) + " (new series; "
        "the old series adds 2001-2003).",
        "",
        "## Summary",
        f"- **{passed} pass / {warned} warn / {failed} fail**",
        "- Blockers: none" if failed == 0 else "- Blockers: fix fails before Ready",
        "- Ready: recommended" if failed == 0 else "- Ready: not recommended",
        "- Finding: the table is two classifications, not one 1991-2019 series. 1991-2003 exists only under "
        "the old groups; the new groups start in 2004. Never merge or compare groups across them.",
        "- Finding: groups sum to the original net, not the census-revised net, for 2001-2011. "
        "Both are stored and labelled.",
        "- Caveats: country of last or next residence is not nationality or birth country; EU membership "
        "changes over time; rounded to thousands; discontinued; never joined to the administrative LTIM.",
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
