# QA re-check — People Domain 03 after the cloud load (2026-12-02)

**Owner:** Validation (read-only). Validation does not mark Ready; the Orchestrator decides.
**Script:** `validation.qa_recheck_people_g2_03_post_load_2026_12_02` (re-runnable; it does not rewrite the earlier QA reports).
**Scope:** releases 376-382 (seven Households indicators) and 360, 362, 368, 369 (four Census indicators whose release date was corrected). Earlier reports (`qa_summary_people_g2_03_2026-12-02.md` and the 03C-03I reports) are untouched.
**Method in plain words:** (A) I asked the ONS API and read the zip's own metadata for the release date; (B) I re-read the raw files and re-computed every number and caveat in the two changed manifests; (C) I read the cloud tables inside a READ ONLY database transaction (database address never printed) and compared them with the curated CSV files row by row.

## Verdict per indicator
| Release | Indicator | Verdict | Pass / warn / fail | Reason |
|---|---|---|---|---|
| 376 | `census-household-size` | **Ready recommendation confirmed** | 13 / 1 / 0 | Release date 2022-12-13 is right (API + zip). Both new caveats re-derived from raw. Cloud = CSV. |
| 377 | `divorces-and-dissolutions` | **Ready recommendation confirmed** | 16 / 1 / 0 | Release date 2026-09-23 right. CP-rate 2007-2019 caveat and 2021 caveat re-derived from raw. Cloud = CSV. Doc gap (warn): 16+ to 18+ rate base, method change. |
| 378 | `families-dependent-children` | **Ready recommendation confirmed** | 5 / 0 / 0 | Cloud release current; row count, every row and release date equal the CSV/manifest; no change to values. |
| 379 | `living-alone-by-age-sex` | **Ready recommendation confirmed** | 5 / 0 / 0 | Cloud release current; row count, every row and release date equal the CSV/manifest; no change to values. |
| 380 | `marital-status-living-arrangements` | **Ready recommendation confirmed** | 5 / 0 / 0 | Cloud release current; row count, every row and release date equal the CSV/manifest; no change to values. |
| 381 | `marriages-england-wales` | **Ready recommendation confirmed** | 5 / 0 / 0 | Cloud release current; row count, every row and release date equal the CSV/manifest; no change to values. |
| 382 | `young-adults-living-with-parents` | **Ready recommendation confirmed** | 5 / 0 / 0 | Cloud release current; row count, every row and release date equal the CSV/manifest; no change to values. |
| 360 | `census-country-of-birth` | **Ready recommendation confirmed** | 6 / 1 / 0 | Release date 2022-12-13 matches ONS API + zip metadata + cloud; cloud rows = CSV. Informational warn: ONS now lists a later dataset version. |
| 362 | `census-household-composition` | **Ready recommendation confirmed** | 6 / 1 / 0 | Release date 2022-12-13 matches ONS API + zip metadata + cloud; cloud rows = CSV. Informational warn: ONS now lists a later dataset version. |
| 368 | `census-passports-held` | **Ready recommendation confirmed** | 6 / 1 / 0 | Release date 2022-12-13 matches ONS API + zip metadata + cloud; cloud rows = CSV. Informational warn: ONS now lists a later dataset version. |
| 369 | `census-year-of-arrival` | **Ready recommendation confirmed** | 6 / 1 / 0 | Release date 2022-12-13 matches ONS API + zip metadata + cloud; cloud rows = CSV. Informational warn: ONS now lists a later dataset version. |

Totals: **78 pass / 6 warn / 0 fail / 0 not run**.

## A. Release-date evidence (ONS API and zip metadata)

| Indicator | Dataset | URL read | Field `release_date` | version / state | Zip metadata line | Manifest `official_release_date` |
|---|---|---|---|---|---|---|
| `census-household-size` | TS017 | https://api.beta.ons.gov.uk/v1/datasets/TS017/editions/2021/versions/1 | `2022-12-13T00:00:00.000Z` | 1 / published | `Issued: 2022-12-13T00:00:00.000Z` in `metadata/ts017-2021-1.txt` | `2022-12-13` |
| `census-household-composition` | TS003 | https://api.beta.ons.gov.uk/v1/datasets/TS003/editions/2021/versions/1 | `2022-12-13T00:00:00.000Z` | 1 / published | `Issued: 2022-12-13T00:00:00.000Z` in `metadata/ts003-2021-1.txt` | `2022-12-13` |
| `census-country-of-birth` | TS004 | https://api.beta.ons.gov.uk/v1/datasets/TS004/editions/2021/versions/1 | `2022-12-13T00:00:00.000Z` | 1 / published | `Issued: 2022-12-13T00:00:00.000Z` in `metadata/ts004-2021-1.txt` | `2022-12-13` |
| `census-passports-held` | TS005 | https://api.beta.ons.gov.uk/v1/datasets/TS005/editions/2021/versions/1 | `2022-12-13T00:00:00.000Z` | 1 / published | `Issued: 2022-12-13T00:00:00.000Z` in `metadata/ts005-2021-1.txt` | `2022-12-13` |
| `census-year-of-arrival` | TS015 | https://api.beta.ons.gov.uk/v1/datasets/TS015/editions/2021/versions/1 | `2022-12-13T00:00:00.000Z` | 1 / published | `Issued: 2022-12-13T00:00:00.000Z` in `metadata/ts015-2021-1.txt` | `2022-12-13` |

Divorces workbook: https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/divorce/datasets/divorcesanddissolutionsinenglandandwales/2024and2025/data -> description.releaseDate '2026-09-22T23:00:00.000Z' (= 2026-09-23 in Europe/London), edition '2024 and 2025'

Observation: the ONS API's *latest* version of TS017/TS004/TS005/TS015 is 3 and of TS003 is 4 (later versions released 2023-01-30, 2023-03-28 and, for TS003, 2023-11-16). People pins version 1 (13 Dec 2022), which is what the manifest says, so the date is correct for the data held. The API gives no change notes for later versions; whether any Nomis counts differ I cannot say from this evidence.

## B and C. Checks by indicator

### census-household-size (release 376)
| ID | Check | Result | Evidence |
|----|-------|--------|----------|
| A-TS017 | official_release_date = ONS API release_date = zip metadata Issued (TS017) | pass | manifest 2022-12-13; API https://api.beta.ons.gov.uk/v1/datasets/TS017/editions/2021/versions/1 -> release_date '2022-12-13T00:00:00.000Z', version 1, state 'published'; zip census-household-size/raw/2026-12-02/census2021-ts017.zip member metadata/ts017-2021-1.txt -> 'Issued: 2022-12-13T00:00:00.000Z' |
| A-TS017-v | Pinned version 1 vs ONS latest version (TS017) | warn | ONS dataset https://api.beta.ons.gov.uk/v1/datasets/TS017 -> links.latest_version = version 3; the Nomis zip pinned by People is version 1 (metadata Version: 1). The API lists no latest_changes, alerts or usage_notes for later versions, so I cannot say whether any values changed; the 2022-12-13 date is correct for version 1. Informational. |
| B1-1 | Caveat: 309 English LTLAs sum +24 vs England; 22 Welsh LTLAs -4 vs Wales; England + Wales +5 vs E&W | pass | recomputed from raw TS017 ctry/rgn/ltla CSVs: 309 English LTLAs sum +24 vs England 23,436,090; 22 Welsh LTLAs -4 vs Wales 1,347,114; England + Wales +5 vs E&W 24,783,199 |
| B1-2 | Caveat: one-person counts differ from TS003 at 49 of 343 codes (by up to 3) | pass | TS017 size_1 vs TS003 'One person household' at 343 shared codes: 49 differ, max /diff/ 3 |
| B1-3 | status_note: E&W 24,783,199 equal in both tables; 254 of 343 totals differ by up to 7; England 23,436,090 vs 23,436,086 | pass | E&W TS017 24,783,199 / TS003 24,783,199; 254 of 343 totals differ, max 7; England 23,436,090 vs 23,436,086 |
| B1-4 | Curated CSV = raw TS017 for every cell (value, code, label) | pass | 343 geographies x 9 = 3087 raw cells; curated rows 3087; mismatches 0; extra 0 |
| B1-5 | Definition: sizes 1 to 8 or more; Census Day 2021; E&W only; geography country/region/LTLA; no zero '0 people' band stored | pass | geo_level counts {'country': 27, 'region': 81, 'la': 2979}; raw '0 people' column is 0 everywhere |
| B1-6 | revision_notes: 'dataset version 1, released by ONS 13 Dec 2022; the Nomis files are dated 3 Nov 2022' | pass | zip member file dates ['2022-11-03']; 'Version: 1' and 'Issued: 2022-12-13' in metadata (see A-TS017); API release_date 2022-12-13 |
| B1-7 | Manifest hygiene: raw zip checksum re-computes | pass | 1896c2585265ac22... = manifest |
| C376-a | Release 376 belongs to census-household-size, is_current, and is the current release | pass | indicator_id 'census-household-size'; is_current True; all releases for the indicator [376]; current ids [376]; session transaction_read_only = on |
| C376-b | Release 376 official_release_date = manifest | pass | cloud 2022-12-13; manifest 2022-12-13 |
| C376-c | Release 376 cloud checksum_sha256 = manifest raw checksum | pass | cloud 1896c2585265ac22...; manifest 1896c2585265ac22...; cloud raw_path 'raw/2026-12-02/census2021-ts017.zip'; manifest path 'raw/2026-12-02/census2021-ts017.zip' |
| C376-d | Release 376: cloud row count = curated data lines | pass | cloud rows 3087; CSV physical data lines (file lines minus header) 3087; CSV parsed rows 3087 |
| C376-e | Release 376: every cloud row = curated row (period, geography code+label, value, unit, status, notes) as a multiset | pass | 3087 CSV rows vs 3087 cloud rows; rows only in cloud 0; only in CSV 0; identical keys occurring more than once (handled by counting) 0; observation.indicator_id all 'census-household-size': True; source_version equal in CSV / cloud rows / release: True |

### divorces-and-dissolutions (release 377)
| ID | Check | Result | Evidence |
|----|-------|--------|----------|
| A-DIV | official_release_date 2026-09-23 = ONS dataset page releaseDate (UK time) and edition '2024 and 2025' | pass | https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/divorce/datasets/divorcesanddissolutionsinenglandandwales/2024and2025/data -> description.releaseDate '2026-09-22T23:00:00.000Z' (= 2026-09-23 in Europe/London), edition '2024 and 2025'; manifest 2026-09-23. (The raw JSON time is 22:00 UTC the day before because the UK is on summer time.) |
| B2-0 | Raw workbook checksum re-computes = manifest | pass | f526727431c069f6... = manifest |
| B2-1 | Every raw cell <-> curated row; [x]/[z] skipped; [u] -> missing; reliability letters | pass | 2937 raw cells: 1938 numbers + 163 [u] = 2101 rows; 836 [x]/[z] skipped; curated 2101; mismatches 0 []; extra 0 |
| B2-2 | Definition spans: counts 1858-2025, rates 1950-2025, median duration 1963-2025 | pass | raw year spans {DIV-T1: 1858-2025, DIV-T6: 1950-2025, DIV-T8: 1963-2025}; curated spans match (B2-1) |
| B2-3 | ONS Notes sheet, note 26: CP dissolution rates published for 2007 to 2019, not 2020 onwards, because of population-estimate quality | pass | Notes sheet row 26 reads: 'Civil partnership dissolution rates have been published for 2007 to 2019 but not for 2020 onwards because of concerns about the quality of the population estimates by marital status for the civil partnered popu...'. (My earlier report cited 'Notes 28-29' for this; note 26 is the correct number, 28-29 are about sex split and quality bars.) |
| B2-4 | Caveat 'CP dissolution rates published only for 2007-2019': raw numeric years and stored rows agree | pass | raw Table 6 CP-dissolution-rate cells with a number: years 2007-2019 (13 years) for partnership/sex [('all', 'all'), ('same_sex', 'all')]; stored numeric years 2007-2019; 2020+ raw cells by symbol {2020: {'u': 3, 'x': 6}, 2021: {'u': 3, 'x': 6}, 2022: {'u': 3, 'x': 6}, 2023: {'u': 3, 'x': 6}, 2024: {'u': 3, 'x': 6}, 2025: {'u': 3, 'x': 6}} ([u] = low reliability, [x] = not available: no number is published); curated rows for 2020+ (year, status) [(2020, 'missing'), (2021, 'missing'), (2022, 'missing'), (2023, 'missing'), (2024, 'missing'), (2025, 'missing')] = value-less 'missing' rows, no invented numbers |
| B2-5 | Caveat 2021: All row 114,185 vs 113,505 + 682 = 114,187; opposite-sex 111,934 = 111,934 divorces yet 2 CP dissolutions | pass | raw Table 1 2021: All 114,185 / divorces 113,505 / CP 682 (sum 114,187); Opposite-sex 111,934 / 111,934 / 2; years where all != divorces + CP in any row: [2021] |
| B2-6 | ONS note 4 supports the reason: first opposite-sex CP dissolutions recorded in 2021 | pass | Notes sheet row 4 states it. (ONS does not say why the 2 events are missing from the 'all dissolutions' column; that part stays an inference.) |
| B2-7 | Context caveats: Act in force 6 April 2022 (note 14); 20-week minimum (note 8); 2017 backlog -> 2018/19 (note 9); court disruption from 2020 (note 6) | pass | all four phrases found in the Notes sheet. Nuance: ONS note 6 says disruption 'from 2020 onwards', the manifest says 'court backlogs in 2017-19 and 2020-21' (a narrower window than ONS; not wrong, but 2021 end is People's wording). |
| B2-8 | Caveat 'rate denominators are the married / civil-partnered population' | pass | Notes 20, 23, 25, 29 define the denominators (opposite-sex divorce rate: population in opposite-sex marriages; CP rate: civil partnered population). |
| B2-9 | NEW: is the 16+ -> 18+ rate-population change (note 21) and the 2024-25 method change (note 23) in the manifest? | warn | Note 21: 'The Marriage and Civil Partnership (Minimum Age) Act 2022 increased the minimum age for marriage and civil partnership in England and Wales from 16 to 18 years from 27 February 2023. Rates published for 2024 and earlier are based ' Note 23: methodology for divorce rates changed in this release and was applied to the back series (denominators now opposite-sex / same-sex married populations). The manifest says nothing about either. Rate numbers still match the raw workbook; this is a documentation gap only. Optional wording for People. |
| B2-10 | Caveat 'separations without a court order are not counted' appears in the workbook | pass | Cover sheet wording found. |
| C377-a | Release 377 belongs to divorces-and-dissolutions, is_current, and is the current release | pass | indicator_id 'divorces-and-dissolutions'; is_current True; all releases for the indicator [377]; current ids [377]; session transaction_read_only = on |
| C377-b | Release 377 official_release_date = manifest | pass | cloud 2026-09-23; manifest 2026-09-23 |
| C377-c | Release 377 cloud checksum_sha256 = manifest raw checksum | pass | cloud f526727431c069f6...; manifest f526727431c069f6...; cloud raw_path 'raw/2026-12-02/divorcesanddissolutionsworkbookfinal2024and2025.xlsx'; manifest path 'raw/2026-12-02/divorcesanddissolutionsworkbookfinal2024and2025.xlsx' |
| C377-d | Release 377: cloud row count = curated data lines | pass | cloud rows 2101; CSV physical data lines (file lines minus header) 2101; CSV parsed rows 2101 |
| C377-e | Release 377: every cloud row = curated row (period, geography code+label, value, unit, status, notes) as a multiset | pass | 2101 CSV rows vs 2101 cloud rows; rows only in cloud 0; only in CSV 0; identical keys occurring more than once (handled by counting) 0; observation.indicator_id all 'divorces-and-dissolutions': True; source_version equal in CSV / cloud rows / release: True |

### families-dependent-children (release 378)
| ID | Check | Result | Evidence |
|----|-------|--------|----------|
| C378-a | Release 378 belongs to families-dependent-children, is_current, and is the current release | pass | indicator_id 'families-dependent-children'; is_current True; all releases for the indicator [378]; current ids [378]; session transaction_read_only = on |
| C378-b | Release 378 official_release_date = manifest | pass | cloud 2026-04-17; manifest 2026-04-17 |
| C378-c | Release 378 cloud checksum_sha256 = manifest raw checksum | pass | cloud a89eaa3d7f519bfa...; manifest a89eaa3d7f519bfa...; cloud raw_path 'raw/2026-12-01/familiesandhouseholdsuk2025.xlsx'; manifest path 'raw/2026-12-01/familiesandhouseholdsuk2025.xlsx' |
| C378-d | Release 378: cloud row count = curated data lines | pass | cloud rows 1060; CSV physical data lines (file lines minus header) 1060; CSV parsed rows 1060 |
| C378-e | Release 378: every cloud row = curated row (period, geography code+label, value, unit, status, notes) as a multiset | pass | 1060 CSV rows vs 1060 cloud rows; rows only in cloud 0; only in CSV 0; identical keys occurring more than once (handled by counting) 0; observation.indicator_id all 'families-dependent-children': True; source_version equal in CSV / cloud rows / release: True |

### living-alone-by-age-sex (release 379)
| ID | Check | Result | Evidence |
|----|-------|--------|----------|
| C379-a | Release 379 belongs to living-alone-by-age-sex, is_current, and is the current release | pass | indicator_id 'living-alone-by-age-sex'; is_current True; all releases for the indicator [379]; current ids [379]; session transaction_read_only = on |
| C379-b | Release 379 official_release_date = manifest | pass | cloud 2026-04-17; manifest 2026-04-17 |
| C379-c | Release 379 cloud checksum_sha256 = manifest raw checksum | pass | cloud a89eaa3d7f519bfa...; manifest a89eaa3d7f519bfa...; cloud raw_path 'raw/2026-12-01/familiesandhouseholdsuk2025.xlsx'; manifest path 'raw/2026-12-01/familiesandhouseholdsuk2025.xlsx' |
| C379-d | Release 379: cloud row count = curated data lines | pass | cloud rows 630; CSV physical data lines (file lines minus header) 630; CSV parsed rows 630 |
| C379-e | Release 379: every cloud row = curated row (period, geography code+label, value, unit, status, notes) as a multiset | pass | 630 CSV rows vs 630 cloud rows; rows only in cloud 0; only in CSV 0; identical keys occurring more than once (handled by counting) 0; observation.indicator_id all 'living-alone-by-age-sex': True; source_version equal in CSV / cloud rows / release: True |

### marital-status-living-arrangements (release 380)
| ID | Check | Result | Evidence |
|----|-------|--------|----------|
| C380-a | Release 380 belongs to marital-status-living-arrangements, is_current, and is the current release | pass | indicator_id 'marital-status-living-arrangements'; is_current True; all releases for the indicator [380]; current ids [380]; session transaction_read_only = on |
| C380-b | Release 380 official_release_date = manifest | pass | cloud 2026-07-31; manifest 2026-07-31 |
| C380-c | Release 380 cloud checksum_sha256 = manifest raw checksum | pass | cloud d7b21bf5c4bcac4f...; manifest d7b21bf5c4bcac4f...; cloud raw_path 'raw/2026-12-02/maritalstatuslivingarrangements2002to2025englandandwales.xlsx'; manifest path 'raw/2026-12-02/maritalstatuslivingarrangements2002to2025englandandwales.xlsx' |
| C380-d | Release 380: cloud row count = curated data lines | pass | cloud rows 9726; CSV physical data lines (file lines minus header) 9726; CSV parsed rows 9726 |
| C380-e | Release 380: every cloud row = curated row (period, geography code+label, value, unit, status, notes) as a multiset | pass | 9726 CSV rows vs 9726 cloud rows; rows only in cloud 0; only in CSV 0; identical keys occurring more than once (handled by counting) 0; observation.indicator_id all 'marital-status-living-arrangements': True; source_version equal in CSV / cloud rows / release: True |

### marriages-england-wales (release 381)
| ID | Check | Result | Evidence |
|----|-------|--------|----------|
| C381-a | Release 381 belongs to marriages-england-wales, is_current, and is the current release | pass | indicator_id 'marriages-england-wales'; is_current True; all releases for the indicator [381]; current ids [381]; session transaction_read_only = on |
| C381-b | Release 381 official_release_date = manifest | pass | cloud 2025-11-18; manifest 2025-11-18 |
| C381-c | Release 381 cloud checksum_sha256 = manifest raw checksum | pass | cloud 47eebc1473327a08...; manifest 47eebc1473327a08...; cloud raw_path 'raw/2026-12-02/marriagesworkbook2023.xlsx'; manifest path 'raw/2026-12-02/marriagesworkbook2023.xlsx' |
| C381-d | Release 381: cloud row count = curated data lines | pass | cloud rows 2302; CSV physical data lines (file lines minus header) 2302; CSV parsed rows 2302 |
| C381-e | Release 381: every cloud row = curated row (period, geography code+label, value, unit, status, notes) as a multiset | pass | 2302 CSV rows vs 2302 cloud rows; rows only in cloud 0; only in CSV 0; identical keys occurring more than once (handled by counting) 0; observation.indicator_id all 'marriages-england-wales': True; source_version equal in CSV / cloud rows / release: True |

### young-adults-living-with-parents (release 382)
| ID | Check | Result | Evidence |
|----|-------|--------|----------|
| C382-a | Release 382 belongs to young-adults-living-with-parents, is_current, and is the current release | pass | indicator_id 'young-adults-living-with-parents'; is_current True; all releases for the indicator [382]; current ids [382]; session transaction_read_only = on |
| C382-b | Release 382 official_release_date = manifest | pass | cloud 2026-04-17; manifest 2026-04-17 |
| C382-c | Release 382 cloud checksum_sha256 = manifest raw checksum | pass | cloud e40e8c61d93fc68a...; manifest e40e8c61d93fc68a...; cloud raw_path 'raw/2026-12-02/youngadults2025.xlsx'; manifest path 'raw/2026-12-02/youngadults2025.xlsx' |
| C382-d | Release 382: cloud row count = curated data lines | pass | cloud rows 3960; CSV physical data lines (file lines minus header) 3960; CSV parsed rows 3960 |
| C382-e | Release 382: every cloud row = curated row (period, geography code+label, value, unit, status, notes) as a multiset | pass | 3960 CSV rows vs 3960 cloud rows; rows only in cloud 0; only in CSV 0; identical keys occurring more than once (handled by counting) 0; observation.indicator_id all 'young-adults-living-with-parents': True; source_version equal in CSV / cloud rows / release: True |

### census-country-of-birth (release 360)
| ID | Check | Result | Evidence |
|----|-------|--------|----------|
| A-TS004 | official_release_date = ONS API release_date = zip metadata Issued (TS004) | pass | manifest 2022-12-13; API https://api.beta.ons.gov.uk/v1/datasets/TS004/editions/2021/versions/1 -> release_date '2022-12-13T00:00:00.000Z', version 1, state 'published'; zip census-country-of-birth/raw/2026-12-01/census2021-ts004.zip member metadata/ts004-2021-1.txt -> 'Issued: 2022-12-13T00:00:00.000Z' |
| A-TS004-v | Pinned version 1 vs ONS latest version (TS004) | warn | ONS dataset https://api.beta.ons.gov.uk/v1/datasets/TS004 -> links.latest_version = version 3; the Nomis zip pinned by People is version 1 (metadata Version: 1). The API lists no latest_changes, alerts or usage_notes for later versions, so I cannot say whether any values changed; the 2022-12-13 date is correct for version 1. Informational. |
| C360-a | Release 360 belongs to census-country-of-birth, is_current, and is the current release | pass | indicator_id 'census-country-of-birth'; is_current True; all releases for the indicator [360]; current ids [360]; session transaction_read_only = on |
| C360-b | Release 360 official_release_date = manifest | pass | cloud 2022-12-13; manifest 2022-12-13 |
| C360-c | Release 360 cloud checksum_sha256 = manifest raw checksum | pass | cloud 03d7a27b31672a47...; manifest 03d7a27b31672a47...; cloud raw_path 'raw/2026-12-01/census2021-ts004.zip'; manifest path 'raw/2026-12-01/census2021-ts004.zip' |
| C360-d | Release 360: cloud row count = curated data lines | pass | cloud rows 3087; CSV physical data lines (file lines minus header) 3087; CSV parsed rows 3087 |
| C360-e | Release 360: every cloud row = curated row (period, geography code+label, value, unit, status, notes) as a multiset | pass | 3087 CSV rows vs 3087 cloud rows; rows only in cloud 0; only in CSV 0; identical keys occurring more than once (handled by counting) 0; observation.indicator_id all 'census-country-of-birth': True; source_version equal in CSV / cloud rows / release: True |

### census-household-composition (release 362)
| ID | Check | Result | Evidence |
|----|-------|--------|----------|
| A-TS003 | official_release_date = ONS API release_date = zip metadata Issued (TS003) | pass | manifest 2022-12-13; API https://api.beta.ons.gov.uk/v1/datasets/TS003/editions/2021/versions/1 -> release_date '2022-12-13T00:00:00.000Z', version 1, state 'published'; zip census-household-composition/raw/2026-12-01/census2021-ts003.zip member metadata/ts003-2021-1.txt -> 'Issued: 2022-12-13T00:00:00.000Z' |
| A-TS003-v | Pinned version 1 vs ONS latest version (TS003) | warn | ONS dataset https://api.beta.ons.gov.uk/v1/datasets/TS003 -> links.latest_version = version 4; the Nomis zip pinned by People is version 1 (metadata Version: 1). The API lists no latest_changes, alerts or usage_notes for later versions, so I cannot say whether any values changed; the 2022-12-13 date is correct for version 1. Informational. |
| C362-a | Release 362 belongs to census-household-composition, is_current, and is the current release | pass | indicator_id 'census-household-composition'; is_current True; all releases for the indicator [362]; current ids [362]; session transaction_read_only = on |
| C362-b | Release 362 official_release_date = manifest | pass | cloud 2022-12-13; manifest 2022-12-13 |
| C362-c | Release 362 cloud checksum_sha256 = manifest raw checksum | pass | cloud 86f1a4097a2e1cd6...; manifest 86f1a4097a2e1cd6...; cloud raw_path 'raw/2026-12-01/census2021-ts003.zip'; manifest path 'raw/2026-12-01/census2021-ts003.zip' |
| C362-d | Release 362: cloud row count = curated data lines | pass | cloud rows 2744; CSV physical data lines (file lines minus header) 2744; CSV parsed rows 2744 |
| C362-e | Release 362: every cloud row = curated row (period, geography code+label, value, unit, status, notes) as a multiset | pass | 2744 CSV rows vs 2744 cloud rows; rows only in cloud 0; only in CSV 0; identical keys occurring more than once (handled by counting) 0; observation.indicator_id all 'census-household-composition': True; source_version equal in CSV / cloud rows / release: True |

### census-passports-held (release 368)
| ID | Check | Result | Evidence |
|----|-------|--------|----------|
| A-TS005 | official_release_date = ONS API release_date = zip metadata Issued (TS005) | pass | manifest 2022-12-13; API https://api.beta.ons.gov.uk/v1/datasets/TS005/editions/2021/versions/1 -> release_date '2022-12-13T00:00:00.000Z', version 1, state 'published'; zip census-passports-held/raw/2026-12-01/census2021-ts005.zip member metadata/ts005-2021-1.txt -> 'Issued: 2022-12-13T00:00:00.000Z' |
| A-TS005-v | Pinned version 1 vs ONS latest version (TS005) | warn | ONS dataset https://api.beta.ons.gov.uk/v1/datasets/TS005 -> links.latest_version = version 3; the Nomis zip pinned by People is version 1 (metadata Version: 1). The API lists no latest_changes, alerts or usage_notes for later versions, so I cannot say whether any values changed; the 2022-12-13 date is correct for version 1. Informational. |
| C368-a | Release 368 belongs to census-passports-held, is_current, and is the current release | pass | indicator_id 'census-passports-held'; is_current True; all releases for the indicator [368]; current ids [368]; session transaction_read_only = on |
| C368-b | Release 368 official_release_date = manifest | pass | cloud 2022-12-13; manifest 2022-12-13 |
| C368-c | Release 368 cloud checksum_sha256 = manifest raw checksum | pass | cloud 7e268e09d277ee8f...; manifest 7e268e09d277ee8f...; cloud raw_path 'raw/2026-12-01/census2021-ts005.zip'; manifest path 'raw/2026-12-01/census2021-ts005.zip' |
| C368-d | Release 368: cloud row count = curated data lines | pass | cloud rows 4459; CSV physical data lines (file lines minus header) 4459; CSV parsed rows 4459 |
| C368-e | Release 368: every cloud row = curated row (period, geography code+label, value, unit, status, notes) as a multiset | pass | 4459 CSV rows vs 4459 cloud rows; rows only in cloud 0; only in CSV 0; identical keys occurring more than once (handled by counting) 0; observation.indicator_id all 'census-passports-held': True; source_version equal in CSV / cloud rows / release: True |

### census-year-of-arrival (release 369)
| ID | Check | Result | Evidence |
|----|-------|--------|----------|
| A-TS015 | official_release_date = ONS API release_date = zip metadata Issued (TS015) | pass | manifest 2022-12-13; API https://api.beta.ons.gov.uk/v1/datasets/TS015/editions/2021/versions/1 -> release_date '2022-12-13T00:00:00.000Z', version 1, state 'published'; zip census-year-of-arrival/raw/2026-12-01/census2021-ts015.zip member metadata/ts015-2021-1.txt -> 'Issued: 2022-12-13T00:00:00.000Z' |
| A-TS015-v | Pinned version 1 vs ONS latest version (TS015) | warn | ONS dataset https://api.beta.ons.gov.uk/v1/datasets/TS015 -> links.latest_version = version 3; the Nomis zip pinned by People is version 1 (metadata Version: 1). The API lists no latest_changes, alerts or usage_notes for later versions, so I cannot say whether any values changed; the 2022-12-13 date is correct for version 1. Informational. |
| C369-a | Release 369 belongs to census-year-of-arrival, is_current, and is the current release | pass | indicator_id 'census-year-of-arrival'; is_current True; all releases for the indicator [369]; current ids [369]; session transaction_read_only = on |
| C369-b | Release 369 official_release_date = manifest | pass | cloud 2022-12-13; manifest 2022-12-13 |
| C369-c | Release 369 cloud checksum_sha256 = manifest raw checksum | pass | cloud 316e76f562fdb009...; manifest 316e76f562fdb009...; cloud raw_path 'raw/2026-12-01/census2021-ts015.zip'; manifest path 'raw/2026-12-01/census2021-ts015.zip' |
| C369-d | Release 369: cloud row count = curated data lines | pass | cloud rows 5488; CSV physical data lines (file lines minus header) 5488; CSV parsed rows 5488 |
| C369-e | Release 369: every cloud row = curated row (period, geography code+label, value, unit, status, notes) as a multiset | pass | 5488 CSV rows vs 5488 cloud rows; rows only in cloud 0; only in CSV 0; identical keys occurring more than once (handled by counting) 0; observation.indicator_id all 'census-year-of-arrival': True; source_version equal in CSV / cloud rows / release: True |

## C. Cloud summary table

| Release | Indicator | Cloud rows | CSV data lines | Current | Other releases for indicator | Date cloud / manifest | Checksum = manifest | Rows only in cloud / only in CSV |
|---|---|---|---|---|---|---|---|---|
| 376 | `census-household-size` | 3,087 | 3,087 | True | [376] | 2022-12-13 / 2022-12-13 | True | 0 / 0 |
| 377 | `divorces-and-dissolutions` | 2,101 | 2,101 | True | [377] | 2026-09-23 / 2026-09-23 | True | 0 / 0 |
| 378 | `families-dependent-children` | 1,060 | 1,060 | True | [378] | 2026-04-17 / 2026-04-17 | True | 0 / 0 |
| 379 | `living-alone-by-age-sex` | 630 | 630 | True | [379] | 2026-04-17 / 2026-04-17 | True | 0 / 0 |
| 380 | `marital-status-living-arrangements` | 9,726 | 9,726 | True | [380] | 2026-07-31 / 2026-07-31 | True | 0 / 0 |
| 381 | `marriages-england-wales` | 2,302 | 2,302 | True | [381] | 2025-11-18 / 2025-11-18 | True | 0 / 0 |
| 382 | `young-adults-living-with-parents` | 3,960 | 3,960 | True | [382] | 2026-04-17 / 2026-04-17 | True | 0 / 0 |
| 360 | `census-country-of-birth` | 3,087 | 3,087 | True | [360] | 2022-12-13 / 2022-12-13 | True | 0 / 0 |
| 362 | `census-household-composition` | 2,744 | 2,744 | True | [362] | 2022-12-13 / 2022-12-13 | True | 0 / 0 |
| 368 | `census-passports-held` | 4,459 | 4,459 | True | [368] | 2022-12-13 / 2022-12-13 | True | 0 / 0 |
| 369 | `census-year-of-arrival` | 5,488 | 5,488 | True | [369] | 2022-12-13 / 2022-12-13 | True | 0 / 0 |

## Not verifiable from the raw files
- census-household-size: 'Census 2021 LA boundaries differ from later vintages' and 'Household size is not overcrowding/occupancy' are context statements, not numbers in the raw file; not tested. 'Open top band (8+) means no exact mean' follows from the raw column 'Household size: 8 or more people'.
- divorces-and-dissolutions: 'Separations without a court order are not counted' (cover/Notes: couples who separate but do not divorce are not included - checked by phrase search); 'Scotland and Northern Ireland publish separately' is not stated in the workbook. status_note 'Tables 2-5 and 7 not ingested' is true, but Tables 9a-9c (cumulative % ending in dissolution) are also not ingested and not mentioned (informational).

## Summary
- **78 pass / 6 warn / 0 fail / 0 not run.**
- Blockers for marking a registry row Ready: none.
- Ready is decided by the Orchestrator (Validation does not change the registry).
