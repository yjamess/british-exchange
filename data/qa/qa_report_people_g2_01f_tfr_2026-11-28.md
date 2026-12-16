# QA report — total-fertility-rate-england-wales — 2026-11-28

**Owner:** Validation (read-only)
**Package:** `data/people/total-fertility-rate-england-wales/`
**Script:** `validation.qa_people_g2_01f_tfr_2026_11_28`

## Checks

| ID | Result | Notes |
| --- | --- | --- |
| T1 | **pass** | raw/2026-11-28/2025birthregistrations.xlsx |
| T2 | **pass** | checksum |
| T3 | **pass** | people |
| T4 | **pass** | rows=94 |
| T5 | **pass** | 1938–2025 n=88 |
| T6 | **pass** | unique years |
| T7 | **pass** | ASFR-derived EWE 2025=1.394 vs bulletin 1.39 |
| T8-Eng | **pass** | England, Wales and elsewhere published=1.39 vs 1.39 |
| T8-Eng | **pass** | England and Wales published=1.39 vs 1.39 |
| T8-Eng | **pass** | England published=1.39 vs 1.39 |
| T8-Wal | **pass** | Wales published=1.33 vs 1.33 |
| T9 | **pass** | missing fertility dims=none |
| T10 | **pass** | no UK geography rows |

## Summary

- **13 pass / 0 warn / 0 fail**
- Period TFR only; Generations Notes must say not completed family size.
- Long series is England, Wales and elsewhere (ASFR-derived); 2025 country spots from Table_1.
