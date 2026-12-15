# QA re-check — People 03 Census households: Scotland 2022 and Northern Ireland 2021 — 2026-12-02

**Owner:** Validation (read-only; no People data, docs, web, Notion or registry touched; no cloud read made)
**Follow-up to:** `qa_report_people_scotland_ni_census_households_2026-12-02.md` after People's fixes.
**Script:** `validation.qa_people_scotland_ni_census_households_2026_12_02_recheck` — re-run: `cd src && uv run python -m validation.qa_people_scotland_ni_census_households_2026_12_02_recheck`
**Method:** raw NRS zip and NISRA workbooks re-read with Validation's own readers (no `people.connectors` import); every curated row compared with its raw cell; loader keys computed with `britain_exchange.dimensions` (the code `load_ready.py` uses); web pages read 2026-12-02.

## Verdicts
| Package | Ready for cloud load | Pass / Warn / Fail |
|---|---|---|
| A `scotland-census-households` — observations.csv (35 derived rows → Postgres) | **yes** (warns: wording only) | 9 / 2 / 0 |
| A `scotland-census-households` — output_areas.csv (1,622,705 rows → Storage) | **yes** for the data; stored-object sha-256 not independently confirmed (see A-oa-10) | 10 / 1 / 0 |
| B `ni-census-households` (65,391 rows → Postgres) | **yes** (warns: info only) | 13 / 1 / 0 |

Validation does not mark anything Ready in the registry; the Orchestrator does. No blocking issue found.

## A. Scotland — observations.csv (derived rows)
| ID | Check | Result | Evidence |
|----|-------|--------|----------|
| A-obs-1 | observations.csv SHA-256 = the value in the brief | **pass** | recomputed 147a6295bcf7dd85a68de91d18d1449a38192ddb39e4215abec1d2947b8cd81e |
| A-obs-2 | observations.csv holds ONLY the 35 derived Scotland rows (every row derived=sum_of_output_areas, geo_level=country, S92000003) | **pass** | 35 rows; all derived True; all country True; all S92000003/Scotland True; no output-area rows True |
| A-obs-3 | All 35 derived values = my own sum of the 46,363 raw output-area cells (dash = 0) | **pass** | mismatches 0; distinct (series, kind) 35; kinds in raw 35 |
| A-obs-4 | UV406 and UV113 totals are both 2,508,542; NRS unrounded 2,509,269 differs by -727 | **pass** | UV406 2,508,542; UV113 2,508,542; minus NRS unrounded 2,509,269 = -727 (-0.029%) |
| A-obs-5 | Row fields: indicator_id, unit=households, status final, period 2022-03-20, source_version | **pass** | all 35 rows consistent: True |
| A-obs-6 | Loader keys: dim_category = kind, dim_series = series; 35 distinct identity hashes; unit present | **pass** | 35 distinct hashes of 35; keys match notes True |
| A-obs-7 | Manifest caveat quotes the NRS unrounded 2,509,269 and the -727 difference | **pass** | caveat has '2,508,542', '2,509,269', '727 lower, -0.03%' (check against recomputed -0.029%) |
| A-obs-8 | Zero caveat: NRS does not define the dash; written confirmation pending; owner decision; evidence cited | **pass** | 'no NRS document defines it' True; 'Written confirmation from NRS is pending' True; owner decision + zero_symbol=dash True |
| A-obs-8b | Zero caveat wording is internally consistent | **warn** | the sentence says "NRS prints '-' for zero and no NRS document defines it": the first half states as fact what the second half says NRS never wrote. Suggest "NRS does not define '-'; we read it as zero" (wording only, no value impact). |
| A-obs-9 | Release dates in manifest: UV406 21 May 2024, UV113 1 Aug 2024, official_release_date 2024-08-01 explained as 'later of the two' | **pass** | official_release_date 2024-08-01; revision_notes carry both dates |
| A-obs-10 | status_note and caveat describe the current storage state | **warn** | status_note says: 'Built 2026-12-02; not Ready (not in cloud). Output-area grain plus a derived Scotland tota…'; caveat says 'planned archive path'. The archive index already lists the object (see A-oa-9), so the wording is stale once the owner publishes; no value impact. |

## A. Scotland — output_areas.csv
| ID | Check | Result | Evidence |
|----|-------|--------|----------|
| A-oa-1 | output_areas.csv SHA-256 = the value in the brief | **pass** | recomputed ce69a05c63a72ea6c52e438dc6c37055619e1a9d1ab0e05a4306367fbcf7cbaf; 469,634,108 bytes |
| A-oa-2 | Header identical to observations.csv (same columns) | **pass** | ['indicator_id', 'period_start', 'period_end', 'geography_code', 'geography_label', 'value', 'unit', 'observation_status', 'source_version', 'notes'] |
| A-oa-3 | Row count = 1,622,705 = 46,363 output areas × 35 kinds = raw cells | **pass** | 1,622,705 curated; 46,363 OAs × 35 = 1,622,705; raw cells 1,622,705 |
| A-oa-4 | EVERY row reconciles to the raw NRS cell (value, label, fields, period, version, notes); none stray, none missing, none duplicated | **pass** | mismatches none; stray 0; raw cells missing 0; duplicate keys 0 |
| A-oa-5 | Split is complete and disjoint: 35 + 1,622,705 = 1,622,740 = 46,363 × 35 + 35 | **pass** | 35 + 1,622,705 = 1,622,740; overlap on (series, kind, S92000003) 0; derived rows inside output_areas.csv 0; S92000003 rows in output_areas.csv 0 |
| A-oa-6 | Zero handling: every raw dash is a 0 tagged zero_symbol=dash; no number carries the tag; no non-zero value became 0 | **pass** | raw dash cells 507,602; loaded as 0 with the tag 507,602; tag on a real number 0; positive raw values loaded as 0: 0; literal '0' in raw 0 |
| A-oa-7 | Fixed fields on every row: indicator_id, unit households, status final | **pass** | {('scotland-census-households', 'households', 'final'): 1622705} |
| A-oa-8 | Perturbation quantified: parts do not always add to totals (cell-key rounding) | **pass** | UV406 total vs Σ bands: 32,229 of 46,363 OAs off (69.5%); mean /gap/ among those 2.51; range -13 to +12; net -532 households. Full table in the Perturbation section. |
| A-oa-9 | Archive index (data/_archive_index.json) lists the object: key, gzip, source sha = local file, stored sha = value in the brief | **pass** | entry {'path': 'data/people/scotland-census-households/curated/output_areas.csv', 'size': 469634108, 'checksum_sha256': 'ce69a05c63a72ea6c52e438dc6c37055619e1a9d1ab0e05a4306367fbcf7cbaf', 'storage_key': 'people/scotland-census-households/curated/output_areas.csv.gz', 'uploaded_at': '2026-12-02T19:30:52.888754+00:00', 'local_deleted': False, 'compression': 'gzip', 'stored_size': 8510267, 'stored_checksum_sha256': 'c417fbdd517daae3e1d8d6299f5d0f9e7cd30445b38281f3d0984807e639eba0'}; local .gz files next to the CSV: none |
| A-oa-10 | Stored gzip object: matches local data? (cannot confirm the stored sha-256 directly) | **warn** | NOT CONFIRMED: no local .gz and no cloud read, so the stored sha-256 c417fbdd517d… and the object in the bucket are unchecked. Size cross-check only: my level-6 deflate of the local CSV is 8,510,229 bytes; index stored_size is 8,510,267; stored − deflate − 8-byte trailer = 30 bytes of gzip header, which is what gzip.open() writes (10 fixed bytes + a 19-character temp-file name + 1 end byte = 30). So the stored size is exactly what this CSV compresses to. gzip.open() also stamps the current time in the header, so the .gz sha cannot be rebuilt from the CSV. |
| A-oa-11 | output_areas.csv is git-ignored and not tracked | **pass** | ignored=True, tracked=False, 470 MB |

## A. Perturbation: how often and by how much parts differ from totals
Output-area cells carry cell-key rounding, so a total need not equal the sum of its parts. Computed from the raw zip (dash = 0).

| Total vs its parts | OAs off | % of 46,363 | mean abs gap (those OAs) | max abs gap | min | max | net (households) | OAs with gap ≥5 | OAs with gap ≥10 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| UV406 total vs Σ 8 size bands | 32,229 | 69.5% | 2.51 | 13 | -13 | 12 | -532 | 3,349 | 57 |
| UV113 total vs Σ 19 leaf groups | 39,737 | 85.7% | 2.83 | 14 | -14 | 14 | -661 | 6,879 | 225 |
| UV113 one_person vs 66+ and under 66 | 20,363 | 43.9% | 2.33 | 11 | -10 | 11 | +383 | 961 | 3 |
| UV113 married_couple vs 4 child groups | 29,611 | 63.9% | 2.09 | 11 | -11 | 9 | -673 | 1,537 | 6 |
| UV113 cohabiting_couple vs 4 child groups | 23,087 | 49.8% | 1.75 | 9 | -8 | 9 | +82 | 397 | 0 |
| UV113 lone_parent vs 3 child groups | 21,052 | 45.4% | 1.78 | 11 | -9 | 11 | -195 | 405 | 1 |
| UV113 other_household vs 5 groups | 11,869 | 25.6% | 1.62 | 8 | -8 | 7 | -33 | 92 | 0 |
| UV113 one_family vs 66+, married, cohabiting, lone parent | 29,508 | 63.6% | 2.34 | 12 | -12 | 12 | +871 | 2,210 | 23 |

UV406 gap (total − Σ bands) distribution: -13: 2, -12: 2, -11: 7, -10: 19, -9: 36, -8: 115, -7: 250, -6: 462, -5: 845, -4: 2,030, -3: 3,012, -2: 3,963, -1: 5,380, +0: 14,134, +1: 5,387, +2: 4,096, +3: 2,985, +4: 2,027, +5: 761, +6: 444, +7: 224, +8: 118, +9: 37, +10: 18, +11: 6, +12: 3.
Gaps are small, roughly symmetric and net to −0.02% of the national total, which is what cell-key rounding does. The data are fit for a cloud load; the UI must use the published total cell, never re-add the parts (the manifest caveat already says so).

## A. Release dates
- NRS outputs schedule: 21 May 2024 = 'Households estimates by household size at all geographies down to output area (unrounded)' (UV406); 1 Aug 2024 = Demography and migration topic. <https://www.scotlandscensus.gov.uk/about/2022-census/census-outputs-schedule/>
- NRS Demography and migration report, 'Published: 01 August 2024' (household composition, 2,509,300 households rounded; 'Cells might not sum to sub totals and totals due to these Statistical Disclosure Controls'). <https://www.scotlandscensus.gov.uk/2022-reports/scotland-s-census-2022-demography-and-migration/>
- Result: UV406 first published 21 May 2024 and UV113 published 1 Aug 2024 both confirmed; manifest `official_release_date` 2024-08-01 is the later of the two and `revision_notes` say so (A-obs-9). I could not open the UKDS page (403 for People; not retried).

## B. Northern Ireland
| ID | Check | Result | Evidence |
|----|-------|--------|----------|
| B-1 | observations.csv SHA-256 = the value in the brief | **pass** | recomputed fd20b501043f60215f1656d2bbd8cf523a17f13e43584dfef510c4b601300661 |
| B-1b | Raw workbooks: recomputed SHA-256 = manifest | **pass** | census-2021-ms-e02.xlsx 5fefe7dff51e…; census-2021-ms-a26.xlsx b62fd9042e0e… |
| B-2 | Row count 65,391 = raw count cells on every sheet | **pass** | 65,391 curated; 65,391 raw cells (both workbooks, table a only) |
| B-3 | EVERY row reconciles to the raw cell (value, unit, label, status, period, version, notes); none stray, missing or duplicated | **pass** | mismatches none; stray 0; raw cells missing 0; duplicates 0 |
| B-4 | Each row's unit column matches its kind (one unit per kind; residents → persons (usual residents); average_size → persons per household; all else households) | **pass** | 32 kinds; kinds with a wrong or mixed unit none; unit counts {'households': 54577, 'persons per household': 5407, 'persons (usual residents)': 5407} |
| B-5 | Loader keying: dim_category = kind and dim_series = series (dimensions.py); identity hashes distinct (load_ready.py, UNIQUE (release_id, identity_hash)); unit kept in the CSV unit column | **pass** | 65,391 distinct identity hashes of 65,391 rows; rows whose dim_category/dim_series differ from kind/series or whose unit is empty: 0; dim_series {'MS-A26': 16728, 'MS-E02': 48663}; 32 distinct dim_category values |
| B-5b | Identity stays unique even without the notes text (no geography code reused across levels) | **pass** | 0 geography codes appear on more than one level within a table; with the notes text left out, 65,391 of 65,391 hashes are still distinct. So the identity does not depend on the notes text: code + series + kind is already unique. |
| B-6 | MS-E02 workbook cover: v1 22 Sep 2022; v2 31 May 2023 = DZ, SDZ, DEA; v3 30 Nov 2023 = settlement and ward | **pass** | v1 2022-09-22; v2 2023-05-31 (Inclusion of data for new geographies - Data Zone, Super Data Zone and District Electoral Areas); v3 2023-11-30 (Inclusion of data for new geographies - Settlement and Ward) |
| B-7 | MS-A26 workbook cover: first publication 21 Mar 2023; v2 7 Sep 2023 (correction); v3 30 Nov 2023 (settlement, ward) | **pass** | v1 2023-03-21; v2 2023-09-07 (Correction of a processing error - more details are available on the NISRA website.); v3 2023-11-30 |
| B-8 | Manifest dates and revision_notes agree with the covers and the NISRA pages (E02 22 Sep 2022; A26 16 Mar 2023 page / 21 Mar 2023 cover; E02 split 31 May / 30 Nov 2023) | **pass** | official_release_date E02 2022-09-22, A26 2023-03-16; revision_notes carry 31 May 2023, 30 Nov 2023, 16 Mar 2023, 21 Mar 2023, 7 Sep 2023 |
| B-9 | Settlement sheet: 222 named settlements + 1 'ELSEWHERE IN NI' row (N11999999, 161,748 households, 21%); named + elsewhere = NI total | **pass** | 222 named; catch-all ['N11999999']; MS-E02 161,748 = 21.0% of NI 768,804; MS-A26 catch-all 161,747 (manifest quotes the MS-E02 figure); Σ named 607,054 + catch-all = 768,802 (NI 768,804, gap -2) |
| B-10 | Manifest says 222 named settlements plus the ELSEWHERE IN NI row, with its code, 161,748, 21%, and 'do not rank or map' | **pass** | geography text and caveat both name the row; curated rows for N11999999: 33 (stored as geo_level=settlement, one per kind per series: 18 + 28 = 33) |
| B-10b | Catch-all row is only separable by its code (no flag in the data) | **warn** | The 33 N11999999 rows carry geo_level={'settlement'} and the label 'ELSEWHERE IN NI'; there is no 'not a place' tag in the notes. The UI/API must exclude code N11999999 from ranks and maps (caveat says so). |
| B-11 | Curated CSV is git-ignored and not tracked | **pass** | ignored=True, tracked=False, 18,143,662 bytes |

### B. Release dates
- NISRA MS-E02 page: 'Date published: 22 September 2022'; 'last updated on 30 November 2023'; household tables 'updated to include data for Data Zones, Super Data Zones, and District Electoral Areas'. <https://www.nisra.gov.uk/publications/census-2021-main-statistics-housing-and-accommodation-tables>
- NISRA household-relationships page (MS-A26): 'Date published: 16 March 2023'; last updated 30 November 2023. <https://www.nisra.gov.uk/publications/census-2021-main-statistics-demography-tables-household-relationships>
- Workbook covers (read from the files): MS-E02 v1 22 Sep 2022, v2 31 May 2023 (Data Zone, Super Data Zone, District Electoral Areas), v3 30 Nov 2023 (Settlement, Ward). MS-A26 first publication 21 Mar 2023, v2 7 Sep 2023 (processing-error correction), v3 30 Nov 2023 (Settlement, Ward). NISRA's page date for MS-A26 is 16 Mar 2023, five days earlier than its own cover; the manifest keeps the page date and names both.

## Storage (A) — what I could and could not confirm
- `data/_archive_index.json` lists `people/scotland-census-households/curated/output_areas.csv.gz`: source size 469,634,108 bytes and source sha-256 `ce69a05c63a7…` equal the local CSV (I recomputed both); compression gzip; stored size 8,510,267; stored sha-256 `c417fbdd517daae3e1d8d6299f5d0f9e7cd30445b38281f3d0984807e639eba0`.
- No local `.gz` exists, and I made no cloud read (a Supabase metadata read was blocked under the no-cloud instruction, so I did not retry), so **the stored object's sha-256 and its presence in bucket `bx-data-archive` are not independently confirmed.** The index is People's own record.
- Size cross-check: level-6 deflate of the local CSV = 8,510,229 bytes; stored 8,510,267; the gap of 38 bytes = 30-byte gzip header + 8-byte trailer, exactly what `gzip.open()` writes for a 19-character temp-file name. This shows the stored size is what the local CSV compresses to. It does not prove the bytes. `gzip.open()` writes the current time into the header, so the sha-256 cannot be rebuilt from the CSV.
- To close it: the Orchestrator can download the object, run `sha256sum` on it and `gunzip | sha256sum` (expect `ce69a05c…`), or have `archive_data` verify (it already re-downloads and checks the stored sha after upload).

## Issues and fix requests
| ID | Package | Severity | Issue | Evidence | Suggested fix (owner People) |
|---|---|---|---|---|---|
| FR-A-5 | A | low (wording) | Zero caveat says "NRS prints '-' for zero and no NRS document defines it" in one sentence. | A-obs-8b | Reword: "NRS does not define '-'; we read it as zero (owner decision)". Same sentence is in the connector. |
| FR-A-6 | A | low (wording) | `status_note` says "not in cloud" and the caveat says "planned archive path", but the archive index already lists the object. | A-obs-10 | Update once the owner publishes. |
| FR-A-7 | A | info | Stored gzip sha-256 and presence in Storage not independently confirmed (no cloud read, no local .gz). | A-oa-10 | Orchestrator verifies by download or by `archive_data` verify output. |
| FR-B-5 | B | info (UI/API) | Row N11999999 ELSEWHERE IN NI has no 'not a place' flag; it is stored as geo_level=settlement. | B-10b | Keep the exclusion in UI/API code (the caveat says so). |

## Summary
- **A observations.csv:** 9 pass / 2 warn / 0 fail → ready for Postgres.
- **A output_areas.csv:** 10 pass / 1 warn / 0 fail → data ready for Storage; stored-object sha-256 not independently confirmed.
- **B:** 13 pass / 1 warn / 0 fail → ready for Postgres.
- Closed since the first report: the zero rule (owner decision, caveat says NRS does not define the dash and confirmation is pending); the 1.62 M-row load decision (Storage + 35 derived rows); unrounded 2,509,269 added; both Scotland release dates in `revision_notes`; MS-E02 sheet dates; the ELSEWHERE IN NI row.
- Not run: UKDS downloads; E&W comparison; any cloud, Notion or registry call (out of scope).
