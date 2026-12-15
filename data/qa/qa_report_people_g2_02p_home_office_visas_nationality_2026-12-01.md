# QA report — 2026-12-01

**Owner:** Validation (read-only)
**Package:** People PE-G2-02P Home Office visas granted by nationality (Vis_D02)
**Script:** `validation.qa_people_g2_02p_home_office_visas_nationality_2026_12_01`

## Scope
- People file: `home-office-visas-by-nationality`
- Raw: `data/people/home-office-visas-by-nationality/raw/2026-12-01/entry-clearance-visa-outcomes-datasets-sep-2026.xlsx`
- Compared against: `data/people/home-office-immigration-system/raw/2026-12-01/visas-summary-sep-2026-tables.ods` (Vis_01) and the pivot sheet Vis_D02
- Method: independent re-read of the long table; every curated row compared to its recomputed sum

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum matches the pin | pass | e43c612005bca999… |
| V2 | Rows present | pass | 25,638 rows |
| V3 | No duplicate observation identity | pass | 0 duplicates |
| V4 | Every source combination is in the curated file, and nothing extra | pass | missing 0, extra 0 |
| V5 | Every curated value equals the independently recomputed sum | pass | 25,638 of 25,638 equal |
| V6 | Nationalities equal those with Issued grants inside the 2014-2026 window | pass | 217 curated; 2 source names only have grants before 2014: Montserrat (British), Serbia and Montenegro |
| V7 | Route 'all' equals the sum of work, study, family, visitor and other | pass | 0 mismatches over 4,632 combinations |
| V8 | Totals equal the Home Office summary table Vis_01 (work, study, family, visitor, total) | pass | 70 comparisons, 0 differ |
| V9 | YE Sep 2026 by route equals the published pivot sheet and the raw long table | pass | work 229,637, study 338,019, family 55,687, visitor 2,240,271, other 68,240 |
| V10 | Only the six non-country names have no map code | pass | blank: ['British overseas citizens', 'Former Yugoslavia', 'Other and unknown', 'Refugee', 'Stateless'] |
| V11 | Every code is three capital letters | pass | bad: [] |
| V12 | Nationalities with a code but no shape on the 110m map (listed, not drawn) | pass | 43: Andorra, Anguilla (British), Antigua and Barbuda, Bahrain, Barbados, Bermuda (British), Cape Verde, Cayman Islands (British)… |
| V13 | Spot name matches (India, China, Nigeria, Pakistan) | pass |  |
| V14 | Only YE Sep 2026 is provisional | pass | [('year_ending', '2026-09-30')] |
| V15 | Unit is visa grants; event=grant; measure_type=administrative | pass |  |
| V16 | Largest single-route slice fits one API request (limit 10,000) | pass | 4,632 rows |

## Summary
- **16 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended
- Largest nationalities, all routes, YE Sep 2026: India 650,409; China 587,464; Turkey 262,524; Nigeria 143,131; Pakistan 116,532
- Caveats: unit is visa grants (not people, not arrivals); applicant nationality; includes dependants where recorded; visitor visas are about three quarters of all grants; a nationality with no row for a route and period is absent, not zero; do not compare with LTIM nationality counts.
