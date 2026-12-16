# Census 2021 local-authority boundaries (England and Wales)

**Status: Validation — spatial layer, not an Observation series.** Built for the People › Households Map, whose Census 2021 figures are for the 331 local authorities of 2021, not today's councils.

## Source and rights

- Publisher: Office for National Statistics. Product: *Local Authority Districts (December 2021) Boundaries GB BGC* (generalised 20 m, clipped to the coastline).
- [Dataset page](https://open-geography-portalx-ons.hub.arcgis.com/datasets/ad08c4b9a5dd4aeda689f0bc3e8c2300_0). [Feature service](https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services/Local_Authority_Districts_December_2021_GB_BGC_2022/FeatureServer/0).
- Licence: Open Government Licence v3.0 for ONS digital boundaries ([ONS licences](https://www.ons.gov.uk/methodology/geography/licences)). Attribution: *Source: Office for National Statistics licensed under the Open Government Licence v.3.0. Contains OS data © Crown copyright and database right 2021.*
- Retrieved 2026-12-02 (UTC). Raw SHA-256 `3b6c74496a9c9d5f2fa8bc83df1579a67dbd0fac47594c536344f4b9323e91e8` (GB file, 363 features, 18.6 MB; archived at `regions/census-2021-la-boundaries/raw/2026-12-02/lad-dec-2021-gb-bgc.geojson`).

## Reproduce

```sh
PYTHONPATH=src uv run python -m regions.connectors.census_2021_la_boundaries            # offline, from pinned raw
PYTHONPATH=src uv run python -m regions.connectors.census_2021_la_boundaries --download  # first time only
PYTHONPATH=src uv run python -m regions.connectors.census_2021_tiles --download-points  # first time only (ONS label points)
PYTHONPATH=src uv run python -m regions.connectors.census_2021_tiles                    # tiles + places, needs tippecanoe
```

## Outputs (`curated/`)

| File | What | Pack id |
| --- | --- | --- |
| `boundaries-2021.geojson` | 331 features, `properties` = `code` (LAD21CD), `name`, `level` = `local` | `regions.census-2021-boundaries` |
| `boundaries-2021-display.json` | `{shapes, source}`, same shape as `regions.boundaries-display` | `regions.census-2021-boundaries-display` |
| `boundaries-2021.pmtiles` | Vector tiles, layer `lad`, 331 features (`code`, `name`); served at `/tiles/boundaries-2021.pmtiles` | tileset `boundaries-2021` |
| `places-2021.json` | Per code: `bounds`, `label`, `level`, `name` (same format as `web/src/brand/map/places.json`) | `regions.census-2021-places` |
| `source.json` | Evidence card | `regions.census-2021-boundaries-source` |
| `join-report.json` | Match against `data/people/census-household-composition` | — |

Checksums and counts are in `boundary-manifest.yaml` (JSON, valid YAML).

## Checks

- 331 features: 309 England (E06/E07/E08/E09), 22 Wales (W06). Codes unique. All Polygon/MultiPolygon, none empty, all valid (shapely).
- 331 of 331 census local-authority codes match a shape; no shape without data; no council without a shape.
- One name differs (code join is exact): `W06000016` census "Rhondda Cynon Taff", ONS shape "Rhondda Cynon Taf".
- Coordinates are rounded to six decimals. Five decimals made North Norfolk (`E07000147`) self-touching, though the raw is valid.

## Caveats

- Display pack paths are projected to fit England and Wales only, so they are not the same scale as `regions.boundaries-display` (UK, 2025). The Households Map does not use `path`.
- The shared map tiles (`regions/map-tiles/curated/boundaries.pmtiles`, layer `lad`) and `web/src/brand/map/places.json` are still December 2025. `AreaMap` draws from those. The 2021 tiles and places lookup above are built and pushed; `AreaMap` must be pointed at them.
