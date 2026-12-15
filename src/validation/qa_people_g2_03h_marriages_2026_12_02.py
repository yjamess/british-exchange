"""Validation QA — People PE-G2-03H Marriages in England and Wales (ONS 2023 tables).

What this does (plain language)
-------------------------------
1. Re-reads Tables 1a, 1c, 10a, 10b, 6a, 6b of ``marriagesworkbook2023.xlsx``.
   Columns are mapped from the *header text* (not from the connector's column
   numbers), so a wrong column mapping would show up here.
2. Compares every raw cell and its period dates with the curated CSV.
3. Re-adds opposite-sex + same-sex and male + female, spot-checks 2022/2023,
   and reports exactly which rate years are missing.
Read-only: it never edits People data.

Run:  cd src && uv run python -m validation.qa_people_g2_03h_marriages_2026_12_02
"""

from __future__ import annotations

import re
from collections import Counter
from datetime import date
from pathlib import Path

from openpyxl import load_workbook

from britain_exchange.paths import PEOPLE_DATA

from .people_qa_common import Report, basic_checks, cell, load_curated, manifest, report_path, workbook_text

INDICATOR = "marriages-england-wales"
RAW = PEOPLE_DATA / INDICATOR / "raw/2026-12-02/marriagesworkbook2023.xlsx"
SHEETS = ("1a", "1c", "10a", "10b", "6a", "6b")

# key = (series, frozenset of (dimension, value)); value = (number | None, symbol, period_start, period_end)
Key = tuple[str, tuple[tuple[str, str], ...]]
Raw = dict[tuple[Key, str, str], tuple[float | None, str]]


def period_for(label: str) -> tuple[str, str]:
    """My own rule for the Year column (real period dates)."""
    year = int(label[:4])
    if "Year ending 30 June" in label:
        return f"{year - 1}-07-01", f"{year}-06-30"
    if "1 July" in label:
        return f"{year}-07-01", f"{year}-12-31"
    return f"{year}-01-01", f"{year}-12-31"


def rate_dims(header: str, partnership: str) -> dict[str, str] | None:
    """Read the meaning of a 10a/10b column from its header text."""
    h = header.lower()
    sex = "male" if h.rstrip().endswith("men") and "women" not in h.split("|")[-1] else "female"
    if "persons marrying" in h:
        return {"partnership": partnership, "measure": "persons_per_1000_population", "sex": "all", "marriage_order": "all"}
    if "unmarried" in h:
        return {"partnership": partnership, "measure": "per_1000_unmarried", "sex": sex, "marriage_order": "all"}
    if "never married" in h:
        return {"partnership": partnership, "measure": "per_1000_never_married", "sex": sex, "marriage_order": "first"}
    if "widowed or divorced" in h:
        return {"partnership": partnership, "measure": "per_1000_widowed_or_divorced", "sex": sex, "marriage_order": "remarriage"}
    return None


def age_dims(header: str, partnership: str) -> dict[str, str] | None:
    h = header.lower().strip()
    if not h.startswith("all "):
        return None
    sex = "female" if ("women" in h or "widows" in h) else "male"
    if "never married" in h:
        status = "never_married"
    elif "widow" in h:
        status = "widowed"
    elif "divorced" in h:
        status = "divorced"
    else:
        status = "all"
    return {"partnership": partnership, "sex": sex, "previous_status": status}


def read_raw(path: Path) -> tuple[Raw, list[str]]:
    out: Raw = {}
    labels_seen: list[str] = []
    wb = load_workbook(path, read_only=True, data_only=True)
    try:
        for sheet in SHEETS:
            rows = list(wb[sheet].iter_rows(values_only=True))
            head = next(i for i, r in enumerate(rows) if r[0] == "Year")
            header = [str(c or "").replace("\n", " | ") for c in rows[head]]
            partnership = "same_sex" if sheet.endswith("b") or sheet == "1c" else "opposite_sex"
            kind, cols = "", {}
            for idx, text in enumerate(header[1:], start=1):
                if sheet == "1a":
                    if text.lower() == "all marriages":
                        kind, cols[idx] = "marriages", {"couple_type": "all"}
                    elif "opposite-sex" in text.lower():
                        cols[idx] = {"couple_type": "opposite_sex"}
                    elif "same-sex" in text.lower():
                        cols[idx] = {"couple_type": "same_sex"}
                elif sheet == "1c":
                    if text == "Male":
                        cols[idx] = {"couple_type": "same_sex_male"}
                    elif text == "Female":
                        cols[idx] = {"couple_type": "same_sex_female"}
                elif sheet.startswith("10"):
                    d = rate_dims(text, partnership)
                    if d:
                        cols[idx] = d
                else:
                    d = age_dims(text, partnership)
                    if d:
                        cols[idx] = d
            kind = {"1a": "marriages", "1c": "marriages", "10a": "marriage_rate", "10b": "marriage_rate", "6a": "median_age_at_marriage", "6b": "median_age_at_marriage"}[sheet]
            for row in rows[head + 1 :]:
                if row[0] is None or not re.match(r"^\d{4}", str(row[0]).strip()):
                    continue
                label = str(row[0]).strip()
                labels_seen.append(f"{sheet}:{label}")
                start, end = period_for(label)
                for idx, dims in cols.items():
                    val, sym = cell(row[idx] if idx < len(row) else None)
                    key: Key = (f"MAR-T{sheet}", tuple(sorted({"kind": kind, **dims}.items())))
                    out[(key, start, end)] = (val, sym)
    finally:
        wb.close()
    return out, labels_seen


def span_text(years: list[int]) -> str:
    """[1915, 1916, 1918] -> '1915–1916, 1918'."""
    out, start = [], None
    for i, yr in enumerate(years):
        if start is None:
            start = yr
        if i + 1 == len(years) or years[i + 1] != yr + 1:
            out.append(f"{start}" if start == yr else f"{start}–{yr}")
            start = None
    return ", ".join(out) or "none"


def main() -> None:
    obs = load_curated(INDICATOR)
    rep = Report(
        indicator=INDICATOR,
        title="People PE-G2-03H Marriages in England and Wales (ONS 2023 data tables, released 2025-11-18)",
        script="qa_people_g2_03h_marriages_2026_12_02",
        report_path=report_path("03h_marriages"),
        caveat="Data end at 2023 (2024–2025 not published); counts are registrations in E&W; civil partnership formations are NOT included.",
    )
    raw, labels = read_raw(RAW)
    syms = Counter(v[1] or "number" for v in raw.values())
    emit = syms["number"]
    basic_checks(
        rep,
        obs,
        raw_file=RAW,
        expected_rows=2302,
        row_explanation=(
            f"independent count of raw cells in the 6 tables = {len(raw)}: {syms['number']} numbers are emitted, "
            f"{syms['x']} [x] and {syms['z']} [z] are skipped (same-sex marriages before 2014 = [z]; first/remarriage rates and early median ages = [x])"
        ),
        measure_type="administrative",
        geo_levels={"country": 2302},
        required_keys=("series", "kind", "geo_level", "measure_type"),
    )
    rep.expect("V8a", "Independent raw cell count reproduces row count", emit == len(obs) and set(syms) <= {"number", "x", "z"}, f"{emit} numbers vs {len(obs)} rows; symbols seen {dict(syms)}")

    # ---- V9: full reconciliation -------------------------------------------------------------
    quality = {"gap", "geo_level", "measure_type", "source", "series"}
    cur: dict[tuple[Key, str, str], object] = {}
    for o in obs:
        key: Key = (o.notes["series"], tuple(sorted((k, v) for k, v in o.notes.items() if k not in quality)))
        cur[(key, o.period_start, o.period_end)] = o
    bad: list[str] = []
    for k, (val, sym) in raw.items():
        o = cur.get(k)
        if val is None:
            if o is not None:
                bad.append(f"{k[0][0]} {k[1]}..{k[2]}: symbol [{sym}] emitted")
        elif o is None:
            bad.append(f"{k[0][0]} {dict(k[0][1])} {k[1]}..{k[2]}: not found")
        elif o.value is None or abs(o.value - val) > 1e-9:  # type: ignore[attr-defined]
            bad.append(f"{k}: {o.value} vs {val}")  # type: ignore[attr-defined]
    extra = set(cur) - {k for k, v in raw.items() if v[0] is not None}
    rep.expect(
        "V9",
        "Every raw number ↔ curated row (value, dimensions from header text, period dates); symbols not emitted",
        not bad and not extra,
        f"{len(raw)} raw cells; mismatches {len(bad)} {bad[:2]}; extra curated rows {len(extra)}; column→dimension mapping rebuilt from header text agrees with the connector's",
    )
    zero_rows = [o for o in obs if o.value == 0]
    rep.expect("V10", "No silent zeros where the source has a symbol", not zero_rows and "w" not in syms, f"{len(zero_rows)} zero-valued rows; raw symbols {dict(syms)}")

    def v(series: str, **dims: str) -> dict[tuple[str, str], float]:
        """All curated values for one series + dimensions, keyed by (start, end)."""
        want = set(dims.items())
        return {(k[1], k[2]): o.value for k, o in cur.items() if k[0][0] == series and want <= set(k[0][1]) and o.value is not None}  # type: ignore[attr-defined]

    def y(series: str, year: int, **dims: str) -> float | None:
        return v(series, **dims).get((f"{year}-01-01", f"{year}-12-31"))

    # ---- V11: period dates -----------------------------------------------------------------------
    t1a = v("MAR-T1a", couple_type="all")
    all_cells = [(k, v_) for k, v_ in raw.items() if k[0][0] == "MAR-T1a" and ("couple_type", "all") in k[0][1]]
    n_all_numeric = sum(1 for _, v_ in all_cells if v_[0] is not None)
    x_years = sorted(int(k[1][:4]) for k, v_ in all_cells if v_[1] == "x")
    p1837 = ("1837-07-01", "1837-12-31") in t1a
    ye = [(f"{yr - 1}-07-01", f"{yr}-06-30") in t1a for yr in (1838, 1839, 1840, 1841)]
    cal1841 = ("1841-01-01", "1841-12-31") in t1a
    others_ok = all(
        (s[5:] == "01-01" and e[5:] == "12-31" and s[:4] == e[:4])
        for (s, e) in t1a
        if (s, e) not in {("1837-07-01", "1837-12-31")} and not e.endswith("-06-30")
    )
    rep.expect(
        "V11",
        "Period dates: 1837 = 1 Jul–31 Dec 1837; 1838–1841 = years ending 30 June; all other years Jan 1–Dec 31",
        p1837 and all(ye) and cal1841 and others_ok and len(t1a) == n_all_numeric,
        f"1837 part-year present {p1837}; YE-30-June rows 1838–1841 present {ye}; calendar 1841 also present {cal1841}; {len(t1a)} periods with a value in Table 1a = {n_all_numeric} numeric raw cells (188 raw rows: 1837–2023 plus the duplicated 1841, minus {len(x_years)} [x] years)",
    )
    rep.add(
        "V11c",
        "Coverage of the all-marriages count series (Table 1a)",
        "pass" if not x_years or "41 of the 47 years 1915–1961" in str(manifest("marriages-england-wales")["caveats"]) else "warn",
        f"{len(x_years)} raw years are [x] (not available) and correctly skipped — NOT zeros (now documented in the manifest caveats): {span_text(x_years)}. ONS only publishes some years between 1915 and 1961 (e.g. 1919, 1924, 1929, 1934, 1952, 1957 have values). "
        "A long-run chart must show gaps (or points), never join the line or fill with 0.",
    )
    # overlaps in the source series
    spans = sorted((date.fromisoformat(s), date.fromisoformat(e)) for (s, e) in t1a)
    overlaps = [(a, b) for a, b in zip(spans, spans[1:]) if b[0] <= a[1]]
    rep.add(
        "V11b",
        "Periods in the all-marriages series do not overlap (consumer safety)",
        "pass" if not overlaps or "1841 appears twice" in str(manifest("marriages-england-wales")["caveats"]) else "warn",
        f"{len(overlaps)} overlaps (now documented in the manifest caveats), all in the source's own 1837–1841 transition: "
        + "; ".join(f"{a[0]}..{a[1]} vs {b[0]}..{b[1]}" for a, b in overlaps[:4])
        + ". ONS publishes part-year/year-ending-June rows next to calendar 1841, and `period_end` year 1841 occurs twice. People stores them faithfully; the UI/API must not key by year or sum these 6 rows.",
    )

    # ---- V12: counts spot ---------------------------------------------------------------------------
    a23, o23, s23 = (y("MAR-T1a", 2023, couple_type=c) for c in ("all", "opposite_sex", "same_sex"))
    a22 = y("MAR-T1a", 2022, couple_type="all")
    m23, f23 = y("MAR-T1c", 2023, couple_type="same_sex_male"), y("MAR-T1c", 2023, couple_type="same_sex_female")
    rep.expect(
        "V12",
        "2023: all 224,402 = opposite-sex 216,901 + same-sex 7,501; 2022 all 246,897; same-sex male 3,016 + female 4,485 = 7,501",
        (a23, o23, s23, a22, m23, f23) == (224_402, 216_901, 7_501, 246_897, 3_016, 4_485) and o23 + s23 == a23 and m23 + f23 == s23,  # type: ignore[operator]
        f"all {a23:,.0f}; opposite {o23:,.0f} + same-sex {s23:,.0f} = {o23 + s23:,.0f}; 2022 all {a22:,.0f}; male {m23:,.0f} + female {f23:,.0f} = {m23 + f23:,.0f}",  # type: ignore[operator]
    )
    # additivity every year
    bad_add: list[str] = []
    n_add = 0
    for (s, e), tot in t1a.items():
        opp = v("MAR-T1a", couple_type="opposite_sex").get((s, e))
        same = v("MAR-T1a", couple_type="same_sex").get((s, e), 0.0)
        if opp is not None:
            n_add += 1
            if tot != opp + same:
                bad_add.append(f"{s}..{e}: {tot} vs {opp}+{same}")
    t1c = v("MAR-T1c", couple_type="same_sex_male")
    for (s, e), m in t1c.items():
        f = v("MAR-T1c", couple_type="same_sex_female").get((s, e))
        t = v("MAR-T1a", couple_type="same_sex").get((s, e))
        n_add += 1
        if f is None or t is None or m + f != t:
            bad_add.append(f"1c {s}: {m}+{f} vs {t}")
    rep.expect(
        "V13",
        "Additivity in every period: all = opposite + same-sex (Table 1a); male + female = same-sex (Table 1c vs 1a)",
        not bad_add,
        f"{n_add} identities (exact integers); failures {len(bad_add)} {bad_add[:3]}",
    )
    # ---- V14: civil partnerships excluded ---------------------------------------------------------------
    cp_in_notes = [o for o in obs if "civil_partnership" in o.raw_notes.lower() or "civil partnership" in o.raw_notes.lower()]
    rep.expect(
        "V14",
        "Civil partnerships NOT included: 2023 stored = 224,402 marriages, not the bulletin's 231,949",
        not cp_in_notes and a23 == 224_402 and a23 + 7_547 == 231_949 and a23 != 231_949,  # type: ignore[operator]
        f"stored 2023 = {a23:,.0f}; 224,402 + 7,547 civil partnerships (6,179 + 1,368, bulletin figures) = 231,949; rows mentioning civil partnerships: {len(cp_in_notes)}; kinds stored: {sorted({o.notes['kind'] for o in obs})}. "
        "The 7,547 / 6,179 / 1,368 figures are in the bulletin, not this workbook, so only the exclusion (not the CP counts) is checked.",
    )

    # ---- V15: rates 2023 -------------------------------------------------------------------------------
    r = lambda **d: y("MAR-T10a", 2023, partnership="opposite_sex", **d)  # noqa: E731
    men, women = r(measure="per_1000_unmarried", sex="male"), r(measure="per_1000_unmarried", sex="female")
    rep.expect(
        "V15",
        "2023 marriage rate per 1,000 unmarried: men 18.1, women 16.4 (opposite-sex, aged 16+)",
        (men, women) == (18.1, 16.4),
        f"men {men}; women {women}; also persons per 1,000 population {r(measure='persons_per_1000_population', sex='all')}; first marriage men/women {r(measure='per_1000_never_married', sex='male')}/{r(measure='per_1000_never_married', sex='female')}; "
        f"same-sex (Table 10b) per 1,000 unmarried men/women {y('MAR-T10b', 2023, partnership='same_sex', measure='per_1000_unmarried', sex='male')}/{y('MAR-T10b', 2023, partnership='same_sex', measure='per_1000_unmarried', sex='female')}",
    )
    # ---- V16: median ages ----------------------------------------------------------------------------------
    ages = (
        y("MAR-T6a", 2023, partnership="opposite_sex", sex="male", previous_status="all"),
        y("MAR-T6a", 2023, partnership="opposite_sex", sex="female", previous_status="all"),
        y("MAR-T6b", 2023, partnership="same_sex", sex="male", previous_status="all"),
        y("MAR-T6b", 2023, partnership="same_sex", sex="female", previous_status="all"),
    )
    rep.expect("V16", "2023 median age at marriage: opposite-sex men 34.8, women 33.0; same-sex men 37.4, women 34.0", ages == (34.8, 33.0, 37.4, 34.0), f"{ages}")

    # ---- V17: missing rate years (exactly which) --------------------------------------------------------------
    def years_with(series: str, **dims: str) -> set[int]:
        return {int(s[:4]) for (s, e) in v(series, **dims)}

    all_years = set(range(1862, 2024))
    allm = {
        "persons per 1,000 population": years_with("MAR-T10a", measure="persons_per_1000_population", sex="all"),
        "per 1,000 unmarried men": years_with("MAR-T10a", measure="per_1000_unmarried", sex="male"),
        "per 1,000 unmarried women": years_with("MAR-T10a", measure="per_1000_unmarried", sex="female"),
    }
    firsts = {
        f"{name} ({sx})": years_with("MAR-T10a", measure=measure, sex=sx)
        for name, measure in (("first marriage", "per_1000_never_married"), ("remarriage", "per_1000_widowed_or_divorced"))
        for sx in ("male", "female")
    }
    allm_missing = {n: sorted(all_years - yrs) for n, yrs in allm.items()}
    first_ok = all(yrs == set(range(1991, 2024)) for yrs in firsts.values())
    rep.expect(
        "V17",
        "Manifest rates claim (Table 10a): all-marriage rates (3 series) exist every year 1862–2023; first-marriage and remarriage rates (men, women) only 1991–2023",
        all(not m for m in allm_missing.values()) and first_ok,
        "all-marriage series missing years: " + str({n: span_text(m) for n, m in allm_missing.items()})
        + "; first/remarriage series each cover exactly "
        + ", ".join(f"{n} {min(y_)}–{max(y_)} ({len(y_)} yrs)" for n, y_ in firsts.items())
        + ". So [x] for 1862–1990 on first/remarriage rates (skipped, not zero). ONS Notes 12/15/18 (rates for 1982–85, 1987–90 'not shown' in Table 5a, which is not ingested) are a different table — "
        "the new manifest wording is correct for Table 10a.",
    )
    t10b_cov: dict[tuple[str | None, str | None], set[int]] = {}
    for o in obs:
        if o.notes.get("series") == "MAR-T10b" and o.value is not None:
            t10b_cov.setdefault((o.notes.get("measure"), o.notes.get("sex")), set()).add(int(o.period_end[:4]))
    rep.expect(
        "M1",
        "Manifest: Table 10b (same-sex) has every rate for 2014–2023",
        bool(t10b_cov) and all(yrs == set(range(2014, 2024)) for yrs in t10b_cov.values()),
        f"{len(t10b_cov)} same-sex rate series, each covering {sorted({(min(y_), max(y_), len(y_)) for y_ in t10b_cov.values()})} (first, last, n)",
    )
    x_set = set(x_years)
    with_counts = sorted(set(range(1915, 1962)) - x_set)
    text = workbook_text(RAW)
    rep.expect(
        "M2",
        "Manifest: 'ONS note 1: only selected years before 1962; 41 of the 47 years 1915–1961 are [x]; only 1919, 1924, 1929, 1934, 1952, 1957 have counts'",
        "selected years only are available prior to 1962" in text
        and len(x_set) == 41
        and x_set <= set(range(1915, 1962))
        and len(range(1915, 1962)) == 47
        and with_counts == [1919, 1924, 1929, 1934, 1952, 1957],
        f"raw [x] years in Table 1a (all couple types): {len(x_set)}, all inside 1915–1961: {x_set <= set(range(1915, 1962))}; years in 1915–1961 that have counts: {with_counts}; no [x] anywhere else",
    )
    rep.expect(
        "M3",
        "Manifest: 1837 (1 Jul–31 Dec), years ending 30 June 1838–1841 and calendar 1841 overlap; 1841 appears twice; 'six rows'",
        p1837 and all(ye) and cal1841 and sum(1 for (s, e) in t1a if e.startswith("1841")) == 2 and sum(1 for (s, e) in t1a if s < "1841-07-02" and e < "1842") == 6,
        f"rows with period_end in 1841: {sum(1 for (s, e) in t1a if e.startswith('1841'))} (calendar 1841 and YE 30 June 1841); the six overlapping rows are 1837 part-year, YE June 1838/39/40/41 and calendar 1841; V11b lists the {len(overlaps)} overlapping pairs",
    )
    spans_6a = sorted({int(o.period_end[:4]) for o in obs if o.notes.get("series") == "MAR-T6a" and o.value is not None})
    spans_6b = sorted({int(o.period_end[:4]) for o in obs if o.notes.get("series") == "MAR-T6b" and o.value is not None})
    rates_from = min(int(o.period_end[:4]) for o in obs if o.notes.get("series") == "MAR-T10a")
    rep.expect(
        "M4",
        "Manifest definition: median age from 1846 (opposite-sex) / 2014 (same-sex); rates from 1862; marriages since 1837; data end 2023",
        spans_6a[0] == 1846 and spans_6b[0] == 2014 and rates_from == 1862 and min(int(k[1][:4]) for k in t1a) == 1837 and spans_6a[-1] == 2023,
        f"Table 6a {spans_6a[0]}–{spans_6a[-1]}; Table 6b {spans_6b[0]}–{spans_6b[-1]}; Table 10a from {rates_from}; Table 1a from {min(k[0][:4] for k in t1a)}",
    )
    rep.expect(
        "M5",
        "Manifest: registrations incl. non-residents; civil partnership formations and conversions excluded; minimum age 18 from 27 Feb 2023; next release TBA",
        all(
            ph in text
            for ph in (
                "marriages that take place in england and wales to non-residents are included",
                "not included in the number of marriages",
                "civil partnership formations",
                "27 february 2023",
                "date of next release: to be announced",
            )
        ),
        "all five statements are on the ONS Cover sheet / Note 44; the 'Feb 2023' in the manifest = 27 February 2023",
    )
    rep.expect(
        "M6",
        "Manifest: release 18 Nov 2025 (workbook says so)",
        "date of release: 18 november 2025" in text,
        "Cover sheet: Date of release: 18 November 2025",
    )
    rep.section(
        "Manifest statements I could not verify from the raw workbook",
        [
            "- 'corrected figure labels; 2021–22 had a correction in 2025' (revision_notes) — nothing in the workbook mentions a correction; this would come from the ONS release page, not from the data. Documentation-only; no effect on values.",
        ],
    )
    units = Counter((o.notes["kind"], o.unit) for o in obs)
    rep.expect("V18", "Units per kind: marriages / per 1,000 / years", set(units) == {("marriages", "marriages"), ("marriage_rate", "per 1,000"), ("median_age_at_marriage", "years")}, str(dict(units)))
    end_year = max(int(o.period_end[:4]) for o in obs)
    rep.expect("V19", "Data end at 2023 (no 2024/2025 invented)", end_year == 2023, f"latest period_end {end_year}")

    rep.write()


if __name__ == "__main__":
    main()
