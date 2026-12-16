"""ONS Deaths registered in England and Wales — Series DR, 2025 edition (25 Sep 2026).

PE-G2-04C, indicator ``deaths-registered-ew``.

Plain-language approach:
1. Pin one ONS workbook (``annualdeathregistrations2025.xlsx``, 11.4 MB, twelve
   tables). The ONS release page lists this as the newest edition.
2. Read four of the twelve tables. Each table is a flat list: one row per year
   (x area, sex, age group or cause), with a header row.

   - Table_1  country x sex, 1838-2025: crude rate, age-standardised rate (ASMR)
     and its lower / upper limits. (Infant and neonatal columns belong to the
     infant-health domain and are not read.)
   - Table_2  area of usual residence x sex, 2016-2025: deaths, ASMR and limits,
     for regions, counties, districts, unitary authorities, boroughs and Welsh
     local health boards. Its country rows repeat Table_1 and are only checked.
   - Table_4  leading causes of death by sex and age group, 2016-2025: deaths and
     percentage of all deaths, for England and Wales combined, England and Wales.
   - Table_10 age-specific mortality rates by sex, 2016-2025, with limits.
3. Every number becomes one observation, exactly as published. ``[x]`` and ``[z]``
   cells (not available / not applicable) are skipped, never turned into zero.
   ``[u]`` (fewer than 20 deaths, rate may be unreliable) is kept and flagged.

Choices worth knowing (also in the manifest):
- REGISTRATIONS, not occurrences: a death is counted in the year it was
  registered. Never join this to a death-occurrence series.
- Total deaths are owned by People 01 (``population-components-of-change``). The
  national all-cause COUNT column of Table_1 (and the three country rows of
  Table_2) therefore is NOT stored unless ``STORE_NATIONAL_TOTAL_COUNTS`` is
  switched on. It is read and checked. Counts for regions, areas and causes are
  stored: they are not national totals.
- England and Wales combined (K04000001) includes deaths of non-residents;
  England and Wales separately exclude them, so England + Wales is less than
  England and Wales. Never add the three.
- ESP2013 = 2013 European Standard Population (ONS note 4).
"""

from __future__ import annotations

from pathlib import Path
from typing import Iterator, Sequence

from openpyxl import load_workbook

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._health_common import HealthPinConnector, cell
from ._pinned import NOT_PUBLISHED_FLAGS, Pin, notes_line, ons_file_url, require, to_number

INDICATOR_ID = "deaths-registered-ew"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/"
    "deaths/datasets/deathsregisteredinenglandandwalesseriesdrreferencetables"
)
BULLETIN_URL = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/"
    "deaths/bulletins/deathsregistrationsummarytables/2025"
)
PIN = Pin(
    url=ons_file_url(
        "/peoplepopulationandcommunity/birthsdeathsandmarriages/deaths/datasets/"
        "deathsregisteredinenglandandwalesseriesdrreferencetables/2025/"
        "annualdeathregistrations2025.xlsx"
    ),
    raw_path="raw/2026-12-02/annualdeathregistrations2025.xlsx",
    sha256="37f23e41db68f6754b7d98b664482e630443460862a3ff327a03bdb5946899ee",
    release_date="2026-09-25",
)
SOURCE_VERSION = "ONS Deaths registered in England and Wales, 2025 (Series DR, 25 Sep 2026)"
NOTION_URL = "https://app.notion.com/p/8780d864ff89472cac966464c4db7558"  # Registry (row link set by Orchestrator)

# Switch on to also store the national all-cause death COUNTS (Table_1 column D and the
# Table_2 country rows). Off by default: People 01 owns total deaths.
STORE_NATIONAL_TOTAL_COUNTS = False

UNIT_COUNT = "deaths (registered)"
UNIT_ASMR = "per 100,000 population (ESP2013 age-standardised)"
UNIT_CRUDE = "per 1,000 population (crude)"
UNIT_AGE_SPECIFIC = "per 1,000 population (age-specific)"
UNIT_PERCENT = "% of all deaths in the same sex and age group"

EW_CODE = "K04000001"
EW_LABEL = "England and Wales (includes non-residents)"
COUNTRY_CODES = {
    "England, Wales and Non-residents": (EW_CODE, EW_LABEL),
    "England": ("E92000001", "England"),
    "Wales": ("W92000004", "Wales"),
}
SEX = {"all people": "all", "female": "female", "male": "male"}
# Table_2 geography level (as published) -> short level for the UI.
LEVEL = {
    "Country": "country",
    "Region": "region",
    "County": "county",
    "Metropolitan County": "metropolitan_county",
    "Inner London": "london_part",
    "Outer London": "london_part",
    "Unitary Authority": "local_authority",
    "Metropolitan District": "local_authority",
    "Non-metropolitan District": "local_authority",
    "London Borough": "local_authority",
    "Local Health Board": "local_health_board",
}


def table_rows(wb, name: str) -> Iterator[tuple]:
    """Yield data rows (after the header row that starts 'Year of registration')."""
    rows = wb[name].iter_rows(values_only=True)
    for row in rows:
        if row and str(row[0]).strip() == "Year of registration":
            break
    else:
        raise ValueError(f"{name}: header row not found")
    for row in rows:
        if row and row[0] is not None:
            yield row


def _obs(
    *, year: int, code: str, label: str, value: float | None, unit: str, notes: str
) -> Observation:
    missing = value is None
    return Observation(
        indicator_id=INDICATOR_ID,
        period_start=f"{year}-01-01",
        period_end=f"{year}-12-31",
        geography_code=code,
        geography_label=label,
        value=None if missing else value,
        unit=unit,
        observation_status="missing" if missing else "final",
        source_version=SOURCE_VERSION,
        notes=notes,
    )


def _interval(row: Sequence[object], lo: int, hi: int) -> dict[str, float]:
    lcl, _ = to_number(cell(row, lo))
    ucl, _ = to_number(cell(row, hi))
    out: dict[str, float] = {}
    if lcl is not None and ucl is not None:
        out = {"ci95_lower": lcl, "ci95_upper": ucl}
    return out


def parse_table_1(wb) -> list[Observation]:
    out: list[Observation] = []
    for row in table_rows(wb, "Table_1"):
        year = int(row[0])
        code, label = COUNTRY_CODES[str(row[1]).strip()]
        sex = SEX[str(row[2]).strip().lower()]
        base = dict(table="Table_1", sex=sex, basis="registration", geo_level="country")
        # (column, series, unit, store?)
        for col, series, unit, keep in (
            (3, "deaths registered", UNIT_COUNT, STORE_NATIONAL_TOTAL_COUNTS),
            (4, "crude mortality rate", UNIT_CRUDE, True),
            (5, "age-standardised mortality rate", UNIT_ASMR, True),
        ):
            if not keep:
                continue
            value, flag = to_number(cell(row, col))
            if flag in NOT_PUBLISHED_FLAGS:
                continue
            extra = _interval(row, 6, 7) if col == 5 else {}
            out.append(
                _obs(
                    year=year, code=code, label=label, value=value, unit=unit,
                    notes=notes_line(series=series, **base, **extra, gap=flag),
                )
            )
    return out


def parse_table_2(wb) -> list[Observation]:
    out: list[Observation] = []
    for row in table_rows(wb, "Table_2"):
        year = int(row[0])
        sex = SEX[str(row[1]).strip().lower()]
        code, name, level = str(row[2]).strip(), str(row[3]).strip(), str(row[4]).strip()
        if level == "Country" and not STORE_NATIONAL_TOTAL_COUNTS:
            continue  # same rates as Table_1; counts are People 01's total deaths
        unreliable = str(row[7]).strip("[]").lower() if row[7] else ""
        base = dict(table="Table_2", sex=sex, basis="registration", geo_level=LEVEL[level], area_level=level)
        count, cflag = to_number(cell(row, 5))
        if level != "Country" or STORE_NATIONAL_TOTAL_COUNTS:
            out.append(
                _obs(
                    year=year, code=code, label=name, value=count, unit=UNIT_COUNT,
                    notes=notes_line(series="deaths registered", **base, gap=cflag),
                )
            )
        asmr, aflag = to_number(cell(row, 6))
        if aflag not in NOT_PUBLISHED_FLAGS:
            out.append(
                _obs(
                    year=year, code=code, label=name, value=asmr, unit=UNIT_ASMR,
                    notes=notes_line(
                        series="age-standardised mortality rate", **base,
                        **_interval(row, 8, 9), flag_u="u" if unreliable else "",
                    ),
                )
            )
    return out


def parse_table_4(wb) -> list[Observation]:
    out: list[Observation] = []
    for row in table_rows(wb, "Table_4"):
        year = int(row[0])
        code, label = COUNTRY_CODES[str(row[1]).strip()]
        sex = SEX[str(row[2]).strip().lower()]
        base = dict(
            table="Table_4", sex=sex, band=str(row[3]).strip(), cause=str(row[5]).strip(),
            icd10=str(row[4]).strip(), basis="registration, underlying cause", geo_level="country",
        )
        for col, series, unit in (
            (6, "deaths by leading cause", UNIT_COUNT),
            (7, "share of all deaths by leading cause", UNIT_PERCENT),
        ):
            value, flag = to_number(cell(row, col))
            if flag in NOT_PUBLISHED_FLAGS:
                continue
            out.append(
                _obs(
                    year=year, code=code, label=label, value=value, unit=unit,
                    notes=notes_line(series=series, **base, gap=flag),
                )
            )
    return out


def parse_table_10(wb) -> list[Observation]:
    out: list[Observation] = []
    for row in table_rows(wb, "Table_10"):
        year = int(row[0])
        sex = SEX[str(row[1]).strip().lower()]
        value, flag = to_number(cell(row, 3))
        if flag in NOT_PUBLISHED_FLAGS:
            continue
        out.append(
            _obs(
                # Same code and label as Table_1 and Table_4 (ONS note 5: K04000001
                # includes deaths of non-residents). Table_10 says "England and Wales"
                # and its under-1 rate equals Table_1's non-residents series.
                year=year, code=EW_CODE, label=EW_LABEL, value=value,
                unit=UNIT_AGE_SPECIFIC,
                notes=notes_line(
                    series="age-specific mortality rate", table="Table_10", sex=sex,
                    band=str(row[2]).strip(), basis="registration", geo_level="country",
                    **_interval(row, 4, 5),
                ),
            )
        )
    return out


def parse_deaths(workbook: Path) -> list[Observation]:
    wb = load_workbook(workbook, read_only=True, data_only=True)
    try:
        out = (
            parse_table_1(wb) + parse_table_2(wb) + parse_table_4(wb) + parse_table_10(wb)
        )
    finally:
        wb.close()
    require(out, INDICATOR_ID)
    out.sort(key=lambda o: (o.notes.split("; ")[0], o.geography_code, o.notes, o.period_start))
    return out


class DeathsRegisteredEwConnector(HealthPinConnector):
    pins = (PIN,)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=300.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Deaths registered, England and Wales (rates, areas and leading causes)",
            sector="people-society",
            publisher="Office for National Statistics (ONS)",
            source_url=SOURCE_LANDING,
            series_id="Deaths registered in England and Wales (Series DR), 2025: Tables 1, 2, 4, 10",
            geography=(
                "England and Wales combined (K04000001, includes deaths of non-residents), "
                "England (E92000001) and Wales (W92000004), both excluding non-residents; "
                "Table_2 adds regions, counties, metropolitan counties, districts, unitary "
                "authorities, London boroughs and Welsh local health boards by area of "
                "usual residence, on postcode boundaries as at February 2026. Scotland and "
                "Northern Ireland are not here (Wave B, different registrars)."
            ),
            frequency="annual",
            unit="deaths / per 1,000 / per 100,000 (ESP2013) / % — see each row's unit",
            definition=(
                "Deaths registered in England and Wales in the calendar year of "
                "registration: age-standardised mortality rates per 100,000 (standardised to "
                "the 2013 European Standard Population) with ONS lower and upper limits, "
                "crude and age-specific rates per 1,000, counts and percentages for the "
                "leading causes of death by sex and age group (ICD-10, underlying cause)."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.deaths_registered_ew",
            curated_path="curated/observations.csv",
            update_cadence="annual (September); next release to be confirmed",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Table_1 (1838-2025): crude rate and ASMR (+ published lower/upper limits "
                "in notes). Table_2 (2016-2025): deaths and ASMR (+ limits) by area and sex; "
                "the 90 country rows only checked against Table_1. Table_4 (2016-2025): "
                "deaths and percentage of all deaths by leading cause, sex and age group. "
                "Table_10 (2016-2025): age-specific rate with limits. Registration year -> "
                "1 Jan to 31 Dec. [x] and [z] skipped; [u] kept and flagged flag_u=u. NOT "
                "STORED: national all-cause death counts (Table_1 column D, 1838-2025; "
                "Table_2 country rows) because People 01 owns total deaths (switch "
                "STORE_NATIONAL_TOTAL_COUNTS in the connector). NOT READ: Table_1 infant "
                "and neonatal columns (infant-health domain), Table_3 marital status, "
                "Table_5 place of death x ICD-10 chapter, Table_6 ICB/LHB x place of death, "
                "Table_7 years of life lost, Table_8 deaths by IMD decile/WIMD quintile, "
                "Table_9 infant deaths by area, Table_11 monthly excess deaths (modelled), "
                "Table_12 external causes as secondary cause. Overlap with People 01 "
                "population-components-of-change: only the national all-cause death counts "
                "(Table_1 column D and the Table_2 country rows for K04000001, E92000001, "
                "W92000004). People 01 counts deaths in the year to mid-year (July-June), "
                "this file in the calendar year of registration, so they are different "
                "series even before the population base differs. No derivation."
            ),
            caveats=(
                "REGISTRATIONS, not occurrences: a death counts in the year it was "
                "registered; registration delays (coroner referral) move deaths between "
                "years. 2025 deaths that occurred in 2025 but were registered in 2026 are "
                "not here. Never join to a death-occurrence series. ONS publishes death "
                "OCCURRENCES separately (567,608 occurred in 2024 and were registered by "
                "end of March 2026). England and Wales combined (K04000001) INCLUDES deaths "
                "of non-residents; England and Wales separately EXCLUDE them, so England + "
                "Wales does not equal England and Wales (2025: 534,020 + 35,767 = 569,787 "
                "against 570,988, a difference of 1,201 deaths of non-residents, "
                "ONS note 5). All other areas exclude non-residents. Isles of Scilly is grouped "
                "with Cornwall (note 9). Overlapping area levels (county contains districts; "
                "metropolitan county contains metropolitan districts; Inner/Outer London "
                "contain boroughs; regions contain everything): never add areas across "
                "levels. Rates use population estimates current at release (note 3); the "
                "population base changed with the 2021 Census revisions, so older ASMRs "
                "differ from older editions. ASMR is standardised to the ESP2013 and "
                "expressed per 100,000; crude and age-specific rates are per 1,000. ONS "
                "does not calculate ASMRs for fewer than 10 deaths ([x]) or crude rates "
                "for fewer than 3; rates based on fewer than 20 deaths carry [u]. "
                "Cause: ICD-10 underlying cause; the coding software changed (IRIS 4.2.3 "
                "to MUSE 5.5 in 2020 and MUSE 5.8 from 1 January 2022); codes U07.1, U07.2 "
                "and U10.9 (COVID-19) sit in ICD-10 chapter XXII from 2020; cause "
                "breakdowns exclude deaths under 28 days (note 18) and infants (note 12), "
                "so they do not sum to all deaths; the leading-cause lists differ by "
                "sex, age group and country, so a cause missing from a row means 'not in "
                "the leading causes', not zero. The Table_4 intentional self-harm group "
                "(X60-X84, Y10-Y34) is NOT the National Statistics definition of suicide "
                "(note 16). Death Certification Reform: medical examiners from 9 September "
                "2024 (statutory system); do not read trend breaks as causes. Table_10 "
                "(age-specific rates) is England and Wales combined (K04000001): its title "
                "(row 1) and the Contents sheet say 'England and Wales', and it links "
                "[note 5], which says K04000001 includes deaths of non-residents. Checked "
                "against the raw workbook: its Under 1 rate equals Table_1's 'England, Wales "
                "and Non-residents' infant rate for all 30 year x sex rows (2025 all people "
                "4.2, against England 4.1 and Wales 4.4). It is labelled 'England and Wales "
                "(includes non-residents)', the same as Table_1 and Table_4. "
                "Cornwall and Isles of Scilly (Table_2) is one combined area: ONS publishes "
                "a single row under the code 'E06000052, E06000053' (note 9) and no separate "
                "values for the two, so it is stored as published, with that compound code "
                "(9-character-code joins must treat it specially) and is not split. "
                "Observations are 'final': ONS marks none provisional in these four tables "
                "(the '[p]' symbol is defined in the cover sheet but not used here). "
                "Percentages in Table_4 are shares of all deaths in the same sex, age "
                "group and country (all ages exclude under 1)."
            ),
            revision_notes=(
                "Pinned the 2025 edition (25 Sep 2026), retrieved 2026-12-02. Earlier "
                "editions (2024: annualdeaths2024.xlsx) are listed on the release page and "
                "are not pinned. Rates are recalculated each year on the latest population "
                "estimates, so an older edition's ASMR for the same year can differ."
            ),
            related_indicator_ids=[
                "population-components-of-change",
                "life-expectancy-nations-ages",
                "hle-by-deprivation-ew",
            ],
            open_questions=[
                "National all-cause registered death counts (calendar-year basis, E&W / "
                "England / Wales, 1838-2025) are not stored because People 01 owns total "
                "deaths. Orchestrator to decide whether the UI should show them from here "
                "(set STORE_NATIONAL_TOTAL_COUNTS=True and re-run) or only from "
                "population-components-of-change (mid-year basis).",
            ],
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_deaths(self.data_root / PIN.raw_path)


def check_workbook(workbook: Path) -> list[str]:
    """Reconcile what the workbook says about itself and against the ONS bulletin.

    Returns failure messages; empty means every check passed. Counts are read here
    even though national totals are not stored.
    """
    wb = load_workbook(workbook, read_only=True, data_only=True)
    failures: list[str] = []
    try:
        t1 = {(int(r[0]), str(r[1]).strip(), str(r[2]).strip()): r for r in table_rows(wb, "Table_1")}
        t2 = {
            (int(r[0]), str(r[1]).strip(), str(r[2]).strip()): r for r in table_rows(wb, "Table_2")
        }
        t4 = list(table_rows(wb, "Table_4"))
    finally:
        wb.close()

    def expect(label: str, got: object, want: object) -> None:
        if got != want:
            failures.append(f"{label}: got {got}, expected {want}")

    ew = "England, Wales and Non-residents"
    # Bulletin (25 Sep 2026) headline numbers.
    expect("bulletin deaths 2025", t1[(2025, ew, "All People")][3], 570_988)
    expect("bulletin deaths 2024", t1[(2024, ew, "All People")][3], 568_613)
    expect("bulletin ASMR 2025 (rounded)", round(t1[(2025, ew, "All People")][5]), 913)
    # Table_1 total == Table_2 total, every year, every sex; ASMR too.
    for (year, country, sex), row in t1.items():
        if country != ew or year < 2016:
            continue
        other = t2[(year, {"All People": "All people"}.get(sex, sex), EW_CODE)]
        expect(f"T1 vs T2 deaths {year} {sex}", row[3], other[5])
        expect(f"T1 vs T2 ASMR {year} {sex}", row[5], other[6])
    # Regions of England add up to England (all exclude non-residents).
    regions = [r for k, r in t2.items() if k[0] == 2025 and k[1] == "All people" and r[4] == "Region"]
    expect("regions in T2", len(regions), 9)
    expect(
        "sum of 9 regions = England 2025",
        sum(r[5] for r in regions),
        t1[(2025, "England", "All People")][3],
    )
    # Leading cause 2025: dementia and Alzheimer's, all ages, all people, E&W combined.
    dementia = [
        r for r in t4
        if int(r[0]) == 2025 and str(r[1]).strip() == ew and str(r[2]).strip() == "All people"
        and str(r[3]).startswith("All ages") and "Dementia" in str(r[5])
    ]
    expect("dementia rows", len(dementia), 1)
    if dementia:
        expect("dementia deaths 2025", dementia[0][6], 72_272)
        expect("dementia % 2025", dementia[0][7], 12.7)
    # Regional ASMR and Welsh LA ASMR quoted in the bulletin.
    def asmr(name: str, sex: str) -> float | None:
        for k, r in t2.items():
            if k[0] == 2025 and k[1] == sex and str(r[3]).strip().lower() == name.lower():
                return r[6]
        return None
    expect("North East male ASMR", round(asmr("NORTH EAST", "Male") or 0), 1189)
    expect("North East female ASMR", round(asmr("NORTH EAST", "Female") or 0), 880)
    expect("Merthyr Tydfil male ASMR", round(asmr("Merthyr Tydfil", "Male") or 0), 1509)
    expect("Blaenau Gwent female ASMR", round(asmr("Blaenau Gwent", "Female") or 0), 1033)
    return failures


def main() -> None:
    connector = DeathsRegisteredEwConnector()
    evidence = connector.ensure_pins()
    failures = check_workbook(connector.data_root / PIN.raw_path)
    if failures:
        raise SystemExit("Reconciliation failed:\n" + "\n".join(failures))
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)
    print(f"observations: {len(observations)}")
    print("reconciliation checks passed")


if __name__ == "__main__":
    main()
