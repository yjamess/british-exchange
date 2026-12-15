# QA report — 2026-12-02

**Owner:** Validation (read-only)
**Package:** People PE-G2-03D People living alone by age and sex (UK LFS, Families and households 2025 Table 6)
**Script:** `validation.qa_people_g2_03d_living_alone_2026_12_02`

## Scope
- People file: `living-alone-by-age-sex`
- Raw: `data/people/living-alone-by-age-sex/raw/2026-12-01/familiesandhouseholdsuk2025.xlsx`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum vs manifest | pass | computed a89eaa3d7f519bfa… manifest a89eaa3d7f519bfa… |
| V2 | Row count | pass | 630 rows (expected 630) — 3 sexes × 7 age rows (16+, 16-24, 25-44, 45-64, 65+, 65-74, 75+) × 30 years (1996–2025) — note 65+ and 75+ overlap 65-74/75+ by design |
| V3 | Notes keys parse (key=value; …) | pass | unparsed=0; rows missing required keys none |
| V4 | measure_type = survey on every row | pass | {'survey': 630} |
| V5 | geo_level coverage as expected | pass | {'country': 630} (expected {'country': 630}) |
| V6 | No duplicate observation keys | pass | 0 duplicates |
| V7 | status ↔ value consistent (final has value; missing has none) | pass | 0 inconsistent rows; statuses {'final': 630} |
| M0 | Manifest hygiene: every raw checksum re-computes; registry row URL present and well-formed; text fields filled | pass | 1 raw file(s) re-hashed; registry URL https://app.notion.com/p/42a65471768581adad56d2b366e831a9; problems none |
| V8 | Every curated value / CV / ci95 = raw cell (×1000), full reconciliation | pass | 630 raw cells vs 630 curated rows; mismatches 0 [] |
| V9 | ci95 absent only where raw CI is a symbol (no silent zero/blank) | pass | curated rows without ci95: 54; raw non-numeric CI cells: 54 {'ci:x': 54}; zeros stored from symbols: 0 |
| V9b | Rows with no CV class: ONS really gives none (raw CV cell is a symbol) and curated has no cv key / no symbol text | pass | raw: 54 cells have CV = [x] and CI = [x] while the estimate is a real number: {('male', '65+'): 27, ('female', '65+'): 27}, years 1996–2022 (27 years); curated rows with no cv key: 54, all final with a value. Other rows (576) carry cv a–d equal to raw. So 54 final rows = the 65+ male and female series 1996–2022 (only the overlap total 65+ lacks ONS reliability; 65-74 and 75+ have it). |
| V10 | Periods: calendar years 1996–2025 | pass | 1996–2025 (30 years); bad dates 0 |
| V11 | 2025 spots: people 8,570k; male 4,036k + female 4,534k | pass | people 8,570,000; male 4,036,000 + female 4,534,000 = 8,570,000 (raw 8570.0k) |
| V12 | Bands 16-24 + 25-44 + 45-64 + 65-74 + 75+ vs 16+ total (all 90 sex-year cells) | pass | 2025 people: 8,569,000 vs 8,570,000 (gap -1,000); worst gap anywhere -2,000 at all/2008; cells with /gap/>2,000: 0 [] |
| V13 | 65+ published total = 65-74 + 75+ (overlap rows are consistent) | pass | worst gap -1,000 at all/1998; 2025 people 1,732k + 2,522k = 4,254k |
| V14 | Male + Female = People for every band and year (rounding) | pass | 180 cells; worst gap +1,000 at 16+/1996; cells > 2,000: 0 |
| V15 | Unit is persons aged 16+, single kind (never households) | pass | units {'persons aged 16 or over': 630}; kinds {'living_alone': 630} |
| V16 | Cross-check vs families-and-households one_person (people living alone = one-person households) | warn | 29/30 shared years identical (2025: 8,570,000 people vs 8,570,000 households) — equal by definition, so never add the two. Years that differ: [(2014, 7598000.0, 7599000.0)] (checked in the raw workbook: Table 6 People 2014 = 7,598k, but Tables 5, 7 and 8 one-person = 7,599k — a 1k difference inside the ONS release; People matches each raw table exactly, see V8 — source rounding, not a People error) |
| M1 | Manifest: persons aged 16+ living alone (Table 6); April–June quarter; published 17 April 2026; same pinned workbook as families | pass | Table 6 title/unit and Cover sheet phrases found; both manifests carry the same SHA-256 |
| M2 | Manifest age bands: 16-24, 25-44, 45-64, 65-74, 75+ (non-overlapping) plus 65+ and 16+ totals; 65+ = 65-74 + 75+ | pass | ages in curated: ['16+', '16-24', '25-44', '45-64', '65+', '65-74', '75+']; 65+ = 65-74 + 75+ checked in V13. The manifest sentence 'age=65+ and 75+ are published totals that overlap' is loosely worded: 75+ is itself a band; only 65+ overlaps 65-74 and 75+ (doc nit, no action needed beyond the V13 note). |

## Manifest statements I could not verify from the raw workbook
- None beyond wording: all numeric and structural claims re-derived (V8, V13, V9b, M1, M2).

## Summary
- **19 pass / 1 warn / 0 fail**
- Blockers: none
- Ready: recommended with caveat (see warns) (Validation does not mark Ready; Orchestrator decides)
- Caveat: Persons aged 16+, not households: do not add to one-person households. Survey estimate with sampling error.
