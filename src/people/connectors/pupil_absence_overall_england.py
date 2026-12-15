"""DfE overall pupil absence rate, England, autumn and spring terms.

The value is the percentage of possible sessions missed. It is not the
persistent-absence rate and not a full academic-year rate.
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

INDICATOR_ID = "pupil-absence-overall-england"
UNIT = "% of sessions"


def parse_overall(csv_path: Path) -> list[Observation]:
    return parse_absence(
        csv_path,
        indicator_id=INDICATOR_ID,
        column="sess_overall_percent",
        unit=UNIT,
        series="overall_absence_rate",
    )


class PupilAbsenceOverallEnglandConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Overall pupil absence (England)",
            sector="people-society",
            publisher="DfE",
            source_url=SOURCE_LANDING,
            series_id="sess_overall_percent (autumn and spring, England)",
            geography="England (E92000001) — not UK",
            frequency="annual (autumn and spring terms)",
            unit=UNIT,
            definition=(
                "Overall absence rate for pupil enrolments in state-funded "
                "primary, secondary and special schools in England: sessions "
                "missed as a percentage of possible sessions, for the autumn "
                "and spring terms combined."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.pupil_absence_overall_england",
            curated_path="curated/observations.csv",
            update_cadence="termly accredited release; this pin is autumn and spring",
            raw_evidence=list(evidence),
            notion_registry_url="",
            transformations=(
                "National rows only. Phases: Total, state-funded primary, "
                "state-funded secondary, Special. Value is sess_overall_percent. "
                "2019/20 has no row in this file and is stored as missing."
            ),
            caveats=(
                "Autumn and spring terms only — not the full academic year. "
                "Period dates identify the academic year; coverage=autumn_and_spring. "
                "A session rate is not a persistent-absence rate and not an "
                "exclusion count. Do not add phase rates. 2019/20 is a gap in "
                "this file. England only."
            ),
            revision_notes=(
                "Pinned data-catalogue file Absence_2term_nat_reg_la.csv from the "
                f"release published {OFFICIAL_RELEASE_DATE}. The Statistics API "
                "full-year absence files end at 2024/25 and are not spliced in."
            ),
            related_indicator_ids=["pupil-persistent-absence-england"],
            decisions=[
                "Use the 15 Oct 2026 autumn-and-spring file, not the March 2026 full-year API file.",
                "Do not splice full-year and autumn-spring rates into one line.",
                "Omit the primary-and-secondary roll-up and the 50% severe-absence rate.",
            ],
            status_note="Ingested for PE-G2-06A. Not Ready — awaiting Validation. Not loaded to cloud.",
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_overall(self.data_root / PINNED_RAW)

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
    connector = PupilAbsenceOverallEnglandConnector()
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
        raise SystemExit("Missing overall absence totals")
    if round(latest, 2) != 6.60 or round(previous, 2) != 6.63:
        raise SystemExit(f"Headline check failed: {latest} {previous}")
    print(f"observations: {len(observations)}")
    print(f"2025/26 autumn+spring overall absence: {latest:.5f}% (headline 6.60)")
    print(f"checksum={evidence[0].checksum_sha256}")


if __name__ == "__main__":
    main()
