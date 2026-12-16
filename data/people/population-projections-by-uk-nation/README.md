# population-projections-by-uk-nation

ONS 2024-based NPP for the four UK nations (Z3–Z6). UK totals stay on `national-population-projections` (Z1).

| | |
| --- | --- |
| Indicator | `population-projections-by-uk-nation` |
| Raw | `en1.zip` · `wa2.zip` · `sc1.zip` · `ni1.zip` |
| Connector | `people.connectors.population_projections_by_uk_nation` |
| Unit | persons (projected mid-year) |

## Run

```bash
uv run python -m people.connectors.population_projections_by_uk_nation
```

## Caveats

- Scenarios, not forecasts.
- Never sum nations to invent UK.
- Wales pin filename is `wa2.zip` (ONS 2024-based).
