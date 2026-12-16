"""ONS 2024-based national population projections by UK nation.

Approach (plain language):
1. Pin ONS Z3–Z6 machine-readable zips (England, Wales, Scotland, NI).
2. For the same seven variants as the UK Z1 pin, sum Persons age-group
   rows to a nation total for each mid-year.
3. Emit observations with measurement_type=projection, scenario=<code>,
   and the correct nation geography_code.
4. Never invent a UK total by summing nations — UK stays on Z1.

Sources:
- Z3 England en1.zip
- Z4 Wales wa2.zip
- Z5 Scotland sc1.zip
- Z6 Northern Ireland ni1.zip
"""

from __future__ import annotations

import shutil
import tempfile
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Sequence

import openpyxl

from britain_exchange.checksum import sha256_file
from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA

INDICATOR_ID = "population-projections-by-uk-nation"
UNIT = "persons (projected mid-year)"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/"
    "populationprojections"
)
OFFICIAL_RELEASE = "2026-04-28"
BASE_YEAR = 2024

# Same seven scenarios as UK Z1 Futures pin.
VARIANTS: dict[str, tuple[str, str]] = {
    "principal": ("ppp", "Principal"),
    "high_fertility": ("hpp", "High fertility"),
    "low_fertility": ("lpp", "Low fertility"),
    "high_migration": ("pph", "High migration"),
    "low_migration": ("ppl", "Low migration"),
    "high_population": ("hhh", "High population"),
    "low_population": ("lll", "Low population"),
}

NATIONS: dict[str, dict[str, str]] = {
    "england": {
        "code": "E92000001",
        "label": "England",
        "prefix": "en",
        "zip_rel": "raw/2026-12-01/en1.zip",
        "zip_url": (
            "https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/"
            "populationandmigration/populationprojections/datasets/"
            "z3zippedpopulationprojectionsdatafilesengland/2024based/en1.zip"
        ),
        "product": "Z3",
    },
    "wales": {
        "code": "W92000004",
        "label": "Wales",
        "prefix": "wa",
        "zip_rel": "raw/2026-12-01/wa2.zip",
        "zip_url": (
            "https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/"
            "populationandmigration/populationprojections/datasets/"
            "z4zippedpopulationprojectionsdatafileswales/2024based/wa2.zip"
        ),
        "product": "Z4",
    },
    "scotland": {
        "code": "S92000003",
        "label": "Scotland",
        "prefix": "sc",
        "zip_rel": "raw/2026-12-01/sc1.zip",
        "zip_url": (
            "https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/"
            "populationandmigration/populationprojections/datasets/"
            "z5zippedpopulationprojectionsdatafilesscotland/2024based/sc1.zip"
        ),
        "product": "Z5",
    },
    "northern_ireland": {
        "code": "N92000002",
        "label": "Northern Ireland",
        "prefix": "ni",
        "zip_rel": "raw/2026-12-01/ni1.zip",
        "zip_url": (
            "https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/"
            "populationandmigration/populationprojections/datasets/"
            "z6zippedpopulationprojectionsdatafilesnorthernireland/2024based/ni1.zip"
        ),
        "product": "Z6",
    },
}


def parse_variant_totals(
    workbook: Path,
    *,
    scenario: str,
    label: str,
    geography_code: str,
    geography_label: str,
    product: str,
) -> list[Observation]:
    """Sum Persons age-group rows to one nation total per mid-year."""
    wb = openpyxl.load_workbook(workbook, data_only=True, read_only=True)
    try:
        ws = wb["Population_in_age_groups"]
        header: list[object] | None = None
        for row in ws.iter_rows(min_row=1, max_row=1, values_only=True):
            header = list(row)
            break
        if not header or str(header[0]) != "Sex":
            raise ValueError(f"{workbook.name}: unexpected Population_in_age_groups header")

        year_cols: list[tuple[int, int]] = []
        for i, cell in enumerate(header[2:], start=2):
            try:
                year_cols.append((i, int(str(cell))))
            except (TypeError, ValueError):
                continue
        if not year_cols:
            raise ValueError(f"{workbook.name}: no year columns")

        totals: dict[int, float] = {year: 0.0 for _, year in year_cols}
        for row in ws.iter_rows(min_row=2, values_only=True):
            if not row or row[0] is None:
                break
            if str(row[0]).strip() != "Persons":
                continue
            for col_i, year in year_cols:
                value = row[col_i]
                if isinstance(value, (int, float)):
                    totals[year] += float(value)

        version = f"ONS NPP 2024-based {product} {scenario}"
        observations: list[Observation] = []
        for year in sorted(totals):
            persons = totals[year]
            if persons <= 0:
                continue
            observations.append(
                Observation(
                    indicator_id=INDICATOR_ID,
                    period_start=f"{year:04d}-06-30",
                    period_end=f"{year:04d}-06-30",
                    geography_code=geography_code,
                    geography_label=geography_label,
                    value=persons,
                    unit=UNIT,
                    observation_status="final",
                    source_version=version,
                    notes=(
                        f"series=NPP-2024; product={product}; "
                        f"boundary_version=CTRY; geography_level=nation; "
                        f"sex=all; age=all; measurement_type=projection; "
                        f"kind={scenario}; scenario={scenario}; scenario_label={label}; "
                        f"base_year={BASE_YEAR}; "
                        "not_a_forecast=true; observed_history=false; "
                        "do_not_sum_to_uk=true"
                    ),
                )
            )
        if not observations:
            raise ValueError(f"{workbook.name}: no projection totals")
        return observations
    finally:
        wb.close()


def parse_nation_zip(
    zip_path: Path,
    *,
    prefix: str,
    geography_code: str,
    geography_label: str,
    product: str,
) -> list[Observation]:
    """Parse seven variants from one nation zip."""
    observations: list[Observation] = []
    with zipfile.ZipFile(zip_path) as zf, tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)
        names = set(zf.namelist())
        for scenario, (stem, label) in VARIANTS.items():
            filename = f"{prefix}_{stem}_machine_readable.xlsx"
            if filename not in names:
                raise FileNotFoundError(f"{filename} missing from {zip_path.name}")
            target = tmp_path / filename
            with zf.open(filename) as src, target.open("wb") as dest:
                shutil.copyfileobj(src, dest)
            observations.extend(
                parse_variant_totals(
                    target,
                    scenario=scenario,
                    label=label,
                    geography_code=geography_code,
                    geography_label=geography_label,
                    product=product,
                )
            )
    return observations


class PopulationProjectionsByUkNationConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID))

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Population projections by UK nation",
            sector="people-society",
            publisher="ONS",
            source_url=SOURCE_LANDING,
            series_id="NPP 2024-based (Z3–Z6)",
            geography="England, Wales, Scotland, Northern Ireland",
            frequency="annual",
            unit=UNIT,
            definition=(
                "2024-based national population projections for the four UK "
                "nations: principal and selected variants from ONS Z3–Z6 "
                "machine-readable files. Conditional scenarios — not forecasts. "
                "UK totals remain on national-population-projections (Z1)."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.population_projections_by_uk_nation",
            curated_path="curated/observations.csv",
            update_cadence="every ~2 years (NPP cycle)",
            raw_evidence=list(evidence),
            transformations=(
                "For each nation zip and variant workbook: Population_in_age_groups "
                "Persons rows summed across age bands → one nation total per mid-year."
            ),
            caveats=(
                "Projections are not forecasts. Never sum nations to invent a UK total "
                "(use Z1). Never splice onto observed MYE history. Same seven scenarios "
                "as the UK Futures pin. Wales zip filename is wa2.zip (ONS 2024-based)."
            ),
            revision_notes=f"Pinned Z3–Z6 2024-based release {OFFICIAL_RELEASE}.",
            related_indicator_ids=[
                "national-population-projections",
                "population-by-uk-nation",
                "uk-population-estimate",
            ],
            notion_registry_url="https://app.notion.com/p/429654717685812fbb5eea66e45bd4d1",
        )

    def evidence_from_pinned_raw(self) -> list[RawEvidence]:
        out: list[RawEvidence] = []
        for meta in NATIONS.values():
            path = self.data_root / meta["zip_rel"]
            if not path.is_file():
                raise FileNotFoundError(path)
            out.append(
                RawEvidence(
                    path=meta["zip_rel"],
                    retrieved_at=datetime.now(timezone.utc).isoformat(),
                    checksum_sha256=sha256_file(path),
                    content_type="application/zip",
                    official_release_date=OFFICIAL_RELEASE,
                    http_status=200,
                    source_url=meta["zip_url"],
                )
            )
        return out

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if len(evidence) < 4:
            raise ValueError("transform() requires four nation zip RawEvidence")
        by_name = {e.path: e for e in evidence}
        observations: list[Observation] = []
        for meta in NATIONS.values():
            rel = meta["zip_rel"]
            if rel not in by_name:
                raise FileNotFoundError(f"missing evidence for {rel}")
            observations.extend(
                parse_nation_zip(
                    self.data_root / rel,
                    prefix=meta["prefix"],
                    geography_code=meta["code"],
                    geography_label=meta["label"],
                    product=meta["product"],
                )
            )
        observations.sort(
            key=lambda o: (o.geography_code, o.notes, o.period_start)
        )
        return observations


def main() -> None:
    connector = PopulationProjectionsByUkNationConnector()
    evidence = connector.evidence_from_pinned_raw()
    observations = connector.transform(evidence)
    manifest_path, curated_path = connector.write_hand_off(evidence, observations)
    print(f"indicator_id: {connector.indicator_id}")
    for ev in evidence:
        print(f"raw: {ev.path} sha256={ev.checksum_sha256[:12]}…")
    print(f"observations: {len(observations)}")
    print(f"manifest: {manifest_path}")
    print(f"curated: {curated_path}")

    def principal(code: str, year: int) -> float | None:
        for o in observations:
            if (
                o.geography_code == code
                and o.period_start.startswith(str(year))
                and "scenario=principal;" in o.notes
            ):
                return o.value
        return None

    for code, label in (
        ("E92000001", "England"),
        ("W92000004", "Wales"),
        ("S92000003", "Scotland"),
        ("N92000002", "Northern Ireland"),
    ):
        v = principal(code, 2025)
        print(f"  principal mid-2025 {label}: {v:,.0f}" if v else f"  missing {label}")


if __name__ == "__main__":
    main()
