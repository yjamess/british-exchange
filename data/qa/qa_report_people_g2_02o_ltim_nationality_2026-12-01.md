# QA report — 2026-12-01

**Owner:** Validation (read-only)
**Package:** People PE-G2-02O LTIM top nationalities (Tables 3a–3f)
**Script:** `validation.qa_people_g2_02o_ltim_nationality_2026_12_01`

## Scope
- People file: `ltim-migration-by-nationality`
- Raw: `data/people/ltim-migration-by-nationality/raw/2026-12-01/nov2026publicationspreadsheetfinal.xlsx`
- Method: independent re-read of the workbook by header text; every curated row compared to its cell

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum matches the Table 1 pin | pass | 589660bb050a4706… |
| V2 | Row count | pass | 900 (expect 900) |
| V3 | Group × flow × reason coverage, 50 rows each | pass | 18 combinations |
| V4 | Every curated value equals its workbook cell (and no cell is missing) | pass | 900 rows compared; 0 differ; 0 cells unused |
| V5 | Rank 1–10 is unique and non-increasing by YE Jun 2026 value | pass | 6 tables |
| V6 | Each nationality has all five periods (not re-ranked per year) | pass | 60 nationality–table pairs |
| V7 | Immigration and emigration lists differ (as published) | warn | eu_settled: only imm ['Dutch', 'German', 'Slovak'], only emi ['Greek', 'Hungarian', 'Lithuanian']; non_eu_plus: only imm ['Nepalese'], only emi ['Canadian'] |
| V8 | Top ten immigration ≤ group total (YE Jun 26 P) | pass | EU+ visa and non-EU+ ok; EU settled has no matching total here |
| V9 | Work + study + other ≈ all reasons (within rounding, ±2,000) | pass | 200 rows checked; 0 beyond tolerance |
| V10 | No net rows and no British group (not published) | pass |  |
| V11 | Every iso3 exists on the world map | pass | all present |
| V12 | Only YE Jun 26 P is provisional | pass | ['YE Jun 26 P'] |
| V13 | No stray whitespace in nationality names | pass | 25 distinct names |
| V14 | Units are persons; measure_type=flow | pass |  |

## Summary
- **13 pass / 1 warn / 0 fail**
- Blockers: none
- Ready: recommended
- Warn V7 is a property of the publication, not a defect: each table picks its own ten, so Nepalese is in the immigration list only and Canadian in the emigration list only. The UI must treat rank per table and show 'Not published' for the other flow.
- Caveats: rounded to nearest thousand; net by nationality not published; the three groups are separate and must not be merged; EU settled status has a total only.
