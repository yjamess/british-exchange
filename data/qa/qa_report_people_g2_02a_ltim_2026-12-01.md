# QA report — 2026-12-01

**Owner:** Validation (read-only)
**Package:** People PE-G2-02A LTIM
**Script:** `validation.qa_people_g2_02a_ltim_2026_12_01`

## Scope
- People files: `long-term-international-immigration`, `long-term-international-emigration`, `long-term-international-net-migration`
- Raw pin: `raw/2026-12-01/nov2026publicationspreadsheetfinal.xlsx` (ONS LTIM provisional, year ending June 2026, published 26 November 2026)
- Energy files: none
- Economy files: none
- Read sheet 1 only. Did not edit People curated data and did not re-run the People connector.

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum matches manifest | pass | SHA-256 589660bb050a4706aecb79c5615e2cdac1cb259b3d76ee67d774c1b47127cafc matches all three copies (146615 bytes) |
| V2 | YE Jun 26 headlines match the official rounded figures | pass | All nationalities immigration 738000, emigration 661000, net 77000; British / EU+ / Non-EU+ match Table 1 on the sheet and in curated rows |
| V3 | P/R flags match status and revision notes | pass | P maps to provisional; no P maps to final; R stays in the revision note. Each indicator: final/none=204, provisional/P+R=16 (YE Mar 25, Jun 25, Sep 25, Dec 25), provisional/P=8 (YE Mar 26, YE Jun 26). R-only periods=0. Cover window YE Sep 2025 to YE Jun 2026 is marked P. |
| V4 | Geography is UK K02000001 only | pass | Every curated row is K02000001 / United Kingdom. Table 1 has no other geography. |
| V5 | No Home Office or census rows in the LTIM ids | pass | Curated notes are series=LTIM-Table1 only. Sheets 6a and 6b hold Home Office visa comparisons and are not in these indicator ids. Each file is one flow. |
| V6 | Rounded immigration minus emigration versus published net | warn | 11 All-nationalities periods differ by exactly 1000 (workbook note 2: ONS nets unrounded estimates, then rounds). YE Jun 26 matches (738000-661000=77000). Periods: YE Mar 13 (-1000), YE Mar 16 (-1000), YE Sep 18 (+1000), YE Dec 19 (-1000), YE Mar 21 (+1000), YE Sep 21 (+1000), YE Mar 22 (-1000), YE Sep 22 (-1000), YE Dec 22 (-1000), YE Jun 23 (-1000), YE Dec 24 (+1000). British, EU+, and Non-EU+ versus All, and imm-emi-net inside each nationality, also differ by 0 or exactly 1000 (workbook note 1). |
| V7 | Related ids, source version, and November 2026 edition | pass | source_version=LTIM provisional YE Jun 2026 (Nov 2026). Each manifest links the other two flows and population-components-of-change. Release date 2026-11-26. Cover sheet is the 26 November 2026 year-ending June 2026 publication. Caveats record official statistics in development and the June 2021 method change. |
| V8 | Year-ending periods map to ISO start and end | pass | YE Jun 12 is 2011-07-01..2012-06-30; YE Dec 12 is the calendar year; YE Mar 13 is 2012-04-01..2013-03-31; YE Jun 26 is 2025-07-01..2026-06-30. Every curated row matches that rule. Each span is 365 or 366 days. |
| V9 | Row counts are 57 periods by 4 nationalities | pass | 228 curated rows in each indicator. Sheet periods run YE Jun 12 through YE Jun 26. Columns are All nationalities, British, EU+, and Non-EU+. Header matches the shared schema. |
| V10 | Every curated value matches Table 1 | pass | Exact match on 684 curated values against sheet 1. |
| W1 | Notion registry URLs | warn | Immigration and emigration notion_registry_url are blank. Net migration is filled (https://app.notion.com/40d654717685810cacfaf24d3cf55862). People marked the two blanks optional this pass. |

## Rounded net gaps (V6)

ONS subtracts unrounded emigration from unrounded immigration, then rounds. Rounded immigration minus rounded emigration can therefore differ from the published net by 1,000. Year ending June 2026 happens to match.

| Period | Immigration | Emigration | Published net | Imm − emi − net |
|--------|-------------|------------|---------------|-----------------|
| YE Mar 13 | 649000 | 446000 | 204000 | -1000 |
| YE Mar 16 | 803000 | 506000 | 298000 | -1000 |
| YE Sep 18 | 766000 | 539000 | 226000 | +1000 |
| YE Dec 19 | 788000 | 605000 | 184000 | -1000 |
| YE Mar 21 | 629000 | 496000 | 132000 | +1000 |
| YE Sep 21 | 937000 | 552000 | 384000 | +1000 |
| YE Mar 22 | 1069000 | 495000 | 575000 | -1000 |
| YE Sep 22 | 1317000 | 496000 | 822000 | -1000 |
| YE Dec 22 | 1398000 | 508000 | 891000 | -1000 |
| YE Jun 23 | 1466000 | 543000 | 924000 | -1000 |
| YE Dec 24 | 1012000 | 680000 | 331000 | +1000 |

## Summary
- **9 pass / 2 warn / 0 fail**
- Blockers: none
- Recommended fixes (owner: People): none
- Ready: recommended. Warns are the expected thousand-rounding gap and blank Notion URLs on immigration and emigration (optional this pass). The series is official statistics in development. Comparisons across the June 2021 method change need care.
