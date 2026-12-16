"""ONS internal migration LA×LA by sex and age — detailed YE Jun 2025 (on 2023 LAs) — Storage pack.

Approach (plain language):
1. Pin the detailed workbook (`detailedestimates2025on2023las.xlsx`) and check its checksum.
2. Read every row: origin LA, destination LA, sex, then 101 single-year age columns (0 … 100+).
3. Add the single years into the five-year age bands Journeys already uses (0–4 … 90+).
4. Drop zero cells and write one compact JSON pack that refers to places by index.

Why a pack (not Postgres): about 1.4 million non-zero single-year cells (about 0.7 million
after the age bands) is a heavy blob for the browser. The cloud rule puts heavy curated blobs
in Storage. The single-year detail stays in the pinned raw file for a later deepen.

Place names come from the existing LA×LA pack (`internal-migration-la-od`), which uses the
same LAD23 codes. Run::

    uv run python -m people.connectors.internal_migration_la_od_age_sex_pack
    uv run python -m britain_exchange.archive_data push \\
        data/people/internal-migration-la-od-age-sex/curated/la_od_age_sex.json --keep-local
"""

from __future__ import annotations

import json
import re
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import yaml
from openpyxl import load_workbook

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import PEOPLE_DATA
from people.connectors.internal_migration_england_wales import (
    OFFICIAL_RELEASE_DATE,
    PERIOD_END,
    PERIOD_START,
    SOURCE_LANDING,
    SOURCE_VERSION,
    _cell_float,
)

PACK_ID = "people.internal-migration-la-od-age-sex"
PACKAGE = "internal-migration-la-od-age-sex"
RAW_REL = "raw/2026-12-02/detailedestimates2025on2023las.xlsx"
CURATED_REL = "curated/la_od_age_sex.json"
SHEET = "IM2025 on 2023 LAs"
EXPECTED_CHECKSUM = "4376539cf159d3547bd2773d2c909133a4f04faab80f064373a5d7f031bfc0ef"
RAW_URL = (
    "https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/populationandmigration/"
    "populationestimates/datasets/internalmigrationinenglandandwales/"
    "detailedinternalmigrationestimates20252023localauthorities/detailedestimates2025on2023las.xlsx"
)
UNIT = "persons (internal migration YE)"
EXPECTED_ROWS = 166_398
EXPECTED_TOTAL = 4_052_250.0  # sum of every non-zero single-year cell in the raw workbook
LABEL_SOURCE = PEOPLE_DATA / "internal-migration-la-od" / "curated" / "la_od.json"

SEX_CODES = ["F", "M"]
AGE_BANDS = [f"{low}_{low + 4}" for low in range(0, 90, 5)] + ["90_plus"]
_AGE_HEADER = re.compile(r"Age_(\d+)\+?")


def age_band(age: int) -> str:
    """Five-year band id used by the Journeys age control; 90 and over is one band."""
    if age >= 90:
        return "90_plus"
    low = (age // 5) * 5
    return f"{low}_{low + 4}"


def parse_age_header(label: Any) -> int:
    match = _AGE_HEADER.fullmatch(str(label).strip())
    if match is None:
        raise ValueError(f"Unexpected age column {label!r}")
    return int(match.group(1))


def load_place_labels() -> dict[str, str]:
    """Codes and names from the LA×LA pack (same LAD23 codes as this workbook)."""
    payload = json.loads(LABEL_SOURCE.read_text(encoding="utf-8"))
    return dict(payload["places"])


def parse_detailed(path: Path, places: dict[str, str]) -> dict[str, Any]:
    """Read the workbook into a sparse, index-based pack of band-level flows."""
    place_codes = sorted(places)
    place_index = {code: i for i, code in enumerate(place_codes)}
    sex_index = {code: i for i, code in enumerate(SEX_CODES)}
    band_index = {band: i for i, band in enumerate(AGE_BANDS)}

    wb = load_workbook(path, data_only=True, read_only=True)
    try:
        ws = wb[SHEET]
        rows = ws.iter_rows(values_only=True)
        header = next(rows)
        if tuple(str(c).strip() for c in header[:4]) != ("outla", "inla", "sex", "year"):
            raise ValueError(f"Unexpected header: {header[:4]}")
        age_cols = [
            (col, band_index[age_band(parse_age_header(label))])
            for col, label in enumerate(header)
            if col >= 4
        ]

        cells: dict[tuple[int, int, int, int], float] = defaultdict(float)
        row_count = 0
        for row in rows:
            if not row or row[0] is None:
                continue
            origin = str(row[0]).strip()
            dest = str(row[1]).strip()
            sex = str(row[2]).strip()
            if origin not in place_index or dest not in place_index:
                raise ValueError(f"Place code not in LA×LA label set: {origin} / {dest}")
            if sex not in sex_index:
                raise ValueError(f"Unexpected sex code {sex!r}")
            row_count += 1
            oi, di, si = place_index[origin], place_index[dest], sex_index[sex]
            for col, bi in age_cols:
                value = _cell_float(row[col])
                if value:
                    cells[(oi, di, si, bi)] += value
    finally:
        wb.close()

    flows = [
        [oi, di, si, bi, round(value, 2)]
        for (oi, di, si, bi), value in sorted(cells.items())
        if round(value, 2) > 0
    ]
    return {
        "row_count": row_count,
        "places": {code: places[code] for code in place_codes},
        "place_codes": place_codes,
        "flows": flows,
        "raw_total": sum(value for value in cells.values()),
    }


def build_pack(parsed: dict[str, Any]) -> dict[str, Any]:
    flows = parsed["flows"]
    return {
        "pack_id": PACK_ID,
        "series": "IM2025 detailed (on 2023 LAs)",
        "title": "Internal migration LA origin–destination by sex and age (YE Jun 2025)",
        "publisher": "Office for National Statistics",
        "source_url": SOURCE_LANDING,
        "source_version": SOURCE_VERSION,
        "licence": "Open Government Licence v3.0",
        "period_start": PERIOD_START,
        "period_end": PERIOD_END,
        "boundary_version": "LA2023",
        "unit": UNIT,
        "geography": (
            "England and Wales local authorities (2023 boundaries); Scotland and Northern "
            "Ireland as whole-country rows"
        ),
        "n_places": len(parsed["place_codes"]),
        "n_flows": len(flows),
        "sexes": SEX_CODES,
        "age_bands": AGE_BANDS,
        "place_codes": parsed["place_codes"],
        "places": parsed["places"],
        "flow_columns": ["origin", "destination", "sex", "age_band", "persons"],
        "flows": flows,
        "caveats": [
            "Detailed single-year ages are added into the five-year bands Journeys uses; "
            "90_plus is 90 and over.",
            "Cell values are estimates with decimals from the scaling steps; they are kept to 2 decimal places.",
            "Within-LA moves are not in the source; each origin–destination pair is one directed flow.",
            "Scotland and Northern Ireland are whole-country rows, not their local authorities.",
            "Direct moves between Scotland and Northern Ireland are not in the detailed file; "
            "the all-age summary (IM2025-T2) has 1,880 Northern Ireland to Scotland and 1,495 "
            "Scotland to Northern Ireland.",
            "Internal migration is not LTIM international migration.",
        ],
    }


def write_manifest(data_root: Path, *, digest: str, retrieved_at: str, pack: dict[str, Any]) -> None:
    payload = {
        "pack_id": PACK_ID,
        "title": pack["title"],
        "sector": "people-society",
        "publisher": pack["publisher"],
        "source_url": SOURCE_LANDING,
        "series_id": "IM2025 detailed on 2023 LAs (age and sex)",
        "geography": pack["geography"],
        "frequency": "annual",
        "unit": UNIT,
        "licence": pack["licence"],
        "agent_owner": "people",
        "connector_module": "people.connectors.internal_migration_la_od_age_sex_pack",
        "curated_path": CURATED_REL,
        "update_cadence": "annual",
        "definition": (
            "Directed moves between local authorities by sex and five-year age band in the "
            "year ending June 2025. Storage pack for Journeys › Between places › By age."
        ),
        "transformations": (
            "Read the detailed workbook; add single-year age columns into five-year bands "
            "(90_plus = 90 and over); drop zero cells; index places, sexes and bands."
        ),
        "caveats": "; ".join(pack["caveats"]),
        "revision_notes": f"Detailed workbook released {OFFICIAL_RELEASE_DATE}; pinned {RAW_REL}.",
        "related_indicator_ids": ["internal-migration-la-od", "internal-migration-age-sex"],
        "raw_evidence": [
            {
                "path": RAW_REL,
                "retrieved_at": retrieved_at,
                "checksum_sha256": digest,
                "content_type": (
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                ),
                "official_release_date": OFFICIAL_RELEASE_DATE,
                "http_status": 200,
                "source_url": RAW_URL,
            }
        ],
        "status_note": (
            f"Pack {PACK_ID}; {pack['n_flows']} non-zero band-level flows; "
            f"{pack['n_places']} places."
        ),
    }
    path = data_root / "manifest.yaml"
    path.write_text(yaml.safe_dump(payload, sort_keys=False, allow_unicode=True), encoding="utf-8")


def main() -> None:
    data_root = PEOPLE_DATA / PACKAGE
    raw = data_root / RAW_REL
    if not raw.is_file():
        raise FileNotFoundError(f"Missing pinned workbook {raw}. Download it first.")
    digest = sha256_file(raw)
    if digest != EXPECTED_CHECKSUM:
        raise RuntimeError(f"checksum mismatch: {digest}")

    parsed = parse_detailed(raw, load_place_labels())
    if parsed["row_count"] != EXPECTED_ROWS:
        raise SystemExit(f"row count {parsed['row_count']}, expected {EXPECTED_ROWS}")
    if abs(parsed["raw_total"] - EXPECTED_TOTAL) > 1.0:
        raise SystemExit(f"raw total {parsed['raw_total']:.2f}, expected {EXPECTED_TOTAL:.2f}")

    pack = build_pack(parsed)
    out = data_root / CURATED_REL
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(pack, separators=(",", ":")), encoding="utf-8")
    retrieved_at = datetime.now(timezone.utc).isoformat()
    write_manifest(data_root, digest=digest, retrieved_at=retrieved_at, pack=pack)

    print(f"{PACK_ID}: {pack['n_flows']} flows, {pack['n_places']} places")
    print(f"wrote {out} ({out.stat().st_size / 1024 / 1024:.1f} MiB)")
    print(f"sha256 pin={digest}")
    print(
        "Next: uv run python -m britain_exchange.archive_data push "
        f"data/people/{PACKAGE}/{CURATED_REL} --keep-local"
    )


if __name__ == "__main__":
    main()
