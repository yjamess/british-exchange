# deaths-registered-ew

ONS Deaths registered in England and Wales, Series DR 2025: age-standardised mortality rates (ESP2013, per 100,000), crude and age-specific rates, areas, and leading causes. Four of the twelve workbook tables are ingested.

| | |
|---|---|
| Publisher | Office for National Statistics (ONS), OGL v3.0 |
| Release | 25 Sep 2026 |
| Source page | https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/deaths/datasets/deathsregisteredinenglandandwalesseriesdrreferencetables |
| Raw file | `raw/2026-12-02/annualdeathregistrations2025.xlsx` (+ `retrieval_log.csv`) |
| Connector | `src/people/connectors/deaths_registered_ew.py` |
| Run | `cd src && uv run python -m people.connectors.deaths_registered_ew` |
| Output | `curated/observations.csv` (29,877 rows), `manifest.yaml` |
| Status | Built and reconciled. **Not Ready.** Not loaded to the cloud. Validation has not run. |

## Tables

| Table | Years | Stored |
|---|---|---|
| Table_1 | 1838–2025 | crude rate and ASMR with ONS limits (national counts not stored) |
| Table_2 | 2016–2025 | deaths and ASMR by area and sex (national rows only checked) |
| Table_4 | 2016–2025 | leading causes: deaths and % of all deaths |
| Table_10 | 2016–2025 | age-specific rates with limits |

## Read this first

- **Registrations, not occurrences.** A death counts in the year it was registered. Never join to an occurrence series.
- E&W combined (K04000001) includes non-residents. England and Wales separately exclude them (2025: 534,020 + 35,767 = 569,787 against 570,988; the gap of 1,201 is non-residents).
- `Table_10` (age-specific rates) is also E&W combined including non-residents (ONS note 5, checked against the workbook), labelled "England and Wales (includes non-residents)".
- Cornwall and Isles of Scilly is one combined `Table_2` area with the compound code "E06000052, E06000053" (ONS note 9). ONS gives no separate values, so it is not split.
- Overlap with People 01 `population-components-of-change`: only national all-cause counts. They are **not stored here** (switch `STORE_NATIONAL_TOTAL_COUNTS` in the connector). People 01 counts the year to mid-year, not the calendar year of registration.
- Areas overlap by level. Never add across levels.
- "Intentional self-harm" in Table_4 is not the National Statistics definition of suicide.

See `validation_notes.md`.
