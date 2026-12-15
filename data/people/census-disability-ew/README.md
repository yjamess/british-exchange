# census-disability-ew

Census 2021 disability for usual residents of England and Wales, using the Equality Act two-stage question. Two Nomis files: counts (TS038) and age-standardised percentages (TS038ASP, 2013 European Standard Population).

| | |
|---|---|
| Publisher | Office for National Statistics, OGL v3.0 |
| Release | 19 Jan 2023 (Nomis metadata: ONS version 1) |
| Bulletin | https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/healthandwellbeing/bulletins/disabilityenglandandwales/census2021 |
| Dataset | https://www.ons.gov.uk/datasets/TS038/editions/2021/versions/1 |
| Raw | `raw/2026-12-15/census2021-ts038.zip`, `census2021-ts038asp.zip` |
| Connector | `src/people/connectors/census_disability_ew.py` |
| Run | `uv run python -m people.connectors.census_disability_ew` |
| Output | `curated/observations.csv` (3,670 rows), `manifest.yaml` |
| Status | Built and checked against the bulletin. **Not Ready.** Not loaded to the cloud. Validation has not run. |

## What each row is

`series=TS038` is a count. `series=TS038ASP` is an age-standardised percentage. Every row has `wording=equality_act_two_stage`.

Someone is disabled if a condition lasting, or expected to last, at least 12 months reduces day-to-day activities a little or a lot. That is two questions. Scotland 2022 and Northern Ireland 2021 asked one question, the 2011 wording. Do not join them to this file.

| `kind` | `role` | Published category |
|---|---|---|
| `total` | total | All usual residents |
| `disabled` | parent | Disabled under the Equality Act (the two rows below) |
| `limited_a_lot` | category | Day-to-day activities limited a lot |
| `limited_a_little` | category | Day-to-day activities limited a little |
| `not_disabled` | parent | Not disabled (the two rows below) |
| `condition_not_limited` | category | Has a long-term condition, activities not limited |
| `no_long_term_condition` | category | No long-term condition |

The age-standardised file has only `limited_a_lot`, `limited_a_little` and `not_disabled`. It does not publish a single "disabled" percentage, so none is calculated. At England, Wales and England and Wales, adding the two limitation percentages gives the bulletin's 17.7%, 21.1% and 17.8%.

Places match general health: country, nine English regions, 331 lower-tier authorities, 24 English counties. Output areas, LSOAs and MSOAs stay in the count zip.

## Read this first

- Do not add a `role=parent` row to its categories. The parent is already the sum.
- Do not plot a count against an age-standardised percentage. England's crude disabled share is 17.3% (9,774,510 / 56,490,048). The bulletin's 17.7% is age-standardised.
- The usual-resident total is not the same number as in `census-general-health-ew` (England differs by 2, Wales by 1). Use this table's own total.
- Places do not add up across geographies. Inside one place, the parts do add up.
- 2011 used a different question. Those figures are not stored.

See `validation_notes.md`.
