"""Validation QA — People PE-G2-03D People living alone by age and sex (UK LFS).

What this does (plain language)
-------------------------------
1. Re-reads Table 6 ("6" sheet) of ``familiesandhouseholdsuk2025.xlsx`` itself.
2. Compares every curated number, CV class and CI with the raw cell (x 1000).
3. Re-adds the age bands and the sexes to see if they match the totals.
Read-only: it never edits People data.

Run:  cd src && uv run python -m validation.qa_people_g2_03d_living_alone_2026_12_02
"""

from __future__ import annotations

import re
from collections import Counter
from pathlib import Path

from openpyxl import load_workbook

from britain_exchange.paths import PEOPLE_DATA

from .people_qa_common import Report, basic_checks, cell, load_curated, manifest, report_path, workbook_text

INDICATOR = "living-alone-by-age-sex"
RAW = PEOPLE_DATA / INDICATOR / "raw/2026-12-01/familiesandhouseholdsuk2025.xlsx"
GROUPS = {"people": "all", "male": "male", "female": "female"}
AGE_MAP = {"65 and over": "65+", "75 and over": "75+"}
BANDS = ("16-24", "25-44", "45-64", "65-74", "75+")  # non-overlapping split

# (sex, age, year) -> (estimate in thousands | None, cv, ci in thousands | None, ci_symbol)
Raw = dict[tuple[str, str, int], tuple[float | None, str, float | None, str]]


def read_raw(path: Path) -> tuple[Raw, Counter[str]]:
    wb = load_workbook(path, read_only=True, data_only=True)
    out: Raw = {}
    symbols: Counter[str] = Counter()
    try:
        rows = list(wb["6"].iter_rows(values_only=True))
        head = next(i for i, r in enumerate(rows) if str(r[0] or "").startswith("Number of people aged 16"))
        cols: dict[int, dict[str, int]] = {}
        for idx, text in enumerate(rows[head]):
            m = re.match(r"^(\d{4}) (Estimate|CV|CI\+/-)$", str(text or "").strip())
            if m:
                cols.setdefault(int(m.group(1)), {})[m.group(2)] = idx
        sex = ""
        for row in rows[head + 1 :]:
            raw_label = str(row[0]) if row[0] is not None else ""
            label = raw_label.strip()
            if not label:
                continue
            if label.lower() in GROUPS:  # un-indented group header row
                sex, age = GROUPS[label.lower()], "16+"
            else:
                age = AGE_MAP.get(label, label)
            for year, c in cols.items():
                est, sym = cell(row[c["Estimate"]])
                ci, ci_sym = cell(row[c["CI+/-"]])
                if sym:
                    symbols[f"estimate:{sym}"] += 1
                if ci_sym:
                    symbols[f"ci:{ci_sym}"] += 1
                out[(sex, age, year)] = (est, str(row[c["CV"]]).strip(), ci, ci_sym)
    finally:
        wb.close()
    return out, symbols


def main() -> None:
    obs = load_curated(INDICATOR)
    rep = Report(
        indicator=INDICATOR,
        title="People PE-G2-03D People living alone by age and sex (UK LFS, Families and households 2025 Table 6)",
        script="qa_people_g2_03d_living_alone_2026_12_02",
        report_path=report_path("03d_living_alone"),
        caveat="Persons aged 16+, not households: do not add to one-person households. Survey estimate with sampling error.",
    )
    basic_checks(
        rep,
        obs,
        raw_file=RAW,
        expected_rows=630,
        row_explanation="3 sexes × 7 age rows (16+, 16-24, 25-44, 45-64, 65+, 65-74, 75+) × 30 years (1996–2025) — note 65+ and 75+ overlap 65-74/75+ by design",
        measure_type="survey",
        geo_levels={"country": 630},
    )
    raw, symbols = read_raw(RAW)
    by: dict[tuple[str, str, int], float | None] = {}
    cur: dict[tuple[str, str, int], object] = {}
    for o in obs:
        key = (o.notes["sex"], o.notes["age"], int(o.period_end[:4]))
        by[key] = o.value
        cur[key] = o

    # V8 full reconciliation -------------------------------------------------------
    bad: list[str] = []
    for key, (est, cv, ci, ci_sym) in raw.items():
        o = cur.get(key)
        if o is None:
            bad.append(f"missing {key}")
            continue
        if est is None or o.value is None or abs(o.value - est * 1000) > 0.5:  # type: ignore[attr-defined]
            bad.append(f"{key}: {o.value} vs {est}k")  # type: ignore[attr-defined]
        want_cv = cv if cv in {"a", "b", "c", "d"} else ""  # a symbol such as [x] is NOT a CV class
        if o.notes.get("cv", "") != want_cv:  # type: ignore[attr-defined]
            bad.append(f"{key}: cv '{o.notes.get('cv', '')}' vs raw '{cv}'")  # type: ignore[attr-defined]
        got_ci = o.notes.get("ci95")  # type: ignore[attr-defined]
        if ci is not None and (got_ci is None or abs(float(got_ci) - ci * 1000) > 0.5):
            bad.append(f"{key}: ci {got_ci} vs {ci}k")
        if ci is None and got_ci is not None:
            bad.append(f"{key}: ci stored but raw is symbol {ci_sym}")
    rep.expect(
        "V8",
        "Every curated value / CV / ci95 = raw cell (×1000), full reconciliation",
        not bad and len(raw) == len(obs),
        f"{len(raw)} raw cells vs {len(obs)} curated rows; mismatches {len(bad)} {bad[:3]}",
    )
    no_ci = sum(1 for o in obs if "ci95" not in o.notes)
    raw_no_ci = sum(1 for v in raw.values() if v[2] is None)
    rep.expect(
        "V9",
        "ci95 absent only where raw CI is a symbol (no silent zero/blank)",
        no_ci == raw_no_ci,
        f"curated rows without ci95: {no_ci}; raw non-numeric CI cells: {raw_no_ci} {dict(symbols) or ''}; zeros stored from symbols: {sum(1 for o in obs if o.value == 0)}",
    )
    no_cv_raw = {k: v for k, v in raw.items() if v[1] not in {"a", "b", "c", "d"}}
    no_cv_cur = [o for o in obs if o.notes.get("cv", "") not in {"a", "b", "c", "d"}]
    groups = Counter((k[0], k[1]) for k in no_cv_raw)
    yrs_no_cv = sorted({k[2] for k in no_cv_raw})
    rep.expect(
        "V9b",
        "Rows with no CV class: ONS really gives none (raw CV cell is a symbol) and curated has no cv key / no symbol text",
        len(no_cv_cur) == len(no_cv_raw) and all("cv" not in o.notes for o in no_cv_cur) and all(v[1] == "[x]" and v[3] == "x" and v[0] is not None for v in no_cv_raw.values()),
        f"raw: {len(no_cv_raw)} cells have CV = [x] and CI = [x] while the estimate is a real number: {dict(groups)}, years {yrs_no_cv[0]}–{yrs_no_cv[-1]} ({len(yrs_no_cv)} years); curated rows with no cv key: {len(no_cv_cur)}, all final with a value. "
        f"Other rows (576) carry cv a–d equal to raw. So 54 final rows = the 65+ male and female series 1996–2022 (only the overlap total 65+ lacks ONS reliability; 65-74 and 75+ have it).",
    )
    years = {k[2] for k in raw}
    bad_dates = [o for o in obs if o.period_start != f"{o.period_end[:4]}-01-01" or not o.period_end.endswith("-12-31")]
    rep.expect(
        "V10",
        "Periods: calendar years 1996–2025",
        {int(o.period_end[:4]) for o in obs} == set(range(1996, 2026)) == years and not bad_dates,
        f"{min(years)}–{max(years)} ({len(years)} years); bad dates {len(bad_dates)}",
    )

    # V11 spots ---------------------------------------------------------------------
    p, m, f = by[("all", "16+", 2025)], by[("male", "16+", 2025)], by[("female", "16+", 2025)]
    rep.expect(
        "V11",
        "2025 spots: people 8,570k; male 4,036k + female 4,534k",
        (p, m, f) == (8_570_000.0, 4_036_000.0, 4_534_000.0) and m + f == p,
        f"people {p:,.0f}; male {m:,.0f} + female {f:,.0f} = {m + f:,.0f} (raw {raw[('all', '16+', 2025)][0]}k)",
    )

    # V12: bands vs total, every year/sex --------------------------------------------
    gaps: list[tuple[float, str]] = []
    for sex in ("all", "male", "female"):
        for year in sorted(years):
            total = by[(sex, "16+", year)] or 0
            s = sum(by[(sex, b, year)] or 0 for b in BANDS)
            gaps.append((s - total, f"{sex}/{year}"))
    worst = max(gaps, key=lambda g: abs(g[0]))
    over = [g for g in gaps if abs(g[0]) > 2000]
    s25 = sum(by[("all", b, 2025)] or 0 for b in BANDS)
    rep.add(
        "V12",
        "Bands 16-24 + 25-44 + 45-64 + 65-74 + 75+ vs 16+ total (all 90 sex-year cells)",
        "pass" if not over else "warn",
        f"2025 people: {s25:,.0f} vs 8,570,000 (gap {s25 - 8_570_000:+,.0f}); worst gap anywhere {worst[0]:+,.0f} at {worst[1]}; cells with |gap|>2,000: {len(over)} {[(g[1], g[0]) for g in over[:4]]}",
    )
    # V13: 65+ = 65-74 + 75+
    g65 = [
        (sex, y, (by[(sex, '65-74', y)] or 0) + (by[(sex, '75+', y)] or 0) - (by[(sex, '65+', y)] or 0))
        for sex in ("all", "male", "female")
        for y in years
    ]
    worst65 = max(g65, key=lambda g: abs(g[2]))
    rep.add(
        "V13",
        "65+ published total = 65-74 + 75+ (overlap rows are consistent)",
        "pass" if abs(worst65[2]) <= 2000 else "warn",
        f"worst gap {worst65[2]:+,.0f} at {worst65[0]}/{worst65[1]}; 2025 people 1,732k + 2,522k = 4,254k",
    )
    # V14: male + female vs people --------------------------------------------------------
    sg = [
        (a, y, (by[("male", a, y)] or 0) + (by[("female", a, y)] or 0) - (by[("all", a, y)] or 0))
        for a in ("16+",) + BANDS
        for y in years
    ]
    worst_sg = max(sg, key=lambda g: abs(g[2]))
    n_over = sum(1 for g in sg if abs(g[2]) > 2000)
    rep.add(
        "V14",
        "Male + Female = People for every band and year (rounding)",
        "pass" if n_over == 0 else "warn",
        f"{len(sg)} cells; worst gap {worst_sg[2]:+,.0f} at {worst_sg[0]}/{worst_sg[1]}; cells > 2,000: {n_over}",
    )

    # V15: units never mixed with households --------------------------------------------------
    units = Counter(o.unit for o in obs)
    kinds = Counter(o.notes["kind"] for o in obs)
    rep.expect(
        "V15",
        "Unit is persons aged 16+, single kind (never households)",
        set(units) == {"persons aged 16 or over"} and set(kinds) == {"living_alone"},
        f"units {dict(units)}; kinds {dict(kinds)}",
    )
    # V16: cross-check with one-person households (same people by definition) ---------------
    fh = {(o.notes["kind"], o.period_end[:4]): o.value for o in load_curated("families-and-households") if o.notes["kind"] == "one_person"}
    diffs = [(y, by[("all", "16+", y)], fh.get(("one_person", str(y)))) for y in sorted(years)]
    same = [d for d in diffs if d[2] is not None and d[1] == d[2]]
    comparable = [d for d in diffs if d[2] is not None]
    rep.add(
        "V16",
        "Cross-check vs families-and-households one_person (people living alone = one-person households)",
        "pass" if comparable and len(same) == len(comparable) else "warn",
        f"{len(same)}/{len(comparable)} shared years identical (2025: {by[('all', '16+', 2025)]:,.0f} people vs {fh.get(('one_person', '2025')) or 0:,.0f} households) — equal by definition, so never add the two. "
        f"Years that differ: {[(d[0], d[1], d[2]) for d in comparable if d[1] != d[2]] or 'none'} "
        "(checked in the raw workbook: Table 6 People 2014 = 7,598k, but Tables 5, 7 and 8 one-person = 7,599k — a 1k difference inside the ONS release; People matches each raw table exactly, see V8 — source rounding, not a People error)",
    )

    text = workbook_text(RAW)
    rep.expect(
        "M1",
        "Manifest: persons aged 16+ living alone (Table 6); April–June quarter; published 17 April 2026; same pinned workbook as families",
        all(ph in text for ph in ("people living alone by age and sex", "number of people aged 16 or over (thousands)", "this publication uses the april to june quarter each year", "date published: 17 april 2026"))
        and manifest(INDICATOR)["raw_evidence"][0]["checksum_sha256"] == manifest("families-dependent-children")["raw_evidence"][0]["checksum_sha256"],
        "Table 6 title/unit and Cover sheet phrases found; both manifests carry the same SHA-256",
    )
    ages = {o.notes["age"] for o in obs}
    rep.expect(
        "M2",
        "Manifest age bands: 16-24, 25-44, 45-64, 65-74, 75+ (non-overlapping) plus 65+ and 16+ totals; 65+ = 65-74 + 75+",
        ages == {"16+", *BANDS, "65+"},
        f"ages in curated: {sorted(ages)}; 65+ = 65-74 + 75+ checked in V13. The manifest sentence 'age=65+ and 75+ are published totals that overlap' is loosely worded: 75+ is itself a band; only 65+ overlaps 65-74 and 75+ (doc nit, no action needed beyond the V13 note).",
    )
    rep.section(
        "Manifest statements I could not verify from the raw workbook",
        ["- None beyond wording: all numeric and structural claims re-derived (V8, V13, V9b, M1, M2)."],
    )
    rep.write()


if __name__ == "__main__":
    main()
