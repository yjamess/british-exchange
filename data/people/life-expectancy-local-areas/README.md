# life-expectancy-local-areas

ONS period life expectancy for local areas of the UK, by sex and five-year age group, three-year rolling periods 2001-03 to 2022-24, with ONS confidence intervals. Abridged life tables.

| | |
|---|---|
| Publisher | Office for National Statistics (ONS), OGL v3.0 |
| Release | 10 Dec 2025 (edition "between 2001 to 2003 and 2022 to 2024"); next release to be announced |
| Source page | https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/healthandlifeexpectancies/datasets/lifeexpectancyforlocalareasoftheuk |
| Bulletin | https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/healthandlifeexpectancies/bulletins/lifeexpectancyforlocalareasoftheuk/between2001to2003and2022to2024 |
| Raw file | `raw/2026-12-09/lifeexpectancylocalareas.xlsx` (36,573,893 bytes) + `retrieval_log.csv` |
| Connector | `src/people/connectors/life_expectancy_local_areas.py` |
| Run | `cd src && uv run python -m people.connectors.life_expectancy_local_areas` |
| Output | `curated/observations.csv` (398,560 rows, 148 MB), `manifest.yaml` |
| Registry | https://app.notion.com/p/42a654717685810eb482dece3e677ff2 |
| Status | Built and reconciled. **Not Ready.** Not loaded to the cloud. Validation 04E-13 (county label) fixed 2026-12-09, awaiting targeted re-check. |

## What is stored

Sheet `1` only (one row per period x area x sex x age group). Sheet `2` is the same data pivoted; sheet `3` is an ONS-derived change table, read only as a cross-check.

- 22 three-year periods, 2 sexes, 20 age groups (`<1`, `01 to 04` ... `90+`).
- 472 areas: 359 local areas (`geo_level=local_authority` 294 England lower-tier, `unitary_authority` 22 Wales, `council_area` 32 Scotland, `local_government_district` 11 Northern Ireland), 21 English county councils (`geo_level=county`, GSS `E10…`; ONS lists them under "Local Areas", so England has 315 in all), 9 regions, 15 combined authorities, 42 Integrated Care Boards (from 2011-13 only), 14 Scottish and 7 Welsh health boards, plus England, Wales, Scotland, Northern Ireland and the UK.
- `value` = life expectancy in years at the start of the age group; `ci95_lower` / `ci95_upper` in `notes`.

## Read this first

- **Abridged, not complete.** Differs from `life-expectancy-nations-ages` and `life-expectancy-at-birth` (complete tables) by up to about 0.1 year (0.19 at 90+). **Never splice them.** The country and UK rows here are `comparator_only=yes`.
- Three-year periods overlap: no change claims between overlapping windows. ONS applied no significance testing.
- City of London and Isles of Scilly are not published (no row, not a zero).
- Levels overlap: never add across local areas, counties, regions, combined authorities, ICBs or health boards.
- **Counties overlap districts.** Each of the 21 county councils (`geo_level=county`) contains several E07 districts. Never add, rank or map counties together with districts as one layer; filter on `geo_level` first.
- Period life expectancy; 2018-20 onwards include pandemic years.

See `validation_notes.md`.
