# QA report — People 03 Census households: Scotland 2022 and Northern Ireland 2021 — 2026-12-02

**Owner:** Validation (read-only; no People data, docs, web, Notion or cloud database touched)
**Script:** `validation.qa_people_scotland_ni_census_households_2026_12_02` — re-run: `cd src && uv run python -m validation.qa_people_scotland_ni_census_households_2026_12_02`
**Method:** raw zip / workbooks re-parsed with my own code (no `people.connectors` import); **100 % of cells** compared with the curated CSVs (this includes the requested ≥200-row random sample: 300 per indicator, seed 20261202); every derived number recomputed; web sources read on 2026-12-02.

## Verdicts
| Indicator | Verdict | Pass / Warn / Fail |
|---|---|---|
| A `scotland-census-households` | **not confirmed** — the numbers are right; one rule blocker is open (A-Z1: no NRS wording defines '-') | 26 / 3 / 1 |
| B `ni-census-households` | **confirmed with caveat** — no blockers; warns are wording and date points | 21 / 3 / 0 |

Validation does not mark anything Ready; the Orchestrator decides. Nothing was loaded anywhere.

## A. `scotland-census-households` — checks
| ID | Check | Result | Evidence |
|----|-------|--------|----------|
| A-1 | Raw zip SHA-256 recomputed = manifest = source register = value in the brief | **pass** | recomputed 6e1673bafa2d31a4342a767bb96872639697232706c0fa4cde5250da71afc58f; manifest 6e1673bafa2d…; register 6e1673bafa2d…; brief 6e1673bafa2d…; size 73,578,316 bytes (manifest text says 73,578,316) |
| A-1b | Zip size matches manifest revision_notes (73,578,316 bytes) | **pass** | 73,578,316 |
| A-2 | Raw: 46,363 unique output areas in both tables, same codes, no duplicates | **pass** | unique OAs {'UV406': 46363, 'UV113': 46363}; duplicates {'UV406': 0, 'UV113': 0}; same code set True |
| A-3 | Raw: 35 kinds (9 size + 26 composition); expected curated rows = 46,363 × 35 + 35 = 1,622,740 | **pass** | kinds [9, 26]; expected 1,622,740 |
| A-4 | Raw cells hold only whole numbers or '-' (no '*', '..', 'x', blanks or other suppression marks) | **pass** | token counts {'UV406': {'<digits>': 274965, '-': 142302}, 'UV113': {'<digits>': 840138, '-': 365300}}; unexpected tokens {'UV406': {}, 'UV113': {}} |
| A-4b | The literal number 0 never appears: '-' is the ONLY way NRS prints a zero | **pass** | literal '0' cells: {'UV406': 0, 'UV113': 0}; '-' cells: {'UV406': 142302, 'UV113': 365300} |
| A-5 | Curated row count = 1,622,740 and indicator_id is constant | **pass** | 1,622,740 rows; oa rows 1,622,705; country rows 35; ids {'scotland-census-households': 1622740} |
| A-6 | EVERY output-area cell (1,622,705) reconciles to the raw cell: value, kind, series, code, status, unit, label, period, version, notes keys | **pass** | raw cells with no curated row 0; stray/duplicate curated rows 0; value≠raw 0; status 0; unit 0; label 0; period 0; source_version 0; notes keys 0 |
| A-6b | Seeded random sample of 300 output-area rows (seed 20261202; brief asks ≥200) all match | **pass** | 300 sampled, 0 mismatches (the sample is a subset of the full 100 % check above) |
| A-7 | zero_symbol=dash is on exactly the cells that are '-' in the raw file (and on no other cell) | **pass** | 0 mismatches; dash cells in raw 507,602 |
| A-8 | No value-less / 'missing' rows; every row status=final; unit=households | **pass** | missing 0; statuses {'final': 1622740}; units {'households': 1622740} |
| A-9 | All 35 derived Scotland rows (S92000003) = exact sum of the 46,363 output-area cells, flagged derived=sum_of_output_areas | **pass** | 35 derived rows; mismatches 0; flagged derived True; UV406 total 2,508,542; UV113 total 2,508,542 |
| A-10 | UV406 'All occupied household spaces' = UV113 'All households' for every output area (same base) | **pass** | 0 of 46,363 output areas differ |
| A-11 | Perturbation caveat is true: size bands do not always add to the total, off by several households (UV406 residual range) | **pass** | UV406 total − Σ bands: min -13, max 12, exact in 14,134 of 46,363 OAs, net -532 households across Scotland. UV113 total − Σ 19 leaf groups: min -14, max 14, exact in 6,626 OAs (leaf list is mine; the one-family 'all aged 66+' group counted once), net -661 |
| A-Z1 | ZERO RULE — NRS (or the zip metadata) states in words that '-' means a true zero | **fail** | NOT FOUND in the zip (footers of all 71 CSVs searched, see section Zero handling) nor in any NRS page I could read. NRS says small counts incl. zero are published and zeros are not perturbed, but never defines the dash. Third-party statements conflict. Project rule 'missing is not zero' therefore cannot be closed from documentation. |
| A-Z2 | ZERO RULE — evidence from the data: dashes behave as zeros, not as hidden/suppressed counts | **pass** | 142,302 dashes in UV406 size bands. If each hid ≥1 household, Σ(total − bands) would be ≥ +142,302; observed net -532 = -0.0037 per dash. Residual by dash count: 0 dashes: n=181, mean residual -0.53; 1 dashes: n=1,609, mean residual -0.45; 2 dashes: n=9,387, mean residual -0.23; 3 dashes: n=21,370, mean residual -0.05; 4 dashes: n=11,551, mean residual +0.23; 5 dashes: n=1,985, mean residual +0.33; 6 dashes: n=280, mean residual +0.49. Also: literal 0 never printed, so '-' is the only zero code; no '*' or '..' anywhere. |
| A-Z3 | Connector handles unreadable cells as missing (none occur) and dashes as 0.0 with zero_symbol=dash | **pass** | missing rows 0; dash→0 rows 507,602, all tagged |
| A-12 | Derived Scotland households vs NRS published (unrounded 2,509,269; rounded 2,509,300) within 0.05 % | **pass** | derived 2,508,542; vs unrounded -727 (-0.029%); vs rounded -758. One-person 929,634 vs 930,000 rounded (-366); two-person 856,030 vs 856,000 rounded (+30). |
| A-12b | Manifest caveat quotes the NRS unrounded household count (2,509,269) | **warn** | caveat compares the derived total only with the ROUNDED 2,509,300; NRS's QA report gives the unrounded 2,509,269 (derived is 727 lower, −0.029 %). Suggest People add it. Documentation point, no value impact. |
| A-13 | Zip member dates equal what revision_notes says (UV406 16 May 2024; UV113 30 Jul 2024) | **pass** | zip member UV406 2024-05-16, UV113 2024-07-30; newest member in the zip 2024-11-20 |
| A-14 | Manifest and register release dates agree with each other (2024-08-01) | **pass** | manifest 2024-08-01; register 2024-08-01 |
| A-15 | official_release_date = 2024-08-01 describes only UV113; UV406 was first published 2024-05-21 (NRS schedule, UKDS 'Created May 21, 2024') | **warn** | One date is stored for a zip holding two tables with different release dates; 2024-08-01 is the LATER one, not 'first publication'. revision_notes does give both correctly (UV406 21 May 2024; UV113 1 Aug 2024) and both agree with the NRS schedule, so nothing is wrong, but a consumer reading only official_release_date would date UV406 about 10 weeks late. The zip itself is a 20 Nov 2024 compilation (newest member 2024-11-20; URL token Topic2H_20241120_1747). |
| A-16 | Caveat: top band is 'Eight or more people' (UV406); lone parents are ONE group (UV113); other households split out all full-time students | **pass** | UV406 last heading 'Eight or more people'; UV113 lone-parent headings 4 (Total + 3 child groups), none by sex |
| A-17 | Caveat: 'output areas hold about 50 households each' and 'single cells are noisy' | **pass** | mean 54.1, min 22, max 211 households per OA; 44,627 OAs print '-' for 8+ people |
| A-18 | Caveat: 'Cell-key perturbation … cells need not add to totals' is stated in the zip's own footer | **pass** | UV406 footer: 'Data has been perturbed'; both tables: 'Cells might not sum to sub totals and totals due to these Statistical Disclosure Controls.' (UV113 footer does not repeat the 'Data has been perturbed' line, only the SDC statement.) |
| A-19 | Caveat: 'not comparable across nations' — Scotland Census Day 20 Mar 2022 vs E&W / NI 21 Mar 2021, different producers | **pass** | text present; NRS schedule and QA text confirm census day 20 March 2022. (E&W TS017/TS003 not re-opened here: outside these two files.) |
| A-20 | Caveat: 'dashes as zero' is documented in the manifest (transformations + zero_symbol note) | **pass** | documented — but see Z1: the manifest asserts NRS prints a dash for zero without citing any NRS wording. |
| A-21 | Manifest says no council-area / Scotland published rows were downloadable (UKDS 403) | **pass** | UKDS dataset page for UV406 is reachable from my search tool and lists 'All of Scotland' and 'Local authority (CA2019)' CSV resources (page: Last Updated 18 Jun 2026). People could try a browser download; the 403 may be sandbox/agent specific. Not a data error. |
| A-22 | 470 MB curated CSV and raw zip are git-ignored and not tracked | **pass** | curated: ignored=True, tracked=False (469,645,348 bytes = 470 MB; rule data/people/**/curated/**); raw zip: ignored=True, tracked=False (rule data/**/raw/**) |
| A-23 | Storage: long format is 1.62 M rows; a compact one-row-per-output-area file is small | **warn** | long CSV 470 MB ≈ 289 bytes/row as text. Wide CSV (46,363 rows × 35 numbers) 4.1 MB, 1.2 MB gzipped. Loading all 1.62 M long rows into Postgres would be a very large table for one indicator (order of 0.3–0.5 GB with indexes; estimate, not measured). Decision for Orchestrator, see Storage section. |

## B. `ni-census-households` — checks
| ID | Check | Result | Evidence |
|----|-------|--------|----------|
| B-1a | MS-E02 SHA-256 recomputed = manifest = source register = brief | **pass** | recomputed 5fefe7dff51e1a2701ba6e08ef3ecfc84d0e4c8c3e7f84cb2f68d258a706981b; manifest 5fefe7dff51e…; register 5fefe7dff51e…; brief 5fefe7dff51e…; 1,136,895 bytes |
| B-1b | MS-A26 SHA-256 recomputed = manifest = source register = brief | **pass** | recomputed b62fd9042e0e834c58be7500f0c7ef6bae7bab28fcb34c1e164705f9ff46c8a2; manifest b62fd9042e0e…; register b62fd9042e0e…; brief b62fd9042e0e…; 486,574 bytes |
| B-2 | Geography counts match the manifest (1 NI, 11 LGD, 80 DEA, 462 wards, 223 settlements, 850 SDZ, 3,780 DZ); MS-A26 has only NI/LGD/Ward/Settlement; no duplicate codes | **pass** | MS-E02 {'country': 1, 'lgd': 11, 'dea': 80, 'ward': 462, 'settlement': 223, 'sdz': 850, 'dz': 3780}; MS-A26 levels ['country', 'lgd', 'settlement', 'ward']; duplicate codes none |
| B-3 | Every count cell in the raw workbooks is a number (no suppression symbols, blanks or text) | **pass** | non-numeric cells none; true zero cells printed as numbers: 1,439 (NISRA prints 0 as a number, so there is no dash ambiguity as in Scotland) |
| B-4 | Row count: curated 65,391 = raw count cells 65,391 (brief: 65,391) | **pass** | 65,391 curated; 65,391 raw cells in table a on all sheets |
| B-5 | EVERY curated row reconciles to its raw cell (value, kind, series, level, code, label, unit, status, period, version, notes keys) | **pass** | mismatches none; stray curated rows 0; raw cells missing from curated 0; duplicate keys 0 |
| B-5b | Seeded random sample of 300 rows (seed 20261202; brief asks ≥200) all match | **pass** | 300 sampled; 0 mismatches (subset of the full 100 % check) |
| B-6 | No missing rows; units are households / persons (usual residents) / persons per household by kind | **pass** | statuses {'final': 65391}; units {'households': 54577, 'persons per household': 5407, 'persons (usual residents)': 5407}. One indicator_id carries three units — any loader/API must key on notes kind, never sum 'value' across kinds. |
| B-7 | District totals vs Northern Ireland total (each table, own total) | **pass** | MS-E02: NI 768,804, Σ 11 LGD 768,804 (+0). MS-A26: NI 768,808, Σ 11 LGD 768,808 (+0). Within the connector's ±25 tolerance; the actual difference is shown in brackets. The two tables' own NI totals differ from each other (B-11). |
| B-8 | MS-E02 size bands (1–5, 6+) add to the table's own total — NI, LGD and every other level | **pass** | rows where Σ bands ≠ total, by level: {'country': 0, 'lgd': 0, 'dea': 0, 'ward': 0, 'settlement': 0, 'sdz': 0, 'dz': 0}; largest gap {'country': 0.0, 'lgd': 0.0, 'dea': 0.0, 'ward': 0.0, 'settlement': 0.0, 'sdz': 0.0, 'dz': 0.0} |
| B-9 | MS-A26 composition groups (23 leaf groups) add to the table's own total | **pass** | rows where Σ groups ≠ total, by level: {'country': 0, 'lgd': 0, 'ward': 0, 'settlement': 0}; largest gap {'country': 0.0, 'lgd': 0.0, 'ward': 0.0, 'settlement': 0.0}; NI-level gap +0 |
| B-10 | One-person households agree between MS-E02 (size 1) and MS-A26 (66+ plus other) at Northern Ireland level | **pass** | NI: MS-A26 234,649 (91,674 + 142,975) vs MS-E02 234,649. Other levels (count of rows differing, largest gap): {'country': (0, 0.0), 'lgd': (2, 1.0), 'ward': (95, 3.0), 'settlement': (38, 3.0)} (disclosure control; consistent with the connector's ±5 tolerance) |
| B-11 | Table totals differ: MS-E02 768,804 vs MS-A26 768,808 (NI) | **pass** | MS-E02 768,804; MS-A26 768,808; difference +4 |
| B-12 | Published average household size = residents ÷ households on every row (NISRA note 1) | **pass** | 0 rows off by more than 1e-6; largest gap 0.00e+00; rows checked 5,407 |
| B-13 | Every geography level on its own adds to about the NI total (within 0.01 %), so adding levels together would count NI about 7 times | **pass** | MS-E02 Σ totals by level: {'country': '768,804', 'lgd': '768,804', 'dea': '768,817', 'ward': '768,809', 'settlement': '768,802', 'sdz': '768,839', 'dz': '768,808'} vs NI 768,804 (largest gap 35). Σ across all levels would be 5,381,683 ≈ 7.0 × NI. |
| B-13b | Settlement sheet has a catch-all row 'ELSEWHERE IN NI' (N11999999) that is not a settlement; manifest says '223 settlements' | **warn** | 222 real settlements + 1 residual row 'ELSEWHERE IN NI' = 223 rows. The residual holds 161,748 households (21.0% of NI): everything outside a settlement of ≥500 usual residents. It is stored as geo_level=settlement. Manifest geography ('223 settlements') and caveat (settlements only for 500+ people) do not mention it. UI/API must not rank or map it as a place. No effect on values. |
| B-14 | Settlement caveat: only settlements with ≥500 usual residents; approximated from Data Zones and grid squares; within 5 % except 3 named | **pass** | text found in workbook Notes sheets. Smallest real settlement (excluding the 'Elsewhere' row): 164 households, 493 residents in households (usual residents incl. communal establishments are ≥500). Manifest says 'NISRA notes 2 to 4': that is MS-E02 numbering; in MS-A26 the same notes are 4 to 6 (wording point only). |
| B-15 | Caveat: ward / DEA / settlement overlap 'not nested' — structure checked only by sums | **pass** | Sums per level reconcile to NI within 0.01 % (B-13). Nesting itself cannot be tested without a lookup file (not in scope); the manifest's instruction not to add levels is correct and is the safe rule for the loader/UI. |
| B-16 | MS-E02 release date: manifest 2022-09-22 = workbook 'first publication' = NISRA page 'Date published' | **pass** | workbook cover: first 2022-09-22; v2 2023-05-31 (Inclusion of data for new geographies - Data Zone, Super Dat…); v3 2023-11-30 |
| B-17 | MS-A26 release date: manifest 2023-03-16 (NISRA page) vs workbook cover 'first publication' 2023-03-21 | **warn** | NISRA page 'Date published: 16 March 2023'; the workbook's own cover says first publication 2023-03-21; v2 2023-09-07 (correction of a processing error); v3 2023-11-30. NISRA's two sources differ by 5 days; manifest follows the web page. Correction 7 Sep 2023 and 30 Nov 2023 agree with revision_notes. |
| B-18 | MS-E02 revision_notes wording: says the 30 Nov 2023 re-issue added data zone, super data zone, DEA, ward AND settlement sheets | **warn** | Workbook cover: DZ, SDZ and DEA were added in version 2 on 2023-05-31; only settlement and ward came on 2023-11-30. Dates 22 Sep 2022 and 30 Nov 2023 are right; the split is slightly wrong. No effect on values. |
| B-19 | MS-A26 caveat: corrected 7 Sep 2023 (DC002/DC003) and pinned file is the corrected version | **pass** | workbook cover lists republication 2023-09-07; NISRA quality page lists both DC002 and DC003 added 7 Sep 2023 (DC002 names MS-A26 explicitly) |
| B-20 | Caveat: NI top band is '6 or more' (vs 8 or more in Scotland / E&W); lone parents split by sex; students = 'all in full-time education' | **pass** | MS-E02 heading 'Households: 6 or more people'; MS-A26 has '(female)' and '(male)' lone-parent headings and 'All in full-time education'; Scotland heading 'Eight or more people' (see A-16) |
| B-21 | Curated CSV (18 MB) is git-ignored and not tracked; raw xlsx ignored | **pass** | 18,143,662 bytes; 277 bytes/row; ignored=True; tracked=False |

## Zero handling (A) — what NRS says, what the data show
**Project rule:** missing is not zero. The connector turns `-` into `0.0` with `zero_symbol=dash`.

**Documentation search.** I looked in (1) the footers of every CSV in the zip, (2) the NRS pages and (3) the UKDS pages:
- Zip: the two table files carry three title lines and a footer ('Crown copyright 2024', a pointer to the metadata page, and a statistical-disclosure statement). There is **no symbol key**. Searching the footers of all 71 CSV members for 'dash', 'zero', 'suppress', 'symbol' found: no line in the footers of the 71 CSV members explains the dash.
- NRS Statistical disclosure control page (4 Feb 2025): 'Small counts (zero, one, and two) will be included in publicly released tables for 2022'. It says nothing about a dash symbol. <https://www.scotlandscensus.gov.uk/about/2022-census/statistical-methodology/statistical-disclosure-control/>
- NRS PMP017 Cell Key Perturbation paper (Oct 2020): NRS recommends cell-key perturbation but NOT perturbation of zeros, i.e. a true zero stays zero. No symbol key. <https://www.scotlandscensus.gov.uk/media/d1yn5gu3/pmp017-cell-key-perturbation-emap-5940.pdf>
- NRS output-area download page (26 Mar 2025) and the UKDS dataset page for UV406: neither contains a symbol key; the page only says 'data has been perturbed'. <https://www.scotlandscensus.gov.uk/documents/2022-output-area-data/>
- Third party (not NRS): Hereabouts says 'NRS ... publishes `-` for zero'. Other third parties (UK Facts) say the dash 'has no verified definition in the archive or its disclosure notes'. The two secondary sources disagree, and neither is the publisher. <https://hereabouts.org.uk/sources/nrs-census/>
- NRS's own *survey* reports (not the census) do define '(-) denotes a value of zero' (Sexual Orientation Topic Report). Different product, so only a hint. <https://www.scotlandscensus.gov.uk/media/nlugzlqn/sexual_orientation_topic_report.pdf>

**Conclusion on the documents:** nothing from NRS says in words that `-` is a true zero. NRS says zeros are published (not suppressed) and not perturbed, which makes 'zero' the only sensible reading but is not a definition of the symbol. Per the brief, this is reported as a **blocking issue for the rule** (A-Z1 = fail).

**What the data show (A-Z2, supports 'dash = zero'):**
- In both tables the only non-number is `-`. The number `0` **never** appears; with 142,302 dashes in UV406 and 365,300 in UV113, a dash is the only way a zero can be printed. There is no `*`, `..`, `x`, `c` or blank anywhere, and no dash in the 'All households' total column.
- If dashes hid small counts (1 or 2) the size bands would fall short of the total by at least the number of dashes. Across Scotland the shortfall (total − Σ bands, dash = 0) is **-532** households for **142,302** dashes, i.e. **-0.0037** per dash (zero would be exactly 0).
- Residual by number of dashes in the output area (UV406): 0: n=181, mean -0.53; 1: n=1,609, mean -0.45; 2: n=9,387, mean -0.23; 3: n=21,370, mean -0.05; 4: n=11,551, mean +0.23; 5: n=1,985, mean +0.33; 6: n=280, mean +0.49. It drifts by about 1 household across 0 to 6 dashes (small households have more dashes and fewer big cells to perturb); it does not rise by 1 per dash.
- UV406 residual range -13 to +12; exact in 14,134 OAs. That is ordinary perturbation noise, symmetric around zero.

**Options for the Orchestrator (not my decision):**
1. Ask NRS (census@nrscotland.gov.uk) or UKDS to confirm in writing that `-` = 0 in the output-area tables; quote the reply in the manifest and close A-Z1.
2. Or accept the empirical evidence above as a *documented assumption*: put 'NRS does not define the dash; evidence is that it is the only zero code and no counts are hidden' in the manifest caveats (and the Reference band) instead of asserting that NRS prints a dash for zero.
3. Or load only what avoids the question: the published Scotland / council-area rows from UKDS (no dashes expected at that scale) and keep the output-area grain out of the cloud.
Whichever is chosen, the manifest sentence 'NRS prints a dash for a zero count' (connector docstring) should not be presented as an NRS statement.

## Release dates
**A. Scotland**
| Source | UV406 household size | UV113 household composition |
|---|---|---|
| Zip member timestamp | 2024-05-16 | 2024-07-30 |
| NRS outputs schedule | 21 May 2024 (households by size, OA, unrounded) | 1 Aug 2024 (Demography and migration topic) |
| UKDS CKAN 'Created' | 21 May 2024 | not fetched (page not found by the tool) |
| Manifest `official_release_date` / register | 2024-08-01 (one date for the whole zip) | 2024-08-01 |
| Manifest `revision_notes` | 'first published 21 May 2024' | 'published with Demography and migration on 1 Aug 2024' |

Consistent with the sources: yes for revision_notes and the connector comments. Caveat (A-15): the single stored date is the later one and is not 'first publication' for UV406. The zip is a later compilation: newest member 2024-11-20; URL token `Topic2H_20241120_1747`; NRS page dated 26 Mar 2025; the manifest's 'HTTP Last-Modified 21 Jul 2026' is not stored in the evidence and I could not re-check it.
- NRS outputs schedule: 21 May 2024 = 'Number of households at all geographies down to output area (unrounded)' and 'Households estimates by household size ... down to output area' (that is UV406). 1 Aug 2024 = Demography and migration topic (household composition, UV113). 22 Aug 2024 = Housing. <https://www.scotlandscensus.gov.uk/about/2022-census/census-outputs-schedule/>
- UKDS CKAN page for UV406: 'Created May 21, 2024'; 'Last Updated June 18, 2026'; granularity 'Country level down to output areas' (so a published Scotland row exists there). <https://statistics.ukdataservice.ac.uk/dataset/scotland-census-2022-uv406-household-size>
- NRS Demography and migration report, 'Published: 01 August 2024': 2,509,300 households (rounded); 930,000 single-person; 856,000 two-person. <https://www.scotlandscensus.gov.uk/2022-reports/scotland-s-census-2022-demography-and-migration/>
- NRS QA report: 'The number of households remains unchanged at 2,509,269. The figure published in September 2023 was 2,509,300, which was rounded to the nearest 100.' <https://www.scotlandscensus.gov.uk/2022-reports/scotlands-census-2022-quality-assurance-reports/quality-assurance-report-unrounded-population-estimates-and-ethnic-group-national-identity-language-and-religion-topic-data/>
- NRS output-area download page is dated '26 Mar 2025' (page last updated, not data release). The zip's download URL contains 'Topic2H_20241120_1747' and its newest member is dated 20 Nov 2024: the zip is a later compilation of many topic tables. <https://www.scotlandscensus.gov.uk/documents/2022-output-area-data/>

**B. Northern Ireland**
| Source | MS-E02 household size | MS-A26 household composition |
|---|---|---|
| Workbook cover: first publication | 2022-09-22 | 2023-03-21 |
| Workbook cover: republished v2 | 2023-05-31 (new geographies DZ, SDZ, DEA) | 2023-09-07 (correction of a processing error) |
| Workbook cover: republished v3 | 2023-11-30 (settlement, ward) | 2023-11-30 (settlement, ward) |
| NISRA page 'Date published' | 22 Sep 2022 (last updated 30 Nov 2023) | 16 Mar 2023 (last updated 30 Nov 2023) |
| Manifest `official_release_date` | 2022-09-22 | 2023-03-16 |

Manifest is consistent with the NISRA pages. Two wording points: (B-17) MS-A26's own cover says 21 Mar 2023 while the NISRA page says 16 Mar 2023; (B-18) MS-E02 revision_notes put the DZ/SDZ/DEA sheets in the 30 Nov 2023 re-issue, but the cover dates them 31 May 2023. The Excel files' internal 'modified' stamps are 28 Nov 2023 (E02) and 28 Nov 2023 (A26), consistent with the 30 Nov 2023 release; the manifest's 'HTTP Last-Modified 30 Nov 2023' is not stored and I did not re-check it.
- NISRA MS-E02 page: 'Date published: 22 September 2022'; 'This page was last updated on 30 November 2023'; tables on households / household size 'updated to include data for Data Zones, Super Data Zones, and District Electoral Areas'. <https://www.nisra.gov.uk/publications/census-2021-main-statistics-housing-and-accommodation-tables>
- NISRA household-relationships page (MS-A26): 'Date published: 16 March 2023'; last updated 30 November 2023. <https://www.nisra.gov.uk/publications/census-2021-main-statistics-demography-tables-household-relationships>
- NISRA quality notes: DC003 (household composition algorithm, added 7 Sep 2023) and DC002 (household deprivation and households with children, added 7 Sep 2023, lists 'MS-A26 Household composition - households' among revised tables; MS-A26 revised 4:30 pm 7 Sep 2023). <https://www.nisra.gov.uk/statistics/census-2021-results/quality-notes-issues-and-corrections>

## Caveats checked against source
| Caveat | Result | Where |
|---|---|---|
| Scotland: cell-key perturbation, cells need not add to totals | confirmed: zip footer says so; UV406 residual -13 to +12 households per OA | A-11, A-18 |
| Scotland: not comparable across nations (20 Mar 2022 vs 21 Mar 2021) | confirmed in text; E&W tables not re-opened (outside these files) | A-19 |
| Scotland: dashes as zero | documented by People, **not documented by NRS**; evidence supports it | A-Z1, A-Z2 |
| Scotland: 8 or more (NRS) vs 6 or more (NI) top bands | confirmed from the raw headings | A-16, B-20 |
| Scotland: derived total 2,508,542 vs NRS 2,509,300 | numbers right; NRS unrounded is 2,509,269 (derived −727); suggest citing it | A-12, A-12b |
| NI: MS-E02 vs MS-A26 totals 768,804 vs 768,808 | confirmed (difference +4 at NI level). The 11 district totals add to exactly the NI total inside each table (768,804 and 768,808) | B-7, B-11 |
| NI: geographies overlap and cannot be added across levels | confirmed: each level alone sums to ≈ the NI total, so adding levels counts NI about 7 times | B-13 |
| NI: settlements only for ≥500 usual residents | confirmed in both workbooks' Notes (note numbers differ). Extra finding: everything else is in a catch-all row 'ELSEWHERE IN NI' (21 % of households) that the manifest does not mention | B-14, B-13b |
| NI: MS-A26 corrected 7 Sep 2023 (DC002, DC003) | confirmed from workbook cover and NISRA quality page | B-19 |

## Storage (A) and what a cloud load would involve
- Curated CSV: **469,645,348 bytes (≈470 MB)**, 1,622,740 rows ≈ 289 bytes per row of text. `git check-ignore` confirms it is ignored (`.gitignore`: `data/people/**/curated/**`) and `git ls-files` shows it is **not tracked**. The raw zip (73.6 MB) is ignored by `data/**/raw/**`. Nothing large is committed.
- The same facts in a wide file (one row per output area, 35 number columns): 4.1 MB, 1.2 MB gzipped. The long format repeats the long `notes` text on every row, which is why it is ~113× bigger.
- AGENTS.md cloud rule: Ready series go to Postgres; heavy blobs go to Supabase Storage (`bx-data-archive`) behind an API route. **Recommendation:** do not put 1.62 M output-area rows in Postgres. Options: (i) Storage blob for the output-area grain (wide/gzipped, read by an API route) + only the 35 derived Scotland rows in Postgres (flagged derived); (ii) or load published Scotland and council-area rows (once fetched) in Postgres and keep OA in Storage. Rough Postgres size if loaded anyway: 0.3–0.5 GB including indexes (estimate from bytes/row; not measured, nothing was loaded).
- B is 65,391 rows / 18 MB (≈277 bytes/row): small enough for Postgres as is. Note one `indicator_id` carries three units (households, persons (usual residents), persons per household); the loader/API must key on `kind` and `unit`.
- A Scotland row built by summing perturbed output areas (2,508,542 households) is not the NRS number (2,509,269). If loaded it must show `derived=sum_of_output_areas` to the user, or be replaced by the published figure.

## Issues and fix requests (owner: People unless stated)
| ID | Indicator | Severity | Issue | Evidence | Suggested fix |
|---|---|---|---|---|---|
| FR-A-1 | A | **BLOCKER (rule)** | No NRS documentation says `-` means a true zero; manifest and connector present it as fact. | A-Z1; zip footers; NRS SDC page; third parties disagree | Get NRS/UKDS confirmation, or reword the manifest as a documented assumption with the evidence in A-Z2 (Orchestrator decides which). |
| FR-A-2 | A | cloud-load decision | 1.62 M rows / 470 MB is too heavy for the observations table. | A-23 | Orchestrator to choose Storage blob + derived rows, or published Scotland/council rows. |
| FR-A-3 | A | low | Derived Scotland total is 727 below NRS's unrounded 2,509,269; caveat cites only the rounded 2,509,300. | A-12, A-12b | Add the unrounded figure to the caveat; prefer the UKDS 'All of Scotland' rows if they can be fetched. |
| FR-A-4 | A | low | `official_release_date` 2024-08-01 is the later of two release dates in one zip. | A-15 | Say 'UV406 2024-05-21; UV113 2024-08-01' in the manifest or register note. |
| FR-B-1 | B | low | MS-A26 date: NISRA page 16 Mar 2023 vs workbook cover 21 Mar 2023. | B-17 | Keep the page date but note the cover date. |
| FR-B-2 | B | low | MS-E02 revision_notes put DZ/SDZ/DEA sheets in the 30 Nov 2023 re-issue; the cover dates them 31 May 2023. | B-18 | Reword the sentence. |
| FR-B-3 | B | info | 'NISRA notes 2 to 4' applies to MS-E02; MS-A26's matching notes are 4 to 6. | B-14 | Optional wording. |
| FR-B-4 | B | low (UI/API) | Settlement sheet includes catch-all row `ELSEWHERE IN NI` (code N11999999), stored as geo_level=settlement; '223 settlements' is really 222 settlements + this row (161,748 households). | B-13b | Say so in the manifest geography/caveats; UI must not treat it as a place. |

## Summary
- **A:** 26 pass / 3 warn / 1 fail → **not confirmed**. Blocking: FR-A-1 (rule) and FR-A-2 (how to load 1.62 M rows).
- **B:** 21 pass / 3 warn / 0 fail → **confirmed with caveat**. No blockers for a cloud load.
- Not run: UKDS file downloads (no network files fetched; web pages read through a search tool only); E&W TS017/TS003 comparison; any cloud or Notion call (out of scope by instruction).
