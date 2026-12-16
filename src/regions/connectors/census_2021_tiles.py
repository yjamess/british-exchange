"""Build 2021 map tiles and a 2021 places lookup for the Census 2021 council shapes.

Why this exists
---------------
``AreaMap`` draws council shapes from vector tiles (a PMTiles file, layer ``lad``) and finds
each council's label position in ``places.json``. The shared files are December 2025 councils.
Census 2021 figures belong to the 331 councils of December 2021, so this module builds the
same two things from the 2021 shapes made by ``census_2021_la_boundaries``.

It copies the method of ``regions.connectors.map_tiles`` exactly:

- Tiles: each feature keeps only ``code`` and ``name``; ``tippecanoe`` runs with
  ``-Z3 -z12 --detect-shared-borders --coalesce-densest-as-needed --no-tile-size-limit``
  and one layer called ``lad``.
- Places: per code ``{bounds, label, level, name}``. ``bounds`` is the shape's lon/lat box,
  ``label`` is the ONS internal point (``LONG``/``LAT``, always inside the polygon). The file
  is written compact with sorted keys. If a code has no ONS point the centre of its bounds is used.

Needs ``tippecanoe`` on PATH (``brew install tippecanoe``) and no network, once the ONS
internal points are pinned (``--download-points``, first time only).

    uv run python -m regions.connectors.census_2021_tiles --download-points
    PYTHONPATH=src uv run python -m regions.connectors.census_2021_tiles

Outputs (``data/regions/census-2021-la-boundaries/curated/``):

- ``boundaries-2021.pmtiles``  layer ``lad``, 331 features, ``code`` + ``name`` only
- ``places-2021.json``         331 entries, same keys as ``web/src/brand/map/places.json``
"""
from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import tempfile
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from urllib.parse import urlencode

import httpx

from britain_exchange.checksum import sha256_file
from regions.connectors.census_2021_la_boundaries import (
    CURATED,
    RAW,
    SERVICE,
)

GEOJSON = CURATED / "boundaries-2021.geojson"
PMTILES = CURATED / "boundaries-2021.pmtiles"
PLACES = CURATED / "places-2021.json"
POINTS = RAW / "internal-points.json"  # pinned ONS internal points (evidence, never overwritten)
LAYER_NAME = "lad"  # AreaMap reads this layer name
EXPECTED_FEATURES = 331
BOUNDS_DECIMALS = 5  # same rounding as the 2025 places file


def download_points() -> None:
    """Fetch the ONS internal point (LONG/LAT) of every council once and pin it as evidence."""
    if POINTS.exists():
        raise FileExistsError(f"Refusing to overwrite pinned evidence: {POINTS}")
    query = {
        "where": "1=1",
        "outFields": "LAD21CD,LONG,LAT",
        "returnGeometry": "false",
        "f": "json",
        "resultRecordCount": 2000,
    }
    response = httpx.get(f"{SERVICE}/query?{urlencode(query)}", timeout=180.0)
    response.raise_for_status()
    body = response.json()
    if "error" in body:
        raise ValueError(body["error"])
    points = {
        f["attributes"]["LAD21CD"]: [f["attributes"]["LONG"], f["attributes"]["LAT"]]
        for f in body["features"]
    }
    payload = {
        "source_url": SERVICE,
        "query": f"{SERVICE}/query?{urlencode(query)}",
        "retrieved_at": datetime.now(UTC).isoformat(),
        "points": dict(sorted(points.items())),
    }
    POINTS.write_text(json.dumps(payload, indent=2) + "\n")


def load_points() -> dict[str, tuple[float, float]]:
    if not POINTS.is_file():
        raise SystemExit(f"{POINTS} missing - run with --download-points once")
    raw = json.loads(POINTS.read_text())["points"]
    return {code: (lon, lat) for code, (lon, lat) in raw.items()}


def _extend_bounds(coords: Any, box: list[float]) -> None:
    """Grow ``box`` = [min_lon, min_lat, max_lon, max_lat] to cover every point in ``coords``."""
    if isinstance(coords[0], (int, float)):
        lon, lat = coords[0], coords[1]
        box[0], box[1] = min(box[0], lon), min(box[1], lat)
        box[2], box[3] = max(box[2], lon), max(box[3], lat)
        return
    for part in coords:
        _extend_bounds(part, box)


def build_places(features: list[dict[str, Any]], points: dict[str, tuple[float, float]]) -> dict[str, dict[str, Any]]:
    places: dict[str, dict[str, Any]] = {}
    for feature in features:
        code = feature["properties"]["code"]
        if code in places:
            raise ValueError(f"Duplicate code in shapes: {code}")
        box = [180.0, 90.0, -180.0, -90.0]
        _extend_bounds(feature["geometry"]["coordinates"], box)
        lon, lat = points.get(code, ((box[0] + box[2]) / 2, (box[1] + box[3]) / 2))
        places[code] = {
            "name": feature["properties"]["name"],
            "level": feature["properties"]["level"],
            "bounds": [round(v, BOUNDS_DECIMALS) for v in box],
            "label": [round(lon, BOUNDS_DECIMALS), round(lat, BOUNDS_DECIMALS)],
        }
    return places


def build_tiles(features: list[dict[str, Any]], out: Path) -> None:
    """Strip each feature to ``code`` and ``name``, then run tippecanoe with the 2025 settings."""
    slim = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {"code": f["properties"]["code"], "name": f["properties"]["name"]},
                "geometry": f["geometry"],
            }
            for f in features
        ],
    }
    with tempfile.TemporaryDirectory() as work:
        norm = Path(work) / f"{LAYER_NAME}-norm.geojson"
        norm.write_text(json.dumps(slim))
        cmd = [
            "tippecanoe", "-f", "-o", str(out), "-Z3", "-z12", "--detect-shared-borders",
            "--coalesce-densest-as-needed", "--no-tile-size-limit", "--quiet",
            "-L", f"{LAYER_NAME}:{norm}",
        ]
        print("$", " ".join(cmd))
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL)


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--download-points", action="store_true", help="Pin ONS internal points (first time only)")
    args = parser.parse_args(argv)
    if args.download_points:
        download_points()
        print(f"pinned {POINTS}")
        return
    if not shutil.which("tippecanoe"):
        raise SystemExit("tippecanoe not found - brew install tippecanoe")

    features = json.loads(GEOJSON.read_text())["features"]
    if len(features) != EXPECTED_FEATURES:
        raise SystemExit(f"Expected {EXPECTED_FEATURES} shapes, found {len(features)}")
    places = build_places(features, load_points())
    PLACES.write_text(json.dumps(places, separators=(",", ":"), sort_keys=True))
    build_tiles(features, PMTILES)
    for path in (PMTILES, PLACES):
        print(path.name, sha256_file(path), path.stat().st_size)


if __name__ == "__main__":
    main()
