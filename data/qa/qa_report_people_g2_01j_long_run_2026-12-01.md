# QA report — population-estimate-long-run — 2026-12-01

**Owner:** Validation (read-only)
**Package:** `data/people/population-estimate-long-run/`
**Script:** `validation.qa_people_g2_01j_long_run_2026_12_01`

## Scope
- People long-run MYE totals (PE-G2-01J Gate 1 → Validation)
- No People UI in this pass (Claude designing)

## Checks
| ID | Result | Notes |
|----|--------|-------|
| L1 | pass | raw/2026-12-01/ukpopulationestimates18382025.xlsx |
| L2 | pass | checksum |
| L3 | pass | people |
| L4 | pass | rows=812 |
| L5 | pass | got 812 |
| L6 | pass | geos=['E92000001', 'K02000001', 'K03000001', 'K04000001', 'N92000002', 'S92000003', 'W92000004'] |
| L7 | pass | counts={'W92000004': 55, 'K02000001': 157, 'N92000002': 114, 'E92000001': 55, 'K03000001': 89, 'K04000001': 188, 'S92000003': 154} |
| L8 | pass | start=[1851, 1861, 1871] |
| L9 | pass | bad dims=0 |
| L10 | pass | spot mismatches=none |
| L11 | pass | Table1 1851=27368800.0 2025=69483939.0 |
| L12 | pass | curated UK 2025 matches Table 1 |
| L13 | warn | UK long-run mid-2025=69,483,939 vs UKPOP=69,483,900 (diff +39) — expected MYE unrounded vs UKPOP rounding; keep as separate indicators |
| L14 | pass | LA codes=none |
| L15 | pass | mid-2025 provisional (7 rows) |

## Summary
- **14 pass / 1 warn / 0 fail**
- Blockers: none
- Recommended next: Orchestrator cloud load only after owner Gate 2 OK; no Explorer wiring
