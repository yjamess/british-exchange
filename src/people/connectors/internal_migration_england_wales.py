"""ONS internal migration England & Wales (YE June 2025, LAD23).

Approach (plain language):
1. Pin the summary workbook ``internalmigration2025tables.xlsx`` (~1 MB).
2. Read IM2025-T1 (local authority inflow / outflow / net) and IM2025-T5
   (English regions + Wales + England & Wales total).
3. Emit one observation per place × kind (inflow, outflow, net) with
   ``boundary_version=LAD23`` and ``geo_level=`` in notes.

Do not ingest the 60 MB detailed origin–destination matrix here — that is a
later Storage pack. Scotland and Northern Ireland internal moves are not in
these E&W tables (only appear as destinations in square matrices).

See https://docs.python.org/3/library/pathlib.html and
docs/handover-people-02-migration.md.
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

INDICATOR_ID = "internal-migration-england-wales"
UNIT = "persons (internal migration YE)"
SOURCE_LANDING = (
    "https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/"
    "populationestimates/datasets/internalmigrationinenglandandwales"
)
PINNED_URL = (
    "https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/"
    "populationandmigration/populationestimates/datasets/"
    "internalmigrationinenglandandwales/"
    "movesbylocalauthoritiesandregionsbyageandsexincludingoriginanddestinationmoves"
    "yearendingjune20252023localauthorityboundaries/internalmigration2025tables.xlsx"
)
PINNED_RAW = "raw/2026-12-01/internalmigration2025tables.xlsx"
OFFICIAL_RELEASE_DATE = "2026-07-29"
SOURCE_VERSION = "Internal migration YE Jun 2025 (LAD23, Jul 2026)"
EXPECTED_CHECKSUM = (
    "f3249f85fb995b49d9c8eb2a9fbf37cd251b5f63a103f2d9d8792fa0beafb698"
)
PERIOD_START = "2024-07-01"
PERIOD_END = "2025-06-30"
NOTION_URL = "https://app.notion.com/4296547176858190b62cda36e579c7e1"

KINDS: tuple[tuple[str, int], ...] = (
    ("inflow", 2),
    ("outflow", 3),
    ("net", 4),
)


def _geo_level(code: str) -> str | None:
    """Classify a GSS code, or None if we do not publish that row from T1."""
    if code == "K04000001":
        return "country"
    if code.startswith("E12") or code == "W92000004":
        return "region"
    if code.startswith(("E06", "E07", "E08", "E09", "W06")):
        return "la"
    return None


def _notes(*, kind: str, geo_level: str) -> str:
    return (
        f"series=IM2025; kind={kind}; boundary_version=LAD23; "
        f"geo_level={geo_level}; sex=all; measure_type=flow"
    )


def _cell_float(raw: object) -> float | None:
    if raw is None or raw == "-":
        return None
    if isinstance(raw, (int, float)):
        return float(raw)
    text = str(raw).strip().replace(",", "")
    if not text or text == "-":
        return None
    return float(text)


def parse_internal_migration(path: Path) -> list[Observation]:
    """Parse T1 (LAs) and T5 (regions / E&W) into typed observations."""
    wb = load_workbook(path, data_only=True, read_only=True)
    try:
        observations: list[Observation] = []

        # T1 — local authorities only (skip E&W aggregate; T5 carries country).
        ws = wb["IM2025-T1"]
        for row in ws.iter_rows(min_row=9, values_only=True):
            if not row or row[0] is None:
                continue
            code = str(row[0]).strip()
            label = str(row[1]).strip() if row[1] is not None else code
            level = _geo_level(code)
            if level != "la":
                continue
            for kind, col in KINDS:
                value = _cell_float(row[col] if col < len(row) else None)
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
                        notes=_notes(kind=kind, geo_level=level),
                    )
                )

        # T5 — England & Wales total, English regions, Wales.
        ws = wb["IM2025-T5"]
        for row in ws.iter_rows(min_row=9, values_only=True):
            if not row or row[0] is None:
                continue
            code = str(row[0]).strip()
            label = str(row[1]).strip() if row[1] is not None else code
            level = _geo_level(code)
            if level not in {"region", "country"}:
                continue
            display = (
                "England and Wales"
                if code == "K04000001"
                else (label.title() if label == label.upper() else label)
            )
            for kind, col in KINDS:
                value = _cell_float(row[col] if col < len(row) else None)
                observations.append(
                    Observation(
                        indicator_id=INDICATOR_ID,
                        period_start=PERIOD_START,
                        period_end=PERIOD_END,
                        geography_code=code,
                        geography_label=display,
                        value=value,
                        unit=UNIT,
                        observation_status="final",
                        source_version=SOURCE_VERSION,
                        notes=_notes(kind=kind, geo_level=level),
                    )
                )

        if not observations:
            raise ValueError("No internal migration rows parsed from T1/T5")
        observations.sort(
            key=lambda o: (o.notes, o.geography_code, o.period_end)
        )
        return observations
    finally:
        wb.close()


class InternalMigrationEnglandWalesConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID), timeout_s=120.0)

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=self.indicator_id,
            title="Internal migration England and Wales",
            sector="people-society",
            publisher="ONS",
            source_url=SOURCE_LANDING,
            series_id="IM2025-T1 + IM2025-T5 (LAD23)",
            geography="England and Wales local authorities and English regions (LAD23)",
            frequency="annual",
            unit=UNIT,
            definition=(
                "Internal migration moves into, out of and net for local authorities "
                "in England and Wales, and for English regions and Wales, year ending "
                "June 2025. Persons of all ages and sexes. Not UK; not international."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module="people.connectors.internal_migration_england_wales",
            curated_path="curated/observations.csv",
            update_cadence="annual (mid-year internal migration)",
            raw_evidence=list(evidence),
            notion_registry_url=NOTION_URL,
            transformations=(
                "IM2025-T1 LA Inflow/Outflow/Net → kind= dims; "
                "IM2025-T5 region/country rows; boundary_version=LAD23; "
                "skip T1 England & Wales aggregate (use T5)."
            ),
            caveats=(
                "England and Wales only. 2023 local authority boundaries "
                "(LAD23) — Barnsley/Sheffield LAD25 codes unavailable. "
                "Detailed LA×LA origin–destination matrix (T2 / 60 MB pack) "
                "not in this pin. Cross-border moves to Scotland/NI affect "
                "England & Wales net but are not a full UK internal series."
            ),
            revision_notes=(
                f"Pinned YE June 2025 tables released {OFFICIAL_RELEASE_DATE}."
            ),
            related_indicator_ids=[
                "long-term-international-net-migration",
                "population-components-of-change",
                "subnational-population-estimate",
            ],
        )

    def ensure_pin(self) -> RawEvidence:
        """Download the workbook if missing; refuse a checksum mismatch."""
        path = self.data_root / PINNED_RAW
        if path.is_file():
            digest = sha256_file(path)
            if digest != EXPECTED_CHECKSUM:
                raise RuntimeError(
                    f"Checksum mismatch for {path}: expected {EXPECTED_CHECKSUM}, got {digest}"
                )
            return RawEvidence(
                path=PINNED_RAW,
                retrieved_at=datetime.now(timezone.utc).isoformat(),
                checksum_sha256=digest,
                content_type=(
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                ),
                official_release_date=OFFICIAL_RELEASE_DATE,
                source_url=PINNED_URL,
            )
        result = self.fetch_url(
            PINNED_URL,
            PINNED_RAW,
            official_release_date=OFFICIAL_RELEASE_DATE,
        )
        digest = sha256_file(result.path)
        if digest != EXPECTED_CHECKSUM:
            result.path.unlink(missing_ok=True)
            raise RuntimeError(
                f"Downloaded checksum {digest} != expected {EXPECTED_CHECKSUM}"
            )
        return result.evidence

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_internal_migration(self.data_root / evidence[0].path)


def main() -> None:
    connector = InternalMigrationEnglandWalesConnector()
    evidence = connector.ensure_pin()
    observations = connector.transform([evidence])
    connector.write_hand_off([evidence], observations)

    # Self-check headlines from T1 / T5.
    by_key = {
        (o.geography_code, o.notes.split("kind=")[1].split(";")[0]): o.value
        for o in observations
    }
    checks = [
        ("E06000001", "net", 1370.0),  # Hartlepool
        ("E12000007", "net", -131961.0),  # London
        ("K04000001", "net", -5946.0),  # England and Wales
        ("W92000004", "net", 4875.0),  # Wales
    ]
    for code, kind, expected in checks:
        got = by_key.get((code, kind))
        if got != expected:
            raise SystemExit(f"QA fail {code} {kind}: got {got}, expected {expected}")
    la_nets = sum(1 for o in observations if "geo_level=la" in o.notes and "kind=net" in o.notes)
    print(
        f"observations: {len(observations)} "
        f"la_net_places={la_nets} "
        f"period={PERIOD_START}..{PERIOD_END} "
        f"checksum={evidence.checksum_sha256[:12]}…"
    )


if __name__ == "__main__":
    main()
