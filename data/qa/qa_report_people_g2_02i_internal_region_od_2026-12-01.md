# QA report — 2026-12-01

**Owner:** Validation (read-only)
**Package:** People PE-G2-02I internal migration region OD
**Script:** `validation.qa_people_g2_02i_internal_region_od_2026_12_01`

## Scope
- People file: `internal-migration-region-od`
- Raw: `data/people/internal-migration-region-od/raw/2026-12-01/internalmigration2025tables.xlsx`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum matches T1 pin | pass | f3249f85fb995b49… |
| V2 | Row count | pass | 132 |
| V3 | South East → London | pass | 88491.0 |
| V4 | No diagonal cells | pass | 0 |
| V5 | kind=od | pass |  |
| V6 | measure_type=flow | pass |  |
| V7 | 12 origins and destinations | pass | o=12 d=12 |
| V8 | North East → London | pass | 9326.0 |

## Summary
- **8 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended
- Caveat: region matrix only; not LA×LA OD.
