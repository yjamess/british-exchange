# QA report — 2026-12-01

**Owner:** Validation (read-only)
**Package:** People PE-G2-02N Stage 1 LA×LA OD pack
**Script:** `validation.qa_people_g2_02n1_la_od_2026_12_01`

## Scope
- Pack: `people.internal-migration-la-od`
- Curated: `data/people/internal-migration-la-od/curated/la_od.json`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Shared pin checksum | pass | f3249f85fb995b49… |
| V2 | Flow / destination counts | pass | flows=102080 dest=320 |
| V3 | pack_id + LAD23 | pass | people.internal-migration-la-od / LAD23 |
| V4 | Manchester → Birmingham spot | pass | 934.0 |
| V5 | Scotland + NI as country rows | pass | S=Scotland N=Northern Ireland |
| V6 | No diagonal self-flows | pass | 0 |

## Summary
- **6 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended (Storage pack)
- Caveat: all-age T2 only; not detailed age×sex LA×LA; ≠ LTIM.
