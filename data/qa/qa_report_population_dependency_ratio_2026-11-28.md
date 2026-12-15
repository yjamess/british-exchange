# QA report — population-dependency-ratio — 2026-11-28

**Owner:** People (self-check) → Validation formal optional  
**Package:** `data/people/population-dependency-ratio/`

## Checks

| ID | Check | Result | Notes |
| --- | --- | --- | --- |
| D1 | Row count | **pass** | 225 (5 geos × 15 years × 3 kinds) |
| D2 | UK mid-2025 young | **pass** | 0.282 = 12,330,454 / 43,692,781 |
| D3 | UK mid-2025 old | **pass** | 0.308 = 13,460,704 / 43,692,781 |
| D4 | UK mid-2025 total | **pass** | 0.590 = young + old |
| D5 | Notes dims | **pass** | `measurement_type=derived`; `kind=young\|old\|total` |
| D6 | Source pin | **pass** | Copied from Ready age-structure curated CSV |

## Summary

- Pass. Derived Exchange series — Notes must say so.
- Unlocks Generations ageing panel; TFR still Scoping.
