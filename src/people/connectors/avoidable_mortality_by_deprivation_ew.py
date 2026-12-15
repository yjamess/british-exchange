"""ONS avoidable mortality by deprivation, England and Wales.

PE-G2-04I, indicator ``avoidable-mortality-by-deprivation-ew``.

Plain-language approach:
1. Pin the 2 November 2026 workbook (2001 to 2025 edition). The cover sheet
   title and the dataset page both name this file.
2. Read the eight data tables. Each published rate, death count and slope
   index becomes one observation. Nothing is recalculated.
3. England (IMD) and Wales (WIMD) stay separate. Deciles and quintiles stay
   separate. Avoidable, preventable and treatable stay as published.

Avoidable mortality here is a classification of cause of death (ages 0-74
in the definitions sheet). It is not a judgement that a particular death
could have been avoided.

The index vintage and the LSOA code vintage are read from notes 7 and 13
in the workbook. They are not typed in by hand.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path
from typing import Sequence

from openpyxl import load_workbook

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._health_common import HealthPinConnector, cell
from ._pinned import (
    NOT_PUBLISHED_FLAGS,
    Pin,
    note_get,
    notes_line,
    ons_file_url,
    require,
    to_number,
)

INDICATOR_ID = "avoidable-mortality-by-deprivation-ew"
LANDING_URL = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/"
    "deaths/datasets/socioeconomicinequalitiesinavoidablemortalityinenglandandwales"
)
BULLETIN_URL = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/"
    "causesofdeath/bulletins/avoidablemortalityinenglandandwales/2025"
)
PIN = Pin(
    url=ons_file_url(
        "/peoplepopulationandcommunity/birthsdeathsandmarriages/deaths/datasets/"
        "socioeconomicinequalitiesinavoidablemortalityinenglandandwales/2025/"
        "bydeprivation2025.xlsx"
    ),
    raw_path="raw/2026-12-15/bydeprivation2025.xlsx",
    sha256="fbb318ca81f7382d5869ce4954b8ecf9c96c66ff9c2d16dd5347c9724bb08462",
    release_date="2026-11-02",
)
NOTION_URL = "https://app.notion.com/p/43765471768581eb9f8fd3839e7dc6d2"
SOURCE_VERSION = (
    "ONS Socioeconomic inequalities in avoidable mortality in England and Wales, "
    "2001 to 2025 (released 2 Nov 2026)"
)
UNIT_RATE = "per 100,000 (ESP2013)"
UNIT_DEATHS = "deaths"
UNIT_SII = "per 100,000 (ESP2013, slope index of inequality)"

_SEX = {"Males": "male", "Females": "female"}
_MEASURE = {
    "Avoidable mortality": "avoidable mortality",
    "Preventable mortality": "preventable mortality",
    "Treatable mortality": "treatable mortality",
}
_SPAN_RE = re.compile(
    r"(W?IMD) (\d{4}) was used for (?:data )?years (\d{4}) to (\d{4})"
)
_ONWARDS_RE = re.compile(r"(W?IMD) (\d{4}) was used for years (\d{4}) onwards")
_LSOA_RE = re.compile(
    r"between (\d{4}) and (\d{4}), we have used Lower Super Output Area \(LSOA\) "
    r"(\d{4}) codes, LSOA (\d{4}) codes for years (\d{4}) to (\d{4}) and LSOA "
    r"(\d{4}) codes for years (\d{4}) onwards"
)


@dataclass(frozen=True, slots=True)
class Nation:
    key: str
    code: str
    label: str
    index_name: str  # "IMD" or "WIMD"


ENGLAND = Nation("england", "E92000001", "England", "IMD")
WALES = Nation("wales", "W92000004", "Wales", "WIMD")


@dataclass(frozen=True, slots=True)
class TableSpec:
    """One worksheet. ``grouping`` is decile, quintile, or sii."""

    sheet: str
    nation: Nation
    grouping: str
    group_header: str
    has_cause: bool
    has_reliability: bool
    # How many data rows this edition has. A shift fails the run.
    rows: int


TABLES: tuple[TableSpec, ...] = (
    TableSpec("Table 1", ENGLAND, "decile", "Index of Multiple Deprivation (IMD) Decile", False, False, 1500),
    TableSpec("Table 2", ENGLAND, "decile", "Index of Multiple Deprivation (IMD) Decile", True, False, 3520),
    TableSpec("Table 3", ENGLAND, "sii", "", False, False, 150),
    TableSpec("Table 4", ENGLAND, "quintile", "Index of Multiple Deprivation (IMD) Quintile", False, False, 750),
    TableSpec("Table 5", WALES, "decile", "Index of Multiple Deprivation (IMD) Decile", False, False, 1500),
    TableSpec("Table 6", WALES, "quintile", "Index of Multiple Deprivation (IMD) Quintile", True, True, 1560),
    TableSpec("Table 7", WALES, "sii", "", False, False, 150),
    TableSpec("Table 8", WALES, "quintile", "Index of Multiple Deprivation (IMD) Quintile", False, False, 750),
)


def _note_text(wb, number: int) -> str:
    for row in wb["Notes"].iter_rows(values_only=True):
        if row and str(row[0]).strip() == f"[note {number}]" and row[1]:
            return str(row[1])
    raise ValueError(f"Notes sheet: [note {number}] not found")


def _parse_side(text: str, index_name: str) -> tuple[dict[int, str], tuple[int, str]]:
    """Map calendar years to ``IMD 2019`` (or WIMD) from one nation's clause."""
    if index_name == "IMD" and "WIMD" in text:
        raise ValueError("England deprivation clause mentions WIMD")
    if index_name == "WIMD" and re.search(r"(?<!W)IMD", text):
        raise ValueError("Wales deprivation clause mentions IMD")
    out: dict[int, str] = {}
    for name, edition, first, last in _SPAN_RE.findall(text):
        if name != index_name:
            raise ValueError(f"expected {index_name}, got {name}")
        label = f"{name} {edition}"
        for year in range(int(first), int(last) + 1):
            if year in out:
                raise ValueError(f"{index_name} vintage overlaps at {year}")
            out[year] = label
    onwards = _ONWARDS_RE.findall(text)
    if len(onwards) != 1:
        raise ValueError(f"{index_name}: expected one 'onwards' vintage, got {onwards}")
    name, edition, first = onwards[0]
    if name != index_name:
        raise ValueError(f"expected {index_name}, got {name}")
    return out, (int(first), f"{name} {edition}")


def read_vintages(wb) -> dict[str, dict[int, str]]:
    """Year -> index label, separately for England and Wales, from note 7."""
    text = _note_text(wb, 7)
    marker = "For Wales,"
    if "For England," not in text or marker not in text:
        raise ValueError(f"note 7 does not name England and Wales: {text!r}")
    england_text, wales_text = text.split(marker, 1)
    parsed = {
        "england": _parse_side(england_text, "IMD"),
        "wales": _parse_side(wales_text, "WIMD"),
    }
    out: dict[str, dict[int, str]] = {}
    for key, (spans, onwards) in parsed.items():
        start, label = onwards
        years = dict(spans)
        # The workbook runs to 2025. Map the open-ended tail through that year
        # only when a data row asks for it; fill 2021-2025 now so a gap shows up.
        for year in range(start, 2026):
            if year in years and years[year] != label:
                raise ValueError(f"{key} {year} is both {years[year]} and {label}")
            years[year] = label
        missing = [year for year in range(2001, 2026) if year not in years]
        if missing:
            raise ValueError(f"{key} note 7 does not cover {missing}")
        out[key] = years
    return out


def read_lsoa_vintages(wb) -> dict[int, str]:
    """Year -> ``LSOA 2001`` / ``LSOA 2011`` / ``LSOA 2021``, from note 13."""
    text = _note_text(wb, 13)
    match = _LSOA_RE.search(text)
    if not match:
        raise ValueError(f"Could not read LSOA vintages from note 13: {text!r}")
    a0, a1, code_a, code_b, b0, b1, code_c, c0 = (int(part) for part in match.groups())
    if b0 != a1 + 1 or c0 != b1 + 1:
        raise ValueError(f"LSOA year ranges do not meet: {match.groups()}")
    out: dict[int, str] = {}
    for year in range(a0, a1 + 1):
        out[year] = f"LSOA {code_a}"
    for year in range(b0, b1 + 1):
        out[year] = f"LSOA {code_b}"
    for year in range(c0, 2026):
        out[year] = f"LSOA {code_c}"
    missing = [year for year in range(2001, 2026) if year not in out]
    if missing:
        raise ValueError(f"note 13 does not cover {missing}")
    return out


def read_age_band(wb) -> str:
    """The definitions sheet's age column. This edition is 0-74 on every cause row."""
    ages: set[str] = set()
    seen_header = False
    for row in wb["Definitions"].iter_rows(values_only=True):
        label = str(cell(row, 2) or "").strip()
        if label == "Age":
            seen_header = True
            continue
        if seen_header and label:
            ages.add(label)
    if ages != {"0-74"}:
        raise ValueError(f"Definitions age labels changed: {ages}")
    return "0-74"


def _header_and_rows(ws) -> tuple[dict[str, int], list[tuple[object, ...]]]:
    header: dict[str, int] | None = None
    rows: list[tuple[object, ...]] = []
    for row in ws.iter_rows(values_only=True):
        values = tuple(row)
        first = str(values[0]).strip() if values and values[0] is not None else ""
        if header is None and first in {"Measure", "Year"}:
            header = {str(item).strip(): index for index, item in enumerate(values) if item}
            continue
        if header is not None and values[0] is not None:
            rows.append(values)
    if not header:
        raise ValueError(f"{ws.title}: header row not found")
    return header, rows


def _number(raw: object, what: str) -> tuple[float | None, str]:
    value, flag = to_number(raw)
    if flag == "text":
        raise ValueError(f"{what}: expected a number or an ONS symbol, got {raw!r}")
    return value, flag


def _require_column(header: dict[str, int], name: str, sheet: str) -> int:
    if name not in header:
        raise ValueError(f"{sheet}: column {name!r} not found in {sorted(header)}")
    return header[name]


def _obs(
    nation: Nation,
    year: int,
    value: float | None,
    unit: str,
    status: str,
    notes: str,
) -> Observation:
    return Observation(
        indicator_id=INDICATOR_ID,
        period_start=f"{year:04d}-01-01",
        period_end=f"{year:04d}-12-31",
        geography_code=nation.code,
        geography_label=nation.label,
        value=value,
        unit=unit,
        observation_status=status,  # type: ignore[arg-type]
        source_version=SOURCE_VERSION,
        notes=notes,
    )


def _status(flag: str) -> str:
    if flag in NOT_PUBLISHED_FLAGS:
        return "missing"
    if flag:
        raise ValueError(f"Unexpected ONS symbol {flag!r}")
    return "final"


def parse_workbook(path: Path) -> list[Observation]:
    wb = load_workbook(path, read_only=True, data_only=True)
    out: list[Observation] = []
    try:
        vintages = read_vintages(wb)
        lsoa = read_lsoa_vintages(wb)
        age = read_age_band(wb)
        # Cited on four sheets, but the Notes sheet stops at note 14.
        note_15_present = any(
            row and str(row[0]).strip() == "[note 15]"
            for row in wb["Notes"].iter_rows(values_only=True)
        )
        if note_15_present:
            raise ValueError("Notes sheet now has [note 15]; read it and update the caveat")
        for spec in TABLES:
            header, rows = _header_and_rows(wb[spec.sheet])
            if len(rows) != spec.rows:
                raise ValueError(f"{spec.sheet}: {len(rows)} rows, expected {spec.rows}")
            year_i = _require_column(header, "Year", spec.sheet)
            sex_i = _require_column(header, "Sex", spec.sheet)
            cause_i = _require_column(header, "Cause", spec.sheet) if spec.has_cause else None
            measure_i = None if spec.has_cause or spec.grouping == "sii" else _require_column(header, "Measure", spec.sheet)
            if spec.grouping == "sii":
                measure_i = _require_column(header, "Measure", spec.sheet)
                value_i = _require_column(header, "Slope Index of Inequality", spec.sheet)
                count_i = None
            else:
                value_i = _require_column(header, "Rate per 100,000 population", spec.sheet)
                count_i = _require_column(header, "Number of deaths", spec.sheet)
                _require_column(header, spec.group_header, spec.sheet)
            low_i = _require_column(header, "Lower 95% confidence limit", spec.sheet)
            high_i = _require_column(header, "Upper 95% confidence limit", spec.sheet)
            reliability_i = (
                _require_column(header, "Reliability marker", spec.sheet) if spec.has_reliability else None
            )
            group_i = header[spec.group_header] if spec.group_header else None
            nation = spec.nation
            for row in rows:
                year = int(cell(row, year_i))  # type: ignore[arg-type]
                sex_raw = str(cell(row, sex_i)).strip()
                if sex_raw not in _SEX:
                    raise ValueError(f"{spec.sheet} {year}: unexpected sex {sex_raw!r}")
                where = f"{spec.sheet} {year} {sex_raw}"
                if spec.has_cause:
                    series = "avoidable mortality by cause"
                    measure = "avoidable mortality"
                    cause = str(cell(row, cause_i)).strip()
                    if not cause:
                        raise ValueError(f"{where}: blank cause")
                else:
                    measure_raw = str(cell(row, measure_i)).strip()
                    if measure_raw not in _MEASURE:
                        raise ValueError(f"{where}: unexpected measure {measure_raw!r}")
                    measure = _MEASURE[measure_raw]
                    series = "slope index of inequality" if spec.grouping == "sii" else measure
                    cause = ""
                group = ""
                group_key = ""
                if group_i is not None:
                    group_number = int(cell(row, group_i))  # type: ignore[arg-type]
                    limit = 10 if spec.grouping == "decile" else 5
                    if not 1 <= group_number <= limit:
                        raise ValueError(f"{where}: group {group_number} outside 1-{limit}")
                    group_key = f"{nation.index_name.lower()}_{spec.grouping}"
                    group = str(group_number)
                reliability = ""
                if reliability_i is not None:
                    raw_flag = cell(row, reliability_i)
                    if raw_flag not in (None, ""):
                        _value, flag = to_number(raw_flag)
                        if flag != "u" or _value is not None:
                            raise ValueError(f"{where}: unexpected reliability marker {raw_flag!r}")
                        reliability = "u"
                common = dict(
                    series=series,
                    measure=measure,
                    cause=cause,
                    sex=_SEX[sex_raw],
                    country=nation.label,
                    group_kind=spec.grouping,
                    deprivation_index=vintages[nation.key][year],
                    lsoa_vintage=lsoa[year],
                    age=age,
                    basis="registration",
                    sheet=spec.sheet,
                    reliability=reliability,
                )
                if group_key:
                    common[group_key] = group
                if spec.grouping == "sii":
                    common["sii_on"] = "deciles"
                    common["ci_method"] = "simulation"
                rate, rate_flag = _number(cell(row, value_i), f"{where} value")
                low, low_flag = _number(cell(row, low_i), f"{where} lower")
                high, high_flag = _number(cell(row, high_i), f"{where} upper")
                if rate is not None:
                    if low is None or high is None:
                        raise ValueError(f"{where}: rate has no interval")
                    if not low - 1e-6 <= rate <= high + 1e-6:
                        raise ValueError(f"{where}: interval {low}-{high} does not contain {rate}")
                elif low_flag not in NOT_PUBLISHED_FLAGS or high_flag not in NOT_PUBLISHED_FLAGS:
                    raise ValueError(f"{where}: missing rate but interval flag {low_flag!r}/{high_flag!r}")
                unit = UNIT_SII if spec.grouping == "sii" else UNIT_RATE
                out.append(
                    _obs(
                        nation, year, rate, unit, _status(rate_flag),
                        notes_line(**common, ci95_lower=low, ci95_upper=high, gap=rate_flag),
                    )
                )
                if count_i is not None:
                    count, count_flag = _number(cell(row, count_i), f"{where} deaths")
                    out.append(
                        _obs(
                            nation, year, count, UNIT_DEATHS, _status(count_flag),
                            notes_line(**common, gap=count_flag),
                        )
                    )
    finally:
        wb.close()
    require(out, INDICATOR_ID)
    out.sort(key=lambda obs: (obs.geography_code, obs.period_start, obs.unit, obs.notes))
    return out


class AvoidableMortalityByDeprivationEwConnector(HealthPinConnector):
    pins = (PIN,)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Avoidable mortality by deprivation (England and Wales)",
            sector="people-society",
            publisher="Office for National Statistics (ONS)",
            source_url=LANDING_URL,
            series_id=(
                "Socioeconomic inequalities in avoidable mortality in England and Wales, "
                "2025 edition (2001 to 2025)"
            ),
            geography=(
                "England (E92000001) by IMD decile and quintile, and Wales (W92000004) "
                "by WIMD decile and quintile. Two separate series. The Wales sheets "
                "label the column 'IMD'; note 7 says the Wales index is WIMD, and rows "
                "are labelled WIMD. England and Wales are never added. There is no UK "
                "total. Group 1 is the most deprived. Ages 0-74, from the definitions "
                "sheet. LSOA vintage changes inside the series (note 13)."
            ),
            frequency="annual",
            unit="per 100,000 (ESP2013); death counts stored with unit deaths",
            definition=(
                "Age-standardised mortality rates (2013 European Standard Population) "
                "for deaths registered in each year whose underlying cause is classified "
                "as avoidable, preventable or treatable, by sex and deprivation group, "
                "plus the published death counts and the slope index of inequality "
                "(SII) in the same rate units. Cause-group rates are the published "
                "breakdown of avoidable mortality. The definitions sheet lists the "
                "ICD-10 codes. Some causes are split 50/50 between preventable and "
                "treatable, so some death counts end in .5. Classification of a cause "
                "is not a judgement on any one death."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.avoidable_mortality_by_deprivation_ew",
            curated_path="curated/observations.csv",
            update_cadence="annual; next release to be announced (ONS, 2 Nov 2026)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Tables 1 and 5 (decile rates), 4 and 8 (quintile rates) and 2 and 6 "
                "(avoidable by cause): one rate observation and one death-count "
                "observation per published cell. Tables 3 and 7: one SII observation "
                "per measure, year and sex (ci_method=simulation, sii_on=deciles). "
                "notes carry measure, sex, the group (imd_decile, imd_quintile, "
                "wimd_decile or wimd_quintile), deprivation_index from note 7, "
                "lsoa_vintage from note 13, age=0-74, basis=registration, and the "
                "published 95% limits. [x] stays a missing rate (gap=x); the death "
                "count is still stored. [u] on a Wales cause row is copied onto that "
                "row's rate and death count as reliability=u. NOT STORED: the definitions "
                "sheet (ICD-10 list; it stays in the raw file), the cover, contents "
                "and notes sheets. No sums across nations, deciles and quintiles, "
                "or causes."
            ),
            caveats=(
                "ENGLAND AND WALES ARE SEPARATE. IMD and WIMD are different indexes. "
                "Do not add the two countries and do not call either a UK figure. "
                "Deaths are registrations, not occurrences; non-residents are excluded "
                "(notes 1 and 2). Rates are per 100,000, ESP2013, ages 0-74. "
                "AVOIDABLE, PREVENTABLE AND TREATABLE ARE THE PUBLISHED CLASSIFICATION, "
                "not a statement that an individual death could have been avoided. "
                "On the decile sheets the preventable and treatable death counts add "
                "to the avoidable count; the rates can differ by 0.1 because ONS "
                "rounds. Quintile death counts are published separately and are not "
                "always the sum of the two deciles (England, males, avoidable, 2020, "
                "quintile 1 is 23,477; deciles 1 and 2 are 12,981 and 10,492). Do not "
                "add deciles and quintiles. The SII is a modelled slope across deciles "
                "in rate units, not a gap in years of life, and its intervals are "
                "simulated (notes 10 and 11). It is not the life-expectancy SII in "
                "hle-by-deprivation-ew or health-inequalities-sii-rii-england. INDEX "
                "VINTAGE CHANGES INSIDE THE SERIES (note 7). England: IMD 2004 "
                "(2001-2003), IMD 2007 (2004-2006), IMD 2010 (2007-2010), IMD 2015 "
                "(2011-2015), IMD 2019 (2016-2020), IMD 2025 (2021 onwards). Wales: "
                "WIMD 2005 (2001-2004), WIMD 2008 (2005-2007), WIMD 2011 (2008-2010), "
                "WIMD 2014 (2011-2014), WIMD 2019 (2015-2020), WIMD 2025 (2021 onwards). "
                "LSOA codes also change (note 13): 2001 codes for 2001-2008, 2011 "
                "codes for 2009-2020, 2021 codes for 2021 onwards. Group 1 is the most "
                "deprived. Rates are not calculated for fewer than 10 deaths; the one "
                "such cell (Wales, females, injuries, quintile 5, 2005, 9 deaths) has "
                "a missing rate and the count 9. [u] means low reliability, and the "
                "rate is still published. The cause group 'Provisional assignment of "
                "new diseases' is the published COVID-19 group (U07.1-U07.2, note 14) "
                "and appears only for England in 2020; the word provisional is the "
                "category name, not a provisional statistic. Wales cause rows for "
                "infectious diseases are published only from 2020. No year in this "
                "workbook is marked provisional. Tables 4, 5, 6 and 8 cite [note 15]; "
                "the Notes sheet ends at [note 14], so that note was not applied. "
                "The contents sheet describes Table 6 as deciles; the sheet itself "
                "and the bulletin use quintiles, and the quintile header is what is "
                "stored. The 2024 and 2023 editions are on the same landing page and "
                "are not pinned."
            ),
            revision_notes=(
                "Pinned the 2025 edition, released 2 Nov 2026, retrieved 2026-12-15. "
                "The file hash matches the live ONS download of bydeprivation2025.xlsx. "
                f"Bulletin: {BULLETIN_URL}"
            ),
            related_indicator_ids=["deaths-registered-ew"],
            open_questions=[
                "Tables 4, 5, 6 and 8 cite [note 15], which is not on the Notes sheet.",
            ],
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_workbook(self.data_root / PIN.raw_path)


# Bulletin, Avoidable mortality in England and Wales: 2025, section 5.
# (nation code, sex, decile, expected rate)
BULLETIN_RATES: tuple[tuple[str, str, str, float], ...] = (
    ("E92000001", "male", "1", 547.8),
    ("E92000001", "male", "10", 144.7),
    ("E92000001", "female", "1", 327.5),
    ("E92000001", "female", "10", 95.2),
    ("W92000004", "male", "1", 611.7),
    ("W92000004", "male", "10", 162.6),
    ("W92000004", "female", "1", 393.6),
    ("W92000004", "female", "10", 117.9),
)


def reconcile(observations: Sequence[Observation]) -> list[str]:
    failures: list[str] = []
    latest = [obs for obs in observations if obs.period_start == "2025-01-01"]

    def find(code: str, unit: str, **need: str) -> Observation | None:
        for obs in latest:
            if obs.geography_code != code or obs.unit != unit:
                continue
            if all(note_get(obs.notes, key) == value for key, value in need.items()):
                return obs
        return None

    for code, sex, decile, expected in BULLETIN_RATES:
        group_key = "imd_decile" if code.startswith("E") else "wimd_decile"
        obs = find(
            code, UNIT_RATE, series="avoidable mortality", sex=sex,
            group_kind="decile", **{group_key: decile},
        )
        if obs is None or obs.value is None or abs(obs.value - expected) > 0.001:
            failures.append(f"{code} {sex} decile {decile}: got {None if obs is None else obs.value}, expected {expected}")

    # Sheet cells that are not in the bulletin prose: SII, a half-death, and the [x] rate.
    sii_male = find("E92000001", UNIT_SII, series="slope index of inequality", measure="avoidable mortality", sex="male")
    if sii_male is None or sii_male.value is None or abs(sii_male.value - 404.3) > 0.001:
        failures.append(f"England male avoidable SII 2025: {None if sii_male is None else sii_male.value}")
    half = find(
        "E92000001", UNIT_DEATHS, series="treatable mortality", sex="male",
        group_kind="decile", imd_decile="1",
    )
    if half is None or half.value is None or abs(half.value - 3407.5) > 0.001:
        failures.append(f"England male treatable decile 1 deaths: {None if half is None else half.value}")

    suppressed = [
        obs for obs in observations
        if obs.unit == UNIT_RATE and note_get(obs.notes, "gap") == "x"
    ]
    if len(suppressed) != 1 or suppressed[0].period_start != "2005-01-01":
        failures.append(f"expected one [x] rate in 2005, found {len(suppressed)}")
    else:
        count = [
            obs for obs in observations
            if obs.unit == UNIT_DEATHS
            and obs.geography_code == "W92000004"
            and obs.period_start == "2005-01-01"
            and note_get(obs.notes, "cause") == "Injuries"
            and note_get(obs.notes, "sex") == "female"
            and note_get(obs.notes, "wimd_quintile") == "5"
        ]
        if len(count) != 1 or count[0].value != 9:
            failures.append(f"Wales 2005 female injuries quintile 5 count: {count}")

    deaths: dict[tuple[str, str, str, str, str], float] = {}
    for obs in observations:
        if obs.unit != UNIT_DEATHS or note_get(obs.notes, "group_kind") not in {"decile", "quintile"}:
            continue
        if note_get(obs.notes, "cause"):
            continue
        group_kind = note_get(obs.notes, "group_kind")
        group_key = next(
            key for key in ("imd_decile", "imd_quintile", "wimd_decile", "wimd_quintile")
            if note_get(obs.notes, key)
        )
        # Decile 1 and quintile 1 are different groups. Keep both in the key.
        deaths[(
            obs.geography_code, obs.period_start, note_get(obs.notes, "sex"),
            group_kind, note_get(obs.notes, group_key), note_get(obs.notes, "series"),
        )] = obs.value if obs.value is not None else float("nan")
    checked = 0
    for (code, start, sex, kind, group, series), value in deaths.items():
        if series != "avoidable mortality":
            continue
        preventable = deaths.get((code, start, sex, kind, group, "preventable mortality"))
        treatable = deaths.get((code, start, sex, kind, group, "treatable mortality"))
        checked += 1
        if preventable is None or treatable is None or abs(preventable + treatable - value) > 0.001:
            failures.append(
                f"split {code} {start} {sex} {kind} {group}: {value} != {preventable}+{treatable}"
            )
            if len(failures) > 8:
                break
    if checked != 1500:
        failures.append(f"split checks {checked}, expected 1500 (decile and quintile avoidable cells)")
    if len(observations) != 19460:
        failures.append(f"row count {len(observations)}, expected 19460")
    codes = {obs.geography_code for obs in observations}
    if codes != {"E92000001", "W92000004"}:
        failures.append(f"geographies {codes}")
    return failures


def main() -> None:
    connector = AvoidableMortalityByDeprivationEwConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    failures = reconcile(observations)
    if failures:
        raise SystemExit("Reconciliation failed:\n" + "\n".join(failures))
    connector.write_hand_off(evidence, observations)
    print(f"observations: {len(observations)}")
    print(f"reconciliation checks passed: {len(BULLETIN_RATES) + 3}")


if __name__ == "__main__":
    main()
