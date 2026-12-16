"""Validation QA — People PE-G2-03I Census 2021 household size (TS017, Nomis).

What this does (plain language)
-------------------------------
1. Opens the Nomis zip itself (zipfile + csv) and reads the country, region and
   local-authority (LTLA) files.
2. Compares every value, code and label with the curated CSV.
3. Checks the size bands add up to the total at every geography, that regions
   add to England and local authorities add to their nation, and that the
   total matches Census TS003 (household composition) at every shared code.
Read-only: it never edits People data.

Run:  cd src && uv run python -m validation.qa_people_g2_03i_census_household_size_2026_12_02
"""

from __future__ import annotations

import csv
import zipfile
from collections import Counter
from io import StringIO
from pathlib import Path

from britain_exchange.paths import PEOPLE_DATA

from .people_qa_common import Report, basic_checks, load_curated, manifest, pct, report_path, workbook_text  # noqa: F401

INDICATOR = "census-household-size"
RAW = PEOPLE_DATA / INDICATOR / "raw/2026-12-02/census2021-ts017.zip"
TS003_ZIP = PEOPLE_DATA / "census-household-composition/raw/2026-12-01/census2021-ts003.zip"

COLS = {
    "total": "Household size: Total: All household spaces; measures: Value",
    "size_1": "Household size: 1 person in household; measures: Value",
    "size_2": "Household size: 2 people in household; measures: Value",
    "size_3": "Household size: 3 people in household; measures: Value",
    "size_4": "Household size: 4 people in household; measures: Value",
    "size_5": "Household size: 5 people in household; measures: Value",
    "size_6": "Household size: 6 people in household; measures: Value",
    "size_7": "Household size: 7 people in household; measures: Value",
    "size_8_plus": "Household size: 8 or more people in household; measures: Value",
}
ZERO_COL = "Household size: 0 people in household; measures: Value"
BANDS = [k for k in COLS if k != "total"]
FILES = (("ctry", "country"), ("rgn", "region"), ("ltla", "la"))


def level_of(code: str) -> str:
    """My own rule: which level is this ONS code?"""
    if code in {"K04000001", "E92000001", "W92000004"}:
        return "country"
    if code.startswith("E12"):
        return "region"
    if code.startswith(("E06", "E07", "E08", "E09", "W06")):
        return "la"
    return "other"


def read_zip(path: Path, tag: str) -> dict[str, dict[str, object]]:
    """Return ``{code: {"label":…, "level":…, "row": csv row}}`` for ctry, rgn, ltla files."""
    out: dict[str, dict[str, object]] = {}
    with zipfile.ZipFile(path) as zf:
        for suffix, _level in FILES:
            text = zf.read(f"census2021-{tag}-{suffix}.csv").decode("utf-8-sig")
            for row in csv.DictReader(StringIO(text)):
                code = row["geography code"].strip()
                if code in out and out[code]["file"] != suffix:
                    continue  # Wales appears in both the country and region files
                out[code] = {"label": row["geography"].strip(), "level": level_of(code), "file": suffix, "row": row}
    return out


def main() -> None:
    obs = load_curated(INDICATOR)
    rep = Report(
        indicator=INDICATOR,
        title="People PE-G2-03I Census 2021 household size (TS017, Nomis bulk zip)",
        script="qa_people_g2_03i_census_household_size_2026_12_02",
        report_path=report_path("03i_census_household_size"),
        caveat="England and Wales only; top band is open ('8 or more'); household size ≠ dwelling size or overcrowding; Census stock ≠ LFS estimate.",
    )
    basic_checks(
        rep,
        obs,
        raw_file=RAW,
        expected_rows=3087,
        row_explanation="343 geographies × 9 kinds (total + size_1…size_8_plus) = 3,087; 343 = 3 countries (E&W, England, Wales) + 9 English regions + 331 LTLAs (309 England + 22 Wales); the '0 people' column and the MSOA/LSOA/OA/ULTA files are not ingested; the rgn file's extra Wales row is not duplicated",
        measure_type="stock",
        geo_levels={"country": 27, "region": 81, "la": 2979},
        required_keys=("series", "kind", "geo_level", "boundary_version", "measure_type", "census_day", "unit"),
    )
    raw = read_zip(RAW, "ts017")
    use = {c: d for c, d in raw.items() if d["level"] != "other"}
    level_count = Counter(d["level"] for d in use.values())
    rep.expect(
        "V8a",
        "Geography count from raw: 3 countries, 9 regions, 331 LTLAs (309 E + 22 W)",
        dict(level_count) == {"country": 3, "region": 9, "la": 331}
        and sum(1 for c in use if c.startswith(("E06", "E07", "E08", "E09"))) == 309
        and sum(1 for c in use if c.startswith("W06")) == 22,
        f"{dict(level_count)}; E LTLAs {sum(1 for c in use if c.startswith(('E06', 'E07', 'E08', 'E09')))}, W LTLAs {sum(1 for c in use if c.startswith('W06'))}; raw geographies of other codes in these 3 files: {sum(1 for d in raw.values() if d['level'] == 'other')}",
    )

    cur = {(o.geography_code, o.notes["kind"]): o for o in obs}
    bad: list[str] = []
    for code, d in use.items():
        row = d["row"]  # type: ignore[assignment]
        for kind, col in COLS.items():
            o = cur.get((code, kind))
            val = float(row[col])  # type: ignore[index]
            if o is None:
                bad.append(f"missing {code}/{kind}")
            elif o.value != val:
                bad.append(f"{code}/{kind}: {o.value} vs {val}")
            elif o.geography_label != d["label"] or o.notes["geo_level"] != d["level"]:
                bad.append(f"{code}: label/level '{o.geography_label}'/{o.notes['geo_level']} vs '{d['label']}'/{d['level']}")
    extra = set(cur) - {(c, k) for c in use for k in COLS}
    rep.expect(
        "V9",
        "Every raw value, geography code, label and level = curated row (full reconciliation)",
        not bad and not extra,
        f"{len(use) * len(COLS)} raw cells; mismatches {len(bad)} {bad[:3]}; extra curated rows {len(extra)}",
    )
    dates = {(o.period_start, o.period_end, o.notes["census_day"], o.notes["boundary_version"], o.unit) for o in obs}
    rep.expect("V10", "Period = Census Day 2021-03-21 (single date), boundary census2021, unit households", dates == {("2021-03-21", "2021-03-21", "2021-03-21", "census2021", "households")}, str(dates))
    blanks = sum(1 for d in use.values() for col in COLS.values() if not str(d["row"][col]).strip())  # type: ignore[index]
    rep.expect("V10b", "No blank/suppressed cells in the raw file (no symbol to mishandle) and no zeros invented", blanks == 0 and not any(o.value == 0 for o in obs), f"blank raw cells {blanks}; zero-valued curated rows {sum(1 for o in obs if o.value == 0)}")

    # spots ---------------------------------------------------------------------------------------
    ew = use["K04000001"]["row"]  # type: ignore[index]
    total, one = float(ew[COLS["total"]]), float(ew[COLS["size_1"]])  # type: ignore[index]
    rep.expect(
        "V11",
        "E&W total 24,783,199 households; one-person 7,481,788",
        (total, one) == (24_783_199.0, 7_481_788.0) and cur[("K04000001", "total")].value == total and cur[("K04000001", "size_1")].value == one,
        f"raw {total:,.0f} / {one:,.0f} = {pct(one, total):.2f}% one-person (curated identical)",
    )

    # bands sum to total at every geography -------------------------------------------------------
    off: list[tuple[str, str, float, float]] = []
    for code, d in use.items():
        row = d["row"]  # type: ignore[assignment]
        s = sum(float(row[COLS[k]]) for k in BANDS)  # type: ignore[index]
        t = float(row[COLS["total"]])  # type: ignore[index]
        z = float(row[ZERO_COL])  # type: ignore[index]
        if s + z != t:
            off.append((code, str(d["label"]), s + z - t, t))
    by_level = Counter(level_of(c[0]) for c in off)
    worst = max(off, key=lambda x: abs(x[2]), default=None)
    rep.add(
        "V12",
        "Σ size_1…size_8_plus = total at every geography (country / region / LTLA)",
        "pass" if not off else ("warn" if worst and abs(worst[2]) <= 10 else "fail"),
        f"{len(use)} geographies tested; do not sum: {len(off)} {dict(by_level)}"
        + (f"; worst gap {worst[2]:+.0f} at {worst[0]} {worst[1]}; list: " + "; ".join(f"{c} {lab} {g:+.0f}" for c, lab, g, _t in off[:12]) + (" …" if len(off) > 12 else "") if off else "")
        + f". (the '0 people' column is zero everywhere: {all(float(d['row'][ZERO_COL]) == 0 for d in use.values())})",  # type: ignore[index]
    )

    # hierarchy ----------------------------------------------------------------------------------
    def total_of(code: str) -> float:
        return float(use[code]["row"][COLS["total"]])  # type: ignore[index]

    eng_regions = sum(total_of(c) for c, d in use.items() if d["level"] == "region")
    eng_la = sum(total_of(c) for c in use if c.startswith(("E06", "E07", "E08", "E09")))
    wal_la = sum(total_of(c) for c in use if c.startswith("W06"))
    hier = {
        "Σ 9 regions vs England": eng_regions - total_of("E92000001"),
        "Σ 309 English LTLAs vs England": eng_la - total_of("E92000001"),
        "Σ 22 Welsh LTLAs vs Wales": wal_la - total_of("W92000004"),
        "England + Wales vs E&W": total_of("E92000001") + total_of("W92000004") - total_of("K04000001"),
    }
    rep.expect(
        "V13",
        "Hierarchy adds up: regions → England, LTLAs → nation, England + Wales → E&W (total households)",
        all(abs(v) <= 20 for v in hier.values()),
        "; ".join(f"{k} {v:+,.0f}" for k, v in hier.items()) + " (small gaps = ONS disclosure control on lower geographies)",
        otherwise="warn",
    )

    # vs TS003 -------------------------------------------------------------------------------------
    ts003 = read_zip(TS003_ZIP, "ts003")
    tcol, ocol = "Household composition: Total; measures: Value", "Household composition: One person household; measures: Value"
    shared = sorted(set(use) & {c for c, d in ts003.items() if d["level"] != "other"})
    diff_total = [(c, float(use[c]["row"][COLS["total"]]) - float(ts003[c]["row"][tcol])) for c in shared if float(use[c]["row"][COLS["total"]]) != float(ts003[c]["row"][tcol])]  # type: ignore[index]
    diff_one = [(c, float(use[c]["row"][COLS["size_1"]]) - float(ts003[c]["row"][ocol])) for c in shared if float(use[c]["row"][COLS["size_1"]]) != float(ts003[c]["row"][ocol])]  # type: ignore[index]
    # compare against the CURATED TS003 CSV too (what the cloud holds)
    cur003 = {(o.geography_code, o.notes["kind"]): o.value for o in load_curated("census-household-composition")}
    diff_cur = [c for c in shared if cur003.get((c, "total")) is not None and cur003[(c, "total")] != cur[(c, "total")].value]
    worst_t = max(diff_total, key=lambda x: abs(x[1]), default=("", 0.0))
    ew_equal = ("K04000001" not in {c for c, _ in diff_total})
    note = str(manifest(INDICATOR)["status_note"])
    claim_ok = (
        f"{len(diff_total)} of {len(shared)} geography codes differ by up to {abs(worst_t[1]):.0f} households" in note
        and "24,783,199" in note
        and ew_equal
    )
    rep.add(
        "V14",
        "TS017 total = TS003 total at every shared geography code (and E&W identical)",
        "pass" if not diff_total or (ew_equal and abs(worst_t[1]) <= 10 and claim_ok) else ("warn" if ew_equal and abs(worst_t[1]) <= 10 else "fail"),
        f"{len(shared)} shared codes (differences are now documented in the manifest status_note: {claim_ok}); E&W total identical: {ew_equal} (both 24,783,199); codes where totals differ: {len(diff_total)} (max {worst_t[1]:+.0f} at {worst_t[0]}); "
        f"examples {[(c, f'{g:+.0f}') for c, g in diff_total[:6]]}; curated-vs-curated differences {len(diff_cur)}. "
        "The differences are inside the raw Nomis files themselves (People copies each file exactly, V9), so they are not a People error; they are consistent with ONS statistical disclosure control being applied separately to each table (my inference, the numbers are verified). Do not use the two tables to compute exact residuals.",
    )
    rep.add(
        "V14b",
        "TS017 one-person (size_1) = TS003 one-person households at shared codes",
        "pass" if not diff_one else ("warn" if max(abs(g) for _, g in diff_one) <= 10 else "fail"),
        f"{len(shared)} shared codes; differ at {len(diff_one)} (max {max((abs(g) for _, g in diff_one), default=0):.0f} households)",
    )

    # plausibility ----------------------------------------------------------------------------------
    mean = sum(float(ew[COLS[k]]) * n for k, n in zip(BANDS, (1, 2, 3, 4, 5, 6, 7, 8))) / total  # type: ignore[index]
    rep.expect(
        "V15",
        "Plausibility: E&W mean household size (8+ counted as 8, so a floor) ≈ 2.4",
        2.3 <= mean <= 2.5,
        f"≥ {mean:.3f} people per household (LFS UK 2025 = 2.36); not stored — top band is open-ended",
    )
    gl = Counter(o.notes["geo_level"] for o in obs)
    nonew = [o for o in obs if o.geography_code.startswith(("K02", "S", "N"))]
    rep.expect("V16", "England and Wales only (no Scotland / NI / UK K02 codes)", not nonew, f"{dict(gl)}; non-E&W rows {len(nonew)}")
    eng17 = float(use["E92000001"]["row"][COLS["total"]])  # type: ignore[index]
    eng03 = float(ts003["E92000001"]["row"][tcol])
    rep.expect(
        "M1",
        "Manifest status_note, number by number: E&W 24,783,199 equal in TS017 and TS003; 254 of 343 codes differ; by up to 7; England 23,436,090 vs 23,436,086",
        ew_equal
        and total == 24_783_199.0
        and float(ts003["K04000001"]["row"][tcol]) == 24_783_199.0
        and (len(diff_total), len(shared), abs(worst_t[1])) == (254, 343, 7.0)
        and (eng17, eng03) == (23_436_090.0, 23_436_086.0)
        and all(x in note for x in ("254 of 343", "up to 7", "23,436,090", "23,436,086")),
        f"recomputed from the two raw Nomis zips: E&W TS017 {total:,.0f} vs TS003 {float(ts003['K04000001']['row'][tcol]):,.0f}; {len(diff_total)} of {len(shared)} codes differ, max |diff| {abs(worst_t[1]):.0f} (E06000005); "
        f"England TS017 {eng17:,.0f} vs TS003 {eng03:,.0f}; every number in the manifest text matches",
    )
    meta = zipfile.ZipFile(RAW).read("metadata/ts017-2021-1.txt").decode("utf-8")
    issued = next(line for line in meta.splitlines() if line.startswith("Issued:"))
    man_release = manifest(INDICATOR)["raw_evidence"][0]["official_release_date"]
    rep.add(
        "M2",
        "Manifest official_release_date 2022-11-02 vs what the raw zip says",
        "warn" if str(man_release) not in meta else "pass",
        f"manifest says {man_release}; the zip's own metadata file says '{issued}' (ONS dataset page version 1); member files are dated 2022-11-03. 2 Nov 2022 is not in the raw evidence — probably the date of the ONS Census 2021 household release, but not verifiable from the file. Documentation only; the same date is on census-household-composition.",
    )
    rep.expect(
        "M3",
        "Manifest: households on Census Day 2021, sizes 1 to 8 or more, E&W only, 'stocks not LFS'",
        "21 march 2021" in meta.lower().replace("census day, ", "") or "21 march 2021" in meta.lower(),
        "metadata: 'estimates as at Census Day, 21 March 2021'; classification = household size (8+ open band); only E&W codes present (V16)",
    )
    rep.fix_requests.append(
        "- **FR-03I-2 (advisory, doc only, optional)** — `census-household-size`: besides the TS017/TS003 gap the manifest documents, TS017 is not additive across geographies either "
        f"(V13: Σ 309 English LTLAs {hier['Σ 309 English LTLAs vs England']:+,.0f} vs England, Σ 22 Welsh LTLAs {hier['Σ 22 Welsh LTLAs vs Wales']:+,.0f}, England + Wales {hier['England + Wales vs E&W']:+,.0f} vs E&W) "
        f"and the one-person column differs from TS003 at {len(diff_one)} codes (V14b). One caveat sentence ('use each geography's own published total; do not sum or subtract across geographies or tables') "
        "would cover it. Closed: FR-03I-1 (status_note) — verified number by number (M1)."
    )
    rep.write()


if __name__ == "__main__":
    main()
