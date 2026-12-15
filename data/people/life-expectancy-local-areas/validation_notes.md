# Validation notes: life-expectancy-local-areas

Author: People agent, 2026-12-09. Builder's own checks, not the independent Validation QA. Nothing is marked Ready and nothing is loaded to the cloud.

## Output

| | |
|---|---|
| `curated/observations.csv` | **398,560 rows** (all `final`, none missing or suppressed), 147,475,710 bytes |
| SHA-256 (csv) | `c91dbf9a2cdc778de3611bcbf075a593fbf3ce3616c90a8c4762809b9bf83c77` (after the 04E-13 county label fix; was `8307e7ee…21f5`) |
| Raw SHA-256 | `2788875eefa4f6a8288900afbbda2eb76da0b3c340ab3bff34b70681d42dcd08` (same bytes from two separate downloads, 2026-12-09) |
| Retrieved | 2026-12-09T19:16:02Z (HTTP 200); see `raw/2026-12-09/retrieval_log.csv` |
| Repeat run | same CSV hash; raw file not re-downloaded; retrieval time kept from the log |
| Duplicate keys | 0 (area x period x sex x age group) |

## Source gate

- Landing page (checked 2026-12-09): one edition, "Between 2001 to 2003 and 2022 to 2024", released 10 December 2025, xlsx 34.9 MB, "Next release: To be announced". The cover sheet says the same.
- Download: `https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/healthandsocialcare/healthandlifeexpectancies/datasets/lifeexpectancyforlocalareasoftheuk/between2001to2003and2022to2024/lifeexpectancylocalareas.xlsx` (the only xlsx on the page).
- Not used: the single-year companion ("official statistics in development", bulletin section 7), per the kickoff.
- Basis: abridged life table, deaths registered in three consecutive calendar years and mid-year population estimates (ONS note 1). Boundaries as at August 2025 (note 4). Accredited official statistics (OSR review June 2013).
- Intervals: the workbook column is "Lower / Upper confidence interval"; the bulletin heading is "95% confidence intervals". Stored as `ci95_lower` / `ci95_upper` unchanged.
- No provisional flag exists in the workbook. All rows `final`.

## Reconciliation (all passed; run by the connector)

Against the ONS bulletin (10 Dec 2025), 2022 to 2024, life expectancy at birth:
- **Table 1, 14 areas x 2 sexes = 28 values** (nine English regions, England, Northern Ireland, Scotland, Wales, UK) equal the stored values exactly (one decimal). Example: UK 79.2 male, 83.0 female; London 80.5 / 84.7; North East 77.7 / 81.6.
- **Table 1 2019 to 2021 column**, four cells: North East male 77.3, London male 79.2, England female 82.9, Scotland male 76.6.
- **Main points, 16 local-area extremes** (lowest and highest in each of England, Northern Ireland, Scotland and Wales, both sexes): Blackpool 73.7 / 79.1, Hart 83.7, Kensington and Chelsea 87.1, Belfast 76.5 / 80.5, Lisburn and Castlereagh 80.5, Fermanagh and Omagh 83.8, Glasgow City 74.3 / 78.7, East Renfrewshire 81.5 / 84.9, Merthyr Tydfil 75.0, Blaenau Gwent 79.2, Vale of Glamorgan 80.3, Monmouthshire 84.6. Each named area holds the published value and no area is more extreme.
- **Regional gaps**: South East male minus North East male = 3.0; London female minus North East female = 3.1 from the stored one-decimal values (bulletin says 3.0, computed on unrounded data, so the check allows 0.1).
- **Sheet 3 vs sheet 1**: all 400 values (200 sheet-3 rows = 5 areas x 2 sexes x 20 age groups, each read for 2 periods, 2013-15 and 2022-24) equal.

Structure:
- 22 periods for every area except the 42 Integrated Care Boards (12, from 2011-13); 2 sexes x 20 age groups for every area; 472 areas; 359 local areas (`local_authority` 294 England lower-tier, `unitary_authority` 22, `council_area` 32, `local_government_district` 11) plus 21 English county councils (`county`, E10); City of London (E09000001) and Isles of Scilly (E06000053) absent (ONS note 2).
- Every value lies inside its own interval (0 exceptions). No `[x]` or `[z]` symbol occurs.

Independent re-read: 202 rows drawn at random (seed 7, plus the first and last row) from the raw sheet 1 compared with the curated file for value, lower and upper limit: 0 mismatches. First row: Hartlepool, male, `<1`, 2001 to 2003: 73.4 [72.7, 74.2]. Last row: Wales, female, `90+`, 2022 to 2024: 4.6 [4.5, 4.7].

## Fix log: Validation 04E-13 (2026-12-09)

- Problem: ONS "Local Areas" for England holds 315 areas = 294 lower-tier (E06 62, E07 164, E08 36, E09 32) + 21 county councils (E10). All 315 were labelled `local_authority`, and the manifest said counties were excluded.
- Fix (label only): `geo_level=county` for England "Local Areas" whose GSS code starts `E10`; the other 294 stay `local_authority`. The connector now also checks 21 counties, 359 other local areas, 315 English in all, and that the `E10` prefix and `county` agree on every row.
- Before / after (areas): `local_authority` 315 to 294; `county` 0 to 21. 18,480 rows (21 areas x 880) changed, in `notes` only; the 380,080 other rows and every `value`, interval, code, label, period and unit are byte-identical (compared row by row with the earlier file).
- Counties contain districts: never add, rank or map counties together with districts as one layer. The bulletin's named extremes are lower-tier areas; the extremes check now runs on lower-tier and the other nations' local areas only (still passes).
- City of London (E09000001) and Isles of Scilly (E06000053) still absent.

## Meaning of the age group (checked, not assumed)

ONS labels rows by age group but gives no definition. Compared with the complete national life tables stored in `life-expectancy-nations-ages` (2022-24, England, Wales, Scotland, Northern Ireland, both sexes, exact ages 0, 1, 5 ... 90): taking the age group as life expectancy at the **first age of the group** (`age_from`) gives differences of -0.06 to +0.13 for ages 0 to 85 and +0.04 to +0.19 at 90+ (198 pairs, mean +0.02). Reading it as the group mid-point would put the figures roughly two years out (life expectancy falls by about one year for each year of age). So `age_from` is the right reading, and 0.1 year is the abridged-versus-complete gap.

Example, 2022-24 UK age 0 (UK complete age 0 is in `life-expectancy-at-birth`): complete 79.12 male, 83.02 female; abridged here 79.2, 83.0.

## Found along the way

1. The Northern Ireland female maximum ties: Fermanagh and Omagh and Lisburn and Castlereagh are both 83.8 at one decimal. The bulletin names Fermanagh and Omagh (unrounded data). A consumer ranking areas on one-decimal values must not claim a sole highest.
2. The file is the largest curated CSV in `data/people` (148 MB, 398,560 rows, about 2.5 times the next largest, `healthy-life-expectancy-uk` at 59.6 MB). Cloud load will need a bulk path. Notes were kept compact (sex, age group, age_from, geo_level, country, intervals).
3. `Country` rows (England, Wales, Scotland, Northern Ireland, UK) are comparators only. For country figures use the complete national tables.
4. 430 areas have 22 periods and 42 ICBs have 12: no area has a gap inside its range.
5. ONS says boundaries are as at August 2025 for the whole series but does not say how merged areas are rebuilt for early periods.

## Not verified

- A read of the rendered ONS web table or the Quality and methods guide (not fetched).
- Whether ONS plans a 2023-25 local edition date (page says "to be announced").
- Interval method (not described in the workbook; bulletin describes the concept only).
