# QA report — 2026-12-01

**Owner:** Validation (read-only)
**Package:** People PE-G2-03A Families and households LFS 2025
**Script:** `validation.qa_people_g2_03a_families_households_2026_12_01`

## Scope
- People file: `families-and-households`
- Raw: `data/people/families-and-households/raw/2026-12-01/familiesandhouseholdsuk2025.xlsx`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum | pass | a89eaa3d7f519bfa… |
| V2 | Row count | pass | 680 (expect 680) |
| V3 | 2025 bulletin spots | pass | 5/5 match |
| V4 | One-person share ≈ 29.5% | pass | 29.55% |
| V5 | measure_type=survey | pass |  |
| V6 | kind coverage | pass | 23 kinds |
| V7 | Table 5 vs 7 all households 2025 | pass | t7=29003000.0 t5=29003000.0 |
| V8 | Household series 1996–2025 | pass | 1996–2025 (30 years) |

## Summary
- **8 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended
- Caveat: LFS survey ≠ Census stock; household ≠ dwelling.
