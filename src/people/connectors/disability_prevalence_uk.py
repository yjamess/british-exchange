"""DWP Family Resources Survey disability prevalence (UK), FYE 2025.

PE-G2-04M, indicator ``disability-prevalence-uk``.

Plain language:
1. Pin the DWP chapter-4 ODS (``ch4_disability.ods``, published 26 Mar 2026).
2. Store published percentages and counts from tables 4.1, 4.2a, 4.2b, 4.4,
   4.5a, 4.5b and 4.6.
3. Do not derive age-standardised rates. Do not mix with Census TS038 (different
   question and geography). Impairment-type shares (4.5–4.6) overlap — never sum
   them into “people with a condition”.

Equality Act core definition as DWP publishes it. Not age-standardised.
"""

from __future__ import annotations

import zipfile
from pathlib import Path
from typing import Sequence
from xml.etree import ElementTree as ET

from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

from ._health_common import HealthPinConnector
from ._pinned import Pin, notes_line, require, to_number
from ._source_register import SourceInfo, write_source_register

INDICATOR_ID = "disability-prevalence-uk"
SOURCE_LANDING = (
    "https://www.gov.uk/government/statistics/family-resources-survey-financial-year-2024-to-2025"
)
NOTION_URL = "https://app.notion.com/p/437654717685817d8a02f580522641b2"
OFFICIAL_RELEASE = "2026-03-26"
SOURCE_VERSION = "DWP Family Resources Survey 2024 to 2025, disability chapter (26 Mar 2026)"
ODS_URL = "https://assets.publishing.service.gov.uk/media/69b976d8a564b64fbe35ab74/ch4_disability.ods"

PIN = Pin(
    url=ODS_URL,
    raw_path="raw/2026-12-15/ch4_disability.ods",
    sha256="8dafca22e259594d8c7b0334921af33d9d49223615c07e3a859de7b0d9b8ce12",
    release_date=OFFICIAL_RELEASE,
    content_type="application/vnd.oasis.opendocument.spreadsheet",
)

UNIT_PCT = "percent (survey, not age-standardised)"
UNIT_MILLION = "million people (survey estimate)"
NS = {
    "table": "urn:oasis:names:tc:opendocument:xmlns:table:1.0",
    "text": "urn:oasis:names:tc:opendocument:xmlns:text:1.0",
    "office": "urn:oasis:names:tc:opendocument:xmlns:office:1.0",
}

# FYE label → period window (April to March).
def fye_period(label: str) -> tuple[str, str]:
    text = label.split("[")[0].strip()
    start_y, end_yy = text.split("/")
    end_y = f"{start_y[:2]}{end_yy}" if len(end_yy) == 2 else end_yy
    return f"{int(start_y)}-04-01", f"{int(end_y)}-03-31"


GEO_CODES = {
    "United Kingdom": ("K02000001", "United Kingdom", "country"),
    "Great Britain": ("K03000001", "Great Britain", "country_group"),
    "England": ("E92000001", "England", "country"),
    "Wales": ("W92000004", "Wales", "country"),
    "Scotland": ("S92000003", "Scotland", "country"),
    "Northern Ireland": ("N92000002", "Northern Ireland", "country"),
    "North East": ("E12000001", "North East", "region"),
    "North West": ("E12000002", "North West", "region"),
    "Yorkshire and the Humber": ("E12000003", "Yorkshire and The Humber", "region"),
    "East Midlands": ("E12000004", "East Midlands", "region"),
    "West Midlands": ("E12000005", "West Midlands", "region"),
    # DWP table 4.4 uses "East"; store the ONS region name.
    "East": ("E12000006", "East of England", "region"),
    "East of England": ("E12000006", "East of England", "region"),
    "London": ("E12000007", "London", "region"),
    "South East": ("E12000008", "South East", "region"),
    "South West": ("E12000009", "South West", "region"),
}


def _cell_text(cell: ET.Element) -> str:
    return "\n".join("".join(p.itertext()) for p in cell.findall(".//text:p", NS))


def read_ods_table(path: Path, name: str) -> list[list[str]]:
    with zipfile.ZipFile(path) as archive:
        root = ET.fromstring(archive.read("content.xml"))
    for table in root.findall(".//table:table", NS):
        if table.get(f"{{{NS['table']}}}name") != name:
            continue
        out: list[list[str]] = []
        for row in table.findall("table:table-row", NS):
            cells: list[str] = []
            for cell in row.findall("table:table-cell", NS):
                rep = int(cell.get(f"{{{NS['table']}}}number-columns-repeated") or 1)
                value = cell.get(f"{{{NS['office']}}}value")
                text = _cell_text(cell)
                item = value if value is not None else text
                cells.extend(["" if item is None else str(item)] * min(rep, 30))
            if any(c.strip() for c in cells):
                out.append(cells)
        return out
    raise ValueError(f"ODS sheet {name!r} not found in {path}")


def _obs(
    *,
    start: str,
    end: str,
    code: str,
    label: str,
    value: float,
    unit: str,
    **notes: object,
) -> Observation:
    return Observation(
        indicator_id=INDICATOR_ID,
        period_start=start,
        period_end=end,
        geography_code=code,
        geography_label=label,
        value=value,
        unit=unit,
        observation_status="final",
        source_version=SOURCE_VERSION,
        notes=notes_line(definition="equality_act_frs", survey="FRS", **notes),
    )


def parse_4_1(rows: list[list[str]]) -> list[Observation]:
    header_i = next(i for i, r in enumerate(rows) if r and r[0].startswith("Year"))
    out: list[Observation] = []
    bands = (
        (1, "all", "all people"),
        (3, "working_age", "working-age adults"),
        (5, "state_pension_age", "State Pension age adults"),
        (7, "children", "children"),
    )
    for row in rows[header_i + 1 :]:
        if not row or not row[0] or not row[0][0].isdigit():
            continue
        start, end = fye_period(row[0])
        for col, band, band_label in bands:
            value, flag = to_number(row[col] if col < len(row) else None)
            if flag or value is None:
                continue
            out.append(
                _obs(
                    start=start,
                    end=end,
                    code="K02000001",
                    label="United Kingdom",
                    value=value,
                    unit=UNIT_PCT,
                    series="disability prevalence by age group",
                    table="4.1",
                    band=band,
                    band_label=band_label,
                    sex="all",
                    geo_level="country",
                    pandemic_note="reduced sample" if "Note 12" in row[0] else "",
                )
            )
    return out


def parse_4_2(rows_a: list[list[str]], rows_b: list[list[str]]) -> list[Observation]:
    out: list[Observation] = []
    # 4.2a millions
    header_i = next(i for i, r in enumerate(rows_a) if r and r[0].startswith("Year"))
    for row in rows_a[header_i + 1 :]:
        if not row or not row[0] or not row[0][0].isdigit():
            continue
        start, end = fye_period(row[0])
        for col, sex in ((1, "all"), (2, "male"), (3, "female")):
            value, flag = to_number(row[col] if col < len(row) else None)
            if flag or value is None:
                continue
            out.append(
                _obs(
                    start=start,
                    end=end,
                    code="K02000001",
                    label="United Kingdom",
                    value=value,
                    unit=UNIT_MILLION,
                    series="disabled people by sex",
                    table="4.2a",
                    sex=sex,
                    geo_level="country",
                    pandemic_note="reduced sample" if "Note 12" in row[0] else "",
                )
            )
    # 4.2b percent
    header_i = next(i for i, r in enumerate(rows_b) if r and r[0].startswith("Year"))
    for row in rows_b[header_i + 1 :]:
        if not row or not row[0] or not row[0][0].isdigit():
            continue
        start, end = fye_period(row[0])
        for col, sex in ((1, "all"), (2, "male"), (3, "female")):
            value, flag = to_number(row[col] if col < len(row) else None)
            if flag or value is None:
                continue
            out.append(
                _obs(
                    start=start,
                    end=end,
                    code="K02000001",
                    label="United Kingdom",
                    value=value,
                    unit=UNIT_PCT,
                    series="disability prevalence by sex",
                    table="4.2b",
                    sex=sex,
                    geo_level="country",
                    pandemic_note="reduced sample" if "Note 12" in row[0] else "",
                )
            )
    return out


def parse_4_4(rows: list[list[str]]) -> list[Observation]:
    out: list[Observation] = []
    start, end = "2024-04-01", "2025-03-31"
    for row in rows:
        if not row or row[0] not in GEO_CODES:
            continue
        code, label, level = GEO_CODES[row[0]]
        millions, m_flag = to_number(row[1] if len(row) > 1 else None)
        pct, p_flag = to_number(row[2] if len(row) > 2 else None)
        if not m_flag and millions is not None:
            out.append(
                _obs(
                    start=start,
                    end=end,
                    code=code,
                    label=label,
                    value=millions,
                    unit=UNIT_MILLION,
                    series="disabled people by region",
                    table="4.4",
                    sex="all",
                    geo_level=level,
                )
            )
        if not p_flag and pct is not None:
            out.append(
                _obs(
                    start=start,
                    end=end,
                    code=code,
                    label=label,
                    value=pct,
                    unit=UNIT_PCT,
                    series="disability prevalence by region",
                    table="4.4",
                    sex="all",
                    geo_level=level,
                )
            )
    return out


def _impairment_slug(raw: str) -> str:
    text = " ".join(raw.replace("\n", " ").split()).lower()
    text = text.split("[")[0].strip()
    return (
        text.replace("/", "_")
        .replace(" ", "_")
        .replace("-", "_")
        .replace("__", "_")
    )


def _impairment_label(raw: str) -> str:
    return " ".join(raw.replace("\n", " ").split()).split("[")[0].strip()


def parse_4_5(rows_a: list[list[str]], rows_b: list[list[str]]) -> list[Observation]:
    """Impairment types among disabled people (overlapping — never sum)."""
    out: list[Observation] = []
    year_cols = (
        (1, "2022/23", "2022-04-01", "2023-03-31"),
        (2, "2023/24", "2023-04-01", "2024-03-31"),
        (3, "2024/25", "2024-04-01", "2025-03-31"),
    )
    for row in rows_a:
        if not row or not row[0] or row[0].startswith("Impairment") or row[0].startswith("Sample"):
            continue
        if row[0][0].isdigit() or row[0] in {"", "Year"}:
            continue
        slug = _impairment_slug(row[0])
        label = _impairment_label(row[0])
        if slug in {"", "impairment_type"}:
            continue
        for col, _year, start, end in year_cols:
            value, flag = to_number(row[col] if col < len(row) else None)
            if flag or value is None:
                continue
            out.append(
                _obs(
                    start=start,
                    end=end,
                    code="K02000001",
                    label="United Kingdom",
                    value=value,
                    unit=UNIT_MILLION,
                    series="disabled people by impairment type",
                    table="4.5a",
                    impairment=slug,
                    impairment_label=label,
                    sex="all",
                    geo_level="country",
                    overlap="types may sum to over 100 percent of disabled people",
                )
            )
    for row in rows_b:
        if not row or not row[0] or row[0].startswith("Impairment") or row[0].startswith("Sample"):
            continue
        if row[0][0].isdigit() or row[0] in {"", "Year"}:
            continue
        slug = _impairment_slug(row[0])
        label = _impairment_label(row[0])
        if slug in {"", "impairment_type"}:
            continue
        for col, _year, start, end in year_cols:
            value, flag = to_number(row[col] if col < len(row) else None)
            if flag or value is None:
                continue
            out.append(
                _obs(
                    start=start,
                    end=end,
                    code="K02000001",
                    label="United Kingdom",
                    value=value,
                    unit="percent of disabled people (survey, overlapping)",
                    series="impairment type share among disabled people",
                    table="4.5b",
                    impairment=slug,
                    impairment_label=label,
                    sex="all",
                    geo_level="country",
                    overlap="types may sum to over 100 percent of disabled people",
                )
            )
    return out


def parse_4_6(rows: list[list[str]]) -> list[Observation]:
    """Impairment types by age group, latest year only (overlapping)."""
    out: list[Observation] = []
    start, end = "2024-04-01", "2025-03-31"
    bands = (
        (1, "all", "all disabled people"),
        (2, "children", "children"),
        (3, "working_age", "working-age adults"),
        (4, "state_pension_age", "State Pension age adults"),
    )
    for row in rows:
        if not row or not row[0] or row[0].startswith("Impairment") or row[0].startswith("Sample"):
            continue
        slug = _impairment_slug(row[0])
        label = _impairment_label(row[0])
        if slug in {"", "impairment_type"}:
            continue
        for col, band, band_label in bands:
            value, flag = to_number(row[col] if col < len(row) else None)
            if flag or value is None:
                continue
            out.append(
                _obs(
                    start=start,
                    end=end,
                    code="K02000001",
                    label="United Kingdom",
                    value=value,
                    unit="percent of disabled people (survey, overlapping)",
                    series="impairment type share by age group",
                    table="4.6",
                    impairment=slug,
                    impairment_label=label,
                    band=band,
                    band_label=band_label,
                    sex="all",
                    geo_level="country",
                    overlap="types may sum to over 100 percent of disabled people",
                )
            )
    return out


def parse(path: Path) -> list[Observation]:
    out = []
    out.extend(parse_4_1(read_ods_table(path, "4_1")))
    out.extend(parse_4_2(read_ods_table(path, "4_2a"), read_ods_table(path, "4_2b")))
    out.extend(parse_4_4(read_ods_table(path, "4_4")))
    out.extend(parse_4_5(read_ods_table(path, "4_5a"), read_ods_table(path, "4_5b")))
    out.extend(parse_4_6(read_ods_table(path, "4_6")))
    require(out, INDICATOR_ID)
    # Bulletin / table 4.1: UK all-people 25% in 2024/25.
    hit = next(
        o
        for o in out
        if o.period_end.startswith("2025")
        and o.unit == UNIT_PCT
        and "table=4.1" in o.notes
        and "band=all" in o.notes
    )
    if hit.value != 25.0:
        raise ValueError(f"UK 2024/25 prevalence {hit.value} != 25")
    out.sort(key=lambda o: (o.period_start, o.geography_code, o.unit, o.notes))
    return out


class DisabilityPrevalenceUkConnector(HealthPinConnector):
    pins = (PIN,)

    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=60.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Disability prevalence (Family Resources Survey, UK)",
            sector="people-society",
            publisher="Department for Work and Pensions (DWP)",
            source_url=SOURCE_LANDING,
            series_id="Family Resources Survey 2024 to 2025, disability chapter",
            geography="United Kingdom, GB, four nations and English regions as published",
            frequency="annual",
            unit=f"{UNIT_PCT}; {UNIT_MILLION}",
            definition=(
                "Share and number of people classified as disabled under the "
                "Equality Act 2010 core definition used by the Family Resources "
                "Survey: a long-standing illness, disability or impairment that "
                "causes substantial difficulty with day-to-day activities. Survey "
                "estimates for private households in the United Kingdom."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.disability_prevalence_uk",
            curated_path="curated/observations.csv",
            update_cadence="annual",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "Read ODS tables 4.1, 4.2a, 4.2b, 4.4, 4.5a, 4.5b and 4.6. Store "
                "published percentages, million-person counts and overlapping "
                "impairment-type shares. DWP 'East' is stored as East of England "
                "(E12000006). No age-standardisation. Benefit-unit tables are not "
                "stored."
            ),
            caveats=(
                "Not age-standardised. Not Census TS038 (England and Wales, "
                "two-stage Equality Act question on Census Day). Do not plot FRS "
                "against Census disability rates. 2020/21 has a reduced sample "
                "(note 12). Region rates for one year are not a time series. "
                "Impairment types (4.5–4.6) overlap — never sum them into "
                "'people with a condition'."
            ),
            revision_notes=(
                f"Pinned ODS from GOV.UK assets, released {OFFICIAL_RELEASE}. "
                "Extended 2026-12-15 to store impairment types 4.5a/4.5b/4.6. "
                "2026-12-16: map DWP 'East' to East of England (was dropped)."
            ),
            related_indicator_ids=["census-disability-ew"],
            decisions=[
                "FRS Equality Act survey definition, UK scope.",
                "Store 4.1, 4.2a, 4.2b, 4.4, 4.5a, 4.5b and 4.6.",
                "Impairment shares among disabled people; never sum types.",
            ],
            status_note="Ready — impairment types added 2026-12-15.",
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        return parse(self.data_root / PIN.raw_path)

    def write_register(self, evidence: Sequence[RawEvidence]) -> Path:
        return write_source_register(
            self.data_root / "source_register.csv",
            publisher="Department for Work and Pensions",
            licence="Open Government Licence v3.0",
            evidence=evidence,
            infos=(
                SourceInfo(
                    PIN.raw_path,
                    "dwp-frs-disability-2024-25",
                    "FRS disability chapter ODS",
                    SOURCE_LANDING,
                ),
            ),
        )


def main() -> None:
    connector = DisabilityPrevalenceUkConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)
    connector.write_register(evidence)
    print(f"observations: {len(observations)}")
    for item in evidence:
        print(f"checksum {item.path} {item.checksum_sha256}")


if __name__ == "__main__":
    main()
