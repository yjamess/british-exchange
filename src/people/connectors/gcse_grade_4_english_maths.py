"""DfE KS4 — percentage achieving grades 4 or above in English and maths.

Re-pin of the existing indicator. The previous file marked Revised rows as
provisional. Provisional editions are now provisional, and Revised or Final
editions are final.

Approach:
1. Pin the Statistics API national characteristics CSV (version 2.0.1).
2. Keep England, all state-funded schools, breakdown Total.
3. Read engmath_94_percent. Do not read Progress 8.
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

INDICATOR_ID = "gcse-grade-4-english-maths"
UNIT = "% of pupils (grades 4+ English and maths)"
NOTION_URL = "https://app.notion.com/40d65471768581249c47ee48d9be1b17"


def parse_engmath(csv_path: Path) -> list[Observation]:
    observations: list[Observation] = []
    for row in iter_state_funded_totals(csv_path):
        start, end, value, status = measure_fields(row, "engmath_94_percent")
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
                    series="engmath_94_percent",
                    establishment="All state-funded",
                    edition=row["version"],
                    award=award,
                ),
            )
        )
    require_unique(observations, INDICATOR_ID)
    observations.sort(key=lambda obs: obs.period_start)
    return observations


class GcseGrade4EnglishMathsConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=180.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="GCSE grade 4+ English and maths",
            sector="people-society",
            publisher="DfE",
            source_url=SOURCE_LANDING,
            series_id="engmath_94_percent (All state-funded, England)",
            geography="England (E92000001) — not UK",
            frequency="annual",
            unit=UNIT,
            definition=(
                "Percentage of pupils at the end of key stage 4 in all "
                "state-funded schools in England achieving grades 4 or above "
                "in English and maths GCSEs."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.gcse_grade_4_english_maths",
            curated_path="curated/observations.csv",
            update_cadence="annual (provisional autumn; revised the following year)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Filter National, All state-funded, all characteristic totals. "
                "Take engmath_94_percent. Provisional stays provisional; "
                "Revised and Final are final. z/x are missing, not zero."
            ),
            caveats=(
                "England state-funded schools only. 2025/26 is still provisional. "
                "2019/20 and 2020/21 used centre or teacher assessed grades and "
                "are not fully comparable with exam years; those editions are "
                "Revised, so the status is final, with the award method in the notes. "
                "Progress 8 is not published for 2024/25 or 2025/26 and is not read. "
                "Not Attainment 8 and not a UK total."
            ),
            revision_notes=(
                f"Re-pinned to dataset {DATASET_ID} version {DATASET_VERSION}, "
                f"published {OFFICIAL_RELEASE_DATE}. The 2025/26 release was first "
                f"published {RELEASE_FIRST_PUBLISHED}. Replaces the 2024/25 zip pin "
                "and inverts the old status rule that marked Revised as provisional."
            ),
            related_indicator_ids=[
                "ks4-attainment-8-england",
                "ks2-expected-standard-rwm-england",
                "ks4-sustained-destinations-england",
            ],
            decisions=[
                "Keep the single indicator id; do not fork.",
                "Provisional editions are provisional; Revised and Final are final.",
                "Include 2025/26 provisional. Do not impute Progress 8.",
            ],
            status_note=(
                "Re-pinned for PE-G2-06A. Not cloud-complete — awaiting Validation "
                "before any Ready or reload claim."
            ),
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_engmath(self.data_root / PINNED_RAW)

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
    connector = GcseGrade4EnglishMathsConnector()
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
    provisional = _at(observations, "2025-09-01")
    revised_exam = _at(observations, "2024-09-01")
    assessed = _at(observations, "2020-09-01")
    if provisional.value != 64.8 or provisional.observation_status != "provisional":
        raise SystemExit(f"2025/26 check failed: {provisional}")
    if revised_exam.value != 64.8 or revised_exam.observation_status != "final":
        raise SystemExit(f"2024/25 check failed: {revised_exam}")
    if assessed.value != 72.2 or assessed.observation_status != "final":
        raise SystemExit(f"2020/21 status check failed: {assessed}")
    print(f"observations: {len(observations)}")
    print(
        f"2025/26 grade 4+ English and maths: {provisional.value} "
        f"({provisional.observation_status})"
    )
    print(f"checksum={evidence[0].checksum_sha256}")


if __name__ == "__main__":
    main()
