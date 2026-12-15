"""ONS internal migration region origin–destination matrix (IM2025-T6).

Approach (plain language):
1. Reuse the pinned YE Jun 2025 summary workbook.
2. Read the region square matrix (English regions, Wales, Scotland, NI).
3. Emit one observation per origin→destination pair (skip diagonal blanks).

This is published region OD — not the 60 MB LA×LA pack.

Run::

    uv run python -m people.connectors.internal_migration_region_od
"""

from __future__ import annotations

import shutil
from datetime import datetime, timezone
from pathlib import Path
from typing import Sequence

import yaml
from openpyxl import load_workbook

from britain_exchange.checksum import sha256_file
from britain_exchange.connector import Connector
from britain_exchange.manifest import Manifest, RawEvidence
from britain_exchange.observation import Observation
from britain_exchange.paths import PEOPLE_DATA
from people.connectors.internal_migration_england_wales import (
    EXPECTED_CHECKSUM,
    OFFICIAL_RELEASE_DATE,
    PERIOD_END,
    PERIOD_START,
    PINNED_RAW,
    PINNED_URL,
    SOURCE_LANDING,
    SOURCE_VERSION,
    _cell_float,
)

INDICATOR_ID = "internal-migration-region-od"
UNIT = "persons (internal migration YE)"
NOTION_URL = "https://app.notion.com/429654717685818a9ae4d55f23eb4945"
CONTENT_TYPE = (
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
)

# 12 × 12 cells minus 12 diagonals = 132 directed flows.
EXPECTED_ROWS = 12 * 11

YE_SPOTS: dict[tuple[str, str], float] = {
    ("E12000007", "E12000008"): 88_491.0,  # to London from South East
    ("E12000007", "E12000001"): 9_326.0,  # to London from North East
}

DEST_LABEL_FIX = {
    "Yorkshire and": "Yorkshire and The Humber",
    "Northern": "Northern Ireland",
}


def _notes(*, origin: str, destination: str) -> str:
    return (
        f"series=IM2025-T6; kind=od; origin_code={origin}; "
        f"destination_code={destination}; boundary_version=LAD23; "
        "measure_type=flow"
    )


def _field(notes: str, key: str) -> str:
    prefix = f"{key}="
    for part in notes.split(";"):
        chunk = part.strip()
        if chunk.startswith(prefix):
            return chunk.split("=", 1)[1]
    return ""


def parse_region_od(path: Path) -> list[Observation]:
    wb = load_workbook(path, data_only=True, read_only=True)
    try:
        ws = wb["IM2025-T6"]
        origin_codes: list[str] | None = None
        out: list[Observation] = []
        for row in ws.iter_rows(min_row=9, max_row=30, values_only=True):
            if row and row[0] == "InRegion" and row[1] == "OutRegion":
                origin_codes = [str(c).strip() for c in row[2:14]]
                continue
            if origin_codes is None:
                continue
            if not row or row[1] is None:
                break
            if str(row[0]).strip() == "Total":
                break
            dest_code = str(row[1]).strip()
            dest_label = str(row[0]).strip()
            for prefix, fixed in DEST_LABEL_FIX.items():
                if dest_label.startswith(prefix):
                    dest_label = fixed
                    break
            for j, origin in enumerate(origin_codes):
                raw = row[2 + j]
                if raw is None or raw == "-":
                    continue
                value = _cell_float(raw)
                if value is None:
                    continue
                out.append(
                    Observation(
                        indicator_id=INDICATOR_ID,
                        period_start=PERIOD_START,
                        period_end=PERIOD_END,
                        geography_code=dest_code,
                        geography_label=dest_label,
                        value=value,
                        unit=UNIT,
                        observation_status="final",
                        source_version=SOURCE_VERSION,
                        notes=_notes(origin=origin, destination=dest_code),
                    )
                )
        return out
    finally:
        wb.close()


def check_observations(observations: list[Observation]) -> None:
    if len(observations) != EXPECTED_ROWS:
        raise ValueError(f"expected {EXPECTED_ROWS} rows, got {len(observations)}")
    by_key = {
        (_field(o.notes, "destination_code"), _field(o.notes, "origin_code")): o.value
        for o in observations
    }
    for key, expected in YE_SPOTS.items():
        got = by_key.get(key)
        if got != expected:
            raise ValueError(f"spot {key}: {got} != {expected}")


class InternalMigrationRegionOdConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID))

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=INDICATOR_ID,
            title="Internal migration region origin–destination",
            sector="people-society",
            publisher="ONS",
            source_url=SOURCE_LANDING,
            series_id="IM2025-T6 region OD",
            geography="English regions, Wales, Scotland, Northern Ireland",
            frequency="annual",
            unit=UNIT,
            definition=(
                "Published moves between English regions, Wales, Scotland and "
                "Northern Ireland in the year ending June 2025 (square matrix). "
                "Each value is people moving from an origin region into a "
                "destination region."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module=__name__,
            curated_path="curated/observations.csv",
            update_cadence="annual",
            raw_evidence=list(evidence),
            transformations=(
                "Read IM2025-T6. Emit one observation per origin→destination "
                "cell; skip diagonal blanks. origin_code and destination_code "
                "in notes; geography_code is the destination."
            ),
            caveats=(
                "Region matrix only — not LA×LA OD. Diagonal cells are blank in "
                "the source (within-region moves are not shown here). Scotland "
                "and Northern Ireland appear as origins/destinations but this is "
                "not a full UK LA series."
            ),
            revision_notes=(
                "Same pin as internal-migration-england-wales "
                f"({PINNED_RAW}), released {OFFICIAL_RELEASE_DATE}."
            ),
            status_note="Year ending June 2025 internal migration (July 2026 release).",
            related_indicator_ids=[
                "internal-migration-england-wales",
                "internal-migration-age-sex",
            ],
            notion_registry_url=NOTION_URL,
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_region_od(self.data_root / evidence[0].path)


def _install_shared_pin(dest_root: Path) -> Path:
    source = PEOPLE_DATA / "internal-migration-england-wales" / PINNED_RAW
    if not source.is_file():
        raise FileNotFoundError(
            f"Missing shared pin {source}. Run internal_migration_england_wales first."
        )
    digest = sha256_file(source)
    if digest != EXPECTED_CHECKSUM:
        raise RuntimeError(f"checksum mismatch: {digest}")
    dest = dest_root / PINNED_RAW
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.resolve() != source.resolve():
        shutil.copy2(source, dest)
    return dest


def main() -> None:
    connector = InternalMigrationRegionOdConnector()
    installed = _install_shared_pin(connector.data_root)
    digest = sha256_file(installed)
    retrieved_at = datetime.now(timezone.utc).isoformat()
    manifest_path = PEOPLE_DATA / "internal-migration-england-wales" / "manifest.yaml"
    if manifest_path.is_file():
        payload = yaml.safe_load(manifest_path.read_text(encoding="utf-8")) or {}
        raw_list = payload.get("raw_evidence") or []
        if raw_list and raw_list[0].get("retrieved_at"):
            retrieved_at = str(raw_list[0]["retrieved_at"])

    evidence = [
        RawEvidence(
            path=PINNED_RAW,
            retrieved_at=retrieved_at,
            checksum_sha256=digest,
            content_type=CONTENT_TYPE,
            official_release_date=OFFICIAL_RELEASE_DATE,
            http_status=200,
            source_url=PINNED_URL,
        )
    ]
    observations = connector.transform(evidence)
    check_observations(observations)
    connector.write_hand_off(evidence, observations)
    print(f"{INDICATOR_ID}: wrote {len(observations)} observations")
    print(f"pin: {installed}")
    print(f"sha256: {digest}")


if __name__ == "__main__":
    main()
