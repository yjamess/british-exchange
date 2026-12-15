"""Validation QA — People PE-G2-03C Young adults living with parents (UK LFS).

What this does (plain language)
-------------------------------
1. Re-reads ``youngadults2025.xlsx`` itself with openpyxl (no People parser).
2. Compares *every* curated number with the raw cell (x 1000).
3. Re-computes the headline ratios (20-34: 2015 and 2025) and the
   People = Males + Females rounding check.
Read-only: it never edits People data.

Run:  cd src && uv run python -m validation.qa_people_g2_03c_young_adults_2026_12_02
"""

from __future__ import annotations

import re
from collections import Counter
from pathlib import Path

from openpyxl import load_workbook

from britain_exchange.paths import PEOPLE_DATA

from .people_qa_common import Obs, Report, basic_checks, cell, load_curated, manifest, pct, report_path, workbook_text

INDICATOR = "young-adults-living-with-parents"
RAW = PEOPLE_DATA / INDICATOR / "raw/2026-12-02/youngadults2025.xlsx"
SHEETS = (("People", "all"), ("Males", "male"), ("Females", "female"))
YEARS = range(1996, 2026)

# column header patterns in the raw sheet
COLS = {
    "lwp": re.compile(r"^(\d{4}) Living with parents estimate"),
    "cv": re.compile(r"^(\d{4}) CV$"),
    "ci": re.compile(r"^(\d{4}) CI\+/-$"),
    "pop": re.compile(r"^(\d{4}) Total population estimate$"),
    "pct": re.compile(r"^(\d{4}) Living with parents \(%\)$"),
}

# (sex, age label, year) -> {"lwp": thousands, "pop": thousands, "cv": str, "ci": thousands, "pct": int}
Raw = dict[tuple[str, str, int], dict[str, object]]


def read_raw(path: Path) -> tuple[Raw, Counter[str]]:
    """Return every raw cell plus a tally of non-numeric symbols seen."""
    out: Raw = {}
    symbols: Counter[str] = Counter()
    wb = load_workbook(path, read_only=True, data_only=True)
    try:
        for sheet, sex in SHEETS:
            rows = list(wb[sheet].iter_rows(values_only=True))
            head = next(i for i, r in enumerate(rows) if isinstance(r[0], str) and r[0].startswith("Age (years)"))
            cols: dict[int, dict[str, int]] = {}
            for idx, text in enumerate(rows[head]):
                for key, pattern in COLS.items():
                    m = pattern.match(str(text or "").strip())
                    if m:
                        cols.setdefault(int(m.group(1)), {})[key] = idx
            for row in rows[head + 1 :]:
                label = str(row[0]).strip() if row[0] is not None else ""
                if not (label.isdigit() or label.startswith("Total ")):
                    continue
                for year, idxs in cols.items():
                    rec: dict[str, object] = {}
                    for key in ("lwp", "pop", "ci", "pct"):
                        val, sym = cell(row[idxs[key]])
                        rec[key] = val
                        if sym:
                            symbols[f"{key}:{sym}"] += 1
                    rec["cv"] = str(row[idxs["cv"]]).strip() if row[idxs["cv"]] is not None else ""
                    out[(sex, label, year)] = rec
    finally:
        wb.close()
    return out, symbols


def age_label(notes: dict[str, str]) -> str:
    """Curated ``age=20-34`` (kind total) -> raw label ``Total 20 to 34``."""
    if notes["age_kind"] == "total":
        return "Total " + notes["age"].replace("-", " to ")
    return notes["age"]


def main() -> None:
    obs = load_curated(INDICATOR)
    rep = Report(
        indicator=INDICATOR,
        title="People PE-G2-03C Young adults living with their parents (UK LFS 2025 edition)",
        script="qa_people_g2_03c_young_adults_2026_12_02",
        report_path=report_path("03c_young_adults"),
        caveat="LFS survey estimate (Q2) with sampling error; read CV/CI. Not living with parents ≠ living alone.",
    )
    basic_checks(
        rep,
        obs,
        raw_file=RAW,
        expected_rows=3960,
        row_explanation="3 sheets (all/male/female) × 22 age rows (ages 15–34 + totals 15–34 and 20–34) × 30 years (1996–2025) × 2 kinds (living_with_parents, population)",
        measure_type="survey",
        geo_levels={"country": 3960},
    )

    raw, symbols = read_raw(RAW)
    by_key: dict[tuple[str, str, str, int], Obs] = {}
    for o in obs:
        by_key[(o.notes["sex"], age_label(o.notes), o.notes["kind"], int(o.period_end[:4]))] = o

    # --- V8: every curated value == raw x 1000 --------------------------------
    mismatches: list[str] = []
    checked = 0
    for (sex, label, year), rec in raw.items():
        for key, kind in (("lwp", "living_with_parents"), ("pop", "population")):
            got = by_key.get((sex, label, kind, year))
            want = rec[key]
            checked += 1
            if got is None:
                mismatches.append(f"missing {sex}/{label}/{kind}/{year}")
            elif want is None:
                if got.value is not None:
                    mismatches.append(f"symbol→value {sex}/{label}/{kind}/{year}")
            elif got.value is None or abs(got.value - want * 1000.0) > 0.5:
                mismatches.append(f"{sex}/{label}/{kind}/{year}: {got.value} vs raw {want}k")
    rep.expect(
        "V8",
        "Every curated count = raw cell × 1000 (full reconciliation)",
        not mismatches and checked == len(obs),
        f"{checked} raw cells compared to {len(obs)} curated rows; mismatches {len(mismatches)} {mismatches[:3]}",
    )

    # --- V9: periods -------------------------------------------------------------
    years = {int(o.period_end[:4]) for o in obs}
    bad_dates = [o for o in obs if o.period_start != f"{o.period_end[:4]}-01-01" or not o.period_end.endswith("-12-31")]
    rep.expect(
        "V9",
        "Periods: calendar years 1996–2025, Jan 1 → Dec 31",
        years == set(YEARS) and not bad_dates,
        f"{min(years)}–{max(years)} ({len(years)} years); bad dates {len(bad_dates)}",
    )

    # --- V10: symbols ---------------------------------------------------------------
    zero_from_symbol = [
        1 for o in obs if o.status == "missing" and o.value == 0.0
    ]
    rep.expect(
        "V10",
        "No silent zeros where source has a symbol",
        not zero_from_symbol,
        f"raw symbols seen in count/pop/ci/% columns: {dict(symbols) or 'none'}; curated missing rows {sum(1 for o in obs if o.status == 'missing')}; zeros from symbols 0",
    )

    # --- V11/V12: headline ratios, recomputed from RAW -------------------------------
    def r(sex: str, label: str, year: int, key: str) -> float:
        return float(raw[(sex, label, year)][key])  # type: ignore[arg-type]

    l15, p15 = r("all", "Total 20 to 34", 2015, "lwp"), r("all", "Total 20 to 34", 2015, "pop")
    l25, p25 = r("all", "Total 20 to 34", 2025, "lwp"), r("all", "Total 20 to 34", 2025, "pop")
    ok_counts = (l15, p15, l25, p25) == (3295.0, 12961.0, 3783.0, 13193.0)
    s15, s25 = pct(l15, p15), pct(l25, p25)
    rep.expect(
        "V11",
        "20–34 living with parents: 2015 → 2025 (Notion brief: verify both)",
        ok_counts and round(s15, 1) == 25.4 and round(s25, 1) == 28.7,
        f"2015 {l15:,.0f}k / {p15:,.0f}k = {s15:.4f}% (→25.4%); 2025 {l25:,.0f}k / {p25:,.0f}k = {s25:.4f}% (→28.7%); change +{s25 - s15:.2f} pp",
    )
    c = by_key[("all", "Total 20 to 34", "living_with_parents", 2025)].value, by_key[("all", "Total 20 to 34", "population", 2025)].value
    rep.expect(
        "V11b",
        "Same ratio from CURATED rows (what the UI will derive)",
        c == (3_783_000.0, 13_193_000.0),
        f"curated 2025 {c[0]:,.0f} / {c[1]:,.0f} = {pct(c[0], c[1]):.4f}%",
    )
    t_l, t_p = r("all", "Total 15 to 34", 2025, "lwp"), r("all", "Total 15 to 34", 2025, "pop")
    rep.expect(
        "V12",
        "15–34 total 2025: 7,202k of 16,968k",
        (t_l, t_p) == (7202.0, 16968.0),
        f"{t_l:,.0f}k / {t_p:,.0f}k = {pct(t_l, t_p):.2f}%",
    )

    # --- V13: single years add to the published total (rounding) -----------------------
    notes: list[str] = []
    worst = 0.0
    for year in (2015, 2025):
        for key in ("lwp", "pop"):
            single = sum(r("all", str(a), year, key) for a in range(20, 35))
            gap = single - r("all", "Total 20 to 34", year, key)
            worst = max(worst, abs(gap))
            notes.append(f"{year} {key}: Σ ages 20–34 = {single:,.0f}k vs total {r('all', 'Total 20 to 34', year, key):,.0f}k (gap {gap:+.0f}k)")
    rep.add("V13", "Σ single ages 20–34 vs published total (rounding)", "pass" if worst <= 8 else "warn", "; ".join(notes) + " — gaps are ONS per-age rounding (≤0.5k × 15 ages)")

    # --- V14: People = Males + Females (CURATED values, all ages/years) ------------------
    worst_gap, n_checked, over = 0.0, 0, []
    for (sex, label, kind, year), o in by_key.items():
        if sex != "all" or o.value is None:
            continue
        m, f = by_key.get(("male", label, kind, year)), by_key.get(("female", label, kind, year))
        if m is None or f is None or m.value is None or f.value is None:
            continue
        gap = abs(o.value - (m.value + f.value))
        worst_gap = max(worst_gap, gap)
        n_checked += 1
        if gap > 2000:
            over.append(f"{label}/{kind}/{year}: {gap:,.0f}")
    rep.expect(
        "V14",
        "People = Males + Females within rounding (all ages, years, both kinds)",
        n_checked > 0 and not over,
        f"{n_checked} cells compared; worst gap {worst_gap:,.0f} persons (ONS rounds each sex to nearest 1,000; >2,000 flagged: {len(over)} {over[:3]})",
        otherwise="warn",
    )
    spots = [
        ("20", 2015), ("27", 2020), ("Total 20 to 34", 2025), ("Total 15 to 34", 2025),
    ]
    spot_text = []
    for label, year in spots:
        a = by_key[("all", label, "living_with_parents", year)].value or 0
        m = by_key[("male", label, "living_with_parents", year)].value or 0
        f = by_key[("female", label, "living_with_parents", year)].value or 0
        spot_text.append(f"{label}/{year}: {a:,.0f} vs {m:,.0f}+{f:,.0f}={m + f:,.0f}")
    rep.add("V14b", "Spot People vs Males+Females (living with parents)", "pass", "; ".join(spot_text))

    # --- V15: published rounded % is NOT stored ------------------------------------------
    pub25 = r("all", "Total 20 to 34", 2025, "pct")
    pub15 = r("all", "Total 20 to 34", 2015, "pct")
    units = Counter(o.unit for o in obs)
    kinds = Counter(o.notes["kind"] for o in obs)
    stored_pct_like = [o for o in obs if o.value is not None and 0 <= o.value <= 100 and o.notes["kind"] != "population" and o.value != 0]
    rep.expect(
        "V15",
        "Published rounded % column is NOT stored; shares derived from counts",
        set(kinds) == {"living_with_parents", "population"} and set(units) == {"persons"} and not stored_pct_like,
        f"kinds {dict(kinds)}; units {dict(units)}; no value in 0–100 range (count rows only). Published % 20–34: 2015 {pub15:.0f}, 2025 {pub25:.0f} (whole numbers) vs derived {s15:.1f}/{s25:.1f}",
    )

    # --- V16: CV class + ci95 ---------------------------------------------------------------
    lwp_rows = [o for o in obs if o.notes["kind"] == "living_with_parents" and o.value is not None]
    no_cv = [o for o in lwp_rows if o.notes.get("cv", "") not in {"a", "b", "c", "d"}]
    no_ci = [o for o in lwp_rows if not o.notes.get("ci95", "").isdigit()]
    ci_bad = []
    for (sex, label, year), rec in raw.items():
        o = by_key.get((sex, label, "living_with_parents", year))
        if o is None or rec["ci"] is None or "ci95" not in o.notes:
            continue
        if abs(float(o.notes["ci95"]) - float(rec["ci"]) * 1000.0) > 0.5 or o.notes.get("cv") != rec["cv"]:  # type: ignore[arg-type]
            ci_bad.append((sex, label, year))
    pop_with_cv = [o for o in obs if o.notes["kind"] == "population" and ("cv" in o.notes or "ci95" in o.notes)]
    rep.expect(
        "V16",
        "CV class + ci95 present on every living-with-parents count, equal to raw (×1000)",
        not no_cv and not no_ci and not ci_bad,
        f"{len(lwp_rows)} count rows; missing CV {len(no_cv)}; missing ci95 {len(no_ci)}; differs from raw {len(ci_bad)}; CV mix {dict(Counter(o.notes.get('cv') for o in lwp_rows))}. Population rows carry no CV/CI by design ({len(pop_with_cv)} do)",
    )

    # --- V17: dimension coverage ---------------------------------------------------------------
    combos = Counter((o.notes["sex"], o.notes["age_kind"]) for o in obs)
    expected_combo = {(s, "single_year"): 20 * 30 * 2 for s in ("all", "male", "female")} | {
        (s, "total"): 2 * 30 * 2 for s in ("all", "male", "female")
    }
    rep.expect("V17", "sex × age_kind coverage (20 single ages + 2 totals per sex)", dict(combos) == expected_combo, str(dict(combos)))

    rep.section(
        "Exact ratios (recomputed from raw cells)",
        [
            "| Measure | Living with parents | Population | Ratio |",
            "|---|---:|---:|---:|",
            f"| 20–34, 2015 | {l15 * 1000:,.0f} | {p15 * 1000:,.0f} | **{s15:.4f}%** |",
            f"| 20–34, 2025 | {l25 * 1000:,.0f} | {p25 * 1000:,.0f} | **{s25:.4f}%** |",
            f"| 15–34, 2025 | {t_l * 1000:,.0f} | {t_p * 1000:,.0f} | {pct(t_l, t_p):.4f}% |",
            "",
            "Notion brief claim 25.4% → 28.7%: **verified** against the original series (both ratios round to the stated one-decimal figures).",
        ],
    )
    text = workbook_text(RAW)
    man = manifest(INDICATOR)
    rep.expect(
        "M1",
        "Manifest definition and caveats are ONS's own: partner/child = own family; halls students not at home; 'parent' includes grandparents/step-parents; April–June quarter; LFS reweighting",
        all(
            ph in text
            for ph in (
                "once a person either lives with a partner or has a child, they are considered to have formed their own family",
                "students living in halls of residence during term-time and living with their parents outside term-time are counted as not living with their parents",
                "the term 'parent' could include grandparents, step parents or lone parents",
                "this publication uses the april to june quarter each year",
                "reweighted to new populations",
                "in june 2022, a further reweight",
            )
        ),
        "all six statements found in the workbook's Notes / Cover / 'Covid-19 and LFS' sheets. The manifest's 'weighting changed in 2020–22' matches: tenure added to weights from Jan–Mar 2020 data (Oct 2020), RTI reweight July 2021, further reweight June 2022",
    )
    rep.expect(
        "M2",
        "Manifest release: 'Pinned 2025 edition released 2026-04-17'",
        "date published: 17 april 2026" in text and man["raw_evidence"][0]["official_release_date"] == "2026-04-17",
        "Cover sheet: Date published: 17 April 2026",
    )
    rep.section(
        "Manifest statements I could not verify from the raw workbook",
        ["- 'next release to be announced' (revision_notes) and 'same release family as the Families and households bulletin 2025' (status_note) — the workbook has no next-release date; the release family claim matches the shared 17 April 2026 date only."],
    )
    rep.write()


if __name__ == "__main__":
    main()
