# deaths-scotland

National Records of Scotland age-standardised death rates (2013 European Standard Population, per 100,000) and death counts: Scotland by selected cause, council areas and NHS board areas (all causes), NHS board areas by selected cause. Year of registration, 1994-2025 (Scotland) and 2006-2025 (areas).

| | |
|---|---|
| Publisher | National Records of Scotland (NRS), OGL v3.0 |
| Release | 2025 edition, published 09:30 Tuesday 3 Nov 2026 (workbook cover sheet) |
| Source page | https://nrscotland.gov.uk/publications/age-standardised-death-rates-calculated-using-the-european-standard-population/ |
| Raw file | `raw/2026-12-09/age-standard-death-rates-tables-2025.xlsx` (1,002,844 bytes) + `retrieval_log.csv`. Download: `https://nrscotland.gov.uk/media/ijwf11gz/age-standard-death-rates-tables-2025.xlsx` ("Age Standard Death Rates Tables, 2025") |
| Connector | `src/people/connectors/deaths_scotland.py` |
| Run | `cd src && uv run python -m people.connectors.deaths_scotland` |
| Output | `curated/observations.csv` (21,356 rows), `manifest.yaml` |
| Registry | https://app.notion.com/p/42a654717685812da571d3836bd05b8f |
| Status | Built and reconciled. **Not Ready.** Not loaded to the cloud. Validation has not run. |

## Tables

| Sheet | Content | Years | Stored |
|---|---|---|---|
| Table1 / Table2 | Scotland, all causes + 12 selected causes, by sex; all ages / under 75 | 1994-2025 | rates with 95% limits; deaths (not the all-cause total) |
| Table3CA / Table4CA | council areas (32 + one combined), all causes; all ages / under 75 | 2006-2025 | rates with limits; deaths |
| Table3HB / Table4HB | NHS board areas (14), all causes | 2006-2025 | rates with limits; deaths |
| Table5 / Table6 | NHS board areas by selected cause, persons | 2006-2025 | rates with limits; deaths |
| Table7-12 | SIMD quintile, urban-rural | 2001/2011-2025 | **not read** (index vintages mixed; separate registry row if wanted) |

## Read this first

- **Registrations, not occurrences** (workbook column "Registration year"). Never join to an occurrence series.
- **Scotland only.** No UK total, no sum with England and Wales (ONS) or Northern Ireland (NISRA).
- ESP2013 with one 90+ top band. "Persons" is its own rate; "Age and sex standardised" (`sex=age_sex_standardised`) is the mean of male and female (checked).
- `[l]` (low reliability) rates are kept as `suppressed` rows with an empty value (19 in Table5, 81 in Table6); their death counts are stored.
- Scotland all-cause death counts are **not stored** (People 01 owns total deaths; same ruling as `deaths-registered-ew`). Switch `STORE_NATIONAL_TOTAL_COUNTS`.
- Under-75 rates carry their own unit and `age_scope=under 75`.
- Council areas and NHS boards overlap; the combined area "Clackmannanshire and Stirling" (code `S12000005, S12000030`) also overlaps its two members. Never add across levels.
- Probable suicide: use NRS's definition and label only; no methods, no rate under 20 deaths, no ranking language; signpost Samaritans 116 123.

See `validation_notes.md`.
