# QA report — 2026-12-02

**Owner:** Validation (read-only)
**Package:** People PE-G2-03H Marriages in England and Wales (ONS 2023 data tables, released 2025-11-18)
**Script:** `validation.qa_people_g2_03h_marriages_2026_12_02`

## Scope
- People file: `marriages-england-wales`
- Raw: `data/people/marriages-england-wales/raw/2026-12-02/marriagesworkbook2023.xlsx`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum vs manifest | pass | computed 47eebc1473327a08… manifest 47eebc1473327a08… |
| V2 | Row count | pass | 2302 rows (expected 2302) — independent count of raw cells in the 6 tables = 3292: 2302 numbers are emitted, 812 [x] and 178 [z] are skipped (same-sex marriages before 2014 = [z]; first/remarriage rates and early median ages = [x]) |
| V3 | Notes keys parse (key=value; …) | pass | unparsed=0; rows missing required keys none |
| V4 | measure_type = administrative on every row | pass | {'administrative': 2302} |
| V5 | geo_level coverage as expected | pass | {'country': 2302} (expected {'country': 2302}) |
| V6 | No duplicate observation keys | pass | 0 duplicates |
| V7 | status ↔ value consistent (final has value; missing has none) | pass | 0 inconsistent rows; statuses {'final': 2302} |
| M0 | Manifest hygiene: every raw checksum re-computes; registry row URL present and well-formed; text fields filled | pass | 1 raw file(s) re-hashed; registry URL https://app.notion.com/p/42a6547176858176bcd4d88ee8178327; problems none |
| V8a | Independent raw cell count reproduces row count | pass | 2302 numbers vs 2302 rows; symbols seen {'number': 2302, 'z': 178, 'x': 812} |
| V9 | Every raw number ↔ curated row (value, dimensions from header text, period dates); symbols not emitted | pass | 3292 raw cells; mismatches 0 []; extra curated rows 0; column→dimension mapping rebuilt from header text agrees with the connector's |
| V10 | No silent zeros where the source has a symbol | pass | 0 zero-valued rows; raw symbols {'number': 2302, 'z': 178, 'x': 812} |
| V11 | Period dates: 1837 = 1 Jul–31 Dec 1837; 1838–1841 = years ending 30 June; all other years Jan 1–Dec 31 | pass | 1837 part-year present True; YE-30-June rows 1838–1841 present [True, True, True, True]; calendar 1841 also present True; 147 periods with a value in Table 1a = 147 numeric raw cells (188 raw rows: 1837–2023 plus the duplicated 1841, minus 41 [x] years) |
| V11c | Coverage of the all-marriages count series (Table 1a) | pass | 41 raw years are [x] (not available) and correctly skipped — NOT zeros (now documented in the manifest caveats): 1915–1918, 1920–1923, 1925–1928, 1930–1933, 1935–1951, 1953–1956, 1958–1961. ONS only publishes some years between 1915 and 1961 (e.g. 1919, 1924, 1929, 1934, 1952, 1957 have values). A long-run chart must show gaps (or points), never join the line or fill with 0. |
| V11b | Periods in the all-marriages series do not overlap (consumer safety) | pass | 2 overlaps (now documented in the manifest caveats), all in the source's own 1837–1841 transition: 1837-07-01..1837-12-31 vs 1837-07-01..1838-06-30; 1840-07-01..1841-06-30 vs 1841-01-01..1841-12-31. ONS publishes part-year/year-ending-June rows next to calendar 1841, and `period_end` year 1841 occurs twice. People stores them faithfully; the UI/API must not key by year or sum these 6 rows. |
| V12 | 2023: all 224,402 = opposite-sex 216,901 + same-sex 7,501; 2022 all 246,897; same-sex male 3,016 + female 4,485 = 7,501 | pass | all 224,402; opposite 216,901 + same-sex 7,501 = 224,402; 2022 all 246,897; male 3,016 + female 4,485 = 7,501 |
| V13 | Additivity in every period: all = opposite + same-sex (Table 1a); male + female = same-sex (Table 1c vs 1a) | pass | 157 identities (exact integers); failures 0 [] |
| V14 | Civil partnerships NOT included: 2023 stored = 224,402 marriages, not the bulletin's 231,949 | pass | stored 2023 = 224,402; 224,402 + 7,547 civil partnerships (6,179 + 1,368, bulletin figures) = 231,949; rows mentioning civil partnerships: 0; kinds stored: ['marriage_rate', 'marriages', 'median_age_at_marriage']. The 7,547 / 6,179 / 1,368 figures are in the bulletin, not this workbook, so only the exclusion (not the CP counts) is checked. |
| V15 | 2023 marriage rate per 1,000 unmarried: men 18.1, women 16.4 (opposite-sex, aged 16+) | pass | men 18.1; women 16.4; also persons per 1,000 population 7.1; first marriage men/women 17.3/19.9; same-sex (Table 10b) per 1,000 unmarried men/women 0.5/0.7 |
| V16 | 2023 median age at marriage: opposite-sex men 34.8, women 33.0; same-sex men 37.4, women 34.0 | pass | (34.8, 33.0, 37.4, 34.0) |
| V17 | Manifest rates claim (Table 10a): all-marriage rates (3 series) exist every year 1862–2023; first-marriage and remarriage rates (men, women) only 1991–2023 | pass | all-marriage series missing years: {'persons per 1,000 population': 'none', 'per 1,000 unmarried men': 'none', 'per 1,000 unmarried women': 'none'}; first/remarriage series each cover exactly first marriage (male) 1991–2023 (33 yrs), first marriage (female) 1991–2023 (33 yrs), remarriage (male) 1991–2023 (33 yrs), remarriage (female) 1991–2023 (33 yrs). So [x] for 1862–1990 on first/remarriage rates (skipped, not zero). ONS Notes 12/15/18 (rates for 1982–85, 1987–90 'not shown' in Table 5a, which is not ingested) are a different table — the new manifest wording is correct for Table 10a. |
| M1 | Manifest: Table 10b (same-sex) has every rate for 2014–2023 | pass | 7 same-sex rate series, each covering [(2014, 2023, 10)] (first, last, n) |
| M2 | Manifest: 'ONS note 1: only selected years before 1962; 41 of the 47 years 1915–1961 are [x]; only 1919, 1924, 1929, 1934, 1952, 1957 have counts' | pass | raw [x] years in Table 1a (all couple types): 41, all inside 1915–1961: True; years in 1915–1961 that have counts: [1919, 1924, 1929, 1934, 1952, 1957]; no [x] anywhere else |
| M3 | Manifest: 1837 (1 Jul–31 Dec), years ending 30 June 1838–1841 and calendar 1841 overlap; 1841 appears twice; 'six rows' | pass | rows with period_end in 1841: 2 (calendar 1841 and YE 30 June 1841); the six overlapping rows are 1837 part-year, YE June 1838/39/40/41 and calendar 1841; V11b lists the 2 overlapping pairs |
| M4 | Manifest definition: median age from 1846 (opposite-sex) / 2014 (same-sex); rates from 1862; marriages since 1837; data end 2023 | pass | Table 6a 1846–2023; Table 6b 2014–2023; Table 10a from 1862; Table 1a from 1837 |
| M5 | Manifest: registrations incl. non-residents; civil partnership formations and conversions excluded; minimum age 18 from 27 Feb 2023; next release TBA | pass | all five statements are on the ONS Cover sheet / Note 44; the 'Feb 2023' in the manifest = 27 February 2023 |
| M6 | Manifest: release 18 Nov 2025 (workbook says so) | pass | Cover sheet: Date of release: 18 November 2025 |
| V18 | Units per kind: marriages / per 1,000 / years | pass | {('marriage_rate', 'per 1,000'): 688, ('marriages', 'marriages'): 324, ('median_age_at_marriage', 'years'): 1290} |
| V19 | Data end at 2023 (no 2024/2025 invented) | pass | latest period_end 2023 |

## Manifest statements I could not verify from the raw workbook
- 'corrected figure labels; 2021–22 had a correction in 2025' (revision_notes) — nothing in the workbook mentions a correction; this would come from the ONS release page, not from the data. Documentation-only; no effect on values.

## Summary
- **28 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended (Validation does not mark Ready; Orchestrator decides)
- Caveat: Data end at 2023 (2024–2025 not published); counts are registrations in E&W; civil partnership formations are NOT included.
