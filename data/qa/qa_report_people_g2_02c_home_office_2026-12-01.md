# QA report — 2026-12-01

**Owner:** Validation (read-only)
**Package:** People PE-G2-02C Home Office immigration system
**Script:** `validation.qa_people_g2_02c_home_office_2026_12_01`

## Scope
- People file: `home-office-immigration-system`
- Raw: `data/people/home-office-immigration-system/raw/2026-12-01`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksums (3 ODS) | pass | all match |
| V2 | Row count | pass | 76 (expect 76) |
| V3 | YE Sep 2026 headlines | pass | 5/5 match |
| V4 | UK geography only | pass | {'K02000001'} |
| V5 | kind= coverage | pass | {'asylum_claims': 18, 'family_visa_grants': 14, 'settlement_grants': 16, 'study_visa_grants': 14, 'work_visa_grants': 14} |
| V6 | measure_type=administrative | pass |  |
| V7 | period_type mix | pass | {'calendar': 66, 'year_ending': 10} |
| V8 | Independent Vis_01 Work YE Sep 2026 | pass | sheet=229637.0 curated=229637.0 |
| V9 | YE periods marked provisional | pass | ye_provisional=10; statuses={'final': 66, 'provisional': 10} |

## Summary
- **9 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended
- Caveat: administrative events ≠ ONS LTIM migration estimates.
