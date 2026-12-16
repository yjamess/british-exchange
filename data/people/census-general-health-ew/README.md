# census-general-health-ew

Census 2021 self-reported general health for usual residents of England and Wales. Two Nomis files: counts (TS037) and age-standardised percentages (TS037ASP, 2013 European Standard Population).

| | |
|---|---|
| Publisher | Office for National Statistics, OGL v3.0 |
| Release | 19 Jan 2023 (Nomis metadata: ONS version 1) |
| Bulletin | https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/healthandwellbeing/bulletins/generalhealthenglandandwales/census2021 |
| Dataset | https://www.ons.gov.uk/datasets/TS037/editions/2021/versions/1 |
| Raw | `raw/2026-12-15/census2021-ts037.zip`, `census2021-ts037asp.zip` |
| Connector | `src/people/connectors/census_general_health_ew.py` |
| Run | `uv run python -m people.connectors.census_general_health_ew` |
| Output | `curated/observations.csv` (4,037 rows), `manifest.yaml` |
| Status | Built and checked against the bulletin. **Not Ready.** Not loaded to the cloud. Validation has not run. |

## What each row is

`series=TS037` is a count of people. `series=TS037ASP` is an age-standardised percentage. They are not the same unit. The bulletin's percentages are the age-standardised ones. The millions beside them are the counts.

| `kind` | Published category |
|---|---|
| `total` | All usual residents (counts only) |
| `very_good` | Very good health |
| `good` | Good health |
| `fair` | Fair health |
| `bad` | Bad health |
| `very_bad` | Very bad health |

Places: England, Wales, England and Wales, nine English regions, 331 lower-tier local authorities, 24 English counties (`E10`). Output areas, LSOAs and MSOAs stay in the count zip.

## Read this first

- England and Wales only. Not the UK.
- A person's own rating of their health on 21 March 2021. Not a diagnosis, not healthy life expectancy, and not a death rate.
- Do not add places together. Disclosure control moves a few people: the nine regions sum to 1 more resident than England, and England plus Wales is 1 fewer than England and Wales.
- Inside one place, the five categories do add up to that place's total.
- Age-standardised percentages are rounded to one decimal and need not sum to 100.
- England "very good" is 48.5% if you divide the count by the total, and 47.5% age-standardised. Use 47.5% to compare places.

See `validation_notes.md`.
