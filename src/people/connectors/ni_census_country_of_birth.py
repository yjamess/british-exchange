"""NISRA Census 2021 MS-A16 — country of birth (Northern Ireland stocks).

Approach (plain language):
1. Pin the published MS-A16 Excel from NISRA.
2. Read Northern Ireland and Local Government District count tables.
3. Emit stock observations for published groups plus derived
   ``uk_born`` and ``non_uk_born``.

Census Day 2021 stocks — separate from England & Wales TS004 and from
Scotland Census 2022. Never smash into a UK total without labels.

Run::

    uv run python -m people.connectors.ni_census_country_of_birth
"""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Sequence

from openpyxl import load_workbook

from britain_exchange.checksum import sha256_file
from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

INDICATOR_ID = "ni-census-country-of-birth"
UNIT = "persons (usual residents)"
SOURCE_LANDING = (
    "https://www.nisra.gov.uk/publications/"
    "census-2021-main-statistics-demography-tables-country-birth"
)
PINNED_URL = (
    "https://www.nisra.gov.uk/system/files/statistics/census-2021-ms-a16.xlsx"
)
PINNED_RAW = "raw/2026-12-01/census-2021-ms-a16.xlsx"
OFFICIAL_RELEASE_DATE = "2022-09-22"
SOURCE_VERSION = "Census 2021 MS-A16 (NISRA)"
EXPECTED_CHECKSUM = (
    "5da7d30e1f8ca8c3580e49fb285ee28b6531bf4515701541b06d2098d4d30945"
)
PERIOD_START = "2021-03-21"
PERIOD_END = "2021-03-21"
NOTION_URL = "https://app.notion.com/42965471768581adb72af951fcd89ac2"

# Column index → kind (row 9 headers on NI / LGD sheets)
COL_KINDS: tuple[tuple[int, str], ...] = (
    (2, "total"),
    (3, "ni_born"),
    (4, "england_born"),
    (5, "scotland_born"),
    (6, "wales_born"),
    (7, "ireland"),
    (8, "eu_other"),
    (9, "europe_non_eu"),
    (10, "africa"),
    (11, "middle_east_and_asia"),
    (12, "americas_caribbean"),
    (13, "south_america"),
    (14, "antarctica_oceania_other"),
)

MEMBERS: tuple[tuple[str, str], ...] = (
    ("NI", "country"),
    ("LGD", "la"),
)


def _notes(*, kind: str, geo_level: str) -> str:
    return (
        f"series=MS-A16; kind={kind}; geo_level={geo_level}; "
        "boundary_version=census2021; measure_type=stock; "
        "census_day=2021-03-21; nation=northern_ireland"
    )


def _cell(raw: object) -> float | None:
    if raw is None or raw == "":
        return None
    return float(raw)


def parse_ms_a16(path: Path) -> list[Observation]:
    wb = load_workbook(path, data_only=True, read_only=True)
    observations: list[Observation] = []
    try:
        for sheet, want_level in MEMBERS:
            ws = wb[sheet]
            in_counts = False
            for row in ws.iter_rows(min_row=1, values_only=True):
                if not row or row[0] is None:
                    continue
                label0 = str(row[0]).strip()
                if label0.startswith("MS-A16a:"):
                    in_counts = True
                    continue
                if label0.startswith("MS-A16b:"):
                    break
                if not in_counts:
                    continue
                if label0 == "Geography":
                    continue
                code = str(row[1]).strip() if row[1] is not None else ""
                if not code:
                    continue
                label = label0
                values: dict[str, float | None] = {}
                for idx, kind in COL_KINDS:
                    values[kind] = _cell(row[idx] if idx < len(row) else None)
                total = values["total"]
                uk_parts = [
                    values["ni_born"],
                    values["england_born"],
                    values["scotland_born"],
                    values["wales_born"],
                ]
                if total is not None and all(v is not None for v in uk_parts):
                    uk = sum(uk_parts)  # type: ignore[arg-type]
                    values["uk_born"] = uk
                    values["non_uk_born"] = total - uk
                for kind, value in values.items():
                    if value is None:
                        continue
                    observations.append(
                        Observation(
                            indicator_id=INDICATOR_ID,
                            period_start=PERIOD_START,
                            period_end=PERIOD_END,
                            geography_code=code,
                            geography_label=label,
                            value=value,
                            unit=UNIT,
                            observation_status="final",
                            source_version=SOURCE_VERSION,
                            notes=_notes(kind=kind, geo_level=want_level),
                        )
                    )
    finally:
        wb.close()
    if not observations:
        raise ValueError("No NI Census MS-A16 observations parsed")
    observations.sort(key=lambda o: (o.geography_code, o.notes, o.period_end))
    return observations


class NiCensusCountryOfBirthConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(
            data_root or (PEOPLE_DATA / INDICATOR_ID),
            timeout_s=120.0,
        )

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Census country of birth (Northern Ireland)",
            sector="people-society",
            publisher="Northern Ireland Statistics and Research Agency",
            source_url=SOURCE_LANDING,
            series_id="MS-A16 Census 2021",
            geography="Northern Ireland (country + 11 LGDs)",
            frequency="census",
            unit=UNIT,
            definition=(
                "Usual residents of Northern Ireland on Census Day 2021 by "
                "country of birth (MS-A16 basic detail). Includes derived "
                "uk_born and non_uk_born. Stocks, not LTIM flows. Separate "
                "from England & Wales TS004 and Scotland Census 2022."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.ni_census_country_of_birth",
            curated_path="curated/observations.csv",
            update_cadence="decennial (Census)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL or None,
            transformations=(
                "Parse MS-A16a count tables on NI and LGD sheets. "
                "uk_born = NI+England+Scotland+Wales; non_uk_born = total − "
                "uk_born. nation=northern_ireland in notes."
            ),
            caveats=(
                "Northern Ireland only — do not add to E&W or Scotland stocks "
                "for a UK total without labelling separate census years and "
                "producers. Country of birth ≠ nationality ≠ passport."
            ),
            revision_notes=(
                f"Pinned MS-A16 xlsx; phase 1 demography release "
                f"{OFFICIAL_RELEASE_DATE} (tables later updated for settlement/"
                f"ward)."
            ),
            related_indicator_ids=[
                "census-country-of-birth",
                "scotland-census-country-of-birth",
            ],
            status_note=f"Landing: {SOURCE_LANDING}",
        )

    def ensure_pins(self) -> list[RawEvidence]:
        path = self.data_root / PINNED_RAW
        if path.is_file():
            digest = sha256_file(path)
            if digest != EXPECTED_CHECKSUM:
                raise RuntimeError(
                    f"Checksum mismatch for {path}: expected "
                    f"{EXPECTED_CHECKSUM}, got {digest}"
                )
            return [
                RawEvidence(
                    path=PINNED_RAW,
                    retrieved_at=datetime.now(timezone.utc).isoformat(),
                    checksum_sha256=digest,
                    content_type=(
                        "application/vnd.openxmlformats-officedocument."
                        "spreadsheetml.sheet"
                    ),
                    official_release_date=OFFICIAL_RELEASE_DATE,
                    source_url=PINNED_URL,
                )
            ]
        result = self.fetch_url(
            PINNED_URL,
            PINNED_RAW,
            official_release_date=OFFICIAL_RELEASE_DATE,
        )
        digest = sha256_file(result.path)
        if digest != EXPECTED_CHECKSUM:
            raise RuntimeError(
                f"Downloaded checksum {digest} != expected {EXPECTED_CHECKSUM}"
            )
        return [result.evidence]

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_ms_a16(self.data_root / PINNED_RAW)


def main() -> None:
    connector = NiCensusCountryOfBirthConnector()
    evidence = connector.ensure_pins()
    observations = connector.transform(evidence)
    connector.write_hand_off(evidence, observations)

    by_key = {
        (o.geography_code, o.notes.split("kind=")[1].split(";")[0]): o
        for o in observations
    }
    total = by_key[("N92000002", "total")].value
    uk = by_key[("N92000002", "uk_born")].value
    non = by_key[("N92000002", "non_uk_born")].value
    if None in (total, uk, non):
        raise SystemExit("Missing NI totals")
    if abs(total - 1_903_173.0) > 0.5:
        raise SystemExit(f"NI total {total} ≠ 1903173")
    if abs(non - 164_640.0) > 0.5:
        raise SystemExit(f"NI non-UK {non} ≠ 164640")
    print(f"observations: {len(observations)}")
    print(f"NI non-UK born: {non:,.0f} ({100 * non / total:.1f}%)")
    print(f"checksum={evidence[0].checksum_sha256}")


if __name__ == "__main__":
    main()
