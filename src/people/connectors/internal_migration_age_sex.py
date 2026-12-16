"""ONS internal migration E&W by age and sex (IM2025-T3 LA, IM2025-T7 region).

Approach (plain language):
1. Reuse the pinned ``internalmigration2025tables.xlsx`` (same as headline T1/T5).
2. Read T3 (local authorities × 5-year age bands) and T7 (regions × age).
3. Emit inflow / outflow / net for all, male and female. LAD23 boundaries.

Run::

    uv run python -m people.connectors.internal_migration_age_sex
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
    _geo_level,
)

INDICATOR_ID = "internal-migration-age-sex"
UNIT = "persons (internal migration YE)"
NOTION_URL = "https://app.notion.com/4296547176858114b6a8c615808bcd22"
CONTENT_TYPE = (
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
)

SEX_BLOCKS: tuple[tuple[str, tuple[tuple[str, int], ...]], ...] = (
    ("all", (("inflow", 3), ("outflow", 4), ("net", 5))),
    ("male", (("inflow", 6), ("outflow", 7), ("net", 8))),
    ("female", (("inflow", 9), ("outflow", 10), ("net", 11))),
)

AGE_ORDER = (
    "0-4",
    "5-9",
    "10-14",
    "15-19",
    "20-24",
    "25-29",
    "30-34",
    "35-39",
    "40-44",
    "45-49",
    "50-54",
    "55-59",
    "60-64",
    "65-69",
    "70-74",
    "75-79",
    "80-84",
    "85-89",
    "90+",
)

# 318 LA × 19 ages × 9 + 10 region × 19 ages × 9
EXPECTED_ROWS = 318 * 19 * 9 + 10 * 19 * 9  # 56,088

YE_SPOTS: dict[tuple[str, str, str, str], float] = {
    ("E12000007", "20_24", "all", "net"): 30_356.0,
    ("E12000007", "0_4", "all", "net"): -16_854.0,
    ("E12000007", "20_24", "female", "net"): 17_403.0,
}


def _age_token(label: str) -> str:
    if label == "90+":
        return "90_plus"
    return label.replace("-", "_")


def _notes(*, kind: str, sex: str, age: str, geo_level: str, table: str) -> str:
    return (
        f"series=IM2025-{table}; kind={kind}; sex={sex}; age={age}; "
        f"geo_level={geo_level}; boundary_version=LAD23; measure_type=flow"
    )


def _field(notes: str, key: str) -> str:
    prefix = f"{key}="
    for part in notes.split(";"):
        chunk = part.strip()
        if chunk.startswith(prefix):
            return chunk.split("=", 1)[1]
    return ""


def _parse_table(path: Path, *, sheet: str, table: str, want_level: str) -> list[Observation]:
    wb = load_workbook(path, data_only=True, read_only=True)
    try:
        ws = wb[sheet]
        out: list[Observation] = []
        for row in ws.iter_rows(min_row=10, values_only=True):
            if not row or row[0] is None:
                break
            code = str(row[0]).strip()
            level = _geo_level(code)
            if level != want_level:
                continue
            age_label = str(row[2]).strip()
            if age_label not in AGE_ORDER:
                raise ValueError(f"{sheet}: unexpected age {age_label!r} for {code}")
            age = _age_token(age_label)
            label = str(row[1]).strip() if row[1] is not None else code
            for sex, kinds in SEX_BLOCKS:
                for kind, col in kinds:
                    value = _cell_float(row[col])
                    if value is None:
                        continue
                    out.append(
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
                            notes=_notes(
                                kind=kind,
                                sex=sex,
                                age=age,
                                geo_level=level,
                                table=table,
                            ),
                        )
                    )
        return out
    finally:
        wb.close()


def parse_internal_age_sex(path: Path) -> list[Observation]:
    return _parse_table(path, sheet="IM2025-T3", table="T3", want_level="la") + _parse_table(
        path, sheet="IM2025-T7", table="T7", want_level="region"
    )


def check_observations(observations: list[Observation]) -> None:
    if len(observations) != EXPECTED_ROWS:
        raise ValueError(f"expected {EXPECTED_ROWS} rows, got {len(observations)}")
    by_key = {
        (
            o.geography_code,
            _field(o.notes, "age"),
            _field(o.notes, "sex"),
            _field(o.notes, "kind"),
        ): o.value
        for o in observations
    }
    for key, expected in YE_SPOTS.items():
        got = by_key.get(key)
        if got != expected:
            raise ValueError(f"spot {key}: {got} != {expected}")


class InternalMigrationAgeSexConnector(Connector):
    def __init__(self, data_root: Path | None = None) -> None:
        super().__init__(data_root or (PEOPLE_DATA / INDICATOR_ID))

    @property
    def indicator_id(self) -> str:
        return INDICATOR_ID

    def build_manifest(self, evidence: Sequence[RawEvidence]) -> Manifest:
        return Manifest(
            indicator_id=INDICATOR_ID,
            title="Internal migration by age and sex (England and Wales)",
            sector="people-society",
            publisher="ONS",
            source_url=SOURCE_LANDING,
            series_id="IM2025-T3 / IM2025-T7 age and sex",
            geography="England and Wales (LAD23 local authorities and regions)",
            frequency="annual",
            unit=UNIT,
            definition=(
                "Internal migration inflow, outflow and net by five-year age "
                "band and sex for England and Wales local authorities (T3) and "
                "English regions plus Wales (T7), year ending June 2025."
            ),
            licence="Open Government Licence v3.0",
            agent_owner="people",
            connector_module=__name__,
            curated_path="curated/observations.csv",
            update_cadence="annual",
            raw_evidence=list(evidence),
            transformations=(
                "Read IM2025-T3 and IM2025-T7. Emit nine observations per place "
                "and age (in/out/net × all/male/female). LAD23; sex= and age= "
                "in notes."
            ),
            caveats=(
                "England and Wales only. Not the detailed LA×LA origin–destination "
                "pack. Age bands are five-year groups as published; no All ages "
                "row on T3/T7. Boundary version LAD23."
            ),
            revision_notes=(
                "Same pin as internal-migration-england-wales "
                f"({PINNED_RAW}), released {OFFICIAL_RELEASE_DATE}."
            ),
            status_note="Year ending June 2025 internal migration (July 2026 release).",
            related_indicator_ids=[
                "internal-migration-england-wales",
                "internal-migration-region-od",
            ],
            notion_registry_url=NOTION_URL,
        )

    def transform(self, evidence: Sequence[RawEvidence]) -> list[Observation]:
        if not evidence:
            raise ValueError("transform() requires RawEvidence")
        return parse_internal_age_sex(self.data_root / evidence[0].path)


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
    connector = InternalMigrationAgeSexConnector()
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
