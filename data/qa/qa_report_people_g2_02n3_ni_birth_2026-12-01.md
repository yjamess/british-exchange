# QA report — 2026-12-01

**Owner:** Validation (read-only)
**Package:** People PE-G2-02N Stage 3 NI country of birth
**Script:** `validation.qa_people_g2_02n3_ni_birth_2026_12_01`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum | pass | 5da7d30e1f8ca8c3… |
| V2 | Row count | pass | 180 (expect 180) |
| V3 | NI totals | pass | total=1903173.0 uk=1738533.0 non_uk=164640.0 ni=1646276.0 |
| V4 | non_uk_born = total − uk_born | pass |  |
| V5 | nation=northern_ireland | pass |  |
| V6 | geo_level coverage | pass | {'la': 165, 'country': 15} |

## Summary
- **6 pass / 0 warn / 0 fail**
- Ready: recommended
- Caveat: NI only; census day 2021; ≠ E&W / Scotland stocks.
