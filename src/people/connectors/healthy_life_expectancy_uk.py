"""ONS healthy life expectancy (HLE), UK — 2011-13 to 2022-24, released 19 Feb 2026.

PE-G2-04B, indicator ``healthy-life-expectancy-uk``.

Plain-language approach:
1. Pin one ONS workbook (``healthylifeexpectancyuk.xlsx``, 15.6 MB).
2. Only sheet "1" is read. It is already a long table: one row per period x
   area x sex x age band, with the HLE value and its published lower / upper 95%
   confidence limits. Sheet "2" is the same numbers pivoted and sheet "3" is a
   change table ONS calculated from sheet 1, so neither is read again.
3. Each sheet-1 row becomes one observation: ``value`` is the HLE in years and
   the published interval is kept, unchanged, in ``notes`` as ``ci95_lower`` /
   ``ci95_upper``. Nothing is calculated.

What is deliberately NOT stored:
- Years in poor health (life expectancy minus HLE) and share of life in good
  health (HLE divided by life expectancy). They are Exchange-derived, so they
  are described in the manifest ``transformations`` and never stored as if ONS
  had published them. Intervals are never subtracted.
- The workbook's "Proportion (%)" column (ONS rounds it to a whole number) stays
  in the raw file only.
- This workbook has no life expectancy column, so none is stored here.

Official statistics in development: the December 2024 method change (logistic
regression for "good" health prevalence) means the series is not comparable with
releases before it, nor with the Northern Ireland Department of Health series.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Sequence

from openpyxl import load_workbook

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._health_common import HealthPinConnector, cell, find_header_row
from ._pinned import Pin, notes_line, ons_file_url, require, to_number

INDICATOR_ID = "healthy-life-expectancy-uk"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/"
    "healthandlifeexpectancies/datasets/healthstatelifeexpectancyallagesuk"
)
BULLETIN_URL = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/"
    "healthandlifeexpectancies/bulletins/healthstatelifeexpectanciesuk/"
    "between2011to2013and2022to2024"
)
PIN = Pin(
    url=ons_file_url(
        "/peoplepopulationandcommunity/healthandsocialcare/healthandlifeexpectancies/"
        "datasets/healthstatelifeexpectancyallagesuk/current/healthylifeexpectancyuk.xlsx"
    ),
    raw_path="raw/2026-12-02/healthylifeexpectancyuk.xlsx",
    sha256="63f87d2889802e2f178fc3a0115a0aa2c3cd309ec4597bf9d5afb8eb86b7d5eb",
    release_date="2026-02-19",
)
SOURCE_VERSION = "ONS Healthy life expectancy, UK: between 2011 to 2013 and 2022 to 2024 (19 Feb 2026)"
UNIT = "years (healthy life expectancy)"
NOTION_URL = "https://app.notion.com/p/8780d864ff89472cac966464c4db7558"  # Registry (row link set by Orchestrator)

PERIOD_RE = re.compile(r"^(\d{4}) to (\d{4})$")
# ONS "Area type" -> a short geography level used by the UI.
GEO_LEVEL = {
    "Country": "country",
    "Region": "region",
    "Local Areas": "local_area",
    "Combined Authority": "combined_authority",
    "Integrated Care Board": "icb",
    "Scottish Health Board": "health_board",
    "Welsh Health Board": "health_board",
}
SEX = {"Male": "male", "Female": "female"}
EXPECTED_ROWS = 146_520
# Column positions on sheet "1".
COL = {"period": 0, "country": 1, "area_type": 2, "code": 3, "name": 4, "sex": 5,
       "age": 7, "hle": 9, "lci": 10, "uci": 11}


def _number(raw: object, what: str) -> float:
    value, flag = to_number(raw)
    if value is None:
        raise ValueError(f"{what}: expected a number, got {raw!r} ({flag})")
    return value


def parse_hle(workbook: Path) -> list[Observation]:
    wb = load_workbook(workbook, read_only=True, data_only=True)
    out: list[Observation] = []
    try:
        rows = list(wb["1"].iter_rows(values_only=True))
    finally:
        wb.close()
    head = find_header_row(rows, "period")
    for row in rows[head + 1 :]:
        if not row or row[0] is None:
            continue
        match = PERIOD_RE.match(str(row[COL["period"]]).strip())
        if not match:
            raise ValueError(f"Unrecognised period {row[COL['period']]!r}")
        area_type = str(row[COL["area_type"]]).strip()
        code, name = str(row[COL["code"]]).strip(), str(row[COL["name"]]).strip()
        where = f"{row[COL['period']]} {code} {row[COL['sex']]} {row[COL['age']]}"
        hle = _number(cell(row, COL["hle"]), where)
        lci = _number(cell(row, COL["lci"]), where)
        uci = _number(cell(row, COL["uci"]), where)
        if not lci <= hle <= uci:
            raise ValueError(f"{where}: interval {lci}-{uci} does not contain {hle}")
        out.append(
            Observation(
                indicator_id=INDICATOR_ID,
                period_start=f"{match[1]}-01-01",
                period_end=f"{match[2]}-12-31",
                geography_code=code,
                geography_label=name,
                value=hle,
                unit=UNIT,
                observation_status="final",
                source_version=SOURCE_VERSION,
                notes=notes_line(
                    sex=SEX[str(row[COL["sex"]]).strip()],
                    band=str(row[COL["age"]]).strip(),
                    series="healthy life expectancy",
                    country=str(row[COL["country"]]).strip(),
                    area_type=area_type,
                    geo_level=GEO_LEVEL[area_type],
                    ci95_lower=lci,
                    ci95_upper=uci,
                    quality="official statistics in development",
                ),
            )
        )
    require(out, INDICATOR_ID)
    if len(out) != EXPECTED_ROWS:
        raise ValueError(f"{len(out)} rows parsed, expected {EXPECTED_ROWS}")
    out.sort(key=lambda o: (o.geography_code, o.notes, o.period_start))
    return out


class HealthyLifeExpectancyUkConnector(HealthPinConnector):
    pins = (PIN,)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=300.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Healthy life expectancy (UK, nations, regions and local areas)",
            sector="people-society",
            publisher="Office for National Statistics (ONS)",
            source_url=SOURCE_LANDING,
            series_id="Healthy life expectancy, UK: between 2011 to 2013 and 2022 to 2024, sheet 1",
            geography=(
                "United Kingdom (K02000001), the four countries, English regions, "
                "upper-tier local authorities (England), unitary authorities (Wales), "
                "council areas (Scotland), local government districts (Northern Ireland, "
                "from 2014-16), combined authorities, integrated care boards, Scottish and "
                "Welsh health boards. Boundaries as at August 2025 for every period (ONS "
                "note 2). City of London and Isles of Scilly are excluded."
            ),
            frequency="annual",
            unit=UNIT,
            definition=(
                "Healthy life expectancy (HLE): the average number of years a person at "
                "the start of an age band would live in 'good' general health if the "
                "mortality rates and 'good' health prevalence of the three-year window "
                "applied for the rest of their life. 'Good' health = self-reported "
                "'very good' or 'good' general health. Age bands as published: '<1' is "
                "HLE at birth, '65 to 69' is HLE at age 65, up to '90+'. Males and "
                "females, 95% lower and upper confidence limits as published."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.healthy_life_expectancy_uk",
            curated_path="curated/observations.csv",
            update_cadence="annual; next release to be announced (ONS 2026-12-02)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Sheet '1' only: each row (period x area x sex x age band) -> one "
                "observation. value = HLE (years). The published lower and upper 95% "
                "confidence limits are kept unchanged in notes as ci95_lower / ci95_upper. "
                "period 'YYYY to YYYY' -> first day of first year / last day of last year. "
                "No rounding or derivation; 146,520 observations (12 periods). NOT STORED "
                "(derived by the Exchange, the UI computes and labels them): years in poor "
                "health = life expectancy - HLE (same area, sex, age band and period, from "
                "one consistent life-expectancy source); share of life in good health = "
                "HLE / life expectancy. Never subtract or divide the intervals; this file "
                "does not publish life expectancy. Sheets '2' (pivot of sheet 1) and '3' "
                "(ONS-calculated change in HLE) and the rounded 'Proportion (%)' column "
                "are not ingested; they stay in the raw file."
            ),
            caveats=(
                "OFFICIAL STATISTICS IN DEVELOPMENT (ONS designation, because Annual "
                "Population Survey sample sizes are falling). INTERIM METHOD: the estimates "
                "use logistic regression, not the survey's observed prevalence, to estimate "
                "age-specific 'good' health prevalence by local authority (December 2024 "
                "method change). The whole series was revised, so it is NOT comparable with "
                "releases published before then, and NOT comparable with the Northern "
                "Ireland Department of Health HLE series (different methods and data; ONS "
                "note 7). ONS says the accredited status of APS-based outputs has been "
                "cancelled by OSR on 24 Aug 2026 (it was suspended on 9 Oct 2024; OSR cancelled and suspended list, updated 19 Oct 2026). Three-year windows overlap (2021-23 shares years with 2022-24): no change "
                "or significance claims between overlapping windows; ONS compares "
                "non-overlapping windows (2019-21 vs 2022-24). Northern Ireland local "
                "government district estimates start in 2014-16 (note 5). City of London "
                "and Isles of Scilly are excluded for small populations (note 6). Figures "
                "exclude deaths of non-residents (note 3). Boundaries are as at August 2025 "
                "for all periods (note 2). Local areas are upper-tier local authorities in "
                "England, districts in Northern Ireland, council areas in Scotland and "
                "unitary authorities in Wales (note 4); the file also repeats the same "
                "people in overlapping groupings (regions, combined authorities, integrated "
                "care boards, health boards), so never add areas together or across area "
                "types. Intervals for small areas (for example Orkney, Shetland) are very "
                "wide. HLE is self-reported 'good' health from a survey, so it measures how "
                "people rate their health, not clinical health. Age band 'x to y' is the "
                "expectancy at the start of the band. All rows are 'final'; ONS marks "
                "none provisional. HLE is built with a Sullivan life table, which extends "
                "the ABRIDGED life table (ONS bulletin, section 6). This workbook publishes "
                "no life expectancy. life-expectancy-nations-ages uses COMPLETE life tables "
                "and differs by about 0.1 year, so a years-in-poor-health subtraction must "
                "use one consistent, like-for-like life-expectancy source and be labelled "
                "Exchange-derived (the abridged local-areas release is the like-for-like "
                "pair)."
            ),
            revision_notes=(
                "Pinned the 19 Feb 2026 release (2011-13 to 2022-24). The December 2024 "
                "method change revised the whole series. Retrieved 2026-12-02; no newer "
                "edition on the ONS release page."
            ),
            related_indicator_ids=[
                "life-expectancy-nations-ages",
                "hle-by-deprivation-ew",
                "life-expectancy-at-birth",
            ],
            open_questions=[
                "Which life-expectancy source pairs with HLE for the derived years in poor "
                "health? Local-area life expectancy (Wave B, abridged) is the like-for-like "
                "pair for local areas; 04A (complete life tables) differs by about 0.1 year.",
            ],
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_hle(self.data_root / PIN.raw_path)


# Headline figures from the ONS bulletin (19 Feb 2026), HLE at birth ('<1'),
# 2022 to 2024, one decimal place:
# (area code, sex, expected HLE)
CHECKS: tuple[tuple[str, str, float], ...] = (
    ("K02000001", "male", 60.7),  # UK
    ("K02000001", "female", 60.9),
    ("E92000001", "male", 60.9),  # England
    ("E92000001", "female", 61.3),
    ("S92000003", "male", 59.1),  # Scotland (lowest male)
    ("W92000004", "female", 58.5),  # Wales (lowest female)
    ("E12000008", "male", 63.0),  # South East
    ("E12000008", "female", 64.3),
    ("E12000001", "male", 57.0),  # North East
    ("E12000001", "female", 56.9),
)


def reconcile(observations: Sequence[Observation]) -> list[str]:
    failures: list[str] = []
    latest = {
        (o.geography_code, o.notes.split("; ")[0]): o.value
        for o in observations
        if o.period_start == "2022-01-01" and "band=<1;" in o.notes
        and ("area_type=Country" in o.notes or "area_type=Region" in o.notes)
    }
    for code, sex, expected in CHECKS:
        got = latest.get((code, f"sex={sex}"))
        if got is None or abs(got - expected) > 0.05 + 1e-9:
            failures.append(f"{code} {sex}: got {got}, expected {expected}")
    return failures


def main() -> None:
    connector = HealthyLifeExpectancyUkConnector()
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
