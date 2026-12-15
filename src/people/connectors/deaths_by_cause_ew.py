"""ONS mortality by underlying cause (ICD-10), England and Wales, via Nomis ``NM_161_1``.

PE-G2-04 Wave B, indicator ``deaths-by-cause-ew``.

Plain-language approach:
1. Nomis (the ONS labour-market and census website) serves ONS mortality
   statistics as one dataset, ``NM_161_1``. We ask its API for one CSV per
   registration year, 2013 to 2025 (13 small files). Each file is pinned with a
   SHA-256, exactly like the Wave A workbooks.
2. Each CSV holds, for one year: 5 Nomis geographies x 94 causes x 3 sexes x
   2 measures (deaths, age-standardised mortality rate), all ages.
3. Every published number becomes one observation, exactly as Nomis shows it.
   Nothing is calculated here: no age standardisation, no totals.

Choices worth knowing (also in the manifest):
- REGISTRATIONS, not occurrences: a death is counted in the calendar year it
  was registered. Never join this to an occurrence series.
- Which causes: all causes, the 20 ICD-10 chapters that carry deaths (XIX and
  XXI are never an underlying cause), and the 71 groups of the ONS "leading
  causes of death (revised 2016)" list that Nomis publishes (``LC01`` to
  ``LC47``, with lettered sub-groups). The 3- and 4-character ICD-10 codes and
  the ICD-10 blocks (about 10,000 codes) are NOT ingested.
- Geographies kept: Nomis "Total mortality" (every death registered in England
  and Wales, including non-residents) is stored as K04000001, the same code and
  meaning as ``deaths-registered-ew``. Nomis also publishes an "England and
  Wales" row that is residents only (it equals England + Wales). It is read and
  checked but NOT stored: it would reuse code K04000001 for a different
  population, and storing it would invite adding England and Wales together.
  "Resident outside England and Wales" (J99000001) is read and checked only.
- ASMR (age-standardised mortality rate) is published by Nomis for England and
  for Wales only, not for "Total mortality". It is labelled ESP2013 (checked
  against the ONS Series DR workbook in ``check_against_series_dr``).
- ``LC41`` is "Suicide and injury/poisoning of undetermined intent", ICD-10
  X60-X84 and Y10-Y34, all ages. It is NOT the ONS National Statistics suicide
  definition (which adds Y87.0 and Y87.2 and age limits) and NM_161_1 does not
  publish that definition. No method-of-death rows (X60-X84 single codes) are
  read. A rate for fewer than 20 deaths is suppressed for this cause.
- ``LC47`` COVID-19 is ICD-10 U07.1, U07.2, U10.9, U12.9 as Nomis publishes it. ONS
  Series DR Table_4 omits U12.9, so LC47 can differ from Series DR on that code.
- Cause 98 (under 28 days) has a Nomis MEASURE=2 value that is the neonatal mortality
  rate per 1,000 live births, not an ESP2013 rate. It is published but excluded on
  purpose so two units never share one label.
"""

from __future__ import annotations

import csv
import io
import re
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Sequence
from urllib.parse import quote

from openpyxl import load_workbook

from britain_exchange.checksum import sha256_file
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._health_common import LOG_NAME, HealthPinConnector, _read_log
from ._pinned import Pin, notes_line

INDICATOR_ID = "deaths-by-cause-ew"
NOTION_REGISTRY_URL = "https://app.notion.com/p/42a65471768581919276fcc81725524d"
DATASET = "NM_161_1"
DATASET_PAGE = "https://www.nomisweb.co.uk/datasets/mortality"
NOMIS_API = f"https://www.nomisweb.co.uk/api/v01/dataset/{DATASET}.data.csv"
ONS_LEADING_CAUSES_URL = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/deaths/"
    "methodologies/userguidetomortalitystatistics/leadingcausesofdeathinenglandandwalesrevised2016"
)
ONS_LEADING_CAUSES_RAW = "raw/2026-12-02/ons_leading_causes_revised2016.html"
YEARS = tuple(range(2013, 2026))
SOURCE_VERSION = "ONS mortality statistics via Nomis NM_161_1 (retrieved 2026-12-02; 2013-2025)"

# Nomis internal geography ids -> (stored code, label, geo_level, role)
GEO_TOTAL, GEO_ENGLAND, GEO_WALES, GEO_EW_RESIDENTS, GEO_NON_RESIDENT = (
    2092957715, 2092957699, 2092957700, 2092957703, 2092957716,
)
EW_CODE = "K04000001"
EW_LABEL = "England and Wales (includes non-residents)"
STORED_GEOGRAPHY = {
    GEO_TOTAL: (EW_CODE, EW_LABEL, "Total mortality"),
    GEO_ENGLAND: ("E92000001", "England", "England"),
    GEO_WALES: ("W92000004", "Wales", "Wales"),
}
# Only England and Wales have an ASMR on Nomis; "Total mortality" does not.
ASMR_GEOGRAPHIES = frozenset({GEO_ENGLAND, GEO_WALES})

# Nomis cause ids. 0 = all causes; 98 = deaths under 28 days (no cause given);
# 99 = all causes aged 28 days and over. 1-18, 20, 22 = ICD-10 chapters.
CAUSE_ALL, CAUSE_NEONATAL, CAUSE_28D_PLUS = 0, 98, 99
CHAPTER_IDS = tuple(range(1, 19)) + (20, 22)
LC_IDS = (
    [999100] + list(range(999101, 999107))  # LC01 accidents + a-f
    + [999200] + list(range(999201, 999219))  # LC02 cancer + a-r
    + list(range(999301, 999346))  # LC03-LC47
)
CAUSE_IDS = [CAUSE_ALL, CAUSE_NEONATAL, CAUSE_28D_PLUS, *CHAPTER_IDS, *LC_IDS]
GEOGRAPHY_IDS = [GEO_TOTAL, GEO_ENGLAND, GEO_WALES, GEO_EW_RESIDENTS, GEO_NON_RESIDENT]
SELECT = (
    "date_name,geography,geography_name,geography_code,cause_of_death,cause_of_death_name,"
    "gender,gender_name,measure,measure_name,obs_value,obs_status,obs_status_name,"
    "obs_conf,obs_conf_name"
)

MEASURE_DEATHS, MEASURE_ASMR = "1", "2"
UNIT_COUNT = "deaths (registered)"
UNIT_ASMR = "per 100,000 population (ESP2013 age-standardised)"
SEX = {"0": "all", "1": "male", "2": "female"}
SUPPRESS_RATE_UNDER = {"LC41": 20}  # ONS rule: no rate for fewer than 20 deaths (suicide)
UNRELIABLE_UNDER = 20  # ONS [u] convention (see deaths-registered-ew)


# Settled choices live in DECISIONS (Manifest.decisions). OPEN_QUESTIONS holds notes that
# are still open or observational only.
OPEN_QUESTIONS = [
    "Nomis LC03 and LC38 labels differ slightly from the ONS list ('diseases' vs "
    "'infections'; 'intestinal' vs 'interstitial pulmonary diseases'). Stored titles are "
    "Nomis's as published; the ICD-10 range comes from the ONS list by matching code.",
]

DECISIONS = [
    "2026-12-02 (orchestrator): Depth — only all causes, chapters and the Nomis "
    "'Leading Causes' list are stored, all ages. ICD-10 blocks, 3/4-character codes "
    "(about 10,000) and age bands are out of scope for this wave; revisit in a later wave "
    "if the Deaths tab needs them (a follow-up query is small for counts but needs a size "
    "decision).",
    "2026-12-02 (orchestrator): Suicide — the ONS National Statistics definition "
    "(X60-X84, Y87.0 age 10+; undetermined Y10-Y34, Y87.2 age 15+) is NOT in NM_161_1. "
    "LC41 is X60-X84 + Y10-Y34 all ages combined and must be labelled 'suicide and "
    "injury/poisoning of undetermined intent', not 'suicides'. The separate ONS suicides "
    "series (indicator suicides-uk, with its own no-rate-under-20 and three-year pooling "
    "rules) is out of scope here and is left to a later wave.",
    "2026-12-02 (orchestrator): England and Wales rate — Nomis 'England and Wales' "
    "(K04000001, residents only, equals England + Wales) stays excluded because the same "
    "code means 'includes non-residents' in deaths-registered-ew. It is the only place "
    "Nomis gives an ASMR for England and Wales combined by cause, so there is none here. "
    "Reopen only if the owner wants a residents-only series under a distinct label.",
]


def year_url(year: int) -> str:
    """The exact Nomis query for one registration year."""
    query = (
        f"geography={','.join(map(str, GEOGRAPHY_IDS))}"
        f"&cause_of_death={','.join(map(str, CAUSE_IDS))}"
        f"&gender=0,1,2&age=0&measure=1,2&measures=20100&time={year}"
        f"&select={quote(SELECT, safe=',')}"
    )
    return f"{NOMIS_API}?{query}"


# SHA-256 of each year's CSV as first retrieved on 2026-12-02 (two fetches gave the
# same bytes, so the response is deterministic).
YEAR_SHA256 = {
    2013: "af27e8a14a987352084e45b6c57686e8a94446ee5d0f5dd0236cc465bff63f2c",
    2014: "5f4629c276b33779fbe00d86d297d02be9a026e97eb3fae079b3184e45591e0d",
    2015: "bb5b15b8a67ed30c6f24ae3189840c99dd74a65418b3b0263596a2ad2f1b1d87",
    2016: "36bc90ed0ad59d2abbe379ea8978d0b94fc7bebdaca0664b6a5742258bc57940",
    2017: "de3a2e0ac878e9d0eb6f7d6da09991b898203741af151d82606a1c3957baec5f",
    2018: "4469d03d297434f01b6a5b18fd167aaaf4d466ba74f03ad9ceb4b062408ce082",
    2019: "b41312de61fc9a95c105656d4cf52bec568a082638bf34ca0c70b090a85059fb",
    2020: "51339ec932873293ac92a74ec435f53309b6bf3fffa570287dc298cd85f6544c",
    2021: "cf967302e4317a76c04416c6969dfc953341e5b02dbb62dba667aa09ff259833",
    2022: "6ee5b818522b1637d7d67fbb04052627b6f9fe5f0f73dce0571c1d9b2499da27",
    2023: "c9438f960aa7ca700780d8259c1fcc6a0241aeddbfc1dfb67e047d4ff57af3c4",
    2024: "926124340980046ba28ef0581944ac36e11eedca32cb804aaeb5a343a4012f5b",
    2025: "8741081fd4cd700f92aeb0edd3b8c8c02ee94f95e580765046662c8652723d8b",
}
PINS = tuple(
    Pin(
        url=year_url(year),
        raw_path=f"raw/2026-12-02/nm_161_1_{year}.csv",
        sha256=YEAR_SHA256[year],
        release_date="",
        content_type="text/csv",
    )
    for year in YEARS
)

# ONS "Leading causes of death in England and Wales (revised 2016)", Table 1
# (last updated 12 Oct 2017; Nomis uses this revised list). Key = Nomis code.
LC_ICD10: dict[str, str] = {
    "LC01": "V01-X59", "LC01a": "W65-W74", "LC01b": "W00-W19", "LC01c": "X40-X49",
    "LC01d": "W75-W84", "LC01e": "V01-V89", "LC01f": "W32-W34",
    "LC02": "C00-C97", "LC02a": "C67", "LC02b": "C71", "LC02c": "C18-C21",
    "LC02d": "C23-C24", "LC02e": "C64", "LC02f": "C32", "LC02g": "C22", "LC02h": "C15",
    "LC02i": "C56", "LC02j": "C25", "LC02k": "C61", "LC02l": "C16", "LC02m": "C33-C34",
    "LC02n": "C53-C55", "LC02o": "C40-C41", "LC02p": "C50", "LC02q": "C81-C96",
    "LC02r": "C43-C44",
    "LC03": "J00-J06, J20-J22", "LC04": "I71", "LC05": "K35-K46, K56", "LC06": "I70",
    "LC07": "D00-D48", "LC08": "I46", "LC09": "I47-I49", "LC10": "I42", "LC11": "G80-G83",
    "LC12": "I60-I69", "LC13": "P00-P96", "LC14": "J40-J47", "LC15": "I05-I09",
    "LC16": "K70-K76", "LC17": "Q00-Q99", "LC18": "F01, F03, G30", "LC19": "E10-E14",
    "LC20": "M00-M99", "LC21": "N00-N39", "LC22": "E86-E87", "LC23": "G40-G41",
    "LC24": "I50-I51", "LC25": "U50.9, X85-Y09, Y87.1", "LC26": "B20-B24",
    "LC27": "I10-I15", "LC28": "J09-J18", "LC29": "A00-A09", "LC30": "I20-I25",
    "LC31": "D50-D53, E40-E64", "LC32": "A39, A87, G00-G03", "LC33": "F10-F19",
    "LC34": "I34-I38", "LC35": "G20", "LC36": "O00-O99", "LC37": "I26-I28",
    "LC38": "J80-J84", "LC39": "J96", "LC40": "A40-A41", "LC41": "X60-X84, Y10-Y34",
    "LC42": "R00-R99", "LC43": "G10-G12", "LC44": "A15-A19, B90",
    "LC45": (
        "A33-A37, A49.2, A80, B01, B02, B05, B06, B15, B16, B17.0, B18.0, B18.1, B26, "
        "B91, G14 (meningitis, A41.3, rabies, A83 and A95 removed in 2017)"
    ),
    "LC46": "A20, A44, A75-A79, A82-A84, A85.2, A90-A98, B50-B57",
    # Not on the 2017 ONS page. Range is the one Nomis publishes in its cause-of-death
    # code list (confirmed by Validation, DBC-7). Series DR 2025 Table_4 omits U12.9.
    "LC47": "U07.1, U07.2, U10.9, U12.9",
}

_LC_RE = re.compile(r"^(LC\d{2}[a-z]?)\s+(.*)$")
_CHAPTER_RE = re.compile(r"^(?P<range>\S+)\s+(?P<roman>[IVX]+)\s+(?P<title>.+)$")


@dataclass(frozen=True, slots=True)
class Cause:
    """One cause as Nomis publishes it, with the labels this indicator adds."""

    nomis_id: int
    code: str  # stable code stored in notes: all, under28d, 28d+, chapter-IX, LC30, LC02m
    title: str
    level: str  # all_causes | neonatal_unclassified | age_28d_plus | chapter | leading_cause | leading_cause_subgroup
    icd10: str


def parse_cause(nomis_id: int, name: str) -> Cause:
    """Turn a Nomis cause label into a ``Cause`` (raises if the label is unexpected)."""
    if nomis_id == CAUSE_ALL:
        return Cause(nomis_id, "all", "All causes, all ages", "all_causes", "A00-R99, U00-Y89")
    if nomis_id == CAUSE_NEONATAL:
        return Cause(
            nomis_id, "under28d", "Aged under 28 days, cause unclassified",
            "neonatal_unclassified", "not classified by cause",
        )
    if nomis_id == CAUSE_28D_PLUS:
        return Cause(nomis_id, "28d+", "All causes, aged 28 days and over", "age_28d_plus", "A00-R99, U00-Y89")
    lc = _LC_RE.match(name)
    if lc:
        code, title = lc.groups()
        level = "leading_cause_subgroup" if code[-1].islower() else "leading_cause"
        return Cause(nomis_id, code, title.strip(), level, LC_ICD10[code])
    chapter = _CHAPTER_RE.match(name)
    if chapter:
        return Cause(
            nomis_id, f"chapter-{chapter['roman']}", chapter["title"].strip(), "chapter",
            chapter["range"].replace(",", ", "),
        )
    raise ValueError(f"Unrecognised Nomis cause label {nomis_id}: {name!r}")


def read_year_file(path: Path) -> list[dict[str, str]]:
    return list(csv.DictReader(io.StringIO(path.read_text(encoding="utf-8"))))


def _number(raw: str) -> float | None:
    return None if raw == "" else float(raw)


def build_observations(rows_by_year: dict[int, list[dict[str, str]]]) -> list[Observation]:
    """Turn the pinned Nomis rows into observations (no arithmetic on values)."""
    deaths: dict[tuple, float | None] = {}
    for year, rows in rows_by_year.items():
        for row in rows:
            if row["MEASURE"] == MEASURE_DEATHS:
                deaths[(year, int(row["GEOGRAPHY"]), row["CAUSE_OF_DEATH"], row["GENDER"])] = _number(row["OBS_VALUE"])
    out: list[Observation] = []
    for year, rows in rows_by_year.items():
        for row in rows:
            geo = int(row["GEOGRAPHY"])
            if geo not in STORED_GEOGRAPHY:
                continue  # E&W residents-only and non-residents: checked, not stored
            measure = row["MEASURE"]
            if measure == MEASURE_ASMR and (
                geo not in ASMR_GEOGRAPHIES or int(row["CAUSE_OF_DEATH"]) == CAUSE_NEONATAL
            ):
                # Two different reasons, both deliberate:
                # - Total mortality: Nomis publishes no ASMR for it (nothing to store).
                # - Cause 98 (under 28 days): Nomis DOES publish MEASURE=2 here (OBS_STATUS=A),
                #   but it is the neonatal mortality rate per 1,000 live births, not an
                #   ESP2013 age-standardised rate. Excluded on purpose so two units never
                #   share one unit label.
                continue
            cause = parse_cause(int(row["CAUSE_OF_DEATH"]), row["CAUSE_OF_DEATH_NAME"])
            code, label, nomis_geo = STORED_GEOGRAPHY[geo]
            value = _number(row["OBS_VALUE"])
            n_deaths = deaths[(year, geo, row["CAUSE_OF_DEATH"], row["GENDER"])]
            is_rate = measure == MEASURE_ASMR
            status, gap, flag_u = "final", "", ""
            if value is None:
                status = "missing"
                gap = f"publisher_status={row['OBS_STATUS']} ({row['OBS_STATUS_NAME'].rstrip('.')})"
            elif is_rate and cause.code in SUPPRESS_RATE_UNDER and (n_deaths or 0) < SUPPRESS_RATE_UNDER[cause.code]:
                value, status = None, "suppressed"
                gap = f"rate suppressed: fewer than {SUPPRESS_RATE_UNDER[cause.code]} deaths (ONS rule)"
            elif is_rate and n_deaths is not None and n_deaths < UNRELIABLE_UNDER:
                flag_u = "u"
            notes = notes_line(
                series="age-standardised mortality rate" if is_rate else "deaths registered",
                cause_code=cause.code, cause=cause.title, cause_level=cause.level,
                icd10=cause.icd10, sex=SEX[row["GENDER"]], band="all ages",
                basis="registration, underlying cause", geo_level="country",
                nomis_geography=nomis_geo, nomis_cause_id=cause.nomis_id,
                suicide_definition="not applied: X60-X84, Y10-Y34 all ages (not the ONS National Statistics definition)"
                if cause.code == "LC41" else "",
                gap=gap, flag_u=flag_u,
            )
            out.append(
                Observation(
                    indicator_id=INDICATOR_ID,
                    period_start=f"{year}-01-01",
                    period_end=f"{year}-12-31",
                    geography_code=code,
                    geography_label=label,
                    value=value,
                    unit=UNIT_ASMR if is_rate else UNIT_COUNT,
                    observation_status=status,
                    source_version=SOURCE_VERSION,
                    notes=notes,
                )
            )
    if not out:
        raise ValueError("No observations parsed for deaths-by-cause-ew")
    out.sort(key=lambda o: (o.unit, o.notes, o.geography_code, o.period_start))
    return out


# --------------------------------------------------------------------------- checks


def load_all(data_root: Path) -> dict[int, list[dict[str, str]]]:
    return {year: read_year_file(data_root / PINS[i].raw_path) for i, year in enumerate(YEARS)}


def _value_map(rows_by_year: dict[int, list[dict[str, str]]]) -> dict[tuple, float | None]:
    return {
        (year, int(r["GEOGRAPHY"]), int(r["CAUSE_OF_DEATH"]), r["GENDER"], r["MEASURE"]): _number(r["OBS_VALUE"])
        for year, rows in rows_by_year.items()
        for r in rows
    }


def check_chapter_sums(rows_by_year: dict[int, list[dict[str, str]]]) -> tuple[list[str], int]:
    """Chapters must add to 'all causes aged 28 days and over'; 98 + 99 must equal 'all causes'.

    Returns (failures, number of year x geography x sex combinations checked).
    """
    values = _value_map(rows_by_year)
    failures: list[str] = []
    checked = 0
    for year in YEARS:
        for geo in GEOGRAPHY_IDS:
            for sex in SEX:
                chapters = sum(values[(year, geo, ch, sex, MEASURE_DEATHS)] or 0 for ch in CHAPTER_IDS)
                total_28 = values[(year, geo, CAUSE_28D_PLUS, sex, MEASURE_DEATHS)]
                total_all = values[(year, geo, CAUSE_ALL, sex, MEASURE_DEATHS)]
                neonatal = values[(year, geo, CAUSE_NEONATAL, sex, MEASURE_DEATHS)]
                checked += 1
                if chapters != total_28:
                    failures.append(f"{year} {geo} {sex}: chapters {chapters} != 28d+ {total_28}")
                if neonatal + total_28 != total_all:
                    failures.append(f"{year} {geo} {sex}: {neonatal}+{total_28} != all {total_all}")
    return failures, checked


def check_geography_identities(rows_by_year: dict[int, list[dict[str, str]]]) -> list[str]:
    """Total mortality = England + Wales + non-residents; residents-only E&W = England + Wales."""
    values = _value_map(rows_by_year)
    failures: list[str] = []
    for year in YEARS:
        for cause in CAUSE_IDS:
            for sex in SEX:
                get = lambda g: values[(year, g, cause, sex, MEASURE_DEATHS)]  # noqa: E731
                if get(GEO_TOTAL) != get(GEO_ENGLAND) + get(GEO_WALES) + get(GEO_NON_RESIDENT):
                    failures.append(f"{year} {cause} {sex}: total != E + W + non-residents")
                if get(GEO_EW_RESIDENTS) != get(GEO_ENGLAND) + get(GEO_WALES):
                    failures.append(f"{year} {cause} {sex}: residents E&W != E + W")
    return failures


def check_against_series_dr(rows_by_year: dict[int, list[dict[str, str]]]) -> tuple[list[str], list[str]]:
    """Compare with the pinned ONS Series DR workbook (``deaths-registered-ew``).

    Table_1: all-cause deaths and ASMR (ESP2013) for England and Wales, 2016-2025,
    three sexes; Table_4: dementia and Alzheimer disease, E&W combined, 2016-2025.
    Returns (failures, report lines).
    """
    workbook = PEOPLE_DATA / "deaths-registered-ew" / "raw" / "2026-12-02" / "annualdeathregistrations2025.xlsx"
    if not workbook.is_file():
        return [], [f"SKIPPED Series DR cross-check: {workbook} not found"]
    values = _value_map(rows_by_year)
    wb = load_workbook(workbook, read_only=True, data_only=True)
    failures: list[str] = []
    asmr_checked = deaths_checked = dementia_checked = 0
    one_off: list[str] = []
    try:
        started = False
        for row in wb["Table_1"].iter_rows(values_only=True):
            if not started:
                started = bool(row and str(row[0]).strip() == "Year of registration")
                continue
            if not row or row[0] is None or int(row[0]) < 2013:
                continue
            year, name, sex_name = int(row[0]), str(row[1]).strip(), str(row[2]).strip().lower()
            sex = {"all people": "0", "male": "1", "female": "2"}.get(sex_name)
            geo = {"England": GEO_ENGLAND, "Wales": GEO_WALES, "England, Wales and Non-residents": GEO_TOTAL}.get(name)
            if sex is None or geo is None or year not in YEARS or year < 2016:
                continue
            if geo != GEO_TOTAL:
                # Series DR rounds ASMR to 1 decimal place; Nomis gives 2.
                nomis_asmr = values[(year, geo, CAUSE_ALL, sex, MEASURE_ASMR)]
                if abs(nomis_asmr - float(row[5])) > 0.05 + 1e-9:
                    failures.append(f"ASMR {year} {name} {sex_name}: nomis {nomis_asmr} vs DR {row[5]}")
                asmr_checked += 1
            diff = values[(year, geo, CAUSE_ALL, sex, MEASURE_DEATHS)] - float(row[3])
            if abs(diff) > 1:
                failures.append(f"deaths {year} {name} {sex_name}: nomis differs from DR by {diff:+.0f}")
            elif diff:
                one_off.append(f"{year} {name} {sex_name} nomis {diff:+.0f}")
            deaths_checked += 1
        started = False
        for row in wb["Table_4"].iter_rows(values_only=True):
            if not started:
                started = bool(row and str(row[0]).strip() == "Year of registration")
                continue
            if not row or row[0] is None:
                continue
            if (
                str(row[1]).strip() == "England, Wales and Non-residents"
                and str(row[3]).startswith("All ages") and "Dementia" in str(row[5])
            ):
                sex = {"all people": "0", "male": "1", "female": "2"}[str(row[2]).strip().lower()]
                year = int(row[0])
                got = values[(year, GEO_TOTAL, 999316, sex, MEASURE_DEATHS)]
                if got != float(row[6]):
                    failures.append(f"dementia {year} sex {sex}: nomis {got} vs DR {row[6]}")
                dementia_checked += 1
    finally:
        wb.close()
    report = [
        f"Series DR Table_1 ASMR (England, Wales; 3 sexes; 2016-2025; DR is rounded to 0.1): {asmr_checked} rows compared",
        f"Series DR Table_1 all-cause deaths (E&W incl. non-residents, England, Wales): {deaths_checked} rows compared",
        f"Series DR Table_4 dementia and Alzheimer disease, E&W (LC18): {dementia_checked} rows compared",
        f"deaths differing by 1 (not failures; ONS reissue between editions): {one_off}",
    ]
    return failures, report


def summarise(rows_by_year: dict[int, list[dict[str, str]]], observations: Sequence[Observation]) -> list[str]:
    """Counts used in README and validation notes."""
    status = Counter(o.observation_status for o in observations)
    units = Counter(o.unit for o in observations)
    return [f"rows by status: {dict(status)}", f"rows by unit: {dict(units)}"]


# ------------------------------------------------------------------------ connector


class DeathsByCauseEwConnector(HealthPinConnector):
    pins = PINS

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=120.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def reference_evidence(self) -> list[RawEvidence]:
        """The ONS leading-causes page (ICD-10 ranges). Not hash-pinned: ONS pages differ per request."""
        path = self.data_root / ONS_LEADING_CAUSES_RAW
        logged = _read_log(path.parent / LOG_NAME).get(path.name)
        if not path.is_file() or logged is None:
            raise FileNotFoundError(f"{path} or its retrieval_log.csv row is missing")
        digest = sha256_file(path)
        if digest != logged["sha256"]:
            raise RuntimeError(f"{path} hashes to {digest}, log says {logged['sha256']}")
        return [
            RawEvidence(
                path=ONS_LEADING_CAUSES_RAW,
                retrieved_at=logged["retrieved_at_utc"],
                checksum_sha256=digest,
                content_type="text/html",
                official_release_date="2017-10-12",
                http_status=int(logged["http_status"]) if logged["http_status"] else None,
                source_url=ONS_LEADING_CAUSES_URL,
            )
        ]

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Deaths by underlying cause (ICD-10), England and Wales",
            sector="people-society",
            publisher="Office for National Statistics (ONS), published through Nomis",
            source_url=DATASET_PAGE,
            series_id=(
                "Nomis NM_161_1 Mortality statistics - underlying cause, ICD-10 "
                "(deaths registered in England and Wales by cause, sex and age), 2013-2025"
            ),
            geography=(
                "England and Wales combined (K04000001, includes deaths of non-residents; "
                "Nomis name 'Total mortality'), England (E92000001) and Wales (W92000004), "
                "both by area of usual residence. Nomis also has 'England and Wales' as "
                "residents only (it equals England + Wales) and 'Resident outside England "
                "and Wales' (J99000001); both were read and checked but are not stored. "
                "Scotland and Northern Ireland are separate indicators and are not here."
            ),
            frequency="annual",
            unit="deaths (registered) / per 100,000 population (ESP2013 age-standardised) - see each row's unit",
            definition=(
                "Deaths registered in England and Wales in each calendar year 2013-2025 by "
                "ICD-10 underlying cause, sex, all ages: counts and the age-standardised "
                "mortality rate (ASMR) that Nomis publishes. Causes: all causes, deaths "
                "under 28 days (no cause given), all causes aged 28 days and over, the 20 "
                "ICD-10 chapters that carry deaths, and the 71 groups of the ONS 'leading "
                "causes of death in England and Wales (revised 2016)' list as published on "
                "Nomis (LC01 to LC47, with lettered sub-groups for accidents and cancers). "
                "Each row's notes give cause_code, ICD-10 range, sex, band, basis, "
                "geo_level and quality flags."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.deaths_by_cause_ew",
            curated_path="curated/observations.csv",
            update_cadence=(
                "annual (ONS mortality statistics, autumn; Nomis NM_161_1 last updated "
                "2025-10-09 per its own metadata); next release to be confirmed"
            ),
            transformations=(
                f"Nomis API query, one CSV per registration year (2013-2025), dataset "
                f"{DATASET}: geography = Total mortality (2092957715), England "
                "(2092957699), Wales (2092957700), England and Wales residents "
                "(2092957703), Resident outside England and Wales (2092957716); "
                "cause_of_death = 0, 98, 99, chapters 1-18, 20, 22, and the Leading Causes "
                "list 999100-999106, 999200-999218, 999301-999345; gender = 0, 1, 2; "
                "age = 0 (all ages); measure = 1 (Deaths) and 2 (Age-standardised "
                "mortality rate); measures = 20100 (value). The exact URL of each file is "
                "in raw_evidence. Every published value becomes one observation as "
                "published; nothing is calculated (no age standardisation, no totals). "
                "Registration year -> 1 Jan to 31 Dec. Stored: Total mortality (as "
                "K04000001) deaths only, because Nomis publishes no ASMR for it; England "
                "and Wales deaths and ASMR. ASMR cells that Nomis marks 'Q' (missing) are "
                "kept as empty values with observation_status 'missing' and "
                "gap=publisher_status=Q. For cause 98 (under 28 days) Nomis DOES publish "
                "MEASURE=2 (OBS_STATUS=A, England and Wales), but it is the neonatal "
                "mortality rate per 1,000 live births, not an ESP2013 age-standardised "
                "rate; it is excluded on purpose to prevent mixing units, so no ASMR "
                "rows exist for cause 98. ASMR with fewer than 20 deaths carries flag_u=u "
                "(the ONS [u] convention used by deaths-registered-ew). ASMR for LC41 "
                "(suicide and undetermined intent) with fewer than 20 deaths would be "
                "suppressed (ONS rule); no cell hit it. NOT STORED: Nomis 'England and "
                "Wales' (residents only) and 'Resident outside England and Wales'; "
                "percentage measures 5-8 (shares, derived); age bands (all ages only); "
                "ICD-10 blocks, 3-character and 4-character codes (about 10,000 codes), "
                "including every method-of-death code under X60-X84 and Y10-Y34. No "
                "pooled three-year averages: Nomis does not publish any for this dataset."
            ),
            revision_notes=(
                "Retrieved 2026-12-02. Nomis revises a year when ONS reissues it (its "
                "time metadata records the release of each year: 2013-14 on 2016-06-09, "
                "2015 on 2016-11-14, 2016 on 2017-12-10, 2017 on 2018-10-23, 2018 on "
                "2019-08-06, 2019 on 2020-07-24, 2020 on 2021-07-08, 2021 on 2022-07-01, "
                "2022 on 2023-12-15, 2023 on 2024-10-10, 2024 on 2025-10-09; 2025 has no "
                "release stamp in the Nomis metadata but its totals equal ONS Series DR "
                "2025, published 25 Sep 2026). ASMRs are recalculated by ONS on the "
                "population estimates current at each release, so an older edition of the "
                "same year can differ. Data at national level use the final underlying "
                "cause (Nomis note)."
            ),
            caveats=(
                "REGISTRATIONS, not occurrences: a death counts in the year it was "
                "registered; registration delays (coroner referral) move deaths between "
                "years, so the latest year is not a complete count of deaths that occurred. "
                "Calendar-year registration basis, the same as deaths-registered-ew. Never "
                "join to a death-occurrence series. England and Wales combined (K04000001) "
                "INCLUDES deaths of non-residents; England and Wales separately EXCLUDE "
                "them, so England + Wales is less than England and Wales (2025: 534,020 + "
                "35,767 + 1,201 non-residents = 570,988). Nomis also publishes an 'England "
                "and Wales' geography with the SAME code K04000001 that is residents only "
                "(569,787 in 2025); it is not stored here so that K04000001 means the same "
                "as in deaths-registered-ew. Never add England and Wales into a total; "
                "never mix with Scotland or Northern Ireland (separate registrars). "
                "Causes: ICD-10 underlying cause; coding software changed (IRIS to MUSE in "
                "2020, MUSE 5.8 from 1 Jan 2022); COVID-19 codes sit in chapter XXII from "
                "2020, so chapter XXII is zero before 2020. Chapters add exactly to 'all "
                "causes aged 28 days and over' (checked every year, geography and sex); "
                "deaths under 28 days are not given a cause (cause_code under28d) and "
                "must be added back for the all-causes total. The Leading Causes list "
                "does NOT cover all deaths and its groups are not additive; lettered "
                "sub-groups (LC01a-f, LC02a-r) sit inside LC01 and LC02 and must never be "
                "added to them. Chapters, leading causes and sub-groups overlap (a death "
                "is in one chapter and may be in one leading cause): never add across "
                "levels. A cause with no row means 'not published', not zero; a zero count "
                "is a published zero. Rates: Nomis publishes ASMR for England and Wales "
                "only, not for E&W combined; ESP2013 per 100,000 (checked against ONS "
                "Series DR); the neonatal rate that Nomis publishes for cause 98 (per 1,000 "
                "live births) is not stored; ASMR for fewer than 20 deaths is flagged flag_u=u and is "
                "unreliable; Nomis leaves some cells with fewer than 10 deaths without a "
                "rate (status Q) and publishes others, so it applies no single threshold. "
                "SUICIDE: LC41 'Suicide and injury/poisoning of undetermined intent' is "
                "ICD-10 X60-X84 plus Y10-Y34, all ages, combined. It is NOT the ONS "
                "National Statistics suicide definition (X60-X84, Y87.0 age 10+; "
                "undetermined Y10-Y34, Y87.2 age 15+), which Nomis NM_161_1 does not "
                "publish; do not label it 'suicides' and do not compare it with the ONS "
                "suicide bulletin. No method-of-death rows are stored. No rate under 20 "
                "deaths is shown for LC41 (ONS rule; none was hit at national level). "
                "COVID-19 (LC47): the ICD-10 range is the one Nomis publishes, U07.1, "
                "U07.2, U10.9, U12.9. ONS Series DR 2025 Table_4 uses U07.1, U07.2, "
                "U10.9, so U12.9 (COVID-19 vaccine adverse effects) is the one "
                "difference: LC47 values here can differ from Series DR on that code "
                "(for example 2021: 67,369 against 67,348; 2022: 22,484 against 22,445, "
                "the rest being deaths under 1 year that Table_4 leaves out). "
                "No causes are stated: the rows are classifications of the underlying "
                "cause on the death certificate. Provisional: Nomis marks no value "
                "provisional (observation status A for every published cell); the 2025 "
                "totals equal the final ONS Series DR 2025 and the Nomis cause-of-death "
                "code list says national figures for the latest year use the final "
                "underlying cause (confirmed by Validation, DBC-8), so all published rows "
                "are 'final'. Support: Samaritans 116 123."
            ),
            status_note="",
            related_indicator_ids=[
                "deaths-registered-ew",
                "population-components-of-change",
                "life-expectancy-nations-ages",
            ],
            open_questions=OPEN_QUESTIONS,
            decisions=DECISIONS,
            notion_registry_url=NOTION_REGISTRY_URL,
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return build_observations(load_all(self.data_root))


def main() -> None:
    connector = DeathsByCauseEwConnector()
    evidence = connector.ensure_pins() + connector.reference_evidence()
    rows_by_year = load_all(connector.data_root)

    failures, checked = check_chapter_sums(rows_by_year)
    failures += check_geography_identities(rows_by_year)
    dr_failures, dr_report = check_against_series_dr(rows_by_year)
    failures += dr_failures
    if failures:
        raise SystemExit("Reconciliation failed:\n" + "\n".join(failures[:40]))

    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)
    print(f"observations: {len(observations)}")
    print(f"chapter-sum and identity checks passed ({checked} year x geography x sex combinations)")
    for line in dr_report + summarise(rows_by_year, observations):
        print(line)


if __name__ == "__main__":
    main()
