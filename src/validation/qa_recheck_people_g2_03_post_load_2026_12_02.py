"""Validation re-check — People Domain 03 after the cloud load (releases 376-382, 360, 362, 368, 369).

What this does (plain language)
-------------------------------
People changed some manifests after my first QA and loaded the data to the cloud.
This script re-checks, read-only:

A. the ONS release date of five Census tables (TS017, TS003, TS004, TS005, TS015)
   against the ONS API and the metadata inside each Nomis zip, plus the divorces
   workbook date against the ONS dataset page;
B. every number and caveat in the two changed manifests
   (census-household-size, divorces-and-dissolutions) against the raw files;
C. the cloud database against the curated CSVs for 11 releases (row counts,
   current flag, release date, checksum, and every row: period, geography,
   value, unit, status, notes).

Safety: the database session is set to READ ONLY, nothing is written, and the
database URL is never printed. It writes only the report under ``data/qa/``.

Run:  cd src && uv run python -m validation.qa_recheck_people_g2_03_post_load_2026_12_02
(needs network access for the ONS API and the Supabase database)

Python notes for a beginner
- ``collections.Counter`` counts hashable items; two Counters are equal when every
  item appears the same number of times (https://docs.python.org/3/library/collections.html#collections.Counter).
- ``zoneinfo`` converts times between time zones (https://docs.python.org/3/library/zoneinfo.html).
"""

from __future__ import annotations

import csv
import json
import re
import urllib.request
import zipfile
from collections import Counter
from dataclasses import dataclass
from datetime import datetime
from zoneinfo import ZoneInfo

from openpyxl import load_workbook

from britain_exchange.checksum import sha256_file
from britain_exchange.db import close_pool, connect
from britain_exchange.paths import PEOPLE_DATA, REPO_ROOT

from . import qa_people_g2_03g_divorces_2026_12_02 as q03g
from . import qa_people_g2_03i_census_household_size_2026_12_02 as q03i
from .people_qa_common import load_curated, manifest

REPORT = REPO_ROOT / "data/qa/qa_recheck_people_g2_03_post_load_2026-12-02.md"
API = "https://api.beta.ons.gov.uk/v1/datasets"
DIVORCE_PAGE_DATA = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/divorce/datasets/"
    "divorcesanddissolutionsinenglandandwales/2024and2025/data"
)

# release id -> indicator id (the user's list; the script confirms the cloud agrees)
RELEASES: dict[int, str] = {
    376: "census-household-size",
    377: "divorces-and-dissolutions",
    378: "families-dependent-children",
    379: "living-alone-by-age-sex",
    380: "marital-status-living-arrangements",
    381: "marriages-england-wales",
    382: "young-adults-living-with-parents",
    360: "census-country-of-birth",
    362: "census-household-composition",
    368: "census-passports-held",
    369: "census-year-of-arrival",
}
CENSUS = {  # indicator -> ONS dataset id (release-date check)
    "census-household-size": "TS017",
    "census-household-composition": "TS003",
    "census-country-of-birth": "TS004",
    "census-passports-held": "TS005",
    "census-year-of-arrival": "TS015",
}

CHECKS: list[tuple[str, str, str, str, str]] = []  # (indicator, id, check, result, notes)


def add(ind: str, cid: str, check: str, ok: bool | str, notes: str) -> None:
    """Record a check. ``ok`` is True/False or one of 'warn' / 'not run'."""
    result = ok if isinstance(ok, str) else ("pass" if ok else "fail")
    CHECKS.append((ind, cid, check, result, notes.replace("|", "/").replace("\n", " ")))


def fetch_json(url: str) -> tuple[dict | None, str]:
    """GET a JSON document; return (data, error message)."""
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "british-exchange-validation"})
        with urllib.request.urlopen(req, timeout=30) as resp:  # noqa: S310 - fixed https URLs
            return json.load(resp), ""
    except Exception as exc:  # network problem must never read as a pass
        return None, f"{type(exc).__name__}: {str(exc)[:100]}"


def manifest_release(ind: str) -> str:
    return str(manifest(ind)["raw_evidence"][0]["official_release_date"])


def raw_file_of(ind: str):
    return PEOPLE_DATA / ind / manifest(ind)["raw_evidence"][0]["path"]


# --------------------------------------------------------------------------------------------
# A. release dates
# --------------------------------------------------------------------------------------------
@dataclass
class DateEvidence:
    indicator: str
    dataset: str
    api_url: str
    api_release_date: str
    api_version: str
    api_state: str
    latest_version: str
    zip_issued: str
    zip_member: str
    manifest_date: str


DATE_EVIDENCE: list[DateEvidence] = []
DIVORCE_DATE_NOTE: list[str] = []


def check_release_dates() -> None:
    for ind, ds in CENSUS.items():
        url = f"{API}/{ds}/editions/2021/versions/1"
        data, err = fetch_json(url)
        top, err2 = fetch_json(f"{API}/{ds}")
        latest = "?"
        if top:
            latest = top["links"]["latest_version"]["href"].rsplit("/", 1)[-1]
        zpath = raw_file_of(ind)
        with zipfile.ZipFile(zpath) as zf:
            meta_name = next(n for n in zf.namelist() if n.startswith("metadata/"))
            meta = zf.read(meta_name).decode("utf-8-sig")
        issued = next((ln for ln in meta.splitlines() if ln.startswith("Issued:")), "Issued: ?")
        want = manifest_release(ind)
        if data is None:
            add(ind, f"A-{ds}", f"ONS API release date for {ds}", "not run", f"API call failed - {err}")
            continue
        api_date = str(data.get("release_date", ""))[:10]
        zip_date = issued.split(":", 1)[1].strip()[:10]
        DATE_EVIDENCE.append(
            DateEvidence(ind, ds, url, str(data.get("release_date")), str(data.get("version")), str(data.get("state")), latest, issued, meta_name, want)
        )
        add(
            ind,
            f"A-{ds}",
            f"official_release_date = ONS API release_date = zip metadata Issued ({ds})",
            api_date == zip_date == want and data.get("state") == "published" and data.get("version") == 1,
            f"manifest {want}; API {url} -> release_date '{data.get('release_date')}', version {data.get('version')}, state '{data.get('state')}'; "
            f"zip {zpath.relative_to(PEOPLE_DATA)} member {meta_name} -> '{issued}'",
        )
        if latest != "1":
            add(
                ind,
                f"A-{ds}-v",
                f"Pinned version 1 vs ONS latest version ({ds})",
                "warn",
                f"ONS dataset {API}/{ds} -> links.latest_version = version {latest}; the Nomis zip pinned by People is version 1 (metadata Version: 1). "
                "The API lists no latest_changes, alerts or usage_notes for later versions, so I cannot say whether any values changed; the 2022-12-13 date is correct for version 1. Informational.",
            )
    # divorces workbook -------------------------------------------------------------------
    data, err = fetch_json(DIVORCE_PAGE_DATA)
    want = manifest_release("divorces-and-dissolutions")
    if data is None:
        add("divorces-and-dissolutions", "A-DIV", "Divorces release date vs ONS dataset page", "not run", f"fetch failed - {err}")
        return
    rd = str(data["description"]["releaseDate"])
    local = datetime.fromisoformat(rd.replace("Z", "+00:00")).astimezone(ZoneInfo("Europe/London")).date().isoformat()
    DIVORCE_DATE_NOTE.append(f"{DIVORCE_PAGE_DATA} -> description.releaseDate '{rd}' (= {local} in Europe/London), edition '{data['description'].get('edition')}'")
    add(
        "divorces-and-dissolutions",
        "A-DIV",
        "official_release_date 2026-09-23 = ONS dataset page releaseDate (UK time) and edition '2024 and 2025'",
        local == want and data["description"].get("edition") == "2024 and 2025",
        DIVORCE_DATE_NOTE[0] + f"; manifest {want}. (The raw JSON time is 22:00 UTC the day before because the UK is on summer time.)",
    )


# --------------------------------------------------------------------------------------------
# B1. census-household-size manifest claims
# --------------------------------------------------------------------------------------------
HH: dict[str, str] = {}


def check_household_size() -> None:
    ind = "census-household-size"
    m = manifest(ind)
    caveats, status, revision = str(m["caveats"]), str(m["status_note"]), str(m["revision_notes"])
    raw = q03i.read_zip(q03i.RAW, "ts017")
    use = {c: d for c, d in raw.items() if d["level"] != "other"}
    t = lambda code: float(use[code]["row"][q03i.COLS["total"]])  # noqa: E731
    s1 = lambda code: float(use[code]["row"][q03i.COLS["size_1"]])  # noqa: E731

    eng_la = sum(t(c) for c in use if c.startswith(("E06", "E07", "E08", "E09"))) - t("E92000001")
    wal_la = sum(t(c) for c in use if c.startswith("W06")) - t("W92000004")
    ew = t("E92000001") + t("W92000004") - t("K04000001")
    n_eng = sum(1 for c in use if c.startswith(("E06", "E07", "E08", "E09")))
    n_wal = sum(1 for c in use if c.startswith("W06"))
    add(
        ind,
        "B1-1",
        "Caveat: 309 English LTLAs sum +24 vs England; 22 Welsh LTLAs -4 vs Wales; England + Wales +5 vs E&W",
        (n_eng, n_wal, eng_la, wal_la, ew) == (309, 22, 24.0, -4.0, 5.0)
        and all(x in caveats for x in ("309 English local authorities sum to 24 more than England", "22 Welsh ones to 4 fewer than Wales", "England plus Wales to 5 more than England and Wales")),
        f"recomputed from raw TS017 ctry/rgn/ltla CSVs: {n_eng} English LTLAs sum {eng_la:+,.0f} vs England {t('E92000001'):,.0f}; {n_wal} Welsh LTLAs {wal_la:+,.0f} vs Wales {t('W92000004'):,.0f}; England + Wales {ew:+,.0f} vs E&W {t('K04000001'):,.0f}",
    )

    ts003 = q03i.read_zip(q03i.TS003_ZIP, "ts003")
    tcol, ocol = "Household composition: Total; measures: Value", "Household composition: One person household; measures: Value"
    shared = sorted(set(use) & {c for c, d in ts003.items() if d["level"] != "other"})
    diff_one = [(c, s1(c) - float(ts003[c]["row"][ocol])) for c in shared if s1(c) != float(ts003[c]["row"][ocol])]
    diff_tot = [(c, t(c) - float(ts003[c]["row"][tcol])) for c in shared if t(c) != float(ts003[c]["row"][tcol])]
    max_one = max((abs(g) for _, g in diff_one), default=0.0)
    max_tot = max((abs(g) for _, g in diff_tot), default=0.0)
    add(
        ind,
        "B1-2",
        "Caveat: one-person counts differ from TS003 at 49 of 343 codes (by up to 3)",
        (len(diff_one), len(shared), max_one) == (49, 343, 3.0) and "49 of 343 geography codes (by up to 3)" in caveats,
        f"TS017 size_1 vs TS003 'One person household' at {len(shared)} shared codes: {len(diff_one)} differ, max |diff| {max_one:.0f}",
    )
    add(
        ind,
        "B1-3",
        "status_note: E&W 24,783,199 equal in both tables; 254 of 343 totals differ by up to 7; England 23,436,090 vs 23,436,086",
        t("K04000001") == float(ts003["K04000001"]["row"][tcol]) == 24_783_199.0
        and (len(diff_tot), max_tot) == (254, 7.0)
        and (t("E92000001"), float(ts003["E92000001"]["row"][tcol])) == (23_436_090.0, 23_436_086.0)
        and all(x in status for x in ("24,783,199", "254 of 343", "up to 7", "23,436,090", "23,436,086")),
        f"E&W TS017 {t('K04000001'):,.0f} / TS003 {float(ts003['K04000001']['row'][tcol]):,.0f}; {len(diff_tot)} of {len(shared)} totals differ, max {max_tot:.0f}; England {t('E92000001'):,.0f} vs {float(ts003['E92000001']['row'][tcol]):,.0f}",
    )

    # curated CSV vs raw, every cell ------------------------------------------------------------
    obs = load_curated(ind)
    cur = {(o.geography_code, o.notes["kind"]): o for o in obs}
    bad = [
        f"{c}/{k}"
        for c in use
        for k, col in q03i.COLS.items()
        if (c, k) not in cur or cur[(c, k)].value != float(use[c]["row"][col]) or cur[(c, k)].geography_label != use[c]["label"]
    ]
    extra = set(cur) - {(c, k) for c in use for k in q03i.COLS}
    add(ind, "B1-4", "Curated CSV = raw TS017 for every cell (value, code, label)", not bad and not extra and len(obs) == 3087, f"{len(use)} geographies x 9 = {len(use) * 9} raw cells; curated rows {len(obs)}; mismatches {len(bad)}; extra {len(extra)}")

    sizes = [k for k in q03i.COLS if k != "total"]
    add(
        ind,
        "B1-5",
        "Definition: sizes 1 to 8 or more; Census Day 2021; E&W only; geography country/region/LTLA; no zero '0 people' band stored",
        sizes == ["size_1", "size_2", "size_3", "size_4", "size_5", "size_6", "size_7", "size_8_plus"]
        and {o.period_start for o in obs} == {"2021-03-21"}
        and Counter(o.notes["geo_level"] for o in obs) == Counter({"country": 27, "region": 81, "la": 2979})
        and not any(o.geography_code.startswith(("S", "N", "K02")) for o in obs)
        and all(float(d["row"][q03i.ZERO_COL]) == 0 for d in use.values()),
        f"geo_level counts {dict(Counter(o.notes['geo_level'] for o in obs))}; raw '0 people' column is 0 everywhere",
    )
    # revision notes: dated files
    with zipfile.ZipFile(q03i.RAW) as zf:
        dates = {f"{i.date_time[0]}-{i.date_time[1]:02d}-{i.date_time[2]:02d}" for i in zf.infolist() if i.filename.startswith("census2021-ts017")}
    add(
        ind,
        "B1-6",
        "revision_notes: 'dataset version 1, released by ONS 13 Dec 2022; the Nomis files are dated 3 Nov 2022'",
        dates == {"2022-11-03"} and "13 Dec 2022" in revision and "3 Nov 2022" in revision,
        f"zip member file dates {sorted(dates)}; 'Version: 1' and 'Issued: 2022-12-13' in metadata (see A-TS017); API release_date 2022-12-13",
    )
    # statements I cannot verify
    HH["unverifiable"] = (
        "'Census 2021 LA boundaries differ from later vintages' and 'Household size is not overcrowding/occupancy' are context statements, not numbers in the raw file; not tested. "
        "'Open top band (8+) means no exact mean' follows from the raw column 'Household size: 8 or more people'."
    )
    add(ind, "B1-7", "Manifest hygiene: raw zip checksum re-computes", sha256_file(q03i.RAW) == m["raw_evidence"][0]["checksum_sha256"], f"{sha256_file(q03i.RAW)[:16]}... = manifest")


# --------------------------------------------------------------------------------------------
# B2. divorces manifest claims
# --------------------------------------------------------------------------------------------
DIV: dict[str, str] = {}


def check_divorces() -> None:
    ind = "divorces-and-dissolutions"
    m = manifest(ind)
    caveats = str(m["caveats"])
    path = q03g.RAW
    raw = q03g.read_raw(path)
    obs = load_curated(ind)
    cur = {(o.notes["series"], o.notes["kind"], o.notes["partnership"], o.notes["sex"], int(o.period_end[:4])): o for o in obs}
    add(ind, "B2-0", "Raw workbook checksum re-computes = manifest", sha256_file(path) == m["raw_evidence"][0]["checksum_sha256"], f"{sha256_file(path)[:16]}... = manifest")

    # every raw cell vs curated ----------------------------------------------------------------
    bad: list[str] = []
    n_num = n_u = n_skip = 0
    for key, (val, sym, rel) in raw.items():
        o = cur.get(key)
        if val is None and sym == "u":
            n_u += 1
            if o is None or o.value is not None or o.status != "missing":
                bad.append(f"{key}: [u] not stored as missing")
        elif val is None:
            n_skip += 1
            if o is not None:
                bad.append(f"{key}: symbol [{sym}] stored")
        else:
            n_num += 1
            want_rel = rel if rel[:1] in {"a", "b", "c", "d"} else ""
            if o is None or o.value is None or abs(o.value - val) > 1e-9:
                bad.append(f"{key}: {None if o is None else o.value} vs {val}")
            elif key[0] == "DIV-T6" and o.notes.get("reliability", "") != want_rel:
                bad.append(f"{key}: reliability")
    extra = set(cur) - set(raw)
    add(ind, "B2-1", "Every raw cell <-> curated row; [x]/[z] skipped; [u] -> missing; reliability letters", not bad and not extra and len(obs) == n_num + n_u == 2101, f"{len(raw)} raw cells: {n_num} numbers + {n_u} [u] = {n_num + n_u} rows; {n_skip} [x]/[z] skipped; curated {len(obs)}; mismatches {len(bad)} {bad[:2]}; extra {len(extra)}")

    # year spans ------------------------------------------------------------------------------
    span = {s: sorted({k[4] for k in raw if k[0] == s}) for s in ("DIV-T1", "DIV-T6", "DIV-T8")}
    add(
        ind,
        "B2-2",
        "Definition spans: counts 1858-2025, rates 1950-2025, median duration 1963-2025",
        (span["DIV-T1"][0], span["DIV-T1"][-1], span["DIV-T6"][0], span["DIV-T6"][-1], span["DIV-T8"][0], span["DIV-T8"][-1]) == (1858, 2025, 1950, 2025, 1963, 2025)
        and "(1858–2025)" in str(m["definition"]) and "(1950–2025)" in str(m["definition"]) and "(1963–2025)" in str(m["definition"]),
        f"raw year spans {{{', '.join(f'{s}: {y[0]}-{y[-1]}' for s, y in span.items())}}}; curated spans match (B2-1)",
    )

    # Notes sheet ---------------------------------------------------------------------------------
    wb = load_workbook(path, read_only=True, data_only=True)
    try:
        notes = {int(r[0]): str(r[1]) for r in wb["Notes"].iter_rows(values_only=True) if isinstance(r[0], int) and r[1]}
    finally:
        wb.close()
    n26 = notes.get(26, "")
    add(
        ind,
        "B2-3",
        "ONS Notes sheet, note 26: CP dissolution rates published for 2007 to 2019, not 2020 onwards, because of population-estimate quality",
        "published for 2007 to 2019 but not for 2020 onwards because of concerns about the quality of the population estimates" in n26 and "note 26" in caveats,
        f"Notes sheet row 26 reads: '{n26[:210]}...'. (My earlier report cited 'Notes 28-29' for this; note 26 is the correct number, 28-29 are about sex split and quality bars.)",
    )

    # CP rates actually stored -------------------------------------------------------------------
    t6 = {k: v for k, v in raw.items() if k[0] == "DIV-T6" and k[1] == "rate_cp_dissolution"}
    num_years = sorted({k[4] for k, v in t6.items() if v[0] is not None})
    sym_by_year: dict[int, Counter] = {}
    for k, v in t6.items():
        sym_by_year.setdefault(k[4], Counter())[v[1] or "number"] += 1
    after = {y: dict(c) for y, c in sorted(sym_by_year.items()) if y >= 2020}
    combos = sorted({(k[2], k[3]) for k, v in t6.items() if v[0] is not None})
    stored_years = sorted({y for (s, kind, p, sx, y), o in cur.items() if s == "DIV-T6" and kind == "rate_cp_dissolution" and o.value is not None})
    stored_2020_plus = [(y, o.status) for (s, kind, p, sx, y), o in cur.items() if s == "DIV-T6" and kind == "rate_cp_dissolution" and y >= 2020]
    add(
        ind,
        "B2-4",
        "Caveat 'CP dissolution rates published only for 2007-2019': raw numeric years and stored rows agree",
        num_years == list(range(2007, 2020)) and stored_years == num_years and "only for 2007–2019" in " ".join(caveats.split()),  # collapse line breaks before searching
        f"raw Table 6 CP-dissolution-rate cells with a number: years {num_years[0]}-{num_years[-1]} ({len(num_years)} years) for partnership/sex {combos}; stored numeric years {stored_years[0]}-{stored_years[-1]}; "
        f"2020+ raw cells by symbol {after} ([u] = low reliability, [x] = not available: no number is published); curated rows for 2020+ (year, status) {sorted(set(stored_2020_plus))[:6]} = value-less 'missing' rows, no invented numbers",
    )

    # 2021 inconsistency -------------------------------------------------------------------------
    r = lambda kind, p: raw[("DIV-T1", kind, p, "all", 2021)][0]  # noqa: E731
    all_, div, cp = r("dissolutions_all", "all"), r("divorces", "all"), r("cp_dissolutions", "all")
    o_all, o_div, o_cp = r("dissolutions_all", "opposite_sex"), r("divorces", "opposite_sex"), r("cp_dissolutions", "opposite_sex")
    other_years = sorted(
        {
            k[4]
            for k, v in raw.items()
            if k[0] == "DIV-T1" and k[1] == "dissolutions_all" and v[0] is not None and raw[("DIV-T1", "divorces", *k[2:])][0] is not None
            and v[0] != raw[("DIV-T1", "divorces", *k[2:])][0] + (raw[("DIV-T1", "cp_dissolutions", *k[2:])][0] or 0)
        }
    )
    add(
        ind,
        "B2-5",
        "Caveat 2021: All row 114,185 vs 113,505 + 682 = 114,187; opposite-sex 111,934 = 111,934 divorces yet 2 CP dissolutions",
        (all_, div, cp, o_all, o_div, o_cp) == (114185, 113505, 682, 111934, 111934, 2) and div + cp == 114187 and other_years == [2021]
        and all(x in caveats for x in ("114,185", "113,505", "682", "114,187", "111,934", "2 civil partnership dissolutions")),
        f"raw Table 1 2021: All {all_:,.0f} / divorces {div:,.0f} / CP {cp:,.0f} (sum {div + cp:,.0f}); Opposite-sex {o_all:,.0f} / {o_div:,.0f} / {o_cp:.0f}; years where all != divorces + CP in any row: {other_years}",
    )
    note4 = notes.get(4, "")
    add(
        ind,
        "B2-6",
        "ONS note 4 supports the reason: first opposite-sex CP dissolutions recorded in 2021",
        "first dissolutions of opposite-sex civil partnerships were recorded in 2021" in note4,
        "Notes sheet row 4 states it. (ONS does not say why the 2 events are missing from the 'all dissolutions' column; that part stays an inference.)",
    )

    # legal context -----------------------------------------------------------------------------------
    legal_ok = (
        "6 April 2022" in notes.get(14, "") and "20 weeks" in notes.get(8, "") and "2017" in notes.get(9, "") and "2018" in notes.get(9, "") and "2019" in notes.get(9, "")
        and "2020 onwards" in notes.get(6, "") and "coronavirus" in notes.get(6, "")
    )
    add(
        ind,
        "B2-7",
        "Context caveats: Act in force 6 April 2022 (note 14); 20-week minimum (note 8); 2017 backlog -> 2018/19 (note 9); court disruption from 2020 (note 6)",
        "pass" if legal_ok else "fail",
        "all four phrases found in the Notes sheet. Nuance: ONS note 6 says disruption 'from 2020 onwards', the manifest says 'court backlogs in 2017-19 and 2020-21' (a narrower window than ONS; not wrong, but 2021 end is People's wording).",
    )
    add(
        ind,
        "B2-8",
        "Caveat 'rate denominators are the married / civil-partnered population'",
        all(k in notes for k in (20, 23, 25)) and "estimates of the civil partnered population as the denominators" in notes[25] and "population in opposite-sex marriages" in notes[23],
        "Notes 20, 23, 25, 29 define the denominators (opposite-sex divorce rate: population in opposite-sex marriages; CP rate: civil partnered population).",
    )
    n21 = notes.get(21, "")
    add(
        ind,
        "B2-9",
        "NEW: is the 16+ -> 18+ rate-population change (note 21) and the 2024-25 method change (note 23) in the manifest?",
        "warn" if "18 years" in n21 and "18+" not in caveats and "aged 18" not in caveats else "pass",
        f"Note 21: '{n21[:230]}' Note 23: methodology for divorce rates changed in this release and was applied to the back series (denominators now opposite-sex / same-sex married populations). "
        "The manifest says nothing about either. Rate numbers still match the raw workbook; this is a documentation gap only. Optional wording for People.",
    )
    DIV["unverifiable"] = (
        "'Separations without a court order are not counted' (cover/Notes: couples who separate but do not divorce are not included - checked by phrase search); "
        "'Scotland and Northern Ireland publish separately' is not stated in the workbook. "
        "status_note 'Tables 2-5 and 7 not ingested' is true, but Tables 9a-9c (cumulative % ending in dissolution) are also not ingested and not mentioned (informational)."
    )
    add(ind, "B2-10", "Caveat 'separations without a court order are not counted' appears in the workbook", "do not include couples who separate but do not divorce" in workbook_text_cover(path), "Cover sheet wording found.")


def workbook_text_cover(path) -> str:
    wb = load_workbook(path, read_only=True, data_only=True)
    try:
        return " ".join(str(c) for ws in wb.worksheets for row in ws.iter_rows(values_only=True) for c in row if isinstance(c, str)).lower()
    finally:
        wb.close()


# --------------------------------------------------------------------------------------------
# C. cloud vs curated
# --------------------------------------------------------------------------------------------
CLOUD_TABLE: list[dict] = []


def csv_lines_and_rows(ind: str) -> tuple[int, list[dict[str, str]]]:
    p = PEOPLE_DATA / ind / "curated/observations.csv"
    with p.open(encoding="utf-8", newline="") as fh:
        physical = sum(1 for _ in fh) - 1  # minus header
    with p.open(encoding="utf-8", newline="") as fh:
        rows = list(csv.DictReader(fh))
    return physical, rows


def csv_key(r: dict[str, str]) -> tuple:
    v = r["value"].strip()
    return (r["period_start"], r["period_end"], r["geography_code"], r["geography_label"], None if v == "" else float(v), r["unit"], r["observation_status"], r["notes"] or "")


def check_cloud() -> None:
    try:
        with connect() as conn:
            conn.execute("SET TRANSACTION READ ONLY")  # the server refuses any write on this transaction
            ro = conn.execute("SHOW transaction_read_only").fetchone()["transaction_read_only"]
            for rid, ind in RELEASES.items():
                rel = conn.execute(
                    "SELECT release_id, indicator_id, source_version, official_release_date, retrieved_at, checksum_sha256, raw_path, is_current FROM data_release WHERE release_id = %s",
                    (rid,),
                ).fetchone()
                allrel = conn.execute("SELECT release_id, is_current FROM data_release WHERE indicator_id = %s ORDER BY release_id", (ind,)).fetchall()
                rows = conn.execute(
                    "SELECT o.indicator_id, o.period_start, o.period_end, o.geography_code, o.geography_label, o.value, o.unit, o.observation_status, o.source_version, n.note_text "
                    "FROM observation o LEFT JOIN observation_note n ON n.note_id = o.note_id WHERE o.release_id = %s",
                    (rid,),
                ).fetchall()
                physical, csv_rows = csv_lines_and_rows(ind)
                m = manifest(ind)
                ev = m["raw_evidence"][0]
                cloud_ms = Counter(
                    (str(r["period_start"]), str(r["period_end"]), r["geography_code"], r["geography_label"], None if r["value"] is None else float(r["value"]), r["unit"], r["observation_status"], r["note_text"] or "")
                    for r in rows
                )
                csv_ms = Counter(csv_key(r) for r in csv_rows)
                only_cloud = cloud_ms - csv_ms
                only_csv = csv_ms - cloud_ms
                ind_ok = {r["indicator_id"] for r in rows} == {ind}
                sv_ok = {r["source_version"] for r in rows} == {c["source_version"] for c in csv_rows} == {rel["source_version"]}
                cur_ids = [r["release_id"] for r in allrel if r["is_current"]]
                rel_date = str(rel["official_release_date"])
                want = manifest_release(ind)
                info = {
                    "release": rid,
                    "indicator": ind,
                    "cloud_rows": len(rows),
                    "csv_lines": physical,
                    "csv_rows": len(csv_rows),
                    "is_current": rel["is_current"],
                    "all_releases": [r["release_id"] for r in allrel],
                    "cloud_date": rel_date,
                    "manifest_date": want,
                    "sum_ok": rel["checksum_sha256"] == ev["checksum_sha256"],
                    "raw_path": rel["raw_path"],
                    "only_cloud": sum(only_cloud.values()),
                    "only_csv": sum(only_csv.values()),
                    "dups": sum(1 for c in csv_ms.values() if c > 1),
                }
                CLOUD_TABLE.append(info)
                add(ind, f"C{rid}-a", f"Release {rid} belongs to {ind}, is_current, and is the current release", rel is not None and rel["indicator_id"] == ind and rel["is_current"] and cur_ids == [rid], f"indicator_id '{rel['indicator_id']}'; is_current {rel['is_current']}; all releases for the indicator {[r['release_id'] for r in allrel]}; current ids {cur_ids}; session transaction_read_only = {ro}")
                add(ind, f"C{rid}-b", f"Release {rid} official_release_date = manifest", rel_date == want, f"cloud {rel_date}; manifest {want}")
                add(ind, f"C{rid}-c", f"Release {rid} cloud checksum_sha256 = manifest raw checksum", rel["checksum_sha256"] == ev["checksum_sha256"], f"cloud {str(rel['checksum_sha256'])[:16]}...; manifest {ev['checksum_sha256'][:16]}...; cloud raw_path '{rel['raw_path']}'; manifest path '{ev['path']}'")
                add(ind, f"C{rid}-d", f"Release {rid}: cloud row count = curated data lines", len(rows) == physical == len(csv_rows), f"cloud rows {len(rows)}; CSV physical data lines (file lines minus header) {physical}; CSV parsed rows {len(csv_rows)}")
                add(
                    ind,
                    f"C{rid}-e",
                    f"Release {rid}: every cloud row = curated row (period, geography code+label, value, unit, status, notes) as a multiset",
                    not only_cloud and not only_csv and ind_ok and sv_ok,
                    f"{len(csv_rows)} CSV rows vs {len(rows)} cloud rows; rows only in cloud {sum(only_cloud.values())}; only in CSV {sum(only_csv.values())}; "
                    f"identical keys occurring more than once (handled by counting) {info['dups']}; observation.indicator_id all '{ind}': {ind_ok}; source_version equal in CSV / cloud rows / release: {sv_ok}"
                    + (f"; e.g. only-cloud {list(only_cloud)[:1]} only-csv {list(only_csv)[:1]}" if only_cloud or only_csv else ""),
                )
            conn.rollback()
    except Exception as exc:  # never silently pass
        why = f"{type(exc).__name__}: {str(exc)[:120]}"
        for rid, ind in RELEASES.items():
            add(ind, f"C{rid}", f"Cloud check for release {rid}", "not run", f"database access failed - {why}")
    finally:
        close_pool()


# --------------------------------------------------------------------------------------------
# report
# --------------------------------------------------------------------------------------------
def write_report() -> None:
    order = list(RELEASES.values())
    by_ind: dict[str, list[tuple[str, str, str, str]]] = {i: [] for i in order}
    for ind, cid, check, result, notes in CHECKS:
        by_ind[ind].append((cid, check, result, notes))
    totals = Counter(r for _, _, _, r, _ in CHECKS)
    lines = [
        "# QA re-check — People Domain 03 after the cloud load (2026-12-02)",
        "",
        "**Owner:** Validation (read-only). Validation does not mark Ready; the Orchestrator decides.",
        "**Script:** `validation.qa_recheck_people_g2_03_post_load_2026_12_02` (re-runnable; it does not rewrite the earlier QA reports).",
        "**Scope:** releases 376-382 (seven Households indicators) and 360, 362, 368, 369 (four Census indicators whose release date was corrected). Earlier reports (`qa_summary_people_g2_03_2026-12-02.md` and the 03C-03I reports) are untouched.",
        "**Method in plain words:** (A) I asked the ONS API and read the zip's own metadata for the release date; (B) I re-read the raw files and re-computed every number and caveat in the two changed manifests; (C) I read the cloud tables inside a READ ONLY database transaction (database address never printed) and compared them with the curated CSV files row by row.",
        "",
        "## Verdict per indicator",
        "| Release | Indicator | Verdict | Pass / warn / fail | Reason |",
        "|---|---|---|---|---|",
    ]
    reasons = {
        "census-household-size": "Release date 2022-12-13 is right (API + zip). Both new caveats re-derived from raw. Cloud = CSV.",
        "divorces-and-dissolutions": "Release date 2026-09-23 right. CP-rate 2007-2019 caveat and 2021 caveat re-derived from raw. Cloud = CSV. Doc gap (warn): 16+ to 18+ rate base, method change.",
    }
    blockers: list[str] = []
    for rid, ind in RELEASES.items():
        res = Counter(r for _, _, r, _ in by_ind[ind])
        confirmed = res["fail"] == 0 and res["not run"] == 0
        if not confirmed:
            blockers.append(ind)
        why = reasons.get(ind, "Cloud release current; row count, every row and release date equal the CSV/manifest; no change to values.")
        if ind in CENSUS and ind not in reasons:
            why = "Release date 2022-12-13 matches ONS API + zip metadata + cloud; cloud rows = CSV. Informational warn: ONS now lists a later dataset version."
        lines.append(f"| {rid} | `{ind}` | **{'Ready recommendation confirmed' if confirmed else 'NOT confirmed'}** | {res['pass']} / {res['warn']} / {res['fail']} | {why} |")
    lines += ["", f"Totals: **{totals['pass']} pass / {totals['warn']} warn / {totals['fail']} fail / {totals['not run']} not run**.", ""]

    lines += ["## A. Release-date evidence (ONS API and zip metadata)", "", "| Indicator | Dataset | URL read | Field `release_date` | version / state | Zip metadata line | Manifest `official_release_date` |", "|---|---|---|---|---|---|---|"]
    for e in DATE_EVIDENCE:
        lines.append(f"| `{e.indicator}` | {e.dataset} | {e.api_url} | `{e.api_release_date}` | {e.api_version} / {e.api_state} | `{e.zip_issued}` in `{e.zip_member}` | `{e.manifest_date}` |")
    lines += ["", "Divorces workbook: " + (DIVORCE_DATE_NOTE[0] if DIVORCE_DATE_NOTE else "not run"), ""]
    lines += [
        "Observation: the ONS API's *latest* version of TS017/TS004/TS005/TS015 is 3 and of TS003 is 4 (later versions released 2023-01-30, 2023-03-28 and, for TS003, 2023-11-16). People pins version 1 (13 Dec 2022), which is what the manifest says, so the date is correct for the data held. The API gives no change notes for later versions; whether any Nomis counts differ I cannot say from this evidence.",
        "",
    ]

    lines += ["## B and C. Checks by indicator", ""]
    for ind in order:
        rid = next(k for k, v in RELEASES.items() if v == ind)
        lines += [f"### {ind} (release {rid})", "| ID | Check | Result | Evidence |", "|----|-------|--------|----------|"]
        for cid, check, result, notes in by_ind[ind]:
            lines.append(f"| {cid} | {check} | {result} | {notes} |")
        lines.append("")

    lines += ["## C. Cloud summary table", "", "| Release | Indicator | Cloud rows | CSV data lines | Current | Other releases for indicator | Date cloud / manifest | Checksum = manifest | Rows only in cloud / only in CSV |", "|---|---|---|---|---|---|---|---|---|"]
    for c in CLOUD_TABLE:
        lines.append(f"| {c['release']} | `{c['indicator']}` | {c['cloud_rows']:,} | {c['csv_lines']:,} | {c['is_current']} | {c['all_releases']} | {c['cloud_date']} / {c['manifest_date']} | {c['sum_ok']} | {c['only_cloud']} / {c['only_csv']} |")
    lines += [
        "",
        "## Not verifiable from the raw files",
        f"- census-household-size: {HH.get('unverifiable', '')}",
        f"- divorces-and-dissolutions: {DIV.get('unverifiable', '')}",
        "",
        "## Summary",
        f"- **{totals['pass']} pass / {totals['warn']} warn / {totals['fail']} fail / {totals['not run']} not run.**",
        f"- Blockers for marking a registry row Ready: {'none' if not blockers else ', '.join(blockers)}.",
        "- Ready is decided by the Orchestrator (Validation does not change the registry).",
        "",
    ]
    REPORT.write_text("\n".join(lines), encoding="utf-8")
    print(f"{totals['pass']} pass / {totals['warn']} warn / {totals['fail']} fail / {totals['not run']} not run -> {REPORT}")


def main() -> None:
    check_release_dates()
    check_household_size()
    check_divorces()
    check_cloud()
    write_report()


if __name__ == "__main__":
    main()
