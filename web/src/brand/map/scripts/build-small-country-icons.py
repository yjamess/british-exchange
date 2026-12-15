#!/usr/bin/env python3
"""Regenerate small-country-icons.json: outlines for places too small for the 110m world map.

Natural Earth 110m (world-countries-display.json) has no Hong Kong or Singapore, so their
PlaceIcon outlines come from Natural Earth 10m (public domain). Same projection as the world
map (build-world-countries.py), drawn 100x larger so the coastline survives rounding; PlaceIcon
fits every outline to its own box, so the scale does not matter.

Download:
  https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson

Usage:
  python3 build-small-country-icons.py /path/to/ne_10m_admin_0_countries.geojson
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

IDS = ("HKG", "SGP")
SCALE = 100.0
WIDTH = 960.0 * SCALE
HEIGHT = 480.0 * SCALE
LAT_MIN = -58.0
LAT_MAX = 83.0
OUT = Path(__file__).resolve().parents[1] / "small-country-icons.json"


def project(lon: float, lat: float) -> tuple[float, float]:
    x = (lon + 180.0) / 360.0 * WIDTH
    y = (LAT_MAX - lat) / (LAT_MAX - LAT_MIN) * HEIGHT
    return round(x, 1), round(y, 1)


def rings(geom: dict) -> list[list]:
    if geom["type"] == "Polygon":
        return list(geom["coordinates"])
    if geom["type"] == "MultiPolygon":
        return [ring for poly in geom["coordinates"] for ring in poly]
    raise ValueError(geom["type"])


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__, file=sys.stderr)
        return 1
    data = json.loads(Path(sys.argv[1]).read_text())
    shapes = []
    for feature in data["features"]:
        props = feature["properties"]
        iso3 = props.get("ADM0_A3")
        if iso3 not in IDS:
            continue
        path: list[str] = []
        xs: list[float] = []
        ys: list[float] = []
        for ring in rings(feature["geometry"]):
            for i, (lon, lat) in enumerate(ring):
                x, y = project(lon, lat)
                xs.append(x)
                ys.append(y)
                path.append(("M" if i == 0 else "L") + f"{x:g} {y:g}")
            path.append("Z")
        shapes.append(
            {
                "id": iso3,
                "name": props["NAME"],
                "path": "".join(path),
                "bounds": [min(xs), min(ys), max(xs), max(ys)],
            }
        )
    missing = set(IDS) - {s["id"] for s in shapes}
    if missing:
        print(f"missing in source: {sorted(missing)}", file=sys.stderr)
        return 1
    shapes.sort(key=lambda s: s["id"])
    OUT.write_text(
        json.dumps(
            {
                "source": "Natural Earth 1:10m Admin 0 – Countries (public domain)",
                "sourceUrl": "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/",
                "projection": "equirectangular, as world-countries-display.json, x100",
                "shapes": shapes,
            },
            separators=(",", ":"),
        )
        + "\n"
    )
    print(f"wrote {OUT} ({len(shapes)} shapes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
