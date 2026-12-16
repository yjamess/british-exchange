# Independent QA Report — People Domain 04 Health (Wave B)

**Date:** 2026-12-09
**Role:** Validation (read-only, independent of the People agent)
**Scope:** `life-expectancy-local-areas` (04E), `deaths-scotland` (04F), `deaths-northern-ireland` (04G).
**Not done, by instruction:** no re-ingest, no edits to curated data, manifests or connectors, no Ready status, no Supabase load, no UI edits. Connectors were only *imported* (to confirm `main()` exists and the `STORE_NATIONAL_TOTAL_COUNTS` switch); they were not run. All scratch scripts were written to `/tmp`.

---

## Recommendation (read this first)

| Indicator | Recommendation | Why, in one line |
| --- | --- | --- |
| **04E** `life-expectancy-local-areas` | **Ready with caveats** (re-check 2026-12-09) | Values matched ONS in the first pass; **04E-13 cleared** — 21 `E10` counties are `geo_level=county`, 294 English lower-tier stay `local_authority`. Cloud load still required. |
| **04F** `deaths-scotland` | **Ready with caveats** | All 21,356 rows reproduce the raw workbook exactly; 2025 headline figures match NRS; rulings 1, 3 and 4 respected. Caveats below. |
| **04G** `deaths-northern-ireland` | **Ready with caveats** | All 2,335 rows reproduce the raw workbook exactly; 17,754 matches the NISRA landing page; rulings 1 and 2 respected. Caveats below. |

"Ready" still needs the orchestrator's usual last step: **load from the cloud with no local-file fallback**. Validation does not do that.

---

## Summary counts

| Dataset | Checks | Pass | Warn | Fail |
| --- | ---: | ---: | ---: | ---: |
| 04E | 17 | 12 | 4 | 1 |
| 04F | 17 | 13 | 4 | 0 |
| 04G | 16 | 12 | 4 | 0 |
| **Total** | **50** | **37** | **12** | **1** |

---

## Method (plain language)

Everything below was done with Python's standard library plus `openpyxl`, **without calling the connectors' parse code**, so it is independent of how the People agent built the files:

1. **Checksums** — `hashlib.sha256` over each raw workbook and each `curated/observations.csv`, compared with `manifest.yaml`, `retrieval_log.csv` and `validation_notes.md` ([hashlib](https://docs.python.org/3/library/hashlib.html)).
2. **Full re-parse of the raw workbooks** with `openpyxl` (read-only, `data_only=True`) into a dictionary keyed by period, area, sex, age/cause, then a row-by-row comparison with the curated CSV read by `csv.DictReader` ([openpyxl docs](https://openpyxl.readthedocs.io/), [csv docs](https://docs.python.org/3/library/csv.html)). This is a full reconciliation, not a sample: every raw cell was looked up in the curated file and vice versa.
3. **Publisher cross-checks** — the ONS bulletin (Table 1 and main points) fetched live; the NISRA landing page fetched live; NRS Scotland headline figures confirmed from press reports of the NRS annual release (see 04F-02); NHS ODS reference data for the Trust codes.
4. **Structure checks** — units, status, period format, duplicate keys (including the shared-contract identity key: period start, period end, geography code, notes), geography code formats and labels.

---

## 04E — `life-expectancy-local-areas`

### Evidence frozen

| Item | Value |
| --- | --- |
| Raw file | `raw/2026-12-09/lifeexpectancylocalareas.xlsx`, 36,573,893 bytes (= 34.9 MiB, matches ONS landing page "34.9 MB") |
| Raw SHA-256 | `2788875e…d08` |
| Curated | `curated/observations.csv`, **398,560 rows**, 147,642,030 bytes, SHA-256 `8307e7ee…1f5` (matches `validation_notes.md`) |
| Edition | ONS "Life expectancy for local areas of the UK, between 2001 to 2003 and 2022 to 2024", released 10 Dec 2025 (cover sheet) |

### Checks

| ID | Check | Result | Notes |
| --- | --- | --- | --- |
| 04E-01 | Raw SHA-256 = manifest = `retrieval_log.csv`; byte size = log | **Pass** | All three agree. |
| 04E-02 | Curated CSV SHA matches `validation_notes.md` | **Pass** | |
| 04E-03 | Every raw sheet-1 row (398,560) present in curated with identical value, lower and upper limit; no extra curated rows; no duplicate keys | **Pass** | 0 missing, 0 extra, 0 mismatches. Independent of the builder's 202-row sample. |
| 04E-04 | Spot-check vs ONS bulletin Table 1 (14 areas × 2 sexes × 2019–21 and 2022–24 = 56 cells) | **Pass** | 56 of 56 equal to one decimal (bulletin fetched live from ons.gov.uk). |
| 04E-05 | Spot-check vs bulletin main points (lowest/highest local area per nation, both sexes, 16 values) | **Pass** | All 16 equal. See 04E-W2 for ties the notes do not mention. |
| 04E-06 | City of London (E09000001) and Isles of Scilly (E06000053) absent | **Pass** | No row under either code. "Isles of Scilly" appears only inside the label of the *NHS Cornwall and the Isles of Scilly ICB* (a published area, not the local authority). Matches ONS note 2. |
| 04E-07 | 95% limits present | **Pass** | `ci95_lower` / `ci95_upper` on all 398,560 rows; value lies inside its own interval on all rows. The workbook column is "confidence interval"; the "95%" comes from the ONS bulletin glossary ("95% confidence intervals"), which the manifest cites. |
| 04E-08 | Units are years; period format | **Pass** | One unit string, `years (period life expectancy, abridged life table)`. All 22 (or 12 for ICBs) periods are 3-year spans, 1 Jan to 31 Dec. All rows `final` (ONS marks none provisional). |
| 04E-09 | Geography codes look like published GSS codes | **Pass** | `E06/E07/E08/E09/E10` (England LAs), `E12` regions, `E47` combined authorities, `E54` ICBs, `W06` Welsh UAs, `W11` Welsh health boards, `S12` council areas, `S08` Scottish boards, `N09` NI LGDs, `E92/W92/S92/N92/K02` comparators. Every code maps to exactly one label. |
| 04E-10 | Abridged vs complete not spliced / not claimed identical (ruling 5) | **Pass** | Unit label says "abridged"; manifest, README and connector say never splice. Reproduced the gap against `life-expectancy-nations-ages` (160 country/sex/age-at-start-of-band pairs, 2022–24): −0.06 to +0.19, mean +0.02. Example England male age 0: abridged 79.5, complete 79.39. |
| 04E-11 | Country and UK rows kept as comparators only | **Pass** | `comparator_only=yes` on all 4,400 rows (4 countries + UK). Join risk noted in 04E-W3. |
| 04E-12 | No suppressed or missing cells hidden | **Pass** | All 398,560 raw cells are numbers; no `[x]`/`[z]` in sheet 1. |
| **04E-13** | **Geography level labels are correct** | **FAIL** | See below. |
| 04E-14 | Overlapping levels (LA, region, combined authority, ICB, health board) disclosed | **Pass** | Disclosed in manifest geography text ("never add across levels"). |
| 04E-15 | Overlapping three-year windows: no significance claims | **Pass** | Stated in caveats. |
| 04E-16 | File size / row count noted for cloud load | **Warn** | 398,560 rows, 147.6 MB, about 2.5× the next largest People file. Each row repeats the long `source_version` and `notes` strings (about 370 bytes/row). Needs a bulk loader (builder already says so). |
| 04E-17 | Sheet 3 cross-check documented consistently | **Warn** | `manifest.yaml` says "all 200 values agree"; `validation_notes.md` says "all 400 values" (200 sheet-3 rows × 2 periods). Wording only. |

### 04E-13 — FAIL: English "local authority" level includes 21 county councils

- The ONS workbook's *Area type* "Local Areas" for England holds **315** areas, not 315 lower-tier authorities: E06 unitary 62, E07 districts 164, E08 metropolitan 36, E09 London boroughs 32 (= 294 lower-tier) **plus 21 county councils, E10000003 … E10000034** (Cambridgeshire, Derbyshire, Devon, East Sussex, Essex, Gloucestershire, Hampshire, Hertfordshire, Kent, Lancashire, Leicestershire, Lincolnshire, Norfolk, Nottinghamshire, Oxfordshire, Staffordshire, Suffolk, Surrey, Warwickshire, West Sussex, Worcestershire).
- The curated file gives all 315 `geo_level=local_authority`. The manifest (`geography`) says "315 English lower-tier local authorities" and `caveats` says "Local areas in England are lower-tier local authorities (not counties)". The ONS bulletin itself says county authorities are in "accompanying datasets" beyond the lower-tier commentary, and ONS note 3 only says "local authorities".
- **Why it matters:** counties contain the E07 districts. Any count of "English local areas", any ranking, average, "areas above national" or map choropleth that filters on `geo_level=local_authority` mixes upper-tier and lower-tier areas (double coverage of the same people). The bulletin's named extremes (Blackpool, Hart, Kensington and Chelsea) are unaffected, which is why the value checks pass.
- **Not a data error:** values, codes and labels are exactly as ONS publishes. The error is in the derived `geo_level` label and in the manifest/connector text.

### Warnings (04E)

- **04E-W1 Boundaries / early periods.** ONS says boundaries are August 2025 for all periods but not how areas that merged earlier (for example the 2023 and 2025 reorganisations) are rebuilt for 2001–03 onwards. Keep the caveat on any long-run chart.
- **04E-W2 Ties at one decimal not fully noted.** The notes flag the NI female maximum tie (Fermanagh and Omagh and Lisburn and Castlereagh, both 83.8). The **Wales male maximum is also a three-way tie at 80.3** (Vale of Glamorgan, Monmouthshire, Powys). Also, London minus North East female is 3.1 from stored one-decimal values; the bulletin text says 3.0 (computed on unrounded data); the builder already allowed 0.1 for the male gap, the same applies here. A UI must not name a sole highest or compute gaps from rounded values.
- **04E-W3 Comparator join risk.** Country rows reuse codes `E92000001`, `W92000004`, `S92000003`, `N92000002` that `life-expectancy-nations-ages` also uses, with different (abridged) numbers. They are distinguishable only by `indicator_id` and `comparator_only=yes`. The UI must never take a country figure from this series.
- **04E-W4 Interval method.** The workbook does not describe how intervals are built. Treat as published, do not derive significance (already stated).

---

## 04F — `deaths-scotland`

### Evidence frozen

| Item | Value |
| --- | --- |
| Raw file | `raw/2026-12-09/age-standard-death-rates-tables-2025.xlsx`, 1,002,844 bytes (= 979.3 KiB, matches NRS "979.34 KB") |
| Raw SHA-256 | `5ddc0762…8d0` |
| Curated | `curated/observations.csv`, **21,356 rows**, 8,953,690 bytes, SHA-256 `dc63e07c…3c4cdc3` (matches notes) |
| Edition | NRS Age-standardised death rates (ESP2013), 2025, published 3 Nov 2026 (workbook Cover sheet) |

### Checks

| ID | Check | Result | Notes |
| --- | --- | --- | --- |
| 04F-01 | Raw SHA-256 = manifest = `retrieval_log.csv`; byte size = log | **Pass** | |
| 04F-02 | 2025 Scotland all-cause ASDR and deaths vs NRS | **Pass** | Workbook Table1: persons **61,726** deaths, ASDR **1,073.79** (95% limits 1,065.65–1,081.93); males 31,152 / 1,237.82; females 30,574 / 935.22. Press reports of the NRS Registrar General's annual release (25 Aug 2026; Scotsman, Herald, Glasgow Times) give 61,726 deaths registered and an age-standardised rate of 1,074 per 100,000. Equal when rounded. **Evidence limit:** the NRS publication pages returned no body text to the fetch tool, so the headline rests on press quoting NRS, plus the workbook cover sheet, not on a direct read of the NRS page. |
| 04F-03 | Full reconciliation of raw vs curated | **Pass** | All 11,158 distinct published cells (Tables 1, 2, 3CA, 3HB, 4CA, 4HB, 5, 6) reproduce 21,356 curated rows: 0 missing, 0 extra, 0 value or limit mismatches, 0 duplicate keys. The 972 repeated cells (Scotland rows in Tables 3–6) are identical copies (0 conflicts). |
| 04F-04 | Suppressed rates are empty with status `suppressed` | **Pass** | All 300 `[l]` raw cells → 100 distinct suppressed rows (19 all-ages, 81 under-75): `value` empty, `observation_status=suppressed`, `gap=l` in notes, no confidence limits. Their death counts are kept (for example Ayrshire and Arran, COVID-19, 2025, under 75: 3). 0 non-suppressed empties. |
| 04F-05 | `[z]` cells not stored as values | **Pass** | 768 `[z]` counts on "Age and sex standardised" rows skipped; none stored. |
| 04F-06 | No UK total, no other nation invented | **Pass** | Only `S92000003`, `S12…`, `S08…` and the combined code. No K/E/W/N codes. |
| 04F-07 | Councils and boards do not invent totals | **Pass** | Deaths: 32 councils sum exactly to Scotland and so do 14 boards (all-cause, persons, 2006, 2015, 2025; both age scopes). Scotland all-cause death counts are *not* stored (ruling 1). |
| 04F-08 | ESP2013 labelled; under-75 distinct | **Pass** | Units: `per 100,000 population (ESP2013 age-standardised)` and `per 100,000 population, under 75 (ESP2013 age-standardised)`; deaths units are separate (`deaths (registered)`, `deaths under 75 (registered)`). "Persons" (`sex=all`) kept distinct from "Age and sex standardised" (`age_sex_standardised`: 1,086.52, mean of male and female, ≠ persons 1,073.79). |
| 04F-09 | Clackmannanshire + Stirling compound (ruling 3) | **Pass** | Stored under `S12000005, S12000030`, area type "Combined council area", alongside the two members. **Deaths** of the members sum to the combined row (2025: 646 + 1,042 = 1,688), which is correct. **Rates do not**: members' rates 1,237.40 and 1,018.68; combined rate 1,094.79, not 2,256.08 or any sum; the same holds for males, females and 2006. No rate is derived from a sum. See 04F-W2 on consumer risk. |
| 04F-10 | GSS codes (NRS publishes names only) | **Pass** | 32 council codes and 14 board codes (hard-coded by the connector) agree one-to-one with code and name in the ONS local-areas workbook (46 of 46; "NHS " prefix stripped for boards). |
| 04F-11 | Registration basis; no occurrence mix | **Pass** | Every row carries `basis=registration`; workbook column is "Registration year". |
| 04F-12 | "8-day rule" (ruling 4) | **Pass** | Not asserted. The manifest says the 8-day period "was named in the brief; the workbook and the NRS pages read do not state it, so it is context, not verified here". Compliant. See 04F-W3. |
| 04F-13 | Cause titles and ICD-10 codes from Definitions | **Pass** | Spot-checked against the workbook Definitions sheet; Drug use and All causes carry no code (`[z]`); COVID-19 `U07`. |
| 04F-14 | Years / coverage | **Pass** | Scotland 1994–2025 (32 years); councils, combined area and boards 2006–2025 (20 years) as stated. All rows `final`, as the manifest says (NRS marks none provisional). |
| 04F-15 | Observation identity (period, geography code, notes) unique | **Pass** | 0 duplicates in 21,356. Note: council area and NHS board of the same name (for example Dumfries and Galloway) are distinct by code (`S12…` vs `S08…`) and by notes; **any join on name alone will collide**. |
| 04F-16 | Responsible presentation hooks for probable suicide | **Warn** | Probable suicide (ICD-10 X60–X84, Y10–Y34, Y870, Y872) is stored at **Scotland level only** (448 rows), and no probable-suicide death count is under 20, so the "no rates under 20 deaths" rule is met in the data. The UI still has to add the neutral support line (Samaritans 116 123) and no method of death. Manifest states this. |
| 04F-17 | File size / row count | **Pass** | 21,356 rows, 8.95 MB. |

### Warnings (04F)

- **04F-W1 Not comparable with ONS "ESMR" unless the top age band matches.** NRS uses a single 90+ band; the manifest says so. Do not put NRS and ONS/NISRA ASDRs on one axis without stating it.
- **04F-W2 Compound row beside its members.** The combined row and the two councils coexist (240 combined rows). A consumer that sums council rows to a Scotland count must drop the combined row; one that sums rates is wrong anyway. `validation_notes.md` says "Clackmannanshire + Stirling = the combined row every year": that is true for **deaths** only. Suggest saying so.
- **04F-W3 8-day wording remains in the manifest.** Compliant (flagged unverified), but because ruling 4 wants no unsourced claim, recommend deleting the sentence or replacing it with the NRS citation when found.
- **04F-W4 Small numbers.** 100 suppressed rates are all on small counts; board-by-cause under-75 respiratory (50) is the largest block. UI should show the count with any rate.

---

## 04G — `deaths-northern-ireland`

### Evidence frozen

| Item | Value |
| --- | --- |
| Raw file | `raw/2026-12-09/Section_5_-_Death_Tables_2025_0.xlsx`, 864,631 bytes (= 844.4 KiB, matches NISRA "844 KB") |
| Raw SHA-256 | `5522b49e…8ea` |
| Curated | `curated/observations.csv`, **2,335 rows**, 720,331 bytes, SHA-256 `70eb6734…a41c` (matches notes) |
| Edition | NISRA Registrar General Annual Report 2025, Deaths tables, published 19 Nov 2026 |

### Checks

| ID | Check | Result | Notes |
| --- | --- | --- | --- |
| 04G-01 | Raw SHA-256 = manifest = `retrieval_log.csv`; byte size = log | **Pass** | |
| 04G-02 | 2025 deaths = 17,754 vs NISRA landing page | **Pass** | NISRA landing page (fetched live) "There were 17,754 deaths registered". Workbook: Table 5.1 (males 9,045 + females 8,709), Table 5.4a, 5.4b and 5.6b NI row = 17,754; the 20 NI age bands in 5.4a sum to 17,754. The national all-ages count itself is not stored (ruling 1). |
| 04G-03 | Full reconciliation of raw vs curated | **Pass** | Tables 5.3, 5.4a, 5.4b, 5.6a, 5.6b, 5.7b: 2,372 distinct raw cells; 2,335 stored; 0 value mismatches; 0 curated rows without a raw cell; 0 duplicate identity keys. The 37 not stored are 21 NI all-ages counts (ruling 1) and 16 duplicates (2025 Trust and District all-ages counts, stored once under 5.4a / 5.4b and equal to 5.6a / 5.6b). |
| 04G-04 | Districts sum to NI where expected | **Pass** | 11 districts = NI in every year 2008–2025 (Table 5.6b, 18 of 18). 2025 also: districts (5.4b) = 17,754 and Trusts (5.4a) = 17,754; Trusts also sum in every year 1974–2025 per the builder (not re-run by Validation). |
| 04G-05 | ESP2013 rates vs Table 5.7b sample | **Pass** | Raw/curated agree on all 396 ASMR cells; for example 2025 NI persons 980.2089, males 1,148.5268, females 843.0648; Belfast persons 1,137.6667; Fermanagh and Omagh males 1,099.0349; NI 2015 persons 1,044.0676. |
| 04G-06 | Crude vs ESP units not mixed | **Pass** | Three units, three `series` values: `per 1,000 population (crude)` (429), `per 100,000 population (ESP2013 age-standardised)` (396), `deaths (registered)` (1,510). Table 5.3 age bands (0, 1-4 … 85+) and Table 5.4 bands (0, 1-4 … 90+) carry separate `age_group` labels and are not merged. Crude 2025 persons all ages 9.2064 per 1,000 confirmed against the raw sheet. |
| 04G-07 | Trust rows labelled honestly (ruling 2) | **Pass** | `geo_level=hsc_trust`, codes `ZT001–ZT005`, labels "… HSC Trust", counts only (570 rows), no Trust rates (Table 5.7a is empty "Not available"). Manifest says the codes are organisation ids and the orchestrator must confirm before any map uses them. ODS reference data confirms ZT001 Belfast, ZT002 Northern, ZT003 Southern, ZT004 South Eastern, ZT005 Western. Not stored as map geography. |
| 04G-08 | District codes and names | **Pass** | `N09000001–N09000011`; all 11 agree with the ONS local-areas workbook (11 of 11). "&" normalised to "and". |
| 04G-09 | No UK total, no other nations | **Pass** | Only `N92000002`, `N09…`, `ZT…`. |
| 04G-10 | ESP2013 not invented | **Pass** | ESP2013 rates exist only where NISRA publishes them (NI and districts; Table 5.7b). No confidence limits stored (none published; 0 `ci95` notes). No Trust ASMR. |
| 04G-11 | Registration vs occurrence | **Pass** | `basis=registration` on all rows; Table 5.16 (month of occurrence) not stored. |
| 04G-12 | Definitions: includes non-residents | **Pass** | Manifest reproduces NISRA's definition (occurred in NI, including non-residents, excluding residents who died elsewhere). |
| 04G-13 | Period and status | **Pass** | 1 Jan to 31 Dec per registration year; all `final` (cover sheet says final). |
| 04G-14 | Trust counts 1974–2025 use today's boundaries | **Warn** | Table 5.6a uses the five post-2007 Trust names for every year; the workbook does not say how earlier years were allocated. Do not trend Trusts across the 2007 reorganisation. |
| 04G-15 | Table 5.6b title says "2008 to 2025", contents row says "2008 to 2024" | **Warn** | Workbook holds 2025 (checked: 2025 row present and equal to 5.4b). Publisher inconsistency, correctly noted by builder. |
| 04G-16 | File size / row count | **Pass** | 2,335 rows, 0.72 MB. |

### Warnings (04G)

- **04G-W1 ASMR comparability across nations.** NISRA's 2025 NI ASMR (persons 980) and NRS Scotland (1,074) are both ESP2013, but neither the NI workbook nor NRS state the same upper age band and denominators; do not rank or difference the nations (also forbidden by the nations rule).
- **04G-W2 Trust codes are ODS ids.** Fine as a labelled non-map series. If a map is ever wanted, Trust boundaries need a separate verified source.
- **04G-W3 Small cells.** Table 5.4 holds unrounded 0–4 counts by age and area (2025 only). Disclosure is the publisher's; UI should not rank or chart tiny cells.
- **04G-W4 "No bulletin ASMR for NI".** The builder could not find a published NI ASMR headline to compare to; Validation also found none (the landing page gives only the deaths total). The ASMR check is therefore workbook-to-curated plus internal consistency, not a second publisher source. Population-implied crude rate agrees with People 01 (builder's check, not re-run).

---

## Orchestrator rulings: compliance

| Ruling | 04E | 04F | 04G |
| --- | --- | --- | --- |
| 1. National total death counts intentionally not stored; warn only if rates/geography look wrong | n/a | **Complied**: `STORE_NATIONAL_TOTAL_COUNTS=False`; no Scotland all-cause count rows; rates and geography fine | **Complied**: no NI all-ages count rows (21 left out); NI age-band counts remain (they sum to the total, so the total is derivable, but they are not the "national total count"); rates and geography fine |
| 2. NI Trust codes are org ids (warn if map geography, OK if labelled non-map) | n/a | n/a | **Complied** (OK) |
| 3. Combined Clackmannanshire + Stirling must not equal the sum of members if both present | n/a | **Complied**: rates are NRS's own, not sums; deaths equal the sum (correct) | n/a |
| 4. No "8-day rule" claim without a published NRS citation | n/a | **Complied** (flagged unverified; recommend removing) | n/a |
| 5. Local LE abridged: FAIL if spliced / claimed identical to complete tables | **Complied** (no splice, gap measured and stated) | n/a | n/a |

---

## Blockers

1. **04E-13**: English county councils labelled `local_authority` (data correct, label and manifest text wrong). Blocks 04E only.
2. Nothing blocks 04F or 04G beyond the standard cloud-load step.

## Recommended fixes (owner: People)

| # | Item | Indicator | Fix | Severity |
| --- | --- | --- | --- | --- |
| 1 | 04E-13 | 04E | In `src/people/connectors/life_expectancy_local_areas.py`, derive `geo_level` for GSS prefix `E10` as `county` (upper tier), not `local_authority`; leave the 294 E06/E07/E08/E09 areas as `local_authority`. Correct the manifest `geography` ("294 English lower-tier local authorities plus 21 county councils, which overlap the districts") and `caveats` ("not counties" is wrong), update README and `validation_notes.md`. Re-run the connector (this changes only the `geo_level` note on 21 areas × 880 rows, 18,480 rows; values, codes and labels stay identical); Validation will re-check. | **Blocking** |
| 2 | 04E-W2 | 04E | Add the Wales male three-way tie (80.3) to "Found along the way". | Low |
| 3 | 04E-17 | 04E | Make the sheet-3 count consistent (200 vs 400) between manifest and notes. | Low |
| 4 | 04F-W2 | 04F | In notes, say the "= combined row" equality holds for deaths, not rates. | Low |
| 5 | 04F-W3 | 04F | Remove the 8-day sentence from the manifest caveat, or add the NRS citation. | Low |
| 6 | 04G-W1 | 04G | Add one sentence to the caveats: NI and Scotland ESP2013 rates are not to be compared or ranked (top age band not stated for NISRA). | Low |
| 7 | Cloud load | 04E | Plan a bulk path for 398,560 rows; consider whether the per-row `source_version` text needs to be repeated (orchestrator decision). | Info |

Orchestrator reminders (not People work): glossary slugs for ESP2013, abridged life table, registration vs occurrence, probable suicide, SIMD (not stored) must exist before any UI; and every consumer must treat the levels as overlapping (never add across LA, region, ICB, combined authority, health board, Trust).

---

## Final recommendation

| Indicator | Verdict |
| --- | --- |
| **04E** `life-expectancy-local-areas` | **Ready with caveats** (abridged not spliced; counties ≠ districts; overlapping windows and levels; comparator-only country rows; Aug 2025 boundaries; ~148 MB bulk load). |
| **04F** `deaths-scotland` | **Ready with caveats** (registration basis; ESP2013 with a single 90+ band; combined council area beside its members; 100 suppressed rates; probable-suicide presentation rules; Scotland only, never summed into a UK total). |
| **04G** `deaths-northern-ireland` | **Ready with caveats** (registration basis; ASMR for NI and districts only, no intervals, no Trust rates; Trust counts keyed by ODS ids, non-map; Trust history before 2007 unclear; NI only). |

None of the three is Ready for the UI until the orchestrator has loaded it to Supabase (no local-file fallback).

---

## Re-check — 04E-13 (2026-12-09, orchestrator lean pass)

The first Validation re-check agent hung on a full openpyxl re-parse of ~398k rows and was stopped. This pass checks the FAIL only, on the curated CSV (independent of the connector parse path).

| Check | Result | Notes |
| --- | --- | --- |
| Curated SHA-256 | **Pass** | `c91dbf9a2cdc778de3611bcbf075a593fbf3ce3616c90a8c4762809b9bf83c77` (matches People fix claim) |
| All `E10…` rows `geo_level=county` | **Pass** | 18,480 rows; 21 distinct codes; **0** still `local_authority` |
| English lower-tier `local_authority` | **Pass** | 294 distinct `E06`–`E09` codes |
| City of London / Isles of Scilly absent | **Pass** | 0 rows |
| Manifest / README / notes | **Pass** | No “315 lower-tier / not counties”; 294 + 21 counties disclosed |

**04E-13 cleared.** Recommendation for 04E: **Ready with caveats** (cloud load pending owner).
