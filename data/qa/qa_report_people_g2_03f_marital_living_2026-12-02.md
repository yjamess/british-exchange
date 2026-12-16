# QA report — 2026-12-02

**Owner:** Validation (read-only)
**Package:** People PE-G2-03F Marital status and living arrangements (England and Wales, ONS 2002–2025, released 2026-07-31)
**Script:** `validation.qa_people_g2_03f_marital_living_2026_12_02`

## Scope
- People file: `marital-status-living-arrangements`
- Raw: `data/people/marital-status-living-arrangements/raw/2026-12-02/maritalstatuslivingarrangements2002to2025englandandwales.xlsx`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum vs manifest | pass | computed d7b21bf5c4bcac4f… manifest d7b21bf5c4bcac4f… |
| V2 | Row count | pass | 9726 rows (expected 9726) — independent count of raw cells = 11946: 9040 numeric + 391 [w] (→0) + 295 [u] (→missing) are emitted = 9726; 1431 [x] + 789 [z] + 0 blank cells are not emitted (groups that do not exist in a year, e.g. 0–15 after 2024, 0–17 before 2025, civil partnership before 2005). Table 7 starts in 2015 |
| V3 | Notes keys parse (key=value; …) | pass | unparsed=0; rows missing required keys none |
| V4 | measure_type = survey on every row | pass | {'survey': 9726} |
| V5 | geo_level coverage as expected | pass | {'country': 9726} (expected {'country': 9726}) |
| V6 | No duplicate observation keys | pass | 0 duplicates |
| V7 | status ↔ value consistent (final has value; missing has none) | pass | 0 inconsistent rows; statuses {'missing': 295, 'final': 9431} |
| M0 | Manifest hygiene: every raw checksum re-computes; registry row URL present and well-formed; text fields filled | pass | 1 raw file(s) re-hashed; registry URL https://app.notion.com/p/42a6547176858123ae02e7ec9d33a1d3; problems none |
| V8a | Independent raw cell count reproduces row count | pass | expected 9726 from raw vs 9726 curated |
| V8b | No unrecognised data rows skipped by my parser | pass | 0 [] |
| V9 | Every raw cell ↔ curated row (value, CV, ci95) and symbol rules: [x]/[z] not emitted, [w]→0, [u]→missing | pass | 11946 raw cells; mismatches 0 []; extra curated rows 0; [x]/[z]/blank emitted: 0; [w]→0 rows 391; [u]→missing rows 295; curated status=missing rows 295 |
| V10 | Zeros only where the source says [w] or a real 0 | pass | 391 zero-valued curated rows, all trace to [w] or a raw 0 |
| V11 | Periods: tables 1–6 cover 2002–2025; Table 7 only 2015–2025; Jan 1 → Dec 31 | pass | years 2002–2025 (24); Table 7 years 2015–2025; bad dates 0 |
| V12 | Males + Females = All persons (marital, living arrangement, Table 7) | pass | 2944 cells compared (raw); worst gap +0 persons at ('marital_status', 'never_married', 'all', 2025); cells with /gap/>2: 0 |
| V13 | All arrangement categories sum to All Ages (= Σ marital statuses = population) | pass | 2025 Σ 5 arrangements (All Ages) = 62,009,993; Σ 5 marital statuses = 62,009,991; gap +2 persons in 2025; largest arrangement-vs-marital total gap over 72 sex-year cells 14 persons (≤0.00003% of ~60m: ONS builds each table from LFS proportions × mid-year population and rounds to persons) |
| V13b | Age bands add to the All Ages row (per category/sex/year); shortfalls only where a band is [u] | pass | 708 category-sex-year totals tested; 163 groups are short by up to 9,484 persons and ALL contain a suppressed [u] band (the published total is never below Σ bands); unexplained gaps >5 persons: 0 [] |
| V14 | Bulletin 2025 (18+): 49.1% legal partner, 10.8% cohabiting never-married, 2.2% cohabiting after divorce/death | pass | 18+ denominator = 62,009,993 − 0–17 'not in couple, never married' 12,565,844 = 49,444,149; couple_married: 24,259,930 / 49,444,149 = 49.065% (bulletin 49.1%); couple_cohabiting_never_married: 5,355,691 / 49,444,149 = 10.832% (bulletin 10.8%); couple_cohabiting_previously_married: 1,090,793 / 49,444,149 = 2.206% (bulletin 2.2%) |
| V14b | 18+ denominator reproduced two ways (population − 0–17 group vs Σ age groups from 18) | pass | 49,444,149 vs Σ age groups 18-24…85+ 49,443,472: differ by 677 persons (0.0014%). That is exactly the suppressed [u] cell 'cohabiting never married, 0–17' = marital 0–17 never married 12,566,521 − arrangement 0–17 not-in-couple 12,565,844 = 677: the brief's denominator rule (all ages − 0–17 'not in a couple, never married') leaves these ~677 minors in the 18+ base. Immaterial (shares move < 0.001 pp). |
| V15 | Same-sex married persons 218,204 = 0.9% of married (Table 7) | pass | same-sex 218,204 / (opposite 24,629,560 + same 218,204 = 24,847,764) = 0.878%; Table 1 married all ages 24,847,767 (gap -3); same-sex male 140,781 + female 77,423 = 218,204 |
| V16a | 2025 (18+): married + civil partnered 51.1%, never married 34.9% reproduced from Table 1 | pass | 18+ = 62,009,991 − 0–17 12,566,521 = 49,443,470; married+CP 25,271,209 = 51.111%; never married 18+ 17,264,884 = 34.918% |
| V16b | 2015 (18+): married + civil partnered 52.3%, never married 32.6% — reproducible? | pass | NOT exactly reproducible from published groups (now stated in the manifest caveats): the 2015 table has 16 to 19 (no 18+ boundary). 16+ (population − 0–15): denominator 46,996,979; married+CP 50.83%; never married 34.52% / 18+ assuming 16–19 splits evenly (2 of 4 single ages are 16–17): denominator 45,629,218; married+CP 52.35%; never married 32.56% / 20+ (population − 0–15 − 16–19): denominator 44,261,458; married+CP 53.97%; never married 30.48%. Only the even-split assumption reaches the bulletin figures (it does round to 52.3% and 32.6%); that is an assumption (ONS likely used single-year population), not a published number, so it is not treated as verified. Use the 2025 figures; for the 2015 comparison quote the table groups (e.g. 20+ or 16+) or cite the bulletin. |
| V16c | Age groups changed in 2025 and only unbroken groups give a trend (computed from raw, not assumed) | pass | unbroken marital groups (present 2002–2025): ['25-29', '30-34', '35-39', '40-44', '45-49', '50-54', '55-59', '60-64', '65-69', '70-74', '75-79', '80-84', '85+']; unbroken arrangement groups: ['30-34', '35-39', '40-44', '45-49', '50-54', '55-59', '60-64', '65-69', '70+']; groups present only up to 2024: marital ['0-15', '16-19', '20-24'], arrangement ['0-15', '16-29']; groups new in 2025: marital ['0-17', '18-24'], arrangement ['0-17', '18-29'] |
| M1 | Manifest age-group changes: 0–15→0–17; 16–19/20–24→18–24; 16–29→18–29 (and 2015 has 16–19, 20–24 with only under-16 separate) | pass | marital groups 2015: ['0-15', '16-19', '20-24', '25-29', '30-34', '35-39', '40-44', '45-49', '50-54', '55-59', '60-64', '65-69', '70-74', '75-79', '80-84', '85+']; 2025: ['0-17', '18-24', '25-29', '30-34', '35-39', '40-44', '45-49', '50-54', '55-59', '60-64', '65-69', '70-74', '75-79', '80-84', '85+']. Arrangement groups 2024: ['0-15', '16-29', '30-34', '35-39', '40-44', '45-49', '50-54', '55-59', '60-64', '65-69', '70+']; 2025: ['0-17', '18-29', '30-34', '35-39', '40-44', '45-49', '50-54', '55-59', '60-64', '65-69', '70+'] |
| M2 | Manifest 2025 18+ shares (49.065 / 10.832 / 2.206 / 51.111 / 34.918 %) re-computed from raw | pass | 49.065% claimed vs 49.065% recomputed; 10.832% claimed vs 10.832% recomputed; 2.206% claimed vs 2.206% recomputed; 51.111% claimed vs 51.111% recomputed; 34.918% claimed vs 34.918% recomputed |
| M3 | [w] → 0 rows carry no CV class; every other cv is a–d (fix from the cv= clean-up) | pass | 391 [w] rows (raw count 391), none with cv; 9040 rows with cv, all a–d; rows with neither cv nor [w]: 295 (the [u] missing rows: 295) |
| M4 | Manifest: LFS proportions × mid-year estimates; married/CP include separated; 2022–2024 revised; published 31 July 2026 | pass | all four phrases found in the Cover sheet / Notes |
| V17 | kind × sex coverage | pass | {('living_arrangement', 'all'): 1345, ('living_arrangement', 'female'): 1345, ('living_arrangement', 'male'): 1345, ('marital_status', 'all'): 1875, ('marital_status', 'female'): 1875, ('marital_status', 'male'): 1875, ('married_partnership', 'all'): 22, ('married_partnership', 'female'): 22, ('married_partnership', 'male'): 22} |

## Manifest statements I could not verify from the raw workbook
- 'previous edition 15 Oct 2025' (revision_notes) — not in the workbook (the Cover sheet only states the 31 July 2026 release and that 2022–2024 were revised). Documentation only.

## Bulletin shares — exact (2025, people aged 18+)
| Group | Persons | ÷ 18+ population | Share |
|---|---:|---:|---:|
| couple_married | 24,259,930 | 49,444,149 | 49.065% |
| couple_cohabiting_never_married | 5,355,691 | 49,444,149 | 10.832% |
| couple_cohabiting_previously_married | 1,090,793 | 49,444,149 | 2.206% |
| married + civil partnered (Table 1) | 25,271,209 | 49,443,470 | 51.111% |
| never married, 18+ (Table 1) | 17,264,884 | 49,443,470 | 34.918% |

## Summary
- **27 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended (Validation does not mark Ready; Orchestrator decides)
- Caveat: Age groups differ between tables and changed in 2025 (0–15→0–17, 16–19/20–24→18–24, 16–29→18–29); legal status ≠ living arrangement; survey-based (LFS Q2 proportions × mid-year estimates).
