# QA report — 2026-12-01

**Owner:** Validation (read-only)
**Package:** People PE-G2-02G LTIM migration by age and sex
**Script:** `validation.qa_people_g2_02g_ltim_age_sex_2026_12_01`

## Scope
- People file: `ltim-migration-by-age-sex`
- Raw: `data/people/ltim-migration-by-age-sex/raw/2026-12-01/nov2026publicationspreadsheetfinal.xlsx`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum matches Table 1 pin | pass | 589660bb050a4706… |
| V2 | Row count | pass | 2304 (expect 2304) |
| V3 | Four nationality groups × 576 | pass | {'british': 576, 'eu_plus_visa': 576, 'eu_settled': 576, 'non_eu_plus': 576} |
| V4 | YE Jun 26 All Ages spots | pass | match |
| V5 | sex coverage | pass | {'all': 768, 'male': 768, 'female': 768} |
| V6 | Eight age bands | pass | ['16_24', '25_34', '35_44', '45_54', '55_64', '65_plus', 'all', 'under_16'] |
| V7 | British imm age bands ≈ All Ages (±2k) | pass | bands=109000.0 all=109000.0 |
| V8 | measure_type=flow | pass |  |

## Summary
- **8 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended
- Caveat: YE Dec 2022+; four nationality groups, not one all-nationalities table.
