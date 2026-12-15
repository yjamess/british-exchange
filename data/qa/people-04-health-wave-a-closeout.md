# Validation close-out — People Domain 04 Health (Wave A, four open checks)

**Date:** 2026-12-02 (all pages and files opened 2026-12-02, about 20:42 to 20:50 UTC)
**Role:** Validation (read-only)
**Scope:** Close the four checks left NOT VERIFIED in [`people-04-health-wave-a.md`](people-04-health-wave-a.md) (see also [`people-04-health-wave-a-recheck.md`](people-04-health-wave-a-recheck.md) and [`people-04-health-wave-a-checks.csv`](people-04-health-wave-a-checks.csv)): `04A-12`, `04B-13`, `04D-14`, `04D-15`.

Validation wrote only this file and four rows in the checks CSV. It did not edit any manifest, curated CSV, raw file, connector, `src/`, `web/` or Households file, did not commit, did not change any Ready status, and did not ingest Fingertips. Downloads were saved in `/tmp/val` (outside the repo) and only read. Requests to `ons.gov.uk` used a 5 second pause.

## Verdicts

| Check | Dataset | Verdict |
| --- | --- | --- |
| `04A-12` | `life-expectancy-nations-ages` | **PASS** |
| `04B-13` | `healthy-life-expectancy-uk` | **NOT VERIFIED as worded** (the bulletin publishes no 65 to 69 figures). Supplementary check against the ONS release dataset: **PASS** (7,326 of 7,326 rows) |
| `04D-14` | `hle-by-deprivation-ew` | **NOT REPRODUCIBLE FROM PUBLISHED DATA** (published SII values used as published; 176 of 176 SII rows equal the workbook) |
| `04D-15` | `hle-by-deprivation-ew` | **PASS** (metadata check complete: neither Fingertips nor the LE sheets carry an official-statistics designation) |

---

## 1. `04A-12` — OSR accreditation of ONS National life tables (PASS)

**Claim checked:** ONS `Contents` sheet and bulletin say the National life tables (2022-24 edition) are Accredited Official Statistics, reviewed by OSR in April 2011. Is that current on the OSR site?

**Evidence**

- OSR page [Accredited official statistics](https://osr.statisticsauthority.gov.uk/accredited-official-statistics/), opened 2026-12-02 (HTTP 200). It links the register `https://osr.statisticsauthority.gov.uk/accredited_os_list_nov26/`, which redirects to the spreadsheet [`Accredited_OS_List_Nov26.xlsx`](https://osr.statisticsauthority.gov.uk/wp-content/uploads/sites/3/2026/11/Accredited_OS_List_Nov26.xlsx) (HTTP 200, sha256 `d66a890dd10c65e52ae348a71e2c96a28b27d21f8ff9705f2d414e7728c1dde5`). I opened it with `openpyxl`; sheet `AOS_List` has 639 data rows.
- Register row **Reference 743**: Domain "Population and Society", Topic "Population and Migration", Producer "Office for National Statistics", Title **"National Life Tables, Life Expectancy in the UK"**, Country "United Kingdom", Frequency "Annual", **Month Accredited 2011-04-20**, Latest Assessment Report **AR103** (published 2011-04), link `https://osr.statisticsauthority.gov.uk/publication/population-estimates-and-projections-2/`. No compliance review is listed for this row.
- OSR list of cancelled and suspended accreditations, [`Cancelled_suspended_list_191026.xlsx`](https://osr.statisticsauthority.gov.uk/wp-content/uploads/sites/3/2026/10/Cancelled_suspended_list_191026.xlsx) (updated 19 Oct 2026; HTTP 200; sha256 `c45f7011944b675842902fce5ed2f312da6ee7c57c1a2f9f888084f5b621f5e0`): I searched every row for "life table" and "life expectanc". National life tables are **not** on it. The only life-expectancy rows are the APS-based health state life expectancies (England, Northern Ireland, Wales; ONS) and NRS healthy life expectancy (Scotland); see sections 2 and 4.
- Consistent producer statements, via web search on the same day: the ONS [National life tables QMI](https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/lifeexpectancies/methodologies/nationallifetablesqmi) (last revised 10 Dec 2025) gives "Statistical designation: accredited official statistics", and the ONS [2022 to 2024 release](https://www.ons.gov.uk/releases/nationallifetableslifeexpectancyintheuk2022to2024) (10 Dec 2025) says "accredited official statistics ... reviewed by OSR in April 2011". The same pages say the *single-year* life tables are **not** accredited.

**What I compared:** the register title and country against the 04A scope (three-year period life tables for the UK and its four nations) and the date against the "April 2011" wording in the manifest and `Contents` sheet. They agree.

**Limits:** the register shows accreditation as of the Nov 2026 list. It does not say when each row was last confirmed, and it is a spreadsheet, not a per-statistic web page. The 2023-25 edition (expected 10 Dec 2026) is not out yet, so the accreditation of that edition cannot be checked.

**Action needed:** none for the data. Keep the single-year life tables out of 04A (they are not accredited and are not in the dataset). Re-check the register when the 2023-25 edition is re-pinned on 10 Dec 2026.

---

## 2. `04B-13` — HLE age 65 to 69 against the ONS bulletin (NOT VERIFIED as worded; supplementary PASS)

**Claim checked:** the curated rows for age band `65 to 69` in `data/people/healthy-life-expectancy-uk/curated/observations.csv` match the figures in the ONS bulletin "Healthy life expectancy in the UK: 2022 to 2024".

**Evidence: what the bulletin contains**

- Release page, opened 2026-12-02: [Healthy life expectancy, UK: between 2011 to 2013 and 2022 to 2024](https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/healthandlifeexpectancies/bulletins/healthstatelifeexpectanciesuk/between2011to2013and2022to2024) (HTTP 200; released 19 February 2026; "This is the latest release"; `/latest` returns the same page). A guessed URL ending `/2022to2024` returned HTTP 404; the real address is the one above.
- Section 2 of the bulletin states: *"This bulletin provides commentary on healthy life expectancy at birth. Healthy life expectancy at other ages, and the time series, can be found in our accompanying datasets."* The page has **0 HTML `<table>` elements**. Its charts are interactive embeds; I downloaded the two chart CSVs the page offers (Figure 3: HLE at birth by sex, UK, 2011-13 to 2022-24; Figure 6: gap between the 97.5th and 2.5th percentiles, at birth). Both are at-birth only. A text search of the bulletin finds no age 65 or 65 to 69 figure.
- **Result:** there are no 65 to 69 numbers in the bulletin text, HTML tables or chart data, so the comparison asked for cannot be done. This is a property of the bulletin, not a data fault.

**Supplementary evidence (the ONS dataset the bulletin points to, same release)**

- The bulletin's section 4 links the dataset [Healthy life expectancy, UK](https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/healthandlifeexpectancies/datasets/healthstatelifeexpectancyallagesuk) (release date 19 February 2026, next release "to be announced"). I re-downloaded the live file `healthylifeexpectancyuk.xlsx` (HTTP 200, 15,595,526 bytes). Its sha256 is `63f87d2889802e2f178fc3a0115a0aa2c3cd309ec4597bf9d5afb8eb86b7d5eb`, **identical** to the pinned raw file and to `manifest.yaml`. So the pin is still the current published file.
- I read the live Sheet `1` with `openpyxl` (header row 7) and filtered `Age group = 65 to 69`: **7,326 rows**. The curated file has **7,326** rows with `band=65 to 69` (every one of the 20 age bands has 7,326 rows; 146,520 in total). Matching on period, area code, sex: **0 missing, 0 extra, 0 mismatches** on HLE, lower and upper 95% limit.

**Numbers compared, 2022-24 age 65 to 69 (live ONS dataset = curated; HLE, lower to upper limit):**

| Area | Sex | ONS dataset | Curated |
| --- | --- | --- | --- |
| UK (`K02000001`) | Male | 10 (9.9 to 10.1) | 10.0 (9.9 to 10.1) |
| UK | Female | 11 (10.9 to 11.1) | 11.0 (10.9 to 11.1) |
| England (`E92000001`) | Male | 10.1 (10 to 10.2) | 10.1 (10.0 to 10.2) |
| England | Female | 11.1 (11 to 11.3) | 11.1 (11.0 to 11.3) |
| Scotland (`S92000003`) | Male | 9.5 (9.2 to 9.8) | 9.5 (9.2 to 9.8) |
| Scotland | Female | 10.4 (10.1 to 10.7) | 10.4 (10.1 to 10.7) |
| Wales (`W92000004`) | Male | 9.6 (9.3 to 10) | 9.6 (9.3 to 10.0) |
| Wales | Female | 10.3 (9.9 to 10.7) | 10.3 (9.9 to 10.7) |
| Northern Ireland (`N92000002`) | Male | 9.9 (9.5 to 10.4) | 9.9 (9.5 to 10.4) |
| Northern Ireland | Female | 10.3 (9.7 to 10.8) | 10.3 (9.7 to 10.8) |
| North East (`E12000001`) | Male | 8.8 (8.4 to 9.2) | 8.8 (8.4 to 9.2) |
| South East (`E12000008`) | Female | 12.8 (12.4 to 13.1) | 12.8 (12.4 to 13.1) |
| UK, 2019-21 | Male | 10.3 (10.2 to 10.4) | 10.3 (10.2 to 10.4) |
| UK, 2019-21 | Female | 11.6 (11.5 to 11.7) | 11.6 (11.5 to 11.7) |

(The ONS workbook stores `10` and `11`; the curated file stores `10.0` and `11.0`. Same value; only the trailing zero differs, so this matches to the published precision of one decimal place.)

**What this does and does not prove:** the curated 65 to 69 rows reproduce the ONS-published release dataset exactly. They were **not** checked against the bulletin, because the bulletin has nothing to check them against.

**Action needed:** none for the data. Suggest the check wording becomes "65 to 69 values match the ONS release dataset" (PASS) and the bulletin comparison is retired. No UI copy should say a 65 to 69 figure "appears in the bulletin".

**Side finding (affects the `quality` wording, see the Ready paragraph):** the OSR cancelled/suspended list (updated 19 Oct 2026) shows ONS "Health state life expectancies in England, Northern Ireland and Wales produced using the Annual Population Survey (APS)" was suspended on 2024-10-09 and is now **Cancelled** (date of update 2026-08-24). The 04B manifest and rows say "official statistics in development" and that accredited status is "suspended". "In development" is still the producer's current label (ONS bulletin, 19 Feb 2026), but "suspended" is now out of date.

---

## 3. `04D-14` — population-weighted SII across all 176 rows (NOT REPRODUCIBLE FROM PUBLISHED DATA)

**Question:** can the population-weighted slope index of inequality (SII) be reproduced for all 176 SII rows?

**Evidence: are the weights published?**

- I opened both raw workbooks (`hleimd2224eng.xlsx`, `hleimd2224wal.xlsx`, `data/people/hle-by-deprivation-ew/raw/2026-12-02/`, released 15 April 2026) and scanned every sheet's cover, contents, notes and table headers for "population", "weight", "denominator", "group size" and "share".
- The only hits are the cover sheet (team name "Population Life Events"), Note 1 (deaths, mid-year population estimates and health state prevalence are the *inputs*), and **Note 5**: *"The slope index of inequality (SII) measures inequality across the entire socioeconomic distribution ... It takes every group into account and weights each group by its population size ..."*. Note 6 says the confidence limits come from a simulation and points to the "Healthy life expectancy quality and methods guide".
- Data sheet columns are: Sheet 1 `Period, IMD decile (WIMD quintile), Sex, Sex code, Age group, Age code, LE, LCI, UCI`; Sheet 3 `... Range, SII, SII LCI, SII UCI`; Sheet 4 as Sheet 1 with `HLE` and `Proportion (%)`; Sheet 6 `... Range, SII, SII LCI, SII UCI` for HLE and for Proportion. Sheets 2 and 5 are pivot tables of the same decile or quintile values. **No sheet carries group population sizes, rank scores or any weight.**
- The Fingertips method text (indicator 90825, fetched for check 4) describes the same method (population-weighted regression on the midpoint of each group's share of the cumulative population) but also does not publish the group populations in the metadata.

**Conclusion:** the weights are not published in the workbooks or their notes, so a population-weighted SII cannot be recomputed from published data. Verdict **NOT REPRODUCIBLE FROM PUBLISHED DATA**. The curated SII values are the published values, used as published. Nothing was recalculated or overwritten.

**Curated SII equals published SII.** I read Sheets 3 and 6 of both workbooks (176 SII rows: England 48 LE + 40 HLE; Wales 48 LE + 40 HLE) and compared them with the 176 curated rows whose `unit` is a slope index of inequality (matched on country, series, period, sex, age band): **176 of 176 match** on SII, lower limit and upper limit (0 missing, 0 extra, 0 mismatches). Twelve spot-checked rows (value, lower to upper limit; raw sheet row):

| # | Country | Series | Period | Sex | Age band | Published = curated | Raw sheet row |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | England | LE | 2011-13 | Male | <1 | 9.1 (9.0 to 9.2) | Sheet 3 row 8 |
| 2 | England | LE | 2022-24 | Female | 65 to 69 | 4.8 (4.7 to 4.9) | Sheet 3 row 55 |
| 3 | England | LE | 2019-21 | Male | 65 to 69 | 5.6 (5.5 to 5.6) | Sheet 3 row 40 |
| 4 | England | HLE | 2013-15 | Male | <1 | 18.6 (18.0 to 19.2) | Sheet 6 row 8 |
| 5 | England | HLE | 2016-18 | Female | 65 to 69 | 7.4 (6.9 to 7.8) | Sheet 6 row 41 |
| 6 | England | HLE | 2022-24 | Male | <1 | 19.3 (18.4 to 20.2) | Sheet 6 row 17 |
| 7 | Wales | LE | 2011-13 | Male | <1 | 8.4 (8.0 to 8.9) | Sheet 3 row 8 |
| 8 | Wales | LE | 2022-24 | Female | <1 | 8.0 (7.6 to 8.4) | Sheet 3 row 31 |
| 9 | Wales | LE | 2016-18 | Female | 65 to 69 | 4.5 (4.2 to 4.8) | Sheet 3 row 49 |
| 10 | Wales | HLE | 2013-15 | Male | <1 | 19.9 (18.2 to 21.6) | Sheet 6 row 8 |
| 11 | Wales | HLE | 2020-22 | Male | 65 to 69 | 7.0 (5.9 to 8.0) | Sheet 6 row 35 |
| 12 | Wales | HLE | 2022-24 | Female | 65 to 69 | 7.1 (5.7 to 8.5) | Sheet 6 row 47 |

(Rows 6 and 8 also agree with the ONS bulletin headlines quoted in `04D-9`; the equal-weight approximation in `04D-10` agrees for at-birth rows but diverges at 65 to 69, as already reported.)

**Action needed:** none for the data. The UI and notes must not present an Exchange-recalculated SII. The `04D-10` equal-weight arithmetic is a sanity check only and must never replace the published value. Recommend the manifest caveat and the Terms entry keep saying "weighted by population size (ONS Note 5); weights not published".

---

## 4. `04D-15` — Fingertips 90825 metadata and LE sheet designation (PASS: metadata check complete)

This is a metadata check only. Fingertips was **not** ingested, saved under `data/`, or added to any dataset; the response was written to `/tmp/val/fp.csv` and is not part of the repo.

### (a) Fingertips indicator 90825

- Request, 2026-12-02 (HTTP 200, 9,293 bytes, one data row): `GET https://fingertips.phe.org.uk/api/indicator_metadata/csv/by_indicator_id?indicator_ids=90825`.
- Indicator: **"Inequality in healthy life expectancy at birth ENGLAND"**, indicator number A02b, value type "Slope Index of Inequality", unit "Years", year type "Calendar", `Date updated` **21/04/2026**.
- **Source:** `Data source` = "OHID, based on Ministry of Housing, Communities and Local Government and Office for National Statistics data". `Indicator source` is empty. Numerator source: ONS annual mortality extract, ONS Annual Population Survey, MHCLG English indices of deprivation; denominator source: ONS mid-year population estimates, the APS and the indices of deprivation. Copyright "Crown copyright"; the re-use text asks users to credit ONS under the Open Government Licence.
- **Designation / status text:** the metadata has **no designation or status field**. All 32 columns are: Indicator ID, Indicator, Indicator number, Rationale, Specific rationale, Definition, Data source, Indicator source, Definition of numerator, Source of numerator, Definition of denominator, Source of denominator, Methodology, Standard population/values, Frequency, Confidence interval details, Disclosure control, Rounding, Caveats, Notes, Impact of COVID-19, Copyright, Data re-use, Links, Indicator Content, Simple Name, Simple Definition, Unit, Value type, Year type, Polarity, Date updated. A text search of the whole response for "designat", "official statistic", "accredited", "experimental", "in development", "status" and "provisional" finds nothing relevant (the only "accreditation" is the licence credit line). The nearest statement is in `Caveats` (the "August 2025 update"): ONS changed the "good" health prevalence method on 12 Dec 2024 and the back series was updated to match the 4 July 2025 ONS release.
- One staleness point: the `Methodology` text says LSOAs were ranked using **IMD 2019**, while the ONS workbook now uses IMD 2025 for 2022-24, so the Fingertips method text has not been refreshed even though `Date updated` (21/04/2026) is a week after the 15 April 2026 ONS release. Fingertips is OHID's re-publication and does not carry ONS's designation.

### (b) ONS workbooks

- `hleimd2224eng.xlsx` and `hleimd2224wal.xlsx`, opened with `openpyxl` (`Cover_sheet ` has a trailing space in its name; also `Contents`, `Notes`, sheets 1 to 6). Both cover sheets, released 15 April 2026, row 12: *"The healthy life expectancy estimates in our current release are official statistics in development. The accredited official statistics status of ONS outputs using Annual Population Survey (APS) data has been suspended, as explained in this open letter published on the Office for Statistics Regulation (OSR) website"*. Row 14 describes the logistic-regression interim method.
- The statement refers to **healthy life expectancy**. The cover sheet's own title row 2 says the file "Includes estimates of life expectancy between 2011 to 2013 and 2022 to 2024", but **nothing on the cover sheet, `Contents`, `Notes`, or the headers of Sheets 1 and 3 states a designation for the life expectancy (LE) sheets**. The sheet 1 and sheet 3 notes only describe inputs, deprivation indices, SII method and confidence limits.
- **Answer:** the LE sheets carry **no official-statistics designation** in either workbook. The manifest wording "does not state a designation for the LE sheets (NOT VERIFIED)" is accurate. The workbooks' only designation is "official statistics in development" for HLE.

### Related OSR register finding (for the owner; does not change the verdict)

- The OSR accredited list (Nov 2026) still has row **509**: ONS, "Health State Life Expectancies by National Deprivation Deciles, England", England, annual, accredited 2013-06-03, AR236. This is a legacy title from 2013. It is **not** shown as cancelled or suspended under that exact name, but the cancelled list has ONS "Health state life expectancies in England, Northern Ireland and Wales produced using the APS" as **Cancelled** (2026-08-24; suspended 2024-10-09). So the OSR register does not give a clear current designation for the deprivation LE sheets either way. Validation does not assume either; the UI should say "published by ONS; no designation stated for the life expectancy sheets" and use "official statistics in development" only for HLE.

**Action needed:** none for ingest. Wording changes are suggested below (owner: People).

---

## Ready status after closeout

None of the four series has a data blocker after this closeout. `04A-12` is cleared (PASS). `04B-13` cannot be satisfied as worded because the bulletin publishes no age 65 to 69 figures, but the curated 65 to 69 rows match the live ONS release dataset exactly (7,326 of 7,326) and the pinned raw file is still the current published file, so Validation does not treat it as a blocker. `04D-14` is not reproducible from published data, so the published SII values are used as published (176 of 176 equal the workbooks), which is a documented caveat and not a blocker. `04D-15` is complete: neither Fingertips nor the LE sheets state a designation, which matches the manifest.

**Recommendation (Orchestrator decides; Validation has not changed any status):** keep all four series at "Ready with caveats" from a Validation point of view. The remaining conditions are the existing housekeeping ones (cloud load with no local-file fallback, UI index-vintage break markers for 04D, 04A UK age-0 read from the Ready series), and:

1. **Owner decision (People, wording):** OSR's list of 19 Oct 2026 shows ONS APS-based health state life expectancies **Cancelled on 2026-08-24** (earlier "suspended"). The 04B and 04D manifests, `validation_notes.md` and the quality note on each row say "accredited status suspended". Suggest changing to "accredited status was suspended on 9 Oct 2024 and cancelled on 24 Aug 2026 (OSR list updated 19 Oct 2026); ONS labels the estimates official statistics in development". Not a data change; it is caveat text. Validation did not edit it.
2. **Owner decision (Orchestrator, check wording):** retire the "bulletin 65 to 69" check (`04B-13`) in favour of "matches the ONS release dataset" (PASS).
3. **Re-check on 10 Dec 2026** (2023-25 life tables) the OSR register row 743 for `04A` and the re-pin of both life-table series.

## Method (plain language)

- **Downloading pages and files:** `curl -L` with a browser-style `User-Agent` and a 5 second pause between ONS requests. Standard Python [`hashlib`](https://docs.python.org/3/library/hashlib.html) (`shasum -a 256`) fingerprints each downloaded file so the exact version used is on record.
- **Reading spreadsheets:** [`openpyxl`](https://openpyxl.readthedocs.io/) (run as `uv run --with openpyxl python -`) reads the OSR lists and the ONS workbooks without changing them.
- **Comparing:** Python's [`csv`](https://docs.python.org/3/library/csv.html) module reads the curated files; rows are matched on a key (area, series, period, sex, age band) and values are compared as numbers (so `10` equals `10.0`).
- **Scratch files:** `/tmp/val` (outside the repo). Nothing was written to `data/people/`.
