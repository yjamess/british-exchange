# QA report — 2026-12-01

**Owner:** Validation (read-only)
**Package:** People PE-G2-02B internal migration E&W
**Script:** `validation.qa_people_g2_02b_internal_migration_2026_12_01`

## Scope
- People file: `internal-migration-england-wales`
- Raw: `data/people/internal-migration-england-wales/raw/2026-12-01/internalmigration2025tables.xlsx`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum | pass | f3249f85fb995b49… |
| V2 | Row count | pass | 987 (expect 318 LA × 3 + 11 region/country × 3 = 987) |
| V3 | Headline spots vs T1/T5 | pass | 5/5 match |
| V4 | No UK K02 geography | pass | geographies=329 |
| V5 | geo_level coverage | pass | {'country': 3, 'la': 954, 'region': 30} |
| V6 | boundary_version=LAD23 on every row | pass |  |
| V7 | Single YE Jun 2025 window | pass | {('2024-07-01', '2025-06-30')} |
| V8 | Independent T1 Hartlepool net | pass | sheet=1370.0 curated=1370.0 |

## Summary
- **8 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended
