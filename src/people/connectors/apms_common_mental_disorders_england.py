"""APMS 2023/4 common mental health conditions (England).

Indicator ``apms-common-mental-disorders-england``.

Plain language:
1. Pin the NHS England Chapter 1 data tables workbook (published 27 Nov 2025).
2. Store Table 1.3 past-week CMHC prevalence (%) by condition, age and gender.
3. Conditions can overlap (except CMHC-NOS vs other named CMHCs) — never sum
   specific disorders into “people with a condition”; use “Any CMHC” for that.
4. This is CIS-R survey assessment for adults in England, not QOF registers and
   not suicide registrations.
"""

from __future__ import annotations

from pathlib import Path
from typing import Sequence

from openpyxl import load_workbook

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._health_common import HealthPinConnector
from ._pinned import Pin, notes_line, require, to_number
from ._source_register import SourceInfo, write_source_register

INDICATOR_ID = "apms-common-mental-disorders-england"
SOURCE_LANDING = (
    "https://digital.nhs.uk/data-and-information/publications/statistical/"
    "adult-psychiatric-morbidity-survey/survey-of-mental-health-and-wellbeing-england-2023-24"
)
DATASET_PAGE = f"{SOURCE_LANDING}/dataset"
NOTION_URL = "https://app.notion.com/p/43765471768581d792a2e5819498aee3"
OFFICIAL_RELEASE = "2025-11-27"
SOURCE_VERSION = "APMS 2023/4 Chapter 1 Common mental health conditions data tables (27 Nov 2025)"
XLSX_URL = "https://files.digital.nhs.uk/CC/E6A57B/APMS23-24-Common-mental-health-conditions-data-tables.xlsx"

PIN = Pin(
    url=XLSX_URL,
    raw_path="raw/2026-12-15/APMS23-24-Common-mental-health-conditions-data-tables.xlsx",
    sha256="f07f943b8b36aca85ba8f28d0bdc50cbf9468043f3a801f5c6441402942dbb2e",
    release_date=OFFICIAL_RELEASE,
)

UNIT_PCT = "percent (APMS CIS-R, past week)"
PERIOD_START = "2023-03-01"
PERIOD_END = "2024-07-31"

GENDER_BLOCKS = {
    "Men": "male",
    "Women": "female",
    "All adults3": "all",
}

CONDITIONS = {
    "Generalised anxiety disorder (GAD)": ("gad", "Generalised anxiety disorder"),
    "Depressive episode": ("depression", "Depressive episode"),
    "Phobias": ("phobias", "Phobias"),
    "Obsessive compulsive disorder (OCD)": ("ocd", "Obsessive compulsive disorder"),
    "Panic disorder": ("panic", "Panic disorder"),
    "CMHC-NOS2": ("cmhc_nos", "CMHC not otherwise specified"),
    "Any CMHC": ("any_cmhc", "Any common mental health condition"),
}

AGE_BANDS = (
    (1, "16-24"),
    (2, "25-34"),
    (3, "35-44"),
    (4, "45-54"),
    (5, "55-64"),
    (6, "65-74"),
    (7, "75+"),
    (8, "all"),
)


def parse_table_1_3(path: Path) -> list[Observation]:
    wb = load_workbook(path, data_only=True, read_only=True)
    rows = list(wb["Table 1.3"].iter_rows(values_only=True))
    out: list[Observation] = []
    gender: str | None = None
    for row in rows:
        if not row or row[0] is None:
            continue
        head = str(row[0]).strip()
        if head in GENDER_BLOCKS:
            gender = GENDER_BLOCKS[head]
            continue
        if gender is None or head not in CONDITIONS:
            continue
        code, label = CONDITIONS[head]
        for col, band in AGE_BANDS:
            value, flag = to_number(row[col] if col < len(row) else None)
            if flag or value is None:
                continue
            out.append(
                Observation(
                    indicator_id=INDICATOR_ID,
                    period_start=PERIOD_START,
                    period_end=PERIOD_END,
                    geography_code="E92000001",
                    geography_label="England",
                    value=round(float(value), 1),
                    unit=UNIT_PCT,
                    observation_status="final",
                    source_version=SOURCE_VERSION,
                    notes=notes_line(
                        series="cmhc past week",
                        table="1.3",
                        condition=code,
                        condition_label=label,
                        sex=gender,
                        band=band,
                        instrument="CIS-R",
                        survey="APMS 2023/4",
                        overlap="named CMHCs can co-occur; use any_cmhc for overall prevalence",
                        geo_level="country",
                    ),
                )
            )
    return out


def parse(path: Path) -> list[Observation]:
    out = parse_table_1_3(path)
    require(out, INDICATOR_ID)
    # Bulletin: one in five (20.2%) adults had a CMHC; women 24.2%, men 15.4%.
    any_all = next(
        o
        for o in out
        if "condition=any_cmhc" in o.notes and "sex=all" in o.notes and "band=all" in o.notes
    )
    if round(any_all.value, 1) != 20.2:
        raise ValueError(f"Any CMHC all adults {any_all.value} != 20.2")
    women = next(
        o
        for o in out
        if "condition=any_cmhc" in o.notes and "sex=female" in o.notes and "band=all" in o.notes
    )
    if round(women.value, 1) != 24.2:
        raise ValueError(f"Any CMHC women {women.value} != 24.2")
    men = next(
        o
        for o in out
        if "condition=any_cmhc" in o.notes and "sex=male" in o.notes and "band=all" in o.notes
    )
    if round(men.value, 1) != 15.4:
        raise ValueError(f"Any CMHC men {men.value} != 15.4")
    out.sort(key=lambda o: (o.notes, o.period_start))
    return out


class ApmsCommonMentalDisordersEnglandConnector(HealthPinConnector):
    pins = (PIN,)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=60.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="APMS common mental health conditions (England)",
            sector="people-society",
            publisher="NHS England",
            source_url=SOURCE_LANDING,
            series_id="APMS 2023/4 Chapter 1 Common mental health conditions",
            geography="England (adults 16+ in private households)",
            frequency="occasional survey",
            unit=UNIT_PCT,
            definition=(
                "Past-week prevalence of common mental health conditions (CMHCs) "
                "among adults in England from the Adult Psychiatric Morbidity "
                "Survey, assessed with the Clinical Interview Schedule – Revised "
                "(CIS-R). Conditions include GAD, depressive episode, phobias, OCD, "
                "panic disorder, CMHC-NOS, and any CMHC."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.apms_common_mental_disorders_england",
            curated_path="curated/observations.csv",
            update_cadence="occasional",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Read Table 1.3 only: CMHC past-week % by condition, age band and "
                "gender (men, women, all adults). Values rounded to one decimal as "
                "published. Trend Table 1.4 and service-use tables are not stored "
                "in this pass."
            ),
            caveats=(
                "England adults only — not the UK. CIS-R survey assessment is not "
                "QOF recorded prevalence and not suicide registrations. Named "
                "CMHCs can co-occur; never sum them. Use Any CMHC for overall "
                "prevalence. Gender identity (not sex at birth) in Table 1.3."
            ),
            revision_notes=f"Pinned Chapter 1 tables from {DATASET_PAGE}, released {OFFICIAL_RELEASE}.",
            related_indicator_ids=["qof-disease-prevalence-england", "suicides-uk"],
            decisions=[
                "Store Table 1.3 prevalence by type, age and gender.",
                "Withhold method-of-death and treatment/service-use tables here.",
            ],
            status_note="Ready — Validation passed 2026-12-15.",
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        return parse(self.data_root / PIN.raw_path)

    def write_register(self, evidence: Sequence[RawEvidence]) -> Path:
        return write_source_register(
            self.data_root / "source_register.csv",
            publisher="NHS England",
            licence="Open Government Licence v3.0",
            evidence=evidence,
            infos=(
                SourceInfo(
                    PIN.raw_path,
                    "nhs-apms-2023-24-cmhc",
                    "APMS 2023/4 CMHC data tables",
                    DATASET_PAGE,
                ),
            ),
        )


def main() -> None:
    connector = ApmsCommonMentalDisordersEnglandConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)
    connector.write_register(evidence)
    print(f"observations: {len(observations)}")
    for item in evidence:
        print(f"checksum {item.path} {item.checksum_sha256}")


if __name__ == "__main__":
    main()
