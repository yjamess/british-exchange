"""NESO half-hourly GB generation + national demand — Storage pack (one year).

Approach (plain language):
1. Reuse the pinned Historic GB Generation Mix CSV (same raw as monthly Ready
   ``gb-generation-mix-half-hourly`` — do not re-download or fork that pipeline).
2. Fetch and pin NESO Historic Demand Data for the same calendar year.
3. Write one curated JSON pack: columnar MW arrays for fuels, total generation,
   carbon intensity, and National Demand (ND) / Transmission System Demand (TSD).
4. Register as ``energy.gb-half-hourly`` so explorers / lab read via ``GET /packs``.

Why a pack (not Postgres rows): ~17.5k half-hours × many fuels is a heavy blob;
cloud rule puts those in Supabase Storage. Monthly totals stay in Postgres.

Best practices:
- pathlib.Path (https://docs.python.org/3/library/pathlib.html)
- type hints (https://docs.python.org/3/library/typing.html)
- Fail loudly on missing columns / year mismatch; never invent MW.
"""

from __future__ import annotations

import argparse
import csv
import json
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

import httpx

from britain_exchange.checksum import sha256_bytes, sha256_file
from britain_exchange.paths import ENERGY_DATA

PIN_YEAR = 2024
PACK_ID = "energy.gb-half-hourly"
INDICATOR_ID = "gb-generation-mix-half-hourly"  # Ready monthly companion
LONDON = ZoneInfo("Europe/London")

PACKAGE_ROOT = ENERGY_DATA / "gb-half-hourly"
# Sister package — generation raw pin (immutable evidence already QA'd).
GENERATION_RAW = (
    ENERGY_DATA
    / "gb-generation-mix-half-hourly"
    / "raw"
    / "2026-11-06"
    / "neso_historic_gb_generation_mix_2024.csv"
)
GENERATION_META = (
    ENERGY_DATA
    / "gb-generation-mix-half-hourly"
    / "raw"
    / "2026-11-06"
    / "retrieval.json"
)

DEMAND_LANDING = "https://www.neso.energy/data-portal/historic-demand-data"
DEMAND_RESOURCE_LANDING = (
    "https://www.neso.energy/data-portal/historic-demand-data/historic_demand_data_2024"
)
DEMAND_RESOURCE_ID = "f6d02c0f-957b-48cb-82ee-09003f2ba759"
DEMAND_DOWNLOAD_URL = (
    "https://api.neso.energy/dataset/8f2fe0af-871c-488d-8bad-960426f24601"
    f"/resource/{DEMAND_RESOURCE_ID}/download/demanddata_2024.csv"
)
GENERATION_LANDING = (
    "https://www.neso.energy/data-portal/historic-generation-mix/historic_gb_generation_mix"
)
LICENCE_URL = "https://www.neso.energy/data-portal/ngeso-open-licence"

# Component fuels only (same labels as monthly connector) + total GENERATION.
FUEL_COLUMNS: tuple[tuple[str, str], ...] = (
    ("GAS", "gas"),
    ("COAL", "coal"),
    ("NUCLEAR", "nuclear"),
    ("WIND", "wind_metered"),
    ("WIND_EMB", "wind_embedded"),
    ("HYDRO", "hydro"),
    ("SOLAR", "solar"),
    ("BIOMASS", "biomass"),
    ("STORAGE", "storage"),
    ("IMPORTS", "imports"),
    ("OTHER", "other"),
)

CURATED_REL = "curated/half_hourly.json"
PIN_DIR_NAME = "raw/2026-11-26"  # demand pin date (today's ingest)


def _mw_cell(raw: str | None) -> int | None:
    """Parse a MW cell to int; empty → None. Never invent."""
    text = (raw or "").strip()
    if text == "":
        return None
    return int(round(float(text)))


def _parse_settlement_date(raw: str) -> date:
    """NESO demand dates look like ``01-JAN-2024``."""
    text = (raw or "").strip()
    for fmt in ("%d-%b-%Y", "%d/%m/%Y", "%Y-%m-%d"):
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    raise ValueError(f"Unrecognised SETTLEMENT_DATE: {raw!r}")


def settlement_period_start(day: date, period: int) -> datetime:
    """Local (Europe/London) start of settlement period 1 = 00:00–00:30."""
    if period < 1:
        raise ValueError(f"SETTLEMENT_PERIOD must be ≥ 1, got {period}")
    start = datetime(day.year, day.month, day.day, tzinfo=LONDON)
    return start + timedelta(minutes=30 * (period - 1))


def pin_demand_2024(
    data_root: Path | None = None,
    *,
    timeout_s: float = 120.0,
) -> Path:
    """Download Historic Demand Data 2024 into the package raw/ pin."""
    root = data_root or PACKAGE_ROOT
    pin_dir = root / PIN_DIR_NAME
    pin_dir.mkdir(parents=True, exist_ok=True)
    target = pin_dir / "demanddata_2024.csv"

    with httpx.Client(timeout=timeout_s, follow_redirects=True) as client:
        response = client.get(DEMAND_DOWNLOAD_URL)
        response.raise_for_status()
        payload = response.content

    target.write_bytes(payload)
    checksum = sha256_bytes(payload)
    if sha256_file(target) != checksum:
        raise RuntimeError(f"Checksum mismatch writing {target}")

    retrieval = {
        "retrieved_at": datetime.now(timezone.utc).isoformat(),
        "http_status": response.status_code,
        "resource_id": DEMAND_RESOURCE_ID,
        "landing_url": DEMAND_RESOURCE_LANDING,
        "dataset_landing_url": DEMAND_LANDING,
        "download_csv_url": DEMAND_DOWNLOAD_URL,
        "licence_url": LICENCE_URL,
        "year": PIN_YEAR,
        "checksum_sha256": checksum,
        "bytes": len(payload),
        "note": (
            "Historic Demand Data is published ~21 days in arrears and may receive "
            "retrospective corrections. ND = National Demand (GB); TSD = Transmission "
            "System Demand. Geography is Great Britain, not UK."
        ),
    }
    (pin_dir / "retrieval_demand.json").write_text(
        json.dumps(retrieval, indent=2) + "\n",
        encoding="utf-8",
    )
    return target


def _load_generation(csv_path: Path) -> dict[str, Any]:
    """Columnar generation arrays for PIN_YEAR (UTC period starts)."""
    if not csv_path.is_file():
        raise FileNotFoundError(
            f"Pinned generation CSV missing: {csv_path}. "
            "Restore from sister package gb-generation-mix-half-hourly."
        )

    datetimes: list[str] = []
    fuels: dict[str, list[int | None]] = {key: [] for _, key in FUEL_COLUMNS}
    total: list[int | None] = []
    carbon: list[int | None] = []

    with csv_path.open(newline="", encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        fields = reader.fieldnames or []
        needed = [col for col, _ in FUEL_COLUMNS] + ["DATETIME", "GENERATION", "CARBON_INTENSITY"]
        missing = [c for c in needed if c not in fields]
        if missing:
            raise ValueError(f"Generation CSV missing columns: {missing}")

        for row in reader:
            raw_dt = (row.get("DATETIME") or "").strip()
            if not raw_dt:
                continue
            dt = datetime.fromisoformat(raw_dt.replace("Z", "+00:00"))
            if dt.tzinfo is not None:
                dt = dt.replace(tzinfo=None)
            if dt.year != PIN_YEAR:
                continue
            # Normalise to ISO without timezone (NESO publishes UTC wall).
            datetimes.append(dt.strftime("%Y-%m-%dT%H:%M:%S"))
            for col, key in FUEL_COLUMNS:
                fuels[key].append(_mw_cell(row.get(col)))
            total.append(_mw_cell(row.get("GENERATION")))
            carbon.append(_mw_cell(row.get("CARBON_INTENSITY")))

    if not datetimes:
        raise ValueError(f"No {PIN_YEAR} generation rows in {csv_path.name}")

    return {
        "n": len(datetimes),
        "datetime_utc": datetimes,
        "generation_mw": total,
        "carbon_intensity_gco2_per_kwh": carbon,
        "fuels_mw": fuels,
    }


def _load_demand(csv_path: Path) -> dict[str, Any]:
    """Columnar National Demand arrays for PIN_YEAR (local settlement periods)."""
    if not csv_path.is_file():
        raise FileNotFoundError(f"Pinned demand CSV missing: {csv_path}")

    datetimes: list[str] = []
    settlement_dates: list[str] = []
    periods: list[int] = []
    nd: list[int | None] = []
    tsd: list[int | None] = []

    with csv_path.open(newline="", encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        fields = reader.fieldnames or []
        for col in ("SETTLEMENT_DATE", "SETTLEMENT_PERIOD", "ND", "TSD"):
            if col not in fields:
                raise ValueError(f"Demand CSV missing column: {col}")

        for row in reader:
            day = _parse_settlement_date(row["SETTLEMENT_DATE"])
            if day.year != PIN_YEAR:
                continue
            period = int(str(row["SETTLEMENT_PERIOD"]).strip())
            local = settlement_period_start(day, period)
            settlement_dates.append(day.isoformat())
            periods.append(period)
            datetimes.append(local.isoformat())
            nd.append(_mw_cell(row.get("ND")))
            tsd.append(_mw_cell(row.get("TSD")))

    if not datetimes:
        raise ValueError(f"No {PIN_YEAR} demand rows in {csv_path.name}")

    return {
        "n": len(datetimes),
        "datetime_europe_london": datetimes,
        "settlement_date": settlement_dates,
        "settlement_period": periods,
        "national_demand_mw": nd,
        "transmission_system_demand_mw": tsd,
    }


def build_pack(
    *,
    generation_csv: Path | None = None,
    demand_csv: Path | None = None,
    data_root: Path | None = None,
) -> dict[str, Any]:
    """Build the curated pack dict (not yet written)."""
    root = data_root or PACKAGE_ROOT
    gen_path = generation_csv or GENERATION_RAW
    dem_path = demand_csv or (root / PIN_DIR_NAME / "demanddata_2024.csv")

    generation = _load_generation(gen_path)
    demand = _load_demand(dem_path)

    gen_meta: dict[str, Any] = {}
    if GENERATION_META.is_file():
        gen_meta = json.loads(GENERATION_META.read_text(encoding="utf-8"))

    dem_meta_path = root / PIN_DIR_NAME / "retrieval_demand.json"
    dem_meta: dict[str, Any] = {}
    if dem_meta_path.is_file():
        dem_meta = json.loads(dem_meta_path.read_text(encoding="utf-8"))

    return {
        "pack_id": PACK_ID,
        "title": "GB half-hourly generation mix and national demand",
        "pin_year": PIN_YEAR,
        "geography_code": "K03000001",
        "geography": "Great Britain (Northern Ireland excluded)",
        "unit": "MW",
        "frequency": "half-hourly",
        "licence": f"NESO Open Data Licence — {LICENCE_URL}",
        "related_indicator_id": INDICATOR_ID,
        "note": (
            "Operational GB half-hours for charts that need grain finer than the "
            "Ready monthly MWh totals. Generation datetimes are UTC; demand "
            "datetimes are Europe/London settlement-period starts (clock-change "
            "aware). Do not treat generation total and National Demand as the "
            "same series — definitions differ (station load, pumping, exports)."
        ),
        "built_at": datetime.now(timezone.utc).isoformat(),
        "sources": {
            "generation": {
                "publisher": "NESO",
                "landing_url": GENERATION_LANDING,
                "raw_path": str(gen_path.relative_to(ENERGY_DATA.parent)).replace(
                    "\\", "/"
                )
                if ENERGY_DATA.parent in gen_path.parents
                else str(gen_path),
                "checksum_sha256": sha256_file(gen_path),
                "retrieved_at": gen_meta.get("retrieved_at"),
                "n": generation["n"],
            },
            "demand": {
                "publisher": "NESO",
                "landing_url": DEMAND_RESOURCE_LANDING,
                "download_csv_url": DEMAND_DOWNLOAD_URL,
                "resource_id": DEMAND_RESOURCE_ID,
                "raw_path": str(dem_path.relative_to(root)).replace("\\", "/"),
                "checksum_sha256": sha256_file(dem_path),
                "retrieved_at": dem_meta.get("retrieved_at"),
                "n": demand["n"],
            },
        },
        "generation": generation,
        "demand": demand,
    }


def write_pack(
    pack: dict[str, Any] | None = None,
    *,
    data_root: Path | None = None,
) -> Path:
    """Write curated/half_hourly.json (compact JSON)."""
    root = data_root or PACKAGE_ROOT
    payload = pack or build_pack(data_root=root)
    out = root / CURATED_REL
    out.parent.mkdir(parents=True, exist_ok=True)
    # Compact separators keep the Storage object smaller (Free plan ≤50 MB).
    out.write_text(json.dumps(payload, separators=(",", ":")) + "\n", encoding="utf-8")
    return out


def write_readme(data_root: Path | None = None) -> Path:
    """Package README for a new engineer."""
    root = data_root or PACKAGE_ROOT
    path = root / "README.md"
    path.write_text(
        f"""# GB half-hourly generation + demand (NESO)

**Pack id:** `{PACK_ID}`  
**Pin year:** {PIN_YEAR}  
**Geography:** Great Britain (`K03000001`) — not UK  
**Licence:** [NESO Open Data Licence]({LICENCE_URL})

## What this is

Hour-by-hour (half-hourly) operational MW for charts that need more than the
Ready monthly totals under `{INDICATOR_ID}`. Served from Supabase Storage via
`GET /packs/{PACK_ID}` — not as Postgres observation rows.

| Series | Source | Fields |
|--------|--------|--------|
| Generation mix | Historic GB Generation Mix | fuels + `generation_mw` + carbon intensity |
| Demand | Historic Demand Data {PIN_YEAR} | `national_demand_mw` (ND), `transmission_system_demand_mw` (TSD) |

## Reproduce

```bash
# Pins demand CSV (generation reuses sister raw pin)
uv run python -m energy.connectors.gb_half_hourly_pack --fetch

# Or build from already-pinned raw
uv run python -m energy.connectors.gb_half_hourly_pack

# Push to Storage (keep local pin for QA)
uv run python -m britain_exchange.archive_data push \\
  data/energy/gb-half-hourly/curated/half_hourly.json --keep-local
```

## Do not

- Blend with UK ET 5.1 annual/quarterly TWh without a labelled geography break.
- Treat `generation_mw` and `national_demand_mw` as interchangeable.
- Fall back to laptop `data/` in production UI — use the pack API.
""",
        encoding="utf-8",
    )
    return path


def write_validation_notes(
    pack: dict[str, Any],
    curated: Path,
    *,
    data_root: Path | None = None,
) -> Path:
    """Notes for Validation — sample checks, not a Ready stamp."""
    root = data_root or PACKAGE_ROOT
    path = root / "validation_notes.md"
    gen_n = pack["generation"]["n"]
    dem_n = pack["demand"]["n"]
    path.write_text(
        f"""# Validation notes — `{PACK_ID}` ({PIN_YEAR})

Built: {pack["built_at"]}  
Curated: `{curated.relative_to(root.parent.parent) if root.parent.parent in curated.parents else curated}`  
Size: {curated.stat().st_size:,} bytes

## Evidence

| Piece | Path / URL | SHA-256 |
|-------|------------|---------|
| Generation raw | `data/energy/gb-generation-mix-half-hourly/raw/2026-11-06/neso_historic_gb_generation_mix_2024.csv` | `{pack["sources"]["generation"]["checksum_sha256"]}` |
| Demand raw | `data/energy/gb-half-hourly/{PIN_DIR_NAME}/demanddata_2024.csv` | `{pack["sources"]["demand"]["checksum_sha256"]}` |

## Suggested checks

1. Generation row count = {gen_n} (expect 17,568 for leap year {PIN_YEAR}, continuous 30-min UTC).
2. Demand row count = {dem_n}; settlement periods 1–48 on normal days; 46 / 50 on clock-change days.
3. Spot-check one winter and one summer half-hour vs NESO portal / BM Reports ND.
4. Fuel sum ≈ `generation_mw` within rounding (component fuels only).
5. Pack loads from `GET /packs/{PACK_ID}` with `X-BX-Pack-Source: storage` on Railway (disk OK locally).

## Honesty

- GB ≠ UK. ND ≠ TSD ≠ generation total.
- Demand file may lag (~21 days) and receive retrospective edits.
- Monthly Ready series `{INDICATOR_ID}` remains the Postgres SoT for explorer monthly charts; this pack is the half-hourly grain.
""",
        encoding="utf-8",
    )
    return path


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--fetch",
        action="store_true",
        help="Download and pin Historic Demand Data 2024 before building",
    )
    args = parser.parse_args(argv)

    PACKAGE_ROOT.mkdir(parents=True, exist_ok=True)

    if args.fetch:
        demand_path = pin_demand_2024()
        print(f"pinned demand: {demand_path}")
    else:
        demand_path = PACKAGE_ROOT / PIN_DIR_NAME / "demanddata_2024.csv"
        if not demand_path.is_file():
            raise SystemExit(
                f"Demand pin missing: {demand_path}\n"
                "Run with --fetch first, or place demanddata_2024.csv there."
            )

    pack = build_pack(demand_csv=demand_path)
    curated = write_pack(pack)
    readme = write_readme()
    notes = write_validation_notes(pack, curated)

    print(f"pack_id: {PACK_ID}")
    print(f"pin_year: {PIN_YEAR}")
    print(f"generation_n: {pack['generation']['n']}")
    print(f"demand_n: {pack['demand']['n']}")
    print(f"curated: {curated} ({curated.stat().st_size:,} bytes)")
    print(f"readme: {readme}")
    print(f"validation_notes: {notes}")
    print(
        "next: register pack + "
        "uv run python -m britain_exchange.archive_data push "
        f"data/energy/gb-half-hourly/{CURATED_REL} --keep-local"
    )


if __name__ == "__main__":
    main()
