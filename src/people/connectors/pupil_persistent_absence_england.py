"""DfE persistent pupil absence, England, autumn and spring terms.

Persistent absence is the percentage of enrolments who missed 10% or more
of possible sessions. It uses the same autumn-and-spring file as overall
absence. It is not the session absence rate and not the 50% severe rate.
"""

from __future__ import annotations

from pathlib import Path
from typing import Sequence

from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._ees import ensure_csv_pin
from ._source_register import SourceInfo, write_source_register
from .pupil_absence_england import (
    EXPECTED_SHA256,
    OFFICIAL_RELEASE_DATE,
    PINNED_RAW,
    PINNED_URL,
    SOURCE_LANDING,
    parse_absence,
)

INDICATOR_ID = "pupil-persistent-absence-england"
UNIT = "% of enrolments"


def parse_persistent(csv_path: Path) -> list[Observation]:
    return parse_absence(
        csv_path,
        indicator_id=INDICATOR_ID,
        column="enrolments_pa_10_exact_percent",
        unit=UNIT,
        series="persistent_absence_10_percent",
    )


class PupilPersistentAbsenceEnglandConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Persistent pupil absence (England)",
            sector="people-society",
            publisher="DfE",
            source_url=SOURCE_LANDING,
            series_id="enrolments_pa_10_exact_percent (autumn and spring, England)",
            geography="England (E92000001) — not UK",
            frequency="annual (autumn and spring terms)",
            unit=UNIT,
            definition=(
                "Percentage of pupil enrolments in state-funded primary, "
                "secondary and special schools in England who missed 10% or "
                "more of possible sessions across the autumn and spring terms."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.pupil_persistent_absence_england",
            curated_path="curated/observations.csv",
            update_cadence="termly accredited release; this pin is autumn and spring",
            raw_evidence=list(evidence),
            notion_registry_url="",
            transformations=(
                "Same national extract rules as overall absence. Value is "
                "enrolments_pa_10_exact_percent (the 10% threshold)."
            ),
            caveats=(
                "A persistent-absence percentage counts enrolments, not sessions, "
                "so it is not the overall absence rate. The 50% severe-absence "
                "column in the same file is not this indicator. Autumn and spring "
                "only. 2019/20 is missing from the file. England only."
            ),
            revision_notes=(
                "Same catalogue CSV as pupil-absence-overall-england, release "
                f"{OFFICIAL_RELEASE_DATE}. Not the Statistics API persistent-absence "
                "dataset, which still ends at the 2024/25 full year."
            ),
            related_indicator_ids=["pupil-absence-overall-england"],
            decisions=[
                "Persistent absence means the 10% threshold, not severe absence at 50%.",
                "Same autumn-and-spring publication as overall absence, so the two can be compared.",
            ],
            status_note="Ingested for PE-G2-06A. Not Ready — awaiting Validation. Not loaded to cloud.",
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_persistent(self.data_root / PINNED_RAW)

    def write_register(self, evidence: Sequence[RawEvidence]) -> Path:
        return write_source_register(
            self.data_root / "source_register.csv",
            publisher="DfE",
            licence="Open Government Licence v3.0",
            evidence=evidence,
            infos=(
                SourceInfo(
                    PINNED_RAW,
                    "dfe-absence-autumn-spring",
                    "Absence by geographic level — autumn and spring terms combined",
                    SOURCE_LANDING,
                ),
            ),
        )


def _total(observations: Sequence[Observation], year: str) -> float | None:
    for obs in observations:
        if obs.period_start == year and "phase=Total" in obs.notes and "gap=" not in obs.notes:
            return obs.value
    return None


def main() -> None:
    connector = PupilPersistentAbsenceEnglandConnector()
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
    latest = _total(observations, "2025-09-01")
    previous = _total(observations, "2024-09-01")
    if latest is None or previous is None:
        raise SystemExit("Missing persistent absence totals")
    if round(latest, 2) != 17.50 or round(previous, 2) != 17.63:
        raise SystemExit(f"Headline check failed: {latest} {previous}")
    print(f"observations: {len(observations)}")
    print(f"2025/26 autumn+spring persistent absence: {latest:.5f}% (headline 17.50)")
    print(f"checksum={evidence[0].checksum_sha256}")


if __name__ == "__main__":
    main()
