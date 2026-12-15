"""Slope index of inequality for life expectancy and healthy life expectancy, England.

PE-G2-04H, indicator ``health-inequalities-sii-rii-england``.

Plain-language approach:
1. Pin four OHID Fingertips CSVs and their metadata. The URLs are built in
   ``_fingertips.py`` so the later move off Fingertips is one change.
2. Keep every measurement row Fingertips publishes for England, regions and
   local authorities. Drop rows labelled "Limits for SII regression charts":
   those are chart guides, not the slope index.
3. Do not invent a UK figure, a relative index (RII), or an England total
   where the file has none.

The four ids are all the slope index of inequality (SII), in years:

- ``92901`` life expectancy at birth, inside England, each region and each
  local authority (three-year).
- ``93190`` the same at age 65.
- ``90825`` healthy life expectancy at birth for England only (three-year).
  The values match the ONS England series in ``hle-by-deprivation-ew``.
- ``92031`` healthy life expectancy at birth inside regions and upper-tier
  local authorities (one five-year period). Different method. No England row.

Fingertips calls 92901, 90825 and 92031 age "All ages". The definition is
expectancy at birth, so ``band`` is taken from the indicator, and the
published age label is kept beside it.
"""

from __future__ import annotations

from pathlib import Path
from typing import Sequence

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._fingertips import (
    CSV_CONTENT_TYPE,
    FingertipsRecord,
    indicator_csv_url,
    metadata_csv_url,
    read_indicator_csv,
)
from ._health_common import HealthPinConnector
from ._pinned import Pin, note_get, notes_line, require

INDICATOR_ID = "health-inequalities-sii-rii-england"
LANDING_URL = "https://fingertips.phe.org.uk/profile/public-health-outcomes-framework"
# Order is the metadata URL order, so the pinned metadata hash stays stable.
FINGERTIPS_IDS = ("90825", "92031", "92901", "93190")
NOTION_URL = "https://app.notion.com/p/43765471768581419de9c86d632c9c9a"
SOURCE_VERSION = (
    "OHID Fingertips PHOF slope index of inequality, England: "
    "92901 and 93190 updated 2026-04-20, 90825 updated 2026-04-21, "
    "92031 updated 2026-10-21"
)

# Published "Date updated" on each indicator, ISO.
_UPDATED = {
    "92901": "2026-04-20",
    "93190": "2026-04-20",
    "90825": "2026-04-21",
    "92031": "2026-10-21",
}
_SEX = {"Male": "male", "Female": "female"}
# A real slope index in this extract is a few years, positive or negative.
# Chart-helper rows are life-expectancy levels near 70 and must not slip through.
_SII_MIN, _SII_MAX = -30.0, 40.0

UNIT_LE = "years (slope index of inequality, life expectancy)"
UNIT_HLE = "years (slope index of inequality, healthy life expectancy)"


def _pin(indicator_id: str) -> Pin:
    return Pin(
        url=indicator_csv_url(indicator_id),
        raw_path=f"raw/2026-12-15/{indicator_id}.csv",
        sha256={
            "92901": "3b8cc592c1b30b29ef0ae0ea0971c90b05f858fc92d0acbb38f29c7dd4d7ddee",
            "93190": "925f13d43f0fe4a14da7245fe8488cb1d19496901851923d674a0a19cf373d05",
            "92031": "efc15bdc8dc30f0fe259beacc12881372fab96a931388b56d6eaa943445e3aa4",
            "90825": "a73d7970ae5f0534bf3cfb727ea696784f15f6dc659bbf286f28daf99967e0af",
        }[indicator_id],
        release_date=_UPDATED[indicator_id],
        content_type=CSV_CONTENT_TYPE,
    )


PIN_92901 = _pin("92901")
PIN_93190 = _pin("93190")
PIN_92031 = _pin("92031")
PIN_90825 = _pin("90825")
PIN_META = Pin(
    url=metadata_csv_url(FINGERTIPS_IDS),
    raw_path="raw/2026-12-15/indicator_metadata.csv",
    sha256="fd1b91605511fd09a8e81b8ad1e72a519f5637b2d6e119c49d515be25e7a3387",
    release_date="",
    content_type=CSV_CONTENT_TYPE,
)


def deprivation_index(indicator_id: str, start_year: int) -> str:
    """Index vintage for this period, from the publisher's own method text.

    92901 and 93190: Fingertips methodology (which IMD edition each window uses).
    92031: methodology says IMD 2025 for the only period, 2019-23.
    90825: every value and interval matches ONS ``hle-by-deprivation-ew``
    England HLE SII, so the vintage is that workbook's note 4. Fingertips'
    methodology paragraph still opens with "IMD 2019"; that sentence is stale.
    """
    if indicator_id == "92031":
        if start_year != 2019:
            raise ValueError(f"92031 expected a 2019 start, got {start_year}")
        return "IMD 2025"
    if indicator_id == "90825":
        if 2013 <= start_year <= 2015:
            return "IMD 2015"
        if 2016 <= start_year <= 2021:
            return "IMD 2019"
        if start_year == 2022:
            return "IMD 2025"
        raise ValueError(f"90825 has no vintage for start year {start_year}")
    if indicator_id == "92901" and 2001 <= start_year <= 2009:
        return "IMD 2010"
    if indicator_id in {"92901", "93190"}:
        if 2011 <= start_year <= 2015:
            return "IMD 2015"
        if 2016 <= start_year <= 2021:
            return "IMD 2019"
        if start_year == 2022:
            return "IMD 2025"
        raise ValueError(f"{indicator_id} has no vintage for start year {start_year}")
    raise ValueError(f"Unexpected indicator {indicator_id}")


def _series_fields(record: FingertipsRecord) -> dict[str, str]:
    """Names, unit and method token for one of the four ids."""
    indicator_id = record.indicator_id
    if indicator_id == "92901":
        return {
            "series": "slope index of inequality, life expectancy at birth",
            "unit": UNIT_LE,
            "band": "at birth",
            "method": "within_area_lsoa",
        }
    if indicator_id == "93190":
        return {
            "series": "slope index of inequality, life expectancy at 65",
            "unit": UNIT_LE,
            "band": "at 65",
            "method": "within_area_lsoa",
        }
    if indicator_id == "90825":
        return {
            "series": "slope index of inequality, healthy life expectancy at birth",
            "unit": UNIT_HLE,
            "band": "at birth",
            "method": "national_ons_republish",
        }
    if indicator_id == "92031":
        return {
            "series": "slope index of inequality, healthy life expectancy at birth",
            "unit": UNIT_HLE,
            "band": "at birth",
            "method": "within_area_msoa",
        }
    raise ValueError(f"Unexpected Fingertips id {indicator_id}")


def _status(record: FingertipsRecord) -> tuple[str, str]:
    """Return ``(observation_status, gap)``. A blank is a gap, not zero."""
    note = record.value_note.lower()
    if record.value is None:
        if "too small" in note:
            return "missing", "too_small"
        if record.value_flag in {"", "blank"}:
            return "missing", "blank"
        return "missing", record.value_flag
    if "provisional" in note:
        return "provisional", ""
    return "final", ""


def _check_record(record: FingertipsRecord) -> None:
    where = f"{record.indicator_id} {record.area_code} {record.time_period} {record.sex}"
    if record.indicator_id not in _UPDATED:
        raise ValueError(f"{where}: unexpected id")
    if record.category_type or record.category:
        raise ValueError(f"{where}: unexpected category {record.category_type!r} {record.category!r}")
    if not record.area_code.startswith("E"):
        raise ValueError(f"{where}: area is not an England code")
    if record.sex not in _SEX:
        raise ValueError(f"{where}: unexpected sex {record.sex!r}")
    start_year = int(record.period_start[:4])
    if record.indicator_id == "92901" and start_year <= 2009 and record.area_type != "England":
        raise ValueError(f"{where}: IMD 2010 years are published for England only")
    if record.indicator_id == "90825" and record.area_type != "England":
        raise ValueError(f"{where}: 90825 is England only")
    if record.indicator_id == "92031" and record.area_type == "England":
        raise ValueError(f"{where}: 92031 publishes no England total; do not keep a surprise one without review")
    if record.value is not None and not _SII_MIN < record.value < _SII_MAX:
        raise ValueError(f"{where}: value {record.value} is outside the slope-index range")
    if record.value is not None:
        if record.ci_low is None or record.ci_high is None:
            raise ValueError(f"{where}: valued row has no 95% interval")
        if not record.ci_low - 1e-6 <= record.value <= record.ci_high + 1e-6:
            raise ValueError(
                f"{where}: interval {record.ci_low}-{record.ci_high} does not contain {record.value}"
            )


def record_to_observation(record: FingertipsRecord) -> Observation:
    _check_record(record)
    fields = _series_fields(record)
    start_year = int(record.period_start[:4])
    status, gap = _status(record)
    provisional_population = "provisional" in record.value_note.lower()
    quality = ""
    if record.indicator_id == "90825":
        quality = "official statistics in development"
    return Observation(
        indicator_id=INDICATOR_ID,
        period_start=record.period_start,
        period_end=record.period_end,
        geography_code=record.area_code,
        geography_label=record.area_name,
        value=record.value,
        unit=fields.pop("unit"),
        observation_status=status,  # type: ignore[arg-type]
        source_version=SOURCE_VERSION,
        notes=notes_line(
            **fields,
            fingertips_id=record.indicator_id,
            sex=_SEX[record.sex],
            age_label=record.age,
            area_type=record.area_type,
            window=record.time_period_range,
            deprivation_index=deprivation_index(record.indicator_id, start_year),
            ci95_lower=record.ci_low,
            ci95_upper=record.ci_high,
            ci_method="simulation",
            population_data="provisional" if provisional_population else "",
            gap=gap,
            parent_code=record.parent_code,
            fingertips_denominator=record.denominator,
            quality=quality,
        ),
    )


def parse_all(data_root: Path) -> list[Observation]:
    expected_skipped = {"92901": 7848, "93190": 0, "92031": 0, "90825": 0}
    expected_rows = {"92901": 7866, "93190": 7848, "92031": 324, "90825": 20}
    out: list[Observation] = []
    seen: set[tuple[str, str, str, str]] = set()
    for pin, indicator_id in (
        (PIN_92901, "92901"),
        (PIN_93190, "93190"),
        (PIN_92031, "92031"),
        (PIN_90825, "90825"),
    ):
        extract = read_indicator_csv(data_root / pin.raw_path)
        if extract.skipped_chart_helpers != expected_skipped[indicator_id]:
            raise ValueError(
                f"{indicator_id}: dropped {extract.skipped_chart_helpers} chart-helper rows, "
                f"expected {expected_skipped[indicator_id]}"
            )
        if len(extract.records) != expected_rows[indicator_id]:
            raise ValueError(
                f"{indicator_id}: {len(extract.records)} rows, expected {expected_rows[indicator_id]}"
            )
        for record in extract.records:
            if record.indicator_id != indicator_id:
                raise ValueError(f"{pin.raw_path} contains id {record.indicator_id}")
            key = (record.indicator_id, record.area_code, record.sex, record.period_start)
            if key in seen:
                raise ValueError(f"Duplicate row {key}")
            seen.add(key)
            out.append(record_to_observation(record))
    out.sort(key=lambda obs: (note_get(obs.notes, "fingertips_id"), obs.geography_code, obs.period_start, obs.notes))
    require(out, INDICATOR_ID)
    return out


class HealthInequalitiesSiiRiiEnglandConnector(HealthPinConnector):
    pins = (PIN_92901, PIN_93190, PIN_92031, PIN_90825, PIN_META)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Slope index of inequality in life expectancy and healthy life expectancy (England)",
            sector="people-society",
            publisher="Office for Health Improvement and Disparities (OHID)",
            source_url=LANDING_URL,
            series_id=(
                "Fingertips public health outcomes framework A02a/A02b/A02c: "
                "92901, 93190, 90825, 92031"
            ),
            geography=(
                "England only (area codes starting with E). 92901 and 93190: England "
                "(E92000001), regions, counties, unitary authorities and districts, as "
                "published. 90825: England only. 92031: regions, counties and unitary "
                "authorities; no England row is published and none is added. No Wales, "
                "Scotland, Northern Ireland or UK figure."
            ),
            frequency="annual",
            unit="years (slope index of inequality; see each row)",
            definition=(
                "Slope index of inequality (SII): the gap in years between the most and "
                "least deprived end of a population-weighted straight line through "
                "deprivation groups. Not the relative index of inequality, which is not "
                "in these files and is not calculated. 92901 life expectancy at birth and "
                "93190 at age 65, three-year windows, slope within each published area "
                "(LSOA deprivation deciles). 90825 healthy life expectancy at birth for "
                "England, three-year, national deprivation deciles. 92031 healthy life "
                "expectancy at birth within each region and upper-tier local authority, "
                "one five-year window (2019-23), using MSOA estimates. 95% intervals are "
                "the publisher's simulated intervals."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.health_inequalities_sii_rii_england",
            curated_path="curated/observations.csv",
            update_cadence=(
                "92901, 93190 and 90825 annually; 92031 is a Census-based five-year "
                "estimate that Fingertips says will not be updated"
            ),
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Four Fingertips CSVs, one indicator id each. Chart-helper rows whose "
                "category type is 'Limits for SII regression charts' are dropped (7,848 "
                "rows on 92901; none on the others). Each remaining row is one "
                "observation. Blank values stay missing (gap=too_small when the note "
                "says the number of cases is too small). notes carry fingertips_id, sex, "
                "band (at birth or at 65), the published age_label, area_type, window "
                "(3y or 5y), deprivation_index, method, and the simulated 95% limits. "
                "Vintages: 92901 uses IMD 2010 (2001-03 to 2009-11, England only), IMD "
                "2015 (2011-13 to 2015-17), IMD 2019 (2016-18 to 2021-23), IMD 2025 "
                "(2022-24); 93190 uses the same three from 2011-13, with no IMD 2010 "
                "years. 92031 is IMD 2025. 90825 vintages follow ONS England HLE "
                "(IMD 2015, IMD 2019, IMD 2025) because the values match that workbook. "
                "No UK total, no RII, no England row added to 92031. Metadata CSV is "
                "pinned and not turned into observations."
            ),
            caveats=(
                "ENGLAND ONLY. These rows are not a UK series. METHOD DIFFERENCES, do "
                "not plot against ONS hle-by-deprivation-ew unless both source and "
                "method are labelled. 90825 (method=national_ons_republish) matches the "
                "ONS England healthy-life-expectancy slope index at birth exactly, "
                "including intervals (20 comparisons, difference 0.00) and carries "
                "quality=official statistics in development for that reason. Fingertips' "
                "methodology text still opens with IMD 2019; that sentence was not "
                "updated when the back series was aligned to ONS. 92901 and 93190 "
                "(method=within_area_lsoa) are OHID calculations inside each area. "
                "Where years overlap, the England rows are within 0.1 year of the ONS "
                "England life-expectancy slope index rounded to one decimal, except "
                "2021-23, which this file marks as provisional population data (male "
                "at birth 10.504 against ONS 10.6). Fingertips says the England and "
                "region figures are not a benchmark for local-authority figures, "
                "because a local slope only sees deprivation inside that authority. "
                "92031 (method=within_area_msoa) is one five-year period, IMD 2025, "
                "Census 2021 self-reported health at MSOA level. It has no England row. "
                "Fingertips says it must not be compared with 90825. The published age "
                "label on 92901, 90825 and 92031 is 'All ages'; the measure is "
                "expectancy at birth (band=at birth). 93190 age label is '65'. "
                "Confidence intervals are simulated. Index vintage changes inside "
                "92901, 93190 and 90825: do not read a change across a vintage boundary "
                "as only a health change. Three-year windows overlap. 2021-23 rows "
                "with the provisional population note are observation_status=provisional; "
                "2022-24 is not marked provisional in this extract. A negative slope is "
                "published for some local authorities and is kept. Relative index of "
                "inequality is not in these four indicators and is not calculated. "
                "Designation of 92901, 93190 and 92031 is not stated in the metadata "
                "caveats field."
            ),
            revision_notes=(
                "First Fingertips pin, retrieved 2026-12-15. File hashes match the live "
                "API on that day. Metadata dates: 92901 and 93190 20 Apr 2026, 90825 "
                "21 Apr 2026, 92031 21 Oct 2026."
            ),
            related_indicator_ids=["hle-by-deprivation-ew"],
            open_questions=[
                "Fingertips 90825 methodology text still opens with IMD 2019, while the "
                "values match the ONS workbook (mixed IMD 2015 / 2019 / 2025). Rows are "
                "labelled with the ONS vintage.",
                "Relative index of inequality is in the registry title but not in these "
                "four indicator files. It is not calculated.",
            ],
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_all(self.data_root)


# Cells copied from the pinned CSVs. A column shift fails these.
# (fingertips id, area code, sex, period start, expected value or None, status)
CHECKS: tuple[tuple[str, str, str, str, float | None, str], ...] = (
    ("92901", "E92000001", "male", "2022-01-01", 10.373953779621, "final"),
    ("92901", "E92000001", "female", "2022-01-01", 8.02918521189214, "final"),
    ("92901", "E92000001", "male", "2021-01-01", 10.5041862974339, "provisional"),
    ("92901", "E92000001", "male", "2001-01-01", 9.3, "final"),
    ("93190", "E92000001", "male", "2022-01-01", 5.50995833635475, "final"),
    ("93190", "E92000001", "female", "2022-01-01", 4.79004321524181, "final"),
    ("90825", "E92000001", "male", "2022-01-01", 19.3, "final"),
    ("90825", "E92000001", "female", "2022-01-01", 20.1, "final"),
    ("90825", "E92000001", "male", "2013-01-01", 18.6, "final"),
    ("92031", "E06000001", "male", "2019-01-01", 19.8198, "final"),
)


def reconcile(observations: Sequence[Observation]) -> list[str]:
    failures: list[str] = []
    by_key = {}
    england_92031 = 0
    for obs in observations:
        indicator = note_get(obs.notes, "fingertips_id")
        sex = note_get(obs.notes, "sex")
        by_key[(indicator, obs.geography_code, sex, obs.period_start)] = obs
        if indicator == "92031" and obs.geography_code == "E92000001":
            england_92031 += 1
        if not obs.geography_code.startswith("E"):
            failures.append(f"non-England code {obs.geography_code}")
    if england_92031:
        failures.append(f"92031 has {england_92031} England rows")
    for indicator, code, sex, start, expected, status in CHECKS:
        obs = by_key.get((indicator, code, sex, start))
        if obs is None:
            failures.append(f"missing {indicator} {code} {sex} {start}")
            continue
        if obs.observation_status != status:
            failures.append(f"{indicator} {sex} {start}: status {obs.observation_status}, expected {status}")
        if expected is None:
            if obs.value is not None:
                failures.append(f"{indicator} {sex} {start}: expected a gap, got {obs.value}")
        elif obs.value is None or abs(obs.value - expected) > 1e-6:
            failures.append(f"{indicator} {sex} {start}: got {obs.value}, expected {expected}")
    if len(observations) != 16058:
        failures.append(f"row count {len(observations)}, expected 16058")
    return failures


def main() -> None:
    connector = HealthInequalitiesSiiRiiEnglandConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    failures = reconcile(observations)
    if failures:
        raise SystemExit("Reconciliation failed:\n" + "\n".join(failures))
    connector.write_hand_off(evidence, observations)
    print(f"observations: {len(observations)}")
    print(f"reconciliation checks passed: {len(CHECKS)}")


if __name__ == "__main__":
    main()
