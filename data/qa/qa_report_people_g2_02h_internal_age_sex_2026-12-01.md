# QA report — 2026-12-01

**Owner:** Validation (read-only)
**Package:** People PE-G2-02H internal migration age/sex
**Script:** `validation.qa_people_g2_02h_internal_age_sex_2026_12_01`

## Scope
- People file: `internal-migration-age-sex`
- Raw: `data/people/internal-migration-age-sex/raw/2026-12-01/internalmigration2025tables.xlsx`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum matches T1 pin | pass | f3249f85fb995b49… |
| V2 | Row count | pass | 56088 |
| V3 | geo_level LA + region | pass | {'la': 54378, 'region': 1710} |
| V4 | London 20–24 all net | pass | 30356.0 |
| V5 | London 0–4 all net | pass | -16854.0 |
| V6 | sex thirds | pass | {'all': 18696, 'male': 18696, 'female': 18696} |
| V7 | boundary_version=LAD23 | pass |  |
| V8 | measure_type=flow | pass |  |

## Summary
- **8 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended
- Caveat: E&W LAD23; not LA×LA OD pack.
