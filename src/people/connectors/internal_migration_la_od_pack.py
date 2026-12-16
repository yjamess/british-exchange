"""ONS internal migration LA×LA origin–destination — Storage pack (IM2025-T2).

Approach (plain language):
1. Reuse the pinned YE Jun 2025 summary workbook (same pin as PE-G2-02B).
2. Read the square LA matrix IM2025-T2 (Scotland and NI as whole countries).
3. Write a compact curated JSON pack keyed by destination for explorers.
4. Register as ``people.internal-migration-la-od`` and push to Storage.

Why a pack (not Postgres): ~102k directed flows are a heavy blob for the
browser SeriesPack path; cloud rule puts heavy curated blobs in Storage.
Region OD (T6) stays in Postgres. The 60 MB age×sex detailed workbook remains
a later optional deepen.

Run::

    uv run python -m people.connectors.internal_migration_la_od_pack
    uv run python -m britain_exchange.archive_data push \\
        data/people/internal-migration-la-od/curated/la_od.json --keep-local
"""

from __future__ import annotations

import json
import shutil
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import yaml
from openpyxl import load_workbook

from britain_exchange.checksum import sha256_file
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

PACK_ID = "people.internal-migration-la-od"
PACKAGE = "internal-migration-la-od"
CURATED_REL = "curated/la_od.json"
UNIT = "persons (internal migration YE)"

# Manchester → Birmingham (origin E08000003 → destination E08000025)
SPOT_ORIGIN = "E08000003"
SPOT_DEST = "E08000025"
SPOT_VALUE = 934.0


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


def parse_la_od_matrix(path: Path) -> dict[str, Any]:
    """Parse IM2025-T2 into a destination-keyed pack.

    ``by_destination[dest_code]`` is a list of ``[origin_code, value]`` pairs
    (largest first). Labels live in ``places``.
    """
    wb = load_workbook(path, data_only=True, read_only=True)
    try:
        ws = wb["IM2025-T2"]
        origin_codes: list[str] | None = None
        origin_labels: list[str] | None = None
        places: dict[str, str] = {}
        by_destination: dict[str, list[list[str | float]]] = {}

        for row in ws.iter_rows(min_row=9, values_only=True):
            if not row:
                continue
            if row[0] == "DESTINATION" and row[1] == "ORIGIN---->":
                # Label row ends with a Total column; keep raw cells for zip later.
                origin_labels = [
                    str(c).strip() if c is not None else "" for c in row[2:]
                ]
                continue
            if row[0] == "INLA" and row[1] == "OUTLA":
                origin_codes = [
                    str(c).strip() for c in row[2:] if c is not None and str(c).strip()
                ]
                if origin_labels is None:
                    raise ValueError("T2 origin label row missing before codes")
                labels = origin_labels[: len(origin_codes)]
                if len(labels) != len(origin_codes):
                    raise ValueError(
                        f"T2 origin labels/codes length mismatch "
                        f"({len(labels)} vs {len(origin_codes)})"
                    )
                for code, label in zip(origin_codes, labels, strict=True):
                    places[code] = label or code
                continue
            if origin_codes is None:
                continue
            if row[1] is None:
                break
            if str(row[0]).strip() == "Total":
                break
            dest_label = str(row[0]).strip()
            dest_code = str(row[1]).strip()
            places[dest_code] = dest_label
            flows: list[list[str | float]] = []
            for j, origin in enumerate(origin_codes):
                raw = row[2 + j] if (2 + j) < len(row) else None
                if raw is None or raw == "-":
                    continue
                value = _cell_float(raw)
                if value is None:
                    continue
                flows.append([origin, value])
            flows.sort(key=lambda pair: float(pair[1]), reverse=True)
            by_destination[dest_code] = flows

        if not by_destination:
            raise ValueError("No LA OD flows parsed from IM2025-T2")

        n_flows = sum(len(v) for v in by_destination.values())
        return {
            "pack_id": PACK_ID,
            "series": "IM2025-T2",
            "title": "Internal migration LA origin–destination (YE Jun 2025)",
            "publisher": "Office for National Statistics",
            "source_url": SOURCE_LANDING,
            "source_version": SOURCE_VERSION,
            "licence": "Open Government Licence v3.0",
            "period_start": PERIOD_START,
            "period_end": PERIOD_END,
            "boundary_version": "LAD23",
            "unit": UNIT,
            "geography": (
                "England and Wales local authorities (LAD23); Scotland and "
                "Northern Ireland as whole-country rows only"
            ),
            "n_places": len(places),
            "n_destinations": len(by_destination),
            "n_flows": n_flows,
            "places": places,
            "by_destination": by_destination,
            "caveats": [
                "All-age LA×LA from the summary workbook — not the detailed "
                "age×sex×LA file.",
                "Diagonal cells are blank in the source (within-LA moves excluded).",
                "Scotland (S92000003) and Northern Ireland (N92000002) appear as "
                "single places, not their local authorities.",
                "Internal migration ≠ LTIM international migration.",
            ],
        }
    finally:
        wb.close()


def write_manifest(
    data_root: Path,
    *,
    digest: str,
    retrieved_at: str,
    pack: dict[str, Any],
) -> None:
    """Minimal pack-style manifest (pack_id, not indicator_id)."""
    payload = {
        "pack_id": PACK_ID,
        "title": pack["title"],
        "sector": "people-society",
        "publisher": pack["publisher"],
        "source_url": SOURCE_LANDING,
        "series_id": "IM2025-T2 LA OD",
        "geography": pack["geography"],
        "frequency": "annual",
        "unit": UNIT,
        "licence": pack["licence"],
        "agent_owner": "people",
        "connector_module": "people.connectors.internal_migration_la_od_pack",
        "curated_path": CURATED_REL,
        "update_cadence": "annual",
        "definition": (
            "Directed moves between local authorities in England and Wales "
            "(plus Scotland and Northern Ireland as whole countries) in the "
            "year ending June 2025. Storage pack for Journeys › From elsewhere."
        ),
        "transformations": (
            "Parse IM2025-T2 square matrix; skip diagonal blanks; store "
            "destination→origin lists sorted by value descending."
        ),
        "caveats": "; ".join(pack["caveats"]),
        "revision_notes": (
            f"Same pin as internal-migration-england-wales ({PINNED_RAW}), "
            f"released {OFFICIAL_RELEASE_DATE}."
        ),
        "related_indicator_ids": [
            "internal-migration-england-wales",
            "internal-migration-region-od",
        ],
        "raw_evidence": [
            {
                "path": PINNED_RAW,
                "retrieved_at": retrieved_at,
                "checksum_sha256": digest,
                "content_type": (
                    "application/vnd.openxmlformats-officedocument."
                    "spreadsheetml.sheet"
                ),
                "official_release_date": OFFICIAL_RELEASE_DATE,
                "http_status": 200,
                "source_url": PINNED_URL,
            }
        ],
        "status_note": (
            f"Pack {PACK_ID}; {pack['n_flows']} flows; "
            f"{pack['n_destinations']} destinations."
        ),
    }
    path = data_root / "manifest.yaml"
    path.write_text(
        yaml.safe_dump(payload, sort_keys=False, allow_unicode=True),
        encoding="utf-8",
    )


def main() -> None:
    data_root = PEOPLE_DATA / PACKAGE
    installed = _install_shared_pin(data_root)
    digest = sha256_file(installed)

    retrieved_at = datetime.now(timezone.utc).isoformat()
    sister = PEOPLE_DATA / "internal-migration-england-wales" / "manifest.yaml"
    if sister.is_file():
        payload = yaml.safe_load(sister.read_text(encoding="utf-8")) or {}
        raw_list = payload.get("raw_evidence") or []
        if raw_list and raw_list[0].get("retrieved_at"):
            retrieved_at = str(raw_list[0]["retrieved_at"])

    pack = parse_la_od_matrix(installed)
    flows = pack["by_destination"].get(SPOT_DEST) or []
    got = next((float(v) for o, v in flows if o == SPOT_ORIGIN), None)
    if got != SPOT_VALUE:
        raise SystemExit(
            f"Spot Manchester→Birmingham: got {got}, expected {SPOT_VALUE}"
        )

    out = data_root / CURATED_REL
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(pack, separators=(",", ":")), encoding="utf-8")
    write_manifest(data_root, digest=digest, retrieved_at=retrieved_at, pack=pack)

    print(f"{PACK_ID}: {pack['n_flows']} flows, {pack['n_destinations']} destinations")
    print(f"wrote {out} ({out.stat().st_size / 1024:.0f} KiB)")
    print(f"sha256 pin={digest}")
    print(
        "Next: uv run python -m britain_exchange.archive_data push "
        f"data/people/{PACKAGE}/{CURATED_REL} --keep-local"
    )


if __name__ == "__main__":
    main()
