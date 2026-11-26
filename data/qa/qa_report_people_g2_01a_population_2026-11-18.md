# QA report — People PE-G2-01A population contract + national re-pins — 2026-11-18

**Owner request:** Validation sign-off. People does not mark Ready from this file alone.

## Scope

| Indicator | Path | Connector |
| --- | --- | --- |
| `uk-population-estimate` | `data/people/uk-population-estimate/` | `people.connectors.uk_population_estimate` |
| `population-by-uk-nation` | `data/people/population-by-uk-nation/` | `people.connectors.population_by_uk_nation` |
| `subnational-population-estimate` | `data/people/subnational-population-estimate/` | `people.connectors.subnational_population_estimate` |

## Checks

| ID | Check | Result | Notes |
| --- | --- | --- | --- |
| A1 | UK mid-2025 vs ONS bulletin Table 1 | **pass** | 69,483,900 persons |
| A2 | Nation mid-2025 vs bulletin Table 1 | **pass** | Eng 58,834,800 – Wal 3,175,200 – Sco 5,545,500 – NI 1,928,400 |
| A3 | UKPOP equal across UK + nation packs | **pass** | Both 69,483,900 on 2025-06-30 |
| A4 | G1 notes dims on UK + nation rows | **pass** | `boundary_version=CTRY`; sex=all; age=all; measurement_type=estimate |
| A5 | Subnational `boundary_version` present | **pass** | 2024 → LAD24/RGN/CTRY; other LA years → LAD23 |
| A6 | LAD25 honesty | **pass** | `E08000038` / `E08000039` absent; predecessors `E08000016` / `E08000019` present |
| A7 | Ownership transfer | **pass** | Nation package under `data/people/`; Regions path is pointer + README |
| A8 | Provisional latest year | **pass** | 2025 marked provisional on UK + nation series |

## Summary

- Pass: 8/8 – Warn: 0 – Fail: 0
- **Ready for Validation formal sign-off** on the three packages above (cloud load still required before UI Ready).
- LAD25 re-pin remains **PE-G2-01B** (blocked on ONS).

## Official reference

[Population estimates for the UK… mid-2025](https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/populationestimates/bulletins/annualmidyearpopulationestimates/mid2025) — released 1 October 2026.
