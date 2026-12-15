# population-density

ONS **MYE5** people per square kilometre (mid-year usually resident ÷ SAM land area excl. inland water).

| | |
| --- | --- |
| Indicator | `population-density` |
| Raw | `raw/2026-12-01/mye25tablesuk.xlsx` (release 2026-10-01) |
| Connector | `people.connectors.population_density` |
| Unit | people per sq km |

## Run

```bash
uv run python -m people.connectors.population_density
```

## Caveats

- Official MYE5 only — not derived from Exchange polygons.
- Boundaries April 2024; Barnsley/Sheffield still `E08000016` / `E08000019`.
- LAD25 codes stay unavailable until ONS re-pins.
