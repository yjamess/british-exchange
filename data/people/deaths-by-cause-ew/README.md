# deaths-by-cause-ew

ONS mortality statistics by underlying cause (ICD-10), England and Wales, 2013 to 2025, from Nomis dataset `NM_161_1`. Deaths and the age-standardised mortality rate (ESP2013, per 100,000) for all causes, 20 ICD-10 chapters and the 71 groups of the ONS "leading causes of death (revised 2016)" list, by sex, all ages.

| | |
|---|---|
| Publisher | Office for National Statistics (ONS), published through Nomis, OGL v3.0 |
| Source | Nomis `NM_161_1` "Mortality statistics - underlying cause, sex and age" (https://www.nomisweb.co.uk/datasets/mortality) |
| Retrieved | 2026-12-02 (21:08 to 21:09 UTC), HTTP 200 for every file |
| Raw files | `raw/2026-12-02/nm_161_1_2013.csv` … `nm_161_1_2025.csv` (13 files, one Nomis API query per year; exact URLs in `manifest.yaml` `raw_evidence`), `ons_leading_causes_revised2016.html` (ICD-10 ranges of the leading-causes list), `retrieval_log.csv` |
| Connector | `src/people/connectors/deaths_by_cause_ew.py` |
| Run | `cd src && uv run python -m people.connectors.deaths_by_cause_ew` |
| Output | `curated/observations.csv`: **18,252 rows**, SHA-256 `9fa921174b81866231ac93797d21352cde887db85b404458305394b159d4eecc`; `manifest.yaml` |
| Status | Built and reconciled. **Not Ready.** Not loaded to Supabase. Validation has not run. |

## The Nomis query (one per year, `time=<year>`)

`https://www.nomisweb.co.uk/api/v01/dataset/NM_161_1.data.csv?geography=2092957715,2092957699,2092957700,2092957703,2092957716&cause_of_death=<94 ids>&gender=0,1,2&age=0&measure=1,2&measures=20100&time=<year>&select=…`

- `geography`: Total mortality, England, Wales, England and Wales (residents only), Resident outside England and Wales. The last two are read and checked, not stored.
- `cause_of_death`: 0 (all causes), 98 (under 28 days, no cause), 99 (28 days and over), chapters 1–18, 20, 22, leading causes 999100–999106, 999200–999218, 999301–999345.
- `gender` 0/1/2 = all/male/female. `age=0` = all ages. `measure` 1 = Deaths, 2 = Age-standardised mortality rate.
- Pinned by SHA-256 (the API returns identical bytes on repeat requests: checked twice for all 13 years).

## What is stored

| Geography | Code | Deaths | ASMR |
|---|---|---|---|
| England and Wales (includes non-residents; Nomis "Total mortality") | K04000001 | yes | **no: Nomis publishes none** |
| England | E92000001 | yes | yes |
| Wales | W92000004 | yes | yes |

Deaths 10,998 rows; ASMR 7,254 rows (of which 559 are empty with status `missing`, see below). Every row's `notes` carries `series; cause_code; cause; cause_level; icd10; sex; band; basis; geo_level; nomis_geography; nomis_cause_id` and, where they apply, `suicide_definition`, `gap`, `flag_u`.

Causes (94): `all`, `under28d`, `28d+`, 20 chapters (`chapter-I` … `chapter-XXII`, no XIX or XXI: injuries and Z codes are never an underlying cause), 71 leading-cause rows (`LC01` … `LC47`, plus `LC01a-f` and `LC02a-r`).

## Read this first

- **Registrations, not occurrences.** Calendar year of registration, same as `deaths-registered-ew`. Never join to an occurrence series.
- **K04000001 here is "includes non-residents"**, as in `deaths-registered-ew`. Nomis also has an "England and Wales" row with the same code that is residents only (569,787 in 2025 = England + Wales). It is **not stored**. 2025: 534,020 + 35,767 + 1,201 non-residents = 570,988. Never add England and Wales into a total.
- **Chapters add exactly to "all causes aged 28 days and over"** (checked 195 times). Under-28-day deaths have no cause (`under28d`): all causes = under28d + 28d+.
- **Leading causes do not cover all deaths and do not add up.** `LC01a-f` and `LC02a-r` sit inside `LC01` and `LC02`. Never add across chapters, leading causes and sub-groups.
- **`LC41` is not "suicide".** It is "Suicide and injury/poisoning of undetermined intent": ICD-10 X60–X84 plus Y10–Y34, all ages, combined. The ONS National Statistics definition (X60–X84, Y87.0 age 10+; undetermined Y10–Y34, Y87.2 age 15+) is not in NM_161_1. No method-of-death rows are stored. Samaritans 116 123.
- **ASMR:** England and Wales only. 642 ASMR rows rest on fewer than 20 deaths and carry `flag_u=u` (unreliable). Nomis marks 559 cells `Q` (missing); they are stored empty with `observation_status=missing`, never as zero. Counts of 0 are published zeros (499 rows, national level, not rounded).
- Chapter XXII (special purposes, includes COVID-19) is zero before 2020.
- `LC47` COVID-19 is ICD-10 U07.1, U07.2, U10.9, U12.9 as Nomis publishes it. ONS Series DR 2025 Table_4 omits U12.9 (vaccine adverse effects), so LC47 can differ slightly from Series DR.
- Cause 98 (under 28 days) has a Nomis rate per 1,000 live births. It is published but deliberately not stored, so units are never mixed with the ESP2013 rates.
- All rows are `final`. Nomis marks nothing provisional, and the 2025 totals equal ONS Series DR 2025 (25 Sep 2026).

See `validation_notes.md` for the checks and `manifest.yaml` for caveats and open questions.
