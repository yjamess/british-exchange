# QA report — population-age-structure — 2026-11-18

**Owner:** People (self-check) → Validation formal optional  
**Package:** `data/people/population-age-structure/`

## Checks

| ID | Check | Result | Notes |
| --- | --- | --- | --- |
| A1 | Raw checksum vs manifest | **pass** | MYEB1 pin |
| A2 | Row count | **pass** | 675 (5 geos × 15 years × 3 bands × 3 sexes) |
| A3 | G1 notes dims | **pass** | boundary_version / sex / age / measurement_type |
| A4 | UK mid-2025 band sum vs UKPOP | **pass (warn)** | 69,483,939 vs UKPOP 69,483,900 (**+39**) — LA-sum rounding; Notes must not claim identity |
| A5 | Bands | **pass** | 0–15 / 16–64 / 65+ for sex=all |

## Summary

- Pass with rounding warn on UK identity.
- Ready for Validation / registry Ready after Orchestrator accept.
- Does **not** unlock LAD25 or Population Equation components.
