"""ONS suicides in England and Wales, 1981 to 2025 registrations.

PE-G2-04N, indicator ``suicides-uk``.

Plain language:
1. Pin the ONS reference workbook (``suicide2025.xlsx``, released 13 Oct 2026).
2. Read Table_1 only: age-standardised rates and death counts by year, area and
   sex. Method, place-of-death and occurrence tables stay in the raw file and
   are never stored (UI must not show methods of death).
3. Scotland and Northern Ireland are not in this workbook; they stay out until
   separate NRS / NISRA pins land. The indicator id keeps ``uk`` because Wave D
   owns the UK-scope series; geography labels stay honest.

ONS definition (notes): intentional self-harm age 10+ plus undetermined intent
age 15+. Registrations, not occurrences. Samaritans: 116 123.
"""

from __future__ import annotations

from pathlib import Path
from typing import Sequence

from openpyxl import load_workbook

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._health_common import HealthPinConnector, cell
from ._pinned import Pin, clean_label, notes_line, ons_file_url, require, to_number
from ._source_register import SourceInfo, write_source_register

INDICATOR_ID = "suicides-uk"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/"
    "deaths/datasets/suicidesintheunitedkingdomreferencetables"
)
BULLETIN_URL = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/"
    "deaths/bulletins/suicidesintheunitedkingdom/1981to2025"
)
NOTION_URL = "https://app.notion.com/p/43765471768581d5b226fdcfb96de7a7"
OFFICIAL_RELEASE = "2026-10-13"
SOURCE_VERSION = (
    "ONS Suicides in England and Wales: 1981 to 2025 (released 13 October 2026)"
)

PIN = Pin(
    url=ons_file_url(
        "/peoplepopulationandcommunity/birthsdeathsandmarriages/deaths/datasets/"
        "suicidesintheunitedkingdomreferencetables/current/suicide2025.xlsx"
    ),
    raw_path="raw/2026-12-15/suicide2025.xlsx",
    sha256="527ee2a7871eeca9b725a05cb5c89020462a9944593597935f851e3ec42fa6f7",
    release_date=OFFICIAL_RELEASE,
)

UNIT_COUNT = "deaths (registered)"
UNIT_ASMR = "per 100,000 population (ESP2013 age-standardised)"
SEX = {"Persons": "all", "Males": "male", "Females": "female"}
EXPECTED_MIN_ROWS = 3_000  # Table_1 is long (years × areas × sexes × 2 measures)


def _geo_level(code: str) -> str:
    if code in {"K04000001", "E92000001", "W92000004"}:
        return "country"
    if code.startswith("E12"):
        return "region"
    return "area"


def parse(workbook: Path) -> list[Observation]:
    wb = load_workbook(workbook, read_only=True, data_only=True)
    try:
        rows = list(wb["Table_1"].iter_rows(values_only=True))
    finally:
        wb.close()
    header_i = next(
        i for i, row in enumerate(rows) if row and clean_label(row[0]).startswith("Year of death")
    )
    out: list[Observation] = []
    for row in rows[header_i + 1 :]:
        if not row or row[0] is None:
            continue
        year_raw = row[0]
        if isinstance(year_raw, str) and not year_raw.strip()[:4].isdigit():
            continue
        year = int(float(year_raw))
        code = str(cell(row, 1) or "").strip()
        label = clean_label(cell(row, 2))
        sex_raw = clean_label(cell(row, 3))
        if not code or sex_raw not in SEX:
            continue
        sex = SEX[sex_raw]
        deaths, deaths_flag = to_number(cell(row, 4))
        rate, rate_flag = to_number(cell(row, 5))
        lo, _ = to_number(cell(row, 6))
        hi, _ = to_number(cell(row, 7))
        pop, _ = to_number(cell(row, 8))
        common = dict(
            sex=sex,
            geo_level=_geo_level(code),
            basis="registration",
            definition="ONS National Statistics suicide definition",
            support="Samaritans: 116 123, free to call at any time",
            population_denominator_age="10 and over",
        )
        if deaths_flag == "" and deaths is not None:
            out.append(
                Observation(
                    indicator_id=INDICATOR_ID,
                    period_start=f"{year}-01-01",
                    period_end=f"{year}-12-31",
                    geography_code=code,
                    geography_label=label,
                    value=deaths,
                    unit=UNIT_COUNT,
                    observation_status="final",
                    source_version=SOURCE_VERSION,
                    notes=notes_line(series="suicides registered", measure="deaths", **common),
                )
            )
        if rate_flag == "" and rate is not None:
            out.append(
                Observation(
                    indicator_id=INDICATOR_ID,
                    period_start=f"{year}-01-01",
                    period_end=f"{year}-12-31",
                    geography_code=code,
                    geography_label=label,
                    value=rate,
                    unit=UNIT_ASMR,
                    observation_status="final",
                    source_version=SOURCE_VERSION,
                    notes=notes_line(
                        series="age-standardised suicide rate",
                        measure="asmr",
                        ci95_lower=lo,
                        ci95_upper=hi,
                        population_denominator=int(pop) if pop is not None else "",
                        **common,
                    ),
                )
            )
    require(out, INDICATOR_ID)
    if len(out) < EXPECTED_MIN_ROWS:
        raise ValueError(f"{len(out)} observations, expected at least {EXPECTED_MIN_ROWS}")
    # Bulletin 2025 England and Wales headline (Persons).
    hit = next(
        o
        for o in out
        if o.geography_code == "K04000001"
        and o.period_end.startswith("2025")
        and o.unit == UNIT_ASMR
        and "sex=all" in o.notes
    )
    if hit.value != 11.3:
        raise ValueError(f"2025 E&W Persons ASMR {hit.value} != 11.3")
    out.sort(key=lambda o: (o.period_start, o.geography_code, o.unit, o.notes))
    return out


class SuicidesUkConnector(HealthPinConnector):
    pins = (PIN,)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=120.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Suicides (England and Wales registrations)",
            sector="people-society",
            publisher="Office for National Statistics (ONS)",
            source_url=SOURCE_LANDING,
            series_id="Suicides in England and Wales, 1981 to 2025 registrations",
            geography=(
                "England and Wales combined (includes non-residents), England, Wales, "
                "and English regions as published. Not the UK: Scotland and Northern "
                "Ireland are not in this workbook."
            ),
            frequency="annual",
            unit=f"{UNIT_COUNT}; {UNIT_ASMR}",
            definition=(
                "Deaths registered as suicide under the ONS National Statistics "
                "definition: intentional self-harm (ICD-10 X60–X84, Y87.0) at ages "
                "10 and over, plus injury/poisoning of undetermined intent "
                "(Y10–Y34, Y87.2) at ages 15 and over. Age-standardised rates use "
                "ESP 2013. Counts and rates are registrations, not occurrences."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.suicides_uk",
            curated_path="curated/observations.csv",
            update_cadence="annual",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Table_1 only: one count observation and one ASMR observation per "
                "year × area × sex. Published 95% limits travel in notes. Tables "
                "on method, place of death, marital status and occurrences are "
                "not stored. No Scotland or Northern Ireland rows are invented."
            ),
            caveats=(
                "Not a UK series until NRS and NISRA pins are added. England and "
                "Wales combined (K04000001) includes non-residents; England and "
                "Wales separately do not. Suicide is not a proxy for overall mental "
                "health. Never draw or store method-of-death shares in the explorer. "
                "Samaritans: 116 123. Registrations lag occurrences because of "
                "inquests. LC41 on deaths-by-cause-ew is a different all-ages "
                "definition and must not be labelled 'suicides'."
            ),
            revision_notes=f"Pinned {OFFICIAL_RELEASE} edition. Bulletin: {BULLETIN_URL}",
            related_indicator_ids=["deaths-by-cause-ew"],
            decisions=[
                "Store Table_1 counts and ASMRs only; withhold method tables.",
                "Sex: Persons→all, Males→male, Females→female.",
                "Do not add Scotland or Northern Ireland from this workbook.",
            ],
            status_note="Built for Validation; not Ready and not loaded to the cloud.",
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        return parse(self.data_root / PIN.raw_path)

    def write_register(self, evidence: Sequence[RawEvidence]) -> Path:
        return write_source_register(
            self.data_root / "source_register.csv",
            publisher="Office for National Statistics",
            licence="Open Government Licence v3.0",
            evidence=evidence,
            infos=(
                SourceInfo(
                    PIN.raw_path,
                    "ons-suicides-ew-2025",
                    "ONS Suicides in England and Wales reference tables",
                    SOURCE_LANDING,
                ),
            ),
        )


def main() -> None:
    connector = SuicidesUkConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)
    connector.write_register(evidence)
    print(f"observations: {len(observations)}")
    for item in evidence:
        print(f"checksum {item.path} {item.checksum_sha256}")


if __name__ == "__main__":
    main()
