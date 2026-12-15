"""Validation QA — People `lfs-regional-households-and-families` (ONS LFS, regions).

What this does (plain language)
-------------------------------
People turned two ONS spreadsheets into a CSV of 4,884 rows. This script does
*not* trust that work. It:

1. re-hashes both raw workbooks and compares with the manifest, the connector
   pins and the SHA-256 values in the hand-off brief;
2. re-reads every place sheet in both workbooks with its own small reader
   (it does not import ``people.connectors``) and compares every curated row
   with the raw cell: value (x1000 for thousands), place, category, year,
   CV class, 95% confidence interval and the ``gap`` symbol;
3. checks keys, row counts, scope (no UK / Northern Ireland, Wales and Scotland
   comparison-only, 2015-2025 only);
4. checks additivity (nine regions -> England, size bands -> all households,
   family types and child groups -> totals), allowing for ONS rounding to
   whole thousands;
5. checks every caveat claim in the manifest against the text in the workbooks
   and the wording of the labels.

It is read-only: it never edits People data, Notion or the cloud database.

Run (from the repo root):
    cd src && uv run python -m validation.qa_people_lfs_regional_households_families_2026_12_02

Python notes for a beginner
- ``openpyxl`` reads .xlsx files (https://openpyxl.readthedocs.io/).
- ``collections.Counter`` counts things (https://docs.python.org/3/library/collections.html).
- Spreadsheet counts are rounded to whole thousands, so a rounding bound of
  +-0.5 thousand per number is the honest tolerance when adding numbers up.
"""

from __future__ import annotations

import re
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path

from openpyxl import load_workbook

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

from .people_qa_common import Report, cell, load_curated, manifest, manifest_checksums, workbook_text

INDICATOR = "lfs-regional-households-and-families"
FOLDER = PEOPLE_DATA / INDICATOR
RAW_DIR = FOLDER / "raw/2026-12-02"
HH_FILE = RAW_DIR / "householdsizebyregionscountries2025.xlsx"
FAM_FILE = RAW_DIR / "familiesbyregionscountries2025.xlsx"
HH_SHA = "a9db3df47cd05072a1d51c5f222da4e9c5cfa19af88f22b903a6032e72b80720"
FAM_SHA = "e7660351194a85c1ecea731ddced843e238222af0d5379d029958b31a37bbb0b"
CONNECTOR = REPO_ROOT / "src/people/connectors/lfs_regional_households_families.py"
REPORT_PATH = REPO_ROOT / "data/qa/qa_report_people_lfs_regional_households_families_2026-12-02.md"

YEARS = list(range(2015, 2026))

# My own place table (sheet name -> GSS code, label, geo_level, comparison_only).
PLACES = {
    "North_East": ("E12000001", "North East", "region", False),
    "North_West": ("E12000002", "North West", "region", False),
    "Yorkshire_and_The_Humber": ("E12000003", "Yorkshire and The Humber", "region", False),
    "East_Midlands": ("E12000004", "East Midlands", "region", False),
    "West_Midlands": ("E12000005", "West Midlands", "region", False),
    "East": ("E12000006", "East of England", "region", False),
    "London": ("E12000007", "London", "region", False),
    "South_East": ("E12000008", "South East", "region", False),
    "South_West": ("E12000009", "South West", "region", False),
    "England": ("E92000001", "England", "country", False),
    "Wales": ("W92000004", "Wales", "country", True),
    "Scotland": ("S92000003", "Scotland", "country", True),
}
REGION_CODES = [c for c, _l, lvl, _x in PLACES.values() if lvl == "region"]
ENGLAND = "E92000001"

HH_LABELS = {
    "one person": "one",
    "two people": "two",
    "three people": "three",
    "four people": "four",
    "five people": "five",
    "six or more people": "six_plus",
    "six people": "six",
    "seven or more people": "seven_plus",
    "all households": "all",
    "average household size (number of people)": "average",
}
FAM_TYPES = {
    "married couple family": "married_couple",
    "civil partner couple family": "civil_partner_couple",
    "opposite-sex cohabiting couple family": "cohabiting_opposite_sex",
    "same-sex cohabiting couple family": "cohabiting_same_sex",
    "lone parent family": "lone_parent",
    "lone mother family": "lone_mother",
    "lone father family": "lone_father",
    "all families": "all",
}
FAM_CHILDREN = {
    "no children": "none",
    "dependent children": "dependent",
    "non-dependent children only": "non_dependent_only",
    "no children or non-dependent children only": "none_or_non_dependent_only",
}

# Key = (place code, year, kind, category, children).
Key = tuple[str, int, str, str, str]


@dataclass(frozen=True)
class RawCell:
    est: float | None
    est_sym: str
    cv: str  # raw CV text (class letter or symbol)
    ci: float | None
    ci_sym: str
    sheet: str
    row_label: str
    cell_ref: str


# --------------------------------------------------------------------------
# 1. Read the raw workbooks (my own reader)
# --------------------------------------------------------------------------


def _columns(header: tuple[object, ...]) -> dict[int, dict[str, int]]:
    cols: dict[int, dict[str, int]] = {}
    for idx, text in enumerate(header):
        if not isinstance(text, str):
            continue
        m = re.match(r"^(\d{4}) (Estimate|CV|CI ?\+/-)", re.sub(r"\s+", " ", text.strip()))
        if m:
            key = "ci" if m.group(2).startswith("CI") else ("cv" if m.group(2) == "CV" else "est")
            cols.setdefault(int(m.group(1)), {})[key] = idx
    return cols


def _col_letter(idx: int) -> str:
    out = ""
    n = idx + 1
    while n:
        n, rem = divmod(n - 1, 26)
        out = chr(65 + rem) + out
    return out


def read_raw(path: Path, kind: str) -> tuple[dict[Key, RawCell], list[str]]:
    """Return ``{key: RawCell}`` for every (place, year, row) cell, plus warnings."""
    out: dict[Key, RawCell] = {}
    problems: list[str] = []
    wb = load_workbook(path, read_only=True, data_only=True)
    try:
        for sheet, (code, *_rest) in PLACES.items():
            rows = list(wb[sheet].iter_rows(values_only=True))
            head_i = next(i for i, r in enumerate(rows) if r and isinstance(r[0], str) and r[0].startswith("Number of"))
            cols = _columns(rows[head_i])
            if sorted(cols) != YEARS:
                problems.append(f"{sheet}: years in header {sorted(cols)}")
            current_type = ""
            for offset, row in enumerate(rows[head_i + 1 :], start=head_i + 2):
                if not row or row[0] is None or not str(row[0]).strip():
                    continue
                text = str(row[0]).replace("\xa0", " ")
                indent = len(text) - len(text.lstrip(" "))
                label = re.sub(r"\s+", " ", re.sub(r"\[note \d+\]", "", text)).strip().lower()
                if kind == "households":
                    if label not in HH_LABELS:
                        problems.append(f"{sheet} r{offset}: unknown household label {label!r}")
                        continue
                    cat, children, k = HH_LABELS[label], "", "households"
                else:
                    if label in FAM_TYPES:  # family type (top level, or lone mother / father)
                        current_type = FAM_TYPES[label]
                        cat, children = current_type, "all"
                    elif label in FAM_CHILDREN and indent >= 3 and current_type:
                        cat, children = current_type, FAM_CHILDREN[label]
                    else:
                        problems.append(f"{sheet} r{offset}: unknown family label {label!r}")
                        continue
                    k = "families"
                for year, c in cols.items():
                    est, est_sym = cell(row[c["est"]])
                    ci, ci_sym = cell(row[c["ci"]]) if "ci" in c else (None, "blank")
                    out[(code, year, k, cat, children)] = RawCell(
                        est=est,
                        est_sym=est_sym,
                        cv=str(row[c["cv"]]).strip() if row[c["cv"]] is not None else "",
                        ci=ci,
                        ci_sym=ci_sym,
                        sheet=sheet,
                        row_label=str(row[0]).strip(),
                        cell_ref=f"{sheet}!{_col_letter(c['est'])}{offset}",
                    )
    finally:
        wb.close()
    return out, problems


# --------------------------------------------------------------------------
# 2. Helpers over curated rows
# --------------------------------------------------------------------------


@dataclass(frozen=True)
class Cur:
    key: Key
    value: float | None
    unit: str
    label: str
    status: str
    notes: dict[str, str]
    period: tuple[str, str]
    raw_notes: str


def curated_rows() -> tuple[list[Cur], int]:
    out: list[Cur] = []
    unparsed = 0
    for o in load_curated(INDICATOR):
        if "_unparsed" in o.notes:
            unparsed += 1
            continue
        n = o.notes
        kind = "households" if n["kind"] in ("households_by_size", "average_household_size") else "families"
        cat = (n.get("household_size") or "average") if kind == "households" else n["family_type"]
        children = "" if kind == "households" else n["children"]
        key = (o.geography_code, int(o.period_end[:4]), kind, cat, children)
        out.append(Cur(key, o.value, o.unit, o.geography_label, o.status, n, (o.period_start, o.period_end), o.raw_notes))
    return out, unparsed


def expected_scale(kind: str, cat: str) -> float:
    return 1.0 if (kind == "households" and cat == "average") else 1000.0


def half_width(cat: str, kind: str) -> float:
    """Rounding half-width of one published number, in the raw unit."""
    return 0.005 if (kind == "households" and cat == "average") else 0.5


def cv_class_from_ratio(cv: float) -> str:
    return "a" if cv <= 5 else "b" if cv <= 10 else "c" if cv <= 20 else "d"


# --------------------------------------------------------------------------
# 3. The checks
# --------------------------------------------------------------------------


def main() -> None:
    obs, unparsed = curated_rows()
    man = manifest(INDICATOR)
    rep = Report(
        indicator=INDICATOR,
        title="People — ONS LFS households and families by region (England regions, Wales, Scotland), 2015–2025",
        script="qa_people_lfs_regional_households_families_2026_12_02",
        report_path=REPORT_PATH,
        caveat=(
            "Survey estimate, not census; class c/d cells are low precision; Wales and Scotland are comparison-only; "
            "no UK total and no Northern Ireland."
        ),
    )
    rep.scope_lines += [
        f"- Raw: `{HH_FILE.relative_to(REPO_ROOT)}`",
        f"- Raw: `{FAM_FILE.relative_to(REPO_ROOT)}`",
        f"- Curated: `{(FOLDER / 'curated/observations.csv').relative_to(REPO_ROOT)}` ({len(obs):,} rows)",
        f"- Manifest: `{(FOLDER / 'manifest.yaml').relative_to(REPO_ROOT)}`",
        "- Registry row: does not exist yet (clerk creating it); Notion not touched",
    ]

    # ---- 1. Checksums -------------------------------------------------
    digests = {HH_FILE.name: sha256_file(HH_FILE), FAM_FILE.name: sha256_file(FAM_FILE)}
    mani = {Path(p).name: s for p, s in manifest_checksums(INDICATOR).items()}
    connector_text = CONNECTOR.read_text(encoding="utf-8")
    rep.expect(
        "K1",
        "Raw checksums match the manifest",
        digests == mani and set(mani) == set(digests),
        "; ".join(f"{n}: computed {d[:16]}… manifest {mani.get(n, 'MISSING')[:16]}…" for n, d in digests.items()),
    )
    rep.expect(
        "K2",
        "Raw checksums match the hand-off brief and the connector pins",
        digests == {HH_FILE.name: HH_SHA, FAM_FILE.name: FAM_SHA} and HH_SHA in connector_text and FAM_SHA in connector_text,
        "both files hash to the SHA-256 values given in the brief; the same values are pinned in the connector source",
    )
    register = FOLDER / "source_register.csv"
    rep.add(
        "K3",
        "Source register matches the raw files",
        "pass" if register.exists() else "warn",
        "source_register.csv present"
        if register.exists()
        else "No source_register.csv in the indicator folder (AGENTS.md layout lists one; e.g. civil-partnership-formations has one). "
        "The manifest raw_evidence block carries the URLs, dates and checksums, so evidence is intact; ask People / the clerk to add the register.",
    )
    ev_ok = all(
        e.get("retrieved_at") and e.get("official_release_date") == "2026-04-17" and e["source_url"].endswith(Path(e["path"]).name)
        for e in man["raw_evidence"]
    )
    rep.expect(
        "K4",
        "Manifest evidence has retrieval timestamps, release date 2026-04-17 and file URLs matching the raw file names",
        ev_ok,
        f"{len(man['raw_evidence'])} evidence entries",
    )

    # ---- 2. Reconcile every row to its cell --------------------------
    raw_hh, prob_hh = read_raw(HH_FILE, "households")
    raw_fam, prob_fam = read_raw(FAM_FILE, "families")
    raw = {**raw_hh, **raw_fam}
    rep.expect(
        "R0",
        "Raw workbooks parse cleanly with my own reader (12 place sheets each, 2015–2025, every row label recognised)",
        not prob_hh and not prob_fam and len(raw_hh) == 1320 and len(raw_fam) == 3564,
        f"households cells {len(raw_hh)} (12 places × 10 rows × 11 years = 1320); families cells {len(raw_fam)} "
        f"(12 × 27 rows × 11 = 3564); problems {prob_hh + prob_fam or 'none'}",
    )
    est_syms = Counter(r.est_sym for r in raw.values() if r.est_sym)
    cur_by_key: dict[Key, Cur] = {}
    dupes: list[Key] = []
    for o in obs:
        if o.key in cur_by_key:
            dupes.append(o.key)
        cur_by_key[o.key] = o

    mismatches: list[str] = []
    counts = Counter()
    for key, r in raw.items():
        o = cur_by_key.get(key)
        if o is None:
            mismatches.append(f"missing curated row for {r.cell_ref} {key}")
            counts["raw cell without curated row"] += 1
            continue
        scale = expected_scale(key[2], key[3])
        want_val = None if r.est is None else r.est * scale
        want_cv = r.cv.lower() if r.cv.lower() in {"a", "b", "c", "d"} else ""
        want_ci = None if r.ci is None else r.ci * scale
        code, label, level, comparison = next(p for p in PLACES.values() if p[0] == key[0])
        n = o.notes
        problems = []
        if (o.value is None) != (want_val is None) or (want_val is not None and abs(o.value - want_val) > 1e-6):
            problems.append(f"value {o.value} != {want_val}")
        if n.get("cv", "") != want_cv:
            problems.append(f"cv {n.get('cv', '')!r} != {want_cv!r}")
        got_ci = n.get("ci95")
        if (got_ci is None) != (want_ci is None) or (want_ci is not None and abs(float(got_ci) - want_ci) > 1e-6):
            problems.append(f"ci95 {got_ci} != {want_ci}")
        want_gap = r.est_sym if r.est_sym else ""
        if n.get("gap", "") != want_gap:
            problems.append(f"gap {n.get('gap', '')!r} != {want_gap!r}")
        if o.label != label or n.get("geo_level") != level:
            problems.append(f"place {o.label}/{n.get('geo_level')} != {label}/{level}")
        want_unit = "people per household" if key[3] == "average" and key[2] == "households" else key[2]
        if o.unit != want_unit:
            problems.append(f"unit {o.unit!r} != {want_unit!r}")
        if o.period != (f"{key[1]}-01-01", f"{key[1]}-12-31"):
            problems.append(f"period {o.period}")
        if o.status != ("final" if want_val is not None else "missing"):
            problems.append(f"status {o.status}")
        want_kind = {"households": "households_by_size", "families": "families"}[key[2]]
        if key[2] == "households" and key[3] == "average":
            want_kind = "average_household_size"
        if n.get("kind") != want_kind:
            problems.append(f"kind {n.get('kind')} != {want_kind}")
        if problems:
            counts["rows with a mismatch"] += 1
            mismatches.append(f"{r.cell_ref} ({r.row_label.strip()}, {key[1]}): " + "; ".join(problems))
        else:
            counts["rows matched"] += 1
    extra = [k for k in cur_by_key if k not in raw]
    counts["curated rows with no raw cell"] = len(extra)
    hh_matched = sum(1 for k in cur_by_key if k in raw_hh and k[2] == "households")
    fam_matched = sum(1 for k in cur_by_key if k in raw_fam and k[2] == "families")
    rep.expect(
        "R1",
        "Every curated row reconciles to its raw cell (value ×1000, place, category, year, CV class, CI, gap, unit, period)",
        not mismatches and not extra and counts["rows matched"] == len(obs) == 4884,
        f"{counts['rows matched']:,} of {len(obs):,} rows match; mismatches {len(mismatches)}; curated rows with no raw cell {len(extra)}; "
        f"households matched {hh_matched:,}, families matched {fam_matched:,}",
    )
    rep.expect(
        "R2",
        "Reverse check: all 4,884 raw cells appear in the curated file (nothing dropped)",
        counts["raw cell without curated row"] == 0 and len(raw) == len(obs),
        f"{len(raw):,} raw cells vs {len(obs):,} curated rows; estimate symbols in raw {dict(est_syms) or 'none'}",
    )
    int_ok = all(
        float(r.est).is_integer() and (r.ci is None or float(r.ci).is_integer())
        for k, r in raw.items()
        if not (k[2] == "households" and k[3] == "average") and r.est is not None
    )
    rep.expect(
        "R3",
        "Counts are published as whole thousands (so ×1000 is exact) and average household size is kept unscaled",
        int_ok and all(cur_by_key[k].value == raw[k].est for k in raw if k[3] == "average" and k[2] == "households"),
        "every raw count and CI is an integer; the 132 average-household-size rows equal the raw cell with no multiplier",
    )

    # ---- 3. Keys and row counts --------------------------------------
    identity = Counter((o.period, o.key[0], o.raw_notes) for o in obs)
    n_hh = sum(1 for o in obs if o.key[2] == "households")
    n_fam = sum(1 for o in obs if o.key[2] == "families")
    rep.expect(
        "S1",
        "No duplicate (indicator, period, geography, kind, size/type, children) keys",
        not dupes and len(cur_by_key) == len(obs) and all(v == 1 for v in identity.values()) and unparsed == 0,
        f"{len(dupes)} duplicate keys; {sum(1 for v in identity.values() if v > 1)} duplicate (period, geography, notes) identities "
        f"(this is what the cloud identity hash uses); {unparsed} unparsed notes",
    )
    rep.expect("S2", "Row counts by file: 1,320 household rows and 3,564 family rows", (n_hh, n_fam) == (1320, 3564), f"{n_hh:,} household rows (incl. 132 average size), {n_fam:,} family rows")
    rep.expect(
        "S3",
        "indicator_id, source_version and basis labels are uniform on every row",
        {o.notes.get("basis") for o in obs} == {"survey_estimate"}
        and {o.notes.get("measure_type") for o in obs} == {"survey"}
        and len({o.raw_notes.split(";")[0] for o in obs if o.key[2] == "families"}) == 1,
        f"basis {dict(Counter(o.notes.get('basis') for o in obs))}; measure_type {dict(Counter(o.notes.get('measure_type') for o in obs))}",
    )

    # ---- 4. Additivity ------------------------------------------------
    def val(src: dict, code: str, year: int, kind: str, cat: str, children: str = ""):
        """Return (number in thousands, status). status 'ok', 'w' (counts as 0) or 'u' (unknown)."""
        item = src.get((code, year, kind, cat, children))
        if item is None:
            return None, "absent"
        value = item.est if isinstance(item, RawCell) else item.value
        sym = item.est_sym if isinstance(item, RawCell) else item.notes.get("gap", "")
        if value is not None:
            return (value if isinstance(item, RawCell) else value / 1000.0), "ok"
        return (0.0 if sym == "w" else None), ("w" if sym == "w" else "u")

    cur_src = {o.key: o for o in obs}
    categories = sorted({(k[2], k[3], k[4]) for k in raw if not (k[2] == "households" and k[3] == "average")})

    def region_check(src: dict) -> tuple[int, int, list[str]]:
        tested = skipped = 0
        bad: list[str] = []
        for kind, cat, ch in categories:
            for year in YEARS:
                parts = [val(src, c, year, kind, cat, ch) for c in REGION_CODES]
                eng = val(src, ENGLAND, year, kind, cat, ch)
                if eng[0] is None or any(p[0] is None for p in parts):
                    skipped += 1
                    continue
                tested += 1
                bound = 0.5 * (len(parts) + 1) + 1e-9
                diff = sum(p[0] for p in parts) - eng[0]
                if abs(diff) > bound:
                    bad.append(f"{kind}/{cat}/{ch or '-'} {year}: regions {sum(p[0] for p in parts):g}k vs England {eng[0]:g}k (diff {diff:+g}k, bound ±{bound:g}k)")
        return tested, skipped, bad

    t_raw, s_raw, bad_raw = region_check(raw)
    t_cur, s_cur, bad_cur = region_check(cur_src)
    rep.add(
        "A1",
        "Nine English regions sum to England (every category and year, within ONS rounding ±5k)",
        "pass" if not bad_cur else ("warn" if len(bad_cur) <= len(bad_raw) else "fail"),
        f"curated: {t_cur} sums tested ({s_cur} skipped because a part is [u]); {len(bad_cur)} outside rounding. "
        f"raw workbook itself: {t_raw} tested, {len(bad_raw)} outside rounding. "
        + ("; ".join(bad_cur[:4]) if bad_cur else "all within the rounding bound"),
    )

    def sum_check(src: dict, groups: list[tuple[str, str, list[tuple[str, str]], tuple[str, str]]]) -> tuple[int, int, list[str]]:
        tested = skipped = 0
        bad: list[str] = []
        for name, kind, parts_spec, total_spec_cat in groups:
            for code, *_r in PLACES.values():
                for year in YEARS:
                    parts = [val(src, code, year, kind, c, ch) for c, ch in parts_spec]
                    total = val(src, code, year, kind, total_spec_cat[0], total_spec_cat[1])
                    if total[0] is None or any(p[0] is None for p in parts):
                        skipped += 1
                        continue
                    tested += 1
                    bound = 0.5 * (len(parts) + 1) + 1e-9
                    diff = sum(p[0] for p in parts) - total[0]
                    if abs(diff) > bound:
                        bad.append(f"{name} {code} {year}: parts {sum(p[0] for p in parts):g}k vs total {total[0]:g}k (diff {diff:+g}k, bound ±{bound:g}k)")
        return tested, skipped, bad

    size_groups = [
        ("sizes→all", "households", [(s, "") for s in ("one", "two", "three", "four", "five", "six_plus")], ("all", "")),
        ("six+seven→six_plus", "households", [("six", ""), ("seven_plus", "")], ("six_plus", "")),
    ]
    t, s, b_cur = sum_check(cur_src, size_groups[:1])
    _, _, b_raw = sum_check(raw, size_groups[:1])
    rep.add(
        "A2",
        "Size bands one…five + six_plus sum to all households (all places and years, within rounding)",
        "pass" if not b_cur else ("warn" if len(b_cur) <= len(b_raw) else "fail"),
        f"{t} sums tested, {s} skipped; curated outside rounding {len(b_cur)}; raw workbook outside rounding {len(b_raw)}. "
        + ("; ".join(b_cur[:3]) if b_cur else ""),
    )
    t2, s2, b2_cur = sum_check(cur_src, size_groups[1:])
    _, _, b2_raw = sum_check(raw, size_groups[1:])
    rep.add(
        "A3",
        "six + seven_plus equal six_plus (they are parts of it, so they are never added to it)",
        "pass" if not b2_cur else ("warn" if len(b2_cur) <= len(b2_raw) else "fail"),
        f"{t2} sums tested, {s2} skipped ([u] seven-plus); outside rounding {len(b2_cur)} (raw {len(b2_raw)})",
    )
    # Anyone adding six + seven_plus + six_plus would double count: show the size of the mistake and that no total row mixes them.
    dbl = [o for o in obs if o.key[2] == "households" and o.key[3] in ("six", "seven_plus") and o.notes.get("household_size") not in ("six", "seven_plus")]
    rep.expect(
        "A4",
        "`six` and `seven_plus` rows are labelled as separate categories (not merged into six_plus)",
        not dbl and {o.key[3] for o in obs if o.key[2] == "households"} == {"one", "two", "three", "four", "five", "six_plus", "six", "seven_plus", "all", "average"},
        "household_size values present: one, two, three, four, five, six_plus, six, seven_plus, all (+ average rows); "
        "consumers must add only one…five and six_plus, or one…six and seven_plus, never all of them",
    )
    # Family groups: table sums use their own category keys.

    def fam_sum(src: dict) -> tuple[int, int, list[str]]:
        tested = skipped = 0
        bad: list[str] = []
        specs: list[tuple[str, list[tuple[str, str]], tuple[str, str]]] = [
            (f"{n} children→type", [(c, k) for k in ks], (c, "all"))
            for n, ks in (
                ("married", ("none", "dependent", "non_dependent_only")),
                ("cohab-opp", ("none", "dependent", "non_dependent_only")),
                ("civil", ("none_or_non_dependent_only", "dependent")),
                ("cohab-same", ("none_or_non_dependent_only", "dependent")),
                ("lone-parent", ("dependent", "non_dependent_only")),
                ("lone-mother", ("dependent", "non_dependent_only")),
                ("lone-father", ("dependent", "non_dependent_only")),
                ("all", ("none", "dependent", "non_dependent_only")),
            )
            for c in [{"married": "married_couple", "cohab-opp": "cohabiting_opposite_sex", "civil": "civil_partner_couple",
                       "cohab-same": "cohabiting_same_sex", "lone-parent": "lone_parent", "lone-mother": "lone_mother",
                       "lone-father": "lone_father", "all": "all"}[n]]
        ]
        specs.append(("types→all", [(c, "all") for c in ("married_couple", "civil_partner_couple", "cohabiting_opposite_sex", "cohabiting_same_sex", "lone_parent")], ("all", "all")))
        specs.append(("mother+father→lone_parent", [("lone_mother", "all"), ("lone_father", "all")], ("lone_parent", "all")))
        for name, parts_spec, total_spec in specs:
            for code, *_r in PLACES.values():
                for year in YEARS:
                    parts = [val(src, code, year, "families", c, ch) for c, ch in parts_spec]
                    total = val(src, code, year, "families", total_spec[0], total_spec[1])
                    if total[0] is None or any(p[0] is None for p in parts):
                        skipped += 1
                        continue
                    tested += 1
                    bound = 0.5 * (len(parts) + 1) + 1e-9
                    diff = sum(p[0] for p in parts) - total[0]
                    if abs(diff) > bound:
                        bad.append(f"{name} {code} {year}: parts {sum(p[0] for p in parts):g}k vs total {total[0]:g}k (diff {diff:+g}k, bound ±{bound:g}k)")
        return tested, skipped, bad

    tf, sf, bf_cur = fam_sum(cur_src)
    _, _, bf_raw = fam_sum(raw)
    rep.add(
        "A5",
        "Families: child groups sum to each family type; family types sum to all families; lone mother + lone father = lone parent",
        "pass" if not bf_cur else ("warn" if len(bf_cur) <= len(bf_raw) else "fail"),
        f"{tf} sums tested ([w] counted as 0, [u] skipped: {sf}); curated outside rounding {len(bf_cur)}; raw workbook outside rounding {len(bf_raw)}. "
        + ("; ".join(bf_cur[:3]) if bf_cur else ""),
    )

    # Average household size vs sizes (bounded cross-check of the average row)
    bad_avg: list[str] = []
    tested_avg = 0
    for code, *_r in PLACES.values():
        for year in YEARS:
            cnt = {s: val(cur_src, code, year, "households", s)[0] for s in ("one", "two", "three", "four", "five", "six_plus", "six", "seven_plus", "all")}
            avg = cur_src[(code, year, "households", "average", "")].value
            if avg is None or cnt["all"] in (None, 0) or any(cnt[s] is None for s in ("one", "two", "three", "four", "five", "six_plus")):
                continue
            tested_avg += 1
            low_big = 6.0 * cnt["six_plus"]
            high_big = 12.0 * cnt["six_plus"]
            base = sum(i * cnt[s] for i, s in enumerate(("one", "two", "three", "four", "five"), start=1))
            lo = (base + low_big) / cnt["all"] - 0.03
            hi = (base + high_big) / cnt["all"] + 0.03
            if not lo <= avg <= hi:
                bad_avg.append(f"{code} {year}: avg {avg} outside [{lo:.2f}, {hi:.2f}]")
    rep.expect(
        "A6",
        "Average household size is consistent with the size counts (between the 6-person floor and a 12-person cap for the six_plus group)",
        not bad_avg,
        f"{tested_avg} place-years tested; outside bound {len(bad_avg)} {bad_avg[:3] or ''}",
        otherwise="warn",
    )

    # ---- 5. Scope -----------------------------------------------------
    codes = Counter(o.key[0] for o in obs)
    labels = {o.label for o in obs}
    comp = {o.key[0]: o.notes.get("comparison_only", "") for o in obs}
    comp_rows = Counter((o.key[0], o.notes.get("comparison_only", "")) for o in obs)
    bad_comp = [(c, v) for (c, v) in comp_rows if (c in ("W92000004", "S92000003")) != (v == "yes")]
    years = Counter(o.key[1] for o in obs)
    rep.expect(
        "G1",
        "No Northern Ireland and no UK-total rows (12 places only)",
        set(codes) == {p[0] for p in PLACES.values()}
        and not any(c.startswith("N") or c.startswith("K") for c in codes)
        and not any("northern ireland" in l.lower() or "united kingdom" in l.lower() for l in labels)
        and all(v == 407 for v in codes.values()),
        f"{len(codes)} place codes, {sorted(codes.values())[0]}–{sorted(codes.values())[-1]} rows each ({dict(codes)})",
    )
    rep.expect(
        "G2",
        "Wales and Scotland rows carry comparison_only=yes on every row; no other place does",
        not bad_comp and comp_rows[("W92000004", "yes")] == 407 and comp_rows[("S92000003", "yes")] == 407,
        f"Wales yes={comp_rows[('W92000004', 'yes')]}, Scotland yes={comp_rows[('S92000003', 'yes')]}; "
        f"rows with the flag on any other place: {sum(n for (c, v), n in comp_rows.items() if v == 'yes' and c not in ('W92000004', 'S92000003'))}",
    )
    rep.expect(
        "G3",
        "Years 2015–2025 only; every year present for every place; no year before 2015",
        set(years) == set(YEARS) and all(n == 444 for n in years.values()),
        f"{min(years)}–{max(years)}; {dict(sorted(years.items()))}",
    )
    rep.expect(
        "G4",
        "England is a separate country-level row (not summed into regions) and the ten family and household categories repeat for each place",
        {o.notes["geo_level"] for o in obs if o.key[0] == ENGLAND} == {"country"}
        and {o.notes["geo_level"] for o in obs if o.key[0] in REGION_CODES} == {"region"},
        f"geo_level by place: {dict(Counter((o.key[0], o.notes['geo_level']) for o in obs if o.key[0] in (ENGLAND, 'E12000001')))}",
    )

    # ---- 6. CV class, CI, gap handling --------------------------------
    finals = [o for o in obs if o.value is not None]
    missings = [o for o in obs if o.value is None]
    cv_dist = Counter(o.notes.get("cv", "") for o in finals)
    rep.expect(
        "Q1",
        "Every row with an estimate has a CV class a–d and a numeric 95% CI; no stray symbols in cv=",
        all(o.notes.get("cv") in {"a", "b", "c", "d"} and o.notes.get("ci95") not in (None, "") for o in finals),
        f"{len(finals):,} value rows; CV classes {dict(sorted(cv_dist.items()))}",
    )
    rep.expect(
        "Q2",
        "Rows with no usable estimate ([u] low reliability, [w] none estimated) have no value, no cv, no ci95 and a gap= symbol",
        all(o.status == "missing" and o.value is None and "cv" not in o.notes and "ci95" not in o.notes and o.notes.get("gap") in ("u", "w") for o in missings)
        and Counter(o.notes.get("gap") for o in missings) == Counter({"u": 135, "w": 100}),
        f"{len(missings)} missing rows: {dict(Counter(o.notes.get('gap') for o in missings))}; none carries a number that could be charted as firm",
    )
    # Class d / CV agrees with ratio CI/estimate (raw-level internal consistency)
    inconsistent: list[str] = []
    tested_cv = 0
    for key, r in raw.items():
        if r.est is None or r.ci is None or r.est <= 0:
            continue
        hw = half_width(key[3], key[2])
        cv = r.cv.lower()
        if cv not in {"a", "b", "c", "d"}:
            continue
        tested_cv += 1
        lo = 100 * max(r.ci - hw, 0) / (1.96 * (r.est + hw))
        hi = 100 * (r.ci + hw) / (1.96 * max(r.est - hw, hw))
        bounds = {"a": (0, 5), "b": (5, 10), "c": (10, 20), "d": (20, 1e9)}[cv]
        if hi < bounds[0] - 1e-9 or lo > bounds[1] + 1e-9:
            direction = "published class is MORE cautious than the CI implies" if hi < bounds[0] else "published class is LESS cautious than the CI implies"
            inconsistent.append(f"{r.cell_ref} {r.row_label.strip()} {key[1]}: est {r.est:g}k, CI ±{r.ci:g}k, class {cv}; implied CV {lo:.1f}–{hi:.1f}% ({direction})")
    less_cautious = [i for i in inconsistent if "LESS" in i]
    rows_hit = Counter(i.split(" ", 1)[1].rsplit(" ", 1)[0].split(":")[0].rsplit(" ", 1)[0] for i in inconsistent)
    affected_years = sorted({int(m.group(1)) for i in inconsistent if (m := re.search(r" (\d{4}):", i))})
    rep.add(
        "Q3",
        "CV class is consistent with the published CI (CV = SE/estimate; CI = 1.96 × SE) on every raw cell, allowing for rounding",
        "pass" if not inconsistent else "warn",
        f"{tested_cv:,} cells tested; {len(inconsistent)} differ. Rows affected {dict(rows_hit)}; years {affected_years}. "
        f"In {len(inconsistent) - len(less_cautious)} of {len(inconsistent)} the ONS class is MORE cautious than the CI implies, so no figure is made to look firmer than ONS says. "
        "The curated file copies ONS faithfully (R1), so this is a source property, not a People error; do not 'correct' it, and keep the published class.",
    )
    rep.section("CV class vs CI differences in the raw workbook (item 6)", [f"- {i}" for i in inconsistent] or ["- none"])
    # Header layout: for each year the Estimate, CV and CI columns must be adjacent (est, est+1, est+2).
    layout_bad: list[str] = []
    for path_, kind_ in ((HH_FILE, "households"), (FAM_FILE, "families")):
        wb_ = load_workbook(path_, read_only=True, data_only=True)
        try:
            for sheet_ in PLACES:
                rows_ = list(wb_[sheet_].iter_rows(values_only=True))
                head_ = next(r for r in rows_ if r and isinstance(r[0], str) and r[0].startswith("Number of"))
                for yr, c_ in _columns(head_).items():
                    if not (c_["cv"] == c_["est"] + 1 and c_["ci"] == c_["est"] + 2):
                        layout_bad.append(f"{kind_}/{sheet_}/{yr}")
        finally:
            wb_.close()
    rep.expect(
        "R4",
        "Header layout: for every place and year the Estimate, CV and CI+/- columns are adjacent and in that order (no shifted columns)",
        not layout_bad,
        f"24 sheets × 11 years checked; irregular {layout_bad[:5] or 'none'}",
    )
    d_rows = [o for o in finals if o.notes["cv"] == "d"]
    wide = [o for o in d_rows if float(o.notes["ci95"]) >= (o.value if o.key[3] != "average" or o.key[2] != "households" else o.value)]
    rep.add(
        "Q4",
        "Class d rows are identified on the row so a consumer can dot or withhold them (they must not appear as firm figures)",
        "pass" if all("cv=d" in o.raw_notes for o in d_rows) else "fail",
        f"{len(d_rows)} value rows are class d (households {sum(1 for o in d_rows if o.key[2] == 'households')}, families {sum(1 for o in d_rows if o.key[2] == 'families')}); "
        "every one carries cv=d and ci95 in notes, so the cloud rows keep the flag. Validation cannot check the UI here: "
        "the explorer must read cv= and show class d as unreliable (not a solid figure).",
    )
    rep.add(
        "Q5",
        "Class d rows whose ±CI is at least as large as the estimate (lower bound would be ≤ 0)",
        "warn" if wide else "pass",
        f"{len(wide)} of {len(d_rows)} class d rows have ci95 ≥ value (ONS 'Statistical robustness' note: set a negative lower bound to zero). "
        "The manifest does not mention this; the UI must clamp the lower bound at zero when drawing ranges.",
    )
    gap_w = [o for o in missings if o.notes.get("gap") == "w"]
    gap_u = [o for o in missings if o.notes.get("gap") == "u"]
    rep.add(
        "Q6",
        "`gap` handling: [u] = low reliability / sample < 3; [w] = no people estimated. Both kept as visible gaps, not zeros",
        "warn",
        f"{len(gap_u)} [u] rows and {len(gap_w)} [w] rows are stored as missing (value empty). Treatment is conservative and honest, but "
        "[w] is not the same as [u]: ONS says [w] means none were recorded or none exist. A chart should read gap=w as "
        "'none estimated' (not 'no data') and must not plot a gap as zero. Needs a UI/glossary line; not a load blocker.",
    )

    # ---- 7. Caveats vs workbook text ---------------------------------
    hh_text = workbook_text(HH_FILE)
    fam_text = workbook_text(FAM_FILE)
    both = hh_text + " " + fam_text

    def in_both(*needles: str) -> bool:
        return all(n in hh_text and n in fam_text for n in needles)

    rep.expect("M1", "Caveat: 'Survey estimates' — both covers say the source is the Labour Force Survey, a household survey", in_both("source: labour force survey", "household survey"), "Cover sheet: 'The LFS is a household survey of people in the UK'; 'This publication uses the April to June quarter each year.'")
    rep.expect("M2", "Caveat: April–June quarter each year", in_both("april to june quarter"), "Cover sheet line 'This publication uses the April to June quarter each year.'")
    rep.expect("M3", "Caveat: counts rounded, parts may not sum", in_both("totals may not sum due to rounding"), "Every place sheet: 'Totals may not sum due to rounding.'; table headers say '(thousands)'; all raw counts are whole thousands (R3)")
    rep.expect(
        "M4",
        "Caveat: COVID — LFS data collection and weighting changed from 2020",
        in_both("march 2020 onwards", "housing tenure", "reweighted", "june 2022"),
        "Sheet 'Covid-19 and LFS': non-response bias changed for interviews from March 2020; tenure added to weighting from Jan–Mar 2020; "
        "reweighting to HMRC RTI growth (July 2021) and a further reweight in June 2022 that changed 2020 and 2021 estimates and CIs",
    )
    rep.expect(
        "M5",
        "Caveat: Wales and Scotland are for comparison; official estimates come from the Welsh Government and NRS",
        in_both("national records of scotland", "welsh government", "making comparisons with estimates for the uk as a whole", "should be used when analysing household estimates at national and sub-national level"),
        "Cover sheet: LFS estimates 'should be used when making comparisons with estimates for the UK as a whole, or across GB countries'; "
        "NRS / Welsh Government 'publish the official estimates … should be used when analysing household estimates at national and sub-national level'",
    )
    literal = "comparison only" in both or "comparison purposes only" in both
    rep.add(
        "M6",
        "Wording: the phrase 'published for comparison only' (in quotes in the connector docstring) is ONS's own wording",
        "pass" if literal else "warn",
        "The workbooks do not contain the words 'for comparison only' / 'for comparison purposes only'. The substance (use LFS for comparison, official figures for analysis) is on both covers, "
        "so the flag is right, but the connector docstring puts the phrase in quotation marks as if quoting ONS. Low severity; ask People to paraphrase or quote the cover sentence.",
    )
    rep.expect("M7", "Caveat: no Northern Ireland (ONS no longer publishes LFS family/household estimates for NI)", in_both("we no longer publish labour force survey (lfs) based estimates of families and households for northern ireland"), "Cover sheet line 30 in both workbooks")
    rep.expect("M8", "Caveat: no UK total in these tables", "tables 1 to 9" in fam_text and "three nations of great britain" in both and not any(c.startswith("K") for c in codes), "Cover: tabs 1–9 are the nine English regions, 10–12 the three GB nations; no UK sheet in either workbook (and none in curated, G1)")
    small_groups = {"civil_partner_couple", "cohabiting_same_sex", "lone_father", "six_plus"}
    grp = [o for o in finals if o.key[3] in small_groups]
    rest = [o for o in finals if o.key[3] not in small_groups and o.key[3] not in ("six", "seven_plus")]
    share_g = sum(1 for o in grp if o.notes["cv"] == "d") / len(grp)
    share_r = sum(1 for o in rest if o.notes["cv"] == "d") / len(rest)
    rep.expect(
        "M9",
        "Caveat: civil partner, same-sex cohabiting, lone father and six-or-more groups are often class d",
        share_g > 0.4 and share_g > 2 * share_r,
        f"class d share: those four groups {100 * share_g:.0f}% of {len(grp)} value rows vs {100 * share_r:.0f}% of {len(rest)} other rows",
    )
    rep.expect("M10", "Caveat: CV class d means 'unreliable for practical purposes'; CI = 1.96 × SE", in_both("unreliable for practical purposes", "1.96 x standard error"), "Sheet 'Statistical robustness' in both workbooks")
    rep.expect("M11", "Caveat: dependent / non-dependent children follow ONS notes 5 and 6", "dependent children are those living with their parent(s)" in fam_text and "non-dependent children are those living with their parent(s)" in fam_text, "Families workbook 'Notes' sheet, notes 5 and 6 (definitions quoted in full there)")
    rep.expect("M12", "Caveat: series 2015–2025, released 17 April 2026, OGL v3.0", in_both("2015 to 2025", "date published: 17 april 2026") or ("2015 to 2025" in both and "17 april 2026" in both), "Cover sheets; 'You may re-use this document … under the terms of the Open Government Licence v3.0'")
    rep.expect("M13", "Symbols: [u] (sample < 3), [w] (none estimated), [z] (not applicable) are defined on the cover", "[u] = low reliability/unreliable. the estimate has been based on a sample of less than 3." in both and "[w] = no people are estimated" in fam_text, "Cover sheet 'Symbols used within the tables'; [u] in both workbooks, [w] and [z] in the families workbook")
    rep.expect(
        "M14",
        "Transformations: raw has no [x], [z] or blank estimate cells to skip (so no cell was silently dropped)",
        not (set(est_syms) - {"u", "w"}),
        f"estimate-cell symbols in raw: {dict(est_syms)}",
    )
    # Claims not literally in the raw files
    missing_claims = []
    if "census" not in both:
        missing_claims.append("'Survey estimates, not Census counts: will not match Census 2021' — the word census does not appear in either workbook")
    if "much smaller" not in both and "smaller sample" not in both:
        missing_claims.append("'regional samples are much smaller than the UK sample, so regional estimates are less precise' — not in either workbook (covers give only 41,000 households per quarter; each sheet shows wider CIs)")
    if "dwelling" not in both:
        missing_claims.append("'Not a dwelling count (Housing owns stock)' — not in the workbooks (the households workbook defines a household in note 1; 'dwelling' is not used)")
    if "nearest thousand" not in both:
        missing_claims.append("'rounded to the nearest thousand' — workbooks say '(thousands)' and 'Totals may not sum due to rounding'; the phrase 'nearest thousand' is not used (true in effect: R3)")
    if "earlier editions" not in both:
        missing_claims.append("revision_notes: earlier 2021–2024 editions exist as separate files — not stated in the workbooks (outside the file; check against the ONS dataset page)")
    rep.add(
        "M15",
        "Caveat sentences that cannot be found in the raw files",
        "warn" if missing_claims else "pass",
        " | ".join(missing_claims) + " — each is reasonable method knowledge, but is People's wording, not ONS's; label as such or cite the ONS QMG / Census 2021 page.",
    )

    # ---- 8. Labels ----------------------------------------------------
    title, definition, caveats = str(man["title"]), str(man["definition"]), str(man["caveats"])
    rep.expect(
        "L1",
        "'Survey estimate' wording in title, definition and caveats",
        "survey estimate" in title.lower() and "survey estimate" in definition.lower() and "survey estimate" in caveats.lower(),
        f"title: {title!r}; definition begins {definition[:70]!r}; caveats contain 'Survey estimates, not Census counts'",
    )
    causal = re.compile(r"\b(because|caused|causes|due to|leads? to|led to|driven by|result of|as a result|owing to|thanks to|explains?|reason for)\b", re.I)
    text_fields = {k: str(man.get(k) or "") for k in ("title", "definition", "transformations", "caveats", "revision_notes", "status_note", "series_id")}
    hits = {k: causal.findall(v) for k, v in text_fields.items() if causal.search(v)}
    rep.expect(
        "L2",
        "No causes stated in title, definition, transformations, caveats or notes",
        not hits,
        f"scanned {len(text_fields)} text fields for causal wording; hits {hits or 'none'}. The COVID caveat says weighting 'changed from 2020', which is a method fact, not a cause of any trend",
    )
    rep.expect(
        "L3",
        "Units and periods labelled: households / families / people per household; annual; April–June survey stated",
        {o.unit for o in obs} == {"households", "families", "people per household"} and man["frequency"] == "annual" and "April–June" in definition,
        f"units {dict(Counter(o.unit for o in obs))}",
    )
    rep.add(
        "L4",
        "Period convention: rows span 1 Jan–31 Dec of the year although the survey quarter is April–June",
        "warn",
        "period_start/end are the calendar year (same convention as `families-and-households`, so consistent in the sector), but the figure is an April–June snapshot. "
        "source=LFS_Q2 and the source_version carry the quarter on every row; the explorer source line must say 'April–June quarter', not 'calendar-year average'.",
    )
    rep.expect(
        "L5",
        "England ≠ UK: no UK label anywhere; geography text says 'no UK total and no Northern Ireland'",
        "no uk total" in str(man["geography"]).lower() and "no northern ireland" in str(man["geography"]).lower(),
        f"geography: {man['geography']!r}",
    )

    # ---- 9. Registry / cloud-readiness (read-only) -------------------
    url = str(man.get("notion_registry_url") or "")
    rep.add(
        "X1",
        "Registry row URL in manifest",
        "warn" if not url else "pass",
        "notion_registry_url is empty — expected, a clerk is creating the registry row. It must be filled in the manifest before the cloud load, "
        "because the loader writes notion_registry_url to the cloud indicator row. Notion was not touched." if not url else url,
    )
    dims_note = (
        "In the cloud the typed dimension `category` is taken from notes `kind` (households_by_size / average_household_size / families); "
        "household_size, family_type, children, cv, ci95, gap and comparison_only stay in the note text. Every row has a unique "
        "(period, geography, note text) so the identity hash cannot collide (S1)."
    )
    rep.add("X2", "Cloud-load shape: unique identity per row; filter keys live in note text", "pass", dims_note)

    # ---- Samples for the report -------------------------------------
    sample: list[str] = ["| Cell | Row | Year | Raw (k) | CV | CI | Curated value | Curated notes (cv / ci95 / gap) |", "|---|---|---|---|---|---|---|---|"]
    picked: list[Key] = []
    by_class: dict[str, list[Key]] = defaultdict(list)
    for key, r in raw.items():
        if r.est is not None and r.cv.lower() in {"a", "b", "c", "d"} and key[1] == 2025 and key[2] == "families":
            by_class[r.cv.lower()].append(key)
    for cls in "abcd":
        picked += by_class[cls][:: max(1, len(by_class[cls]) // 3)][:3]
    picked += [k for k, r in raw.items() if r.est_sym in ("u", "w")][:2] + [k for k in raw if k[3] == "average" and k[1] == 2020][:1] + [(("W92000004", 2025, "households", "all", ""))]
    for key in picked:
        r, o = raw[key], cur_by_key[key]
        sample.append(
            f"| {r.cell_ref} | {r.row_label.strip()} | {key[1]} | {r.est if r.est is not None else r.est_sym or '–'} | {r.cv} | "
            f"{r.ci if r.ci is not None else r.ci_sym or '–'} | {o.value if o.value is not None else '(missing)'} | "
            f"{o.notes.get('cv', '–')} / {o.notes.get('ci95', '–')} / {o.notes.get('gap', '–')} |"
        )
    rep.section("Reconciliation (item 2)", [
        f"- Raw cells read independently: {len(raw_hh):,} household + {len(raw_fam):,} family = {len(raw):,}.",
        f"- Curated rows matched on value, place, category, year, CV, CI, gap, unit, period and status: **{counts['rows matched']:,}**; mismatches **{len(mismatches)}**.",
        f"- Mismatch detail: {mismatches[:10] or 'none'}",
        "",
        "Sample of cells (2025 families, one or two per CV class; two [u]/[w] cells; one average; Wales households):",
        "",
        *sample,
    ])
    rep.section("Class d and gaps (item 6)", [
        f"- Value rows by CV class: {dict(sorted(cv_dist.items()))} (a precise, b reasonably precise, c acceptable, d unreliable).",
        f"- Missing rows: [u] {len(gap_u)}, [w] {len(gap_w)}.",
        "- Rows are never given a number when the estimate is [u] or [w]. Class d rows are given their number plus cv=d and ci95, so they must be drawn dotted/flagged by the UI.",
    ])
    rep.section("Method notes for the explorer", [
        "- Add only one…five + six_plus (or one…six + seven_plus) to reach all households; never six + seven_plus + six_plus.",
        "- Summing regions to England works to within ±5 thousand (rounding); do not present a rounding difference as a finding.",
        "- Wales and Scotland: label 'comparison only' and point to Welsh Government / NRS household estimates.",
        "- 2020 and 2021 values were reweighted by ONS in 2021/2022; label the break, do not state a cause.",
    ])

    # fix requests (owner: People) for anything not pass
    for cid, _chk, result, notes in rep.checks:
        if result in ("warn", "fail"):
            rep.fix_requests.append(f"- **{cid} ({result})** — {notes}")

    # ---- Verdict, written above the checks ---------------------------
    try:
        rep.write()
    except SystemExit:
        pass
    passes, warns, fails = rep.counts()
    confirmed = fails == 0
    verdict = (
        f"**Verdict: {'Ready recommendation confirmed' if confirmed else 'Ready recommendation NOT confirmed'}**  \n"
        f"**{passes} pass / {warns} warn / {fails} fail** · "
        + ("no check blocks a cloud load; warns need caveat/UI wording or housekeeping (see Fix requests)." if confirmed else "fails must be cleared before cloud load.")
    )
    text = REPORT_PATH.read_text(encoding="utf-8")
    first, rest_text = text.split("\n", 1)
    REPORT_PATH.write_text(f"{first}\n\n{verdict}\n{rest_text}", encoding="utf-8")
    print(f"verdict: {'confirmed' if confirmed else 'NOT confirmed'} — {passes} pass / {warns} warn / {fails} fail")
    if not confirmed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
