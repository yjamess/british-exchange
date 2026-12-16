# healthy-life-expectancy-uk

ONS healthy life expectancy (HLE: years expected in self-reported "good" or "very good" health) by age band and sex, for the UK, the four nations, English regions, local authorities and health geographies. 12 three-year windows, 2011–13 to 2022–24, with the 95% limits ONS publishes.

| | |
|---|---|
| Publisher | Office for National Statistics (ONS), Health state life expectancies, OGL v3.0 |
| Release | 19 Feb 2026 |
| Source page | https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/healthandlifeexpectancies/datasets/healthstatelifeexpectancyallagesuk |
| Raw file | `raw/2026-12-02/healthylifeexpectancyuk.xlsx` (+ `retrieval_log.csv`) |
| Connector | `src/people/connectors/healthy_life_expectancy_uk.py` |
| Run | `cd src && uv run python -m people.connectors.healthy_life_expectancy_uk` |
| Output | `curated/observations.csv` (146,520 rows, about 60 MB, gitignored), `manifest.yaml` |
| Status | Built and reconciled. **Not Ready.** Not loaded to the cloud. Validation has not run. |

## Read this first

- **Official statistics in development.** The estimates use an interim logistic-regression method (December 2024 change). The whole series was revised. Do not compare with releases from before that change, or with the Northern Ireland Department of Health HLE series.
- **No life expectancy in this workbook.** "Years in poor health" (LE − HLE) is derived by the Exchange and is not stored. The like-for-like life expectancy is the abridged local-areas release (Wave B), not the complete life tables in `life-expectancy-nations-ages`.
- Area types overlap (regions, combined authorities, ICBs, health boards). Never add areas together.
- Three-year windows overlap. No significance claims between neighbouring windows.

`notes` carry `sex=`, `band=` (`<1` is at birth, `65 to 69` is at 65), `series=`, `country`, `area_type`, `geo_level`, `ci95_lower`, `ci95_upper`, `quality=official statistics in development`.

See `validation_notes.md`.
