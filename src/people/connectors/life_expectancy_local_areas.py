"""ONS Life expectancy for local areas of the UK, 2001-03 to 2022-24.

PE-G2-04E, indicator ``life-expectancy-local-areas``.

Plain-language approach:
1. Pin one ONS workbook (``lifeexpectancylocalareas.xlsx``, about 35 MB). The
   ONS landing page (checked 2026-12-09) lists one edition only, "Between 2001
   to 2003 and 2022 to 2024", released 10 December 2025, next release "to be
   announced". It is the three-year rolling dataset. The single-year companion
   ("official statistics in development") is a different dataset and is not read.
2. Read sheet ``1``: a tidy list with one row per period x area x sex x age
   group, carrying the life expectancy and its lower / upper confidence
   interval (ONS bulletin section "95% confidence intervals"). Sheet ``2`` is
   the same data as a pivot table (not read twice). Sheet ``3`` is a change
   table ONS derives from sheet 1 (not stored; used only as a cross-check).
3. Every sheet-1 row becomes one observation. Nothing is added up, rounded
   or estimated. Intervals are kept in ``notes`` as ``ci95_lower`` /
   ``ci95_upper``, exactly as published.

Choices worth knowing (also in the manifest):
- ABRIDGED life tables (five-year age groups). The national life tables the
  Exchange already holds (``life-expectancy-nations-ages``,
  ``life-expectancy-at-birth``) are COMPLETE tables and differ by about 0.1
  year. The two are never spliced; the country and UK rows in this workbook are
  a comparator only (ONS cover sheet, note 5).
- Period life expectancy over three overlapping calendar years (2021-23 shares
  two years with 2022-24): no change claims between overlapping windows.
- ONS "Local Areas" for England = 315 areas: 294 lower-tier authorities plus 21
  county councils (GSS E10). Counties contain the districts, so they get
  ``geo_level=county`` and are never counted or mapped with the lower tier.
- City of London and Isles of Scilly are not published (ONS note 2). They are
  absent, not zero, not suppressed cells.
- Integrated Care Boards (England) start in 2011-13 (12 periods); every other
  area has 22 periods.
- Age group labels (``<1``, ``01 to 04`` ... ``90+``) are the publisher's.
  ``age_from`` in notes is the first age of the band (0, 1, 5 ... 90): ONS
  gives the expectation of life at the start of the band (checked against the
  complete national tables in validation_notes.md).
"""

from __future__ import annotations

import re
from collections import defaultdict
from pathlib import Path
from typing import Sequence

from openpyxl import load_workbook

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._health_common import HealthPinConnector, cell
from ._pinned import NOT_PUBLISHED_FLAGS, Pin, notes_line, ons_file_url, require, to_number

INDICATOR_ID = "life-expectancy-local-areas"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/"
    "healthandlifeexpectancies/datasets/lifeexpectancyforlocalareasoftheuk"
)
BULLETIN_URL = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/"
    "healthandlifeexpectancies/bulletins/lifeexpectancyforlocalareasoftheuk/"
    "between2001to2003and2022to2024"
)
PIN = Pin(
    url=ons_file_url(
        "/peoplepopulationandcommunity/healthandsocialcare/healthandlifeexpectancies/"
        "datasets/lifeexpectancyforlocalareasoftheuk/between2001to2003and2022to2024/"
        "lifeexpectancylocalareas.xlsx"
    ),
    raw_path="raw/2026-12-09/lifeexpectancylocalareas.xlsx",
    sha256="2788875eefa4f6a8288900afbbda2eb76da0b3c340ab3bff34b70681d42dcd08",
    release_date="2025-12-10",
)
SOURCE_VERSION = (
    "ONS Life expectancy for local areas of the UK, between 2001 to 2003 and "
    "2022 to 2024 edition (10 Dec 2025)"
)
NOTION_URL = "https://app.notion.com/p/42a654717685810eb482dece3e677ff2"
UNIT = "years (period life expectancy, abridged life table)"

HEADER = (
    "Period", "Country", "Area type", "Area code", "Area name", "Sex", "Sex code",
    "Age group", "Age code", "Life expectancy", "Lower confidence interval",
    "Upper confidence interval",
)
PERIOD_RE = re.compile(r"^(\d{4}) to (\d{4})$")
AGE_RE = re.compile(r"^(?:<(\d+)|(\d+)\+|(\d+) to \d+)$")
SEX = {"Male": "male", "Female": "female"}

# ONS "Area type" -> short level for the UI. "Local Areas" is split by country
# because ONS note 3 names a different unit in each nation.
LEVEL = {
    "Region": "region",
    "Combined Authority": "combined_authority",
    "Integrated Care Board": "integrated_care_board",
    "Scottish Health Board": "health_board",
    "Welsh Health Board": "health_board",
}
LOCAL_KIND = {
    "England": "local_authority",
    "Wales": "unitary_authority",
    "Scotland": "council_area",
    "Northern Ireland": "local_government_district",
}
LOCAL_LEVELS = frozenset(LOCAL_KIND.values())
# ONS "Local Areas" for England also holds the 21 upper-tier county councils (GSS
# prefix E10). They contain the E07 districts, so they are a separate level and
# must never be counted, ranked or mapped together with the lower-tier areas.
COUNTY_LEVEL = "county"
COUNTY_PREFIX = "E10"
UK_CODE = "K02000001"

EXPECTED_PERIODS = 22  # 2001-03 ... 2022-24
EXPECTED_AGE_GROUPS = 20  # <1 ... 90+
EXPECTED_ROWS = 398_560
EXPECTED_AREAS = 472
EXPECTED_LOCAL_AREAS = 359  # 294 England lower-tier + 22 Wales + 32 Scotland + 11 NI
EXPECTED_COUNTIES = 21  # English county councils (E10...), overlap the districts
EXPECTED_ENGLAND_LOCAL_AREAS_TOTAL = 315  # ONS "Local Areas" for England = 294 + 21
ICB_PERIODS = 12  # Integrated Care Boards start at 2011-13


def age_from(label: str) -> int:
    """First age of a published age group: ``<1`` -> 0, ``01 to 04`` -> 1, ``90+`` -> 90."""
    match = AGE_RE.match(label.strip())
    if not match:
        raise ValueError(f"Unrecognised age group {label!r}")
    if match[1]:
        return 0
    return int(match[2] or match[3])


def geo_level(country: str, area_type: str, code: str) -> str:
    if area_type == "Country":
        return "uk" if code == UK_CODE else "country"
    if area_type == "Local Areas":
        if country == "England" and code.startswith(COUNTY_PREFIX):
            return COUNTY_LEVEL
        return LOCAL_KIND[country]
    return LEVEL[area_type]


def _rows(wb, sheet: str, header_row: int):
    rows = wb[sheet].iter_rows(min_row=header_row, values_only=True)
    header = tuple(str(c).strip() if c is not None else "" for c in next(rows))
    return header, rows


def parse_local_areas(workbook: Path) -> list[Observation]:
    """Turn sheet 1 into one observation per published row."""
    wb = load_workbook(workbook, read_only=True, data_only=True)
    out: list[Observation] = []
    try:
        header, rows = _rows(wb, "1", 6)
        if header[: len(HEADER)] != HEADER:
            raise ValueError(f"Sheet 1 header changed: {header}")
        for row in rows:
            if not row or row[0] is None:
                continue
            period, country, area_type, code, name, sex, _sex_code, age, _age_code = (
                str(c).strip() for c in row[:9]
            )
            match = PERIOD_RE.match(period)
            if not match:
                raise ValueError(f"Unrecognised period {period!r}")
            value, flag = to_number(cell(row, 9))
            lcl, _ = to_number(cell(row, 10))
            ucl, _ = to_number(cell(row, 11))
            if value is None and flag in NOT_PUBLISHED_FLAGS:
                continue  # [x] / [z] / empty: the cell does not exist
            level = geo_level(country, area_type, code)
            interval = (
                {"ci95_lower": lcl, "ci95_upper": ucl}
                if value is not None and lcl is not None and ucl is not None
                else {}
            )
            out.append(
                Observation(
                    indicator_id=INDICATOR_ID,
                    period_start=f"{match[1]}-01-01",
                    period_end=f"{match[2]}-12-31",
                    geography_code=code,
                    geography_label=name,
                    value=value,
                    unit=UNIT,
                    observation_status="final" if value is not None else "suppressed",
                    source_version=SOURCE_VERSION,
                    notes=notes_line(
                        sex=SEX[sex],
                        age_group=age,
                        age_from=age_from(age),
                        geo_level=level,
                        country=country if level not in ("uk", "country") else "",
                        comparator_only="yes" if level in ("uk", "country") else "",
                        **interval,
                        gap=flag if value is None else "",
                    ),
                )
            )
    finally:
        wb.close()
    require(out, INDICATOR_ID)
    out.sort(key=lambda o: (o.geography_code, o.notes.split("; ")[0], int(_field(o, "age_from")), o.period_start))
    return out


def _field(observation: Observation, key: str) -> str:
    prefix = f"{key}="
    for part in observation.notes.split("; "):
        if part.startswith(prefix):
            return part[len(prefix) :]
    return ""


class LifeExpectancyLocalAreasConnector(HealthPinConnector):
    pins = (PIN,)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=300.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Life expectancy for local areas of the UK (abridged, three-year periods)",
            sector="people-society",
            publisher="Office for National Statistics (ONS)",
            source_url=SOURCE_LANDING,
            series_id=(
                "Life expectancy for local areas of the UK, between 2001 to 2003 and "
                "2022 to 2024 (sheet 1)"
            ),
            geography=(
                "359 local areas (294 English lower-tier local authorities: 62 unitary, 164 "
                "district, 36 metropolitan, 32 London boroughs; 22 Welsh unitary "
                "authorities, 32 Scottish council areas, 11 Northern Ireland local "
                "government districts), 21 English county councils (GSS E10, upper tier; "
                "geo_level=county; ONS lists them under 'Local Areas', 315 English areas in "
                "all), 9 English regions, 15 combined authorities, 42 "
                "English Integrated Care Boards (from 2011-13), 14 Scottish and 7 Welsh "
                "health boards, plus England, Wales, Scotland, Northern Ireland and the UK "
                "as comparators only (ONS cover sheet). Boundaries as at August 2025 (ONS "
                "note 4). City of London and Isles of Scilly are not published (ONS note 2). "
                "Levels overlap (a region contains local authorities; a combined authority "
                "and an ICB contain local authorities; a county council contains its "
                "district authorities): never add across levels, and never add or map "
                "counties together with districts as one layer."
            ),
            frequency="annual",
            unit=UNIT,
            definition=(
                "Period life expectancy at the start of each five-year age group (<1, 1-4, "
                "5-9 ... 85-89, 90+) for males and females, estimated from an abridged life "
                "table on three consecutive calendar years of death registrations and "
                "mid-year population estimates (2001-03 to 2022-24), with ONS lower and "
                "upper confidence intervals."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.life_expectancy_local_areas",
            curated_path="curated/observations.csv",
            update_cadence="annual (December, after National life tables); next release to be announced",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Sheet 1 (398,560 rows, one per period x area x sex x age group) -> one "
                "observation each. period_start / period_end = 1 January of the first year / "
                "31 December of the last year of the three-year period. value = published "
                "'Life expectancy'; lower and upper confidence intervals -> notes "
                "ci95_lower / ci95_upper (unchanged). notes also carry sex, age_group (the "
                "publisher's label), age_from (first age of the band, parsed from the "
                "label), geo_level (derived from the publisher's Area type, "
                "country and, for England, the GSS code prefix: E10 = county; otherwise "
                "local authority / unitary authority / council area / local "
                "government district / region / combined authority / integrated care board "
                "/ health board / country / uk), country, and comparator_only=yes on the "
                "five country rows and the UK. NOT STORED: sheet 2 (the same data as a pivot "
                "table); sheet 3 (ONS change between 2013-15 and 2022-24, a derived "
                "difference: read only to cross-check sheet 1; 200 sheet-3 rows x 2 periods = "
                "all 400 values agree). No "
                "rounding, summing, interpolation or re-aggregation; no area code or name "
                "was altered. All 398,560 cells are numbers; nothing is suppressed."
            ),
            caveats=(
                "ABRIDGED life tables (five-year age groups) estimated for small areas. The "
                "complete national life tables held in life-expectancy-nations-ages and "
                "life-expectancy-at-birth differ by about 0.1 year at the same age and "
                "period (2022-24 UK age 0: 79.1 male / 83.0 female complete against 79.2 / "
                "83.0 abridged here). Measured for the four nations in 2022-24 at the "
                "start of every age band: the largest difference is 0.11 below age 90 and "
                "0.19 at age 90+, in either direction. NEVER splice the two into one series and never read "
                "this file's England, Wales, Scotland, Northern Ireland or UK rows as "
                "country figures: ONS says they are comparators only and points to the "
                "national life tables. Period, not cohort, life expectancy: it assumes the "
                "mortality of the three years continues for life, so 2018-20 to 2022-24 "
                "include pandemic years and do not forecast a baby's lifespan. Three-year "
                "periods overlap (2020-22, 2021-23 and 2022-24 share years): ONS compares "
                "non-overlapping periods and applied no formal significance testing, so "
                "differences between areas or periods are not necessarily significant; the "
                "95% intervals are wide for small areas and old ages (age group 90+ is the "
                "least certain). Figures rest on deaths registered in the three years and "
                "mid-year population estimates (ONS note 1); the estimates in older "
                "periods follow ONS's latest population revisions, so older editions are "
                "not comparable. Areas are on August 2025 boundaries (note 4) for all "
                "periods; ONS does not say how areas that merged before 2025 are rebuilt for "
                "early periods. City of London and Isles of Scilly are excluded for small "
                "numbers (note 2): they have no row, not a zero. Integrated Care Boards "
                "start in 2011-13. ONS 'Local Areas' in England hold 315 areas: 294 "
                "lower-tier local authorities (geo_level=local_authority) AND 21 county "
                "councils (E10, geo_level=county, upper tier). Counties contain the "
                "districts, so counties overlap districts: never add, rank or map counties "
                "together with districts as one layer. Other nations: Wales unitary "
                "authorities; Scotland council "
                "areas; Northern Ireland local government districts (note 3). Scotland and "
                "Wales also publish health-board areas, England ICBs, regions and combined "
                "authorities; these overlap the local areas. Accredited official statistics "
                "(OSR review June 2013). All rows are 'final': ONS marks none provisional. "
                "The ONS single-year dataset (single-year periods, official statistics in "
                "development) is a different series and is not stored here."
            ),
            revision_notes=(
                "Pinned the 10 Dec 2025 edition (2001-03 to 2022-24), retrieved 2026-12-09. "
                "The ONS landing page lists no other edition and 'Next release: To be "
                "announced'. National life tables 2023-25 are due 10 Dec 2026, but this "
                "local-areas release follows on a separate date, so the pin is the newest "
                "that exists. Earlier releases of this dataset are not pinned. 2026-12-09 "
                "fix after Validation 04E-13: the 21 English county councils (E10) were "
                "labelled local_authority; they are now geo_level=county. Label only: "
                "values, intervals, codes and area names are unchanged."
            ),
            related_indicator_ids=[
                "life-expectancy-nations-ages",
                "life-expectancy-at-birth",
                "healthy-life-expectancy-uk",
                "hle-by-deprivation-ew",
            ],
            open_questions=[
                "ONS publishes a single-year companion (official statistics in development). "
                "Not ingested (owner: prefer the three-year rolling dataset).",
                "Sheet 3 (change 2013-15 to 2022-24 for the four nations and UK) is not "
                "stored. The UI can derive changes from stored values.",
            ],
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_local_areas(self.data_root / PIN.raw_path)


# Values printed in the ONS bulletin (10 Dec 2025), 2022 to 2024, life expectancy at birth.
# Table 1: (code, male, female).
BULLETIN_TABLE_1: tuple[tuple[str, str, float, float], ...] = (
    ("E12000001", "North East", 77.7, 81.6),
    ("E12000002", "North West", 77.9, 81.9),
    ("E12000003", "Yorkshire and The Humber", 78.3, 82.3),
    ("E12000004", "East Midlands", 79.0, 82.8),
    ("E12000005", "West Midlands", 78.7, 82.8),
    ("E12000006", "East of England", 80.3, 84.0),
    ("E12000007", "London", 80.5, 84.7),
    ("E12000008", "South East", 80.7, 84.4),
    ("E12000009", "South West", 80.3, 84.1),
    ("E92000001", "England", 79.5, 83.3),
    ("N92000002", "Northern Ireland", 78.8, 82.6),
    ("S92000003", "Scotland", 77.2, 81.1),
    ("W92000004", "Wales", 78.3, 82.2),
    (UK_CODE, "United Kingdom", 79.2, 83.0),
)
# Main points: (country, "min"|"max", sex, area name, value)
BULLETIN_EXTREMES: tuple[tuple[str, str, str, str, float], ...] = (
    ("England", "min", "male", "Blackpool", 73.7),
    ("England", "min", "female", "Blackpool", 79.1),
    ("England", "max", "male", "Hart", 83.7),
    ("England", "max", "female", "Kensington and Chelsea", 87.1),
    ("Northern Ireland", "min", "male", "Belfast", 76.5),
    ("Northern Ireland", "min", "female", "Belfast", 80.5),
    ("Northern Ireland", "max", "male", "Lisburn and Castlereagh", 80.5),
    ("Northern Ireland", "max", "female", "Fermanagh and Omagh", 83.8),
    ("Scotland", "min", "male", "Glasgow City", 74.3),
    ("Scotland", "min", "female", "Glasgow City", 78.7),
    ("Scotland", "max", "male", "East Renfrewshire", 81.5),
    ("Scotland", "max", "female", "East Renfrewshire", 84.9),
    ("Wales", "min", "male", "Merthyr Tydfil", 75.0),
    ("Wales", "min", "female", "Blaenau Gwent", 79.2),
    ("Wales", "max", "male", "Vale of Glamorgan", 80.3),
    ("Wales", "max", "female", "Monmouthshire", 84.6),
)
LATEST = "2022-01-01"
PREVIOUS = "2019-01-01"  # 2019 to 2021, the comparison period in bulletin Table 1


def structure_failures(observations: Sequence[Observation]) -> list[str]:
    """Internal consistency of the parsed file (counts, completeness, intervals)."""
    failures: list[str] = []
    if len(observations) != EXPECTED_ROWS:
        failures.append(f"rows: got {len(observations)}, expected {EXPECTED_ROWS}")
    periods: dict[str, set[str]] = defaultdict(set)
    areas: set[str] = set()
    local_areas: set[str] = set()
    counties: set[str] = set()
    keys: set[tuple[str, str, str, str]] = set()
    cells: dict[str, set[tuple[str, str]]] = defaultdict(set)
    for o in observations:
        sex, age_group = _field(o, "sex"), _field(o, "age_group")
        key = (o.geography_code, o.period_start, sex, age_group)
        if key in keys:
            failures.append(f"duplicate row {key}")
        keys.add(key)
        periods[o.geography_code].add(o.period_start)
        cells[o.geography_code].add((sex, age_group))
        areas.add(o.geography_code)
        level = _field(o, "geo_level")
        if level in LOCAL_LEVELS:
            local_areas.add(o.geography_code)
        elif level == COUNTY_LEVEL:
            counties.add(o.geography_code)
        if o.geography_code.startswith(COUNTY_PREFIX) != (level == COUNTY_LEVEL):
            failures.append(f"{o.geography_code}: E10 prefix and county level disagree ({level})")
        lcl, ucl = _field(o, "ci95_lower"), _field(o, "ci95_upper")
        if o.value is None or not lcl or not ucl:
            failures.append(f"missing value or interval {key}")
        elif not float(lcl) <= o.value <= float(ucl):
            failures.append(f"value outside its interval {key}: {lcl} {o.value} {ucl}")
    if len(areas) != EXPECTED_AREAS:
        failures.append(f"areas: got {len(areas)}, expected {EXPECTED_AREAS}")
    if len(local_areas) != EXPECTED_LOCAL_AREAS:
        failures.append(f"local areas: got {len(local_areas)}, expected {EXPECTED_LOCAL_AREAS}")
    if len(counties) != EXPECTED_COUNTIES:
        failures.append(f"counties: got {len(counties)}, expected {EXPECTED_COUNTIES}")
    england_local = {c for c in local_areas if c.startswith("E")} | counties
    if len(england_local) != EXPECTED_ENGLAND_LOCAL_AREAS_TOTAL:
        failures.append(
            f"England ONS 'Local Areas': got {len(england_local)}, "
            f"expected {EXPECTED_ENGLAND_LOCAL_AREAS_TOTAL}"
        )
    for code, seen in periods.items():
        want = ICB_PERIODS if code.startswith("E54") else EXPECTED_PERIODS
        if len(seen) != want:
            failures.append(f"{code}: {len(seen)} periods, expected {want}")
        if len(cells[code]) != 2 * EXPECTED_AGE_GROUPS:
            failures.append(f"{code}: {len(cells[code])} sex x age cells, expected 40")
    for excluded in ("E09000001", "E06000053"):  # City of London, Isles of Scilly
        if excluded in areas:
            failures.append(f"{excluded} should not be published (ONS note 2)")
    return failures


def bulletin_failures(observations: Sequence[Observation]) -> list[str]:
    """Compare stored values with the figures printed in the ONS bulletin."""
    failures: list[str] = []
    index = {
        (o.geography_code, o.period_start, _field(o, "sex"), _field(o, "age_group")): o
        for o in observations
    }

    def value(code: str, start: str, sex: str, age: str = "<1") -> float | None:
        found = index.get((code, start, sex, age))
        return None if found is None else found.value

    for code, name, male, female in BULLETIN_TABLE_1:
        for sex, want in (("male", male), ("female", female)):
            got = value(code, LATEST, sex)
            if got is None or abs(got - want) > 1e-9:
                failures.append(f"Table 1 {name} {sex} 2022-24: got {got}, expected {want}")
    # Bulletin: "3.0 years higher in the South East than in the North East" (males),
    # "3.0 years higher in London compared with the North East" (females). ONS
    # computes differences from unrounded data, so one-decimal values can differ
    # by up to 0.1 from the printed gap (London female: 84.7 - 81.6 = 3.1).
    for hi, lo, sex in (("E12000008", "E12000001", "male"), ("E12000007", "E12000001", "female")):
        a, b = value(hi, LATEST, sex), value(lo, LATEST, sex)
        if a is None or b is None or abs((a - b) - 3.0) > 0.1 + 1e-9:
            failures.append(f"regional gap {hi} - {lo} {sex}: {a} - {b}, expected about 3.0")
    # Table 1, 2019 to 2021 comparison column (a few cells).
    for code, sex, want in (
        ("E12000001", "male", 77.3), ("E12000007", "male", 79.2),
        ("E92000001", "female", 82.9), ("S92000003", "male", 76.6),
    ):
        got = value(code, PREVIOUS, sex)
        if got is None or abs(got - want) > 1e-9:
            failures.append(f"Table 1 2019-21 {code} {sex}: got {got}, expected {want}")
    # Main points: lowest and highest local area in each country.
    by_country: dict[tuple[str, str], list[tuple[float, str]]] = defaultdict(list)
    for o in observations:
        if (
            o.period_start == LATEST
            and _field(o, "geo_level") in LOCAL_LEVELS
            and _field(o, "age_group") == "<1"
            and o.value is not None
        ):
            by_country[(_field(o, "country"), _field(o, "sex"))].append((o.value, o.geography_label))
    # Stored values have one decimal, the bulletin ranks on unrounded data, so two
    # areas can tie at one decimal (Northern Ireland female maximum: Fermanagh and
    # Omagh and Lisburn and Castlereagh both 83.8). Require that the named area
    # holds the published value AND that no area is more extreme.
    for country, extreme, sex, name, want in BULLETIN_EXTREMES:
        values = {label: v for v, label in by_country[(country, sex)]}
        best = min(values.values()) if extreme == "min" else max(values.values())
        got = values.get(name)
        if got is None or abs(got - want) > 1e-9 or abs(best - want) > 1e-9:
            failures.append(
                f"{country} {extreme} {sex}: {name} stored {got}, most extreme stored {best}, "
                f"bulletin {want}"
            )
    return failures


def sheet_3_failures(workbook: Path, observations: Sequence[Observation]) -> list[str]:
    """Sheet 3 (ONS change table) must repeat sheet 1 for 2013-15 and 2022-24."""
    index = {
        (o.geography_code, o.period_start, _field(o, "sex"), _field(o, "age_group")): o.value
        for o in observations
        if _field(o, "comparator_only") == "yes"
    }
    failures: list[str] = []
    wb = load_workbook(workbook, read_only=True, data_only=True)
    checked = 0
    try:
        _header, rows = _rows(wb, "3", 6)
        for row in rows:
            if not row or row[1] is None:
                continue
            code, sex, age = str(row[1]).strip(), SEX[str(row[2]).strip()], str(row[4]).strip()
            for start, col in (("2013-01-01", 6), ("2022-01-01", 7)):
                want, _ = to_number(row[col])
                got = index.get((code, start, sex, age))
                checked += 1
                if got is None or want is None or abs(got - want) > 1e-9:
                    failures.append(f"sheet 3 vs sheet 1 {code} {sex} {age} {start}: {want} vs {got}")
    finally:
        wb.close()
    if checked != 400:  # 5 areas x 2 sexes x 20 age groups x 2 periods
        failures.append(f"sheet 3: checked {checked} values, expected 400")
    return failures


def main() -> None:
    connector = LifeExpectancyLocalAreasConnector()
    evidence = connector.ensure_pins()
    workbook = connector.data_root / PIN.raw_path
    observations = parse_local_areas(workbook)
    failures = (
        structure_failures(observations)
        + bulletin_failures(observations)
        + sheet_3_failures(workbook, observations)
    )
    if failures:
        raise SystemExit("Reconciliation failed:\n" + "\n".join(failures[:40]))
    connector.write_hand_off(evidence, observations)
    print(f"observations: {len(observations)}")
    print("structure, bulletin and sheet-3 checks passed")


if __name__ == "__main__":
    main()
