# GB half-hourly generation + demand (NESO)

**Pack id:** `energy.gb-half-hourly`  
**Pin year:** 2024  
**Geography:** Great Britain (`K03000001`) — not UK  
**Licence:** [NESO Open Data Licence](https://www.neso.energy/data-portal/ngeso-open-licence)

## What this is

Hour-by-hour (half-hourly) operational MW for charts that need more than the
Ready monthly totals under `gb-generation-mix-half-hourly`. Served from Supabase Storage via
`GET /packs/energy.gb-half-hourly` — not as Postgres observation rows.

| Series | Source | Fields |
|--------|--------|--------|
| Generation mix | Historic GB Generation Mix | fuels + `generation_mw` + carbon intensity |
| Demand | Historic Demand Data 2024 | `national_demand_mw` (ND), `transmission_system_demand_mw` (TSD) |

## Reproduce

```bash
# Pins demand CSV (generation reuses sister raw pin)
uv run python -m energy.connectors.gb_half_hourly_pack --fetch

# Or build from already-pinned raw
uv run python -m energy.connectors.gb_half_hourly_pack

# Push to Storage (keep local pin for QA)
uv run python -m britain_exchange.archive_data push \
  data/energy/gb-half-hourly/curated/half_hourly.json --keep-local
```

## Do not

- Blend with UK ET 5.1 annual/quarterly TWh without a labelled geography break.
- Treat `generation_mw` and `national_demand_mw` as interchangeable.
- Fall back to laptop `data/` in production UI — use the pack API.
