"""DfE school census — pupils eligible for free school meals, England.

Approach:
1. Pin the Statistics API CSV "Pupil characteristics - number of pupils by
   FSM eligibility" (version 1.0, 4 June 2026).
2. Keep England rows whose breakdown is "All pupils" and whose eligibility
   flag is "FSM eligible". That is the release headline (26.5% in 2025/26),
   not the performance-table metric.
3. Store the percentage. The eligible headcount stays in the notes so it is
   not plotted as the same unit as the all-schools pupil count.

The denominator is state-funded schools plus non-maintained special schools
and alternative provision. Independent schools are not in this percentage.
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
    ensure_csv_pin,
    observation_notes,
    require_unique,
)
from ._source_register import SourceInfo, write_source_register

INDICATOR_ID = "school-fsm-eligibility-england"
DATASET_ID = "019e7404-df19-71ce-90a8-f2e3db7dd7fa"
DATASET_VERSION = "1.0"
SOURCE_LANDING = (
    "https://explore-education-statistics.service.gov.uk/find-statistics/"
    "school-pupils-and-their-characteristics/2025-26"
)
PINNED_URL = (
    "https://api.education.gov.uk/statistics/v1/data-sets/"
    f"{DATASET_ID}/csv?dataSetVersion={DATASET_VERSION}"
)
PINNED_RAW = "raw/2026-12-15/pupil_fsm_eligibility_v1.0.csv"
OFFICIAL_RELEASE_DATE = "2026-06-04"
SOURCE_VERSION = "Schools, pupils and their characteristics 2025/26 (4 Jun 2026)"
EXPECTED_SHA256 = "db5a3ec58808c7ba8fcbc4ba36147346e57bbd0a4f9ae9ea479e440ae114af36"
UNIT = "% of pupils"
NOTION_URL = ""


def parse_fsm(csv_path: Path) -> list[Observation]:
    observations: list[Observation] = []
    with csv_path.open(newline="", encoding="utf-8-sig") as handle:
        for row in csv.DictReader(handle):
            if row.get("geographic_level") != "National":
                continue
            if row.get("fsm_eligibility") != "FSM eligible":
                continue
            if row.get("fsm_breakdown") != "All pupils":
                continue
            country = row.get("country_code") or ""
            if country != ENGLAND_CODE:
                raise ValueError(f"Unexpected country_code {country!r}")
            start, end = academic_year_bounds(row["time_period"])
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
                        series="fsm_eligible_percent",
                        phase=row["phase_type_grouping"],
                        fsm_breakdown="All pupils",
                        fsm_eligible_pupils=row["pupil_count"],
                        census="january",
                        edition="final",
                    ),
                )
            )
    require_unique(observations, INDICATOR_ID)
    if len(observations) != 77:
        raise ValueError(f"Expected 77 FSM rows, got {len(observations)}")
    observations.sort(key=lambda obs: (obs.notes, obs.period_start))
    return observations


class SchoolFsmEligibilityEnglandConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Free school meal eligibility (England)",
            sector="people-society",
            publisher="DfE",
            source_url=SOURCE_LANDING,
            series_id="pupil_percent (FSM eligible, All pupils, England)",
            geography="England (E92000001) — not UK",
            frequency="annual",
            unit=UNIT,
            definition=(
                "Percentage of pupils known to be eligible for free school meals "
                "at the January school census. The 'All pupils' breakdown matches "
                "the release headline. It is not the performance-table FSM metric "
                "and not pupil premium (eligible in the last six years)."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.school_fsm_eligibility_england",
            curated_path="curated/observations.csv",
            update_cadence="annual (January school census, published around June)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Filter National, FSM eligible, breakdown All pupils. "
                "Value is pupil_percent. Eligible headcount is kept in notes."
            ),
            caveats=(
                "An FSM percentage is not a pupil headcount. The denominator "
                "excludes independent schools, so it is smaller than the "
                "all-schools headcount. Do not add phase percentages. England "
                "only. The CSV stores extra decimal places; the release headline "
                "rounds to one decimal place (26.5% in 2025/26, 25.7% in 2024/25)."
            ),
            revision_notes=(
                f"Pinned dataset {DATASET_ID} version {DATASET_VERSION}, "
                "published 2026-06-04."
            ),
            related_indicator_ids=["school-pupils-headcount-england"],
            decisions=[
                "Use the All pupils breakdown, which matches the 26.5% headline.",
                "Do not emit the performance-table FSM metric in this indicator.",
                "National and school-type rows only.",
            ],
            status_note="Ingested for PE-G2-06A. Not Ready — awaiting Validation. Not loaded to cloud.",
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_fsm(self.data_root / PINNED_RAW)

    def write_register(self, evidence: Sequence[RawEvidence]) -> Path:
        return write_source_register(
            self.data_root / "source_register.csv",
            publisher="DfE",
            licence="Open Government Licence v3.0",
            evidence=evidence,
            infos=(
                SourceInfo(
                    PINNED_RAW,
                    "dfe-spc-fsm",
                    "Pupil characteristics — number of pupils by FSM eligibility",
                    SOURCE_LANDING,
                ),
            ),
        )


def _percent(observations: Sequence[Observation], year: str, phase: str) -> float | None:
    for obs in observations:
        if obs.period_start == year and f"phase={phase}" in obs.notes:
            return obs.value
    return None


def main() -> None:
    connector = SchoolFsmEligibilityEnglandConnector()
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
    latest = _percent(observations, "2025-09-01", "Total")
    previous = _percent(observations, "2024-09-01", "Total")
    if latest is None or previous is None:
        raise SystemExit("Missing FSM total rows")
    if round(latest, 1) != 26.5 or round(previous, 1) != 25.7:
        raise SystemExit(f"Headline check failed: {latest} {previous}")
    print(f"observations: {len(observations)}")
    print(f"2025/26 FSM eligible: {latest:.4f}% (headline 26.5)")
    print(f"checksum={evidence[0].checksum_sha256}")


if __name__ == "__main__":
    main()
