# Validation notes: health-inequalities-sii-rii-england

Author: People agent, 2026-12-15. Builder's own checks, not the independent Validation QA.

## Source gate

- Live API on 2026-12-15 matched the pinned SHA-256 for all five files (HTTP 200). Hashes are in `manifest.yaml`.
- Geography: every area code starts with `E`. No Wales, Scotland, Northern Ireland or UK row. 92031 has no England row (checked: zero).
- 7,848 rows on 92901 with category "Limits for SII regression charts" were dropped. None of the other three files had those rows.
- Blank values are `missing` (`gap=too_small`), not zero. 218 such rows (92901: 105, 93190: 107, 92031: 6, 90825: 0).
- 1,294 rows are `provisional`. They are the 2021–23 rows whose value note says the population data are provisional. 2022–24 is not marked provisional in this extract.
- Intervals: every valued row has a simulated 95% interval that contains the value. 149 local slopes are negative; they are published and kept.
- Designation: 90825 carries `quality=official statistics in development` because it matches the ONS HLE series. The metadata caveats field is empty for 92901, 93190 and 92031.

## Reconciliation (10 cells, all passed)

Against the pinned CSVs:

| Id | Place | Period | Sex | Value | Status |
|---|---|---|---|---|---|
| 92901 | England | 2022–24 | male | 10.373953779621 | final |
| 92901 | England | 2022–24 | female | 8.02918521189214 | final |
| 92901 | England | 2021–23 | male | 10.5041862974339 | provisional |
| 92901 | England | 2001–03 | male | 9.3 | final |
| 93190 | England | 2022–24 | male | 5.50995833635475 | final |
| 93190 | England | 2022–24 | female | 4.79004321524181 | final |
| 90825 | England | 2022–24 | male | 19.3 | final |
| 90825 | England | 2022–24 | female | 20.1 | final |
| 90825 | England | 2013–15 | male | 18.6 | final |
| 92031 | Hartlepool | 2019–23 | male | 19.8198 | final |

Row counts: 92901 7,866; 93190 7,848; 92031 324; 90825 20. Total 16,058.

## Method against ONS `hle-by-deprivation-ew` (not the same series)

Compared with the pinned ONS England slope index at birth:

| Fingertips | Result |
|---|---|
| 90825 HLE | **Exact match.** All 20 sex/period cells, value and both interval ends, difference 0.00. Vintages on the rows follow that ONS workbook (IMD 2015, IMD 2019, IMD 2025). Fingertips' methodology paragraph still opens with "IMD 2019"; that sentence is stale. |
| 92901 England LE | **Close, not a copy.** 24 overlapping sex/period cells. Largest gap 0.096 years, male 2021–23 (Fingertips 10.504, provisional; ONS 10.6). Other years sit within 0.1, which is the ONS rounding. 2001–03 to 2009–11 are England-only IMD 2010 and are not in the ONS workbook. |
| 93190 England LE at 65 | **Same pattern.** 24 cells. Largest gap 0.095 years, male 2021–23 (5.605 against ONS 5.7), and that row is provisional. |
| 92031 | **Not comparable.** Five-year, MSOA, within area, IMD 2025, no England row. |

Local-authority slopes are not a benchmark against the England slope. Fingertips says the England figure uses the full national range.

## Not in this extract

Relative index of inequality. A UK total. An England total for 92031.
