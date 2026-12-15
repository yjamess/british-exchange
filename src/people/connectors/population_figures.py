"""Population figures map — fixed figure positions inside each local authority.

A spatial layer, not an Observation dataset. The People › Changing Population map draws one
standing figure per 10,000 usually resident people, placed inside each local authority.
This script only decides *where* figures stand; *how many* are drawn for a year is computed
in the browser from the Ready `subnational-population-estimate` pack (people.population),
so the counts always match the published estimates.

Approach (plain language):
1. Read local-authority boundaries (ONS December 2025, ultra-generalised, WGS84) from
   `regions/housing-boundaries` and LA population 2011–2025 from `people.population`.
2. For each LA with a matching code, the number of spots = the largest yearly count
   (population / 10,000, rounded) across the pinned years.
3. Place spots by best-candidate sampling (seeded by the GSS code): each new spot is the
   candidate furthest from the spots already placed. Spots spread evenly and any prefix
   of the list is itself evenly spread, so a year with n figures shows the first n spots
   and figures never move between years.
4. Positions are illustrative — evenly spread inside the boundary, not where people live.
   Codes with no population for the boundary vintage (Barnsley E08000038, Sheffield
   E08000039) get no spots and are drawn as no data.

    uv run python -m people.connectors.population_figures
    uv run python -m britain_exchange.archive_data push data/people/population-figures/curated
"""

from __future__ import annotations

import json
import math
import random
from datetime import datetime, timezone
from pathlib import Path

from shapely import prepared
from shapely.geometry import Point, shape

from britain_exchange.checksum import sha256_file
from britain_exchange.paths import DATA_ROOT, PEOPLE_DATA

PER_FIGURE = 10_000
CANDIDATES = 12
BOUNDARIES = DATA_ROOT / "regions/housing-boundaries/curated/boundaries.geojson"
BOUNDARY_SOURCE = DATA_ROOT / "regions/housing-boundaries/curated/source.json"
POPULATION = PEOPLE_DATA / "subnational-population-estimate/curated/population.json"
OUT = PEOPLE_DATA / "population-figures/curated/figures.json"


def figures_for(peak: float) -> int:
    return int(round(peak / PER_FIGURE))


def spots(geom, n: int, seed: str) -> list[list[float]]:
    """Best-candidate (Mitchell) sampling inside `geom`, in a local km frame."""
    if n <= 0:
        return []
    rng = random.Random(seed)
    poly = prepared.prep(geom)
    minx, miny, maxx, maxy = geom.bounds
    kx = math.cos(math.radians((miny + maxy) / 2))  # longitude degrees → comparable distance

    def inside() -> tuple[float, float]:
        for _ in range(20_000):
            x, y = rng.uniform(minx, maxx), rng.uniform(miny, maxy)
            if poly.contains(Point(x, y)):
                return x, y
        p = geom.representative_point()
        return p.x, p.y

    out: list[tuple[float, float]] = [inside()]
    while len(out) < n:
        best, best_d = None, -1.0
        for _ in range(CANDIDATES):
            cx, cy = inside()
            d = min(((cx - x) * kx) ** 2 + (cy - y) ** 2 for x, y in out)
            if d > best_d:
                best, best_d = (cx, cy), d
        out.append(best)  # type: ignore[arg-type]
    return [[round(x, 4), round(y, 4)] for x, y in out]


def main() -> None:
    bounds = json.loads(BOUNDARIES.read_text())["features"]
    pop = json.loads(POPULATION.read_text())
    places = {p["code"]: p for p in pop["places"]}
    areas: dict[str, list[list[float]]] = {}
    missing: list[str] = []
    for f in bounds:
        code = f["properties"]["code"]
        place = places.get(code)
        if not place:
            missing.append(f"{code} {f['properties']['name']}")
            continue
        n = max(figures_for(v) for v in place["population"].values())
        areas[code] = spots(shape(f["geometry"]), n, code)

    source = json.loads(BOUNDARY_SOURCE.read_text())
    doc = {
        "layer_id": "population-figures",
        "per_figure": PER_FIGURE,
        "years": pop["years"],
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "boundaries": {
            "publisher": source["publisher"],
            "release": source["release"],
            "checksum": sha256_file(BOUNDARIES),
        },
        "population": {"pack": "people.population", "indicator_id": pop["indicator_id"], "checksum": sha256_file(POPULATION)},
        "method": (
            "One figure per 10,000 usually resident people (count rounded to the nearest whole figure). "
            "Spots are spread evenly inside each local-authority boundary by seeded best-candidate sampling; "
            "a year shows the first n spots, so figures stay put between years. Positions are illustrative, "
            "not where people live."
        ),
        "no_data": missing,
        "areas": areas,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(doc, separators=(",", ":")))
    total = sum(len(v) for v in areas.values())
    print(f"{len(areas)} areas, {total} spots, no data: {missing}, {OUT.stat().st_size / 1e3:.0f} kB")


if __name__ == "__main__":
    main()
