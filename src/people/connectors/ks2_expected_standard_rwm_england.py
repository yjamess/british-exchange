"""DfE KS2 — percentage reaching the expected standard in reading, writing and maths.

Approach:
1. Pin the revised publication's combinations file (dataset version 3.0,
   published 10 December 2026), not the September national-headlines file.
2. Keep England, all state-funded schools, every characteristic at Total.
3. 2025/26 is edition Revised, so the observation is final. The release
   headline rounds 63.47 to 63%. Cancelled assessment years 2019/20 and
   2020/21 are missing, not zero.

The September headlines file still labels 2025/26 Provisional (63.3) and
uses a one-decimal all-schools series. Those figures are not spliced in.
"""

from __future__ import annotations

import csv
from pathlib import Path
from typing import Sequence

from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._ees import (
    ENGLAND_CODE,
    ENGLAND_LABEL,
    academic_year_bounds,
    edition_status,
    ensure_csv_pin,
    observation_notes,
    published_number,
    require_unique,
)
from ._source_register import SourceInfo, write_source_register

INDICATOR_ID = "ks2-expected-standard-rwm-england"
DATASET_ID = "22339901-6f3a-7272-8576-03b26377d4ee"
DATASET_VERSION = "3.0"
SOURCE_LANDING = (
    "https://explore-education-statistics.service.gov.uk/find-statistics/"
    "key-stage-2-attainment/2025-26-revised"
)
PINNED_URL = (
    "https://api.education.gov.uk/statistics/v1/data-sets/"
    f"{DATASET_ID}/csv?dataSetVersion={DATASET_VERSION}"
)
PINNED_RAW = "raw/2026-12-15/ks2_rwm_combinations_v3.0.csv"
OFFICIAL_RELEASE_DATE = "2026-12-10"
SOURCE_VERSION = "Key stage 2 attainment 2025/26 revised (10 Dec 2026)"
EXPECTED_SHA256 = "af0d8b9d61af1dac567dce231b930df629d2fc43e87ebafa9a9d6ba39bc74f49"
UNIT = "% of pupils"
TOTAL_FIELDS = (
    "sex",
    "disadvantage_status",
    "fsm_status",
    "ethnicity_major",
    "ethnicity_minor",
    "first_language",
    "month_of_birth",
    "sen_provision",
    "sen_primary_need",
)
GAP_YEARS = ("201920", "202021")


def parse_ks2(csv_path: Path) -> list[Observation]:
    observations: list[Observation] = []
    with csv_path.open(newline="", encoding="utf-8-sig") as handle:
        for row in csv.DictReader(handle):
            if row.get("geographic_level") != "National":
                continue
            if row.get("establishment_type_group") != "All state funded":
                continue
            if any(row.get(field) != "Total" for field in TOTAL_FIELDS):
                continue
            country = row.get("country_code") or ""
            if country != ENGLAND_CODE:
                raise ValueError(f"Unexpected country_code {country!r}")
            value, gap = published_number(row["rwm_expected_standard_pupil_percent"])
            edition = row["version"]
            status = gap or edition_status(edition)
            start, end = academic_year_bounds(row["time_period"])
            observations.append(
                Observation(
                    indicator_id=INDICATOR_ID,
                    period_start=start,
                    period_end=end,
                    geography_code=ENGLAND_CODE,
                    geography_label=ENGLAND_LABEL,
                    value=value,
                    unit=UNIT,
                    observation_status=status,
                    source_version=f"{SOURCE_VERSION}; edition={edition}",
                    notes=observation_notes(
                        series="rwm_expected_standard_percent",
                        establishment="All state funded",
                        edition=edition,
                    ),
                )
            )
    published = {obs.period_start for obs in observations}
    for year in GAP_YEARS:
        start, end = academic_year_bounds(year)
        if start in published:
            continue
        observations.append(
            Observation(
                indicator_id=INDICATOR_ID,
                period_start=start,
                period_end=end,
                geography_code=ENGLAND_CODE,
                geography_label=ENGLAND_LABEL,
                value=None,
                unit=UNIT,
                observation_status="missing",
                source_version=SOURCE_VERSION,
                notes=observation_notes(
                    series="rwm_expected_standard_percent",
                    establishment="All state funded",
                    gap="ks2_assessments_cancelled",
                ),
            )
        )
    require_unique(observations, INDICATOR_ID)
    if len(observations) != 8:
        raise ValueError(f"Expected 8 KS2 rows, got {len(observations)}")
    observations.sort(key=lambda obs: obs.period_start)
    return observations


class Ks2ExpectedStandardRwmEnglandConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="KS2 expected standard in reading, writing and maths (England)",
            sector="people-society",
            publisher="DfE",
            source_url=SOURCE_LANDING,
            series_id="rwm_expected_standard_pupil_percent (All state funded, England)",
            geography="England (E92000001) — not UK",
            frequency="annual",
            unit=UNIT,
            definition=(
                "Percentage of pupils at the end of key stage 2 in all "
                "state-funded schools in England who met the expected standard "
                "in reading, writing and maths combined."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.ks2_expected_standard_rwm_england",
            curated_path="curated/observations.csv",
            update_cadence="annual (provisional early autumn; revised December)",
            raw_evidence=list(evidence),
            notion_registry_url="",
            transformations=(
                "Revised combinations file. National, all state-funded, all "
                "characteristic totals. 2019/20 and 2020/21 stored as missing."
            ),
            caveats=(
                "State-funded schools in England, not all schools and not the UK. "
                "The release headline rounds to a whole number (63% in 2025/26 "
                "from 63.47 in this file). 2019/20 and 2020/21 assessments were "
                "cancelled. Years before 2018/19 are on a separate headlines file "
                "at one decimal place and are not spliced in. Not Attainment 8 "
                "and not a GCSE grade."
            ),
            revision_notes=(
                f"Pinned dataset {DATASET_ID} version {DATASET_VERSION}, "
                "published 2026-12-10 (revised). The national headlines API file "
                "still carries a Provisional 2025/26 figure of 63.3 and is not used."
            ),
            related_indicator_ids=[
                "gcse-grade-4-english-maths",
                "ks4-attainment-8-england",
            ],
            decisions=[
                "Prefer the 10 Dec 2026 revised combinations file over the September headlines file.",
                "2025/26 edition Revised is final, not provisional.",
                "Do not splice the all-schools one-decimal headlines series.",
            ],
            status_note="Ingested for PE-G2-06A. Not Ready — awaiting Validation. Not loaded to cloud.",
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_ks2(self.data_root / PINNED_RAW)

    def write_register(self, evidence: Sequence[RawEvidence]) -> Path:
        return write_source_register(
            self.data_root / "source_register.csv",
            publisher="DfE",
            licence="Open Government Licence v3.0",
            evidence=evidence,
            infos=(
                SourceInfo(
                    PINNED_RAW,
                    "dfe-ks2-rwm-revised",
                    "KS2 combinations of attainment at the expected standard, revised 2025/26",
                    SOURCE_LANDING,
                ),
            ),
        )


def main() -> None:
    connector = Ks2ExpectedStandardRwmEnglandConnector()
    evidence = [
        ensure_csv_pin(
            connector,
            url=PINNED_URL,
            relative_path=PINNED_RAW,
            expected_sha256=EXPECTED_SHA256,
            release_date=OFFICIAL_RELEASE_DATE,
        )
    ]
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)
    connector.write_register(evidence)
    by_year = {obs.period_start: obs for obs in observations}
    latest = by_year["2025-09-01"]
    previous = by_year["2024-09-01"]
    gap = by_year["2019-09-01"]
    if round(latest.value or 0, 2) != 63.47 or latest.observation_status != "final":
        raise SystemExit(f"2025/26 check failed: {latest.value} {latest.observation_status}")
    if round(previous.value or 0, 2) != 62.27 or previous.observation_status != "final":
        raise SystemExit(f"2024/25 check failed: {previous.value} {previous.observation_status}")
    if gap.value is not None or gap.observation_status != "missing":
        raise SystemExit("2019/20 should be a labelled gap")
    print(f"observations: {len(observations)}")
    print(f"2025/26 revised RWM: {latest.value} ({latest.observation_status}; headline 63%)")
    print(f"checksum={evidence[0].checksum_sha256}")


if __name__ == "__main__":
    main()
