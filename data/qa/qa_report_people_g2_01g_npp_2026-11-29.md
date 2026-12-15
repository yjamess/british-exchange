# QA report — national-population-projections — 2026-11-29

**Owner:** Validation (read-only)
**Package:** `data/people/national-population-projections/`
**Script:** `validation.qa_people_g2_01g_npp_2026_11_29`

## Checks

| ID | Result | Notes |
| --- | --- | --- |
| P1 | **pass** | raw/2026-11-29/uk1.zip |
| P2 | **pass** | checksum |
| P3 | **pass** | people |
| P4 | **pass** | rows=707 |
| P5 | **pass** | expected 7×101=707, got 707 |
| P6 | **pass** | kinds=['high_fertility', 'high_migration', 'high_population', 'low_fertility', 'low_migration', 'low_population', 'principal'] |
| P7 | **pass** | 2024–2124 |
| P8 | **pass** | 69502341.0 vs summary 69502341 |
| P9 | **pass** | missing projection dims=none |
| P10 | **pass** | hhh=81,846,850 ppp=72,455,719 lll=66,503,580 |

## Summary

- **10 pass / 0 warn / 0 fail**
- Conditional scenarios only — UI must not splice onto observed history.
- UK totals only; nation packs are separate ONS Z files.
