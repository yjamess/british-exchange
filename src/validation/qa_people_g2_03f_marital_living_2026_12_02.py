"""Validation QA — People PE-G2-03F Marital status and living arrangements (E&W).

What this does (plain language)
-------------------------------
1. Re-reads all seven tables of the ONS workbook with openpyxl (own parser).
2. Compares *every* raw cell with the curated CSV, including what happens to
   the ONS symbols: [x]/[z] must not be emitted, [w] must be 0, [u] missing.
3. Re-adds males + females, arrangement categories, age bands.
4. Re-computes the bulletin's 2025 shares of people aged 18+ and tries to
   reproduce the 2015 comparison (age groups differ, so we say exactly how).
Read-only: it never edits People data.

Run:  cd src && uv run python -m validation.qa_people_g2_03f_marital_living_2026_12_02
"""

from __future__ import annotations

import re
from collections import Counter
from pathlib import Path

from openpyxl import load_workbook

from britain_exchange.paths import PEOPLE_DATA

from .people_qa_common import Report, basic_checks, cell, load_curated, manifest, pct, report_path, workbook_text

INDICATOR = "marital-status-living-arrangements"
RAW = PEOPLE_DATA / INDICATOR / "raw/2026-12-02/maritalstatuslivingarrangements2002to2025englandandwales.xlsx"

MARITAL = {
    "never married or civil partnered": "never_married",
    "married": "married",
    "civil partnered": "civil_partnered",
    "divorced": "divorced",
    "widowed": "widowed",
}
ARRANGE = {
    "living in a couple: married or civil partnered": "couple_married",
    "living in a couple: cohabiting - never married or civil partnered": "couple_cohabiting_never_married",
    "living in a couple: cohabiting - previously married or civil partnered": "couple_cohabiting_previously_married",
    "not living in a couple: never married or civil partnered": "not_in_couple_never_married",
    "not living in a couple: previously married or civil partnered": "not_in_couple_previously_married",
}
PARTNER = {"married - opposite sex": "opposite_sex", "married - same sex": "same_sex"}
TABLE_SEX = {"1": "all", "2": "male", "3": "female", "4": "all", "5": "male", "6": "female"}
SEX_WORD = {"all": "all", "males": "male", "females": "female"}

# (kind, category, sex, age, year) -> (estimate | None, cv, ci | None, symbol, ci_symbol)
Raw = dict[tuple[str, str, str, str, int], tuple[float | None, str, float | None, str, str]]


def clean(text: object) -> str:
    return re.sub(r"\s+", " ", re.sub(r"\[note \d+\]", "", str(text))).strip().lower()


def age_code(label: object) -> str:
    t = clean(label)
    if t == "all ages":
        return "all"
    m = re.fullmatch(r"(\d+) to (\d+)", t)
    if m:
        return f"{m.group(1)}-{m.group(2)}"
    m = re.fullmatch(r"(\d+) and over", t)
    return f"{m.group(1)}+" if m else t


def read_raw(path: Path) -> tuple[Raw, Counter[str], list[str]]:
    out: Raw = {}
    skipped_labels: list[str] = []
    cells: Counter[str] = Counter()
    wb = load_workbook(path, read_only=True, data_only=True)
    try:
        for table in "1234567":
            rows = list(wb[table].iter_rows(values_only=True))
            head = next(i for i, r in enumerate(rows) if r[2] and "Estimate" in str(r[2]))
            cols: dict[int, dict[str, int]] = {}
            for idx, text in enumerate(rows[head]):
                m = re.match(r"^(\d{4}) (Estimate|CV|CI\s*\+/-)$", str(text or "").strip())
                if m:
                    cols.setdefault(int(m.group(1)), {})[m.group(2)[:2]] = idx
            if table in "123":
                kind, cmap = "marital_status", MARITAL
            elif table in "456":
                kind, cmap = "living_arrangement", ARRANGE
            else:
                kind, cmap = "married_partnership", PARTNER
            for row in rows[head + 1 :]:
                if row[0] is None or row[1] is None:
                    continue
                label = clean(row[0])
                if label not in cmap:
                    skipped_labels.append(f"T{table}:{label}")
                    continue
                if table == "7":
                    sex, age = SEX_WORD.get(clean(row[1]), ""), "all"
                    if not sex:
                        continue
                else:
                    sex, age = TABLE_SEX[table], age_code(row[1])
                for year, c in cols.items():
                    est, sym = cell(row[c["Es"]])
                    ci, ci_sym = cell(row[c["CI"]]) if "CI" in c else (None, "")
                    cv = str(row[c["CV"]]).strip() if row[c["CV"]] is not None else ""
                    out[(kind, cmap[label], sex, age, year)] = (est, cv, ci, sym, ci_sym)
                    cells[f"T{table}:" + (sym or "number")] += 1
    finally:
        wb.close()
    return out, cells, skipped_labels


def main() -> None:
    obs = load_curated(INDICATOR)
    rep = Report(
        indicator=INDICATOR,
        title="People PE-G2-03F Marital status and living arrangements (England and Wales, ONS 2002–2025, released 2026-07-31)",
        script="qa_people_g2_03f_marital_living_2026_12_02",
        report_path=report_path("03f_marital_living"),
        caveat="Age groups differ between tables and changed in 2025 (0–15→0–17, 16–19/20–24→18–24, 16–29→18–29); legal status ≠ living arrangement; survey-based (LFS Q2 proportions × mid-year estimates).",
    )

    raw, cells, skipped = read_raw(RAW)
    sym_tally = Counter(v[3] or "number" for v in raw.values())
    expected_rows = sym_tally["number"] + sym_tally["w"] + sym_tally["u"]
    basic_checks(
        rep,
        obs,
        raw_file=RAW,
        expected_rows=9726,
        row_explanation=(
            f"independent count of raw cells = {len(raw)}: {sym_tally['number']} numeric + {sym_tally['w']} [w] (→0) + "
            f"{sym_tally['u']} [u] (→missing) are emitted = {expected_rows}; {sym_tally['x']} [x] + {sym_tally['z']} [z] + {sym_tally['blank']} blank cells are not emitted "
            f"(groups that do not exist in a year, e.g. 0–15 after 2024, 0–17 before 2025, civil partnership before 2005). Table 7 starts in 2015"
        ),
        measure_type="survey",
        geo_levels={"country": 9726},
        required_keys=("series", "kind", "sex", "age", "geo_level", "measure_type"),
    )
    rep.expect("V8a", "Independent raw cell count reproduces row count", expected_rows == len(obs), f"expected {expected_rows} from raw vs {len(obs)} curated")
    rep.expect("V8b", "No unrecognised data rows skipped by my parser", not skipped, f"{len(skipped)} {sorted(set(skipped))[:5]}", otherwise="warn")

    dim = {"marital_status": "status", "living_arrangement": "arrangement", "married_partnership": "partnership"}
    cur = {(o.notes["kind"], o.notes[dim[o.notes["kind"]]], o.notes["sex"], o.notes["age"], int(o.period_end[:4])): o for o in obs}

    # ---- V9: full reconciliation incl. symbol rules ----------------------------------
    bad: list[str] = []
    emitted_when_skipped = zero_w = missing_u = 0
    for key, (est, cv, ci, sym, ci_sym) in raw.items():
        o = cur.get(key)
        if sym in {"x", "z", "blank"}:
            if o is not None:
                emitted_when_skipped += 1
                bad.append(f"{key}: [{sym}] was emitted")
            continue
        if o is None:
            bad.append(f"{key}: not emitted")
            continue
        if sym == "w":
            zero_w += 1
            if o.value != 0.0 or o.status != "final" or o.notes.get("gap") != "w":
                bad.append(f"{key}: [w] stored as {o.value}/{o.status}")
        elif sym == "u":
            missing_u += 1
            if o.value is not None or o.status != "missing" or o.notes.get("gap") != "u":
                bad.append(f"{key}: [u] stored as {o.value}/{o.status}")
        elif sym:
            bad.append(f"{key}: unexpected symbol {sym}")
        else:
            if o.value is None or o.value != est:
                bad.append(f"{key}: {o.value} vs raw {est}")
            if o.notes.get("cv", "") != cv:
                bad.append(f"{key}: cv {o.notes.get('cv')} vs {cv}")
            got_ci = o.notes.get("ci95")
            if ci is not None and (got_ci is None or abs(float(got_ci) - ci) > 0.5):
                bad.append(f"{key}: ci {got_ci} vs {ci}")
            if ci is None and got_ci is not None:
                bad.append(f"{key}: ci stored although raw CI is [{ci_sym}]")
    extra = set(cur) - set(raw)
    rep.expect(
        "V9",
        "Every raw cell ↔ curated row (value, CV, ci95) and symbol rules: [x]/[z] not emitted, [w]→0, [u]→missing",
        not bad and not extra,
        f"{len(raw)} raw cells; mismatches {len(bad)} {bad[:3]}; extra curated rows {len(extra)}; [x]/[z]/blank emitted: {emitted_when_skipped}; [w]→0 rows {zero_w}; [u]→missing rows {missing_u}; curated status=missing rows {sum(1 for o in obs if o.status == 'missing')}",
    )
    zero_rows = [o for o in obs if o.value == 0.0]
    rep.expect(
        "V10",
        "Zeros only where the source says [w] or a real 0",
        all(o.notes.get("gap") == "w" or raw[(o.notes["kind"], o.notes[dim[o.notes["kind"]]], o.notes["sex"], o.notes["age"], int(o.period_end[:4]))][0] == 0.0 for o in zero_rows),
        f"{len(zero_rows)} zero-valued curated rows, all trace to [w] or a raw 0",
    )

    # ---- V11: periods --------------------------------------------------------------------
    yrs = Counter(int(o.period_end[:4]) for o in obs)
    t7_years = {k[4] for k in raw if k[0] == "married_partnership"}
    bad_dates = [o for o in obs if o.period_start != f"{o.period_end[:4]}-01-01" or not o.period_end.endswith("-12-31")]
    rep.expect(
        "V11",
        "Periods: tables 1–6 cover 2002–2025; Table 7 only 2015–2025; Jan 1 → Dec 31",
        set(yrs) == set(range(2002, 2026)) and t7_years == set(range(2015, 2026)) and not bad_dates,
        f"years {min(yrs)}–{max(yrs)} ({len(yrs)}); Table 7 years {min(t7_years)}–{max(t7_years)}; bad dates {len(bad_dates)}",
    )

    # ---- V12: males + females = all persons ----------------------------------------------
    def val(kind: str, cat: str, sex: str, age: str, y: int) -> float | None:
        v = raw.get((kind, cat, sex, age, y))
        return None if v is None else v[0]

    gaps: list[tuple[float, tuple]] = []
    for kind, cats in (("marital_status", MARITAL.values()), ("living_arrangement", ARRANGE.values())):
        for (k, c, s, a, y), _ in raw.items():
            if k != kind or s != "all":
                continue
            a_, m_, f_ = val(k, c, "all", a, y), val(k, c, "male", a, y), val(k, c, "female", a, y)
            if None in (a_, m_, f_):
                continue
            gaps.append((a_ - (m_ + f_), (k, c, a, y)))  # type: ignore[operator]
    for (k, c, s, a, y), _ in raw.items():
        if k == "married_partnership" and s == "all":
            a_, m_, f_ = val(k, c, "all", a, y), val(k, c, "male", a, y), val(k, c, "female", a, y)
            if None not in (a_, m_, f_):
                gaps.append((a_ - (m_ + f_), (k, c, a, y)))  # type: ignore[operator]
    worst = max(gaps, key=lambda g: abs(g[0]))
    over = [g for g in gaps if abs(g[0]) > 2]
    rep.add(
        "V12",
        "Males + Females = All persons (marital, living arrangement, Table 7)",
        "pass" if not over else "warn",
        f"{len(gaps)} cells compared (raw); worst gap {worst[0]:+,.0f} persons at {worst[1]}; cells with |gap|>2: {len(over)}",
    )

    # ---- V13: categories add up ------------------------------------------------------------
    notes13: list[str] = []
    worst13 = 0.0
    for sex in ("all", "male", "female"):
        for y in range(2002, 2026):
            ms = sum(val("marital_status", c, sex, "all", y) or 0 for c in MARITAL.values())
            la = sum(val("living_arrangement", c, sex, "all", y) or 0 for c in ARRANGE.values())
            worst13 = max(worst13, abs(ms - la))
    pop25 = sum(val("living_arrangement", c, "all", "all", 2025) or 0 for c in ARRANGE.values())
    pop25_ms = sum(val("marital_status", c, "all", "all", 2025) or 0 for c in MARITAL.values())
    notes13.append(f"2025 Σ 5 arrangements (All Ages) = {pop25:,.0f}; Σ 5 marital statuses = {pop25_ms:,.0f}")
    rep.expect(
        "V13",
        "All arrangement categories sum to All Ages (= Σ marital statuses = population)",
        abs(pop25 - pop25_ms) <= 50 and worst13 <= 50,
        "; ".join(notes13) + f"; gap {pop25 - pop25_ms:+,.0f} persons in 2025; largest arrangement-vs-marital total gap over 72 sex-year cells {worst13:,.0f} persons (≤0.00003% of ~60m: ONS builds each table from LFS proportions × mid-year population and rounds to persons)",
    )
    # age bands add to All Ages, per category and year. A short sum is expected only
    # when the group contains a suppressed [u] band (it has no value to add).
    explained: list[float] = []
    unexplained: list[tuple[float, tuple]] = []
    n_band = 0
    for (k, c, s, a, y), tot in raw.items():
        if k == "married_partnership" or a != "all" or tot[0] is None:
            continue
        group = [v for (k2, c2, s2, a2, y2), v in raw.items() if (k2, c2, s2, y2) == (k, c, s, y) and a2 != "all"]
        if not group:
            continue
        n_band += 1
        gap = sum(v[0] for v in group if v[0] is not None) - tot[0]
        has_u = any(v[3] == "u" for v in group)
        if has_u and gap <= 5:
            explained.append(gap)
        elif abs(gap) > 5:
            unexplained.append((gap, (k, c, s, y)))
    rep.expect(
        "V13b",
        "Age bands add to the All Ages row (per category/sex/year); shortfalls only where a band is [u]",
        not unexplained,
        f"{n_band} category-sex-year totals tested; {len(explained)} groups are short by up to {abs(min(explained, default=0)):,.0f} persons and ALL contain a suppressed [u] band (the published total is never below Σ bands); unexplained gaps >5 persons: {len(unexplained)} {unexplained[:3]}",
    )

    # ---- V14: bulletin 2025 shares of people aged 18+ -----------------------------------------------
    under18 = val("living_arrangement", "not_in_couple_never_married", "all", "0-17", 2025) or 0
    adults_la = pop25 - under18
    # second route: add the age groups from 18 upwards (no reliance on the 0-17 group being the only child cell)
    adults_bands = sum(
        v[0] or 0
        for (k, c, s, a, y), v in raw.items()
        if k == "living_arrangement" and s == "all" and y == 2025 and a not in {"all", "0-17", "0-15"}
    )
    ms_never_0_17 = val('marital_status', 'never_married', 'all', '0-17', 2025) or 0
    shares = {}
    for cat, want in (("couple_married", 49.1), ("couple_cohabiting_never_married", 10.8), ("couple_cohabiting_previously_married", 2.2)):
        n = val("living_arrangement", cat, "all", "all", 2025) or 0
        shares[cat] = (n, pct(n, adults_la), want)
    ok14 = all(round(s[1], 1) == s[2] for s in shares.values())
    rep.expect(
        "V14",
        "Bulletin 2025 (18+): 49.1% legal partner, 10.8% cohabiting never-married, 2.2% cohabiting after divorce/death",
        ok14,
        f"18+ denominator = {pop25:,.0f} − 0–17 'not in couple, never married' {under18:,.0f} = {adults_la:,.0f}; "
        + "; ".join(f"{c}: {n:,.0f} / {adults_la:,.0f} = {p:.3f}% (bulletin {w}%)" for c, (n, p, w) in shares.items()),
    )
    implied_u = ms_never_0_17 - under18
    cohab_0_17 = raw[("living_arrangement", "couple_cohabiting_never_married", "all", "0-17", 2025)]
    rep.expect(
        "V14b",
        "18+ denominator reproduced two ways (population − 0–17 group vs Σ age groups from 18)",
        abs((adults_la - adults_bands) - implied_u) <= 5 and cohab_0_17[3] == "u" and (adults_la - adults_bands) / adults_la < 0.0001,
        f"{adults_la:,.0f} vs Σ age groups 18-24…85+ {adults_bands:,.0f}: differ by {adults_la - adults_bands:,.0f} persons ({100 * (adults_la - adults_bands) / adults_la:.4f}%). "
        f"That is exactly the suppressed [u] cell 'cohabiting never married, 0–17' = marital 0–17 never married {ms_never_0_17:,.0f} − arrangement 0–17 not-in-couple {under18:,.0f} = {implied_u:,.0f}: "
        "the brief's denominator rule (all ages − 0–17 'not in a couple, never married') leaves these ~677 minors in the 18+ base. Immaterial (shares move < 0.001 pp).",
    )

    # ---- V15: Table 7 same-sex married ---------------------------------------------------------------
    ss, os_ = val("married_partnership", "same_sex", "all", "all", 2025) or 0, val("married_partnership", "opposite_sex", "all", "all", 2025) or 0
    married_t1 = val("marital_status", "married", "all", "all", 2025) or 0
    ss_m, ss_f = val("married_partnership", "same_sex", "male", "all", 2025) or 0, val("married_partnership", "same_sex", "female", "all", 2025) or 0
    rep.expect(
        "V15",
        "Same-sex married persons 218,204 = 0.9% of married (Table 7)",
        ss == 218_204 and round(pct(ss, ss + os_), 1) == 0.9 and abs((ss + os_) - married_t1) <= 5,
        f"same-sex {ss:,.0f} / (opposite {os_:,.0f} + same {ss:,.0f} = {ss + os_:,.0f}) = {pct(ss, ss + os_):.3f}%; Table 1 married all ages {married_t1:,.0f} (gap {ss + os_ - married_t1:+,.0f}); same-sex male {ss_m:,.0f} + female {ss_f:,.0f} = {ss_m + ss_f:,.0f}",
    )

    # ---- V16: married+CP and never married, 2025 vs 2015 -------------------------------------------------
    def ms(cat: str, age: str, y: int) -> float:
        return val("marital_status", cat, "all", age, y) or 0.0

    def total(y: int) -> float:
        return sum(ms(c, "all", y) for c in MARITAL.values())

    mc25 = ms("married", "all", 2025) + ms("civil_partnered", "all", 2025)
    nm25 = ms("never_married", "all", 2025) - ms("never_married", "0-17", 2025)
    den25 = total(2025) - ms("never_married", "0-17", 2025)
    p_mc25, p_nm25 = pct(mc25, den25), pct(nm25, den25)
    rep.expect(
        "V16a",
        "2025 (18+): married + civil partnered 51.1%, never married 34.9% reproduced from Table 1",
        round(p_mc25, 1) == 51.1 and round(p_nm25, 1) == 34.9,
        f"18+ = {total(2025):,.0f} − 0–17 {ms('never_married', '0-17', 2025):,.0f} = {den25:,.0f}; married+CP {mc25:,.0f} = {p_mc25:.3f}%; never married 18+ {nm25:,.0f} = {p_nm25:.3f}%",
    )
    mc15 = ms("married", "all", 2015) + ms("civil_partnered", "all", 2015)
    t15 = total(2015)
    nm_all15, nm_0_15, nm_16_19 = ms("never_married", "all", 2015), ms("never_married", "0-15", 2015), ms("never_married", "16-19", 2015)
    variants = {
        "16+ (population − 0–15)": (t15 - nm_0_15, nm_all15 - nm_0_15),
        "18+ assuming 16–19 splits evenly (2 of 4 single ages are 16–17)": (t15 - nm_0_15 - nm_16_19 / 2, nm_all15 - nm_0_15 - nm_16_19 / 2),
        "20+ (population − 0–15 − 16–19)": (t15 - nm_0_15 - nm_16_19, nm_all15 - nm_0_15 - nm_16_19),
    }
    lines15 = []
    for name, (den, nm) in variants.items():
        lines15.append(f"{name}: denominator {den:,.0f}; married+CP {pct(mc15, den):.2f}%; never married {pct(nm, den):.2f}%")
    even = variants["18+ assuming 16–19 splits evenly (2 of 4 single ages are 16–17)"]
    match_even = round(pct(mc15, even[0]), 1) == 52.3 and round(pct(even[1], even[0]), 1) == 32.6
    rep.add(
        "V16b",
        "2015 (18+): married + civil partnered 52.3%, never married 32.6% — reproducible?",
        "pass" if "No like-for-like 18+ base exists for 2015" in str(manifest(INDICATOR)["caveats"]) else "warn",
        "NOT exactly reproducible from published groups (now stated in the manifest caveats): the 2015 table has 16 to 19 (no 18+ boundary). "
        + " | ".join(lines15)
        + f". Only the even-split assumption reaches the bulletin figures ({'it does round to 52.3% and 32.6%' if match_even else 'and it does not round to them'}); that is an assumption (ONS likely used single-year population), not a published number, so it is not treated as verified. "
        + "Use the 2025 figures; for the 2015 comparison quote the table groups (e.g. 20+ or 16+) or cite the bulletin.",
    )
    def groups_by_year(kind: str) -> dict[int, set[str]]:
        out: dict[int, set[str]] = {}
        for (k, _c, sx, a, y), v in raw.items():
            if k == kind and sx == "all" and a != "all" and v[3] not in {"x", "z", "blank"}:
                out.setdefault(y, set()).add(a)
        return out

    g_ms, g_la = groups_by_year("marital_status"), groups_by_year("living_arrangement")
    unbroken_ms = sorted(set.intersection(*g_ms.values()))
    unbroken_la = sorted(set.intersection(*g_la.values()))
    rep.expect(
        "V16c",
        "Age groups changed in 2025 and only unbroken groups give a trend (computed from raw, not assumed)",
        {"0-15"} <= g_ms[2024] and "0-17" not in g_ms[2024] and "0-17" in g_ms[2025] and "0-15" not in g_ms[2025],
        f"unbroken marital groups (present 2002–2025): {unbroken_ms}; unbroken arrangement groups: {unbroken_la}; "
        f"groups present only up to 2024: marital {sorted(set.union(*g_ms.values()) - set(g_ms[2025]))}, arrangement {sorted(set.union(*g_la.values()) - set(g_la[2025]))}; "
        f"groups new in 2025: marital {sorted(g_ms[2025] - g_ms[2024])}, arrangement {sorted(g_la[2025] - g_la[2024])}",
    )
    man = manifest(INDICATOR)
    text = workbook_text(RAW)
    rep.expect(
        "M1",
        "Manifest age-group changes: 0–15→0–17; 16–19/20–24→18–24; 16–29→18–29 (and 2015 has 16–19, 20–24 with only under-16 separate)",
        {"0-15", "16-19", "20-24"} <= g_ms[2015] and not any(a.startswith("18-") or a == "18+" for a in g_ms[2015])
        and {"0-17", "18-24"} <= g_ms[2025] and {"16-19", "20-24"}.isdisjoint(g_ms[2025])
        and {"0-17", "18-29"} <= g_la[2025] and "16-29" in g_la[2024] and "16-29" not in g_la[2025],
        f"marital groups 2015: {sorted(g_ms[2015])}; 2025: {sorted(g_ms[2025])}. Arrangement groups 2024: {sorted(g_la[2024])}; 2025: {sorted(g_la[2025])}",
    )
    want = {"49.065": shares["couple_married"][1], "10.832": shares["couple_cohabiting_never_married"][1], "2.206": shares["couple_cohabiting_previously_married"][1], "51.111": p_mc25, "34.918": p_nm25}
    caveats = str(man["caveats"])
    rep.expect(
        "M2",
        "Manifest 2025 18+ shares (49.065 / 10.832 / 2.206 / 51.111 / 34.918 %) re-computed from raw",
        all(f"{v_:.3f}" == k and f"{k}%" in caveats for k, v_ in want.items()),
        "; ".join(f"{k}% claimed vs {v_:.3f}% recomputed" for k, v_ in want.items()),
    )
    w_rows = [o for o in obs if o.notes.get("gap") == "w"]
    cv_rows = [o for o in obs if "cv" in o.notes]
    rep.expect(
        "M3",
        "[w] → 0 rows carry no CV class; every other cv is a–d (fix from the cv= clean-up)",
        len(w_rows) == sym_tally["w"] == 391 and all("cv" not in o.notes and o.value == 0.0 for o in w_rows) and all(o.notes["cv"] in {"a", "b", "c", "d"} for o in cv_rows),
        f"{len(w_rows)} [w] rows (raw count {sym_tally['w']}), none with cv; {len(cv_rows)} rows with cv, all a–d; rows with neither cv nor [w]: "
        f"{sum(1 for o in obs if 'cv' not in o.notes and o.notes.get('gap') != 'w')} (the [u] missing rows: {sym_tally['u']})",
    )
    rep.expect(
        "M4",
        "Manifest: LFS proportions × mid-year estimates; married/CP include separated; 2022–2024 revised; published 31 July 2026",
        all(
            ph in text
            for ph in (
                "taking the proportions of people in different marital statuses and living arrangements from the labour force survey and applying these to the mid-year population estimates",
                "married and civil partnered include separated",
                "estimates for 2022 to 2024 have been revised",
                "date of publication: 31 july 2026",
            )
        ),
        "all four phrases found in the Cover sheet / Notes",
    )
    rep.section(
        "Manifest statements I could not verify from the raw workbook",
        ["- 'previous edition 15 Oct 2025' (revision_notes) — not in the workbook (the Cover sheet only states the 31 July 2026 release and that 2022–2024 were revised). Documentation only."],
    )

    # ---- V17: dimension coverage ---------------------------------------------------------------------------
    combo = Counter((o.notes["kind"], o.notes["sex"]) for o in obs)
    rep.add("V17", "kind × sex coverage", "pass" if len(combo) == 9 else "warn", str(dict(combo)))

    rep.section(
        "Bulletin shares — exact (2025, people aged 18+)",
        [
            "| Group | Persons | ÷ 18+ population | Share |",
            "|---|---:|---:|---:|",
            *[f"| {c} | {n:,.0f} | {adults_la:,.0f} | {p:.3f}% |" for c, (n, p, _) in shares.items()],
            f"| married + civil partnered (Table 1) | {mc25:,.0f} | {den25:,.0f} | {p_mc25:.3f}% |",
            f"| never married, 18+ (Table 1) | {nm25:,.0f} | {den25:,.0f} | {p_nm25:.3f}% |",
        ],
    )
    rep.write()


if __name__ == "__main__":
    main()
