# deaths-northern-ireland

NISRA Registrar General Annual Report 2025, Deaths tables: deaths registered in Northern Ireland by Health and Social Care Trust and Local Government District, crude death rates by sex and age band, and age-standardised mortality rates (2013 European Standard Population, per 100,000) by sex for Northern Ireland and districts.

| | |
|---|---|
| Publisher | Northern Ireland Statistics and Research Agency (NISRA), OGL v3.0 |
| Release | Registrar General Annual Report 2025, Deaths: 19 Nov 2026 (final; next release Autumn 2027) |
| Source page | https://www.nisra.gov.uk/publications/registrar-general-annual-report-2025-deaths |
| Raw file | `raw/2026-12-09/Section_5_-_Death_Tables_2025_0.xlsx` (864,631 bytes) + `retrieval_log.csv`. Published as "Deaths 2025 Tables", file `Section 5 - Death_Tables_2025_0.xlsx`: `https://www.nisra.gov.uk/system/files/statistics/2026-11/Section%205%20-%20Death_Tables_2025_0.xlsx` |
| Connector | `src/people/connectors/deaths_northern_ireland.py` |
| Run | `cd src && uv run python -m people.connectors.deaths_northern_ireland` |
| Output | `curated/observations.csv` (2,335 rows), `manifest.yaml` |
| Registry | https://app.notion.com/p/42a65471768581b7aa54d7da1d6a6831 |
| Status | Built and reconciled. **Not Ready.** Not loaded to the cloud. Validation has not run. |

## Tables

| Table | Content | Years | Stored |
|---|---|---|---|
| 5.3 | crude death rate by sex and age band, Northern Ireland (per 1,000) | 2015-2025 | yes |
| 5.4a / 5.4b | deaths by sex, age band, Trust / District | 2025 | yes (Northern Ireland all-ages total not stored) |
| 5.6a | deaths by Trust, persons | 1974-2025 | yes |
| 5.6b | deaths by District, persons | 2008-2025 | yes (Northern Ireland column not stored) |
| 5.7b | ASMR (ESP2013, per 100,000) by sex, Northern Ireland and District | 2015-2025 | yes, **no intervals published** |
| 5.7a | ASMR by Trust | - | NISRA: "Not available" (no rebased Trust populations) |
| 5.1 | deaths by sex 1887-2025 | - | read for checks; not stored |
| others | single age, months, certificates, birth country, place, excess deaths, ethnicity | - | not read |

## Read this first

- **Registrations, not occurrences.** Deaths that occurred in Northern Ireland (including non-residents; excluding residents who died elsewhere), counted in the year registered. Never join to an occurrence series.
- **Northern Ireland only.** No UK total, no sum with England and Wales or Scotland.
- **ASMR is NISRA's ESP2013 rate with no confidence limits, districts and Northern Ireland only.** There is no Trust rate; none is invented. Crude rates are not age-standardised.
- Northern Ireland all-cause death counts (17,754 in 2025) are **read and checked but not stored** (People 01 owns total deaths; same ruling as `deaths-registered-ew`). Switch `STORE_NATIONAL_TOTAL_COUNTS`.
- Trusts are keyed by NHS ODS organisation codes `ZT001`-`ZT005` because NISRA prints no geography code. Districts use GSS codes `N09000001`-`N09000011`.
- A small count can be 0 and is published as 0 (for example females aged 1-4 in 2023); it is a real figure, not a gap.

See `validation_notes.md`.
