# QA report — 2026-12-01

**Owner:** Validation (read-only)
**Package:** People PE-G2-02Q Census 2021 TS012 country of birth (detailed) + crosswalk
**Script:** `validation.qa_people_g2_02q_census_birthplace_detailed_2026_12_01`

## Scope
- People file: `census-country-of-birth-detailed`; crosswalk `data/people/reference/nationality_crosswalk.csv`
- Raw: `data/people/census-country-of-birth-detailed/raw/2026-12-01/census2021-ts012.zip`
- Method: independent re-read by header text; cross-check against TS004 in every place

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum matches the pin | pass | 8ab153570ede8860… |
| V2 | Row count is 83 columns × 343 places | pass | 28,469 |
| V3 | No duplicate observation identity | pass |  |
| V4 | Same cells in the file and in the raw zip | pass | 0 differ |
| V5 | Every curated value equals its raw cell | pass | 0 differ of 28,469 |
| V6 | England and Wales total is 59,597,538 | pass | 59,597,538 |
| V7 | Every parent equals the sum of its children, in every place | pass | 8,232 tests, 0 fail |
| V8 | Total, UK-born and Middle East and Asia equal TS004 within disclosure-control noise (15) | pass | 1,029 comparisons, largest gap 13, 0 over 15 |
| V8b | Africa: TS012 minus TS004 is never below noise and never above TS004's British Overseas group | pass | 343 places, 0 outside; England and Wales gap 2,383 (British Overseas 21,092) |
| V9 | Exactly 34 named countries | pass | 34 |
| V10 | Named countries with a code but no shape on the 110m map (listed, not drawn) | pass | 2: HKG, SGP |
| V11 | Spot values: India and Poland born in England and Wales | pass | India 920,361; Poland 743,083 |
| V12 | Crosswalk by hand: Indian/Polish/Chinese match; Nepalese and Ukrainian do not | pass | 6 of 6 as expected |
| V13 | Every crosswalk row says it is a different measure | pass | 244 rows |
| V14 | Every matched label is a real TS012 country name | pass | [] |
| V15 | Units are usual residents; stock; Census Day | pass |  |
| V16 | Every kind slice fits one API request (limit 10,000) | pass | 83 kinds, largest 343 |

## Summary
- **17 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended
- Finding: TS004 (12 categories) and TS012 (60) are different classifications, perturbed separately. Totals differ by at most a few people per area; Africa differs by 2,383 nationally because TS004 carves out a British Overseas group. Never mix the two in one comparison.
- Caveats: England and Wales only; country of birth is not nationality; only 34 countries named; parents and children overlap (use is_leaf=true); the crosswalk is a name match, not a statistical link.
