# avoidable-mortality-by-deprivation-ew

ONS age-standardised avoidable, preventable and treatable mortality by deprivation, England and Wales, registrations 2001 to 2025. Released 2 November 2026.

England (IMD) and Wales (WIMD) are two series. They are not added, and neither is a UK figure. Deciles and quintiles are both stored, and they are not added either.

Avoidable mortality here is a **classification of cause** (ages 0–74). It is not a judgement that a particular death could have been avoided.

| | |
|---|---|
| Publisher | Office for National Statistics, OGL v3.0 |
| Dataset | https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/deaths/datasets/socioeconomicinequalitiesinavoidablemortalityinenglandandwales |
| Bulletin | https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/causesofdeath/bulletins/avoidablemortalityinenglandandwales/2025 |
| Release | 2 Nov 2026. File `bydeprivation2025.xlsx` (2025 edition). The 2024 and 2023 editions are on the same page and are not pinned. |
| Retrieved | 2026-12-15 (timestamp and HTTP 200 in `manifest.yaml`) |
| Raw | `raw/2026-12-15/bydeprivation2025.xlsx` |
| Connector | `src/people/connectors/avoidable_mortality_by_deprivation_ew.py` |
| Run | `cd src && uv run python -m people.connectors.avoidable_mortality_by_deprivation_ew` |
| Output | `curated/observations.csv` (19,460 rows), `manifest.yaml` |
| Status | Built and reconciled. **Not Ready.** Not loaded to the cloud. Validation has not run. |

## Read this first

- Rates are per 100,000, 2013 European Standard Population. Death counts are a second row with unit `deaths`. Some counts end in .5 because ONS splits some causes 50/50 between preventable and treatable.
- The slope index in this file is a gap in the **rate**, not a gap in years of life. Do not plot it against the life-expectancy slope index.
- `deprivation_index=` and `lsoa_vintage=` change inside the series. Both are read from the workbook notes.
- Wales sheets say "IMD" in the column title. Note 7 says the Wales index is WIMD, and the rows are labelled WIMD.
- Group 1 is the most deprived.
- The cause group "Provisional assignment of new diseases" is the published COVID-19 group. It appears only for England in 2020. The word provisional is the category name.

See `validation_notes.md`.
