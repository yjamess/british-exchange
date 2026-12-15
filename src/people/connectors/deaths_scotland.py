"""NRS age-standardised death rates, Scotland, 2025 edition (published 3 Nov 2026).

PE-G2-04F, indicator ``deaths-scotland``.

Plain-language approach:
1. Pin one National Records of Scotland workbook
   (``age-standard-death-rates-tables-2025.xlsx``, 18 sheets, about 1 MB). The NRS
   landing page (checked 2026-12-09) lists it as "Age Standard Death Rates
   Tables, 2025". The cover sheet says it was published at 09:30 on Tuesday
   3 November 2026.
2. Read eight of the sixteen data sheets. Each is a flat list with a header row:
   - Table1 / Table2  Scotland, all causes and 12 selected causes, by sex,
     1994-2025 (all ages / under 75).
   - Table3CA / Table4CA  all-cause rates for the 32 council areas, 2006-2025.
   - Table3HB / Table4HB  all-cause rates for the 14 NHS board areas, 2006-2025.
   - Table5 / Table6  NHS board areas by selected cause, persons, 2006-2025.
   Not read: Table7-12 (Scottish Index of Multiple Deprivation quintiles and the
   urban-rural classification). They need an index-vintage rule (SIMD04 to SIMD20
   are mixed inside the series, note 5) and are separate registry rows, if the
   owner wants them.
3. Every published number becomes one observation, exactly as published: the
   age-standardised rate (ESP2013, per 100,000) with its lower / upper 95%
   confidence limits in ``notes``, and the number of deaths. ``[z]`` (not
   applicable) cells are skipped. ``[l]`` (low reliability) rate cells are kept
   as ``suppressed`` observations with an empty value; the death count beside
   them is still stored. Nothing is turned into zero.
4. A number that appears in two sheets (for example Scotland, all causes in
   Table1 and Table3CA) is stored once and the copies are checked to be identical.

Choices worth knowing (also in the manifest):
- REGISTRATION basis: the workbook column is "Registration year". NRS counts a
  death in the year it was registered, not the year it occurred. Never join this
  to an occurrence series and never add it to the England and Wales series.
- Scotland only. There is no UK total here and none is built. Nations stay side by
  side (owner rule, 2026-12-02).
- ESP2013 with a single 90+ top band (NRS methodology). "Persons" is its own
  standardised rate, not the average of males and females; the separate
  "Age and sex standardised" rate IS that average (checked).
- National all-cause death COUNTS (Scotland, all causes, 1994-2025) are read and
  checked but not stored (``STORE_NATIONAL_TOTAL_COUNTS``), the same ruling as
  ``deaths-registered-ew`` (orchestrator, 2026-12-02): People 01
  ``population-components-of-change`` already holds total deaths on a mid-year basis.
- Area names have no GSS codes in the workbook. Codes are mapped from the ONS
  Life expectancy for local areas workbook (same pin of Scottish areas), and the
  connector fails if any published name has no code.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Iterator, Sequence

from openpyxl import load_workbook

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._health_common import HealthPinConnector, cell
from ._pinned import NOT_PUBLISHED_FLAGS, Pin, notes_line, require, to_number

INDICATOR_ID = "deaths-scotland"
SOURCE_LANDING = (
    "https://nrscotland.gov.uk/publications/"
    "age-standardised-death-rates-calculated-using-the-european-standard-population/"
)
METHODOLOGY_URL = "https://nrscotland.gov.uk/media/onogder1/age-standardised-deaths-methodology.pdf"
VITAL_EVENTS_URL = (
    "https://www.nrscotland.gov.uk/publications/"
    "adoptions-births-deaths-marriages-and-civil-partnerships-in-scotland-2025-"
    "registrar-generals-annual-statistical-tables-of-vital-events/"
)
PIN = Pin(
    url="https://nrscotland.gov.uk/media/ijwf11gz/age-standard-death-rates-tables-2025.xlsx",
    raw_path="raw/2026-12-09/age-standard-death-rates-tables-2025.xlsx",
    sha256="5ddc0762bcff194afa08b41ac54e0718eceebedb969c8f3c1afa3c3b1e9678d0",
    release_date="2026-11-03",
)
SOURCE_VERSION = (
    "NRS Age-standardised death rates calculated using the European Standard "
    "Population, 2025 edition (3 Nov 2026)"
)
NOTION_URL = "https://app.notion.com/p/42a654717685812da571d3836bd05b8f"

# Switch on to also store the national all-cause death COUNTS (Scotland, all causes).
# Off by default: People 01 owns total deaths (same ruling as deaths-registered-ew).
STORE_NATIONAL_TOTAL_COUNTS = False

UNIT_COUNT = "deaths (registered)"
UNIT_COUNT_U75 = "deaths under 75 (registered)"
UNIT_ASDR = "per 100,000 population (ESP2013 age-standardised)"
UNIT_ASDR_U75 = "per 100,000 population, under 75 (ESP2013 age-standardised)"

SCOTLAND = ("S92000003", "Scotland")
COMBINED_CODE = "S12000005, S12000030"  # Clackmannanshire + Stirling (NRS "Combined council area")
SEX = {
    "Persons": "all",
    "Males": "male",
    "Females": "female",
    "Age and sex standardised": "age_sex_standardised",
}

# GSS codes for the names NRS prints. Source: ONS Life expectancy for local areas of the UK
# (2001-03 to 2022-24), Scottish "Local Areas" (S12) and "Scottish Health Board" (S08)
# rows; ONS names health boards "NHS <name>". Verified against the pinned ONS workbook.
COUNCIL_CODES = {
    "Aberdeen City": "S12000033", "Aberdeenshire": "S12000034", "Angus": "S12000041",
    "Argyll and Bute": "S12000035", "City of Edinburgh": "S12000036",
    "Clackmannanshire": "S12000005", "Dumfries and Galloway": "S12000006",
    "Dundee City": "S12000042", "East Ayrshire": "S12000008",
    "East Dunbartonshire": "S12000045", "East Lothian": "S12000010",
    "East Renfrewshire": "S12000011", "Falkirk": "S12000014", "Fife": "S12000047",
    "Glasgow City": "S12000049", "Highland": "S12000017", "Inverclyde": "S12000018",
    "Midlothian": "S12000019", "Moray": "S12000020", "Na h-Eileanan Siar": "S12000013",
    "North Ayrshire": "S12000021", "North Lanarkshire": "S12000050",
    "Orkney Islands": "S12000023", "Perth and Kinross": "S12000048",
    "Renfrewshire": "S12000038", "Scottish Borders": "S12000026",
    "Shetland Islands": "S12000027", "South Ayrshire": "S12000028",
    "South Lanarkshire": "S12000029", "Stirling": "S12000030",
    "West Dunbartonshire": "S12000039", "West Lothian": "S12000040",
}
BOARD_CODES = {
    "Ayrshire and Arran": "S08000015", "Borders": "S08000016",
    "Dumfries and Galloway": "S08000017", "Fife": "S08000029", "Forth Valley": "S08000019",
    "Grampian": "S08000020", "Greater Glasgow and Clyde": "S08000031",
    "Highland": "S08000022", "Lanarkshire": "S08000032", "Lothian": "S08000024",
    "Orkney": "S08000025", "Shetland": "S08000026", "Tayside": "S08000030",
    "Western Isles": "S08000028",
}
ALL_CAUSES = "All causes"
YEARS_NATIONAL = range(1994, 2026)
YEARS_AREA = range(2006, 2026)


@dataclass(frozen=True, slots=True)
class Sheet:
    """How one NRS sheet is laid out."""

    name: str
    header_row: int
    age_scope: str  # "all ages" or "under 75"
    kind: str  # "national", "council", "board", "board_cause"


SHEETS: tuple[Sheet, ...] = (
    Sheet("Table1", 7, "all ages", "national"),
    Sheet("Table2", 7, "under 75", "national"),
    Sheet("Table3CA", 6, "all ages", "council"),
    Sheet("Table3HB", 6, "all ages", "board"),
    Sheet("Table4CA", 6, "under 75", "council"),
    Sheet("Table4HB", 6, "under 75", "board"),
    Sheet("Table5", 7, "all ages", "board_cause"),
    Sheet("Table6", 7, "under 75", "board_cause"),
)
COLUMNS = {
    "national": ("year", "cause", "sex", "deaths", "rate", "lcl", "ucl"),
    "council": ("year", "area_type", "area", "sex", "deaths", "rate", "lcl", "ucl"),
    "board": ("year", "area_type", "area", "sex", "deaths", "rate", "lcl", "ucl"),
    "board_cause": ("year", "area_type", "area", "cause", "sex", "deaths", "rate", "lcl", "ucl"),
}
HEADER_WORDS = {
    "year": "Registration year", "cause": "Underlying cause of death", "sex": "Sex",
    "area_type": "Area type", "area": "Area name", "deaths": "Number of deaths",
    "rate": "Age-standardised mortality rate", "lcl": "Lower 95% confidence interval",
    "ucl": "Upper 95% confidence interval",
}


@dataclass(slots=True)
class Cell:
    """One published number, before it becomes an Observation."""

    table: str
    age_scope: str
    code: str
    label: str
    geo_level: str
    area_type: str
    year: int
    sex: str
    cause: str
    deaths: float | None  # None = not published ([z])
    rate: float | None
    lcl: float | None
    ucl: float | None
    rate_flag: str  # "" or the NRS symbol, e.g. "l"
    icd10: str  # ICD-10 codes from the Definitions sheet, "" where NRS gives [z] or none

    @property
    def key(self) -> tuple[str, str, int, str, str]:
        return (self.age_scope, self.code, self.year, self.sex, self.cause)


def definitions(wb) -> dict[str, tuple[str, str]]:
    """Cause title -> (ICD-9, ICD-10) from the Definitions sheet."""
    out: dict[str, tuple[str, str]] = {}
    seen_header = False
    for row in wb["Definitions"].iter_rows(values_only=True):
        if row and str(row[0]).strip() == "Underlying cause description":
            seen_header = True
            continue
        if seen_header and row and row[0]:
            out[str(row[0]).strip()] = (str(cell(row, 1) or "").strip(), str(cell(row, 2) or "").strip())
    return out


def icd10_for(causes: dict[str, tuple[str, str]], cause: str) -> str:
    """ICD-10 codes for a cause title; "" for 'All causes', 'All other causes' and [z]."""
    codes = causes.get(cause, ("", ""))[1]
    return "" if codes.startswith("[") else codes


def geography(kind: str, area_type: str, area: str) -> tuple[str, str, str]:
    """(code, label, geo_level) for one NRS area row. Fails on an unmapped name."""
    if area_type == "Country":
        if area != SCOTLAND[1]:
            raise ValueError(f"Unexpected country {area!r}")
        return SCOTLAND[0], SCOTLAND[1], "country"
    if area_type == "Council":
        return COUNCIL_CODES[area], area, "council_area"
    if area_type == "Combined council area":
        if area != "Clackmannanshire and Stirling":
            raise ValueError(f"Unexpected combined area {area!r}")
        return COMBINED_CODE, area, "combined_council_area"
    if area_type == "NHS health board":
        return BOARD_CODES[area], area, "health_board"
    raise ValueError(f"Unknown area type {area_type!r}")


def sheet_rows(wb, spec: Sheet) -> Iterator[dict[str, object]]:
    rows = wb[spec.name].iter_rows(min_row=spec.header_row, values_only=True)
    header = [str(c).strip() if c is not None else "" for c in next(rows)]
    wanted = COLUMNS[spec.kind]
    expected = [HEADER_WORDS[name] for name in wanted]
    if header[: len(expected)] != expected:
        raise ValueError(f"{spec.name} header changed: {header}")
    for row in rows:
        if not row or row[0] is None:
            continue
        yield dict(zip(wanted, row))


def read_cells(workbook: Path) -> list[Cell]:
    """Every published row of the eight sheets, with duplicates NOT yet removed."""
    wb = load_workbook(workbook, read_only=False, data_only=True)
    cells: list[Cell] = []
    try:
        causes = definitions(wb)
        for spec in SHEETS:
            for rec in sheet_rows(wb, spec):
                if spec.kind == "national":
                    code, label, level = SCOTLAND[0], SCOTLAND[1], "country"
                    area_type = "Country"
                else:
                    area_type = str(rec["area_type"]).strip()
                    code, label, level = geography(spec.kind, area_type, str(rec["area"]).strip())
                cause = str(rec.get("cause") or ALL_CAUSES).strip()
                deaths, dflag = to_number(rec["deaths"])
                rate, rflag = to_number(rec["rate"])
                lcl, _ = to_number(rec["lcl"])
                ucl, _ = to_number(rec["ucl"])
                if dflag and dflag not in NOT_PUBLISHED_FLAGS:
                    raise ValueError(f"{spec.name}: death count symbol {dflag!r}")
                if rflag and rflag not in NOT_PUBLISHED_FLAGS | {"l"}:
                    raise ValueError(f"{spec.name}: rate symbol {rflag!r}")
                cells.append(
                    Cell(
                        table=spec.name, age_scope=spec.age_scope, code=code, label=label,
                        geo_level=level, area_type=area_type, year=int(rec["year"]),
                        sex=SEX[str(rec["sex"]).strip()], cause=cause, deaths=deaths,
                        rate=rate, lcl=lcl, ucl=ucl, rate_flag=rflag,
                        icd10=icd10_for(causes, cause),
                    )
                )
    finally:
        wb.close()
    require(cells, INDICATOR_ID)
    return cells


def unique_cells(cells: Sequence[Cell]) -> list[Cell]:
    """Keep the first copy of each published number; fail if a later copy disagrees."""
    first: dict[tuple, Cell] = {}
    for item in cells:
        seen = first.get(item.key)
        if seen is None:
            first[item.key] = item
            continue
        same = (seen.deaths, seen.rate, seen.lcl, seen.ucl, seen.rate_flag) == (
            item.deaths, item.rate, item.lcl, item.ucl, item.rate_flag,
        )
        if not same:
            raise ValueError(f"{seen.table} and {item.table} disagree at {item.key}")
    return list(first.values())


def _observation(item: Cell, *, series: str) -> Observation:
    under75 = item.age_scope == "under 75"
    is_rate = series == "age-standardised death rate"
    if is_rate:
        value = item.rate
        unit = UNIT_ASDR_U75 if under75 else UNIT_ASDR
    else:
        value = item.deaths
        unit = UNIT_COUNT_U75 if under75 else UNIT_COUNT
    interval = (
        {"ci95_lower": item.lcl, "ci95_upper": item.ucl}
        if is_rate and value is not None and item.lcl is not None and item.ucl is not None
        else {}
    )
    return Observation(
        indicator_id=INDICATOR_ID,
        period_start=f"{item.year}-01-01",
        period_end=f"{item.year}-12-31",
        geography_code=item.code,
        geography_label=item.label,
        value=value,
        unit=unit,
        observation_status="final" if value is not None else "suppressed",
        source_version=SOURCE_VERSION,
        notes=notes_line(
            series=series,
            table=item.table,
            sex=item.sex,
            age_scope=item.age_scope,
            cause=item.cause,
            icd10=item.icd10,
            basis="registration",
            geo_level=item.geo_level,
            area_type=item.area_type,
            **interval,
            gap=item.rate_flag if is_rate and value is None else "",
        ),
    )


def to_observations(cells: Sequence[Cell]) -> list[Observation]:
    """One observation per stored number. Skips [z] cells and (by default) national all-cause counts."""
    keyed: list[tuple[tuple, Observation]] = []
    for item in unique_cells(cells):
        national_total = item.code == SCOTLAND[0] and item.cause == ALL_CAUSES
        order = (item.code, item.age_scope, item.cause, item.sex, item.year)
        if item.rate is not None or item.rate_flag:
            keyed.append(((*order, 0), _observation(item, series="age-standardised death rate")))
        if item.deaths is not None and (STORE_NATIONAL_TOTAL_COUNTS or not national_total):
            keyed.append(((*order, 1), _observation(item, series="deaths")))
    require(keyed, INDICATOR_ID)
    keyed.sort(key=lambda pair: pair[0])
    return [obs for _key, obs in keyed]


def parse_deaths(workbook: Path) -> list[Observation]:
    return to_observations(read_cells(workbook))


class DeathsScotlandConnector(HealthPinConnector):
    pins = (PIN,)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Deaths, Scotland: age-standardised death rates (NRS, ESP2013)",
            sector="people-society",
            publisher="National Records of Scotland (NRS)",
            source_url=SOURCE_LANDING,
            series_id=(
                "Age-standardised death rates calculated using the European Standard "
                "Population, 2025: Tables 1, 2, 3CA, 3HB, 4CA, 4HB, 5, 6"
            ),
            geography=(
                "Scotland (S92000003); 32 council areas (S12...) and the NRS 'combined "
                "council area' Clackmannanshire and Stirling (code 'S12000005, S12000030'); "
                "14 NHS board areas (S08..., 2014 boundaries, NRS note 4). Scotland only: no "
                "England, Wales or Northern Ireland and no UK total. Council areas and NHS "
                "boards overlap in space: never add across them. Clackmannanshire and "
                "Stirling are published separately AND combined; the combined row is not "
                "their sum of rates."
            ),
            frequency="annual",
            unit=(
                "per 100,000 (ESP2013) / per 100,000 under 75 (ESP2013) / deaths / deaths "
                "under 75: see each row's unit"
            ),
            definition=(
                "Age-standardised death rates per 100,000 population, standardised to the "
                "2013 European Standard Population (top age band 90+), with NRS lower and "
                "upper 95% confidence limits, and the number of deaths, by year of "
                "REGISTRATION, sex, underlying cause (ICD-10) and area. Scotland 1994-2025; "
                "council areas and NHS boards 2006-2025; all ages and under 75."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.deaths_scotland",
            curated_path="curated/observations.csv",
            update_cadence="annual (November); the 2025 edition was published 3 Nov 2026",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Eight sheets read (Table1, 2, 3CA, 3HB, 4CA, 4HB, 5, 6). Each row gives up "
                "to two observations: the age-standardised rate (value; limits in notes "
                "ci95_lower / ci95_upper, unchanged) and the number of deaths. Period = 1 "
                "January to 31 December of the registration year. notes carry series, table "
                "(sheet the number was first read from), sex (all = NRS Persons; male; "
                "female; age_sex_standardised = NRS 'Age and sex standardised', rate only), "
                "age_scope (all ages / under 75; also in the unit), cause (publisher's title) "
                "with icd10 from the Definitions sheet (omitted where NRS gives [z]), basis, "
                "geo_level and area_type. NRS publishes area names without codes: GSS codes "
                "were mapped from the ONS local-areas workbook (S12 council areas, S08 "
                "health boards); the connector stops if a name has none. A number printed in "
                "two sheets is stored once and the copies are checked equal (Scotland rows of "
                "Tables 3-6 repeat Tables 1-2). [z] cells are skipped; [l] rates are stored "
                "as observation_status=suppressed with an empty value and gap=l, and their "
                "death counts are stored. NOT STORED: Scotland all-cause death counts "
                "(People 01 owns total deaths; switch STORE_NATIONAL_TOTAL_COUNTS); Table7-12 "
                "(SIMD quintiles, urban-rural classification); the Charts workbook; the "
                "methodology PDF. No derivation, rounding, summing or interpolation."
            ),
            caveats=(
                "REGISTRATIONS, not occurrences: a death counts in the year it was registered "
                "(the workbook column is 'Registration year'). Scotland's statutory "
                "registration period (8 days) was named in the brief; the workbook and the "
                "NRS pages read do not state it, so it is context, not verified here. Deaths "
                "registered late (for example after a fatal accident inquiry or a "
                "procurator fiscal investigation) fall in a later year. Never join to an "
                "occurrence series. SCOTLAND ONLY: England and Wales (ONS, includes "
                "non-residents), Northern Ireland (NISRA) and Scotland use different "
                "registrars, area-of-residence rules and population bases; never sum them into "
                "a UK total. NRS counts deaths by usual residence if in Scotland, otherwise "
                "by place of death. Rates are age-standardised to ESP2013 with a single 90+ "
                "band (NRS did not use separate 90-94 and 95+ bands because population "
                "estimates are not available by single year there), so they are not "
                "identical to ONS ASMRs unless the same upper band is used; compare nations "
                "with this stated. 'Persons' is NRS's own standardised rate, not the mean of "
                "males and females; 'Age and sex standardised' is that mean. Under-75 rates "
                "are a different measure from all-age rates and carry their own unit. "
                "Areas: small populations make council-area, NHS-board-by-cause and "
                "under-75 rates volatile: NRS asks for caution and flags unreliable rates "
                "with [l] (kept as suppressed rows: 19 in Table5, 81 in Table6). Check the "
                "death count before reading a rate; for probable suicide (ICD-10 X60-X84, "
                "Y10-Y34, Y870, Y872, NRS note 6: age thresholds apply and the series was "
                "revised) use the publisher's definition only, never method of death, no "
                "rate under 20 deaths, no ranking language, and show the Samaritans line "
                "(116 123). 'Drug use' was called 'drug misuse' before 2026 (note 7). "
                "Causes: ICD-9 before 2000, ICD-10 from 2000; a WHO update implemented in "
                "2011 breaks accidents and probable suicide; dementia and Alzheimer's ICD-9 "
                "codes before 2000 are not comparable (note 3). Cause rows are 'selected "
                "causes', not a full list: 'All other causes of death' appears only in "
                "Tables 5-6 (board level, persons). COVID-19 is ICD-10 U07 (2020 on); the "
                "COVID-19 row for Western Isles in 2020 (Tables 5 and 6) is simply not "
                "published (no row, not a zero). Revisions: NRS recalculated 2023 and 2024 rates with updated "
                "mid-year population estimates, so older NRS editions differ. NHS board "
                "boundaries are the 2014 ones. All rows are 'final': NRS marks no annual "
                "figure provisional (weekly, monthly and quarterly releases are provisional "
                "until finalised each autumn). Accredited official statistics (NRS general "
                "background page)."
            ),
            revision_notes=(
                "Pinned the 2025 edition (published 3 Nov 2026), retrieved 2026-12-09. The 2024 "
                "edition sits at a separate NRS address and is not pinned. Rates for 2023 and "
                "2024 in this edition were updated for revised mid-2023 and mid-2024 "
                "populations (cover sheet)."
            ),
            related_indicator_ids=[
                "deaths-registered-ew",
                "deaths-northern-ireland",
                "deaths-by-cause-ew",
                "population-components-of-change",
                "life-expectancy-nations-ages",
            ],
            open_questions=[
                "Tables 7-12 (SIMD quintile and urban-rural classification rates) are not "
                "stored. The owner decides whether they become a separate registry row; SIMD "
                "versions change inside the series (note 5).",
                "Scotland all-cause death counts are not stored (People 01 owns total "
                "deaths, mid-year basis). Orchestrator to confirm, as for deaths-registered-ew "
                "(set STORE_NATIONAL_TOTAL_COUNTS = True and re-run to store them).",
            ],
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_deaths(self.data_root / PIN.raw_path)


def _first(cells: Sequence[Cell], **match: object) -> Cell | None:
    for item in cells:
        if all(getattr(item, k) == v for k, v in match.items()):
            return item
    return None


def check_cells(cells: Sequence[Cell]) -> list[str]:
    """Reconcile the parsed workbook with itself and with the NRS Vital Events 2025 tables."""
    failures: list[str] = []
    try:
        unique_cells(cells)  # raises if two sheets disagree about the same number
    except ValueError as err:
        failures.append(str(err))
    by_key = {c.key: c for c in cells}

    def get(scope: str, code: str, year: int, sex: str, cause: str) -> Cell | None:
        return by_key.get((scope, code, year, sex, cause))

    sc = SCOTLAND[0]
    # NRS Registrar General's annual tables 2025 (published 25 Aug 2026): 61,726 deaths
    # registered in 2025 and 62,291 in 2024; ASMR 1,074 (+-8) persons, 1,238 (+-13) males,
    # 935 (+-10) females, per 100,000.
    for year, want in ((2025, 61_726), (2024, 62_291)):
        c = get("all ages", sc, year, "all", ALL_CAUSES)
        if c is None or c.deaths != want:
            failures.append(f"Scotland deaths {year}: got {c and c.deaths}, expected {want}")
    for sex, rate, half in (("all", 1074, 8), ("male", 1238, 13), ("female", 935, 10)):
        c = get("all ages", sc, 2025, sex, ALL_CAUSES)
        if c is None or c.rate is None or c.lcl is None or c.ucl is None:
            failures.append(f"Scotland ASDR 2025 {sex}: missing")
        elif round(c.rate) != rate or round((c.ucl - c.lcl) / 2) != half:
            failures.append(f"Scotland ASDR 2025 {sex}: {c.rate} +-{(c.ucl - c.lcl) / 2}, expected {rate} +-{half}")
    # Male + female = persons (deaths), every year, both age scopes.
    for scope in ("all ages", "under 75"):
        for year in YEARS_NATIONAL:
            m, f, p = (get(scope, sc, year, s, ALL_CAUSES) for s in ("male", "female", "all"))
            if None in (m, f, p) or m.deaths + f.deaths != p.deaths:
                failures.append(f"male + female != persons, {scope} {year}")
    # Council areas and NHS boards each add up to Scotland (persons, all causes).
    for scope in ("all ages", "under 75"):
        for year in YEARS_AREA:
            total = get(scope, sc, year, "all", ALL_CAUSES).deaths  # type: ignore[union-attr]
            councils = sum(
                c.deaths for c in cells
                if c.age_scope == scope and c.year == year and c.sex == "all"
                and c.cause == ALL_CAUSES and c.geo_level == "council_area" and c.table.endswith("CA")
            )
            boards = sum(
                c.deaths for c in cells
                if c.age_scope == scope and c.year == year and c.sex == "all"
                and c.cause == ALL_CAUSES and c.geo_level == "health_board" and c.table.endswith("HB")
            )
            if councils != total:
                failures.append(f"32 council areas {councils} != Scotland {total}, {scope} {year}")
            if boards != total:
                failures.append(f"14 NHS boards {boards} != Scotland {total}, {scope} {year}")
            a, b = get(scope, "S12000005", year, "all", ALL_CAUSES), get(scope, "S12000030", year, "all", ALL_CAUSES)
            comb = get(scope, COMBINED_CODE, year, "all", ALL_CAUSES)
            if None in (a, b, comb) or a.deaths + b.deaths != comb.deaths:
                failures.append(f"Clackmannanshire + Stirling != combined, {scope} {year}")
    # Board causes (Table5/6) add up to all causes in every board-year.
    for scope in ("all ages", "under 75"):
        for year in YEARS_AREA:
            for code in BOARD_CODES.values():
                parts = [
                    c.deaths for c in cells
                    if c.age_scope == scope and c.year == year and c.code == code
                    and c.sex == "all" and c.table in ("Table5", "Table6") and c.cause != ALL_CAUSES
                ]
                total = get(scope, code, year, "all", ALL_CAUSES)
                if total is None or sum(parts) != total.deaths:
                    failures.append(f"causes != all causes: {code} {scope} {year}")
    # Age-and-sex standardised rate = mean of male and female rates (NRS methodology).
    for c in cells:
        if c.sex == "age_sex_standardised" and c.table in ("Table1", "Table2"):
            m, f = get(c.age_scope, sc, c.year, "male", c.cause), get(c.age_scope, sc, c.year, "female", c.cause)
            if m is None or f is None or abs((m.rate + f.rate) / 2 - c.rate) > 5e-4:
                failures.append(f"age-sex rate != mean(M,F): {c.table} {c.year} {c.cause}")
    # Every published interval brackets its rate.
    for c in cells:
        if c.rate is not None and not (c.lcl <= c.rate <= c.ucl):
            failures.append(f"rate outside interval: {c.table} {c.code} {c.year} {c.sex} {c.cause}")
    # Coverage.
    wants = {
        "council_area": 32, "health_board": 14, "combined_council_area": 1,
    }
    for level, want in wants.items():
        got = {c.code for c in cells if c.geo_level == level}
        if len(got) != want:
            failures.append(f"{level}: {len(got)} areas, expected {want}")
    return failures


def main() -> None:
    connector = DeathsScotlandConnector()
    evidence = connector.ensure_pins()
    workbook = connector.data_root / PIN.raw_path
    cells = read_cells(workbook)
    failures = check_cells(cells)
    if failures:
        raise SystemExit("Reconciliation failed:\n" + "\n".join(failures[:40]))
    observations = to_observations(cells)
    connector.write_hand_off(evidence, observations)
    print(f"published cells read: {len(cells)}")
    print(f"observations: {len(observations)}")
    print("reconciliation checks passed")


if __name__ == "__main__":
    main()
