# Validation notes: life-expectancy-nations-ages

Author: People agent, 2026-12-02. These are the builder's own checks, not the independent Validation QA.

## Source gate

- URL, publisher, release date, licence, pin hash: see `manifest.yaml` `raw_evidence`.
- Sheets: UK, England, Wales, Scotland, Northern Ireland, each for males and females (10 sheets). 43 windows × 101 ages × 10 = 43,430 cells; 43,344 observations are stored after the 86 UK age-0 cells are excluded (see below).
- Standardisation: none (life table). Denominators: ONS mid-year population estimates (revised for Census 2021). Age 90+ uses Kannisto–Thatcher (ONS note 6).
- Suppression markers: none occur.
- Status: ONS publishes none as provisional, so all rows are `final`.

## Reconciliation (22 checks, all passed; run by the connector)

Rule: a stored value passes if it is within half a unit of the published decimals. A bulletin value rounded to 1 d.p. is passed if |stored − bulletin| ≤ 0.05.

Against the ONS bulletin (16 checks):
- UK 2022–24: female 0 = 83.0, male 0 = 79.1, female 65 = 21.2, male 65 = 18.7.
- UK 2019–21: female 0 = 82.7, male 0 = 78.7, female 65 = 20.8, male 65 = 18.3.
- England 2022–24 at birth: female 83.3, male 79.4.
- Wales: female 82.2, male 78.3. Scotland: female 81.1, male 77.1. Northern Ireland: female 82.6, male 78.8.

Against the Ready `life-expectancy-at-birth` series (2 decimal places, 6 checks):
- UK age 0 for the windows 1980–82, 2020–22 and 2022–24, both sexes (for example male 2022–24 = 79.12, female 83.02).
- Full comparison, all 43 windows × 2 sexes = 86 rows: every row matches. The live ONS National life tables UK file has the same SHA-256 as the file pinned for the Ready series.

First failure and fix: Wales male 78.25 against the bulletin's 78.3. That is rounding, not a data fault. The check was changed to a half-unit tolerance instead of comparing rounded floats.

## UK age-0 duplicate: resolved (QA finding 04A-10, Orchestrator decision 2026-12-02)

The 86 UK (K02000001) age-0 rows (43 windows × 2 sexes) duplicated the Ready `life-expectancy-at-birth` series. They are now excluded in code (`exclude_uk_age_zero` in the connector), not by hand-editing the CSV. England, Wales, Scotland and Northern Ireland at age 0, and UK ages 1–100, are kept.

| | Rows | SHA-256 of `curated/observations.csv` |
|---|---|---|
| Before | 43,430 | `79184e0088f33e3beffa654412a8c01210fdbe7d4b55fcc9eb948fca090f04b7` |
| After | 43,344 | `bdc02d119e8c6c417ef8410af0d4cc805ebdad8022c254357319aac6ccbb7a19` |

- Difference is exactly 86. Compared row by row with the old file: the only rows removed are `K02000001`, `age=0`, both sexes, 43 windows; every kept row is unchanged.
- The connector still runs all 22 reconciliation checks on the full parse before dropping the rows, so the UK age-0 values are still checked against the bulletin and the Ready series. All 22 pass, including age 0 for England, Wales, Scotland and Northern Ireland against the bulletin.
- Two runs in a row give the same SHA-256 for the curated file and the manifest.
- The full-86-row comparison above (all 43 windows × 2 sexes matched the Ready series, 0 mismatches) was run before the exclusion. After the exclusion, UK age 0 is read from `life-expectancy-at-birth` only.

## Found along the way (not in the kickoff or handover)

1. The workbook has no GB or England-and-Wales sheet.
2. England includes deaths of non-residents in England and Wales; Wales excludes them (ONS note 2).
3. The 2023–25 edition is not out. The 10 Dec 2025 edition is current.
4. Pairing with healthy life expectancy: see `healthy-life-expectancy-uk` notes. This file uses complete life tables.

## Not verified

- Whether OSR's April 2011 accreditation for the life tables is current (ONS page still says so; not checked at OSR).
