# QA report — 2026-12-01

**Owner:** Validation (read-only)
**Package:** People PE-G2-02E LTIM Table 2 uncertainty
**Script:** `validation.qa_people_g2_02e_ltim_uncertainty_2026_12_01`

## Scope
- People file: `ltim-migration-uncertainty`
- Raw: `data/people/ltim-migration-uncertainty/raw/2026-12-01/nov2026publicationspreadsheetfinal.xlsx`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum matches Table 1 pin | pass | 589660bb050a4706… |
| V2 | Row count | pass | 612 (expect 612) |
| V3 | UK geography only | pass |  |
| V4 | YE Jun 26 All nationalities intervals | pass | imm/emi/net lo–hi match |
| V5 | bound= coverage | pass | {'central': 204, 'lower': 204, 'upper': 204} |
| V6 | flow= coverage | pass | {'immigration': 204, 'emigration': 204, 'net': 204} |
| V7 | measure_type=flow_interval | pass |  |
| V8 | Net central inside interval | pass | 31000.0 ≤ 77000.0 ≤ 128000.0 |

## Summary
- **8 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended
- Caveat: revision-based intervals from YE Jun 2022 only; not sampling CIs.
