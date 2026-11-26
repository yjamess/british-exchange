# QA report — energy.gb-half-hourly — 2026-11-26

## Scope
- Pack: `energy.gb-half-hourly` (NESO Historic GB Generation Mix + Historic Demand Data 2024)
- Curated: `data/energy/gb-half-hourly/curated/half_hourly.json` (Storage SoT)
- Generation raw: `data/energy/gb-generation-mix-half-hourly/raw/2026-11-06/neso_historic_gb_generation_mix_2024.csv`
- Demand raw: `data/energy/gb-half-hourly/raw/2026-11-26/demanddata_2024.csv`
- Connector (read-only review): `src/energy/connectors/gb_half_hourly_pack.py`
- Companion Ready monthly: `gb-generation-mix-half-hourly` (Postgres; unchanged)

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| C1 | Pinned raw SHA-256 | **pass** | Generation `815a9793…c6795a`; demand `fa7895b6…59cac6` match pack sources + files |
| C2 | Generation count / continuity | **pass** | 17,568 half-hours; UTC continuous 30-min; 2024-01-01T00:00 → 2024-12-31T23:30 |
| C3 | Demand count / clock-change | **pass** | 17,568 rows; 2024-03-31 = 46 periods; 2024-10-27 = 50 |
| C4 | Component fuels vs `generation_mw` | **warn** | 769 / 17,568 rows differ by ≤3 MW after int rounding of components vs NESO `GENERATION` — not a method error |
| C5 | Pack → Ready monthly bridge | **pass** | Jan 2024 Gas: pack Σ(MW×0.5) = curated monthly 9,649,866.0 MWh exactly |
| C6 | Spot ND vs demand raw | **pass** | 2024-01-01 P1 ND=21,783; 2024-07-01 P25 ND=25,758 |
| C7 | ND ≠ generation | **pass** | Mean generation ≈31,983 MW; mean ND ≈26,287 MW; pack note separates definitions |
| C8 | Cloud pack serve | **pass** | `PACK_REGISTRY` + `get_pack` → disk 2,365,204 bytes (Storage archived) |
| C9 | Geography | **pass** | `K03000001` Great Britain; NI excluded |

## Summary
- Pass: 8
- Warn: 1 (C4 integer rounding ≤3 MW)
- Fail: 0
- Blockers: none
- Recommended next: Orchestrator may wire lab forms 02–04 to `GET /packs/energy.gb-half-hourly`. Monthly explorer charts stay on Postgres Ready series.
