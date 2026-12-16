# Validation re-check — People Domain 04 Health (Wave A fixes)

**Date:** 2026-12-02
**Role:** Validation (read-only)
**Scope:** Targeted re-check of three fixes made after [`people-04-health-wave-a.md`](people-04-health-wave-a.md): `04A-10` (UK age-0 duplicate), `04C-11` (Table 10 label and caveat) and `04C-12` (Cornwall and Isles of Scilly). Plus a quick repeat of the checks that passed before.

Validation wrote only this file. It did not edit `src/`, `data/people/`, `docs/`, `web/` or `data/glossary/`, did not re-run any connector, did not write to Supabase or any cloud store, did not run `load_ready`, did not commit, and did not mark anything Ready. The scratch scripts ran from `/tmp` (outside the repo) and only read files.

---

## Result table

| Check | Result | Evidence |
| --- | --- | --- |
| **04A-10a** Row count and which age-0 rows remain | **PASS** | `curated/observations.csv` has **43,344** data rows (43,345 lines including the header). UK (`K02000001`) age-0 rows: **0**. England, Wales, Scotland and Northern Ireland each still have **86** age-0 rows (43 windows x 2 sexes). UK now has 8,600 rows (ages 1–100); each nation has 8,686. Labels are unchanged. |
| **04A-10b** All other rows unchanged | **PASS** | The earlier file is not in git (the folder is untracked), so it cannot be diffed. Instead I rebuilt the *expected* file independently: I read all 10 data sheets of `raw/2026-12-02/timeseries3yearex19802022.xlsx` with `openpyxl` (43,430 cells), dropped the 86 UK age-0 cells, and compared with the curated file. Result: 43,344 expected keys, 43,344 curated keys, **0 missing, 0 extra, 0 value mismatches, 0 duplicate keys**. This is stronger than the 10 samples requested. Ten random samples, raw = curated: UK female age 3 2013–15 `80.12`; Wales female 61 2002–04 `22.26`; England female 96 1987–89 `2.77`; UK male 87 2012–14 `5.01`; England male 78 2010–12 `9.35`; Scotland male 50 1983–85 `23.31`; Scotland female 81 1982–84 `6.83`; Scotland male 14 2012–14 `63.48`; Wales male 86 1983–85 `4.17`; NI male 75 2004–06 `9.86`. |
| **04A-10c** The 86 removed rows equal the Ready series `life-expectancy-at-birth` | **PASS** | One `GET` to the live API `/indicators/life-expectancy-at-birth/observations` (HTTP 200, `store=postgres`, `count=86`, geography `K02000001`). The 86 API rows have exactly the same keys (sex, age 0, period) as the 86 UK age-0 cells in the raw workbook, with **0 value mismatches**. So the removed rows still have one owner (the Ready series) and nothing is lost. (This was an API call, not ONS, so no pause was needed.) |
| **04A-10d** Curated sha256 | **PASS** | Computed `bdc02d119e8c6c417ef8410af0d4cc805ebdad8022c254357319aac6ccbb7a19`, identical to the value you gave and to `validation_notes.md`. The connector was **not** re-run (it would overwrite the file). Repeatability across two connector runs is therefore taken from the People agent's note ("two runs give the same hash") and is **not independently re-run** here; the hash and the full raw reconciliation above are the independent evidence. |
| **04A-10e** Manifest and notes describe the change accurately | **PASS** | `manifest.yaml` (`transformations`, `revision_notes`, `caveats`) and `validation_notes.md` all say 43,430 → 43,344, 86 UK age-0 rows excluded, use `life-expectancy-at-birth` for UK age 0, nations' age 0 kept. `open_questions` is now empty. Numbers agree with what I measured. |
| **04C-11a** Raw workbook wording | **PASS** | `Table_10` row 1: "Age-specific mortality rates by sex, deaths registered 2016 to 2025, **England and Wales**". `Contents` row 15: "Age-specific mortality rates by sex, **England and Wales**". `Table_10` row 3 links `[note 5]`. `Notes` note 5: "Figures for England and Wales combined (area code K04000001) **include death of non-residents**…". Confirmed myself with `openpyxl`. |
| **04C-11b** Curated label on Table 10 | **PASS** | All **600** `Table_10` rows (10 years x 3 sexes x 20 age bands) have `K04000001` and `geography_label = "England and Wales (includes non-residents)"`. The same label is on all `K04000001` rows from `Table_1` (309) and `Table_4` (2,556), so the three tables are now consistent. |
| **04C-11c** Table 10 values unchanged | **PASS** | I compared all 600 `Table_10` rows with the raw sheet: same 600 keys, **0 value mismatches** (and the lower/upper limits match the raw cells). Five spot checks, raw → curated: 2025 All people Under 1 `4.2` → `4.2` (limits 4.0–4.3); 2025 Male 85 to 89 `117.2` → `117.2`; 2020 All people Under 1 `3.9` → `3.9`; 2016 Female 1 to 4 `0.2` → `0.2`; 2022 Male Under 1 `4.5` → `4.5`. The old file is not available, so "unchanged versus the earlier report" rests on the raw match plus the earlier report's own numbers (4.2 and 117.2 agree) and the unchanged row count (29,877). |
| **04C-11d** Manifest and notes wording | **PASS** | `grep` for "not stated" and "NOT VERIFIED" in the 04C `manifest.yaml`, `validation_notes.md` and `README.md` finds no such wording about Table 10 (the only hit is the heading "## Not verified", whose body says nothing is outstanding for Table_10). `manifest.yaml` `geography` and `caveats` now say Table_10 is England and Wales combined (K04000001), cites row 1, the Contents sheet and note 5, says the Under 1 rate equals Table_1's "England, Wales and Non-residents" infant rate, and gives the label. This matches the raw wording I read above. I re-tested the "30 year x sex rows" claim myself: `Table_10` Under 1 against `Table_1` infant mortality rate (2016–2025, 3 sexes = 30 rows) gives **0 mismatches** for "England, Wales and Non-residents", 9 for England and 28 for Wales, so the claim in the manifest is accurate. |
| **04C-11e** Curated sha256 | **PASS** | Computed `827217cb7c2b03a384008efdbedf9fe3b442bc7b38e440d15c20f10ddb175340`, identical to the value you gave and to `validation_notes.md`. The row count is unchanged at 29,877. |
| **04C-12** Cornwall and Isles of Scilly | **PASS** | Raw `Table_2` has 30 rows under code `E06000052, E06000053` ("Cornwall and Isles of Scilly", 10 years x 3 sexes), and note 9 says Isles of Scilly (`E06000053`) is grouped with Cornwall (`E06000052`) because of very small numbers of deaths. Curated has **60 rows** (30 deaths + 30 ASMR) under that single compound code and label; **0 rows** under `E06000052` or `E06000053` alone, so nothing was split. All 60 values match raw exactly (e.g. 2025 All people deaths `7,013` raw = curated). `manifest.yaml` `caveats` and `validation_notes.md` state that it is one combined area, published as one value, not split, and that 9-character-code joins must treat it specially. README line 30 repeats it. |
| **04C-8 (repeat)** Regions sum to England | **PASS** | From raw `Table_2`: the 9 English regions sum to England for **all 30 year x sex combinations (0 mismatches)**. From the curated file: the 270 regional death-count rows sum to the raw England figure for all 30 combinations; 2025 All people = `534,020` = `534,020`. |
| **04B unchanged** | **PASS** | Curated sha256 `77e0fbd5e1870857445ebe06a4e62b83c75ddf99d14ebea722d184651a55e419` = the value in the earlier QA report (146,520 rows, 146,521 lines with header). Raw workbook sha256 matches `manifest.yaml`. |
| **04D unchanged** | **PASS** | Curated sha256 `b57516a5c186fe784e99ffdd8647a7afde96ef342c80c02fddebaa8df3b06e3f` = the value in the earlier QA report (13,552 rows). Both raw workbooks match `manifest.yaml`. |

**Overall: 0 FAIL, 0 NOT VERIFIED among the requested checks.** One limit is stated honestly above: connector double-run repeatability was not re-tested (by instruction) and rests on the People agent's note.

---

## Checksums of the four curated files

The manifests hold only the **raw** workbook checksums (the `Manifest` schema has no field for the curated file). So "matches its manifest" is shown for the raw files; the curated hash is compared with the People agent's `validation_notes.md` where it records one, and with my earlier QA baseline otherwise.

| Dataset | Curated sha256 (computed today) | Rows | Raw checksum(s) match `manifest.yaml` | Curated hash agrees with |
| --- | --- | ---: | --- | --- |
| `life-expectancy-nations-ages` (04A) | `bdc02d119e8c6c417ef8410af0d4cc805ebdad8022c254357319aac6ccbb7a19` | 43,344 | Yes | `validation_notes.md` ("After") and your expected value |
| `healthy-life-expectancy-uk` (04B) | `77e0fbd5e1870857445ebe06a4e62b83c75ddf99d14ebea722d184651a55e419` | 146,520 | Yes | Earlier QA report (not recorded in manifest or notes) |
| `deaths-registered-ew` (04C) | `827217cb7c2b03a384008efdbedf9fe3b442bc7b38e440d15c20f10ddb175340` | 29,877 | Yes | `validation_notes.md` ("After") and your expected value |
| `hle-by-deprivation-ew` (04D) | `b57516a5c186fe784e99ffdd8647a7afde96ef342c80c02fddebaa8df3b06e3f` | 13,552 | Yes (both files) | Earlier QA report (not recorded in manifest or notes) |

Small suggestion (not a failure, owner People or Orchestrator): record the curated sha256 for 04B and 04D in `validation_notes.md`, as was done for 04A and 04C, so the baseline lives with the dataset.

---

## Plain-language explanation of the methods

- **What is a checksum (sha256)?** A fingerprint of a file. If even one character changes, the fingerprint changes. I computed it with Python's standard [`hashlib`](https://docs.python.org/3/library/hashlib.html) and compared it with the expected value.
- **Rebuilding the expected file (04A).** Because the old file was not saved, I rebuilt what the new file *should* contain straight from the ONS workbook using [`openpyxl`](https://openpyxl.readthedocs.io/): every age x period cell, minus the 86 UK age-0 cells. Then I matched curated rows to that list by a key (area, sex, age, period). A key match with equal values means "unchanged".
- **Reading the CSV.** With the standard [`csv.DictReader`](https://docs.python.org/3/library/csv.html), plus the `key=value; key=value` text in the `notes` column, split with plain string methods.
- **API check.** A single read-only `GET` with `curl` to the live Ready series endpoint, then compared its 86 rows to the raw cells.
- **No edits.** Scratch scripts lived in `/tmp`. No connector was run, so no curated file was overwritten.

---

## Final lists

**Ready-with-caveats candidates for cloud load** (Validation's recommendation only; the Orchestrator owns the status change, and "Ready" also needs the series to load from the cloud):

- `life-expectancy-nations-ages` (04A) — caveats: UK age 0 is held in `life-expectancy-at-birth`, so UI must read UK age 0 from that series; 2023–25 edition due 10 Dec 2026 (re-pin); OSR accreditation currency not checked on the OSR site (`04A-12`); generic registry URL.
- `healthy-life-expectancy-uk` (04B) — caveats: "official statistics in development"; December 2024 method change; Northern Ireland local-area start 2014; `65 to 69` bulletin tables not scraped (`04B-13`); generic registry URL.
- `deaths-registered-ew` (04C) — caveats: registrations, not occurrences; E&W combined includes non-residents (England + Wales does not equal E&W); Cornwall and Isles of Scilly is one combined compound-code area (UI joins must special-case `"E06000052, E06000053"`); national all-cause counts deliberately not stored (open question for the Orchestrator); generic registry URL. The earlier blocker `04C-11` is now cleared.
- `hle-by-deprivation-ew` (04D) — caveats: index vintage breaks (IMD 2015 / 2019 / 2025; WIMD 2014 / 2019 / 2025) must be marked in the UI; population-weighted SII for all 176 rows not reproduced (`04D-14`); Fingertips `90825` metadata not read (`04D-15`); generic registry URL and single `source_url`.

**Still NOT Ready:**

- Nothing is marked Ready by Validation in this re-check. All four datasets remain at "Ready with caveats" (recommendation) until the Orchestrator accepts the caveats and each series is loaded to Supabase and served from the cloud with no local-file fallback.
- Open housekeeping items that do not change the data but need an owner before any Ready status: (1) set each manifest's `notion_registry_url` to its specific registry row (still the generic database link); (2) the unverified items `04A-12`, `04B-13`, `04D-14`, `04D-15` from the earlier report; (3) the 04C open question on storing national death counts.

**Required changes from this re-check:** none. All three fixes hold.
