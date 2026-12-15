# Validation notes: avoidable-mortality-by-deprivation-ew

Author: People agent, 2026-12-15. Builder's own checks, not the independent Validation QA.

## Source gate

- Confirmed before pinning: the file at `/tmp/wavec/bydeprivation2025.xlsx` is the 2025 edition. Cover sheet: "Socioeconomic inequalities in avoidable mortality in England and Wales: 2001 to 2025", release date 2 November 2026. The dataset page lists that edition as `bydeprivation2025.xlsx`.
- Live download on 2026-12-15 matched the pinned SHA-256 `fbb318ca…8462` (573,867 bytes, HTTP 200).
- Geography: only `E92000001` and `W92000004`. No UK code.
- Definitions sheet: every cause row with an age is `0-74` (97 rows). That age is stored on each observation. The ICD-10 list itself is not turned into observations.
- One rate is missing: Wales, females, injuries, quintile 5, 2005, because there are 9 deaths and ONS does not calculate a rate below 10. The count 9 is stored. Status `missing`, `gap=x`.
- 93 Wales cause rows are marked `[u]` (low reliability). The flag is on both the rate and the death count (186 observations). The rate is still the published number.
- No year is marked provisional in the workbook.
- Index vintage and LSOA vintage are parsed from notes 7 and 13. A year the note does not cover would stop the run.
- `[note 15]` is cited on Tables 4, 5, 6 and 8 and is **not** on the Notes sheet. Nothing was invented for it.
- The contents sheet calls Table 6 a decile table. The sheet title, the column and the bulletin use quintiles. Quintiles are what is stored.

## Reconciliation

Bulletin, *Avoidable mortality in England and Wales: 2025*, section 5. Avoidable rate per 100,000, registered 2025. All eight matched.

| | Most deprived (decile 1) | Least deprived (decile 10) |
|---|---|---|
| England male | 547.8 | 144.7 |
| England female | 327.5 | 95.2 |
| Wales male | 611.7 | 162.6 |
| Wales female | 393.6 | 117.9 |

Also matched to the workbook, not only the bulletin prose:

- England 2025 male avoidable slope index: 404.3 per 100,000.
- England 2025 male treatable deaths, decile 1: 3,407.5. Preventable is 7,912.5. They add to the avoidable count 11,320.
- On every decile and quintile cell (1,500 avoidable cells), preventable deaths + treatable deaths = avoidable deaths (tolerance 0.001). Rates are not forced to add; rounding can leave 0.1.
- Quintile counts are **not** always the sum of the two deciles. England, males, avoidable, 2020, quintile 1 is 23,477; deciles 1 and 2 are 12,981 and 10,492. Both cuts are stored. They must not be added.

Row count 19,460: 9,580 rates, 9,580 death counts, 300 slope-index rows (England and Wales, three measures, two sexes, 25 years).

## Kept as published

- Cause breakdowns, including the COVID-19 group only where the sheet has it (England, 2020, 20 rate rows).
- Wales infectious-disease cause rows only from 2020.
- Half-deaths from the 50/50 cause split.
