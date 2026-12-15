"""DfE KS4 sustained destinations, England, state-funded mainstream schools.

Approach:
1. Query "Key stage 4 leavers destinations" version 2.0 (published 15 October
   2026). The full CSV is about 2.4 million rows; this pin is the England
   national extract only.
2. Keep state-funded mainstream schools and the four headline measures:
   sustained education, employment and apprenticeships, plus the three
   published components.
3. The time period is the academic year the cohort finished key stage 4.
   The sustained destination is activity in the following year. The latest
   row is leavers from 2023/24, followed through 2024/25 (91.3%).

These percentages are the publisher's linked-cohort measures. They are not
built by joining separate KS4, FE and HE headcounts.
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

INDICATOR_ID = "ks4-sustained-destinations-england"
DATASET_ID = "019d4f41-22d1-71b2-a1a7-f3b91026815b"
DATASET_VERSION = "2.0"
SOURCE_LANDING = (
    "https://explore-education-statistics.service.gov.uk/find-statistics/"
    "key-stage-4-destination-measures/2024-25"
)
QUERY_URL = (
    "https://api.education.gov.uk/statistics/v1/data-sets/"
    f"{DATASET_ID}/query?dataSetVersion={DATASET_VERSION}"
)
PINNED_RAW = "raw/2026-12-15/ks4_destinations_national.csv"
OFFICIAL_RELEASE_DATE = "2026-10-15"
SOURCE_VERSION = "Key stage 4 destination measures 2024/25 (15 Oct 2026)"
EXPECTED_SHA256 = "1ac2731ef7447f1b3eb04b51ce7eb96f1d678f88183e8bcef47a89f010630e4a"
UNIT = "% of pupils"

# option id → (series slug, publisher label, destination-group option that must match)
DESTINATIONS = {
    "EfSAq": (
        "sustained_education_employment_apprenticeships",
        "Sustained education, employment and apprenticeships",
        "dk3k0",
    ),
    "WiEl2": ("sustained_education", "Sustained education destination", "wBvOb"),
    "mlKo9": ("sustained_apprenticeship", "Sustained apprenticeships", "wBvOb"),
    "QIJEw": ("sustained_employment", "Sustained employment destination", "wBvOb"),
}
TOTAL_FILTERS = {
    "9ss4v": "p9WRS",  # disadvantage
    "dLW0Z": "rgHcN",  # establishment type Total
    "OVdCL": "5RcSd",  # state-funded mainstream schools
    "pkLSo": "Y0RhH",  # ethnicity minor
    "7TuXo": "9c6y4",  # ethnicity major
    "IduBz": "X542f",  # sex
    "iCY6X": "jHdaA",  # characteristic topic
    "LNqWj": "wBpIb",  # characteristic breakdown
}
EXTRACT_FIELDS = (
    "time_period",
    "time_code",
    "geographic_level",
    "country_code",
    "establishment_type_group",
    "destination",
    "pupil_percent",
    "cohort_count",
    "sustained_pupil_count",
)


def _query_body() -> dict:
    return {
        "criteria": {
            "and": [
                {"geographicLevels": {"eq": "NAT"}},
                {"locations": {"eq": {"level": "NAT", "code": ENGLAND_CODE}}},
                {"filters": {"in": list(DESTINATIONS)}},
                {"filters": {"in": ["wBvOb", "dk3k0"]}},
                *[{"filters": {"eq": option}} for option in TOTAL_FILTERS.values()],
            ]
        },
        "indicators": ["dPjk0", "Poghe", "1roqi"],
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
        destination_id = filters.get("wYXbx") or ""
        spec = DESTINATIONS.get(destination_id)
        if spec is None:
            raise ValueError(f"Unexpected destination {destination_id}")
        _slug, label, group_id = spec
        if filters.get("o83mX") != group_id:
            raise ValueError(f"Destination {label} was in group {filters.get('o83mX')}")
        values = item["values"]
        rows.append(
            {
                "time_period": item["timePeriod"]["period"],
                "time_code": item["timePeriod"]["code"],
                "geographic_level": "National",
                "country_code": ENGLAND_CODE,
                "establishment_type_group": "State-funded mainstream schools",
                "destination": label,
                "pupil_percent": values["dPjk0"],
                "cohort_count": values["Poghe"],
                "sustained_pupil_count": values["1roqi"],
            }
        )
    rows.sort(key=lambda row: (row["time_period"], row["destination"]))
    if len(rows) != 60:
        raise ValueError(f"Expected 60 destination rows, got {len(rows)}")
    return rows


def extract_csv() -> bytes:
    return table_csv(EXTRACT_FIELDS, fetch_national_rows())


def parse_destinations(csv_path: Path) -> list[Observation]:
    label_to_slug = {label: slug for slug, label, _group in DESTINATIONS.values()}
    observations: list[Observation] = []
    with csv_path.open(newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            if row["country_code"] != ENGLAND_CODE:
                raise ValueError(f"Unexpected country {row['country_code']}")
            slug = label_to_slug[row["destination"]]
            start, end = academic_year_bounds(row["time_period"])
            # The sustained activity is in the academic year after KS4.
            follow_start = int(start[:4]) + 1
            observations.append(
                Observation(
                    indicator_id=INDICATOR_ID,
                    period_start=start,
                    period_end=end,
                    geography_code=ENGLAND_CODE,
                    geography_label=ENGLAND_LABEL,
                    value=float(row["pupil_percent"]),
                    unit=UNIT,
                    observation_status="final",
                    source_version=SOURCE_VERSION,
                    notes=observation_notes(
                        series=slug,
                        destination=row["destination"],
                        establishment="State-funded mainstream schools",
                        cohort="ks4_leavers",
                        followed_in=f"{follow_start}/{follow_start + 1}",
                        cohort_count=row["cohort_count"],
                        sustained_pupil_count=row["sustained_pupil_count"],
                        edition="final",
                    ),
                )
            )
    require_unique(observations, INDICATOR_ID)
    observations.sort(key=lambda obs: (obs.notes, obs.period_start))
    return observations


class Ks4SustainedDestinationsEnglandConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="KS4 sustained destinations (England)",
            sector="people-society",
            publisher="DfE",
            source_url=SOURCE_LANDING,
            series_id="pupil_percent (state-funded mainstream, England)",
            geography="England (E92000001) — national only in this pin",
            frequency="annual",
            unit=UNIT,
            definition=(
                "Percentage of pupils from state-funded mainstream schools in "
                "England who sustained a destination for at least six months in "
                "the year after the end of key stage 4. The headline is sustained "
                "education, apprenticeships or employment. Education, apprenticeship "
                "and employment are the publisher's separate headline components."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.ks4_sustained_destinations_england",
            curated_path="curated/observations.csv",
            update_cadence="annual (autumn; cohort lags the KS4 year by one year)",
            raw_evidence=list(evidence),
            notion_registry_url="",
            transformations=(
                "Statistics API query, dataset "
                f"{DATASET_ID} version {DATASET_VERSION}, England, "
                "state-funded mainstream, characteristic totals. Four headline "
                "destinations. National extract CSV is the pinned raw file."
            ),
            caveats=(
                "Linked official cohort only. Do not build pathways by matching "
                "separate KS4, college and university headcounts. A destination "
                "percentage is not an Attainment 8 score. State-funded mainstream "
                "schools, not special schools or alternative provision, and not "
                "the UK. The period is the KS4 leaver year; activity is the "
                "following year. School and local-authority rows are not in this pin."
            ),
            revision_notes=(
                "Release published 2026-10-15 covers pupils who finished key "
                "stage 4 in 2023/24 and their destinations in 2024/25. "
                "Headline sustained education, employment and apprenticeships is 91.3%."
            ),
            related_indicator_ids=["gcse-grade-4-english-maths", "ks4-attainment-8-england"],
            decisions=[
                "National geography only in Wave A.",
                "State-funded mainstream, matching the release headline.",
                "Store the headline combined rate and the three published components as separate series.",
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
        return parse_destinations(self.data_root / PINNED_RAW)

    def write_register(self, evidence: Sequence[RawEvidence]) -> Path:
        return write_source_register(
            self.data_root / "source_register.csv",
            publisher="DfE",
            licence="Open Government Licence v3.0",
            evidence=evidence,
            infos=(
                SourceInfo(
                    PINNED_RAW,
                    "dfe-ks4-destinations",
                    "Key stage 4 leavers destinations — England national extract",
                    SOURCE_LANDING,
                ),
            ),
        )


def _rate(observations: Sequence[Observation], year: str, series: str) -> float | None:
    needle = f"series={series}"
    for obs in observations:
        fields = [part.strip() for part in obs.notes.split(";")]
        if obs.period_start == year and needle in fields:
            return obs.value
    return None


def main() -> None:
    connector = Ks4SustainedDestinationsEnglandConnector()
    evidence = connector.ensure_extract()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)
    connector.write_register(evidence)
    overall = _rate(observations, "2023-09-01", "sustained_education_employment_apprenticeships")
    education = _rate(observations, "2023-09-01", "sustained_education")
    apprenticeship = _rate(observations, "2023-09-01", "sustained_apprenticeship")
    employment = _rate(observations, "2023-09-01", "sustained_employment")
    if (overall, education, apprenticeship, employment) != (91.3, 86.2, 3.0, 2.1):
        raise SystemExit(
            "Headline check failed: "
            f"{overall} {education} {apprenticeship} {employment}"
        )
    print(f"observations: {len(observations)}")
    print(f"2023/24 leavers sustained any headline destination: {overall}%")
    print(f"checksum={evidence[0].checksum_sha256}")


if __name__ == "__main__":
    main()
