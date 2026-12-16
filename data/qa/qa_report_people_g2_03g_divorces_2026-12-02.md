# QA report — 2026-12-02

**Owner:** Validation (read-only)
**Package:** People PE-G2-03G Divorces and civil partnership dissolutions (England and Wales, ONS 2024 and 2025 edition, released 2026-09-23)
**Script:** `validation.qa_people_g2_03g_divorces_2026_12_02`

## Scope
- People file: `divorces-and-dissolutions`
- Raw: `data/people/divorces-and-dissolutions/raw/2026-12-02/divorcesanddissolutionsworkbookfinal2024and2025.xlsx`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum vs manifest | pass | computed f526727431c069f6… manifest f526727431c069f6… |
| V2 | Row count | pass | 2101 rows (expected 2101) — independent count of raw cells that carry a number or [u]: DIV-T1 893 ({'number': 893, 'z': 343}); DIV-T6 978 ({'u': 162, 'number': 816, 'x': 72, 'z': 363}); DIV-T8 230 ({'number': 229, 'u': 1, 'z': 58}) = 2101; [x]/[z] cells are skipped |
| V3 | Notes keys parse (key=value; …) | pass | unparsed=0; rows missing required keys none |
| V4 | measure_type = administrative on every row | pass | {'administrative': 2101} |
| V5 | geo_level coverage as expected | pass | {'country': 2101} (expected {'country': 2101}) |
| V6 | No duplicate observation keys | pass | 0 duplicates |
| V7 | status ↔ value consistent (final has value; missing has none) | pass | 0 inconsistent rows; statuses {'final': 1938, 'missing': 163} |
| M0 | Manifest hygiene: every raw checksum re-computes; registry row URL present and well-formed; text fields filled | pass | 1 raw file(s) re-hashed; registry URL https://app.notion.com/p/429654717685811caea7c48cb9ae99f2; problems none |
| V8a | Independent raw cell count reproduces row count | pass | 2101 vs 2101 |
| V9 | Every raw cell ↔ curated row (value, reliability letter); [x]/[z] not emitted; [u] → missing | pass | 2937 raw cells: 1938 numbers match, 163 [u] → missing, 836 [x]/[z] skipped; mismatches 0 []; extra curated 0 |
| V10 | No silent zeros where the source has a symbol | pass | 44 zero-valued curated rows, all real zeros in the raw table (e.g. same-sex 'Unspecified' counts) — none come from a symbol; 163 [u] cells are value-less |
| V11 | Periods: Table 1 1858–2025, Table 6 1950–2025, Table 8 1963–2025; calendar years | pass | {'DIV-T1': (1858, 2025, 168), 'DIV-T6': (1950, 2025, 76), 'DIV-T8': (1963, 2025, 63)}; bad dates 0 |
| V12 | Headline counts (raw and curated): 2025 105,961 / 105,002 / 959; opposite 103,149; same-sex 2,812 (F 1,801 + M 1,011); 2024 105,664; 1858 24 | pass | 2025 all dissolutions 105,961; 2025 divorces 105,002; 2025 CP dissolutions 959; 2025 opposite-sex dissolutions 103,149; 2025 same-sex total 2,812; 2025 same-sex female 1,801; 2025 same-sex male 1,011; 2024 all dissolutions 105,664; 1858 divorces 24; wrong none |
| V13 | Additivity in every year: divorces + CP dissolutions = all; opposite + same-sex = all; same-sex F + M (+unspecified) = total | warn | 760 identities tested (exact, integers); failures {'divorces+cp=all': 2}: ['2021/all/all: all 114,185 vs divorces 113,505 + CP 682', '2021/opposite_sex/all: all 111,934 vs divorces 111,934 + CP 2']. Both failures are the SAME 2 events seen in two rows of ONS Table 1 (see M1): in the 'All' row the all-dissolutions column is 2 short of divorces + CP dissolutions, and in the 'Opposite-sex' row the all-dissolutions column equals divorces alone while 2 opposite-sex CP dissolutions are listed. People copies the raw cells exactly (V9): a 2-event source inconsistency, not a People error. |
| V14 | Table 6: divorce rate 2025 all/all = 8.5 with reliability 'a'; combined rate [u]→missing | pass | divorce rate 8.5 reliability a unit 'per 1,000 married or civil-partnered people'; rate_all 2025 raw [u] → status missing |
| V15 | Same-sex rate rows exist from 2015 (divorce rate) — and which start years exist | pass | first/last year by rate kind: rate_all 2007–2019 (13 rows incl. [u] missing); rate_divorce 2015–2025 (11 rows incl. [u] missing); rate_cp_dissolution 2007–2019 (13 rows incl. [u] missing). Same-sex counts start 2005 (CP dissolutions) / 2015 (divorces) |
| V16 | Rates plausible (0–30 per 1,000) and unit says 'per 1,000 married or civil-partnered people' | pass | 816 numeric rates, range 1.2–29.3 |
| V17 | Table 8: median duration 2025 opposite-sex = 13.0 years (all and divorces); CP 3.7 | pass | all 13.0; divorces 13.0; CP dissolutions 3.7; same-sex total (all/divorce/CP): (7.8, 6.9, 13.6) |
| V18 | Units never mixed within a table (events / rate / years) | pass | {('DIV-T1', 'legal events'): 893, ('DIV-T6', 'per 1,000 married or civil-partnered people'): 978, ('DIV-T8', 'years'): 230} |
| M1 | Manifest divorces 2021 claim re-derived from raw Table 1 (both wordings) | pass | All row: 114,185 vs 113,505 + 682 = 114,187 (all is -2). Opposite-sex row: 111,934 dissolutions = 111,934 divorces, yet 2 CP dissolutions listed (all-dissolutions column is -2 vs divorces + CP). Same-sex row consistent: 2,251 = 1,571 + 680. Across partnership types every column adds up (all = opposite + same-sex: 114,185 = 111,934 + 2,251). So the two wordings describe the same 2 events; 'the 2 opposite-sex CP dissolutions are not in the all-dissolutions column' is exactly what the arithmetic shows. No other year or row is affected (years where all ≠ divorces + CP in any partnership row: [2021]; 2 failing identities in total). |
| M2 | Manifest: legal events only; Act of 6 April 2022 and 20-week minimum; court backlogs | pass | Cover sheet: separations without a divorce not included; Act in force 6 April 2022, 20-week minimum; Notes: 2017 petitions backlog processed in 2018/2019; court disruption 'from 2020 onwards' (the manifest says 2020–21, ONS says 2020 onwards — narrower, not wrong) |
| M3 | ONS Notes 28–29: CP dissolution rates are published only for 2007–2019 — is that what is stored? | pass | stored numeric CP-dissolution rates: 26 rows, years 2007–2019. The manifest does not mention that these rates stop in 2019 (see advisory FR-03G-2). |

## Manifest statements I could not verify from the raw workbook
- 'England and Wales only; Scotland and Northern Ireland publish separately' — the workbook says nothing about Scotland/NI publication (true elsewhere: NRS, NISRA; not checkable from raw).
- The cause of the 2-event gap ('opposite-sex CP dissolutions recorded for the first time in 2021') is an inference: the numbers are verified (M1), the explanation is not stated by ONS in this workbook.

## Fix requests (owner: People)
- **FR-03G-2 (advisory, doc only, optional)** — `divorces-and-dissolutions`: ONS Table 6 publishes civil-partnership dissolution rates only for 2007–2019 (ONS Notes 28–29; later years are [z]/[u]). A caveat sentence would stop the UI promising a CP rate series to 2025. Evidence: M3. Closed: FR-03G-1 (2021 caveat) — verified present and correct (M1).

## Summary
- **21 pass / 1 warn / 0 fail**
- Blockers: none
- Ready: recommended with caveat (see warns) (Validation does not mark Ready; Orchestrator decides)
- Caveat: Legal events, not separations; no-fault divorce from 6 Apr 2022 and court backlogs distort year-to-year changes; rates use the married/civil-partnered population as denominator.
