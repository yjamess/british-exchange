# life-expectancy-nations-ages

ONS period life expectancy (ex) at every single year of age 0–100, for the UK and each of the four nations, males and females, three-year windows 1980–82 to 2022–24.

| | |
|---|---|
| Publisher | Office for National Statistics (ONS), National life tables, OGL v3.0 |
| Release | 10 Dec 2025 (2022–24 edition). The 2023–25 edition was not yet published on 2026-12-02 (due 10 Dec 2026); re-pin then. |
| Source page | https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/lifeexpectancies/datasets/periodexpectationoflifeexbysingleyearofage |
| Raw file | `raw/2026-12-02/timeseries3yearex19802022.xlsx` (+ `retrieval_log.csv`) |
| Connector | `src/people/connectors/life_expectancy_nations_ages.py` |
| Run | `cd src && uv run python -m people.connectors.life_expectancy_nations_ages` |
| Output | `curated/observations.csv` (43,344 rows), `manifest.yaml` |
| Status | Built and reconciled. **Not Ready.** Not loaded to the cloud. Validation has not run. |

## What is in it

`notes` carries `sex=`, `age=` (0–100), `series=`, `basis=`. Geographies: K02000001 (UK, ages 1–100 only), E92000001, W92000004, S92000003, N92000002. There is no Great Britain or England and Wales sheet in the workbook.

## What it is not

- Not cohort life expectancy.
- Not the abridged local-areas life tables (about 0.1 year different; never splice).
- Nations are never summed.
- No confidence intervals: ONS publishes none for these tables.

## UK age 0 is not stored here

The 86 UK (K02000001) age-0 rows (43 windows × 2 sexes) are held in the Ready `life-expectancy-at-birth` series (same ONS release, all 86 rows matched). They are excluded here (Orchestrator decision 2026-12-02, QA finding 04A-10): one source, one owner. England, Wales, Scotland and Northern Ireland age 0, and UK ages 1–100, are stored here.

See `validation_notes.md` for the reconciliation.
