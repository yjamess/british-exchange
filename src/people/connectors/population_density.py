"""ONS MYE5 population density (people per sq km) — separate Domain 01 pin.

Approach (plain language):
1. Pin the ONS UK mid-year tables workbook (mid-2025 edition).
2. Read sheet MYE5 — official density and land area (SAM, excl. inland water).
3. Emit one observation per geography × mid-year for the density figure.
4. Keep ONS rounded density as the value; store unrounded area in notes.
5. Never invent density from Exchange map polygons.

Source landing:
https://www.ons.gov.uk/.../populationestimatesforukenglandandwalesscotlandandnorthernireland
"""

from __future__ import annotations

import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Sequence

from openpyxl import load_workbook

from britain_exchange.checksum import sha256_file
from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

INDICATOR_ID = "population-density"
UNIT = "people per sq km"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/"
    "populationestimates/datasets/"
    "populationestimatesforukenglandandwalesscotlandandnorthernireland"
)
MYE25_URL = (
    "https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/"
    "populationandmigration/populationestimates/datasets/"
    "populationestimatesforukenglandandwalesscotlandandnorthernireland/"
    "mid2025/mye25tablesuk.xlsx"
)
OFFICIAL_RELEASE = "2026-10-01"
PINNED_REL = "raw/2026-12-01/mye25tablesuk.xlsx"
# Publisher note: subnational boundaries as of April 2024; Barnsley/Sheffield
# still predecessor codes (not LAD25 E08000038/39).
BOUNDARY_VERSION = "LAD24"


def _year_from_density_header(header: str) -> int | None:
    """Parse '2025 people per sq. km' → 2025."""
    match = re.match(r"^(\d{4})\s+people per sq\.?\s*km$", str(header).strip(), re.I)
    return int(match.group(1)) if match else None


def parse_mye5_density(path: Path) -> list[Observation]:
    """Turn MYE5 into curated density observations (official rounded values)."""
    wb = load_workbook(path, read_only=True, data_only=True)
    try:
        ws = wb["MYE5"]
        header_row: tuple | None = None
        header_i = 0
        for i, row in enumerate(ws.iter_rows(values_only=True), start=1):
            if row and row[0] == "Code":
                header_row = row
                header_i = i
                break
        if header_row is None:
            raise ValueError("MYE5: Code header not found")

        dens_cols: list[tuple[int, int]] = []
        for idx, cell in enumerate(header_row):
            year = _year_from_density_header(cell) if cell else None
            if year is not None:
                dens_cols.append((idx, year))
        if not dens_cols:
            raise ValueError("MYE5: no density year columns found")

        observations: list[Observation] = []
        for row in ws.iter_rows(min_row=header_i + 1, values_only=True):
            if not row or not row[0]:
                continue
            code = str(row[0]).strip()
            if not re.match(r"^[A-Z]\d{8}$", code):
                continue
            raw_label = str(row[1]).strip() if row[1] else code
            # ONS prints countries in ALL CAPS; title-case those only.
            label = raw_label.title() if raw_label.isupper() else raw_label
            geo_level = str(row[2]).strip() if row[2] else ""
            area = row[3]
            area_note = ""
            if isinstance(area, (int, float)):
                area_note = f"area_sq_km={area:.4f}"
            elif area not in (None, ""):
                area_note = f"area_sq_km={area}"

            for col_idx, year in dens_cols:
                raw = row[col_idx] if col_idx < len(row) else None
                if raw in (None, "", "No data"):
                    continue
                dens = float(raw)
                notes_parts = [
                    f"series=MYE5",
                    f"boundary_version={BOUNDARY_VERSION}",
                    f"geography_level={geo_level}",
                    "measurement_type=estimate",
                    "usually_resident=true",
                    "land_area=SAM_excl_inland_water",
                ]
                if area_note:
                    notes_parts.append(area_note)
                # Mid-2025 MYE family is provisional until ONS revises (same as UKPOP / MYEB).
                status = "provisional" if year >= 2025 else "final"
                observations.append(
                    Observation(
                        indicator_id=INDICATOR_ID,
                        period_start=f"{year:04d}-06-30",
                        period_end=f"{year:04d}-06-30",
                        geography_code=code,
                        geography_label=label,
                        value=dens,
                        unit=UNIT,
                        observation_status=status,
                        source_version="ONS MYE5 mid-2025 UK tables",
                        notes="; ".join(notes_parts),
                    )
                )
        observations.sort(key=lambda o: (o.geography_code, o.period_start))
        if not observations:
            raise ValueError("MYE5: no density observations parsed")
        return observations
    finally:
        wb.close()


class PopulationDensityConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID))

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Population density",
            sector="people-society",
            publisher="ONS",
            source_url=SOURCE_LANDING,
            series_id="MYE5",
            geography="UK nations, regions, local authorities (GSS)",
            frequency="annual",
            unit=UNIT,
            definition=(
                "Mid-year usually resident population divided by land area "
                "(Standard Area Measurements, excluding inland water), as "
                "published by ONS in MYE5. Value is people per square kilometre."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.population_density",
            curated_path="curated/observations.csv",
            update_cadence="annual (mid-year estimates)",
            raw_evidence=list(evidence),
            transformations=(
                "Read MYE5 density columns only; keep ONS rounded people/sq km; "
                "store unrounded Area (sq km) in notes as area_sq_km=."
            ),
            caveats=(
                "Density is official MYE5, not derived from Exchange map polygons. "
                "ONS rounds density and displayed area to integers in the sheet "
                "presentation; density columns are used as published. Land area "
                "SAM vintage: January 2025 for England, Wales and Scotland (NI "
                "uses NISRA/OSNI estimate). Subnational boundaries as of April "
                "2024; Barnsley/Sheffield still E08000016/E08000019 — LAD25 codes "
                "E08000038/E08000039 unavailable until ONS re-pins. Do not invent "
                "LAD25 density."
            ),
            revision_notes=f"Pinned mid-2025 UK tables released {OFFICIAL_RELEASE}.",
            related_indicator_ids=["subnational-population-estimate"],
            notion_registry_url="https://app.notion.com/p/42965471768581f4a19bd01e8f6f51cf",
        )

    def evidence_from_pinned_raw(self) -> list[RawEvidence]:
        path = self.data_root / PINNED_REL
        if not path.is_file():
            raise FileNotFoundError(path)
        return [
            RawEvidence(
                path=PINNED_REL,
                retrieved_at=datetime.now(timezone.utc).isoformat(),
                checksum_sha256=sha256_file(path),
                content_type=(
                    "application/vnd.openxmlformats-officedocument."
                    "spreadsheetml.sheet"
                ),
                official_release_date=OFFICIAL_RELEASE,
                http_status=200,
                source_url=MYE25_URL,
            )
        ]

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires MYE5 RawEvidence")
        return parse_mye5_density(self.data_root / evidence[0].path)


def main() -> None:
    connector = PopulationDensityConnector()
    evidence = connector.evidence_from_pinned_raw()
    observations = connector.transform(evidence)
    manifest_path, curated_path = connector.write_hand_off(evidence, observations)
    print(f"indicator_id: {connector.indicator_id}")
    for ev in evidence:
        print(f"raw: {ev.path} sha256={ev.checksum_sha256}")
    print(f"observations: {len(observations)}")
    print(f"manifest: {manifest_path}")
    print(f"curated: {curated_path}")
    # Spot checks for Gate 1
    by = {(o.geography_code, o.period_start[:4]): o for o in observations}
    for key in (("K02000001", "2025"), ("E08000016", "2025"), ("E09000001", "2025")):
        o = by.get(key)
        if o:
            print(f"spot {key[0]} mid-{key[1]}: {o.value} {o.unit}")


if __name__ == "__main__":
    main()
