# QA report — 2026-12-01

**Owner:** Validation (read-only)
**Package:** People PE-G2-02D Census country of birth
**Script:** `validation.qa_people_g2_02d_census_birth_2026_12_01`

## Scope
- People file: `census-country-of-birth`
- Raw: `data/people/census-country-of-birth/raw/2026-12-01/census2021-ts004.zip`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum | pass | 03d7a27b31672a47… |
| V2 | Row count | pass | 3087 (expect 3087 = 343 places × 9 kinds) |
| V3 | E&W bulletin totals | pass | total=59597542.0 uk=49579570.0 non_uk=10017972.0 share=16.81% |
| V4 | non_uk_born = total − uk_born | pass |  |
| V5 | measure_type=stock | pass |  |
| V6 | boundary_version=census2021 | pass |  |
| V7 | geo_level coverage | pass | {'la': 2979, 'region': 81, 'country': 27} |
| V8 | No UK K02 (E&W stock only) | pass | set() |
| V9 | London non-UK born present | pass | 3575740.0 |

## Summary
- **9 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended
- Caveat: stocks ≠ LTIM; E&W only; country of birth ≠ nationality.
