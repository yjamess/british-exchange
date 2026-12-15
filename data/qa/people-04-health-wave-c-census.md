# Independent QA — People Domain 04 Health, Wave C census

**Date:** 2026-12-15
**Role:** Validation (read-only, independent of the People agent)
**Scope:** `census-general-health-ew` (TS037 + TS037ASP) and `census-disability-ew` (TS038 + TS038ASP).
**Not done, by instruction:** no edits to curated data, manifests, connectors, the UI, or the Registry. No Supabase load. No Notion status change. The connectors were not imported and were not run. Scratch arithmetic used only the Python standard library (`hashlib`, `csv`, `zipfile`) and was not kept in the repo. See [hashlib](https://docs.python.org/3/library/hashlib.html), [csv](https://docs.python.org/3/library/csv.html) and [zipfile](https://docs.python.org/3/library/zipfile.html).

Bulletins read live on 2026-12-15:

- [General health, England and Wales: Census 2021](https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/healthandwellbeing/bulletins/generalhealthenglandandwales/census2021), released 19 January 2023
- [Disability, England and Wales: Census 2021](https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/healthandwellbeing/bulletins/disabilityenglandandwales/census2021), released 19 January 2023

Latest ONS lower-tier files read live the same day from `static.ons.gov.uk` (the API lists these as the current versions): TS037 version 3 (28 March 2023), TS037ASP version 2 (16 February 2023), TS038 version 3 (28 March 2023), TS038ASP version 2 (16 February 2023).

---

## Recommendation (read this first)

| Indicator | Verdict | Why, in one line |
| --- | --- | --- |
| `census-general-health-ew` | **Ready with caveats** | 4,037 rows match the Nomis zips and the 19 Jan 2023 bulletin. Counts and age-standardised percentages are separate. Load it with the caveats below. |
| `census-disability-ew` | **Ready with caveats** | 3,670 rows match the Nomis zips. Equality Act two-stage wording is on every row. The bulletin's single "disabled" percentage is not a stored column. Load it with the caveats below. |

**Orchestrator:** both packages are fit to load to Supabase. They are small (about 1.2 MB and under 4,100 rows each). Ready in the registry still waits on a cloud read with no local-file fallback. Validation has not done that load, and has not changed Notion.

Carry these rules into anything that draws the series:

1. A count and an age-standardised percentage are different units. England "very good" health is 47.5% age-standardised. Dividing the count by the total gives 48.5%. England disabled is 17.7% age-standardised. Dividing the count by the total gives 17.3%.
2. The 24 English counties (`geo_level=utla`, codes `E10`) contain the 181 district councils (`E07`, stored as `geo_level=la`). Adding those two levels counts the same people twice. The ±1 disclosure residual is a separate, much smaller fact.
3. For disability, do not add "limited a lot" to "limited a little" and call the result the bulletin's disabled percentage. At London that sum is 15.6 and the bulletin says 15.7. The file correctly leaves the single percentage unstored.
4. England and Wales only. Scotland 2022 and Northern Ireland 2021 used a different disability question. These files have no `S` or `N` code.
5. Boundaries are the Census 2021 output geography. Cumbria, North Yorkshire and Somerset are still two-tier counties here. The 2023 unitaries (Cumberland, Westmorland and Furness, the new North Yorkshire, the new Somerset) are absent.

---

## Summary counts

| Dataset | Checks | Pass | Warn | Fail |
| --- | ---: | ---: | ---: | ---: |
| `census-general-health-ew` | 15 | 14 | 1 | 0 |
| `census-disability-ew` | 15 | 13 | 2 | 0 |
| **Total** | **30** | **27** | **3** | **0** |

No check failed. The three warnings are about how a later chart could misuse a correct file. They are not a reason to rebuild the extracts.

---

## Method

Each curated cell was looked up in the Nomis CSV inside the zip, and the other way round. The keep-rule was re-applied from the published code lists (country, English region, lower-tier authority, English county `E10`), independently of `src/people/connectors/_census_bulk.py`. An unexpected code would have been listed and failed. None appeared.

The four zips were also downloaded again from the Nomis URLs in the manifests and hashed. All four live files match the pins.

Bulletin percentages were compared with the stored age-standardised values. Bulletin headcounts were compared with the stored counts after the bulletin's own rounding (nearest 0.1 million, or nearest thousand below a million).

---

## Shared geography (both indicators)

367 places in each file, the same codes in both:

| Level | `geo_level` | Count | Codes |
| --- | --- | ---: | --- |
| England, Wales, England and Wales | `country` | 3 | `E92000001`, `W92000004`, `K04000001` |
| English regions | `region` | 9 | `E12` |
| Lower-tier local authorities | `la` | 331 | `E06` 59, `E07` 181, `E08` 36, `E09` 33 (London, including the City), `W06` 22 |
| English county councils | `utla` | 24 | `E10` only |

331 equals the count on the current ONS dataset page: 309 English lower-tier authorities (181 districts, 59 unitaries, 36 metropolitan districts, 33 London boroughs including the City) plus 22 Welsh authorities.

`geo_level=utla` is those 24 counties only. A unitary, a metropolitan district, a London borough, or a Welsh authority also appears on the Nomis upper-tier file, with the same numbers as its lower-tier row. That second copy is not stored. Wales on the region file is the same row as Wales on the country file, and is stored once. All 151 skipped rows in each count zip, and the matching rows in each age-standardised zip, were compared with the kept copy: 0 differences.

No code in any member of any zip starts with `S`, `N`, `K02` (UK) or `K03` (Great Britain). Output areas (188,880), LSOAs (35,672) and MSOAs (7,264) are in the count zips only. They are not in the curated files. The age-standardised zips do not contain them.

The 24 counties include Cumbria (`E10000006`), North Yorkshire (`E10000023`) and Somerset (`E10000027`). Those two-tier councils were abolished on 1 April 2023. Their 2023 replacements are not in the file. Northamptonshire is already the two Census 2021 unitaries, North Northamptonshire (`E06000061`) and West Northamptonshire (`E06000062`). The old Northamptonshire districts are absent. That is the Census 2021 output geography the manifest names.

---

## `census-general-health-ew`

### Evidence frozen

| Item | Value |
| --- | --- |
| Count zip | `raw/2026-12-15/census2021-ts037.zip`, 3,030,001 bytes |
| Count SHA-256 | `d379050211a02021e6b6d9a398600de363a6b82e3ded537bdfb3c0216555d959` |
| Age-standardised zip | `raw/2026-12-15/census2021-ts037asp.zip`, 12,113 bytes |
| Age-standardised SHA-256 | `194dd1c38ea8eefda292f1264d177c2091b7ec3c6de732b8e4d78c6500caf7f1` |
| Curated | `curated/observations.csv`, **4,037 rows**, 1,264,786 bytes |
| Curated SHA-256 | `e1e3aabd9f1b9b7ff8f5538edc0098947159e027c4f194ae4d51f6477b990678` |
| Zip metadata | Title "General health" / "General health, age-standardised proportions". Version 1. Issued 2023-01-19. |
| Notion | `notion_registry_url` is set. Not changed by this review. |

4,037 = 367 places × (6 count columns + 5 age-standardised columns).

### Checks

| ID | Check | Result | Notes |
| --- | --- | --- | --- |
| GH-01 | Raw SHA-256 equals manifest, `retrieval_log.csv`, `source_register.csv`, and a fresh Nomis download | **Pass** | All four copies of each zip agree. The retrieval log leaves HTTP status blank (the builder hashed a file already on disk). The fresh download closes that gap. |
| GH-02 | Curated schema, row count, units, status, period | **Pass** | The 10 observation columns. 4,037 rows. Indicator id is `census-general-health-ew` on every row. Period is Census Day, 2021-03-21, on every row. Status is `final` on every row. Counts use `persons (usual residents)` (2,202 rows). Age-standardised rows use `percent (age-standardised, ESP2013)` (1,835 rows). No other unit. 0 duplicate keys. 0 blank values. |
| GH-03 | Every kept Nomis cell equals the curated value, and every curated value is a kept cell | **Pass** | 0 missing, 0 extra, 0 value mismatches, 0 label mismatches. Counts are whole numbers. Age-standardised values are one decimal place, from 0 to 100. |
| GH-04 | England, Wales, and England and Wales against the bulletin | **Pass** | All 15 age-standardised percentages match to one decimal. All 15 counts round to the bulletin's millions or thousands. See the table under this section. |
| GH-05 | Named local authorities and the bulletin's highs and lows | **Pass** | Among English lower-tier authorities, very good health is highest in Kensington and Chelsea (58.0%), then Elmbridge (57.7%) and Richmond upon Thames (57.6%), and lowest in Stoke-on-Trent (40.2%). Tower Hamlets is highest for bad health (7.0%) and very bad health (2.5%). The five named 2021 very-bad levels match (Isles of Scilly 0.8, Guildford 0.8, Calderdale 1.3, Mid Devon 1.0, South Cambridgeshire 0.8). In Wales, Gwynedd is highest for very good health (51.5%) and lowest for very bad (1.0%); the Isle of Anglesey is next (50.7%); Blaenau Gwent is lowest for very good (41.5%); Merthyr Tydfil is highest for very bad (2.4%). Hackney very good health is 48.5%. North East very bad health is 1.6% (42,579 people, which rounds to 43,000). South East very good health is 49.6% (4,636,748, which rounds to 4.6 million) and very bad health is 0.9% (86,139, which rounds to 86,000). Hartlepool very good health is 39,817 people and 42.8% age-standardised. |
| GH-06 | Geography is England and Wales, regions, lower-tier authorities, and the 24 counties | **Pass** | Prefixes above. 0 unexpected codes in the four geography files, and 0 in the small-area files. `geo_level` matches the code. |
| GH-07 | Five health categories add to the published total inside every place | **Pass** | 0 failures across 367 places. |
| GH-08 | Disclosure control is real, and the caveat states it | **Pass** | Nine regions sum to 56,490,047 usual residents, 1 more than England (56,490,046). The whole of that 1 sits in "good health". England plus Wales is 59,597,541, 1 fewer than England and Wales (59,597,542). The whole of that 1 sits in "bad health". The manifest says both residuals and says to use each place's own total. |
| GH-09 | Counts and age-standardised percentages are not mixed, and no crude percentage is stored | **Pass** | England very good health: 27,390,829 / 56,490,046 = 48.49%, which is the 48.5% crude share the manifest quotes. The stored age-standardised figure is 47.5%, which is the bulletin's figure. |
| GH-10 | Age-standardised categories need not sum to 100 | **Pass** | Across 367 places the five percentages sum to between 99.8 and 100.2. 140 places are not exactly 100. England and Wales itself is 100.1 (47.5 + 34.1 + 13.1 + 4.2 + 1.2). The manifest says this. |
| GH-11 | Repeated upper-tier rows are not stored twice | **Pass** | 150 upper-tier rows that repeat a lower-tier code, plus Wales on the region file, match the kept row on every column. |
| GH-12 | Latest ONS lower-tier file matches the pin | **Pass** | TS037 version 3: 1,655 category cells (331 authorities × 5 categories), 0 differences. TS037ASP version 2: 1,655 cells, 0 differences. "Does not apply" is 0 in all 331 authorities in both files, and is not a Nomis column, so it is rightly absent. TS037 version 1 and version 3 differ as files (the header capitalisation changed) and agree on every observation cell. The pin stays the 19 January 2023 Nomis bulk, which is the bulletin's release. The version-1 landing page is now marked superseded. The lower-tier numbers are the same. |
| GH-13 | Manifest caveats and `notion_registry_url` | **Pass** | The URL is set. Caveats cover England and Wales only, self-report on 21 March 2021 during the pandemic, count versus age-standardised percentage, the 48.5% versus 47.5% example, disclosure, and rounding. |
| GH-14 | Counties are a parent geography, not only a ±1 residual | **Warn** | See below. |
| GH-15 | Usual-resident total compared with the disability table | **Pass** | England 56,490,046 here and 56,490,048 in TS038 (2 people). Wales 3,107,495 here and 3,107,494 in TS038 (1 person). England and Wales is 59,597,542 in both. The disability manifest states this. Hartlepool happens to be 92,338 in both tables, so a single place can agree while the countries do not. |

### Bulletin table (stored values)

Age-standardised percent, then the count. The bulletin's rounded count is in the last column.

| Place | Very good | Good | Fair | Bad | Very bad |
| --- | --- | --- | --- | --- | --- |
| England and Wales | 47.5; 28,827,308 (28.8 million) | 34.1; 20,046,220 (20.0 million) | 13.1; 7,597,001 (7.6 million) | 4.2; 2,412,358 (2.4 million) | 1.2; 714,655 (715,000) |
| England | 47.5; 27,390,829 (27.4 million) | 34.2; 19,040,735 (19.0 million) | 13.0; 7,147,346 (7.1 million) | 4.1; 2,248,255 (2.2 million) | 1.2; 662,881 (663,000) |
| Wales | 46.6; 1,436,479 (1.4 million) | 32.5; 1,005,485 (1.0 million) | 14.1; 449,655 (450,000) | 5.1; 164,102 (164,000) | 1.6; 51,774 (52,000) |

Totals: England and Wales 59,597,542. England 56,490,046. Wales 3,107,495.

### GH-14 — Warn: the 24 counties contain the 181 districts

Cambridgeshire (`E10000003`) has 678,849 usual residents in this table. Its five districts (Cambridge, East Cambridgeshire, Fenland, Huntingdonshire, South Cambridgeshire) sum to 678,848. Somerset (`E10000027`) has 571,548. Mendip, Sedgemoor, South Somerset, and Somerset West and Taunton sum to 571,549. The gap is the same disclosure control as the regional residual. The people are the county's people.

The manifest tells the reader that regions miss England by 1 person, and to use each place's own total. That sentence is true. It does not say that `geo_level=utla` sits on top of the `E07` districts. A sum of every row would count those districts twice, which is hundreds of thousands of people, not one.

The levels are already separated (`utla` versus `la`), so the file can be used safely. The chart must not add them.

---

## `census-disability-ew`

### Evidence frozen

| Item | Value |
| --- | --- |
| Count zip | `raw/2026-12-15/census2021-ts038.zip`, 3,490,582 bytes |
| Count SHA-256 | `74d42a2b4138d3182a17e99eba1140d571ee2a48edf4a0210ab525e1aca8bff6` |
| Age-standardised zip | `raw/2026-12-15/census2021-ts038asp.zip`, 10,753 bytes |
| Age-standardised SHA-256 | `e48c98bfff81109018caa32e93b1eec143d7f05956e82d74053a57d48a979e7f` |
| Curated | `curated/observations.csv`, **3,670 rows**, 1,250,951 bytes |
| Curated SHA-256 | `593dfe4dc2c1c88399faa73a77c210311ba1897d11a309518dbb7bfc9299dff0` |
| Zip metadata | Title "Disability" / "Disability, age-standardised proportions". Version 1. Issued 2023-01-19. The description cites the Equality Act definition. |
| Notion | `notion_registry_url` is set. Not changed by this review. |

3,670 = 367 places × (7 count columns + 3 age-standardised columns).

The count file stores the published totals `disabled` and `not_disabled` with `role=parent`. The age-standardised file has only "limited a lot", "limited a little", and "not disabled", each with `role=category`. There is no stored age-standardised "disabled" percentage. That is the right shape: TS038ASP does not publish one.

### Checks

| ID | Check | Result | Notes |
| --- | --- | --- | --- |
| DB-01 | Raw SHA-256 equals manifest, retrieval log, source register, and a fresh Nomis download | **Pass** | Same pattern as GH-01. Live Nomis bytes match. HTTP status in the log is blank. |
| DB-02 | Schema, wording, roles, units | **Pass** | 3,670 rows. Indicator id, Census Day, and `final` on every row. `wording=equality_act_two_stage` on every row, counts and age-standardised. Count roles: `disabled` and `not_disabled` are `parent`; the four leaves are `category`; `total` is `total`. Age-standardised roles are all `category`. Units are the same pair as general health (2,569 counts, 1,101 percentages). 0 duplicate keys. |
| DB-03 | Full reconciliation to the Nomis cells | **Pass** | 0 missing, 0 extra, 0 mismatches. Counts are whole numbers. Percentages are one decimal place. |
| DB-04 | Bulletin headlines for England, Wales, and England and Wales | **Pass** | Counts: England 9,774,510 (9.8 million), Wales 670,266 (670,000), England and Wales 10,444,776 (10.4 million). Age-standardised "limited a lot" plus "limited a little" is 7.5 + 10.2 = 17.7, 10.0 + 11.1 = 21.1, and 7.6 + 10.2 = 17.8. At these three places that sum also equals 100 minus the "not disabled" percentage. England's parts: 4,140,357 + 5,634,153 = 9,774,510. |
| DB-05 | Bulletin's single disabled percentage at regions and local authorities | **Warn** | The stored cells are right. Adding the two limitation percentages does not reproduce the bulletin everywhere. See below. |
| DB-06 | Geography | **Pass** | Same 367 places as general health. 0 Scotland, 0 Northern Ireland, 0 UK. Small areas remain in the count zip only. |
| DB-07 | Published parts add up inside every place | **Pass** | Limited a lot + limited a little = disabled. The two "not disabled" categories = not disabled. Disabled + not disabled = total. 0 failures across 367 places. |
| DB-08 | Disclosure, and the two tables' different totals | **Pass** | Nine regions sum to 2 fewer usual residents than England, and to 1 fewer disabled people. England plus Wales equals England and Wales on every disability count category checked. The notes state the regional gap. Usual residents: England 56,490,048, Wales 3,107,494, England and Wales 59,597,542. |
| DB-09 | No crude percentage and no derived disabled percentage stored | **Pass** | England crude share is 9,774,510 / 56,490,048 = 17.30%, the 17.3% the manifest quotes. The bulletin's 17.7% is age-standardised. 0 rows have `kind=disabled` on the age-standardised series. |
| DB-10 | Equality Act two-stage wording; 2011 and the other censuses stay out | **Pass** | Every row is marked. Column headings say "Disabled under the Equality Act". The bulletin describes the two-stage 2021 question and the different 2011 question. 2011 figures are not in the zips and are not stored. Handover item 11 is respected. |
| DB-11 | Latest ONS lower-tier file | **Pass** | TS038 version 3: 1,324 leaf counts (331 × 4), 0 differences. TS038ASP version 2: 993 cells (331 × 3), 0 differences. "Does not apply" is 0 in all 331 authorities in both files and is not stored. The ONS header hyphenates "long-term"; Nomis writes "long term". The counts still match. Parents (`disabled`, `not_disabled`, `total`) are Nomis columns. They are not separate rows in the ONS long file. They equal the sums of the leaves, which DB-07 checked. |
| DB-12 | Manifest caveats and `notion_registry_url` | **Pass** | The URL is set. Caveats name the two-stage question, the Scotland and Northern Ireland break, the pandemic, self-report versus a benefit claim or a GP register, `role=parent`, count versus percentage, the three headline percentages, the 17.3% crude share, disclosure, and the 2-person and 1-person gap against TS037. |
| DB-13 | County versus district nesting | **Warn** | Same structure as GH-14. Cambridgeshire's disability total is 678,849. Its five districts sum to 678,851. |
| DB-14 | Age-standardised columns need not sum to 100 | **Pass** | "Limited a lot" + "limited a little" + "not disabled" is between 99.9 and 100.1. 94 of 367 places are not exactly 100. The manifest's decision not to derive a disabled percentage is what makes this safe. |
| DB-15 | Household disability section of the bulletin | **Pass** | The bulletin's household counts (section 4) are a different dataset. They are not claimed here and are not in these zips. |

### DB-05 — Warn: the bulletin's one disabled percentage is not the sum of the two stored percentages

TS038ASP publishes three rounded percentages. ONS's bulletin also quotes one "disabled" percentage. That single figure is not a column. At the three countries it happens to equal both of these:

- limited a lot + limited a little
- 100 minus the not-disabled percentage

Those two arithmetic results differ by 0.1 at 94 of the 367 places, because each percentage is already rounded to one decimal. Validation checked every disabled percentage the bulletin text quotes (3 countries, 5 regions, 21 local authorities: 29 figures).

| Rule | How many of the 29 bulletin figures it reproduces |
| --- | ---: |
| 100 minus the stored "not disabled" percentage | 29 of 29 |
| limited a lot + limited a little | 23 of 29 |

The six that the sum misses, each by 0.1 percentage point:

| Place | Bulletin | Sum of the two limitation percentages | 100 minus not-disabled |
| --- | ---: | ---: | ---: |
| London | 15.7 | 15.6 (7.1 + 8.5) | 15.7 |
| Neath Port Talbot | 24.6 | 24.7 (12.9 + 11.8) | 24.6 |
| Gosport | 20.0 | 19.9 | 20.0 |
| Monmouthshire | 17.7 | 17.6 | 17.7 |
| Gwynedd | 18.1 | 18.0 | 18.1 |
| Caerphilly | 23.6 | 23.5 | 23.6 |

Neath Port Talbot is the sharp case. The bulletin ranks Blackpool 24.7%, then Blaenau Gwent and Neath Port Talbot at 24.6%. Adding the stored components ranks Neath Port Talbot level with Blackpool at 24.7%. The counts beside the bulletin's percentages do round correctly (North East 567,304 to 567,000; North West 1,440,760 to 1.4 million; Yorkshire and The Humber 1,021,326 to 1.0 million; London 1,164,456 to 1.2 million; South East 1,496,340 to 1.5 million). Blackpool, Blaenau Gwent, Liverpool, the City of London, Elmbridge, and the other named authorities whose sum already equals the bulletin are unchanged.

The People agent's notes limit the "equals the sum" sentence to England, Wales, and England and Wales. That sentence is true. It is not a method for other places. The file does not store a derived percentage. Keep it that way. A chart that needs one disabled percentage for every place does not have that column in this package.

Other named figures that do match the sum, and the bulletin: Blackpool 24.7, Blaenau Gwent 24.6, Liverpool 23.8, City of London 11.8, Elmbridge 12.2, Eastbourne 20.3, Lewes 18.8, Isle of Wight 21.3, Newham 17.5, Tower Hamlets 20.1, Brent 14.7, Hackney 19.2, Barking and Dagenham 17.9, Merthyr Tydfil 24.2, Powys 18.1, Rhondda Cynon Taff 23.8. The Nomis label is "Rhondda Cynon Taff" (`W06000016`). The bulletin spells "Taf". Same authority.

Hartlepool, the builder's sample: limited a lot is 10,510 people and 11.3% age-standardised.

---

## What this review is not

- It is not a cloud load. Both indicators stay short of registry Ready until they are read back from Supabase with no local file.
- It is not a 2011-to-2021 change check. The zips are 2021 only. The disability question changed, and the manifest says the 2011 numbers are absent.
- It is not a Scotland or Northern Ireland check. Those censuses are out of scope here, on purpose.

## Fixes worth making later (owner: People), none of them a reload

1. In both caveats, say in one sentence that the 24 counties contain the 181 `E07` districts, so those levels stay apart.
2. In the disability caveat, add that outside England, Wales, and England and Wales, limited-a-lot plus limited-a-little can miss the bulletin's disabled percentage by 0.1. London and Neath Port Talbot are the examples.

The extracts themselves can load as they are.
