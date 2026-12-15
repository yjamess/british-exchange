# QA report — 2026-12-02

**Owner:** Validation (read-only)
**Package:** People PE-G2-03C Young adults living with their parents (UK LFS 2025 edition)
**Script:** `validation.qa_people_g2_03c_young_adults_2026_12_02`

## Scope
- People file: `young-adults-living-with-parents`
- Raw: `data/people/young-adults-living-with-parents/raw/2026-12-02/youngadults2025.xlsx`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum vs manifest | pass | computed e40e8c61d93fc68a… manifest e40e8c61d93fc68a… |
| V2 | Row count | pass | 3960 rows (expected 3960) — 3 sheets (all/male/female) × 22 age rows (ages 15–34 + totals 15–34 and 20–34) × 30 years (1996–2025) × 2 kinds (living_with_parents, population) |
| V3 | Notes keys parse (key=value; …) | pass | unparsed=0; rows missing required keys none |
| V4 | measure_type = survey on every row | pass | {'survey': 3960} |
| V5 | geo_level coverage as expected | pass | {'country': 3960} (expected {'country': 3960}) |
| V6 | No duplicate observation keys | pass | 0 duplicates |
| V7 | status ↔ value consistent (final has value; missing has none) | pass | 0 inconsistent rows; statuses {'final': 3960} |
| M0 | Manifest hygiene: every raw checksum re-computes; registry row URL present and well-formed; text fields filled | pass | 1 raw file(s) re-hashed; registry URL https://app.notion.com/p/429654717685813eaf9ef322daf50be3; problems none |
| V8 | Every curated count = raw cell × 1000 (full reconciliation) | pass | 3960 raw cells compared to 3960 curated rows; mismatches 0 [] |
| V9 | Periods: calendar years 1996–2025, Jan 1 → Dec 31 | pass | 1996–2025 (30 years); bad dates 0 |
| V10 | No silent zeros where source has a symbol | pass | raw symbols seen in count/pop/ci/% columns: none; curated missing rows 0; zeros from symbols 0 |
| V11 | 20–34 living with parents: 2015 → 2025 (Notion brief: verify both) | pass | 2015 3,295k / 12,961k = 25.4224% (→25.4%); 2025 3,783k / 13,193k = 28.6743% (→28.7%); change +3.25 pp |
| V11b | Same ratio from CURATED rows (what the UI will derive) | pass | curated 2025 3,783,000 / 13,193,000 = 28.6743% |
| V12 | 15–34 total 2025: 7,202k of 16,968k | pass | 7,202k / 16,968k = 42.44% |
| V13 | Σ single ages 20–34 vs published total (rounding) | pass | 2015 lwp: Σ ages 20–34 = 3,296k vs total 3,295k (gap +1k); 2015 pop: Σ ages 20–34 = 12,959k vs total 12,961k (gap -2k); 2025 lwp: Σ ages 20–34 = 3,783k vs total 3,783k (gap +0k); 2025 pop: Σ ages 20–34 = 13,194k vs total 13,193k (gap +1k) — gaps are ONS per-age rounding (≤0.5k × 15 ages) |
| V14 | People = Males + Females within rounding (all ages, years, both kinds) | pass | 1320 cells compared; worst gap 1,000 persons (ONS rounds each sex to nearest 1,000; >2,000 flagged: 0 []) |
| V14b | Spot People vs Males+Females (living with parents) | pass | 20/2015: 454,000 vs 253,000+201,000=454,000; 27/2020: 187,000 vs 120,000+68,000=188,000; Total 20 to 34/2025: 3,783,000 vs 2,328,000+1,455,000=3,783,000; Total 15 to 34/2025: 7,202,000 vs 4,091,000+3,112,000=7,203,000 |
| V15 | Published rounded % column is NOT stored; shares derived from counts | pass | kinds {'living_with_parents': 1980, 'population': 1980}; units {'persons': 3960}; no value in 0–100 range (count rows only). Published % 20–34: 2015 25, 2025 29 (whole numbers) vs derived 25.4/28.7 |
| V16 | CV class + ci95 present on every living-with-parents count, equal to raw (×1000) | pass | 1980 count rows; missing CV 0; missing ci95 0; differs from raw 0; CV mix {'a': 924, 'b': 562, 'c': 447, 'd': 47}. Population rows carry no CV/CI by design (0 do) |
| V17 | sex × age_kind coverage (20 single ages + 2 totals per sex) | pass | {('all', 'total'): 120, ('all', 'single_year'): 1200, ('female', 'total'): 120, ('female', 'single_year'): 1200, ('male', 'total'): 120, ('male', 'single_year'): 1200} |
| M1 | Manifest definition and caveats are ONS's own: partner/child = own family; halls students not at home; 'parent' includes grandparents/step-parents; April–June quarter; LFS reweighting | pass | all six statements found in the workbook's Notes / Cover / 'Covid-19 and LFS' sheets. The manifest's 'weighting changed in 2020–22' matches: tenure added to weights from Jan–Mar 2020 data (Oct 2020), RTI reweight July 2021, further reweight June 2022 |
| M2 | Manifest release: 'Pinned 2025 edition released 2026-04-17' | pass | Cover sheet: Date published: 17 April 2026 |

## Exact ratios (recomputed from raw cells)
| Measure | Living with parents | Population | Ratio |
|---|---:|---:|---:|
| 20–34, 2015 | 3,295,000 | 12,961,000 | **25.4224%** |
| 20–34, 2025 | 3,783,000 | 13,193,000 | **28.6743%** |
| 15–34, 2025 | 7,202,000 | 16,968,000 | 42.4446% |

Notion brief claim 25.4% → 28.7%: **verified** against the original series (both ratios round to the stated one-decimal figures).

## Manifest statements I could not verify from the raw workbook
- 'next release to be announced' (revision_notes) and 'same release family as the Families and households bulletin 2025' (status_note) — the workbook has no next-release date; the release family claim matches the shared 17 April 2026 date only.

## Summary
- **22 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended (Validation does not mark Ready; Orchestrator decides)
- Caveat: LFS survey estimate (Q2) with sampling error; read CV/CI. Not living with parents ≠ living alone.
