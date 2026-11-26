# Validation notes — `energy.gb-half-hourly` (2024)

Built: 2026-11-26T01:39:09.017539+00:00  
Curated: `energy/gb-half-hourly/curated/half_hourly.json`  
Size: 2,365,204 bytes

## Evidence

| Piece | Path / URL | SHA-256 |
|-------|------------|---------|
| Generation raw | `data/energy/gb-generation-mix-half-hourly/raw/2026-11-06/neso_historic_gb_generation_mix_2024.csv` | `815a9793cb00ca0fec66bc2fe6b547cc08368d8fa74cf7bb0bad8fc575c6795a` |
| Demand raw | `data/energy/gb-half-hourly/raw/2026-11-26/demanddata_2024.csv` | `fa7895b6e9ab5eb1b450949d969cb18ffeb6005359fc71c79c87e1c47e59cac6` |

## Suggested checks

1. Generation row count = 17568 (expect 17,568 for leap year 2024, continuous 30-min UTC).
2. Demand row count = 17568; settlement periods 1–48 on normal days; 46 / 50 on clock-change days.
3. Spot-check one winter and one summer half-hour vs NESO portal / BM Reports ND.
4. Fuel sum ≈ `generation_mw` within rounding (component fuels only).
5. Pack loads from `GET /packs/energy.gb-half-hourly` with `X-BX-Pack-Source: storage` on Railway (disk OK locally).

## Honesty

- GB ≠ UK. ND ≠ TSD ≠ generation total.
- Demand file may lag (~21 days) and receive retrospective edits.
- Monthly Ready series `gb-generation-mix-half-hourly` remains the Postgres SoT for explorer monthly charts; this pack is the half-hourly grain.
