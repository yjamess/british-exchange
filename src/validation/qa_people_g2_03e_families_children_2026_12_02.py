"""Validation QA — People PE-G2-03E Families with dependent children (UK LFS).

What this does (plain language)
-------------------------------
1. Re-reads Table 3 (families) and Table 4 (children) from the raw workbook.
2. Compares every curated number, CV class and CI with the raw cell (x 1000).
3. Re-adds one + two + three-or-more children and the family types.
4. Checks "families" and "children" are never mixed (different units).
Read-only: it never edits People data.

Run:  cd src && uv run python -m validation.qa_people_g2_03e_families_children_2026_12_02
"""

from __future__ import annotations

import re
from collections import Counter
from pathlib import Path

from openpyxl import load_workbook

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA

from .people_qa_common import Report, basic_checks, cell, load_curated, manifest_checksums, report_path, workbook_text

INDICATOR = "families-dependent-children"
RAW = PEOPLE_DATA / INDICATOR / "raw/2026-12-01/familiesandhouseholdsuk2025.xlsx"
TABLES = (
    ("3", "families_with_children", "families", "Number of families with dependent"),
    ("4", "dependent_children", "children", "Number of dependent children"),
)
FAMILY = {
    "married couple family": "married_couple",
    "civil partner couple family": "civil_partner_couple",
    "opposite-sex cohabiting couple family": "cohabiting_opposite_sex",
    "same-sex cohabiting couple family": "cohabiting_same_sex",
    "lone parent family": "lone_parent",
    "all families": "all",
}
CHILDREN = {"one child": "one", "two children": "two", "three or more children": "three_plus"}
TYPES_EXCL_ALL = [v for v in FAMILY.values() if v != "all"]

# (kind, family_type, children, year) -> (estimate k, cv, ci k | None, estimate symbol)
Raw = dict[tuple[str, str, str, int], tuple[float | None, str, float | None, str]]


def read_raw(path: Path) -> tuple[Raw, Counter[str]]:
    out: Raw = {}
    symbols: Counter[str] = Counter()
    wb = load_workbook(path, read_only=True, data_only=True)
    try:
        for sheet, kind, _unit, prefix in TABLES:
            rows = list(wb[sheet].iter_rows(values_only=True))
            head = next(i for i, r in enumerate(rows) if str(r[0] or "").startswith(prefix))
            cols: dict[int, dict[str, int]] = {}
            for idx, text in enumerate(rows[head]):
                m = re.match(r"^(\d{4}) (Estimate|CV|CI\+/-)$", str(text or "").strip())
                if m:
                    cols.setdefault(int(m.group(1)), {})[m.group(2)] = idx
            family = ""
            for row in rows[head + 1 :]:
                if row[0] is None or not str(row[0]).strip():
                    continue
                text = str(row[0])
                label = re.sub(r"\[note \d+\]", "", text).strip().lower()
                indented = text.startswith(" ")
                if indented:
                    children = CHILDREN[label]
                elif label in FAMILY:
                    family, children = FAMILY[label], "all"
                else:
                    continue
                for year, c in cols.items():
                    est, sym = cell(row[c["Estimate"]])
                    ci, ci_sym = cell(row[c["CI+/-"]])
                    for key, s in (("estimate", sym), ("ci", ci_sym)):
                        if s:
                            symbols[f"{key}:{s}"] += 1
                    out[(kind, family, children, year)] = (est, str(row[c["CV"]]).strip(), ci, sym)
    finally:
        wb.close()
    return out, symbols


def manifest_claim_checks(rep: Report, raw: Raw, cur: dict, obs: list) -> None:
    """M1–M4: every checkable claim in People's manifest, tested against the raw workbook."""
    text = workbook_text(RAW)
    rep.expect(
        "M1",
        "Manifest: civil-partner [z] cells (before 2005) really are 'not applicable' in the source",
        "december 2005" in text and {k[3] for k, r in raw.items() if r[3] == "z"} == set(range(1996, 2006)),
        "ONS Notes: same-sex civil partnerships introduced in the UK in December 2005; raw [z] years = 1996–2005 exactly",
    )
    rep.expect(
        "M2",
        "Manifest: adult children living at home are 'non-dependent' (definition is ONS's)",
        "non-dependent children are sometimes called adult children" in text and "aged 16 to 18 years in full-time education" in text,
        "ONS Notes 8–9 confirm the dependent / non-dependent split (dependent = under 16, or 16–18 in full-time education)",
    )
    rows = [o for o in obs if o.notes["family_type"] in ("civil_partner_couple", "cohabiting_same_sex") and o.value is not None]
    d_share = sum(1 for o in rows if o.notes.get("cv") == "d") / len(rows)
    rep.expect(
        "M3",
        "Manifest: same-sex cohabiting and civil partner rows are 'often CV class d (unreliable)'",
        d_share >= 0.25,
        f"{sum(1 for o in rows if o.notes.get('cv') == 'd')} of {len(rows)} value rows ({100 * d_share:.0f}%) are CV d; the other types: "
        f"{sum(1 for o in obs if o.value is not None and o.notes['family_type'] not in ('civil_partner_couple', 'cohabiting_same_sex') and o.notes.get('cv') == 'd')} CV d rows",
    )
    other = manifest_checksums("living-alone-by-age-sex")
    mine = manifest_checksums(INDICATOR)
    rep.expect(
        "M4",
        "Manifest: 'Same pinned workbook as families-and-households (SHA-256 identical)'",
        list(mine.values()) == list(other.values()) and sha256_file(RAW) == next(iter(mine.values())),
        f"families-dependent-children and living-alone-by-age-sex both pin {next(iter(mine.values()))[:16]}…, and the file on disk hashes to it",
    )


def main() -> None:
    obs = load_curated(INDICATOR)
    rep = Report(
        indicator=INDICATOR,
        title="People PE-G2-03E Families with dependent children (UK LFS, Families and households 2025 Tables 3 and 4)",
        script="qa_people_g2_03e_families_children_2026_12_02",
        report_path=report_path("03e_families_children"),
        caveat="Families ≠ households; dependent children only; survey estimate — same-sex cohabiting and civil partner rows are CV class c/d.",
    )
    basic_checks(
        rep,
        obs,
        raw_file=RAW,
        expected_rows=1060,
        row_explanation="2 tables (3 = families, 4 = children) × 18 rows (6 family types; the 4 of them married/cohabiting opp-sex/lone parent/All each have a total + one/two/three_plus = 4 rows, civil partner and same-sex have a total only: 4×4+2 = 18) × 30 years (1996–2025) = 1,080 raw cells, minus 20 [z] (civil-partner families 1996–2005, both tables) that People no longer stores = 1,060 rows (the 10 [u] cells stay as missing rows)",
        measure_type="survey",
        geo_levels={"country": 1060},
    )
    raw, symbols = read_raw(RAW)
    cur = {(o.notes["kind"], o.notes["family_type"], o.notes["children"], int(o.period_end[:4])): o for o in obs}
    # A cell that is not stored ([z] civil partner 1996–2005) is a family type that did not exist: 0 when adding up.
    v = lambda kind, fam, ch, y: (cur[(kind, fam, ch, y)].value or 0.0) if (kind, fam, ch, y) in cur else 0.0  # noqa: E731

    bad: list[str] = []
    sym_cells = [(k, r[3]) for k, r in raw.items() if r[0] is None]
    # Rules: [z]/[x] are NOT emitted; [u] is emitted as a value-less missing row with gap=u and no cv class.
    skipped = {k for k, sym in sym_cells if sym in {"z", "x"}}
    expected_keys = set(raw) - skipped
    for key, (est, cv, ci, sym) in raw.items():
        o = cur.get(key)
        if key in skipped:
            if o is not None:
                bad.append(f"{key}: [{sym}] cell should NOT be stored but is ({o.value}/{o.status})")
            continue
        if o is None:
            bad.append(f"missing {key}")
            continue
        if est is None:
            # a [u] in the source must become a MISSING row, never a number
            if o.value is not None or o.status != "missing" or o.notes.get("gap") != sym or o.notes.get("cv", "") not in {"", "a", "b", "c", "d"}:
                bad.append(f"{key}: symbol [{sym}] stored as {o.value}/{o.status}/gap={o.notes.get('gap')}/cv={o.notes.get('cv')}")
            continue
        if o.value is None or abs(o.value - est * 1000) > 0.5:
            bad.append(f"{key}: {o.value} vs {est}k")
        if o.notes.get("cv", "") != (cv if cv in {"a", "b", "c", "d"} else ""):
            bad.append(f"{key}: cv {o.notes.get('cv')} vs {cv}")
        got_ci = o.notes.get("ci95")
        if ci is not None and (got_ci is None or abs(float(got_ci) - ci * 1000) > 0.5):
            bad.append(f"{key}: ci")
    rep.expect(
        "V8",
        "Every curated value / CV / ci95 = raw cell (×1000); every raw symbol → missing row (full reconciliation)",
        not bad and set(cur) == expected_keys,
        f"{len(raw)} raw cells − {len(skipped)} skipped [z]/[x] = {len(expected_keys)} expected vs {len(obs)} curated rows; extra/unexpected curated keys {len(set(cur) - expected_keys)}; mismatches {len(bad)} {bad[:3]}; raw symbol cells {len(sym_cells)}",
    )
    years = {k[3] for k in raw}
    bad_dates = [o for o in obs if o.period_start != f"{o.period_end[:4]}-01-01" or not o.period_end.endswith("-12-31")]
    rep.expect(
        "V9",
        "Periods: calendar years 1996–2025",
        {int(o.period_end[:4]) for o in obs} == set(range(1996, 2026)) == years and not bad_dates,
        f"{min(years)}–{max(years)} ({len(years)} years); bad dates {len(bad_dates)}",
    )
    by_sym = Counter(sym for _, sym in sym_cells)
    zeros = sum(1 for o in obs if o.value == 0)
    rep.expect(
        "V10",
        "No silent zeros where the source has a symbol ([u]/[z])",
        zeros == 0 and all(cur[k].value is None and cur[k].status == "missing" for k, sym in sym_cells if sym == "u"),
        f"raw symbol cells by type {dict(by_sym)}; zero-valued curated rows: {zeros}; the [u] cells are value-less status=missing rows with gap=u; [z] cells are not stored (V10b)",
    )
    z_cells = [k for k, sym in sym_cells if sym == "z"]
    z_rows = [k for k in z_cells if k in cur]
    rep.expect(
        "V10b",
        "[z] (not applicable) cells are NOT stored (fix FR-03E-1a)",
        not z_rows and len(z_cells) == 20,
        f"{len(z_cells)} raw [z] cells (civil-partner families, {min(k[3] for k in z_cells)}–{max(k[3] for k in z_cells)}, both tables; ONS note 4: civil partnerships began Dec 2005); stored rows for them: {len(z_rows)}; curated rows now {len(obs)} = 1,080 − 20",
    )
    bracket_cv = [o for o in obs if o.notes.get("cv", "a") not in {"a", "b", "c", "d"}]
    cv_blank = [o for o in obs if not o.notes.get("cv")]
    rep.expect(
        "V10c",
        "CV note holds only a CV class (a–d) or is empty, never a raw symbol (fix FR-03E-1b)",
        not bracket_cv and all(o.status == "missing" for o in cv_blank),
        f"rows with symbol text in cv: {len(bracket_cv)}; rows with no cv: {len(cv_blank)} (all status=missing [u] rows: {all(o.status == 'missing' for o in cv_blank)}); the symbol is kept only in gap=",
    )
    # V11 2025 spots --------------------------------------------------------------------------
    f_all, c_all, f_lp = v("families_with_children", "all", "all", 2025), v("dependent_children", "all", "all", 2025), v("families_with_children", "lone_parent", "all", 2025)
    rep.expect(
        "V11",
        "2025 spots: families 8,512k; dependent children 14,783k; lone-parent families 1,946k",
        (f_all, c_all, f_lp) == (8_512_000.0, 14_783_000.0, 1_946_000.0),
        f"families {f_all:,.0f}; children {c_all:,.0f}; lone-parent families {f_lp:,.0f} ({100 * f_lp / f_all:.1f}% of families); lone-parent children {v('dependent_children', 'lone_parent', 'all', 2025):,.0f}",
    )

    # V12 one + two + three_plus vs all (per family type, kind, year) ---------------------------
    split_types = ["married_couple", "cohabiting_opposite_sex", "lone_parent", "all"]
    gaps = []
    for kind in ("families_with_children", "dependent_children"):
        for fam in split_types:
            for y in sorted(years):
                s = sum(v(kind, fam, ch, y) for ch in ("one", "two", "three_plus"))
                gaps.append((s - v(kind, fam, "all", y), f"{kind}/{fam}/{y}"))
    worst = max(gaps, key=lambda g: abs(g[0]))
    over = [g for g in gaps if abs(g[0]) > 2000]
    ex25 = {kind: sum(v(kind, "all", ch, 2025) for ch in ("one", "two", "three_plus")) for kind in ("families_with_children", "dependent_children")}
    rep.add(
        "V12",
        "one + two + three_plus ≈ all, per family type, both units, every year",
        "pass" if not over else "warn",
        f"{len(gaps)} cells; worst gap {worst[0]:+,.0f} at {worst[1]}; |gap|>2,000: {len(over)}; 2025 All: families {ex25['families_with_children']:,.0f} vs 8,512,000, children {ex25['dependent_children']:,.0f} vs 14,783,000",
    )

    # V13 family types add to All -------------------------------------------------------------
    tg = []
    for kind in ("families_with_children", "dependent_children"):
        for y in sorted(years):
            s = sum(v(kind, t, "all", y) for t in TYPES_EXCL_ALL)
            tg.append((s - v(kind, "all", "all", y), f"{kind}/{y}"))
    wt = max(tg, key=lambda g: abs(g[0]))
    n_over = sum(1 for g in tg if abs(g[0]) > 3000)
    rep.add(
        "V13",
        "Family types (married + civil partner + cohab opp-sex + same-sex + lone parent) ≈ All families",
        "pass" if n_over == 0 else "warn",
        f"worst gap {wt[0]:+,.0f} at {wt[1]}; years with |gap|>3,000: {n_over}; 2025 families {sum(v('families_with_children', t, 'all', 2025) for t in TYPES_EXCL_ALL):,.0f} vs {f_all:,.0f}",
    )

    # V14 units never mixed ----------------------------------------------------------------------
    units = Counter((o.notes["kind"], o.unit) for o in obs)
    rep.expect(
        "V14",
        "Units never mixed: families_with_children ↔ 'families', dependent_children ↔ 'children'",
        set(units) == {("families_with_children", "families"), ("dependent_children", "children")},
        str(dict(units)),
    )
    # V15 one-child families == one-child children --------------------------------------------------
    diff_one = [
        (fam, y, v("dependent_children", fam, "one", y) - v("families_with_children", fam, "one", y))
        for fam in split_types
        for y in sorted(years)
        if v("families_with_children", fam, "one", y) != v("dependent_children", fam, "one", y)
    ]
    big = [d for d in diff_one if abs(d[2]) > 2000]
    rep.add(
        "V15",
        "One-child families (Table 3) = one-child children (Table 4) — identity check across units",
        "pass" if not big else "fail",
        f"{len(split_types) * len(years)} cells; {len(diff_one)} differ by ≤2,000 (ONS rounds the two tables independently; People matches both raw tables, V8): {diff_one}; differences >2,000: {len(big)}",
    )
    # V16 plausibility: children >= 1*one + 2*two + 3*three_plus -------------------------------------
    viol = []
    for fam in split_types:
        for y in years:
            lower = v("families_with_children", fam, "one", y) + 2 * v("families_with_children", fam, "two", y) + 3 * v("families_with_children", fam, "three_plus", y)
            if v("dependent_children", fam, "all", y) < lower - 3000:
                viol.append(f"{fam}/{y}")
    rep.expect(
        "V16",
        "Plausibility: children ≥ 1×one + 2×two + 3×three_plus families (lower bound)",
        not viol,
        f"violations {len(viol)} {viol[:3]}; 2025 children per family {c_all / f_all:.3f} (14,783k / 8,512k)",
    )
    # V17 dimension coverage + reliability -----------------------------------------------------------
    nosplit = Counter(o.notes["family_type"] for o in obs if o.notes["children"] == "all")
    cv_mix = Counter(o.notes.get("cv") for o in obs if o.notes["family_type"] in ("civil_partner_couple", "cohabiting_same_sex"))
    rep.add(
        "V17",
        "Dimension coverage; unreliable groups flagged",
        "pass" if set(nosplit) == set(FAMILY.values()) else "fail",
        f"family types {sorted(nosplit)}; civil-partner / same-sex rows CV mix {dict(cv_mix)} (UI must show CV c/d as unreliable); value rows without a CV class: {sum(1 for o in obs if o.value is not None and not o.notes.get('cv'))}",
    )
    manifest_claim_checks(rep, raw, cur, obs)
    rep.write()


if __name__ == "__main__":
    main()
