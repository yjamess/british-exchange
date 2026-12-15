"""DfE school census — pupil headcount by phase, England.

Approach:
1. Query the Statistics API dataset "School characteristics by age, sex and
   attendance pattern" (version 1.0, published 4 June 2026). The full CSV is
   about 2.8 million rows; this indicator keeps the England total only.
2. Hold every characteristic filter at Total except school type, which is
   kept for each published phase including the all-schools total.
3. The all-schools total includes independent schools. It is not the FSM
   denominator.

Release headline checked at pin: 8,920,227 pupils in 2025/26.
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
    observation_notes,
    pin_extract,
    query_results,
    require_unique,
    table_csv,
)
from ._source_register import SourceInfo, write_source_register

INDICATOR_ID = "school-pupils-headcount-england"
DATASET_ID = "019e7401-bedb-711a-ae3d-836fbca519f3"
DATASET_VERSION = "1.0"
SOURCE_LANDING = (
    "https://explore-education-statistics.service.gov.uk/find-statistics/"
    "school-pupils-and-their-characteristics/2025-26"
)
QUERY_URL = (
    "https://api.education.gov.uk/statistics/v1/data-sets/"
    f"{DATASET_ID}/query?dataSetVersion={DATASET_VERSION}"
)
PINNED_RAW = "raw/2026-12-15/school_pupils_headcount_national.csv"
OFFICIAL_RELEASE_DATE = "2026-06-04"
SOURCE_VERSION = "Schools, pupils and their characteristics 2025/26 (4 Jun 2026)"
EXPECTED_SHA256 = "95f2e418261411969841e52ad134a8ecc68f8d1859ce2eb4328c1a1d91af3fbc"
UNIT = "pupils"
NOTION_URL = ""

# School type is the only filter that varies. Every other filter is Total,
# so full-time and part-time pupils are counted once, not summed twice.
PHASE_LABELS = {
    "VRLt5": "Total",
    "hMr7y": "State-funded nursery",
    "mcxg9": "State-funded primary",
    "gv52O": "State-funded secondary",
    "AFSWG": "State-funded special school",
    "TacbP": "State-funded AP school",
    "eW8tu": "Non-maintained special school",
    "jzpUA": "Independent school",
}
TOTAL_FILTERS = {
    "G0Ggr": "1ACoi",  # academy indicator
    "3gZ8u": "UZKFR",  # attendance pattern
    "SldVx": "0ylWT",  # denomination
    "yb2aB": "YTm9H",  # sex
    "RDLka": "tfJuE",  # admissions policy
    "DJjQe": "93KU4",  # detailed school type
    "eMkuS": "75uSX",  # sex of school
    "539di": "Ta3tP",  # urban or rural
}
EXTRACT_FIELDS = (
    "time_period",
    "time_code",
    "geographic_level",
    "country_code",
    "phase_type_grouping",
    "total_pupil_count",
)


def _query_body() -> dict:
    return {
        "criteria": {
            "and": [
                {"geographicLevels": {"eq": "NAT"}},
                {"locations": {"eq": {"level": "NAT", "code": ENGLAND_CODE}}},
                {"filters": {"in": list(PHASE_LABELS)}},
                *[{"filters": {"eq": option}} for option in TOTAL_FILTERS.values()],
            ]
        },
        "indicators": ["zvCVF"],
        "pageSize": 1000,
    }


def fetch_national_rows() -> list[dict[str, str]]:
    results = query_results(DATASET_ID, DATASET_VERSION, _query_body())
    rows: list[dict[str, str]] = []
    for item in results:
        if item["geographicLevel"] != "NAT":
            raise ValueError(f"Unexpected geographic level {item['geographicLevel']}")
        filters = item["filters"]
        for filter_id, option_id in TOTAL_FILTERS.items():
            if filters.get(filter_id) != option_id:
                raise ValueError(f"Filter {filter_id} was {filters.get(filter_id)}")
        phase_id = filters.get("bpGtT")
        phase = PHASE_LABELS.get(phase_id or "")
        if phase is None:
            raise ValueError(f"Unexpected school type {phase_id}")
        count = item["values"]["zvCVF"]
        if not str(count).isdigit():
            raise ValueError(f"Unexpected pupil count {count!r} for {phase}")
        rows.append(
            {
                "time_period": item["timePeriod"]["period"],
                "time_code": item["timePeriod"]["code"],
                "geographic_level": "National",
                "country_code": ENGLAND_CODE,
                "phase_type_grouping": phase,
                "total_pupil_count": str(count),
            }
        )
    rows.sort(key=lambda row: (row["time_period"], row["phase_type_grouping"]))
    if len(rows) != 88:
        raise ValueError(f"Expected 88 national headcount rows, got {len(rows)}")
    return rows


def extract_csv() -> bytes:
    return table_csv(EXTRACT_FIELDS, fetch_national_rows())


def parse_headcount(csv_path: Path) -> list[Observation]:
    observations: list[Observation] = []
    with csv_path.open(newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            if row["country_code"] != ENGLAND_CODE:
                raise ValueError(f"Unexpected country {row['country_code']}")
            start, end = academic_year_bounds(row["time_period"])
            observations.append(
                Observation(
                    indicator_id=INDICATOR_ID,
                    period_start=start,
                    period_end=end,
                    geography_code=ENGLAND_CODE,
                    geography_label=ENGLAND_LABEL,
                    value=float(row["total_pupil_count"]),
                    unit=UNIT,
                    observation_status="final",
                    source_version=SOURCE_VERSION,
                    notes=observation_notes(
                        series="pupil_headcount",
                        phase=row["phase_type_grouping"],
                        census="january",
                        edition="final",
                    ),
                )
            )
    require_unique(observations, INDICATOR_ID)
    observations.sort(key=lambda obs: (obs.notes, obs.period_start))
    return observations


class SchoolPupilsHeadcountEnglandConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="School pupil headcount (England)",
            sector="people-society",
            publisher="DfE",
            source_url=SOURCE_LANDING,
            series_id="total_pupil_count (England, by school type)",
            geography="England (E92000001) — not UK",
            frequency="annual",
            unit=UNIT,
            definition=(
                "Headcount of pupils of all ages in schools in England at the "
                "January school census, by school type. The Total includes "
                "state-funded nursery, primary, secondary and special schools, "
                "non-maintained special schools, state-funded alternative "
                "provision and independent schools."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.school_pupils_headcount_england",
            curated_path="curated/observations.csv",
            update_cadence="annual (January school census, published around June)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Statistics API query, dataset "
                f"{DATASET_ID} version {DATASET_VERSION}, England only. "
                "Characteristic filters held at Total; school type kept. "
                "National extract CSV is the pinned raw file."
            ),
            caveats=(
                "Pupil headcount is not an FSM share, an absence rate, or a "
                "school count. The Total includes independent schools; the FSM "
                "eligibility percentage does not. Do not add phase rows to the "
                "Total. England only — not a UK total."
            ),
            revision_notes=(
                "Pinned from the 2025/26 release published 2026-06-04. The "
                "release page records later text updates through 2026-10-16; "
                "the API dataset version remains 1.0 and the 2025/26 total "
                "matches the published headline 8,920,227."
            ),
            related_indicator_ids=["school-fsm-eligibility-england"],
            decisions=[
                "National school-type breakdown only; local authority rows stay in the source file.",
                "All-schools total includes independent schools, matching the release headline.",
                "School counts in the same dataset are not emitted.",
            ],
            status_note="Ingested for PE-G2-06A. Not Ready — awaiting Validation. Not loaded to cloud.",
        )

    def ensure_extract(self) -> list[RawEvidence]:
        return [
            pin_extract(
                self,
                relative_path=PINNED_RAW,
                expected_sha256=EXPECTED_SHA256,
                release_date=OFFICIAL_RELEASE_DATE,
                source_url=QUERY_URL,
                build=extract_csv,
            )
        ]

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_headcount(self.data_root / PINNED_RAW)

    def write_register(self, evidence: Sequence[RawEvidence]) -> Path:
        return write_source_register(
            self.data_root / "source_register.csv",
            publisher="DfE",
            licence="Open Government Licence v3.0",
            evidence=evidence,
            infos=(
                SourceInfo(
                    PINNED_RAW,
                    "dfe-spc-headcount",
                    "School characteristics by age, sex and attendance — England national extract",
                    SOURCE_LANDING,
                ),
            ),
        )


def _value(observations: Sequence[Observation], year: str, phase: str) -> float | None:
    for obs in observations:
        if obs.period_start == year and f"phase={phase}" in obs.notes:
            return obs.value
    return None


def main() -> None:
    connector = SchoolPupilsHeadcountEnglandConnector()
    evidence = connector.ensure_extract()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)
    connector.write_register(evidence)
    total = _value(observations, "2025-09-01", "Total")
    primary = _value(observations, "2025-09-01", "State-funded primary")
    independent = _value(observations, "2025-09-01", "Independent school")
    if total != 8_920_227 or primary != 4_470_363 or independent != 560_255:
        raise SystemExit(
            f"Headline check failed: total={total} primary={primary} independent={independent}"
        )
    parts = [
        _value(observations, "2025-09-01", phase)
        for phase in PHASE_LABELS.values()
        if phase != "Total"
    ]
    if sum(part or 0 for part in parts) != total:
        raise SystemExit("Phase headcounts do not add to the all-schools total")
    print(f"observations: {len(observations)}")
    print(f"2025/26 total pupils: {total:,.0f}")
    print(f"checksum={evidence[0].checksum_sha256}")


if __name__ == "__main__":
    main()
