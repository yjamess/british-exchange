"""DfE KS4 Attainment 8 average, England state-funded schools.

Same national characteristics file as grade 4+ English and maths.
Attainment 8 is an average point score, not a percentage and not Progress 8.
"""

from __future__ import annotations

from pathlib import Path
from typing import Sequence

from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._ees import ENGLAND_CODE, ENGLAND_LABEL, ensure_csv_pin, observation_notes, require_unique
from ._source_register import SourceInfo, write_source_register
from .ks4_national_characteristics import (
    CENTRE_ASSESSED_YEARS,
    DATASET_ID,
    DATASET_VERSION,
    EXPECTED_SHA256,
    OFFICIAL_RELEASE_DATE,
    PINNED_RAW,
    PINNED_URL,
    RELEASE_FIRST_PUBLISHED,
    SOURCE_LANDING,
    SOURCE_VERSION,
    iter_state_funded_totals,
    measure_fields,
)

INDICATOR_ID = "ks4-attainment-8-england"
UNIT = "Attainment 8 points"


def parse_attainment_8(csv_path: Path) -> list[Observation]:
    observations: list[Observation] = []
    for row in iter_state_funded_totals(csv_path):
        start, end, value, status = measure_fields(row, "attainment8_average")
        award = (
            "centre_or_teacher_assessed"
            if row["time_period"] in CENTRE_ASSESSED_YEARS
            else ""
        )
        observations.append(
            Observation(
                indicator_id=INDICATOR_ID,
                period_start=start,
                period_end=end,
                geography_code=ENGLAND_CODE,
                geography_label=ENGLAND_LABEL,
                value=value,
                unit=UNIT,
                observation_status=status,  # type: ignore[arg-type]
                source_version=f"{SOURCE_VERSION}; edition={row['version']}",
                notes=observation_notes(
                    series="attainment8_average",
                    establishment="All state-funded",
                    edition=row["version"],
                    award=award,
                ),
            )
        )
    require_unique(observations, INDICATOR_ID)
    observations.sort(key=lambda obs: obs.period_start)
    return observations


class Ks4Attainment8EnglandConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="KS4 Attainment 8 (England)",
            sector="people-society",
            publisher="DfE",
            source_url=SOURCE_LANDING,
            series_id="attainment8_average (All state-funded, England)",
            geography="England (E92000001) — not UK",
            frequency="annual",
            unit=UNIT,
            definition=(
                "Average Attainment 8 score per pupil at the end of key stage 4 "
                "in all state-funded schools in England. Attainment 8 adds point "
                "scores across eight qualifications."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.ks4_attainment_8_england",
            curated_path="curated/observations.csv",
            update_cadence="annual (provisional autumn; revised the following year)",
            raw_evidence=list(evidence),
            notion_registry_url="",
            transformations=(
                "Same national all-state-funded total rows as "
                "gcse-grade-4-english-maths. Value is attainment8_average."
            ),
            caveats=(
                "An Attainment 8 score is not a percentage and not the grade 4+ "
                "English and maths rate. Progress 8 is not published for 2024/25 "
                "or 2025/26 and is not read. 2025/26 is provisional. 2019/20 and "
                "2020/21 used centre or teacher assessed grades. England "
                "state-funded schools only."
            ),
            revision_notes=(
                f"Pinned dataset {DATASET_ID} version {DATASET_VERSION}, "
                f"published {OFFICIAL_RELEASE_DATE} "
                f"(release first published {RELEASE_FIRST_PUBLISHED})."
            ),
            related_indicator_ids=["gcse-grade-4-english-maths"],
            decisions=[
                "Share the KS4 national characteristics file with grade 4+ English and maths.",
                "Do not emit Progress 8.",
            ],
            status_note="Ingested for PE-G2-06A. Not Ready — awaiting Validation. Not loaded to cloud.",
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_attainment_8(self.data_root / PINNED_RAW)

    def write_register(self, evidence: Sequence[RawEvidence]) -> Path:
        return write_source_register(
            self.data_root / "source_register.csv",
            publisher="DfE",
            licence="Open Government Licence v3.0",
            evidence=evidence,
            infos=(
                SourceInfo(
                    PINNED_RAW,
                    "dfe-ks4-characteristics",
                    "KS4 national characteristics by school types",
                    SOURCE_LANDING,
                ),
            ),
        )


def _at(observations: Sequence[Observation], year: str) -> Observation:
    for obs in observations:
        if obs.period_start == year:
            return obs
    raise KeyError(year)


def main() -> None:
    connector = Ks4Attainment8EnglandConnector()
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
    latest = _at(observations, "2025-09-01")
    if latest.value != 46.2 or latest.observation_status != "provisional":
        raise SystemExit(f"2025/26 Attainment 8 check failed: {latest}")
    print(f"observations: {len(observations)}")
    print(f"2025/26 Attainment 8: {latest.value} ({latest.observation_status})")
    print(f"checksum={evidence[0].checksum_sha256}")


if __name__ == "__main__":
    main()
