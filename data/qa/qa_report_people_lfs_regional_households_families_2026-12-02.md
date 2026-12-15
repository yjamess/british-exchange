# QA report — 2026-12-02

**Verdict: Ready recommendation confirmed**  
**42 pass / 8 warn / 0 fail** · no check blocks a cloud load; warns need caveat/UI wording or housekeeping (see Fix requests).

**Owner:** Validation (read-only)
**Package:** People — ONS LFS households and families by region (England regions, Wales, Scotland), 2015–2025
**Script:** `validation.qa_people_lfs_regional_households_families_2026_12_02`

## Scope
- People file: `lfs-regional-households-and-families`
- Raw: `data/people/lfs-regional-households-and-families/raw/2026-12-02/householdsizebyregionscountries2025.xlsx`
- Raw: `data/people/lfs-regional-households-and-families/raw/2026-12-02/familiesbyregionscountries2025.xlsx`
- Curated: `data/people/lfs-regional-households-and-families/curated/observations.csv` (4,884 rows)
- Manifest: `data/people/lfs-regional-households-and-families/manifest.yaml`
- Registry row: does not exist yet (clerk creating it); Notion not touched

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| K1 | Raw checksums match the manifest | pass | householdsizebyregionscountries2025.xlsx: computed a9db3df47cd05072… manifest a9db3df47cd05072…; familiesbyregionscountries2025.xlsx: computed e7660351194a85c1… manifest e7660351194a85c1… |
| K2 | Raw checksums match the hand-off brief and the connector pins | pass | both files hash to the SHA-256 values given in the brief; the same values are pinned in the connector source |
| K3 | Source register matches the raw files | warn | No source_register.csv in the indicator folder (AGENTS.md layout lists one; e.g. civil-partnership-formations has one). The manifest raw_evidence block carries the URLs, dates and checksums, so evidence is intact; ask People / the clerk to add the register. |
| K4 | Manifest evidence has retrieval timestamps, release date 2026-04-17 and file URLs matching the raw file names | pass | 2 evidence entries |
| R0 | Raw workbooks parse cleanly with my own reader (12 place sheets each, 2015–2025, every row label recognised) | pass | households cells 1320 (12 places × 10 rows × 11 years = 1320); families cells 3564 (12 × 27 rows × 11 = 3564); problems none |
| R1 | Every curated row reconciles to its raw cell (value ×1000, place, category, year, CV class, CI, gap, unit, period) | pass | 4,884 of 4,884 rows match; mismatches 0; curated rows with no raw cell 0; households matched 1,320, families matched 3,564 |
| R2 | Reverse check: all 4,884 raw cells appear in the curated file (nothing dropped) | pass | 4,884 raw cells vs 4,884 curated rows; estimate symbols in raw {'u': 135, 'w': 100} |
| R3 | Counts are published as whole thousands (so ×1000 is exact) and average household size is kept unscaled | pass | every raw count and CI is an integer; the 132 average-household-size rows equal the raw cell with no multiplier |
| S1 | No duplicate (indicator, period, geography, kind, size/type, children) keys | pass | 0 duplicate keys; 0 duplicate (period, geography, notes) identities (this is what the cloud identity hash uses); 0 unparsed notes |
| S2 | Row counts by file: 1,320 household rows and 3,564 family rows | pass | 1,320 household rows (incl. 132 average size), 3,564 family rows |
| S3 | indicator_id, source_version and basis labels are uniform on every row | pass | basis {'survey_estimate': 4884}; measure_type {'survey': 4884} |
| A1 | Nine English regions sum to England (every category and year, within ONS rounding ±5k) | pass | curated: 353 sums tested (43 skipped because a part is [u]); 0 outside rounding. raw workbook itself: 353 tested, 0 outside rounding. all within the rounding bound |
| A2 | Size bands one…five + six_plus sum to all households (all places and years, within rounding) | pass | 132 sums tested, 0 skipped; curated outside rounding 0; raw workbook outside rounding 0.  |
| A3 | six + seven_plus equal six_plus (they are parts of it, so they are never added to it) | pass | 128 sums tested, 4 skipped ([u] seven-plus); outside rounding 0 (raw 0) |
| A4 | `six` and `seven_plus` rows are labelled as separate categories (not merged into six_plus) | pass | household_size values present: one, two, three, four, five, six_plus, six, seven_plus, all (+ average rows); consumers must add only one…five and six_plus, or one…six and seven_plus, never all of them |
| A5 | Families: child groups sum to each family type; family types sum to all families; lone mother + lone father = lone parent | pass | 1198 sums tested ([w] counted as 0, [u] skipped: 122); curated outside rounding 0; raw workbook outside rounding 0.  |
| A6 | Average household size is consistent with the size counts (between the 6-person floor and a 12-person cap for the six_plus group) | pass | 132 place-years tested; outside bound 0  |
| G1 | No Northern Ireland and no UK-total rows (12 places only) | pass | 12 place codes, 407–407 rows each ({'E12000001': 407, 'E12000002': 407, 'E12000003': 407, 'E12000004': 407, 'E12000005': 407, 'E12000006': 407, 'E12000007': 407, 'E12000008': 407, 'E12000009': 407, 'E92000001': 407, 'S92000003': 407, 'W92000004': 407}) |
| G2 | Wales and Scotland rows carry comparison_only=yes on every row; no other place does | pass | Wales yes=407, Scotland yes=407; rows with the flag on any other place: 0 |
| G3 | Years 2015–2025 only; every year present for every place; no year before 2015 | pass | 2015–2025; {2015: 444, 2016: 444, 2017: 444, 2018: 444, 2019: 444, 2020: 444, 2021: 444, 2022: 444, 2023: 444, 2024: 444, 2025: 444} |
| G4 | England is a separate country-level row (not summed into regions) and the ten family and household categories repeat for each place | pass | geo_level by place: {('E12000001', 'region'): 407, ('E92000001', 'country'): 407} |
| Q1 | Every row with an estimate has a CV class a–d and a numeric 95% CI; no stray symbols in cv= | pass | 4,649 value rows; CV classes {'a': 1695, 'b': 1265, 'c': 710, 'd': 979} |
| Q2 | Rows with no usable estimate ([u] low reliability, [w] none estimated) have no value, no cv, no ci95 and a gap= symbol | pass | 235 missing rows: {'u': 135, 'w': 100}; none carries a number that could be charted as firm |
| Q3 | CV class is consistent with the published CI (CV = SE/estimate; CI = 1.96 × SE) on every raw cell, allowing for rounding | warn | 4,649 cells tested; 16 differ. Rows affected {'Six or more people': 16}; years [2016, 2017, 2018]. In 16 of 16 the ONS class is MORE cautious than the CI implies, so no figure is made to look firmer than ONS says. The curated file copies ONS faithfully (R1), so this is a source property, not a People error; do not 'correct' it, and keep the published class. |
| R4 | Header layout: for every place and year the Estimate, CV and CI+/- columns are adjacent and in that order (no shifted columns) | pass | 24 sheets × 11 years checked; irregular none |
| Q4 | Class d rows are identified on the row so a consumer can dot or withhold them (they must not appear as firm figures) | pass | 979 value rows are class d (households 181, families 798); every one carries cv=d and ci95 in notes, so the cloud rows keep the flag. Validation cannot check the UI here: the explorer must read cv= and show class d as unreliable (not a solid figure). |
| Q5 | Class d rows whose ±CI is at least as large as the estimate (lower bound would be ≤ 0) | warn | 160 of 979 class d rows have ci95 ≥ value (ONS 'Statistical robustness' note: set a negative lower bound to zero). The manifest does not mention this; the UI must clamp the lower bound at zero when drawing ranges. |
| Q6 | `gap` handling: [u] = low reliability / sample < 3; [w] = no people estimated. Both kept as visible gaps, not zeros | warn | 135 [u] rows and 100 [w] rows are stored as missing (value empty). Treatment is conservative and honest, but [w] is not the same as [u]: ONS says [w] means none were recorded or none exist. A chart should read gap=w as 'none estimated' (not 'no data') and must not plot a gap as zero. Needs a UI/glossary line; not a load blocker. |
| M1 | Caveat: 'Survey estimates' — both covers say the source is the Labour Force Survey, a household survey | pass | Cover sheet: 'The LFS is a household survey of people in the UK'; 'This publication uses the April to June quarter each year.' |
| M2 | Caveat: April–June quarter each year | pass | Cover sheet line 'This publication uses the April to June quarter each year.' |
| M3 | Caveat: counts rounded, parts may not sum | pass | Every place sheet: 'Totals may not sum due to rounding.'; table headers say '(thousands)'; all raw counts are whole thousands (R3) |
| M4 | Caveat: COVID — LFS data collection and weighting changed from 2020 | pass | Sheet 'Covid-19 and LFS': non-response bias changed for interviews from March 2020; tenure added to weighting from Jan–Mar 2020; reweighting to HMRC RTI growth (July 2021) and a further reweight in June 2022 that changed 2020 and 2021 estimates and CIs |
| M5 | Caveat: Wales and Scotland are for comparison; official estimates come from the Welsh Government and NRS | pass | Cover sheet: LFS estimates 'should be used when making comparisons with estimates for the UK as a whole, or across GB countries'; NRS / Welsh Government 'publish the official estimates … should be used when analysing household estimates at national and sub-national level' |
| M6 | Wording: the phrase 'published for comparison only' (in quotes in the connector docstring) is ONS's own wording | warn | The workbooks do not contain the words 'for comparison only' / 'for comparison purposes only'. The substance (use LFS for comparison, official figures for analysis) is on both covers, so the flag is right, but the connector docstring puts the phrase in quotation marks as if quoting ONS. Low severity; ask People to paraphrase or quote the cover sentence. |
| M7 | Caveat: no Northern Ireland (ONS no longer publishes LFS family/household estimates for NI) | pass | Cover sheet line 30 in both workbooks |
| M8 | Caveat: no UK total in these tables | pass | Cover: tabs 1–9 are the nine English regions, 10–12 the three GB nations; no UK sheet in either workbook (and none in curated, G1) |
| M9 | Caveat: civil partner, same-sex cohabiting, lone father and six-or-more groups are often class d | pass | class d share: those four groups 67% of 1090 value rows vs 3% of 3299 other rows |
| M10 | Caveat: CV class d means 'unreliable for practical purposes'; CI = 1.96 × SE | pass | Sheet 'Statistical robustness' in both workbooks |
| M11 | Caveat: dependent / non-dependent children follow ONS notes 5 and 6 | pass | Families workbook 'Notes' sheet, notes 5 and 6 (definitions quoted in full there) |
| M12 | Caveat: series 2015–2025, released 17 April 2026, OGL v3.0 | pass | Cover sheets; 'You may re-use this document … under the terms of the Open Government Licence v3.0' |
| M13 | Symbols: [u] (sample < 3), [w] (none estimated), [z] (not applicable) are defined on the cover | pass | Cover sheet 'Symbols used within the tables'; [u] in both workbooks, [w] and [z] in the families workbook |
| M14 | Transformations: raw has no [x], [z] or blank estimate cells to skip (so no cell was silently dropped) | pass | estimate-cell symbols in raw: {'u': 135, 'w': 100} |
| M15 | Caveat sentences that cannot be found in the raw files | warn | 'Survey estimates, not Census counts: will not match Census 2021' — the word census does not appear in either workbook / 'regional samples are much smaller than the UK sample, so regional estimates are less precise' — not in either workbook (covers give only 41,000 households per quarter; each sheet shows wider CIs) / 'Not a dwelling count (Housing owns stock)' — not in the workbooks (the households workbook defines a household in note 1; 'dwelling' is not used) / 'rounded to the nearest thousand' — workbooks say '(thousands)' and 'Totals may not sum due to rounding'; the phrase 'nearest thousand' is not used (true in effect: R3) / revision_notes: earlier 2021–2024 editions exist as separate files — not stated in the workbooks (outside the file; check against the ONS dataset page) — each is reasonable method knowledge, but is People's wording, not ONS's; label as such or cite the ONS QMG / Census 2021 page. |
| L1 | 'Survey estimate' wording in title, definition and caveats | pass | title: 'Households and families by region (England regions, Wales, Scotland; LFS survey estimate)'; definition begins 'Labour Force Survey survey estimates (April–June quarter) of household'; caveats contain 'Survey estimates, not Census counts' |
| L2 | No causes stated in title, definition, transformations, caveats or notes | pass | scanned 7 text fields for causal wording; hits none. The COVID caveat says weighting 'changed from 2020', which is a method fact, not a cause of any trend |
| L3 | Units and periods labelled: households / families / people per household; annual; April–June survey stated | pass | units {'families': 3564, 'people per household': 132, 'households': 1188} |
| L4 | Period convention: rows span 1 Jan–31 Dec of the year although the survey quarter is April–June | warn | period_start/end are the calendar year (same convention as `families-and-households`, so consistent in the sector), but the figure is an April–June snapshot. source=LFS_Q2 and the source_version carry the quarter on every row; the explorer source line must say 'April–June quarter', not 'calendar-year average'. |
| L5 | England ≠ UK: no UK label anywhere; geography text says 'no UK total and no Northern Ireland' | pass | geography: 'Nine regions of England, England, Wales and Scotland (no UK total and no Northern Ireland in these tables)' |
| X1 | Registry row URL in manifest | warn | notion_registry_url is empty — expected, a clerk is creating the registry row. It must be filled in the manifest before the cloud load, because the loader writes notion_registry_url to the cloud indicator row. Notion was not touched. |
| X2 | Cloud-load shape: unique identity per row; filter keys live in note text | pass | In the cloud the typed dimension `category` is taken from notes `kind` (households_by_size / average_household_size / families); household_size, family_type, children, cv, ci95, gap and comparison_only stay in the note text. Every row has a unique (period, geography, note text) so the identity hash cannot collide (S1). |

## CV class vs CI differences in the raw workbook (item 6)
- North_East!W19 Six or more people 2018: est 12k, CI ±4k, class d; implied CV 14.3–20.0% (published class is MORE cautious than the CI implies)
- North_East!Z19 Six or more people 2017: est 12k, CI ±4k, class d; implied CV 14.3–20.0% (published class is MORE cautious than the CI implies)
- North_West!W19 Six or more people 2018: est 60k, CI ±9k, class c; implied CV 7.2–8.1% (published class is MORE cautious than the CI implies)
- North_West!Z19 Six or more people 2017: est 62k, CI ±10k, class c; implied CV 7.8–8.7% (published class is MORE cautious than the CI implies)
- North_West!AC19 Six or more people 2016: est 54k, CI ±9k, class c; implied CV 8.0–9.1% (published class is MORE cautious than the CI implies)
- Yorkshire_and_The_Humber!W19 Six or more people 2018: est 53k, CI ±9k, class c; implied CV 8.1–9.2% (published class is MORE cautious than the CI implies)
- Yorkshire_and_The_Humber!Z19 Six or more people 2017: est 46k, CI ±8k, class c; implied CV 8.2–9.5% (published class is MORE cautious than the CI implies)
- West_Midlands!W19 Six or more people 2018: est 63k, CI ±9k, class c; implied CV 6.8–7.8% (published class is MORE cautious than the CI implies)
- West_Midlands!Z19 Six or more people 2017: est 71k, CI ±10k, class c; implied CV 6.8–7.6% (published class is MORE cautious than the CI implies)
- West_Midlands!AC19 Six or more people 2016: est 58k, CI ±10k, class c; implied CV 8.3–9.3% (published class is MORE cautious than the CI implies)
- London!W19 Six or more people 2018: est 126k, CI ±15k, class c; implied CV 5.8–6.3% (published class is MORE cautious than the CI implies)
- South_East!W19 Six or more people 2018: est 61k, CI ±11k, class c; implied CV 8.7–9.7% (published class is MORE cautious than the CI implies)
- South_East!Z19 Six or more people 2017: est 69k, CI ±11k, class c; implied CV 7.7–8.6% (published class is MORE cautious than the CI implies)
- South_East!AC19 Six or more people 2016: est 69k, CI ±12k, class c; implied CV 8.4–9.3% (published class is MORE cautious than the CI implies)
- Wales!W19 Six or more people 2018: est 19k, CI ±6k, class d; implied CV 14.4–17.9% (published class is MORE cautious than the CI implies)
- Wales!Z19 Six or more people 2017: est 26k, CI ±9k, class d; implied CV 16.4–19.0% (published class is MORE cautious than the CI implies)

## Reconciliation (item 2)
- Raw cells read independently: 1,320 household + 3,564 family = 4,884.
- Curated rows matched on value, place, category, year, CV, CI, gap, unit, period and status: **4,884**; mismatches **0**.
- Mismatch detail: none

Sample of cells (2025 families, one or two per CV class; two [u]/[w] cells; one average; Wales households):

| Cell | Row | Year | Raw (k) | CV | CI | Curated value | Curated notes (cv / ci95 / gap) |
|---|---|---|---|---|---|---|---|
| North_East!B14 | Married couple family [note 2] | 2025 | 503.0 | a | 30.0 | 503000.0 | a / 30000 / – |
| East!B14 | Married couple family [note 2] | 2025 | 1320.0 | a | 55.0 | 1320000.0 | a / 55000 / – |
| South_West!B39 | Dependent children [note 5] | 2025 | 656.0 | a | 36.0 | 656000.0 | a / 36000 / – |
| North_East!B15 | No children [note 7] | 2025 | 265.0 | b | 29.0 | 265000.0 | b / 29000 / – |
| East_Midlands!B32 | Dependent children [note 5] | 2025 | 135.0 | b | 22.0 | 135000.0 | b / 22000 / – |
| South_East!B29 | Dependent children [note 5] | 2025 | 241.0 | b | 28.0 | 241000.0 | b / 28000 / – |
| North_East!B17 | Non-dependent children only [note 6] | 2025 | 61.0 | c | 13.0 | 61000.0 | c / 13000 / – |
| East_Midlands!B34 | Lone father family [note 8] | 2025 | 37.0 | c | 12.0 | 37000.0 | c / 12000 / – |
| South_West!B30 | Non-dependent children only [note 6] | 2025 | 80.0 | c | 18.0 | 80000.0 | c / 18000 / – |
| North_East!B18 | Civil partner couple family [note 1] | 2025 | 10.0 | d | 6.0 | 10000.0 | d / 6000 / – |
| East_Midlands!B25 | Same-sex cohabiting couple family | 2025 | 10.0 | d | 6.0 | 10000.0 | d / 6000 / – |
| South_East!B20 | Dependent children [note 5] | 2025 | 8.0 | d | 5.0 | 8000.0 | d / 5000 / – |
| North_East!E21 | Seven or more people | 2024 | u | [u] | u | (missing) | – / – / u |
| North_East!H21 | Seven or more people | 2023 | u | [u] | u | (missing) | – / – / u |
| North_East!Q23 | Average household size (number of people) | 2020 | 2.26 | a | 0.08 | 2.26 | a / 0.08 / – |
| Wales!B22 | All households | 2025 | 1404.0 | a | 51.0 | 1404000.0 | a / 51000 / – |

## Class d and gaps (item 6)
- Value rows by CV class: {'a': 1695, 'b': 1265, 'c': 710, 'd': 979} (a precise, b reasonably precise, c acceptable, d unreliable).
- Missing rows: [u] 135, [w] 100.
- Rows are never given a number when the estimate is [u] or [w]. Class d rows are given their number plus cv=d and ci95, so they must be drawn dotted/flagged by the UI.

## Method notes for the explorer
- Add only one…five + six_plus (or one…six + seven_plus) to reach all households; never six + seven_plus + six_plus.
- Summing regions to England works to within ±5 thousand (rounding); do not present a rounding difference as a finding.
- Wales and Scotland: label 'comparison only' and point to Welsh Government / NRS household estimates.
- 2020 and 2021 values were reweighted by ONS in 2021/2022; label the break, do not state a cause.

## Fix requests (owner: People)
- **K3 (warn)** — No source_register.csv in the indicator folder (AGENTS.md layout lists one; e.g. civil-partnership-formations has one). The manifest raw_evidence block carries the URLs, dates and checksums, so evidence is intact; ask People / the clerk to add the register.
- **Q3 (warn)** — 4,649 cells tested; 16 differ. Rows affected {'Six or more people': 16}; years [2016, 2017, 2018]. In 16 of 16 the ONS class is MORE cautious than the CI implies, so no figure is made to look firmer than ONS says. The curated file copies ONS faithfully (R1), so this is a source property, not a People error; do not 'correct' it, and keep the published class.
- **Q5 (warn)** — 160 of 979 class d rows have ci95 ≥ value (ONS 'Statistical robustness' note: set a negative lower bound to zero). The manifest does not mention this; the UI must clamp the lower bound at zero when drawing ranges.
- **Q6 (warn)** — 135 [u] rows and 100 [w] rows are stored as missing (value empty). Treatment is conservative and honest, but [w] is not the same as [u]: ONS says [w] means none were recorded or none exist. A chart should read gap=w as 'none estimated' (not 'no data') and must not plot a gap as zero. Needs a UI/glossary line; not a load blocker.
- **M6 (warn)** — The workbooks do not contain the words 'for comparison only' / 'for comparison purposes only'. The substance (use LFS for comparison, official figures for analysis) is on both covers, so the flag is right, but the connector docstring puts the phrase in quotation marks as if quoting ONS. Low severity; ask People to paraphrase or quote the cover sentence.
- **M15 (warn)** — 'Survey estimates, not Census counts: will not match Census 2021' — the word census does not appear in either workbook / 'regional samples are much smaller than the UK sample, so regional estimates are less precise' — not in either workbook (covers give only 41,000 households per quarter; each sheet shows wider CIs) / 'Not a dwelling count (Housing owns stock)' — not in the workbooks (the households workbook defines a household in note 1; 'dwelling' is not used) / 'rounded to the nearest thousand' — workbooks say '(thousands)' and 'Totals may not sum due to rounding'; the phrase 'nearest thousand' is not used (true in effect: R3) / revision_notes: earlier 2021–2024 editions exist as separate files — not stated in the workbooks (outside the file; check against the ONS dataset page) — each is reasonable method knowledge, but is People's wording, not ONS's; label as such or cite the ONS QMG / Census 2021 page.
- **L4 (warn)** — period_start/end are the calendar year (same convention as `families-and-households`, so consistent in the sector), but the figure is an April–June snapshot. source=LFS_Q2 and the source_version carry the quarter on every row; the explorer source line must say 'April–June quarter', not 'calendar-year average'.
- **X1 (warn)** — notion_registry_url is empty — expected, a clerk is creating the registry row. It must be filled in the manifest before the cloud load, because the loader writes notion_registry_url to the cloud indicator row. Notion was not touched.

## Summary
- **42 pass / 8 warn / 0 fail**
- Blockers: none
- Ready: recommended with caveat (see warns) (Validation does not mark Ready; Orchestrator decides)
- Caveat: Survey estimate, not census; class c/d cells are low precision; Wales and Scotland are comparison-only; no UK total and no Northern Ireland.
