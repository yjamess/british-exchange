"""ONS healthy life expectancy and life expectancy by national area deprivation.

PE-G2-04D, indicator ``hle-by-deprivation-ew``. Released 15 Apr 2026.

Plain-language approach:
1. Pin two ONS workbooks from the 2013-15 to 2022-24 edition:
   ``hleimd2224eng.xlsx`` (England, IMD deprivation DECILES) and
   ``hleimd2224wal.xlsx`` (Wales, WIMD deprivation QUINTILES).
2. In each workbook read four sheets. Sheets 2 and 5 are pivot copies of sheets 1
   and 4, so they are not read again.

   - sheet 1  life expectancy (LE) by sex x age band x deprivation group
   - sheet 4  healthy life expectancy (HLE), the same layout
   - sheet 3  slope index of inequality (SII) for LE, at birth and at 65, plus
              the publisher's "Range"
   - sheet 6  SII for HLE, at birth and at 65, plus "Range"
3. Each cell becomes one observation, as published; the published lower and upper
   95% limits stay in ``notes``. The deprivation index used for each period (for
   example "IMD 2019") is read from ONS note 4 in the workbook itself and written
   onto every row, never typed in by hand.

England and Wales are two separate series. IMD (England) and WIMD (Wales) are
different indices cut into different groups (10 and 5), so a decile is never
compared with a quintile, and nothing is added across the two.

Not stored: the workbooks' rounded "Proportion (%)" columns (and the SII / range
of that proportion); years in poor health (LE minus HLE) and the share of life
in good health are derived, so they are described in the manifest only.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Sequence

from openpyxl import load_workbook

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._health_common import HealthPinConnector, cell
from ._pinned import Pin, note_get, notes_line, ons_file_url, require, to_number

INDICATOR_ID = "hle-by-deprivation-ew"
LANDING_ENG = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/"
    "healthinequalities/datasets/healthylifeexpectancybynationalareadeprivationenglandtimeseries"
)
LANDING_WAL = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/"
    "healthinequalities/datasets/healthylifeexpectancybynationalareadeprivationwalestimeseries"
)
BULLETIN_URL = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/"
    "healthinequalities/bulletins/healthylifeexpectancybynationalareadeprivationenglandandwales/"
    "between2013to2015and2022to2024"
)
_BASE = (
    "/peoplepopulationandcommunity/healthandsocialcare/healthinequalities/datasets/"
)
PIN_ENG = Pin(
    url=ons_file_url(
        _BASE + "healthylifeexpectancybynationalareadeprivationenglandtimeseries/"
        "between2013to2015and2022to2024/hleimd2224eng.xlsx"
    ),
    raw_path="raw/2026-12-02/hleimd2224eng.xlsx",
    sha256="0c9e8052b6dbaafa6dfb9e1ef0f4e0476f4482d0ee264d971552a4617f9299c6",
    release_date="2026-04-15",
)
PIN_WAL = Pin(
    url=ons_file_url(
        _BASE + "healthylifeexpectancybynationalareadeprivationwalestimeseries/"
        "between2013to2015and2022to2024/hleimd2224wal.xlsx"
    ),
    raw_path="raw/2026-12-02/hleimd2224wal.xlsx",
    sha256="065b25f957e2258a936601678a7b1bb78952e3c78dd680b10e8a71d250756c87",
    release_date="2026-04-15",
)
SOURCE_VERSION = (
    "ONS Healthy life expectancy by national area deprivation, England and Wales: "
    "between 2013 to 2015 and 2022 to 2024 (15 Apr 2026)"
)
NOTION_URL = "https://app.notion.com/p/8780d864ff89472cac966464c4db7558"  # Registry (row link set by Orchestrator)

UNIT_LE = "years (life expectancy)"
UNIT_HLE = "years (healthy life expectancy)"
UNIT_SII_LE = "years (slope index of inequality, life expectancy)"
UNIT_SII_HLE = "years (slope index of inequality, healthy life expectancy)"
UNIT_RANGE = "years (range between least and most deprived group)"
PERIOD_RE = re.compile(r"^(\d{4}) to (\d{4})$")
SEX = {"Male": "male", "Female": "female"}
QUALITY_HLE = "official statistics in development"


class Nation:
    """Everything that differs between the England and Wales workbooks."""

    def __init__(
        self, *, key: str, pin: Pin, code: str, label: str, group_col: str, group_key: str,
        n_groups: int, index_name: str, landing: str, le_rows: int, hle_rows: int,
    ) -> None:
        self.key, self.pin, self.code, self.label = key, pin, code, label
        self.group_col, self.group_key, self.n_groups = group_col, group_key, n_groups
        self.index_name, self.landing = index_name, landing
        self.le_rows, self.hle_rows = le_rows, hle_rows


NATIONS = (
    Nation(
        key="england", pin=PIN_ENG, code="E92000001", label="England", group_col="IMD decile",
        group_key="imd_decile", n_groups=10, index_name="IMD", landing=LANDING_ENG,
        le_rows=4800, hle_rows=4000,
    ),
    Nation(
        key="wales", pin=PIN_WAL, code="W92000004", label="Wales", group_col="WIMD quintile",
        group_key="wimd_quintile", n_groups=5, index_name="WIMD", landing=LANDING_WAL,
        le_rows=2400, hle_rows=2000,
    ),
)

_VINTAGE_RANGE = re.compile(
    r"between (\d{4}) to \d{4} and (\d{4}) to \d{4} are based on "
    r"(?:[A-Za-z ]*Index of Multiple Deprivation \()?(W?IMD)\)? (\d{4})"
)
_VINTAGE_LAST = re.compile(
    r"for (\d{4}) to \d{4} are based on "
    r"(?:[A-Za-z ]*Index of Multiple Deprivation \()?(W?IMD)\)? (\d{4})"
)


def read_vintages(wb, index_name: str) -> dict[int, str]:
    """Map first year of each period -> index vintage, from ONS note 4 on the Notes sheet."""
    text = ""
    for row in wb["Notes"].iter_rows(values_only=True):
        if row and row[0] == 4 and row[1]:
            text = str(row[1])
            break
    if not text:
        raise ValueError("Notes sheet: note 4 (index vintage) not found")
    out: dict[int, str] = {}
    for first, last, name, year in _VINTAGE_RANGE.findall(text):
        if name != index_name:
            raise ValueError(f"note 4 mentions {name}, expected {index_name}")
        for start in range(int(first), int(last) + 1):
            out[start] = f"{name} {year}"
    for first, name, year in _VINTAGE_LAST.findall(text):
        if name != index_name:
            raise ValueError(f"note 4 mentions {name}, expected {index_name}")
        out[int(first)] = f"{name} {year}"
    if not out:
        raise ValueError(f"Could not read any vintages from note 4: {text!r}")
    return out


def _number(raw: object, what: str) -> float:
    value, flag = to_number(raw)
    if value is None:
        raise ValueError(f"{what}: expected a number, got {raw!r} ({flag})")
    return value


def _data_rows(wb, sheet: str):
    rows = wb[sheet].iter_rows(values_only=True)
    for row in rows:
        if row and str(row[0]).strip() == "Period":
            break
    else:
        raise ValueError(f"sheet {sheet}: header row not found")
    for row in rows:
        if row and row[0] is not None:
            yield row


def _period(text: object) -> tuple[int, str, str]:
    match = PERIOD_RE.match(str(text).strip())
    if not match:
        raise ValueError(f"Unrecognised period {text!r}")
    return int(match[1]), f"{match[1]}-01-01", f"{match[2]}-12-31"


def _obs(nation: Nation, start: str, end: str, value: float, unit: str, notes: str) -> Observation:
    return Observation(
        indicator_id=INDICATOR_ID,
        period_start=start,
        period_end=end,
        geography_code=nation.code,
        geography_label=nation.label,
        value=value,
        unit=unit,
        observation_status="final",
        source_version=SOURCE_VERSION,
        notes=notes,
    )


def parse_nation(nation: Nation, workbook: Path) -> list[Observation]:
    wb = load_workbook(workbook, read_only=True, data_only=True)
    out: list[Observation] = []
    try:
        vint = read_vintages(wb, nation.index_name)

        def common(row_period: object, sex: str, band: str) -> tuple[str, str, dict[str, object]]:
            first_year, start, end = _period(row_period)
            if first_year not in vint:
                raise ValueError(f"No index vintage for period {row_period}")
            return start, end, dict(
                sex=SEX[sex.strip()], band=band.strip(), country=nation.label,
                deprivation_index=vint[first_year], geo_level="country",
            )

        # Levels: sheet "1" (LE) and sheet "4" (HLE): group, sex, band, value, interval.
        for sheet, series, unit, quality, n_rows in (
            ("1", "life expectancy by deprivation", UNIT_LE, "", nation.le_rows),
            ("4", "healthy life expectancy by deprivation", UNIT_HLE, QUALITY_HLE, nation.hle_rows),
        ):
            before = len(out)
            for row in _data_rows(wb, sheet):
                start, end, dims = common(row[0], str(row[2]), str(row[4]))
                where = f"{nation.key} sheet {sheet} {row[0]} g{row[1]} {row[2]} {row[4]}"
                value = _number(cell(row, 6), where)
                lci, uci = _number(cell(row, 7), where), _number(cell(row, 8), where)
                if not lci <= value <= uci:
                    raise ValueError(f"{where}: interval {lci}-{uci} does not contain {value}")
                group = int(row[1])
                if not 1 <= group <= nation.n_groups:
                    raise ValueError(f"{where}: group {group} outside 1-{nation.n_groups}")
                out.append(
                    _obs(
                        nation, start, end, value, unit,
                        notes_line(
                            series=series, **dims, **{nation.group_key: group},
                            ci95_lower=lci, ci95_upper=uci, quality=quality,
                        ),
                    )
                )
            if len(out) - before != n_rows:
                raise ValueError(f"{nation.key} sheet {sheet}: {len(out) - before} rows, expected {n_rows}")

        # Slope index of inequality: sheet "3" (LE) and sheet "6" (HLE).
        # Column positions: 5 range, 6 SII, 7 SII lower limit, 8 SII upper limit.
        for sheet, what, unit_sii, quality in (
            ("3", "life expectancy", UNIT_SII_LE, ""),
            ("6", "healthy life expectancy", UNIT_SII_HLE, QUALITY_HLE),
        ):
            for row in _data_rows(wb, sheet):
                start, end, dims = common(row[0], str(row[1]), str(row[3]))
                where = f"{nation.key} sheet {sheet} {row[0]} {row[1]} {row[3]}"
                rng = _number(cell(row, 5), where)
                sii = _number(cell(row, 6), where)
                lci, uci = _number(cell(row, 7), where), _number(cell(row, 8), where)
                if not lci <= sii <= uci:
                    raise ValueError(f"{where}: SII interval {lci}-{uci} does not contain {sii}")
                out.append(
                    _obs(
                        nation, start, end, sii, unit_sii,
                        notes_line(
                            series=f"slope index of inequality, {what}", **dims,
                            ci95_lower=lci, ci95_upper=uci, ci_method="simulation",
                            quality=quality,
                        ),
                    )
                )
                out.append(
                    _obs(
                        nation, start, end, rng, UNIT_RANGE,
                        notes_line(series=f"range, {what}", **dims, quality=quality),
                    )
                )
    finally:
        wb.close()
    require(out, f"{INDICATOR_ID} {nation.key}")
    return out


def parse_all(data_root: Path) -> list[Observation]:
    out: list[Observation] = []
    for nation in NATIONS:
        out.extend(parse_nation(nation, data_root / nation.pin.raw_path))
    out.sort(key=lambda o: (o.geography_code, o.notes, o.period_start))
    return out


class HleByDeprivationEwConnector(HealthPinConnector):
    pins = (PIN_ENG, PIN_WAL)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Healthy life expectancy and life expectancy by deprivation (England and Wales)",
            sector="people-society",
            publisher="Office for National Statistics (ONS)",
            source_url=LANDING_ENG,
            series_id=(
                "Healthy life expectancy by national area deprivation, England and Wales, "
                "time series: 2013-15 to 2022-24 edition (England workbook and Wales workbook)"
            ),
            geography=(
                "England (E92000001) by IMD deprivation decile (1 = most deprived 10% of "
                "LSOAs) and Wales (W92000004) by WIMD deprivation quintile (1 = most deprived "
                "20% of LSOAs). Two separate series: IMD and WIMD are different indices cut "
                "into different numbers of groups, so England and Wales are never compared "
                "or combined. LSOAs are the Census 2021 areas (32,844 in England, 1,909 in "
                "Wales). Scotland (SIMD) and Northern Ireland (NIMDM) are not covered."
            ),
            frequency="annual",
            unit="years (see each row's unit)",
            definition=(
                "Period life expectancy (LE) and healthy life expectancy (HLE: expected years "
                "in 'very good' or 'good' self-reported general health) by sex, age band and "
                "national deprivation group, with 95% lower and upper limits as published, "
                "and the slope index of inequality (SII, the population-weighted absolute gap "
                "in years between the most and least deprived areas) and the publisher's "
                "'range' (the extremes) at birth and at age 65. Age band '<1' is expectancy "
                "at birth; '65 to 69' is at age 65. LE 2011-13 to 2022-24; HLE 2013-15 to "
                "2022-24."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.hle_by_deprivation_ew",
            curated_path="curated/observations.csv",
            update_cadence="annual-ish; next release to be announced (ONS 2026-12-02)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Per workbook (England, Wales): sheet 1 (LE) and sheet 4 (HLE) -> one "
                "observation per period x deprivation group x sex x age band, with the "
                "published lower/upper limits in notes (ci95_lower / ci95_upper); sheet 3 "
                "(LE) and sheet 6 (HLE) -> one SII observation (with its published limits, "
                "ci_method=simulation) and one 'range' observation per period x sex x age "
                "band (<1, 65 to 69). notes carry imd_decile=1..10 (England) or "
                "wimd_quintile=1..5 (Wales), band=, sex=, and deprivation_index= (the "
                "index vintage for that period, read from ONS note 4 in each workbook: "
                "England IMD 2015 for 2011-13 to 2015-17, IMD 2019 for 2016-18 to 2021-23, "
                "IMD 2025 for 2022-24; Wales WIMD 2014 for 2011-13 and 2012-14 and "
                "2013-15, WIMD 2019 for 2014-16 to 2021-23, WIMD 2025 for 2022-24). No "
                "calculation. NOT STORED: the workbooks' rounded 'Proportion (%)' columns "
                "and the SII and range of that proportion (stay in the raw file); pivot "
                "sheets 2 and 5 (copies of sheets 1 and 4). DERIVED BY THE EXCHANGE, "
                "never stored as published: years in poor health = LE - HLE (same "
                "country, deprivation group, sex, age band and period; both come from this "
                "one workbook so they are like-for-like) and share of life in good health "
                "= HLE / LE. Do not subtract or combine the intervals. The SII is "
                "published, not recomputed (it needs population weights that are not in the "
                "workbook)."
            ),
            caveats=(
                "OFFICIAL STATISTICS IN DEVELOPMENT (ONS; accredited status of Annual "
                "Population Survey outputs cancelled by OSR on 24 Aug 2026). HLE uses an interim method (logistic "
                "regression for 'good' health prevalence, December 2024 change): not "
                "comparable with HLE releases before that change. The workbook cover sheet "
                "labels the HLE estimates in development; it does not state a designation "
                "for the LE sheets (NOT VERIFIED), which are built on the subnational "
                "(abridged) life-table method, so they differ slightly from the "
                "national life tables (life-expectancy-nations-ages). INDEX VINTAGE "
                "CHANGES INSIDE THE SERIES: England uses IMD 2015 (2011-13 to 2015-17), "
                "IMD 2019 (2016-18 to 2021-23) and IMD 2025 (2022-24); Wales uses WIMD 2014 "
                "(2011-13 to 2013-15), WIMD 2019 (2014-16 to 2021-23) and WIMD 2025 "
                "(2022-24). Each vintage re-ranks areas, so a change in a decile or the SII "
                "across a vintage boundary (especially 2021-23 to 2022-24) can partly "
                "reflect the new index, not only a change in health; the Exchange must "
                "mark vintage breaks. ENGLAND AND WALES ARE TWO SERIES: IMD deciles and "
                "WIMD quintiles are not comparable and are never added or compared. Group "
                "1 is the MOST deprived. Three-year windows overlap (2021-23 shares years "
                "with 2022-24): no change or significance claims between overlapping "
                "windows; ONS compares 2019-21 with 2022-24. Deaths of non-residents are "
                "excluded (note 2). The SII confidence limits are SIMULATED (note 6), and "
                "the SII is a modelled slope across the whole distribution, whereas the "
                "'range' compares only the extremes (ONS glossary). Wales quintile "
                "intervals are wide, so many Wales changes are statistically uncertain "
                "(ONS says so). HLE is a self-reported-health measure from a survey, not "
                "clinical. The ONS bulletin itself says years in 'poorer' health are the "
                "difference between LE and HLE at birth, but this workbook does not "
                "publish that number, so it is derived and labelled so by the Exchange. "
                "HLE series starts 2013-15 (LE 2011-13); the 'range' and SII columns "
                "rounded to one decimal can differ by 0.1 from the difference of the "
                "rounded decile values (ONS calculates from unrounded figures). Scotland "
                "(SIMD) and Northern Ireland (NIMDM) are separate sources and not in the "
                "Registry. Fingertips (OHID) publishes similar SII figures on other "
                "deprivation vintages and methods; Fingertips is a validation cross-check "
                "only and nothing from it is stored here. All rows are 'final'; ONS marks "
                "none provisional."
            ),
            revision_notes=(
                "Pinned the 15 Apr 2026 edition (2013-15 to 2022-24; LE from 2011-13), "
                "retrieved 2026-12-02. The previous edition (2020-22, released 4 Jul 2025, "
                "different workbook names reftablehsleimd2022eng.xlsx / "
                "reftablehsleimd2022wales.xlsx) is listed on the release page and is not "
                "pinned; the new edition revised the series (December 2024 method)."
            ),
            related_indicator_ids=[
                "healthy-life-expectancy-uk",
                "life-expectancy-nations-ages",
                "deaths-registered-ew",
            ],
            open_questions=[
                "Index-vintage breaks (IMD/WIMD 2015 -> 2019 -> 2025) are stored per row in "
                "notes (deprivation_index=). Orchestrator / UI to decide how to draw the "
                "break and whether to restrict the headline time series to one vintage.",
            ],
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_all(self.data_root)


# Headline figures from the ONS bulletin (15 Apr 2026), at birth, 2022 to 2024, one decimal.
# (nation key, series prefix, sex, group, expected)
CHECKS: tuple[tuple[str, str, str, int, float], ...] = (
    # England, life expectancy, decile 1 (most deprived) and decile 10 (least deprived)
    ("england", "life expectancy by deprivation", "male", 1, 73.2),
    ("england", "life expectancy by deprivation", "female", 1, 78.3),
    ("england", "life expectancy by deprivation", "male", 10, 83.6),
    ("england", "life expectancy by deprivation", "female", 10, 86.4),
    # England, healthy life expectancy
    ("england", "healthy life expectancy by deprivation", "male", 1, 49.8),
    ("england", "healthy life expectancy by deprivation", "female", 1, 48.2),
    ("england", "healthy life expectancy by deprivation", "male", 10, 69.2),
    ("england", "healthy life expectancy by deprivation", "female", 10, 68.5),
    # Wales, life expectancy, quintile 1 and quintile 5
    ("wales", "life expectancy by deprivation", "male", 1, 73.6),
    ("wales", "life expectancy by deprivation", "female", 1, 78.4),
    ("wales", "life expectancy by deprivation", "male", 5, 81.9),
    ("wales", "life expectancy by deprivation", "female", 5, 85.1),
    # Wales, healthy life expectancy
    ("wales", "healthy life expectancy by deprivation", "male", 1, 49.7),
    ("wales", "healthy life expectancy by deprivation", "female", 1, 47.3),
    ("wales", "healthy life expectancy by deprivation", "male", 5, 67.8),
    ("wales", "healthy life expectancy by deprivation", "female", 5, 66.3),
)
# SII at birth: (nation key, what, sex, expected)
SII_CHECKS: tuple[tuple[str, str, str, float], ...] = (
    ("england", "life expectancy", "male", 10.4),
    ("england", "life expectancy", "female", 8.0),
    ("england", "healthy life expectancy", "male", 19.3),
    ("england", "healthy life expectancy", "female", 20.1),
    ("wales", "life expectancy", "male", 9.6),
    ("wales", "life expectancy", "female", 8.0),
    ("wales", "healthy life expectancy", "male", 20.6),
    ("wales", "healthy life expectancy", "female", 23.1),
)


def reconcile(observations: Sequence[Observation]) -> list[str]:
    code = {n.key: n.code for n in NATIONS}
    group_key = {n.key: n.group_key for n in NATIONS}
    latest = [o for o in observations if o.period_start == "2022-01-01"]
    failures: list[str] = []

    def find(nation: str, series: str, sex: str, band: str, group: int | None) -> float | None:
        for o in latest:
            if (
                o.geography_code == code[nation]
                and note_get(o.notes, "series") == series
                and note_get(o.notes, "sex") == sex
                and note_get(o.notes, "band") == band
                and (group is None or note_get(o.notes, group_key[nation]) == str(group))
            ):
                return o.value
        return None

    for nation, series, sex, group, expected in CHECKS:
        got = find(nation, series, sex, "<1", group)
        if got is None or abs(got - expected) > 0.05 + 1e-9:
            failures.append(f"{nation} {series} {sex} group {group}: got {got}, expected {expected}")
    for nation, what, sex, expected in SII_CHECKS:
        got = find(nation, f"slope index of inequality, {what}", sex, "<1", None)
        if got is None or abs(got - expected) > 0.05 + 1e-9:
            failures.append(f"{nation} SII {what} {sex}: got {got}, expected {expected}")
    return failures


def main() -> None:
    connector = HleByDeprivationEwConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    failures = reconcile(observations)
    if failures:
        raise SystemExit("Reconciliation failed:\n" + "\n".join(failures))
    connector.write_hand_off(evidence, observations)
    print(f"observations: {len(observations)}")
    print(f"reconciliation checks passed: {len(CHECKS) + len(SII_CHECKS)}")


if __name__ == "__main__":
    main()
