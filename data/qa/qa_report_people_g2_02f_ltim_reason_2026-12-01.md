# QA report — 2026-12-01

**Owner:** Validation (read-only)
**Package:** People PE-G2-02F LTIM migration by reason
**Script:** `validation.qa_people_g2_02f_ltim_reason_2026_12_01`

## Scope
- People file: `ltim-migration-by-reason`
- Raw: `data/people/ltim-migration-by-reason/raw/2026-12-01/nov2026publicationspreadsheetfinal.xlsx`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum matches Table 1 pin | pass | 589660bb050a4706… |
| V2 | Row count | pass | 1848 (expect 1848) |
| V3 | nationality_group coverage | pass | {'eu_plus_visa': 630, 'non_eu_plus': 1218} |
| V4 | YE Jun 26 immigration spots | pass | EU+ and non-EU+ match |
| V5 | measure_type=flow | pass |  |
| V6 | Non-EU work+study < all reasons | pass | 392000.0 < 550000.0 |
| V7 | No British reason rows (as published) | pass |  |
| V8 | flow coverage | pass | {'immigration': 616, 'emigration': 616, 'net': 616} |

## Summary
- **8 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended
- Caveat: reason only for EU+ visa / non-EU+; not British; not HO grants.
