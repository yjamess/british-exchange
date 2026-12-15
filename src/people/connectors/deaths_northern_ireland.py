"""NISRA Registrar General Annual Report 2025: deaths tables, Northern Ireland.

PE-G2-04G, indicator ``deaths-northern-ireland``.

Plain-language approach:
1. Pin one NISRA workbook. The landing page (checked 2026-12-09) lists "Deaths 2025
   Tables" (Excel, 844 KB; the same tables as ODS) for the Registrar General Annual
   Report 2025 Deaths, published 19 November 2026. The file is called
   ``Section 5 - Death_Tables_2025_0.xlsx`` on the NISRA site (stored here with
   underscores). The cover sheet says the data are final and cover deaths
   registered up to December 2025.
2. Read six of the 25 tables and check a seventh:
   - Table 5.3   crude death rates by sex and age band, Northern Ireland, 2015-2025
   - Table 5.4a  deaths by sex, age band and Health and Social Care Trust, 2025
   - Table 5.4b  deaths by sex, age band and Local Government District, 2025
   - Table 5.6a  deaths by Health and Social Care Trust, 1974-2025
   - Table 5.6b  deaths by Local Government District, 2008-2025
   - Table 5.7b  age-standardised mortality rate (ESP2013) by sex, Northern
                 Ireland and Local Government District, 2015-2025
   - Table 5.1   deaths by sex, 1887-2025: read for checks only.
   NISRA's own Table 5.7a (ASMR by Health and Social Care Trust) is labelled "Not
   available": rebased population estimates for 2012 onwards do not exist at trust
   level (cover note 8). So there are NO trust rates here, and none are invented.
   The other tables (monthly registrations, certificates, country of birth, place
   of death, excess deaths, ethnicity, single year of age) are not read.
3. Every published number becomes one observation, exactly as published. The ASMR
   (standardised to the 2013 European Standard Population, note 9) comes with NO
   confidence limits in this workbook, so none are stored.

Choices worth knowing (also in the manifest):
- REGISTRATION basis (Definitions sheet): a death counts in the year it was
  registered, for deaths that occurred in Northern Ireland (including non-residents),
  and excludes Northern Ireland residents who died elsewhere. Geographies follow
  usual residence if in Northern Ireland, otherwise the place of death.
- Northern Ireland only. No UK total, none built. Nations stay side by side.
- National all-cause death COUNTS for Northern Ireland (Tables 5.1 and the "Northern
  Ireland" column / row of 5.4 and 5.6b) are read and checked but not stored
  (``STORE_NATIONAL_TOTAL_COUNTS``), the same ruling as ``deaths-registered-ew``
  (orchestrator, 2026-12-02): People 01 ``population-components-of-change`` holds
  total deaths on a mid-year basis. Age-band counts and every Trust and District
  count are stored. Total deaths 2025 are checked at 17,754 (NISRA landing page).
- NISRA publishes no GSS code for the five trusts. They are keyed by their NHS ODS
  organisation codes (ZT001 to ZT005, Digital Health and Care Northern Ireland, ODS
  reference data), stated in the manifest. Local Government Districts use their GSS
  codes (N09...), the same as in the ONS local-areas workbook.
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
from ._pinned import NOT_PUBLISHED_FLAGS, Pin, clean_label, notes_line, require, to_number

INDICATOR_ID = "deaths-northern-ireland"
SOURCE_LANDING = "https://www.nisra.gov.uk/publications/registrar-general-annual-report-2025-deaths"
PIN = Pin(
    url=(
        "https://www.nisra.gov.uk/system/files/statistics/2026-11/"
        "Section%205%20-%20Death_Tables_2025_0.xlsx"
    ),
    raw_path="raw/2026-12-09/Section_5_-_Death_Tables_2025_0.xlsx",
    sha256="5522b49e61ae9c1ae96419593429d6e7d22a4f28800c8c071d0ba7d96830b8ea",
    release_date="2026-11-19",
)
SOURCE_VERSION = "NISRA Registrar General Annual Report 2025, Deaths tables (19 Nov 2026)"
NOTION_URL = "https://app.notion.com/p/42a65471768581b7aa54d7da1d6a6831"

# Switch on to also store the national all-cause death COUNTS (Table 5.1, and the Northern
# Ireland all-ages row / column of 5.4a, 5.4b, 5.6b). Off by default: People 01 owns total deaths.
STORE_NATIONAL_TOTAL_COUNTS = False

UNIT_COUNT = "deaths (registered)"
UNIT_CRUDE = "per 1,000 population (crude)"
UNIT_ASMR = "per 100,000 population (ESP2013 age-standardised)"

NI = ("N92000002", "Northern Ireland")
EXPECTED_TOTAL_2025 = 17_754  # NISRA landing page and Table 5.1

# GSS codes (N09...) as printed in the ONS Life expectancy for local areas workbook;
# keys are NISRA's names with "&" written as "and".
DISTRICT_CODES = {
    "Antrim and Newtownabbey": "N09000001",
    "Armagh City, Banbridge and Craigavon": "N09000002",
    "Belfast": "N09000003",
    "Causeway Coast and Glens": "N09000004",
    "Derry City and Strabane": "N09000005",
    "Fermanagh and Omagh": "N09000006",
    "Lisburn and Castlereagh": "N09000007",
    "Mid and East Antrim": "N09000008",
    "Mid Ulster": "N09000009",
    "Newry, Mourne and Down": "N09000010",
    "Ards and North Down": "N09000011",
}
# NHS ODS organisation codes for the five Health and Social Care Trusts (not GSS codes).
TRUST_CODES = {
    "Belfast HSC Trust": "ZT001",
    "Northern HSC Trust": "ZT002",
    "Southern HSC Trust": "ZT003",
    "South Eastern HSC Trust": "ZT004",
    "Western HSC Trust": "ZT005",
}
SEX = {"All Persons": "all", "Persons": "all", "Males": "male", "Females": "female"}
BLOCK_TITLES = frozenset(SEX)


@dataclass(slots=True)
class Cell:
    """One published number, before it becomes an Observation."""

    table: str
    series: str  # "deaths", "crude death rate", "age-standardised mortality rate"
    code: str
    label: str
    geo_level: str
    year: int
    sex: str
    age_group: str
    value: float

    @property
    def key(self) -> tuple[str, str, int, str, str]:
        return (self.series, self.code, self.year, self.sex, self.age_group)

    @property
    def is_national_total(self) -> bool:
        return self.series == "deaths" and self.code == NI[0] and self.age_group == "all ages"


def canonical_area(raw: object) -> tuple[str, str, str]:
    """(code, label, geo_level) for a NISRA area name. Fails on an unmapped name."""
    name = clean_label(raw).replace("&", "and")
    name = " ".join(name.split())
    if name == NI[1]:
        return NI[0], NI[1], "country"
    if name in DISTRICT_CODES:
        return DISTRICT_CODES[name], name, "local_government_district"
    if name in TRUST_CODES:
        return TRUST_CODES[name], name, "hsc_trust"
    raise ValueError(f"No code for NISRA area {raw!r}")


def age_label(raw: object) -> str:
    """'Aged\\n1-4' -> '1-4'; 'All Ages' / 'All Persons\\nAll ages' -> 'all ages'."""
    text = clean_label(raw)
    for sex in ("All Persons", "Persons", "Males", "Females"):
        if text.startswith(sex):
            text = text[len(sex) :].strip()
    text = text.removeprefix("Aged").strip()
    return "all ages" if text.lower() == "all ages" else text


def blocks(ws, first_header: str) -> Iterator[tuple[str, list[str], list[tuple]]]:
    """Yield (sex, header, rows) for each stacked block.

    A block is a title row (All Persons / Persons / Males / Females) then a header row
    starting ``first_header`` then data rows until a blank row or the next title.
    """
    rows = list(ws.iter_rows(values_only=True))
    i = 0
    while i < len(rows) - 1:
        title = clean_label(rows[i][0]) if rows[i] and rows[i][0] is not None else ""
        nxt = rows[i + 1]
        if title in BLOCK_TITLES and nxt and clean_label(nxt[0]) == first_header:
            header = [clean_label(c) for c in nxt]
            data: list[tuple] = []
            j = i + 2
            while j < len(rows) and rows[j] and rows[j][0] is not None:
                if clean_label(rows[j][0]) in BLOCK_TITLES:
                    break
                data.append(rows[j])
                j += 1
            yield SEX[title], header, data
            i = j
        else:
            i += 1


def _number(raw: object, where: str) -> float | None:
    value, flag = to_number(raw)
    if value is None and flag not in NOT_PUBLISHED_FLAGS:
        raise ValueError(f"{where}: unexpected symbol {flag!r}")
    return value


def parse_crude(wb) -> list[Cell]:
    """Table 5.3: crude rates, Northern Ireland, by sex and age band."""
    out: list[Cell] = []
    for sex, header, data in blocks(wb["5.3"], "Year"):
        ages = [age_label(h) for h in header[1:]]
        for row in data:
            year = int(row[0])
            for idx, age in enumerate(ages, start=1):
                value = _number(cell(row, idx), f"5.3 {year} {age}")
                if value is not None:
                    out.append(Cell("Table 5.3", "crude death rate", NI[0], NI[1], "country",
                                    year, sex, age, value))
    return out


def parse_age_tables(wb) -> list[Cell]:
    """Tables 5.4a and 5.4b: 2025 deaths by sex, age band and area."""
    out: list[Cell] = []
    for name in ("5.4a", "5.4b"):
        for sex, header, data in blocks(wb[name], "Area"):
            ages = [age_label(h) for h in header[1:]]
            for row in data:
                code, label, level = canonical_area(row[0])
                for idx, age in enumerate(ages, start=1):
                    value = _number(cell(row, idx), f"{name} {label} {age}")
                    if value is not None:
                        out.append(Cell(f"Table {name}", "deaths", code, label, level, 2025,
                                        sex, age, value))
    return out


def parse_year_columns(wb, name: str, *, header_first: str, series: str, by_sex: bool) -> list[Cell]:
    """Tables 5.6a / 5.6b / 5.7b: one row per year, one column per area."""
    out: list[Cell] = []
    sheet = wb[name]
    if by_sex:
        parts = list(blocks(sheet, header_first))
    else:
        rows = list(sheet.iter_rows(values_only=True))
        start = next(i for i, r in enumerate(rows) if r and clean_label(r[0]) == header_first)
        header = [clean_label(c) for c in rows[start]]
        data = [r for r in rows[start + 1 :] if r and isinstance(r[0], (int, float))]
        parts = [("all", header, data)]
    for sex, header, data in parts:
        areas = [(idx, canonical_area(h)) for idx, h in enumerate(header) if idx and h]
        for row in data:
            year = int(row[0])
            for idx, (code, label, level) in areas:
                value = _number(cell(row, idx), f"{name} {year} {label}")
                if value is not None:
                    out.append(Cell(f"Table {name}", series, code, label, level, year, sex,
                                    "all ages", value))
    return out


def read_cells(workbook: Path) -> list[Cell]:
    wb = load_workbook(workbook, read_only=False, data_only=True)
    try:
        cells = (
            parse_age_tables(wb)  # first, so 2025 counts keep their sex x age table
            + parse_year_columns(wb, "5.6a", header_first="Year of registration", series="deaths", by_sex=False)
            + parse_year_columns(wb, "5.6b", header_first="Year of registration", series="deaths", by_sex=False)
            + parse_crude(wb)
            + parse_year_columns(wb, "5.7b", header_first="Year of Registration",
                                 series="age-standardised mortality rate", by_sex=True)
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
        elif seen.value != item.value:
            raise ValueError(f"{seen.table} and {item.table} disagree at {item.key}")
    return list(first.values())


UNITS = {"deaths": UNIT_COUNT, "crude death rate": UNIT_CRUDE,
         "age-standardised mortality rate": UNIT_ASMR}


def to_observations(cells: Sequence[Cell]) -> list[Observation]:
    keyed: list[tuple[tuple, Observation]] = []
    for item in unique_cells(cells):
        if item.is_national_total and not STORE_NATIONAL_TOTAL_COUNTS:
            continue
        obs = Observation(
            indicator_id=INDICATOR_ID,
            period_start=f"{item.year}-01-01",
            period_end=f"{item.year}-12-31",
            geography_code=item.code,
            geography_label=item.label,
            value=item.value,
            unit=UNITS[item.series],
            observation_status="final",
            source_version=SOURCE_VERSION,
            notes=notes_line(
                series=item.series,
                table=item.table,
                sex=item.sex,
                age_group=item.age_group,
                basis="registration",
                geo_level=item.geo_level,
            ),
        )
        keyed.append(((item.code, item.series, item.sex, item.age_group, item.year), obs))
    require(keyed, INDICATOR_ID)
    keyed.sort(key=lambda pair: pair[0])
    return [obs for _key, obs in keyed]


def parse_deaths(workbook: Path) -> list[Observation]:
    return to_observations(read_cells(workbook))


class DeathsNorthernIrelandConnector(HealthPinConnector):
    pins = (PIN,)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Deaths, Northern Ireland (NISRA: counts, crude and age-standardised rates)",
            sector="people-society",
            publisher="Northern Ireland Statistics and Research Agency (NISRA)",
            source_url=SOURCE_LANDING,
            series_id=(
                "Registrar General Annual Report 2025, Deaths tables: 5.3, 5.4a, 5.4b, 5.6a, "
                "5.6b, 5.7b (5.1 checked)"
            ),
            geography=(
                "Northern Ireland (N92000002); 11 Local Government Districts (N09000001 to "
                "N09000011, 2015 boundaries); 5 Health and Social Care Trusts (keyed by NHS "
                "ODS organisation codes ZT001 to ZT005 because NISRA prints no geography "
                "code; ZT001 Belfast, ZT002 Northern, ZT003 Southern, ZT004 South Eastern, "
                "ZT005 Western). Northern Ireland only: no other nation, no UK total. "
                "Districts and Trusts overlap in space and cut each other's areas: never "
                "add across them."
            ),
            frequency="annual",
            unit="deaths / per 1,000 (crude) / per 100,000 (ESP2013): see each row's unit",
            definition=(
                "Deaths registered in Northern Ireland in the calendar year of registration "
                "(deaths that occurred in Northern Ireland, including non-residents; "
                "excluding residents who died elsewhere): counts by Trust (1974-2025), "
                "District (2008-2025), and sex x age band for Trusts and Districts (2025); "
                "crude death rates by sex and age band (2015-2025); age-standardised "
                "mortality rates (2013 European Standard Population, per 100,000) by sex "
                "for Northern Ireland and Districts (2015-2025)."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.deaths_northern_ireland",
            curated_path="curated/observations.csv",
            update_cadence="annual (November); next release Autumn 2027 (workbook cover)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Six tables read; one more (5.1) read for checks. Each published number -> one "
                "observation. Period = 1 January to 31 December of the registration year. "
                "notes carry series (deaths / crude death rate / age-standardised mortality "
                "rate), table (sheet first read from), sex (all = NISRA 'Persons'; male; "
                "female), age_group (NISRA band: 0, 1-4, 5-9 ... 85-89, 90+ in Tables 5.4; "
                "0, 1-4, 5-9, 10-14, 15-24 ... 75-84, 85+ in Table 5.3; 'all ages' where no "
                "band applies), basis=registration and geo_level (country / "
                "local_government_district / hsc_trust). Area names: 'and' for '&'; GSS "
                "codes for districts, NHS ODS codes for trusts (see geography). A number in "
                "two tables (2025 Trust and District all-age counts appear in 5.4 and 5.6) "
                "is stored once; copies are checked equal. NOT STORED: Northern Ireland "
                "all-cause death COUNTS (Table 5.1; the Northern Ireland row/column of 5.4a, "
                "5.4b, 5.6b) because People 01 owns total deaths (switch "
                "STORE_NATIONAL_TOTAL_COUNTS); Table 5.2 (single year of age), 5.5 (monthly "
                "registration), 5.8 to 5.17 (certificate, country of birth, place and month "
                "of death, excess deaths, average age, ethnicity). Table 5.7a (ASMR by Trust) "
                "has no data: NISRA labels it 'Not available'. No ESP2013 rate, interval, "
                "population or total was derived or invented. No rounding, summing or "
                "interpolation."
            ),
            caveats=(
                "REGISTRATIONS, not occurrences: a death counts in the year it was registered "
                "(Definitions sheet; note 14: some deaths are registered in a later year). "
                "Suicide, drug and alcohol deaths are the most delayed (coroner). Never "
                "join to an occurrence series (Table 5.16 is by month of occurrence and is "
                "not stored). Deaths are all those that occurred in Northern Ireland, "
                "INCLUDING non-residents, and EXCLUDING Northern Ireland residents who died "
                "outside it; geography is usual residence if in Northern Ireland, otherwise "
                "place of death (Definitions). NORTHERN IRELAND ONLY: England and Wales (ONS, "
                "includes non-residents in its combined figure), Scotland (NRS) and Northern "
                "Ireland use different registrars and bases; never sum them into a UK total. "
                "ASMR is NISRA's own, standardised to ESP2013 and expressed per 100,000 "
                "(note 9); NISRA publishes NO confidence limits for it, so none are stored "
                "and none should be invented. The NRS Scotland page says NISRA does not "
                "publish ESP rates; the 2025 workbook does (Table 5.7b), so that page is "
                "out of date. Table 5.7b gives Northern Ireland and Districts only; there "
                "is NO Trust rate (rebased population estimates for 2012 onwards are not "
                "available at Trust level, notes 8 and the Table 5.7a header). Rates use "
                "the rebased mid-year population estimates up to 2020 and current ones from "
                "2021 (NISRA series page), and are revised when population estimates are, so "
                "older editions differ. Crude rates (Table 5.3) are per 1,000 population and "
                "are NOT age-standardised: do not compare areas or years with them without "
                "that caveat; age-0 rates are per 1,000 population, not per 1,000 live "
                "births (note 7); some rates are published as 0 in small age bands (for "
                "example females aged 1-4, 2023). Trust counts (5.6a) have no rates. Table 5.4 "
                "counts are for 2025 only and small cells (0 to 4 deaths) are published "
                "unrounded; handle disclosure and volatility with care. District counts "
                "2008-2024 come from Table 5.6b, whose sheet title says '2008 to 2025' and "
                "whose Contents row says '2008 to 2024': the workbook holds 2025. Table 5.6a "
                "starts in 1974 and uses today's five Trust names for every year; the "
                "workbook does not say how years before the 2007 reorganisation of the "
                "Trusts were allocated, so read the early Trust counts with care. Observations are 'final': the cover says the data are final. NISRA "
                "accredited official statistics (OSR review April 2012). Quarterly "
                "provisional totals differ by one death (Q4 2025 release: 17,755; final: "
                "17,754)."
            ),
            revision_notes=(
                "Pinned the 2025 report tables (published 19 Nov 2026), retrieved 2026-12-09. "
                "The file name ends '_0' on the NISRA site (an updated upload); the checksum "
                "is recorded in raw_evidence. Earlier reports are not pinned."
            ),
            related_indicator_ids=[
                "deaths-registered-ew",
                "deaths-scotland",
                "population-components-of-change",
                "life-expectancy-nations-ages",
            ],
            open_questions=[
                "Northern Ireland all-cause death counts are not stored (People 01 owns total "
                "deaths, mid-year basis; same ruling as deaths-registered-ew). Orchestrator to "
                "confirm; set STORE_NATIONAL_TOTAL_COUNTS = True and re-run to store them "
                "(Table 5.1, 1887-2025, and the NI all-ages cells).",
                "Health and Social Care Trusts use NHS ODS codes (ZT001-ZT005) as keys because "
                "NISRA gives no geography code. Orchestrator to confirm, or supply a GSS-style "
                "Trust code, before any map uses them.",
                "No ASMR confidence limits and no Trust ASMR exist in the source. Do not "
                "derive them without the population base.",
            ],
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_deaths(self.data_root / PIN.raw_path)


def check_workbook(workbook: Path, cells: Sequence[Cell]) -> list[str]:
    """Reconcile with the NISRA landing page figure and within the workbook."""
    failures: list[str] = []
    try:
        unique_cells(cells)
    except ValueError as err:
        failures.append(str(err))
    wb = load_workbook(workbook, read_only=False, data_only=True)
    try:
        t51 = {
            int(r[0]): r for r in wb["5.1"].iter_rows(min_row=6, values_only=True)
            if r and isinstance(r[0], (int, float))
        }
        trust_sheet_empty = not any(
            r and any(c is not None for c in r)
            for r in wb["5.7a"].iter_rows(min_row=4, values_only=True)
        )
        total_5_4b = next(
            r for r in wb["5.4b"].iter_rows(min_row=6, max_row=6, values_only=True)
        )
        total_5_4a = next(
            r for r in wb["5.4a"].iter_rows(min_row=6, max_row=6, values_only=True)
        )
        rows_5_6b = {
            int(r[0]): r for r in wb["5.6b"].iter_rows(min_row=6, values_only=True)
            if r and isinstance(r[0], (int, float))
        }
    finally:
        wb.close()
    if not trust_sheet_empty:
        failures.append("Table 5.7a now has data: Trust ASMRs are published, extend the connector")
    # Headline: 17,754 deaths registered in 2025 (NISRA landing page).
    if t51[2025][1] != EXPECTED_TOTAL_2025:
        failures.append(f"Table 5.1 deaths 2025: {t51[2025][1]}, expected {EXPECTED_TOTAL_2025}")
    if t51[2025][2] + t51[2025][3] != t51[2025][1]:
        failures.append("Table 5.1: males + females != all deaths, 2025")
    if total_5_4a[1] != EXPECTED_TOTAL_2025 or total_5_4b[1] != EXPECTED_TOTAL_2025:
        failures.append(f"Tables 5.4a/5.4b NI 2025 total: {total_5_4a[1]}, {total_5_4b[1]}")
    by_key = {c.key: c for c in cells}

    def val(series: str, code: str, year: int, sex: str, age: str) -> float | None:
        c = by_key.get((series, code, year, sex, age))
        return None if c is None else c.value

    # 5.6b: 11 districts add up to Northern Ireland and to Table 5.1, 2008-2025.
    for year, row in rows_5_6b.items():
        if row[1] != t51[year][1]:
            failures.append(f"Table 5.6b NI {year}: {row[1]} != Table 5.1 {t51[year][1]}")
        districts = sum(
            val("deaths", code, year, "all", "all ages") or 0 for code in DISTRICT_CODES.values()
        )
        if districts != row[1]:
            failures.append(f"districts {districts} != Northern Ireland {row[1]}, {year}")
    # 5.6a: five trusts add up to Table 5.1, 1974-2025.
    for year in range(1974, 2026):
        trusts = sum(
            val("deaths", code, year, "all", "all ages") or 0 for code in TRUST_CODES.values()
        )
        if trusts != t51[year][1]:
            failures.append(f"trusts {trusts} != Table 5.1 {t51[year][1]}, {year}")
    # 5.4: age bands add up to All ages, males + females = persons, every area, 2025.
    areas = {c.code for c in cells if c.table in ("Table 5.4a", "Table 5.4b")}
    for code in areas:
        for sex in ("all", "male", "female"):
            bands = [
                c.value for c in unique_cells(cells)
                if c.key[0] == "deaths" and c.code == code and c.year == 2025 and c.sex == sex
                and c.table in ("Table 5.4a", "Table 5.4b") and c.age_group != "all ages"
            ]
            total = val("deaths", code, 2025, sex, "all ages")
            if len(bands) != 20:
                failures.append(f"{code} {sex}: {len(bands)} age bands, expected 20")
            elif total is not None and sum(bands) != total:
                failures.append(f"{code} {sex}: age bands {sum(bands)} != all ages {total}")
        m, f, p = (val("deaths", code, 2025, s, "all ages") for s in ("male", "female", "all"))
        if None not in (m, f, p) and m + f != p:
            failures.append(f"{code}: male + female != persons, 2025")
    # ASMR: persons lies between female and male; 12 areas x 11 years x 3 sexes present.
    asmr_codes = [NI[0], *DISTRICT_CODES.values()]
    for code in asmr_codes:
        for year in range(2015, 2026):
            p, m, f = (val("age-standardised mortality rate", code, year, s, "all ages")
                       for s in ("all", "male", "female"))
            if None in (p, m, f):
                failures.append(f"ASMR missing: {code} {year}")
            elif not f <= p <= m:
                failures.append(f"ASMR persons outside female-male range: {code} {year}")
    return failures


def main() -> None:
    connector = DeathsNorthernIrelandConnector()
    evidence = connector.ensure_pins()
    workbook = connector.data_root / PIN.raw_path
    cells = read_cells(workbook)
    failures = check_workbook(workbook, cells)
    if failures:
        raise SystemExit("Reconciliation failed:\n" + "\n".join(failures[:40]))
    observations = to_observations(cells)
    connector.write_hand_off(evidence, observations)
    print(f"published cells read: {len(cells)}")
    print(f"observations: {len(observations)}")
    print("reconciliation checks passed")


if __name__ == "__main__":
    main()
