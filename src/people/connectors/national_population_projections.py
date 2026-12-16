"""ONS 2024-based national population projections (UK totals by variant).

Approach (plain language):
1. Pin the ONS Z1 UK machine-readable zip (2024-based).
2. For each selected variant workbook, read Population_in_age_groups
   Persons rows and sum to a UK total for every mid-year.
3. Emit observations with measurement_type=projection and scenario=<code>.
4. Projections are not forecasts — Notes must say so.

Source: https://www.ons.gov.uk/.../z1zippedpopulationprojectionsdatafilesuk
"""

from __future__ import annotations

import shutil
import tempfile
import zipfile
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Sequence

import openpyxl

from britain_exchange.checksum import sha256_file
from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation, ObservationStatus
from britain_exchange.paths import PEOPLE_DATA

INDICATOR_ID = "national-population-projections"
UNIT = "persons (projected mid-year)"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/"
    "populationprojections/datasets/z1zippedpopulationprojectionsdatafilesuk"
)
ZIP_URL = (
    "https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/"
    "populationandmigration/populationprojections/datasets/"
    "z1zippedpopulationprojectionsdatafilesuk/2024based/uk1.zip"
)
OFFICIAL_RELEASE = "2026-04-28"
BASE_YEAR = 2024
UK_CODE = "K02000001"
UK_LABEL = "United Kingdom"

# Variant code → (workbook stem inside zip, public label)
VARIANTS: dict[str, tuple[str, str]] = {
    "principal": ("uk_ppp_machine_readable.xlsx", "Principal"),
    "high_fertility": ("uk_hpp_machine_readable.xlsx", "High fertility"),
    "low_fertility": ("uk_lpp_machine_readable.xlsx", "Low fertility"),
    "high_migration": ("uk_pph_machine_readable.xlsx", "High migration"),
    "low_migration": ("uk_ppl_machine_readable.xlsx", "Low migration"),
    "high_population": ("uk_hhh_machine_readable.xlsx", "High population"),
    "low_population": ("uk_lll_machine_readable.xlsx", "Low population"),
}


def parse_variant_totals(workbook: Path, *, scenario: str, label: str) -> list[Observation]:
    """Sum Persons age-group rows to UK totals for one variant workbook."""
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

        version = f"ONS NPP 2024-based {scenario}"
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
                    geography_code=UK_CODE,
                    geography_label=UK_LABEL,
                    value=persons,
                    unit=UNIT,
                    observation_status="final",
                    source_version=version,
                    notes=(
                        f"series=NPP-2024; boundary_version=CTRY; geography_level=uk; "
                        f"sex=all; age=all; measurement_type=projection; "
                        f"kind={scenario}; scenario={scenario}; scenario_label={label}; "
                        f"base_year={BASE_YEAR}; "
                        "not_a_forecast=true; observed_history=false"
                    ),
                )
            )
        if not observations:
            raise ValueError(f"{workbook.name}: no projection totals")
        return observations
    finally:
        wb.close()


def parse_npp_zip(zip_path: Path) -> list[Observation]:
    """Extract selected variants from uk1.zip and parse UK totals."""
    observations: list[Observation] = []
    with zipfile.ZipFile(zip_path) as zf, tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)
        names = set(zf.namelist())
        for scenario, (filename, label) in VARIANTS.items():
            if filename not in names:
                raise FileNotFoundError(f"{filename} missing from {zip_path.name}")
            target = tmp_path / filename
            with zf.open(filename) as src, target.open("wb") as dest:
                shutil.copyfileobj(src, dest)
            observations.extend(
                parse_variant_totals(target, scenario=scenario, label=label)
            )
    observations.sort(key=lambda o: (o.notes, o.period_start))
    return observations


class NationalPopulationProjectionsConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID))

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="National population projections",
            sector="people-society",
            publisher="ONS",
            source_url=SOURCE_LANDING,
            series_id="NPP 2024-based (Z1 UK)",
            geography="United Kingdom (K02000001)",
            frequency="annual",
            unit=UNIT,
            definition=(
                "2024-based national population projections for the UK usually "
                "resident population: principal and selected variant totals "
                "(fertility, migration, population) from ONS Z1 machine-readable "
                "files. Conditional scenarios — not forecasts."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.national_population_projections",
            curated_path="curated/observations.csv",
            update_cadence="every ~2 years (NPP cycle)",
            raw_evidence=list(evidence),
            notion_registry_url="https://app.notion.com/41c6547176858124b3c9dbc293528ee3",
            transformations=(
                "For each variant workbook: Population_in_age_groups Persons rows "
                "summed across age bands → one UK total per mid-year 2024–2124."
            ),
            caveats=(
                "Projections are not forecasts and do not predict policy change. "
                "Uncertainty grows with the horizon. Never plot as continuous "
                "observed history on Changing Population. UK only in this pin — "
                "nation Z2–Z6 files are separate. Base year mid-2024; later MYE "
                "revisions are not auto-applied."
            ),
            revision_notes=f"Pinned Z1 UK 2024-based release {OFFICIAL_RELEASE}.",
            related_indicator_ids=[
                "uk-population-estimate",
                "population-by-uk-nation",
                "total-fertility-rate-england-wales",
            ],
        )

    def fetch_latest(self, *, retrieved_on: date | None = None) -> RawEvidence:
        day = retrieved_on or datetime.now(timezone.utc).date()
        relative = f"raw/{day.isoformat()}/uk1.zip"
        return self.fetch_url(
            ZIP_URL, relative, official_release_date=OFFICIAL_RELEASE
        ).evidence

    def evidence_from_pinned_raw(self, relative: str) -> RawEvidence:
        path = self.data_root / relative
        if not path.is_file():
            raise FileNotFoundError(path)
        return RawEvidence(
            path=relative,
            retrieved_at=datetime.now(timezone.utc).isoformat(),
            checksum_sha256=sha256_file(path),
            content_type="application/zip",
            official_release_date=OFFICIAL_RELEASE,
            http_status=200,
            source_url=ZIP_URL,
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_npp_zip(self.data_root / evidence[0].path)


def main() -> None:
    connector = NationalPopulationProjectionsConnector()
    pin_rel = "raw/2026-11-29/uk1.zip"
    pin_path = connector.data_root / pin_rel
    staging = Path("/tmp/bx-npp/uk1.zip")
    if staging.is_file() and not pin_path.is_file():
        pin_path.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(staging, pin_path)
        evidence = connector.evidence_from_pinned_raw(pin_rel)
    elif pin_path.is_file():
        evidence = connector.evidence_from_pinned_raw(pin_rel)
    else:
        evidence = connector.fetch_latest()
    observations = connector.transform([evidence])
    connector.write_hand_off([evidence], observations)

    principal = [
        o
        for o in observations
        if "scenario=principal;" in o.notes
    ]
    print(f"rows={len(observations)} principal={len(principal)}")
    for year in (2024, 2025, 2030, 2050, 2070):
        row = next((o for o in principal if o.period_start.startswith(str(year))), None)
        if row and row.value is not None:
            print(f"  principal mid-{year}: {row.value:,.0f}")


if __name__ == "__main__":
    main()
