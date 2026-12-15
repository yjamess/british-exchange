# QA report — 2026-12-01

**Owner:** Validation (read-only)
**Package:** People PE-G2-02L Home Office asylum decisions
**Script:** `validation.qa_people_g2_02l_home_office_asylum_2026_12_01`

## Scope
- People file: `home-office-immigration-system` (Asy_00a deepen)
- Raw: `data/people/home-office-immigration-system/raw/2026-12-01/asylum-summary-sep-2026-tables.ods`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Asylum ODS checksum | pass | 7dc6655d5f546c22… |
| V2 | Asylum kind coverage | pass | {'asylum_awaiting': 18, 'asylum_claims': 18, 'asylum_grant_rate': 18, 'asylum_grants': 18, 'asylum_initial_decisions': 18, 'asylum_refusals': 18} |
| V3 | YE Sep 2026 asylum spots | pass | asylum_claims=73589.0; asylum_initial_decisions=95927.0; asylum_grants=34891.0; asylum_refusals=61036.0; asylum_awaiting=40887.0; grant_rate=0.378007721606198 |
| V4 | grants + refusals = initial decisions | pass | 34891.0+61036.0=95927.0 vs 95927.0 |
| V5 | measure_type=administrative | pass |  |

## Summary
- **5 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended
- Caveat: claims ≠ grants; grants exclude appeal outcomes; ≠ LTIM.
