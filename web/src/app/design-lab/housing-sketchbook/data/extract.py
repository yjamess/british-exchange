"""Lab-only extract for the Housing sketchbook (not a pipeline, not Ready data).

Reads Ready series from the Exchange data API (the source of truth) and boundary
geometry from the Regions boundary pin, and writes one small JSON for the studies:

  - tenure: England dwelling stock by tenure, every year with all four tenures (Live Table 104)
  - condition: EHS 2024 non-decent share and energy-rating bands, by tenure
  - places: English local authorities — centroid (lon/lat), outline ring (simplified),
    net additional dwellings summed over the last ten financial years (Live Table 122)

Usage (API on :8000, from repo root):
  python3 -I web/src/app/design-lab/housing-sketchbook/data/extract.py \
    http://localhost:8000 data/regions/housing-boundaries/curated/boundaries.geojson \
    web/src/app/design-lab/housing-sketchbook/data/housing.json
"""

from __future__ import annotations

import csv
import io
import json
import sys
import urllib.request
from collections import defaultdict


def rows(api: str, indicator: str):
    with urllib.request.urlopen(f"{api}/indicators/{indicator}/observations.csv", timeout=300) as res:
        text = res.read().decode("utf-8")
    for r in csv.DictReader(io.StringIO(text)):
        r["n"] = dict(x.split("=", 1) for x in r["notes"].split("; ") if "=" in x)
        yield r


def ring_centroid(ring: list[list[float]]) -> tuple[float, float, float]:
    a = cx = cy = 0.0
    for (x0, y0), (x1, y1) in zip(ring, ring[1:]):
        f = x0 * y1 - x1 * y0
        a += f
        cx += (x0 + x1) * f
        cy += (y0 + y1) * f
    if abs(a) < 1e-12:
        return ring[0][0], ring[0][1], 0.0
    return cx / (3 * a), cy / (3 * a), abs(a) / 2


def simplify(ring: list[list[float]], step: int) -> list[list[float]]:
    out = ring[::step]
    if out[-1] != ring[-1]:
        out.append(ring[-1])
    return [[round(x, 3), round(y, 3)] for x, y in out]


def main() -> None:
    api, boundaries, out = sys.argv[1], sys.argv[2], sys.argv[3]

    # Tenure, England
    ten: dict[int, dict[str, float]] = defaultdict(dict)
    for r in rows(api, "dwelling-stock-by-tenure"):
        if r["value"]:
            ten[int(r["period_start"][:4])][r["n"]["tenure"]] = float(r["value"])
    keys = ["owner-occupied", "private-rented", "private-registered-provider", "local-authority"]
    tenure = [
        {"year": y, **{k: v[k] for k in keys}, "all": v.get("all-dwellings")}
        for y, v in sorted(ten.items())
        if all(k in v for k in keys)
    ]

    # EHS condition, England, latest year, by tenure (breakdown = none)
    cond: dict[str, dict[str, float]] = defaultdict(dict)
    latest = {}
    for ind in ("ehs-decent-homes", "ehs-energy-efficiency-bands"):
        rs = [r for r in rows(api, ind) if r["n"].get("breakdown") == "none" and r["value"]]
        last = max(r["period_start"] for r in rs)
        latest[ind] = last[:4]
        for r in rs:
            if r["period_start"] == last:
                cond[r["n"]["tenure"]][r["n"]["series"]] = float(r["value"])

    # Net additions by local authority, last ten financial years
    net: dict[str, float] = defaultdict(float)
    years = sorted({r["period_start"][:4] for r in rows(api, "net-additions-by-authority")})[-10:]
    for r in rows(api, "net-additions-by-authority"):
        if r["period_start"][:4] in years and r["value"]:
            net[r["geography_code"]] += float(r["value"])

    g = json.load(open(boundaries))
    places, unmatched = [], []
    for f in g["features"]:
        code = f["properties"]["code"]
        if not code.startswith("E"):
            continue
        polys = f["geometry"]["coordinates"] if f["geometry"]["type"] == "MultiPolygon" else [f["geometry"]["coordinates"]]
        best = max((ring_centroid(p[0]) + (p[0],) for p in polys), key=lambda t: t[2])
        if code not in net:
            unmatched.append(code)
        places.append({
            "code": code,
            "name": f["properties"]["name"],
            "lon": round(best[0], 4),
            "lat": round(best[1], 4),
            "ring": simplify(best[3], max(1, len(best[3]) // 40)),
            "net": round(net.get(code, 0)) if code in net else None,
        })

    json.dump(
        {
            "sources": {
                "tenure": "MHCLG – Live Table 104 – dwelling stock by tenure – England – 1 April",
                "condition": f"MHCLG – English Housing Survey – decent homes and energy rating bands – England – {latest['ehs-decent-homes']}",
                "net": f"MHCLG – Live Table 122 – net additional dwellings – English local authorities – {years[0]}–{int(years[-1]) + 1} financial years",
                "boundaries": "Boundaries: ONS local authority districts (Regions boundary pin)",
            },
            "tenure": tenure,
            "condition": cond,
            "places": places,
            "unmatched": unmatched,
        },
        open(out, "w"),
        separators=(",", ":"),
    )
    print(f"tenure years {tenure[0]['year']}–{tenure[-1]['year']}, places {len(places)}, unmatched {len(unmatched)}")


if __name__ == "__main__":
    main()
