# QA report — 2026-12-01

**Owner:** Validation (read-only)
**Package:** People PE-G2-02J Census passports held
**Script:** `validation.qa_people_g2_02j_census_passports_2026_12_01`

## Scope
- People file: `census-passports-held`
- Raw: `data/people/census-passports-held/raw/2026-12-01/census2021-ts005.zip`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum | pass | 7e268e09d277ee8f… |
| V2 | Row count | pass | 4459 (expect 4459 = 343 places × 13 kinds) |
| V3 | E&W bulletin totals | pass | total=59597538.0 uk=45688445.0 none=8019680.0 non_uk=5889413.0 poland=760146.0 share=9.88% none_share=13.46% |
| V4 | non_uk = total − uk − no_passport | pass |  |
| V5 | measure_type=stock | pass |  |
| V6 | boundary_version=census2021 | pass |  |
| V7 | geo_level coverage | pass | {'la': 4303, 'region': 117, 'country': 39} |
| V8 | No UK K02 (E&W stock only) | pass | set() |
| V9 | London non-UK passport present | pass | 2046190.0 |

## Summary
- **9 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended
- Caveat: stocks ≠ LTIM; passport ≠ nationality; E&W only.
