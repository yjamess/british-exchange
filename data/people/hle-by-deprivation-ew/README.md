# hle-by-deprivation-ew

ONS life expectancy (LE) and healthy life expectancy (HLE) by area deprivation, at birth and at 65, by sex, with the published 95% limits, the slope index of inequality (SII) and the publisher's "range".

- England: IMD deciles (1 = most deprived 10% of areas).
- Wales: WIMD quintiles (1 = most deprived 20%).
- **Two separate series.** The indices and groupings differ, so England and Wales are never compared or combined.

| | |
|---|---|
| Publisher | Office for National Statistics (ONS), OGL v3.0 |
| Release | 15 Apr 2026 (time series 2013–15 to 2022–24; LE from 2011–13) |
| Source pages | England: https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/healthinequalities/datasets/healthylifeexpectancybynationalareadeprivationenglandtimeseries. Wales: same path with `...deprivationwalestimeseries` |
| Raw files | `raw/2026-12-02/hleimd2224eng.xlsx`, `raw/2026-12-02/hleimd2224wal.xlsx` (+ `retrieval_log.csv`) |
| Connector | `src/people/connectors/hle_by_deprivation_ew.py` |
| Run | `cd src && uv run python -m people.connectors.hle_by_deprivation_ew` |
| Output | `curated/observations.csv` (13,552 rows), `manifest.yaml` |
| Status | Built and reconciled. **Not Ready.** Not loaded to the cloud. Validation has not run. |

## Read this first

- **Official statistics in development** (HLE; December 2024 interim method).
- **The deprivation index changes inside the series.** England: IMD 2015 (2011–13 to 2015–17), IMD 2019 (2016–18 to 2021–23), IMD 2025 (2022–24). Wales: WIMD 2014 (to 2013–15), WIMD 2019 (2014–16 to 2021–23), WIMD 2025 (2022–24). Each row carries `deprivation_index=` in `notes`. The break between 2021–23 and 2022–24 needs marking in the UI.
- SII limits are simulated by ONS. The SII is a modelled slope; the "range" is only the two extremes.
- Overlapping three-year windows: no change claims between neighbours.
- Years in poor health (LE − HLE) and the share of life in good health (HLE ÷ LE) are Exchange-derived and are **not stored**.
- Fingertips was used as a cross-check only. Nothing from it is stored.

See `validation_notes.md`.
