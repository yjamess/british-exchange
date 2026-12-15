"""Validation QA — People PE-G2-03G Divorces and civil partnership dissolutions (E&W).

What this does (plain language)
-------------------------------
1. Re-reads Tables 1, 6 and 8 of the ONS workbook with openpyxl.
2. Compares every raw cell with the curated CSV (counts, rates, durations,
   reliability letters) and checks what happened to the ONS symbols.
3. Re-adds divorces + civil partnership dissolutions, opposite + same-sex,
   female + male, and spot-checks the 2024/2025 headline numbers.
Read-only: it never edits People data.

Run:  cd src && uv run python -m validation.qa_people_g2_03g_divorces_2026_12_02
"""

from __future__ import annotations

from collections import Counter
from pathlib import Path

from openpyxl import load_workbook

from britain_exchange.paths import PEOPLE_DATA

from .people_qa_common import Report, basic_checks, cell, load_curated, report_path, workbook_text

INDICATOR = "divorces-and-dissolutions"
RAW = PEOPLE_DATA / INDICATOR / "raw/2026-12-02/divorcesanddissolutionsworkbookfinal2024and2025.xlsx"

PARTNER = {
    "all": ("all", "all"),
    "opposite-sex": ("opposite_sex", "all"),
    "same-sex: total": ("same_sex", "all"),
    "same-sex": ("same_sex", "all"),
    "same-sex: female": ("same_sex", "female"),
    "same-sex: male": ("same_sex", "male"),
    "same-sex: unspecified": ("same_sex", "unspecified"),
}
SEX = {"all": "all", "female": "female", "male": "male"}
COUNT = {2: "dissolutions_all", 3: "divorces", 4: "cp_dissolutions"}
RATE = {3: ("rate_all", 4), 5: ("rate_divorce", 6), 7: ("rate_cp_dissolution", 8)}
DURATION = {2: "median_duration_all", 3: "median_duration_divorce", 4: "median_duration_cp_dissolution"}

# (series, kind, partnership, sex, year) -> (value | None, symbol, reliability letter)
Raw = dict[tuple[str, str, str, str, int], tuple[float | None, str, str]]


def table_rows(wb, sheet: str) -> list[tuple]:
    rows = list(wb[sheet].iter_rows(values_only=True))
    head = next(i for i, r in enumerate(rows) if r[0] == "Year")
    return [r for r in rows[head + 1 :] if isinstance(r[0], int)]


def read_raw(path: Path) -> Raw:
    out: Raw = {}
    wb = load_workbook(path, read_only=True, data_only=True)
    try:
        for r in table_rows(wb, "Table_1"):
            partnership, sex = PARTNER[str(r[1]).strip().lower()]
            for col, kind in COUNT.items():
                val, sym = cell(r[col])
                out[("DIV-T1", kind, partnership, sex, r[0])] = (val, sym, "")
        for r in table_rows(wb, "Table_6"):
            partnership, _ = PARTNER[str(r[1]).strip().lower()]
            sex = SEX[str(r[2]).strip().lower()]
            for col, (kind, rel_col) in RATE.items():
                val, sym = cell(r[col])
                rel = str(r[rel_col]).strip() if r[rel_col] is not None else ""
                out[("DIV-T6", kind, partnership, sex, r[0])] = (val, sym, rel)
        for r in table_rows(wb, "Table_8"):
            partnership, sex = PARTNER[str(r[1]).strip().lower()]
            for col, kind in DURATION.items():
                val, sym = cell(r[col])
                out[("DIV-T8", kind, partnership, sex, r[0])] = (val, sym, "")
    finally:
        wb.close()
    return out


def m_checks(rep: Report, raw: Raw, cur: dict, gaps: Counter[str]) -> None:
    """M1–M3: the claims People wrote into the manifest, tested against the raw workbook."""
    t1 = lambda kind, p, sex, y: raw[("DIV-T1", kind, p, sex, y)][0]  # noqa: E731
    all_, div, cp = (t1(k, "all", "all", 2021) for k in ("dissolutions_all", "divorces", "cp_dissolutions"))
    o_all, o_div, o_cp = (t1(k, "opposite_sex", "all", 2021) for k in ("dissolutions_all", "divorces", "cp_dissolutions"))
    s_all, s_div, s_cp = (t1(k, "same_sex", "all", 2021) for k in ("dissolutions_all", "divorces", "cp_dissolutions"))
    off_years = sorted(
        {
            k[4]
            for k in raw
            if k[0] == "DIV-T1" and k[1] == "dissolutions_all" and raw[k][0] is not None
            and raw[(*k[:1], "divorces", *k[2:])][0] is not None
            and raw[k][0] != raw[(*k[:1], "divorces", *k[2:])][0] + (raw[(*k[:1], "cp_dissolutions", *k[2:])][0] or 0)
        }
    )
    only_2021 = off_years == [2021] and set(gaps) == {"divorces+cp=all"} and gaps["divorces+cp=all"] == 2
    ok = (
        (all_, div, cp) == (114185, 113505, 682)
        and (o_all, o_div, o_cp) == (111934, 111934, 2)
        and (s_all, s_div, s_cp) == (2251, 1571, 680)
        and all_ == o_all + s_all  # the all-dissolutions column adds up across partnership types…
        and div == o_div + s_div  # …and so does divorces…
        and cp == o_cp + s_cp  # …and CP dissolutions
        and o_all == o_div  # but opposite-sex 'all dissolutions' counts divorces only (the 2 CP ones are missing)
        and s_all == s_div + s_cp  # same-sex row is consistent
        and all_ - (div + cp) == -2
        and only_2021
    )
    rep.expect(
        "M1",
        "Manifest divorces 2021 claim re-derived from raw Table 1 (both wordings)",
        ok,
        f"All row: {all_:,.0f} vs {div:,.0f} + {cp:,.0f} = {div + cp:,.0f} (all is {all_ - div - cp:+.0f}). Opposite-sex row: {o_all:,.0f} dissolutions = {o_div:,.0f} divorces, yet {o_cp:.0f} CP dissolutions listed "
        f"(all-dissolutions column is {o_all - o_div - o_cp:+.0f} vs divorces + CP). Same-sex row consistent: {s_all:,.0f} = {s_div:,.0f} + {s_cp:.0f}. "
        f"Across partnership types every column adds up (all = opposite + same-sex: {all_:,.0f} = {o_all:,.0f} + {s_all:,.0f}). So the two wordings describe the same 2 events; "
        f"'the 2 opposite-sex CP dissolutions are not in the all-dissolutions column' is exactly what the arithmetic shows. No other year or row is affected (years where all ≠ divorces + CP in any partnership row: {off_years}; 2 failing identities in total).",
    )
    text = workbook_text(RAW)
    rep.expect(
        "M2",
        "Manifest: legal events only; Act of 6 April 2022 and 20-week minimum; court backlogs",
        all(
            phrase in text
            for phrase in (
                "do not include couples who separate but do not divorce",
                "6 april 2022",
                "minimum 20-week period",
                "a backlog of divorce petitions made in 2017",
                "disruption to family court activity during the coronavirus",
            )
        ),
        "Cover sheet: separations without a divorce not included; Act in force 6 April 2022, 20-week minimum; Notes: 2017 petitions backlog processed in 2018/2019; court disruption 'from 2020 onwards' "
        "(the manifest says 2020–21, ONS says 2020 onwards — narrower, not wrong)",
    )
    cp_rate_years = sorted(
        int(o.period_end[:4]) for o in cur.values() if o.notes["kind"] == "rate_cp_dissolution" and o.value is not None
    )
    rep.expect(
        "M3",
        "ONS Notes 28–29: CP dissolution rates are published only for 2007–2019 — is that what is stored?",
        "published for 2007 to 2019 but not for 2020 onwards" in text and cp_rate_years and cp_rate_years[0] == 2007 and cp_rate_years[-1] == 2019,
        f"stored numeric CP-dissolution rates: {len(cp_rate_years)} rows, years {cp_rate_years[0]}–{cp_rate_years[-1]}. The manifest does not mention that these rates stop in 2019 (see advisory FR-03G-2).",
    )
    rep.section(
        "Manifest statements I could not verify from the raw workbook",
        [
            "- 'England and Wales only; Scotland and Northern Ireland publish separately' — the workbook says nothing about Scotland/NI publication (true elsewhere: NRS, NISRA; not checkable from raw).",
            "- The cause of the 2-event gap ('opposite-sex CP dissolutions recorded for the first time in 2021') is an inference: the numbers are verified (M1), the explanation is not stated by ONS in this workbook.",
        ],
    )
    rep.fix_requests.append(
        "- **FR-03G-2 (advisory, doc only, optional)** — `divorces-and-dissolutions`: ONS Table 6 publishes civil-partnership dissolution rates only for 2007–2019 (ONS Notes 28–29; later years are [z]/[u]). "
        "A caveat sentence would stop the UI promising a CP rate series to 2025. Evidence: M3. Closed: FR-03G-1 (2021 caveat) — verified present and correct (M1)."
    )


def main() -> None:
    obs = load_curated(INDICATOR)
    rep = Report(
        indicator=INDICATOR,
        title="People PE-G2-03G Divorces and civil partnership dissolutions (England and Wales, ONS 2024 and 2025 edition, released 2026-09-23)",
        script="qa_people_g2_03g_divorces_2026_12_02",
        report_path=report_path("03g_divorces"),
        caveat="Legal events, not separations; no-fault divorce from 6 Apr 2022 and court backlogs distort year-to-year changes; rates use the married/civil-partnered population as denominator.",
    )
    raw = read_raw(RAW)
    sym_by_series = {s: Counter(v[1] or "number" for k, v in raw.items() if k[0] == s) for s in ("DIV-T1", "DIV-T6", "DIV-T8")}
    emitted = {s: c["number"] + c["u"] for s, c in sym_by_series.items()}
    basic_checks(
        rep,
        obs,
        raw_file=RAW,
        expected_rows=2101,
        row_explanation=(
            "independent count of raw cells that carry a number or [u]: "
            + "; ".join(f"{s} {emitted[s]} ({dict(sym_by_series[s])})" for s in emitted)
            + f" = {sum(emitted.values())}; [x]/[z] cells are skipped"
        ),
        measure_type="administrative",
        geo_levels={"country": 2101},
        required_keys=("series", "kind", "partnership", "sex", "geo_level", "measure_type"),
    )
    rep.expect("V8a", "Independent raw cell count reproduces row count", sum(emitted.values()) == len(obs), f"{sum(emitted.values())} vs {len(obs)}")

    cur = {(o.notes["series"], o.notes["kind"], o.notes["partnership"], o.notes["sex"], int(o.period_end[:4])): o for o in obs}

    # ---- V9: full reconciliation + symbol rules ------------------------------------------
    bad: list[str] = []
    n_num = n_u = n_skip = 0
    for key, (val, sym, rel) in raw.items():
        o = cur.get(key)
        if sym in {"x", "z", "blank"}:
            n_skip += 1
            if o is not None:
                bad.append(f"{key}: [{sym}] emitted")
            continue
        if o is None:
            bad.append(f"{key}: not emitted")
        elif sym == "u":
            n_u += 1
            if o.value is not None or o.status != "missing":
                bad.append(f"{key}: [u] stored as {o.value}")
        elif sym:
            bad.append(f"{key}: unexpected symbol {sym}")
        else:
            n_num += 1
            if o.value is None or abs(o.value - val) > 1e-9:
                bad.append(f"{key}: {o.value} vs {val}")
            if key[0] == "DIV-T6":
                want_rel = rel if rel[:1] in {"a", "b", "c", "d"} else ""
                if o.notes.get("reliability", "") != want_rel:
                    bad.append(f"{key}: reliability {o.notes.get('reliability')} vs {rel}")
    extra = set(cur) - set(raw)
    rep.expect(
        "V9",
        "Every raw cell ↔ curated row (value, reliability letter); [x]/[z] not emitted; [u] → missing",
        not bad and not extra,
        f"{len(raw)} raw cells: {n_num} numbers match, {n_u} [u] → missing, {n_skip} [x]/[z] skipped; mismatches {len(bad)} {bad[:3]}; extra curated {len(extra)}",
    )
    zeros = [o for o in obs if o.value == 0]
    legit = all(raw[(o.notes["series"], o.notes["kind"], o.notes["partnership"], o.notes["sex"], int(o.period_end[:4]))][0] == 0 for o in zeros)
    rep.expect(
        "V10",
        "No silent zeros where the source has a symbol",
        legit and not any(o.value == 0 and o.status == "missing" for o in obs),
        f"{len(zeros)} zero-valued curated rows, all real zeros in the raw table (e.g. same-sex 'Unspecified' counts) — none come from a symbol; {sum(1 for o in obs if o.status == 'missing')} [u] cells are value-less",
    )

    # ---- V11: periods ----------------------------------------------------------------------
    span = {s: sorted({int(o.period_end[:4]) for o in obs if o.notes["series"] == s}) for s in ("DIV-T1", "DIV-T6", "DIV-T8")}
    bad_dates = [o for o in obs if o.period_start != f"{o.period_end[:4]}-01-01" or not o.period_end.endswith("-12-31")]
    rep.expect(
        "V11",
        "Periods: Table 1 1858–2025, Table 6 1950–2025, Table 8 1963–2025; calendar years",
        (span["DIV-T1"][0], span["DIV-T1"][-1], span["DIV-T6"][0], span["DIV-T6"][-1], span["DIV-T8"][0], span["DIV-T8"][-1]) == (1858, 2025, 1950, 2025, 1963, 2025) and not bad_dates,
        f"{ {s: (y[0], y[-1], len(y)) for s, y in span.items()} }; bad dates {len(bad_dates)}",
    )

    def v(series: str, kind: str, partnership: str, sex: str, year: int) -> float | None:
        o = cur.get((series, kind, partnership, sex, year))
        return None if o is None else o.value

    # ---- V12: 2025 / 2024 / 1858 spots (from RAW) --------------------------------------------
    def r(kind: str, p: str, sex: str, y: int, series: str = "DIV-T1") -> float | None:
        return raw[(series, kind, p, sex, y)][0]

    spots = {
        "2025 all dissolutions": (r("dissolutions_all", "all", "all", 2025), 105_961),
        "2025 divorces": (r("divorces", "all", "all", 2025), 105_002),
        "2025 CP dissolutions": (r("cp_dissolutions", "all", "all", 2025), 959),
        "2025 opposite-sex dissolutions": (r("dissolutions_all", "opposite_sex", "all", 2025), 103_149),
        "2025 same-sex total": (r("dissolutions_all", "same_sex", "all", 2025), 2_812),
        "2025 same-sex female": (r("dissolutions_all", "same_sex", "female", 2025), 1_801),
        "2025 same-sex male": (r("dissolutions_all", "same_sex", "male", 2025), 1_011),
        "2024 all dissolutions": (r("dissolutions_all", "all", "all", 2024), 105_664),
        "1858 divorces": (r("divorces", "all", "all", 1858), 24),
    }
    wrong = {k: x for k, x in spots.items() if x[0] != x[1]}
    cur_ok = all(
        v("DIV-T1", kind, p, sex, y) == want
        for (kind, p, sex, y, want) in (
            ("dissolutions_all", "all", "all", 2025, 105_961.0),
            ("divorces", "all", "all", 2025, 105_002.0),
            ("dissolutions_all", "same_sex", "all", 2025, 2_812.0),
            ("dissolutions_all", "all", "all", 2024, 105_664.0),
            ("divorces", "all", "all", 1858, 24.0),
        )
    )
    rep.expect(
        "V12",
        "Headline counts (raw and curated): 2025 105,961 / 105,002 / 959; opposite 103,149; same-sex 2,812 (F 1,801 + M 1,011); 2024 105,664; 1858 24",
        not wrong and cur_ok,
        "; ".join(f"{k} {x[0]:,.0f}" for k, x in spots.items()) + f"; wrong {wrong or 'none'}",
    )

    # ---- V13: additivity in every year --------------------------------------------------------
    gaps: Counter[str] = Counter()
    examples: list[str] = []
    big: list[float] = []
    n = 0
    for y in span["DIV-T1"]:
        for p, sex in (("all", "all"), ("opposite_sex", "all"), ("same_sex", "all"), ("same_sex", "female"), ("same_sex", "male")):
            a, d, c = (v("DIV-T1", k, p, sex, y) for k in ("dissolutions_all", "divorces", "cp_dissolutions"))
            if a is not None and d is not None:
                n += 1
                cc = c or 0.0  # civil partnerships do not exist before 2005 ([z]): treated as 0 only for this arithmetic
                if a != d + cc:
                    gaps["divorces+cp=all"] += 1
                    big.append(abs(a - d - cc))
                    examples.append(f"{y}/{p}/{sex}: all {a:,.0f} vs divorces {d:,.0f} + CP {cc:,.0f}")
        for kind in COUNT.values():
            a_, o_, s_ = (v("DIV-T1", kind, "all", "all", y), v("DIV-T1", kind, "opposite_sex", "all", y), v("DIV-T1", kind, "same_sex", "all", y))
            if a_ is not None and o_ is not None:
                n += 1
                if a_ != o_ + (s_ or 0.0):
                    gaps["opp+same=all"] += 1
                    big.append(abs(a_ - o_ - (s_ or 0.0)))
                    examples.append(f"{y}/{kind}: {a_} vs {o_}+{s_}")
        for kind in COUNT.values():
            t_, f_, m_, u_ = (v("DIV-T1", kind, "same_sex", sx, y) for sx in ("all", "female", "male", "unspecified"))
            if t_ is not None and f_ is not None and m_ is not None:
                n += 1
                if t_ != f_ + m_ + (u_ or 0.0):
                    gaps["F+M(+unspec)=same-sex"] += 1
                    big.append(abs(t_ - f_ - m_ - (u_ or 0.0)))
                    examples.append(f"{y}/{kind}: {t_} vs {f_}+{m_}+{u_}")
    rep.add(
        "V13",
        "Additivity in every year: divorces + CP dissolutions = all; opposite + same-sex = all; same-sex F + M (+unspecified) = total",
        "pass" if not gaps else ("warn" if max(big) <= 2 else "fail"),
        f"{n} identities tested (exact, integers); failures {dict(gaps) or 0}: {examples[:4]}. "
        + ("Both failures are the SAME 2 events seen in two rows of ONS Table 1 (see M1): in the 'All' row the all-dissolutions column is 2 short of divorces + CP dissolutions, and in the 'Opposite-sex' row the all-dissolutions column equals divorces alone while 2 opposite-sex CP dissolutions are listed. People copies the raw cells exactly (V9): a 2-event source inconsistency, not a People error." if gaps else ""),
    )

    # ---- V14: Table 6 rates ---------------------------------------------------------------------
    rate = cur[("DIV-T6", "rate_divorce", "all", "all", 2025)]
    rate_all = cur[("DIV-T6", "rate_all", "all", "all", 2025)]
    rep.expect(
        "V14",
        "Table 6: divorce rate 2025 all/all = 8.5 with reliability 'a'; combined rate [u]→missing",
        rate.value == 8.5 and rate.notes.get("reliability") == "a" and rate_all.status == "missing" and rate_all.value is None,
        f"divorce rate {rate.value} reliability {rate.notes.get('reliability')} unit '{rate.unit}'; rate_all 2025 raw [u] → status {rate_all.status}",
    )
    ss_years = {kind: sorted(y for (s, k, p, sx, y) in cur if s == "DIV-T6" and k == kind and p == "same_sex" and sx == "all") for kind in ("rate_all", "rate_divorce", "rate_cp_dissolution")}
    rep.expect(
        "V15",
        "Same-sex rate rows exist from 2015 (divorce rate) — and which start years exist",
        ss_years["rate_divorce"] and ss_years["rate_divorce"][0] == 2015 and ss_years["rate_divorce"][-1] == 2025,
        "first/last year by rate kind: " + "; ".join(f"{k} {y[0]}–{y[-1]} ({len(y)} rows incl. [u] missing)" for k, y in ss_years.items() if y)
        + ". Same-sex counts start 2005 (CP dissolutions) / 2015 (divorces)",
    )
    # rates plausibility
    rates = [o.value for o in obs if o.notes["series"] == "DIV-T6" and o.value is not None]
    rep.expect(
        "V16",
        "Rates plausible (0–30 per 1,000) and unit says 'per 1,000 married or civil-partnered people'",
        all(0 <= x <= 30 for x in rates) and {o.unit for o in obs if o.notes["series"] == "DIV-T6"} == {"per 1,000 married or civil-partnered people"},
        f"{len(rates)} numeric rates, range {min(rates)}–{max(rates)}",
    )

    # ---- V17: Table 8 ---------------------------------------------------------------------------
    d_all, d_div, d_cp = (v("DIV-T8", k, "opposite_sex", "all", 2025) for k in ("median_duration_all", "median_duration_divorce", "median_duration_cp_dissolution"))
    rep.expect(
        "V17",
        "Table 8: median duration 2025 opposite-sex = 13.0 years (all and divorces); CP 3.7",
        d_all == 13.0 and d_div == 13.0 and d_cp == 3.7,
        f"all {d_all}; divorces {d_div}; CP dissolutions {d_cp}; same-sex total (all/divorce/CP): {tuple(v('DIV-T8', k, 'same_sex', 'all', 2025) for k in ('median_duration_all', 'median_duration_divorce', 'median_duration_cp_dissolution'))}",
    )
    units = Counter((o.notes["series"], o.unit) for o in obs)
    expected_units = {("DIV-T1", "legal events"), ("DIV-T6", "per 1,000 married or civil-partnered people"), ("DIV-T8", "years")}
    rep.expect("V18", "Units never mixed within a table (events / rate / years)", set(units) == expected_units, str(dict(units)))
    m_checks(rep, raw, cur, gaps)
    rep.write()


if __name__ == "__main__":
    main()
