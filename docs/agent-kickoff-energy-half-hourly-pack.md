# Kickoff — Energy half-hourly GB pack (Storage)

**Opened:** 2026-11-26  
**Owner:** Energy → Validation → Orchestrator (lab)  
**Work plan:** E-HH-01 … E-HH-03

## Why

Ready series `gb-generation-mix-half-hourly` is **monthly MWh in Postgres**. Lab forms (hour×week grid, chart recorder, load duration) need half-hourly MW. Under the cloud rule, that grain is a **Storage pack** served by `GET /packs/{id}`, not laptop CSV.

## Done (E-HH-01)

| Item | Path / id |
|------|-----------|
| Connector | `src/energy/connectors/gb_half_hourly_pack.py` |
| Package | `data/energy/gb-half-hourly/` |
| Pack id | `energy.gb-half-hourly` |
| Pin year | 2024 |
| Generation raw | Sister pin `gb-generation-mix-half-hourly` (reuse, no fork) |
| Demand raw | NESO Historic Demand Data 2024 |

```bash
uv run python -m energy.connectors.gb_half_hourly_pack --fetch
uv run python -m britain_exchange.archive_data push \
  data/energy/gb-half-hourly/curated/half_hourly.json --keep-local
```

## Validation (E-HH-02) — done

PASS 2026-11-26 — [qa_report_energy_gb_half_hourly_2026-11-26.md](../data/qa/qa_report_energy_gb_half_hourly_2026-11-26.md) (8 pass / 1 warn / 0 fail).

## Lab (E-HH-03) — done

`/design-lab/energy-inspo` server-loads `energy.gb-half-hourly`. Forms 02–04 use `halfHourly.ts` helpers (wind hour×week, ND recorder week from 8 Jan 2024, ND duration).

## Honesty

- GB ≠ UK  
- `generation_mw` ≠ `national_demand_mw` (ND) ≠ TSD  
- Monthly Postgres series stays the explorer monthly SoT  
