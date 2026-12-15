# Validation notes: hle-by-deprivation-ew

Author: People agent, 2026-12-02. Builder's own checks, not the independent Validation QA.

## Source gate

- URLs, release date, licence, pin hashes: `manifest.yaml` `raw_evidence`.
- Geography: LSOAs on Census 2021 boundaries (32,844 England; 1,909 Wales). Deaths of non-residents excluded (note 2).
- Denominators: ONS population estimates, deaths, and Annual Population Survey health for HLE.
- Suppression markers: none occur in the used sheets.
- Status: none marked provisional. HLE is flagged official statistics in development (`quality=` in notes). The workbook cover does not state a designation for the LE sheets (NOT VERIFIED).
- Intervals: only those ONS publishes (`ci95_lower`, `ci95_upper`). The connector checks that each interval contains its value.

## Reconciliation (24 checks, all passed)

2022–24, at birth, against the workbooks' own sheets:

| | Male | Female |
|---|---|---|
| England LE decile 1 | 73.2 | 78.3 |
| England LE decile 10 | 83.6 | 86.4 |
| England HLE decile 1 | 49.8 | 48.2 |
| England HLE decile 10 | 69.2 | 68.5 |
| Wales LE quintile 1 | 73.6 | 78.4 |
| Wales LE quintile 5 | 81.9 | 85.1 |
| Wales HLE quintile 1 | 49.7 | 47.3 |
| Wales HLE quintile 5 | 67.8 | 66.3 |

SII at birth:
- England LE: male 10.4, female 8.0. England HLE: male 19.3, female 20.1.
- Wales LE: male 9.6, female 8.0. Wales HLE: male 20.6, female 23.1.

Fix during the build: the first run stopped with "No index vintage for period 2016 to 2018" because my pattern for ONS note 4 required the words "Index of Multiple Deprivation (" but the England note says "are based on IMD 2019". The pattern was loosened, and the guard (fail instead of guessing a vintage) worked as intended.

## Fingertips cross-check (validation only, nothing stored)

Retrieved 2026-12-02 about 18:59–19:01 UTC from `https://fingertips.phe.org.uk/api/all_data/csv/for_one_indicator?indicator_id=<id>`. Rows labelled "Limits for SII regression charts" ignored. Scratch files deleted afterwards.

| Fingertips indicator | Result |
|---|---|
| 92901, Inequality in life expectancy at birth (England) | **Agrees.** 24 comparisons with the ONS England LE SII; largest absolute difference 0.10, in 2021–23 (Fingertips flags provisional population data). 2022–24: male 10.374 against ONS 10.4, female 8.029 against ONS 8.0. Fingertips holds more decimals. |
| 92031, Inequality in healthy life expectancy at birth | **Not comparable.** It is a 2019–23 five-year period, MSOA-based, with the within-area SII for local authorities, and has no England row. The handover's assumption that it matches ONS was wrong. |
| 90825, Inequality in healthy life expectancy at birth ENGLAND | **Exact match.** 20 comparisons with the ONS England HLE SII, all differences 0.00, with identical intervals. |

Caveat: the 90825 match is exact, probably because it republishes the ONS workbook rather than recalculating it. It confirms the transcription, not the ONS method. NOT VERIFIED: that 90825 is sourced from this ONS workbook (its metadata was not read).

## Found along the way

1. The workbooks cover the whole series (LE 2011–13 and HLE 2013–15 to 2022–24), not only 2022–24. Both nations hold LE and HLE with SII and range.
2. Index vintage breaks, above.
3. The previous edition (4 Jul 2025, different filenames) is not pinned.
