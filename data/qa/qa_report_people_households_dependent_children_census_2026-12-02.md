# QA report — 2026-12-02

**Owner:** Validation (read-only)
**Package:** Households containing dependent children, Census 2021 (ONS table 1b, local authorities)
**Script:** `validation.qa_people_households_dependent_children_census_2026_12_02`

## Scope
- People file: `households-with-dependent-children-census-2021`
- Raw: `data/people/households-with-dependent-children-census-2021/raw/2026-12-02/householdscontainingdependentchildrencensus2021.xlsx`
- Curated: `curated/observations.csv`; also `manifest.yaml`, `source_register.csv`
- Registry row (Notion, not edited by Validation): `42a65471768581388987e9d1032f7bf3`
- Cross-check sources (already pinned by People): Census TS003 zip, RM197 CSV

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum equals manifest | pass | computed b4b1c64674662eff2c4eaa3e3a6798cef4eb610d8e3b96d078bf6d7513ba1ab0; manifest b4b1c64674662eff2c4eaa3e3a6798cef4eb610d8e3b96d078bf6d7513ba1ab0 |
| V1b | Raw checksum equals source register | pass | register b4b1c64674662eff2c4eaa3e3a6798cef4eb610d8e3b96d078bf6d7513ba1ab0 |
| V1c | Checksum equals the one named in the brief | pass | b4b1c64674662eff… |
| V2 | Release date 5 March 2024 in manifest, register and cover sheet | pass | manifest 2024-03-05; register 2024-03-05; cover sheet 'Date of publication: 5 March 2024' |
| V2b | Release date on the ONS dataset page | pass | page says '05 March 2024' |
| V2c | Curated source_version names the 5 Mar 2024 release on every row | pass | distinct source_version values: ['ONS Households containing dependent children: Census 2021 (5 Mar 2024)'] |
| R1 | Every curated row reconciles to its raw cell (value, LA code, label, band, household type, period, unit) | pass | 9,268 match / 0 mismatch of 9,268 raw cells and 9,268 curated rows; value 0, status 0, label 0, period 0, unit 0, geo 0; raw cells with no curated row 0; curated rows with no raw cell 0; [] |
| R2 | Suppressed 'c' cells are exactly the `missing` rows, nothing else | pass | raw 'c' cells 904; curated missing rows 904; sets equal True; other non-numeric raw cells 0; curated statuses {'final': 8364, 'missing': 904} |
| R3 | No total column cell is suppressed; no suppressed cell is stored as 0; no zero values invented | pass | suppressed by column {'lone_step_parent': 871, 'lone_parent_male': 19, 'step_couple': 8, 'other': 4, 'lone_parent_female': 2}; zeros in curated 0 |
| R4 | Published counts follow note 1 (nearest 5; under 10 suppressed) | pass | cells not a multiple of 5: 0; smallest published value 10 |
| S1 | 331 local authorities: 309 English, 22 Welsh | pass | 331 total; 309 E; 22 W; prefixes {'E06': 59, 'E07': 181, 'E08': 36, 'E09': 33, 'W06': 22} |
| S2 | Every LA has 4 bands x 7 columns (6 household types + total) = 28 cells | pass | 9,268 cells = 331 x 28; bands ['none', 'one', 'three_plus', 'two']; columns ['all', 'lone_parent_female', 'lone_parent_male', 'lone_step_parent', 'non_step_couple', 'other', 'step_couple'] |
| S3 | No duplicate observation keys (curated) and no repeated rows in raw sheet | pass | curated duplicates 0; raw duplicate cells 0 |
| S4 | `household_type=all` is the workbook's 'Total number of households' column (the headline) | pass | last header in 1b: 'Total number of households'; curated household_type values ['all', 'lone_parent_female', 'lone_parent_male', 'lone_step_parent', 'non_step_couple', 'other', 'step_couple'] |
| S5 | LA codes are well-formed E06-E09 / W06 codes, none national | pass | 331 codes checked |
| S6 | status and value agree on every row (final has value, missing has none) | pass |  |
| A1 | LA totals vs table 1a: differences are exactly +10, +15, +20, +15 (total +60) against 24,783,200 | pass | LA sums {'none': 17737345, 'one': 3101965, 'two': 2793370, 'three_plus': 1150580}; 1a {'none': 17737335, 'one': 3101950, 'two': 2793350, 'three_plus': 1150565}; differences {'none': 10, 'one': 15, 'two': 20, 'three_plus': 15}; grand total LA 24,783,260 vs 1a 24,783,200 = +60; curated sums equal raw sums True |
| A2 | Unsuppressed rows: household types sum to the total within the rounding allowance (+/-15) | pass | 453 of 1324 LA-band rows have no suppressed cell; difference (sum of types minus total) distribution {-10: 7, -5: 114, 0: 235, 5: 93, 10: 4}; exact match 235; worst 10 |
| A3 | Rows with suppressed cells: the gap (total minus published types) is plausible (0 to 9 per suppressed cell, +/-rounding) | pass | 871 rows have at least one 'c'; 47 show a gap of -5 (explained by rounding); 0 outside the allowance |
| A4 | LA total households agree with Census TS003 (independent table) within rounding (4 bands x 2.5 = 10) | pass | same 331 codes True; worst /gap/ 9; LAs outside 10: 0; sum of LA totals here 24,783,260 vs TS003 LTLA sum 24,783,213 |
| A5 | Households with dependent children (one+two+three_plus) vs TS003: never below TS003's four 'dependent children' columns (-10 rounding), never above them plus its 'Other family composition' column (+10) | pass | gap range -1 to +471; LAs below -10: 0; LAs above the upper bound: 0; E&W here 7,045,915 vs TS003 four columns 7,032,125 (+13,790); TS003 'Other family composition' households 191,875. The surplus is consistent with dependent children in that TS003 column (my inference; TS003 does not split it) |
| A6 | Manifest comparison totals are true: RM197 24,783,220 and TS003 England and Wales 24,783,199 | pass | RM197 recomputed 24,783,220; TS003 'England and Wales' row 24,783,199; TS003 sum of its 331 LTLAs 24,783,213 (also not equal to the national row) |
| C1 | Note 1 (rounding to nearest 5, under 10 suppressed, 'c') quoted exactly | pass | note 1 text found verbatim in manifest caveats: True |
| C2 | Note 2 (totals may differ between tables due to rounding) quoted exactly | pass | found: True; LA sums really are +60 vs 1a (A1) |
| C3 | Note 4 (households only aged 66+ are 'other household types') quoted correctly | pass | words identical; the manifest swaps the workbook's double quote marks for single ones (found verbatim: False; found with quote marks normalised: True) |
| C4 | Note 5 (geography as of 2022) reflected | pass | workbook note 5: 'Figures are based on geography boundaries as of 2022.' |
| C5 | Cover-sheet definition of dependent child quoted exactly (0-15; 16-18 in full-time education living with parent(s)/grandparent(s); excludes own spouse, partner or child) | pass | definition found verbatim: True; workbook text: 'a dependent child is a person aged 0 to 15 years in a household or a person aged 16 to 18 years who is in full-time education and lives in a family with their parent, parents, grandparent or grandparents. it does not include any person aged 16 to 18 years who has a spouse, partner or child living in the household.' |
| C6 | Census Day 21 March 2021, England and Wales; Scotland (2022) and Northern Ireland (2021) separate: all stated on the cover sheet | pass | cover sheet 'Reference date' paragraph |
| C7 | Manifest says suppression is kept as missing, not zero; sums of types will not equal total | pass |  |
| C8 | Manifest says about 904 of 9,268 cells are suppressed, none in totals (true) | pass | raw: 904 of 9268; in totals 0 |
| C9 | Caveats NOT found in the raw workbook (flagged, not wrong) | warn | 'Other household types' = every household not one of the five single-family types -> inferred (workbook has no definition); arithmetic fits (A2) but ONS wording only says note 4; Next census due in 2031 (status_note) -> external fact, not in the workbook; Licence 'Open Government Licence v3.0' -> cover sheet says 'Open Government Licence' with no version number; ONS page states v3.0; Lone parents / couples appear in the 'No dependent children' band -> workbook does not explain it (these are families whose children are all non-dependent); manifest only says adult children are not counted |
| C10 | Manifest says each table's own total must be used; never subtract one table from another | pass |  |
| L1 | Unit is 'households' on every curated row and in the manifest | pass | {'households': 9268} |
| L2 | Manifest says households, not people or children | pass | definition: 'Counts of households, not people.' |
| L3 | England and Wales only; no national / England-only / Wales-only rows in curated file | pass | geo_group {'england': 8652, 'wales': 616}; geo_level {'local_authority': 9268} |
| L4 | Workbook table 1b has no national rows, and manifest says not to add LAs into national figures | pass | national codes in 1b: False; manifest sentence present: True |
| L5 | Title/series do not use 'people' or 'persons' as the counted thing | pass | Households containing dependent children, Census 2021 (local authorities) |
| M1 | Manifest points at the registry row (not just the database) | warn | manifest notion_registry_url = https://app.notion.com/p/8780d864ff89472cac966464c4db7558 (database page); row is 42a65471768581388987e9d1032f7bf3; the connector comment says 'row URL TBC' |
| M2 | Manifest text fields are filled | pass | missing none |
| M3 | Cloud load not checked here | warn | Validation did not query Supabase (out of scope for this task); Ready also needs the cloud load confirmed by the Orchestrator |

## Verdict
**PASS with caveats.** Every curated row matches the raw workbook, the structure is as described, and the LA-sum differences against table 1a are exactly the ones documented. No blocking issue. The warns are documentation points for People (see Issues).

## LA sums vs table 1a (`Total number of households`)
| Band | 1a (E&W) | Sum of 331 LAs in 1b | Difference |
|------|---------:|---------------------:|-----------:|
| none | 17,737,335 | 17,737,345 | +10 |
| one | 3,101,950 | 3,101,965 | +15 |
| two | 2,793,350 | 2,793,370 | +20 |
| three_plus | 1,150,565 | 1,150,580 | +15 |
| **All bands** | 24,783,200 | 24,783,260 | **+60** |

Why: ONS rounds every cell to the nearest 5 separately, so 331 rounded LA totals do not add exactly to a separately rounded national total (note 2). The differences are small (0.00024%) but real, which is why the manifest forbids summing LAs into a national figure.

## Other totals for the same households (all different, all rounding/perturbation)
- Table 1a (E&W, this workbook): 24,783,200
- Sum of 331 LAs in table 1b: 24,783,260 (+60)
- Census RM197 (sum of tenure cells): 24,783,220
- Census TS003 'England and Wales' row: 24,783,199; sum of its 331 LTLAs 24,783,213
- Note: the manifest's TS003 figure (24,783,199) is the national row; the TS003 LA sum is 24,783,213. The manifest wording does not say which, which is harmless but could be tightened.

## Household types vs total (unsuppressed rows)
- Rows checkable (no `c` in the row): 453 of 1,324 (the other 871 contain at least one `c`; 871 of the 904 suppressed cells are in `lone_step_parent`).
- Sum of the six types minus the total: {-10: 7, -5: 114, 0: 235, 5: 93, 10: 4}. The most any row can be out by rounding alone is 15.

## Issues
1. **WARN M1 (documentation, not blocking).** `manifest.yaml` `notion_registry_url` is the registry database URL, not the row `42a65471768581388987e9d1032f7bf3`. Owner: People (a clerk can update the status).
2. **WARN C9 (documentation, not blocking).** Four statements in the manifest are not in the raw workbook: (a) the sentence defining 'Other household types' as every household not in the five single-family types (inferred, numbers fit it); (b) 'next census due in 2031' (external); (c) 'Open Government Licence v3.0' (cover sheet gives no version number); (d) the manifest does not say that lone-parent and couple columns in the 'No dependent children' band are families whose children are all non-dependent. Suggest the owner marks (a)-(b) as 'not stated in the workbook' and adds (d) when the UI labels the 'none' band.
3. **INFO.** `household_type=all` is the headline for each band, but the band `none` is part of the total. A UI figure 'households with dependent children' would be derived (one + two + three_plus) and each sum carries up to +/-7.5 of rounding; it agrees with Census TS003 within the checks above (A5). Say 'derived' if shown.
4. **INFO.** Cover sheet 'Units' line says 'Number of persons, number of households' for the whole workbook; table 1b is households only (column header 'Total number of households').
5. **WARN M3.** Cloud load was not part of this check.

## Summary
- **37 pass / 3 warn / 0 fail**
- Blockers: none
- Ready: recommended with caveat (see warns) (Validation does not mark Ready; Orchestrator decides)
- Caveat: LA totals sum to 24,783,260 households, +60 against table 1a (24,783,200); never present an LA sum as a national figure. 904 cells are suppressed (`c`), stored as missing, not zero.
