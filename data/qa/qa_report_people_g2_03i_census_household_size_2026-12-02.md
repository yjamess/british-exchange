# QA report — 2026-12-02

**Owner:** Validation (read-only)
**Package:** People PE-G2-03I Census 2021 household size (TS017, Nomis bulk zip)
**Script:** `validation.qa_people_g2_03i_census_household_size_2026_12_02`

## Scope
- People file: `census-household-size`
- Raw: `data/people/census-household-size/raw/2026-12-02/census2021-ts017.zip`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum vs manifest | pass | computed 1896c2585265ac22… manifest 1896c2585265ac22… |
| V2 | Row count | pass | 3087 rows (expected 3087) — 343 geographies × 9 kinds (total + size_1…size_8_plus) = 3,087; 343 = 3 countries (E&W, England, Wales) + 9 English regions + 331 LTLAs (309 England + 22 Wales); the '0 people' column and the MSOA/LSOA/OA/ULTA files are not ingested; the rgn file's extra Wales row is not duplicated |
| V3 | Notes keys parse (key=value; …) | pass | unparsed=0; rows missing required keys none |
| V4 | measure_type = stock on every row | pass | {'stock': 3087} |
| V5 | geo_level coverage as expected | pass | {'country': 27, 'region': 81, 'la': 2979} (expected {'country': 27, 'region': 81, 'la': 2979}) |
| V6 | No duplicate observation keys | pass | 0 duplicates |
| V7 | status ↔ value consistent (final has value; missing has none) | pass | 0 inconsistent rows; statuses {'final': 3087} |
| M0 | Manifest hygiene: every raw checksum re-computes; registry row URL present and well-formed; text fields filled | pass | 1 raw file(s) re-hashed; registry URL https://app.notion.com/p/42a65471768581c8a704ee5a8401dd04; problems none |
| V8a | Geography count from raw: 3 countries, 9 regions, 331 LTLAs (309 E + 22 W) | pass | {'country': 3, 'region': 9, 'la': 331}; E LTLAs 309, W LTLAs 22; raw geographies of other codes in these 3 files: 0 |
| V9 | Every raw value, geography code, label and level = curated row (full reconciliation) | pass | 3087 raw cells; mismatches 0 []; extra curated rows 0 |
| V10 | Period = Census Day 2021-03-21 (single date), boundary census2021, unit households | pass | {('2021-03-21', '2021-03-21', '2021-03-21', 'census2021', 'households')} |
| V10b | No blank/suppressed cells in the raw file (no symbol to mishandle) and no zeros invented | pass | blank raw cells 0; zero-valued curated rows 0 |
| V11 | E&W total 24,783,199 households; one-person 7,481,788 | pass | raw 24,783,199 / 7,481,788 = 30.19% one-person (curated identical) |
| V12 | Σ size_1…size_8_plus = total at every geography (country / region / LTLA) | pass | 343 geographies tested; do not sum: 0 {}. (the '0 people' column is zero everywhere: True) |
| V13 | Hierarchy adds up: regions → England, LTLAs → nation, England + Wales → E&W (total households) | warn | Σ 9 regions vs England -2; Σ 309 English LTLAs vs England +24; Σ 22 Welsh LTLAs vs Wales -4; England + Wales vs E&W +5 (small gaps = ONS disclosure control on lower geographies) |
| V14 | TS017 total = TS003 total at every shared geography code (and E&W identical) | pass | 343 shared codes (differences are now documented in the manifest status_note: True); E&W total identical: True (both 24,783,199); codes where totals differ: 254 (max +7 at E06000005); examples [('E06000002', '+1'), ('E06000003', '-2'), ('E06000005', '+7'), ('E06000006', '+2'), ('E06000007', '+2'), ('E06000011', '+4')]; curated-vs-curated differences 254. The differences are inside the raw Nomis files themselves (People copies each file exactly, V9), so they are not a People error; they are consistent with ONS statistical disclosure control being applied separately to each table (my inference, the numbers are verified). Do not use the two tables to compute exact residuals. |
| V14b | TS017 one-person (size_1) = TS003 one-person households at shared codes | warn | 343 shared codes; differ at 49 (max 3 households) |
| V15 | Plausibility: E&W mean household size (8+ counted as 8, so a floor) ≈ 2.4 | pass | ≥ 2.359 people per household (LFS UK 2025 = 2.36); not stored — top band is open-ended |
| V16 | England and Wales only (no Scotland / NI / UK K02 codes) | pass | {'country': 27, 'region': 81, 'la': 2979}; non-E&W rows 0 |
| M1 | Manifest status_note, number by number: E&W 24,783,199 equal in TS017 and TS003; 254 of 343 codes differ; by up to 7; England 23,436,090 vs 23,436,086 | pass | recomputed from the two raw Nomis zips: E&W TS017 24,783,199 vs TS003 24,783,199; 254 of 343 codes differ, max /diff/ 7 (E06000005); England TS017 23,436,090 vs TS003 23,436,086; every number in the manifest text matches |
| M2 | Manifest official_release_date 2022-11-02 vs what the raw zip says | warn | manifest says 2022-11-02; the zip's own metadata file says 'Issued: 2022-12-13T00:00:00.000Z' (ONS dataset page version 1); member files are dated 2022-11-03. 2 Nov 2022 is not in the raw evidence — probably the date of the ONS Census 2021 household release, but not verifiable from the file. Documentation only; the same date is on census-household-composition. |
| M3 | Manifest: households on Census Day 2021, sizes 1 to 8 or more, E&W only, 'stocks not LFS' | pass | metadata: 'estimates as at Census Day, 21 March 2021'; classification = household size (8+ open band); only E&W codes present (V16) |

## Fix requests (owner: People)
- **FR-03I-2 (advisory, doc only, optional)** — `census-household-size`: besides the TS017/TS003 gap the manifest documents, TS017 is not additive across geographies either (V13: Σ 309 English LTLAs +24 vs England, Σ 22 Welsh LTLAs -4, England + Wales +5 vs E&W) and the one-person column differs from TS003 at 49 codes (V14b). One caveat sentence ('use each geography's own published total; do not sum or subtract across geographies or tables') would cover it. Closed: FR-03I-1 (status_note) — verified number by number (M1).

## Summary
- **19 pass / 3 warn / 0 fail**
- Blockers: none
- Ready: recommended with caveat (see warns) (Validation does not mark Ready; Orchestrator decides)
- Caveat: England and Wales only; top band is open ('8 or more'); household size ≠ dwelling size or overcrowding; Census stock ≠ LFS estimate.
