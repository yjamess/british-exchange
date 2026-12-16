# QA report — 2026-12-01

**Owner:** Validation (read-only)
**Package:** People PE-G2-02K Census year of arrival
**Script:** `validation.qa_people_g2_02k_census_yoa_2026_12_01`

## Scope
- People file: `census-year-of-arrival`
- Raw: `data/people/census-year-of-arrival/raw/2026-12-01/census2021-ts015.zip`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum | pass | 316e76f562fdb009… |
| V2 | Row count | pass | 5488 (expect 5488 = 343 places × 16 kinds) |
| V3 | E&W bulletin / table totals | pass | total=59597542.0 uk=49579570.0 non_uk=10017972.0 2020_21=679592.0 recent=2114415.0 |
| V4 | non_uk_born = total − born_in_uk | pass |  |
| V5 | arrived_2017_onwards = 2017_2019 + 2020_2021 | pass |  |
| V6 | measure_type=stock | pass |  |
| V7 | boundary_version=census2021 | pass |  |
| V8 | geo_level coverage | pass | {'la': 5296, 'region': 144, 'country': 48} |
| V9 | No UK K02 (E&W stock only) | pass | set() |

## Summary
- **9 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended
- Caveat: stocks ≠ LTIM; arrival year ≠ flow for that year; E&W only.
