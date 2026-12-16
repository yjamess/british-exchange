# QA report — population-projections-by-uk-nation — 2026-12-01

**Owner:** Validation (read-only)
**Package:** `data/people/population-projections-by-uk-nation/`
**Script:** `validation.qa_people_g2_01i_nation_npp_2026_12_01`

## Scope
- People nation NPP pin (PE-G2-01I Gate 1 → Validation)
- Z3–Z6 checksums + curated spots; UK Z1 consistency check only

## Checks
| ID | Result | Notes |
|----|--------|-------|
| N1 | pass | raw files=4 |
| N2a | pass | raw/2026-12-01/en1.zip |
| N2b | pass | raw/2026-12-01/wa2.zip |
| N2c | pass | raw/2026-12-01/sc1.zip |
| N2d | pass | raw/2026-12-01/ni1.zip |
| N3 | pass | people |
| N4 | pass | NPP 2024-based (Z3–Z6) |
| N5 | pass | rows=2828 |
| N6 | pass | got 2828 |
| N7 | pass | geos=['E92000001', 'N92000002', 'S92000003', 'W92000004'] |
| N8 | pass | scenarios=['high_fertility', 'high_migration', 'high_population', 'low_fertility', 'low_migration', 'low_population', 'principal'] |
| N9 | pass | UK code must not appear in nation pin |
| N10 | pass | 2024–2124 (101) |
| N11 | pass | bad dims=0 |
| N12 | pass | spot mismatches=none |
| N13 | pass | nation principal sum mid-2025 = UK Z1 (69,502,341) — use Z1 for UK, never invent from sum |
| N14 | pass | hhh=70,329,336 ppp=61,894,514 lll=56,601,280 |

## Summary
- **17 pass / 0 warn / 0 fail**
- Blockers: none
- Recommended next: Orchestrator cloud load + Futures Place control after owner Gate 2 OK
