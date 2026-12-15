# population-estimate-long-run

ONS long-run mid-year population totals (1838 / 1851–2025). Separate from `uk-population-estimate` (UKPOP).

| | |
| --- | --- |
| Indicator | `population-estimate-long-run` |
| Raw | `raw/2026-12-01/ukpopulationestimates18382025.xlsx` |
| Connector | `people.connectors.population_estimate_long_run` |
| Unit | persons (mid-year estimate) |

## Run

```bash
uv run python -m people.connectors.population_estimate_long_run
```

## Caveats

- Mid-year estimates, not census day.
- UK has decade gaps before mid-1871 — no interpolation.
- No LA / age detail in this pin.
- Mid-2025 is **provisional** (same rule as UKPOP / nation MYE).
- Explorer: Changing Population **Span → Long run**; Data series “Long-run mid-year (1838–2025)”.
