# Independent QA — People 04 Health, Wave C inequalities

**Date:** 2026-12-15
**Role:** Validation. Read-only. No edits to source data, connectors, the UI, or the Registry. No Supabase load. No Notion update.

## Recommendation

| Indicator | Verdict | Cloud load |
| --- | --- | --- |
| `health-inequalities-sii-rii-england` | **Ready with caveats** | Load the curated CSV to Postgres. Leave Notion unchanged until a cloud read works with no local-file fallback. |
| `avoidable-mortality-by-deprivation-ew` | **Ready with caveats** | Same. These rows are ordinary observations, not a Storage blob. |

Both files reproduce the publisher's cells. The caveats below are already in the manifests. Nothing has to be rebuilt before the load. Validation does not load the data and does not mark Notion Ready.

The slope index in the Fingertips file is in **years**. The slope index in the avoidable-mortality file is in **deaths per 100,000**. They answer different questions and stay on separate charts.

## Summary counts

| Dataset | Checks | Pass | Warn | Fail |
| --- | ---: | ---: | ---: | ---: |
| `health-inequalities-sii-rii-england` | 14 | 11 | 3 | 0 |
| `avoidable-mortality-by-deprivation-ew` | 13 | 11 | 2 | 0 |
| **Total** | **27** | **22** | **5** | **0** |

A warning here is a limit the page has to keep. It is not a wrong number.

## How this was checked

The curated files were compared with the pinned raw files directly. The People connectors were not imported and were not run. The same six files were downloaded again from the live Fingertips API and from the ONS file URL on 15 December 2026. Every live hash matched the pin.

Tools, all from the standard library except the workbook reader:

- SHA-256 via [`hashlib`](https://docs.python.org/3/library/hashlib.html)
- CSV via the [`csv`](https://docs.python.org/3/library/csv.html) module
- Workbooks via [openpyxl](https://openpyxl.readthedocs.io/), read-only

The ONS bulletin was read live: [Avoidable mortality in England and Wales: 2025](https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/causesofdeath/bulletins/avoidablemortalityinenglandandwales/2025), release date 2 November 2026.

The England healthy-life and life-expectancy slopes were read from the pinned ONS workbook `data/people/hle-by-deprivation-ew/raw/2026-12-02/hleimd2224eng.xlsx` (cover sheet: released 15 April 2026), sheets 3 and 6. That comparison uses the workbook cells, not the People agent's own curated copy of that series.

---

## `health-inequalities-sii-rii-england`

Slope index of inequality, in years, for life expectancy and healthy life expectancy. England only. Office for Health Improvement and Disparities, Fingertips.

### Evidence frozen

| Item | Value |
| --- | --- |
| Raw | `raw/2026-12-15/92901.csv`, `93190.csv`, `92031.csv`, `90825.csv`, `indicator_metadata.csv` |
| Live API | `https://fingertips.phe.org.uk/api/all_data/csv/for_one_indicator?indicator_id=<id>` and the metadata URL for `90825,92031,92901,93190`. HTTP 200. Hashes identical to the pin. |
| Metadata "Date updated" | 92901 and 93190: 20 April 2026. 90825: 21 April 2026. 92031: 21 October 2026. |
| Curated | `curated/observations.csv`, **16,058 rows**, 9,829,823 bytes, SHA-256 `25d7bc6c80650ec29d84aba310d0e020cbc3b94e33bea2f4d996a1bb4f356002` |
| Value type on all four | `Slope Index of Inequality`. Unit in the metadata: `Years`. |

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| 92901.csv | 3,521,399 | `3b8cc592c1b30b29ef0ae0ea0971c90b05f858fc92d0acbb38f29c7dd4d7ddee` |
| 93190.csv | 1,676,428 | `925f13d43f0fe4a14da7245fe8488cb1d19496901851923d674a0a19cf373d05` |
| 92031.csv | 71,509 | `efc15bdc8dc30f0fe259beacc12881372fab96a931388b56d6eaa943445e3aa4` |
| 90825.csv | 3,958 | `a73d7970ae5f0534bf3cfb727ea696784f15f6dc659bbf286f28daf99967e0af` |
| indicator_metadata.csv | 33,112 | `fd1b91605511fd09a8e81b8ad1e72a519f5637b2d6e119c49d515be25e7a3387` |

Measurement rows kept: 92901 **7,866**, 93190 **7,848**, 92031 **324**, 90825 **20**.

### Checks

| ID | Check | Result | Notes |
| --- | --- | --- | --- |
| S1 | Raw SHA-256 equals the manifest, the retrieval log, and a live re-download | **Pass** | All five files. Byte sizes match the log. |
| S2 | Curated header, statuses, dates, and keys | **Pass** | Header is the shared Observation contract. 16,058 rows. Statuses: final 14,546, provisional 1,294, missing 218. No duplicate `(period, geography, notes)` keys. |
| S3 | Every kept raw row matches the curated value, both interval ends, status, period, area name, and unit | **Pass** | 0 missing, 0 extra, 0 value mismatches (tolerance 0.000001 years). |
| S4 | Chart-helper rows are absent | **Pass** | 92901 has 7,848 extra rows whose category type is `Limits for SII regression charts`, all category `Min`. Example: England, male, 2011–13, value 74.65. Those are life-expectancy levels for drawing the line. They are not in the curated file. The other three files have none. Curated life-expectancy slopes run from −1.99 to 17.37 years. |
| S5 | England only | **Pass** | Every area code starts with `E`. No UK code. 90825 is England (`E92000001`) only, 20 rows. 92031 has no England row. |
| S6 | Units are years | **Pass** | `years (slope index of inequality, life expectancy)` on 15,714 rows. `years (slope index of inequality, healthy life expectancy)` on 344 rows. No rate and no death count in this file. |
| S7 | Provisional flag follows the cell note | **Pass** | 1,294 provisional rows, all period 2021–23, all on 92901 (647) and 93190 (647). The value note is `Value based on provisional population data`. Every 2022–24 row with a value is final. 90825 is final in every year, including 2021–23. The metadata also mentions provisional mortality for 2025; this extract has no 2025 period. |
| S8 | Deprivation vintage on each row | **Pass** | 92901 and 93190 match the year spans in the Fingertips methodology text. 90825 matches ONS note 4. 92031 is IMD 2025 for its only period, 2019–23. There is no 2010–12 period (Fingertips says those population estimates are not consistent). 92901's IMD 2010 years, 2001–03 to 2009–11, are England only (18 rows). |
| S9 | 90825 against ONS England healthy-life slope at birth | **Pass** | 20 of 20 values and 20 of 20 interval ends match sheet 6, age group `<1`, column `SII HLE`. Difference 0.00. None of the 20 equals the proportion column instead. Vintages match note 4. |
| S10 | 92901 and 93190 England rows against the ONS life-expectancy slope | **Warn** | 48 overlapping sex/period cells (24 at birth, 24 at age 65), all within 0.1 year. 2022–24 matches the ONS figure at one decimal. The series are still different calculations. See below. |
| S11 | Relative index | **Pass** | No relative-index text in the four CSVs or in the curated notes. The metadata value type is the slope index. The indicator id contains `rii`; the relative index is absent and is not calculated. The manifest says so. |
| S12 | Gaps, negative slopes, intervals | **Pass** | 218 blank values are `missing`, gap `too_small` (`Value cannot be calculated as number of cases is too small`). None are stored as zero. 149 negative local slopes are kept. Every valued row has a simulated 95% interval that contains the value. |
| S13 | Area types | **Warn** | 92901 and 93190 each store 21 counties (`E10`) and 164 districts (`E07`) for the same years. A county contains its districts. Fingertips area type `UA` covers 63 unitaries (`E06`), 36 metropolitan boroughs (`E08`) and 33 London boroughs including the City (`E09`). 92031 has the upper-tier set only: 9 regions, 21 counties, and those 132 `UA` areas. No districts and no England row. |
| S14 | 90825 method text | **Warn** | The methodology paragraph still opens with "ranked … using overall IMD 2019 scores." The stored numbers follow ONS note 4: IMD 2015 (2013–15 to 2015–17), IMD 2019 (2016–18 to 2021–23), IMD 2025 (2022–24). `quality=official statistics in development` is the ONS cover-sheet designation of the healthy-life series these cells copy. The Fingertips caveats field for 90825 is empty. |

### England 2022–24, live Fingertips and ONS

These are the cells in the pinned CSVs. The live re-download is byte-for-byte the same file. Status is final. Index is IMD 2025.

| Series | Sex | Fingertips | Fingertips 95% interval | ONS sheet 3 |
| --- | --- | ---: | --- | ---: |
| Life expectancy at birth (92901) | Male | 10.374 | 10.275 to 10.472 | 10.4 (10.3 to 10.5) |
| Life expectancy at birth (92901) | Female | 8.029 | 7.935 to 8.123 | 8.0 (7.9 to 8.1) |
| Life expectancy at 65 (93190) | Male | 5.510 | 5.445 to 5.575 | 5.5 (5.4 to 5.6) |
| Life expectancy at 65 (93190) | Female | 4.790 | 4.724 to 4.856 | 4.8 (4.7 to 4.9) |
| Healthy life expectancy at birth (90825) | Male | 19.3 | 18.4 to 20.2 | 19.3 (18.4 to 20.2), exact |
| Healthy life expectancy at birth (90825) | Female | 20.1 | 19.1 to 21.1 | 20.1 (19.1 to 21.1), exact |

The ONS life-expectancy tenths are the Fingertips figures rounded to one decimal, including the interval ends.

### 90825, all 20 England cells

Each line is male and female for that window. Value and both interval ends match ONS sheet 6. All are final.

| Period | Index | Male | Female |
| --- | --- | ---: | ---: |
| 2013–15 | IMD 2015 | 18.6 (18.0–19.2) | 19.7 (19.0–20.4) |
| 2014–16 | IMD 2015 | 18.4 (17.8–19.0) | 19.0 (18.3–19.7) |
| 2015–17 | IMD 2015 | 18.5 (17.9–19.1) | 18.6 (17.9–19.4) |
| 2016–18 | IMD 2019 | 18.6 (18.0–19.3) | 19.3 (18.6–20.0) |
| 2017–19 | IMD 2019 | 18.5 (17.8–19.1) | 19.3 (18.6–20.1) |
| 2018–20 | IMD 2019 | 18.3 (17.6–19.0) | 19.6 (18.8–20.4) |
| 2019–21 | IMD 2019 | 18.7 (18.0–19.5) | 19.3 (18.5–20.1) |
| 2020–22 | IMD 2019 | 19.0 (18.3–19.8) | 20.3 (19.5–21.2) |
| 2021–23 | IMD 2019 | 19.3 (18.5–20.2) | 20.3 (19.3–21.2) |
| 2022–24 | IMD 2025 | 19.3 (18.4–20.2) | 20.1 (19.1–21.1) |

ONS note 4, in full: "Figures for periods between 2011 to 2013 and 2015 to 2017 are based on Index of Multiple Deprivation (IMD) 2015; figures for periods between 2016 to 2018 and 2021 to 2023 are based on IMD 2019; figures for 2022 to 2024 are based on IMD 2025."

### S10 — life expectancy, England, Fingertips against ONS

Fingertips calculates the slope inside each area from LSOA deciles. ONS publishes one national slope. The metadata says the England and region figures are not a benchmark for a local authority, because a local slope only sees deprivation inside that authority.

Of the 48 England cells that exist in both files, 39 are within 0.05 years of the ONS tenth (the range of ordinary one-decimal rounding). Nine are wider, and all nine are still within 0.1 years:

| Fingertips id | Sex | Period | Fingertips | ONS | Difference | Status in this file |
| --- | --- | --- | ---: | ---: | ---: | --- |
| 92901 | Male | 2021–23 | 10.504 | 10.6 | −0.096 | provisional |
| 93190 | Male | 2021–23 | 5.605 | 5.7 | −0.095 | provisional |
| 92901 | Female | 2021–23 | 8.325 | 8.4 | −0.075 | provisional |
| 93190 | Female | 2014–16 | 4.436 | 4.5 | −0.064 | final |
| 92901 | Female | 2012–14 | 6.939 | 7.0 | −0.061 | final |
| 92901 | Female | 2013–15 | 7.143 | 7.2 | −0.057 | final |
| 93190 | Female | 2015–17 | 4.543 | 4.6 | −0.057 | final |
| 93190 | Female | 2019–21 | 5.046 | 5.1 | −0.054 | final |
| 92901 | Male | 2019–21 | 10.348 | 10.4 | −0.052 | final |

10.504 would round to 10.5, and ONS prints 10.6, so the 2021–23 gap is a real difference between the two calculations, on a row this file marks provisional. The manifest's "within 0.1 year" bound holds. The page should keep the method label on any comparison.

Fingertips' own year map, which the rows follow:

- 92901: IMD 2010 for 2001–03 to 2009–11 (England only); IMD 2015 for 2011–13 to 2015–17; IMD 2019 for 2016–18 to 2021–23; IMD 2025 for 2022–24.
- 93190: the same three from 2011–13. No IMD 2010 years. The methodology names IMD 2015, 2019 and 2025 only.

The published age label on 92901, 90825 and 92031 is `All ages`. The row's `band` is `at birth`. 93190's age label is `65` and the band is `at 65`. Windows are `3y`, except 92031 which is the one five-year window `5y`.

### Caveats to keep on the page

- England only. There is no UK figure, and 92031 has no England total.
- Years, on a slope. Separate from the avoidable-mortality slope, which is a rate.
- 90825 copies the ONS England healthy-life slope at birth, including intervals. It is official statistics in development for that reason. The Fingertips methodology sentence that still says IMD 2019 is stale; the row label is the ONS vintage.
- 92901 and 93190 are slopes inside each area. The England number is not a benchmark for a local authority.
- 92031 is a five-year, MSOA, IMD 2025 slope. Fingertips says it must not be compared with 90825. There is no England row.
- Index vintage changes inside 92901, 93190 and 90825. A change across a vintage boundary mixes a new index with a change in health.
- The three-year windows overlap. 2021–23 on 92901 and 93190 is provisional. 2022–24 in this extract is final.
- Counties and districts are both published. Filter on `area_type` or the code prefix before any ranking or average.
- A negative local slope is a published value.
- The relative index of inequality is not in these files.
- Intervals are simulated.

---

## `avoidable-mortality-by-deprivation-ew`

ONS age-standardised avoidable, preventable and treatable mortality by deprivation, England and Wales, deaths registered 2001 to 2025. Workbook `bydeprivation2025.xlsx`, released 2 November 2026.

### Evidence frozen

| Item | Value |
| --- | --- |
| Raw | `raw/2026-12-15/bydeprivation2025.xlsx`, 573,867 bytes |
| SHA-256 | `fbb318ca81f7382d5869ce4954b8ecf9c96c66ff9c2d16dd5347c9724bb08462` |
| Live file | Same hash as the ONS download of that URL on 15 December 2026 |
| Cover sheet | "Socioeconomic inequalities in avoidable mortality in England and Wales: 2001 to 2025". Date of release: 2 November 2026. |
| Curated | `curated/observations.csv`, **19,460 rows**, 9,195,282 bytes, SHA-256 `6b3ef8082f6e241ce06d06991d544b9d35908887d44a172f159e0172fdb14ce9` |
| Geography counts | England `E92000001`: 11,690 rows. Wales `W92000004`: 7,770 rows. |

Sheet row counts, read from the workbook: Table 1: 1,500; Table 2: 3,520; Table 3: 150; Table 4: 750; Table 5: 1,500; Table 6: 1,560; Table 7: 150; Table 8: 750. Each rate table contributes a rate row and a death-count row. The two slope sheets contribute one row each. 1,500×2 + 3,520×2 + 150 + 750×2 + 1,500×2 + 1,560×2 + 150 + 750×2 = 19,460.

The Notes sheet says: "Age-standardised mortality rates are expressed per 100,000 population and standardised to the 2013 European Standard Population." The bulletin says the same.

### Checks

| ID | Check | Result | Notes |
| --- | --- | --- | --- |
| A1 | Raw SHA-256 equals the manifest, the retrieval log, and a live re-download | **Pass** | 573,867 bytes. Cover date 2 November 2026 matches the bulletin. |
| A2 | Curated header, statuses, dates, and keys | **Pass** | 19,460 rows. Final 19,459, missing 1. No duplicate identity keys. No provisional status. |
| A3 | Every published rate, death count, interval, and slope matches the curated file | **Pass** | 19,460 workbook cells, 0 missing, 0 extra, 0 value mismatches. Vintage and LSOA labels match notes 7 and 13 on every row. Age `0-74` and `basis=registration` on every row. Every valued rate sits inside its published interval. |
| A4 | Bulletin 2025 decile rates | **Pass** | Eight of eight. See the table below. The bulletin's "times higher" sentences (3.8, 3.4, 3.8 and 3.3) are those rates divided and rounded to one decimal. |
| A5 | Preventable + treatable death counts equal avoidable | **Pass** | 1,500 decile and quintile cells (England and Wales, both sexes, 2001–2025). 0 failures, tolerance 0.001. Rates are rounded separately: the largest gap is 0.1 per 100,000, and no cell exceeds 0.1. |
| A6 | Quintile counts against the two deciles | **Pass** | The published example matches: England, males, avoidable, 2020, quintile 1 is 23,477; deciles 1 and 2 are 12,981 and 10,492 (sum 23,473). Of 500 avoidable quintile cells, 401 equal the sum of the two deciles and 99 do not. Both cuts are stored. |
| A7 | England and Wales stay separate | **Pass** | Only `E92000001` and `W92000004`. No UK code and no combined row. |
| A8 | Wales is WIMD | **Pass** | The Wales sheet headers say "Index of Multiple Deprivation (IMD)". Note 7 says the Wales index is WIMD. The bulletin says WIMD and says the two countries are not comparable. Curated Wales rows use `wimd_decile` or `wimd_quintile` and a `WIMD` vintage. No England row is labelled WIMD. |
| A9 | Note 15 | **Warn** | Tables 4, 5, 6 and 8 cite `[note 15]`. The Notes sheet ends at `[note 14]`. Nothing was invented for the missing note. The manifest says so. |
| A10 | Units | **Pass** | 9,580 rates `per 100,000 (ESP2013)`; 9,580 counts `deaths`; 300 slopes `per 100,000 (ESP2013, slope index of inequality)`. Slope values run from 59.0 to 531.9 per 100,000. The life-expectancy slope, in years, is not in this file. |
| A11 | Symbols, half-deaths, and the COVID category name | **Pass** | One missing rate: Wales, females, injuries, quintile 5, 2005, gap `x`, with the death count 9 stored beside it. `[u]` on 93 Wales cause rows, copied onto the rate and the count (186 observations). England, males, treatable, decile 1, 2025: 3,407.5 deaths. Preventable 7,912.5. Avoidable 11,320. The cause `Provisional assignment of new diseases` is final; it is England, 2020, only (20 rate rows). |
| A12 | Contents sheet versus Table 6 | **Warn** | The contents sheet calls Table 6 a decile table. The sheet title, the column header, and the stored groups are quintiles (1 to 5). The manifest says so. |
| A13 | Age, registration, vintages, cause coverage | **Pass** | Definitions sheet: every cause age is `0-74` (97 rows). Note 1: deaths registered in each calendar year. Note 2: non-residents excluded. Note 10: the slope is calculated on deciles; rows say `sii_on=deciles` and `ci_method=simulation`. Infectious diseases start in 2001 for England and in 2020 for Wales. |

### Bulletin rates, registered 2025

Avoidable deaths per 100,000 (2013 European Standard Population). Decile 1 is the most deprived. Decile 10 is the least deprived. The bulletin wording for Wales is "WIMD deciles".

| Country | Sex | Decile 1 | Decile 10 |
| --- | --- | ---: | ---: |
| England | Male | 547.8 | 144.7 |
| England | Female | 327.5 | 95.2 |
| Wales | Male | 611.7 | 162.6 |
| Wales | Female | 393.6 | 117.9 |

All eight match Table 1 (England) and Table 5 (Wales), and the curated rows. In 2025 the decile 1 rate is higher than the decile 10 rate for each of the four country/sex pairs.

The England male avoidable slope for 2025 is 404.3 per 100,000 (Table 3). That figure is in the workbook. The bulletin prose checked here does not quote it.

### Notes 7 and 13, applied to every row

Note 7. England: IMD 2004 (2001–2003), IMD 2007 (2004–2006), IMD 2010 (2007–2010), IMD 2015 (2011–2015), IMD 2019 (2016–2020), IMD 2025 (2021 onwards). Wales: WIMD 2005 (2001–2004), WIMD 2008 (2005–2007), WIMD 2011 (2008–2010), WIMD 2014 (2011–2014), WIMD 2019 (2015–2020), WIMD 2025 (2021 onwards).

Note 13. LSOA 2001 codes for 2001–2008, LSOA 2011 codes for 2009–2020, LSOA 2021 codes for 2021 onwards.

Both maps cover 2001–2025 with no gap and no overlap. Every curated row carries the label for its year and country.

### Caveats to keep on the page

- England (IMD) and Wales (WIMD) are two series. The bulletin says the figures are not comparable. There is no UK total.
- Rates are per 100,000, 2013 European Standard Population, ages 0–74, registrations. Death counts are a second row. Some counts end in .5 because some causes are split in half between preventable and treatable.
- Avoidable, preventable and treatable are the published cause classification. The label is not a judgement on one death.
- On the decile and quintile sheets, preventable and treatable death counts add up to the avoidable count. The rates can differ by 0.1 because ONS rounds each rate.
- A quintile count is a separate published figure. In 99 of 500 avoidable cells it is not the sum of the two deciles.
- The slope in this file is a gap in the rate. It is separate from the life-expectancy slope, which is in years. Its intervals are simulated, and note 10 says it is calculated on deciles.
- The index vintage and the LSOA vintage change inside the series. Group 1 is the most deprived.
- Tables 4, 5, 6 and 8 cite note 15, and the Notes sheet does not contain it.
- The contents sheet calls Table 6 a decile table. The sheet itself is quintiles, and quintiles are what is stored.
- The one rate ONS left blank is Wales, females, injuries, quintile 5, 2005 (9 deaths). `[u]` means low reliability; the rate is still the published number.
- `Provisional assignment of new diseases` is the COVID-19 cause group (note 14, U07.1–U07.2). The word "provisional" is the category name. Those rows are final, and they appear only for England in 2020.
- No year in this workbook is marked provisional.

---

## Cloud load

Load both curated CSVs to Postgres through the usual observations path.

| File | Rows | Size |
| --- | ---: | ---: |
| `health-inequalities-sii-rii-england/curated/observations.csv` | 16,058 | 9.4 MB |
| `avoidable-mortality-by-deprivation-ew/curated/observations.csv` | 19,460 | 8.8 MB |

They do not need Supabase Storage. Production should read them from the API, with no `store=files` fallback.

Leave the Notion registry where it is until that cloud read has been confirmed. This report does not set Ready.

## Fixes

No rebuild. The stored numbers match the publishers.

Two sentences in the slope-index manifest could be tighter later, and neither blocks the load:

- The geography line says "unitary authorities". The file also contains metropolitan boroughs (`E08`) and London boroughs (`E09`), under Fingertips' area type `UA`. The code and `area_type` are already on each row.
- The life-expectancy comparison is within 0.1 years, and 2022–24 matches at one decimal. Six final England cells, listed under S10, differ from the ONS tenth by 0.05 to 0.06 years. They are the within-area slope, not a rounding of the ONS national slope.
