"""DfE KS4 sustained destinations, England, state-funded mainstream schools.

Approach:
1. Query "Key stage 4 leavers destinations" version 2.0 (published 15 October
   2026). The full CSV is about 2.4 million rows; this pin is the England
   national extract only.
2. Join the publisher ``version`` column from the full CSV onto that extract
   (Provisional / Revised / Final). The query API does not return edition.
3. Keep state-funded mainstream schools and the four headline measures:
   sustained education, employment and apprenticeships, plus the three
   published components.
4. Provisional editions stay provisional; Revised and Final are final.
5. The time period is the academic year the cohort finished key stage 4.
   The sustained destination is activity in the following year. The latest
   row is leavers from 2023/24, followed through 2024/25 (91.3%, Provisional).

These percentages are the publisher's linked-cohort measures. They are not
built by joining separate KS4, FE and HE headcounts.
"""

from __future__ import annotations

import csv
from pathlib import Path
from typing import Sequence

import httpx

from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._ees import (
    API_ROOT,
    ENGLAND_CODE,
    ENGLAND_LABEL,
    academic_year_bounds,
    edition_status,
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
CSV_URL = (
    f"{API_ROOT}/data-sets/{DATASET_ID}/csv?dataSetVersion={DATASET_VERSION}"
)
PINNED_RAW = "raw/2026-12-15/ks4_destinations_national.csv"
OFFICIAL_RELEASE_DATE = "2026-10-15"
SOURCE_VERSION = "Key stage 4 destination measures 2024/25 (15 Oct 2026)"
# Updated when version is joined into the national extract (PE-G2-06A-FIX).
EXPECTED_SHA256 = "d63b9f56dc1cd8a949d87fc1b9657dbbab56269fcb676447b59d7e3b250e1b8a"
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
# Full-CSV destination_description uses "&" in the combined headline.
CSV_DESTINATION_LABELS = {
    "Sustained education, employment & apprenticeships": (
        "Sustained education, employment and apprenticeships"
    ),
    "Sustained education destination": "Sustained education destination",
    "Sustained apprenticeships": "Sustained apprenticeships",
    "Sustained employment destination": "Sustained employment destination",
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
    "version",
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


def _compact_period(token: str) -> str:
    """Normalise ``2023/2024`` / ``202324`` to six digits for joins."""
    text = token.strip().replace("/", "")
    digits = "".join(ch for ch in text if ch.isdigit())
    if len(digits) == 6:
        return digits
    if len(digits) == 8:
        return digits[:4] + digits[6:]
    raise ValueError(f"Unexpected academic-year token {token!r}")


def fetch_edition_by_period(*, timeout_s: float = 600.0) -> dict[str, str]:
    """Stream the full open-data CSV and map compact period → publisher version.

    Keeps only England national, state-funded mainstream, characteristic-total
    rows for the four headline destinations. Those 60 rows carry the edition
    label the query API omits.
    """
    editions: dict[str, str] = {}
    with httpx.Client(timeout=timeout_s, follow_redirects=True) as client:
        with client.stream("GET", CSV_URL) as response:
            response.raise_for_status()
            buffer = ""
            header: list[str] | None = None
            for chunk in response.iter_bytes():
                buffer += chunk.decode("utf-8", errors="replace")
                while "\n" in buffer:
                    line, buffer = buffer.split("\n", 1)
                    if not line:
                        continue
                    if header is None:
                        header = next(csv.reader([line]))
                        continue
                    row = dict(zip(header, next(csv.reader([line])), strict=False))
                    if row.get("geographic_level") != "National":
                        continue
                    if row.get("country_code") != ENGLAND_CODE:
                        continue
                    if row.get("establishment_type_group") != (
                        "State-funded mainstream schools"
                    ):
                        continue
                    if row.get("establishment_type") != "Total":
                        continue
                    if row.get("breakdown") != "Total":
                        continue
                    if row.get("breakdown_topic") != "Total":
                        continue
                    if row.get("sex") != "Total":
                        continue
                    if row.get("disadvantage_status") != "Total":
                        continue
                    if row.get("ethnicity_major") != "Total":
                        continue
                    if row.get("ethnicity_minor") != "Total":
                        continue
                    dest = row.get("destination_description") or ""
                    if dest not in CSV_DESTINATION_LABELS:
                        continue
                    period = _compact_period(row["time_period"])
                    version = (row.get("version") or "").strip()
                    if not version:
                        raise ValueError(f"Missing version for period {period}")
                    previous = editions.get(period)
                    if previous is not None and previous != version:
                        raise ValueError(
                            f"Conflicting editions for {period}: "
                            f"{previous!r} vs {version!r}"
                        )
                    editions[period] = version
    if len(editions) != 15:
        raise ValueError(f"Expected 15 destination cohorts with edition, got {len(editions)}")
    return editions


def fetch_national_rows() -> list[dict[str, str]]:
    editions = fetch_edition_by_period()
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
        period = item["timePeriod"]["period"]
        version = editions[_compact_period(period)]
        values = item["values"]
        rows.append(
            {
                "time_period": period,
                "time_code": item["timePeriod"]["code"],
                "geographic_level": "National",
                "country_code": ENGLAND_CODE,
                "establishment_type_group": "State-funded mainstream schools",
                "destination": label,
                "version": version,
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
            if "version" not in row or not row["version"].strip():
                raise ValueError(
                    "Destinations pin is missing publisher version; re-run extract"
                )
            slug = label_to_slug[row["destination"]]
            start, end = academic_year_bounds(row["time_period"])
            # The sustained activity is in the academic year after KS4.
            follow_start = int(start[:4]) + 1
            edition = row["version"].strip()
            status = edition_status(edition)
            observations.append(
                Observation(
                    indicator_id=INDICATOR_ID,
                    period_start=start,
                    period_end=end,
                    geography_code=ENGLAND_CODE,
                    geography_label=ENGLAND_LABEL,
                    value=float(row["pupil_percent"]),
                    unit=UNIT,
                    observation_status=status,
                    source_version=f"{SOURCE_VERSION}; edition={edition}",
                    notes=observation_notes(
                        series=slug,
                        destination=row["destination"],
                        establishment="State-funded mainstream schools",
                        cohort="ks4_leavers",
                        followed_in=f"{follow_start}/{follow_start + 1}",
                        cohort_count=row["cohort_count"],
                        sustained_pupil_count=row["sustained_pupil_count"],
                        edition=edition,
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
                "destinations. Publisher version/edition joined from the full "
                "open-data CSV onto the national extract. Provisional → "
                "observation_status provisional; Revised/Final → final."
            ),
            caveats=(
                "Linked official cohort only. Do not build pathways by matching "
                "separate KS4, college and university headcounts. A destination "
                "percentage is not an Attainment 8 score. State-funded mainstream "
                "schools, not special schools or alternative provision, and not "
                "the UK. The period is the KS4 leaver year; activity is the "
                "following year. The latest cohort (2023/24 leavers, followed in "
                "2024/25) is Provisional in the publisher file and stored as "
                "provisional. School and local-authority rows are not in this pin."
            ),
            revision_notes=(
                "Release published 2026-10-15 covers pupils who finished key "
                "stage 4 in 2023/24 and their destinations in 2024/25. "
                "Headline sustained education, employment and apprenticeships is "
                "91.3% (Provisional). PE-G2-06A-FIX: edition mapped from publisher "
                "version column."
            ),
            related_indicator_ids=["gcse-grade-4-english-maths", "ks4-attainment-8-england"],
            decisions=[
                "National geography only in Wave A.",
                "State-funded mainstream, matching the release headline.",
                "Store the headline combined rate and the three published components as separate series.",
                "Provisional editions are provisional; Revised and Final are final.",
            ],
            status_note=(
                "Ingested for PE-G2-06A; C17 status fix applied. "
                "Not Ready — awaiting Validation re-check. Not loaded to cloud."
            ),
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


def _rate(observations: Sequence[Observation], year: str, series: str) -> Observation | None:
    needle = f"series={series}"
    for obs in observations:
        fields = [part.strip() for part in obs.notes.split(";")]
        if obs.period_start == year and needle in fields:
            return obs
    return None


def main() -> None:
    connector = Ks4SustainedDestinationsEnglandConnector()
    evidence = connector.ensure_extract()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)
    connector.write_register(evidence)
    overall = _rate(
        observations, "2023-09-01", "sustained_education_employment_apprenticeships"
    )
    education = _rate(observations, "2023-09-01", "sustained_education")
    apprenticeship = _rate(observations, "2023-09-01", "sustained_apprenticeship")
    employment = _rate(observations, "2023-09-01", "sustained_employment")
    revised = _rate(
        observations, "2022-09-01", "sustained_education_employment_apprenticeships"
    )
    if overall is None or education is None or apprenticeship is None or employment is None:
        raise SystemExit("Headline rows missing for 2023/24")
    if (overall.value, education.value, apprenticeship.value, employment.value) != (
        91.3,
        86.2,
        3.0,
        2.1,
    ):
        raise SystemExit(
            "Headline check failed: "
            f"{overall.value} {education.value} {apprenticeship.value} {employment.value}"
        )
    if overall.observation_status != "provisional":
        raise SystemExit(
            f"2023/24 must be provisional, got {overall.observation_status}"
        )
    if revised is None or revised.observation_status != "final":
        raise SystemExit(
            f"2022/23 must be final, got {None if revised is None else revised.observation_status}"
        )
    print(f"observations: {len(observations)}")
    print(
        f"2023/24 leavers sustained any headline destination: {overall.value}% "
        f"({overall.observation_status})"
    )
    print(f"checksum={evidence[0].checksum_sha256}")


if __name__ == "__main__":
    main()
