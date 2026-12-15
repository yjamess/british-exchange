# QA report — People 04 Health Wave D — 2026-12-15

## Scope

| Indicator | Curated rows | Raw pin |
| --- | ---: | --- |
| `qof-disease-prevalence-england` | 704 | `qof-2526-nat-reg-prev-ach-pca-v2.xlsx` |
| `disability-prevalence-uk` | 138 | `ch4_disability.ods` |
| `suicides-uk` | 3,375 | `suicide2025.xlsx` |

APMS not in this pass. Orchestrator ran ingest + this Validation (no subagent).

## Checks

| ID | Check | Result | Notes |
| --- | --- | --- | --- |
| D1 | Pin checksums match connector `Pin.sha256` | pass | Re-run `main()` refused no mismatch |
| D2 | Suicides 2025 E&W Persons ASMR = 11.3; males 17.5; females 5.5 | pass | Bulletin 13 Oct 2026 |
| D3 | Suicides England Persons ASMR 2025 = 11.1 | pass | Table_1 |
| D4 | Method / place-of-death tables not stored | pass | Table_1 only |
| D5 | FRS UK all-people prevalence 2024/25 = 25% | pass | Table 4.1 |
| D6 | FRS millions 2024/25: 16.7 / 7.5 / 9.2 | pass | Table 4.2a |
| D7 | FRS Scotland 2024/25 = 30% | pass | Table 4.4 |
| D8 | QOF England 2025-26 HYP 15.76; DEP 14.89; OB 14.32; AF 2.33 | pass | Key facts / workbook |
| D9 | QOF HF + HF_LVSD both stored; years correct | pass | HF 1.1→1.18; LVSD 0.62→0.67 |
| D10 | Geography honesty (no UK invented for QOF/suicides; FRS is UK) | pass | Manifests |
| D11 | Achievement / PCA / method series withheld | pass | |

## Summary

- **Result:** Ready with caveats
- **Caveats travel with UI:** QOF = recorded registers not true prevalence; never sum conditions; FRS ≠ Census disability; suicides ≠ overall mental health; Samaritans 116 123; suicides workbook is E&W not UK until NRS/NISRA pins
- **Blockers:** none for cloud load
- **Next:** Orchestrator `load_ready` → Data tab wire
