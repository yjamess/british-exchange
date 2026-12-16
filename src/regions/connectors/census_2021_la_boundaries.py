"""Pin ONS December 2021 local-authority boundaries for England and Wales (Census 2021 map).

Why this exists
---------------
Census 2021 household figures are published for the 331 local authorities of England
and Wales as they stood in 2021 (codes ``E06/E07/E08/E09`` and ``W06``). The shared map
layer is December 2025, which has different councils (Cumberland, Somerset, North
Yorkshire ...). Joining 2021 data onto 2025 shapes leaves 19 councils without a shape
and 6 shapes without data. This connector builds a 2021 shape layer so the join is exact.

This is a spatial layer, not an Observation dataset. ``--download`` fetches the official
file once; later runs rebuild from the pinned raw file with no network access.

    uv run python -m regions.connectors.census_2021_la_boundaries --download
    uv run python -m regions.connectors.census_2021_la_boundaries      # offline rebuild

Outputs (``data/regions/census-2021-la-boundaries/curated/``):

- ``boundaries-2021.geojson``        FeatureCollection, ``properties`` = code, name, level
- ``boundaries-2021-display.json``   ``{"shapes": [...], "source": {...}}`` (same pack shape as
                                     ``regions.boundaries-display``)
- ``source.json``                    publisher, URL, licence, retrieval time, checksums, caveats
- ``join-report.json``               match of shape codes against the census observations
"""
from __future__ import annotations

import argparse
import csv
import json
import math
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import httpx
from shapely.geometry import shape as to_shapely

from britain_exchange.checksum import sha256_file

ROOT = Path(__file__).resolve().parents[3]
LAYER = ROOT / "data/regions/census-2021-la-boundaries"
RETRIEVAL_DATE = "2026-12-02"  # folder name of the pinned raw evidence (UTC date of download)
RAW = LAYER / "raw" / RETRIEVAL_DATE
CURATED = LAYER / "curated"
RAW_FILE = RAW / "lad-dec-2021-gb-bgc.geojson"

SERVICE = (
    "https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services/"
    "Local_Authority_Districts_December_2021_GB_BGC_2022/FeatureServer/0"
)
LANDING = (
    "https://open-geography-portalx-ons.hub.arcgis.com/datasets/"
    "ad08c4b9a5dd4aeda689f0bc3e8c2300_0"
)
LICENCE_URL = "https://www.ons.gov.uk/methodology/geography/licences"
ATTRIBUTION = (
    "Source: Office for National Statistics licensed under the Open Government Licence v.3.0. "
    "Contains OS data © Crown copyright and database right 2021."
)
CENSUS_OBSERVATIONS = ROOT / "data/people/census-household-composition/curated/observations.csv"

# Census 2021 covers England and Wales only: England E06-E09, Wales W06.
ENGLAND_PREFIXES = ("E06", "E07", "E08", "E09")
WALES_PREFIX = "W06"
EXPECTED = {"england": 309, "wales": 22, "total": 331}
COORD_DECIMALS = 6
PAGE_SIZE = 100  # small pages keep each response well under the server's size limit


def sha256_path(path: Path) -> str:
    return sha256_file(path)


def download() -> None:
    """Fetch every GB feature once, page by page, and pin them as one raw GeoJSON file."""
    if RAW_FILE.exists():
        raise FileExistsError(f"Refusing to overwrite pinned evidence: {RAW_FILE}")
    RAW.mkdir(parents=True, exist_ok=True)
    retrieved_at = datetime.now(UTC).isoformat()
    with httpx.Client(timeout=180.0) as client:
        count = client.get(
            f"{SERVICE}/query",
            params={"where": "1=1", "returnCountOnly": "true", "f": "json"},
        ).json()["count"]
        features: list[dict[str, Any]] = []
        for offset in range(0, count, PAGE_SIZE):
            response = client.get(
                f"{SERVICE}/query",
                params={
                    "where": "1=1",
                    "outFields": "LAD21CD,LAD21NM,LAD21NMW",
                    "outSR": 4326,
                    "returnGeometry": "true",
                    "f": "geojson",
                    "orderByFields": "LAD21CD",
                    "resultOffset": offset,
                    "resultRecordCount": PAGE_SIZE,
                },
            )
            response.raise_for_status()
            page = response.json()
            if "error" in page:
                raise ValueError(page["error"])
            features.extend(page["features"])
        layer_meta = client.get(f"{SERVICE}?f=pjson").json()
    if len(features) != count:
        raise ValueError(f"Incomplete download: {len(features)} of {count} features")
    RAW_FILE.write_text(
        json.dumps({"type": "FeatureCollection", "features": features}, separators=(",", ":")) + "\n"
    )
    (RAW / "layer.json").write_text(json.dumps(layer_meta, indent=2) + "\n")
    retrieval = {
        "source_url": SERVICE,
        "landing_page": LANDING,
        "query": f"where=1=1 outFields=LAD21CD,LAD21NM,LAD21NMW outSR=4326 f=geojson paged by {PAGE_SIZE}",
        "retrieved_at": retrieved_at,
        "publisher_feature_count": count,
        "raw_file": RAW_FILE.name,
        "raw_sha256": sha256_path(RAW_FILE),
        "raw_bytes": RAW_FILE.stat().st_size,
        "layer_json_sha256": sha256_path(RAW / "layer.json"),
    }
    (RAW / "retrieval.json").write_text(json.dumps(retrieval, indent=2) + "\n")


def round_coords(value: list) -> list:
    """Round every [lon, lat] to COORD_DECIMALS and refuse points outside Britain.

    Six decimals (about 0.1 m), not five: at five decimals one valid ONS polygon
    (North Norfolk, E07000147) collapses into a self-touching ring. The raw is valid,
    so the fix is finer rounding, not a geometry repair.
    """
    if value and isinstance(value[0], (float, int)):
        lon, lat = value[0], value[1]
        if not (math.isfinite(lon) and math.isfinite(lat) and -9 < lon < 3 and 49 < lat < 62):
            raise ValueError(f"Coordinate outside expected Britain extent: {value}")
        return [round(lon, COORD_DECIMALS), round(lat, COORD_DECIMALS)]
    return [round_coords(part) for part in value]


def is_england_or_wales(code: str) -> bool:
    return code.startswith(ENGLAND_PREFIXES) or code.startswith(WALES_PREFIX)


def build_features(raw: dict[str, Any]) -> list[dict[str, Any]]:
    """Keep England and Wales only, with a small, predictable property set."""
    features = []
    for feature in raw["features"]:
        props = feature["properties"]
        code = props["LAD21CD"]
        if not is_england_or_wales(code):
            continue
        geometry = feature["geometry"]
        if geometry["type"] not in {"Polygon", "MultiPolygon"}:
            raise ValueError(f"Expected polygon geometry for {code}")
        features.append(
            {
                "type": "Feature",
                "properties": {"code": code, "name": props["LAD21NM"], "level": "local"},
                "geometry": {"type": geometry["type"], "coordinates": round_coords(geometry["coordinates"])},
            }
        )
    features.sort(key=lambda f: f["properties"]["code"])
    return features


def census_la_codes() -> dict[str, str]:
    """Local-authority codes and names present in the census observations (read-only)."""
    codes: dict[str, str] = {}
    with CENSUS_OBSERVATIONS.open(newline="") as handle:
        for row in csv.DictReader(handle):
            if "geo_level=la" in row["notes"]:
                codes[row["geography_code"]] = row["geography_label"]
    return codes


def check_features(features: list[dict[str, Any]]) -> dict[str, Any]:
    """Count, uniqueness and geometry checks. Reports problems; never repairs shapes silently."""
    codes = [f["properties"]["code"] for f in features]
    england = sum(c.startswith(ENGLAND_PREFIXES) for c in codes)
    wales = sum(c.startswith(WALES_PREFIX) for c in codes)
    invalid: dict[str, str] = {}
    empty: list[str] = []
    rings = vertices = 0
    for f in features:
        geom = to_shapely(f["geometry"])
        if geom.is_empty:
            empty.append(f["properties"]["code"])
        elif not geom.is_valid:
            from shapely.validation import explain_validity

            invalid[f["properties"]["code"]] = explain_validity(geom)
        polygons = [f["geometry"]["coordinates"]] if f["geometry"]["type"] == "Polygon" else f["geometry"]["coordinates"]
        for polygon in polygons:
            for ring in polygon:
                rings += 1
                vertices += len(ring)
    return {
        "features": len(features),
        "england": england,
        "wales": wales,
        "unique_codes": len(set(codes)),
        "counts_as_expected": (england, wales, len(features))
        == (EXPECTED["england"], EXPECTED["wales"], EXPECTED["total"]),
        "geometry_types": sorted({f["geometry"]["type"] for f in features}),
        "rings": rings,
        "vertices": vertices,
        "empty_geometries": empty,
        "invalid_geometries": invalid,
    }


def join_report(features: list[dict[str, Any]]) -> dict[str, Any]:
    shapes = {f["properties"]["code"]: f["properties"]["name"] for f in features}
    census = census_la_codes()
    matched = sorted(set(shapes) & set(census))
    name_differs = {
        c: {"census": census[c], "shape": shapes[c]} for c in matched if census[c] != shapes[c]
    }
    return {
        "census_source": str(CENSUS_OBSERVATIONS.relative_to(ROOT)),
        "shape_count": len(shapes),
        "census_la_count": len(census),
        "matched": len(matched),
        "census_codes_without_shape": {c: n for c, n in sorted(census.items()) if c not in shapes},
        "shape_codes_without_census": {c: n for c, n in sorted(shapes.items()) if c not in census},
        "matched_but_name_differs": name_differs,
    }


def write_display_pack(features: list[dict[str, Any]], source: dict[str, Any]) -> Path:
    """Same pack shape as ``regions.boundaries-display``: code, name, SVG path, pixel bounds."""

    def project(lon: float, lat: float) -> tuple[float, float]:
        return lon * math.cos(55 * math.pi / 180), -lat

    def polygons(f: dict[str, Any]) -> list:
        g = f["geometry"]
        return [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]

    xs: list[float] = []
    ys: list[float] = []
    for f in features:
        for poly in polygons(f):
            for ring in poly:
                for lon, lat in ring:
                    x, y = project(lon, lat)
                    xs.append(x)
                    ys.append(y)
    min_x, max_x, min_y, max_y = min(xs), max(xs), min(ys), max(ys)
    scale = min(700 / (max_x - min_x), 840 / (max_y - min_y))

    def px(lon: float, lat: float) -> tuple[float, float]:
        x, y = project(lon, lat)
        return 30 + (700 - (max_x - min_x) * scale) / 2 + (x - min_x) * scale, 20 + (y - min_y) * scale

    shapes = []
    for f in features:
        left = top = float("inf")
        right = bottom = float("-inf")
        parts: list[str] = []
        for poly in polygons(f):
            for ring in poly:
                cmds: list[str] = []
                for i, (lon, lat) in enumerate(ring):
                    x, y = px(lon, lat)
                    left, right = min(left, x), max(right, x)
                    top, bottom = min(top, y), max(bottom, y)
                    cmds.append(f"{'M' if i == 0 else 'L'}{x:.2f},{y:.2f}")
                parts.append("".join(cmds) + "Z")
        shapes.append(
            {
                "code": f["properties"]["code"],
                "name": f["properties"]["name"],
                "path": "".join(parts),
                "bounds": [round(left, 2), round(top, 2), round(right, 2), round(bottom, 2)],
            }
        )
    out = CURATED / "boundaries-2021-display.json"
    out.write_text(json.dumps({"shapes": shapes, "source": source}, separators=(",", ":")) + "\n")
    return out


def transform() -> dict[str, Any]:
    retrieval = json.loads((RAW / "retrieval.json").read_text())
    if sha256_path(RAW_FILE) != retrieval["raw_sha256"]:
        raise ValueError("Pinned raw file checksum mismatch")
    raw = json.loads(RAW_FILE.read_text())
    if len(raw["features"]) != retrieval["publisher_feature_count"]:
        raise ValueError("Raw file feature count differs from the publisher's count")

    features = build_features(raw)
    checks = check_features(features)
    if not checks["counts_as_expected"] or checks["unique_codes"] != len(features):
        raise ValueError(f"Count or uniqueness check failed: {checks}")
    if checks["invalid_geometries"] or checks["empty_geometries"]:
        raise ValueError(f"Geometry check failed: {checks}")

    CURATED.mkdir(parents=True, exist_ok=True)
    geojson = CURATED / "boundaries-2021.geojson"
    geojson.write_text(
        json.dumps({"type": "FeatureCollection", "features": features}, separators=(",", ":")) + "\n"
    )
    join = join_report(features)
    (CURATED / "join-report.json").write_text(json.dumps(join, indent=2, ensure_ascii=False) + "\n")

    source = {
        "publisher": "Office for National Statistics",
        "url": LANDING,
        "release": "Local Authority Districts (December 2021) Boundaries GB BGC; Census 2021 local authorities",
        "version": "LAD_DEC_2021_GB_BGC",
        "licence": "Open Government Licence v3.0",
        "retrievedAt": retrieval["retrieved_at"],
        "checksum": retrieval["raw_sha256"],
        "attribution": ATTRIBUTION,
        "caveats": [
            "Fixed December 2021 local-authority boundaries (the set Census 2021 uses); not today's councils.",
            "ONS generalised (20 m), coastline-clipped geometry. Suitable for overview maps, not boundary determination.",
            "England and Wales only: 309 English and 22 Welsh local authorities. Scotland is dropped.",
            f"{join['matched']} of {join['census_la_count']} census local-authority codes match a shape exactly.",
        ],
    }
    (CURATED / "source.json").write_text(json.dumps(source, indent=2, ensure_ascii=False) + "\n")
    display = write_display_pack(features, source)

    manifest = {
        "layer_id": "census-2021-la-boundaries",
        "status": "Validation",
        "publisher": source["publisher"],
        "source_url": LANDING,
        "source_service": SERVICE,
        "version": source["version"],
        "geography": "England and Wales local authority districts (Census 2021 / LAD21)",
        "boundary_year": 2021,
        "boundary_date": "2021-12-31",
        "coordinate_reference_system": "EPSG:4326 (longitude, latitude)",
        "licence": source["licence"],
        "licence_url": LICENCE_URL,
        "attribution": ATTRIBUTION,
        "connector_module": "regions.connectors.census_2021_la_boundaries",
        "retrieved_at": retrieval["retrieved_at"],
        "raw": {
            "path": str(RAW_FILE.relative_to(LAYER)),
            "sha256": retrieval["raw_sha256"],
            "bytes": retrieval["raw_bytes"],
            "publisher_feature_count": retrieval["publisher_feature_count"],
        },
        "outputs": {
            p.name: {"path": f"curated/{p.name}", "sha256": sha256_path(p), "bytes": p.stat().st_size}
            for p in (geojson, display)
        },
        "transformations": (
            "Keep LAD21CD starting E06/E07/E08/E09/W06; rename to code/name; add level=local; round "
            f"coordinates to {COORD_DECIMALS} decimals; sort by code; project to SVG paths for the display pack."
        ),
        "checks": checks,
        "join_against_census": {k: v for k, v in join.items() if k not in {"matched_but_name_differs"}},
        "caveats": source["caveats"],
    }
    # JSON is valid YAML, so this stays out of CSV catalogue discovery (same as housing-boundaries).
    (LAYER / "boundary-manifest.yaml").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")
    return {"checks": checks, "join": join, "outputs": manifest["outputs"]}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--download", action="store_true", help="Fetch the official source once (needs network)")
    args = parser.parse_args()
    if args.download:
        download()
    print(json.dumps(transform(), indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
