# QA report — Validation – People PE-G2-01A — 2026-11-18

**Role:** Validation (independent, read-only)  
**Kickoff:** [agent-kickoff-validation-people-01a.md](../../docs/agent-kickoff-validation-people-01a.md)  
**People self-check:** [qa_report_people_g2_01a_population_2026-11-18.md](qa_report_people_g2_01a_population_2026-11-18.md)

## Scope

| Package | Path |
| --- | --- |
| `uk-population-estimate` | `data/people/uk-population-estimate/` |
| `population-by-uk-nation` | `data/people/population-by-uk-nation/` |
| `subnational-population-estimate` | `data/people/subnational-population-estimate/` |

Official reference: [ONS mid-2025 UK population bulletin](https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/populationestimates/bulletins/annualmidyearpopulationestimates/mid2025) (1 October 2026).

## Checks

| ID | Check | Result | Notes |
| --- | --- | --- | --- |
| U1 | UK raw present | **pass** | `raw/2026-11-18/ukpop_pop.json` |
| U2 | UK raw checksum vs manifest | **pass** | disk matches manifest |
| U3–U4 | Owner / sector | **pass** | `people` / `people-society` |
| U5 | Curated schema | **pass** | 55 rows; `CURATED_FIELDNAMES` |
| U6 | Raw↔curated recompute (all years) | **pass** | no mismatches |
| U7 | UK mid-2025 vs bulletin | **pass** | 69,483,900 |
| U8 | Latest year provisional | **pass** | 2025-06-30 |
| U9 | G1 notes dims | **pass** | `boundary_version=CTRY`; sex/age/measurement_type |
| N1–N2 | Nation raw + checksum | **pass** | `raw/2026-11-18/pop.csv` |
| N3–N4 | People ownership | **pass** | owner=people; module `people.connectors…` |
| N5 | Row count | **pass** | 275 |
| N6 | Mid-2025 nations vs bulletin + raw | **pass** | Eng 58,834,800 – Wal 3,175,200 – Sco 5,545,500 – NI 1,928,400 – UK 69,483,900 |
| N7 | UKPOP UK pack == nation pack | **pass** | identical mid-2025 |
| N8 | G1 notes on all nation rows | **pass** | 0 missing keys |
| N9–N10 | Regions no longer owns ingest | **pass** | Regions owner=people; no local curated; README transfer |
| S1 | Subnational owner | **pass** | people |
| S2 | MYE2 + MYEB checksums | **pass** | both raw files match manifest |
| S3 | Observation count | **pass** | 5,458 |
| S4 | MYE2 UK mid-2024 recompute | **pass** | 69,281,437 raw = curated |
| S5 | London mid-2024 spot | **pass** | 9,089,736 (matches prior QA) |
| S6 | G1 notes + vintage mix | **pass** | LAD23 5054 – LAD24 388 – RGN 9 – CTRY 7 |
| S7 | 2024 not tagged LAD23 | **pass** | 2024 = LAD24/RGN/CTRY only |
| S8–S9 | LAD25 honesty | **pass** | predecessors present; `E08000038`/`E08000039` absent |
| S10 | Manifest LAD25 caveat language | **pass** | unavailable (not zero) |

## Summary

- **Pass: 29 – Warn: 0 – Fail: 0**
- **Blockers:** none for these three packages
- **Recommended:** Orchestrator marks registry **Ready** (after cloud load for production UI)
- **Do not:** approve Energy intensity for Barnsley/Sheffield on LAD25 codes — still unavailable (**PE-G2-01B**)
- **People data:** not modified by Validation

## Method notes

- Bulletin Table 1 used as external truth for mid-2025 national totals.
- UK timeseries and pop.csv recomputed independently from pinned raw.
- Subnational UK/London mid-2024 recomputed from MYE2 Persons sheet (openpyxl), not from People’s transform function.
