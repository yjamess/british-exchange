# QA report — 2026-12-01

**Owner:** Validation (read-only)
**Package:** People PE-G2-03B Census household composition
**Script:** `validation.qa_people_g2_03b_census_hh_comp_2026_12_01`

## Scope
- People file: `census-household-composition`
- Raw: `data/people/census-household-composition/raw/2026-12-01/census2021-ts003.zip`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum | pass | 86f1a4097a2e1cd6… |
| V2 | Row count | pass | 2744 (expect 343 × 8) |
| V3 | E&W bulletin totals / shares | pass | total=24783199.0 one=30.19% fam=63.00% |
| V4 | measure_type=stock | pass |  |
| V5 | geo_level coverage | pass | {'la': 2648, 'region': 72, 'country': 24} |
| V6 | No UK K02 (E&W only) | pass | set() |
| V7 | E&W one + family + other = total | pass | sum=24783199.0 total=24783199.0 |
| V8 | London one-person present | pass | 1001983.0 |

## Summary
- **8 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended
- Caveat: census stocks ≠ LFS; household ≠ dwelling.
