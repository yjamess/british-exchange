# Independent QA Report — `deaths-by-cause-ew` (People Domain 04 Health, Wave B)

**Date:** 2026-12-02  
**Role:** Validation (read-only)  
**Subject:** `data/people/deaths-by-cause-ew/` (`manifest.yaml`, `README.md`, `validation_notes.md`, `curated/observations.csv`, `raw/2026-12-02/`) and `src/people/connectors/deaths_by_cause_ew.py`  
**Source:** ONS mortality statistics via Nomis `NM_161_1` (`2013`–`2025`), cross-checked against ONS Series DR 2025 (`data/people/deaths-registered-ew/raw/2026-12-02/annualdeathregistrations2025.xlsx`), the ONS Series DR 2025 bulletin (25 Sep 2026), ONS leading-causes page (`revised 2016`), and live Nomis SDMX / API / web-table queries opened on `2026-12-02`.

Validation did not edit any manifest, raw file, curated CSV, connector, `src/`, `web/`, or Registry/Supabase state.

Detailed machine-readable check rows are in [`data/qa/people-04-health-causes-checks.csv`](people-04-health-causes-checks.csv).

---

## Summary Table of Verdicts

| Check ID | Check | Verdict | Key Finding |
| --- | --- | --- | --- |
| `DBC-1` | File integrity, SHA-256, schema, keys, units & dates | **PASS** | All 14 `raw_evidence` files + `retrieval_log.csv` + `curated/observations.csv` (`7bdb8d409c98b6d6892be52e44d87c8e9aaf46267bce33bee01935b0ace02197`, `18,252` rows) verified; 0 duplicate keys, 0 bad dates, 0 unit mixing. |
| `DBC-2` | Independent raw CSV reconciliations (`2013`–`2025`) | **PASS** | Directly from the 13 raw CSVs: `195/195` chapter sums = `28d+`; `195/195` `under28d + 28d+ = all`; `3,666/3,666` `E + W + non-res = Total`; `3,666/3,666` `E + W = E&W residents`; `18,252/18,252` raw-to-curated exact match. |
| `DBC-3` | `25+` value comparison vs Series DR 2025 & bulletin | **PASS** | `60/60` all-cause ASMRs (`Table_1`, 2016–2025) within 0.05; `600/600` chapter counts (`Table_5`) exact; `35+` leading-cause counts (`Table_4`: `LC18`, `LC30`, `LC02m`, `LC47`, `LC14`, `LC28`, `LC12`) verified; cause-specific ASMRs absent from Series DR. |
| `DBC-4` | Fresh live Nomis API calls & rendered web-table query | **PASS** | 2+ fresh explicit API CSV calls (`LC30`, `LC02m`, plus JSON `LC47`) + 5-cell rendered Nomis HTML web table (`/query/asv2htm`, 2 Dec 2026) match curated & raw values identically. |
| `DBC-5` | Suicide & self-harm rule (`LC41`) | **PASS** | Exact Nomis title `LC41 Suicide and injury/poisoning of undetermined intent`; SDMX proves `X60–X84 + Y10–Y34` all ages (not ONS suicide definition); 0 method-of-death rows; min count = `48` so `<20` rule suppresses 0 rows. |
| `DBC-6` | `559` `missing` rows & zero-value check | **PASS** | All `559` `missing` rows are empty ASMR cells matching raw `OBS_STATUS=Q` (`378` with 0 deaths, `87` with 1, `94` with 2); none written as `0`; all `499` `0.0` rows are published death counts (`OBS_STATUS=A`). |
| `DBC-7` | COVID-19 (`LC47`) ICD-10 definition & `2020`–`2025` curve | **FAIL** | 2020–2025 counts/ASMR curve is genuine (not a parse error), **but** curated `notes` & `manifest.yaml` cite incomplete `U07.1, U07.2` pointer: live Nomis SDMX + counts prove `LC47` = **`U07.1, U07.2, U10.9, U12.9`** (includes vaccine adverse effects `U12.9`, differing from Series DR `Table_4` `U07.1, U07.2, U10.9`). |
| `DBC-8` | `2025` final vs provisional status | **PASS** | Nomis `2025` has no release stamp in `overview.json`, but matches Sep 2026 **final** Series DR 2025 (`905.04`/`1010.05` vs `905`/`1010.1`, not May 2026 provisional `906.9`/`1008.7`) and Nomis `CL_161_1_CAUSE_OF_DEATH` states national latest year uses final underlying cause; `observation_status=final` is right. |
| `DBC-9` | Residents-only E&W exclusion & `K04000001` label consistency | **PASS** | Raw `2092957703` (`England and Wales`, residents only) and `2092957716` (`Resident outside England and Wales`) are absent from curated CSV; `K04000001` uses `England and Wales (includes non-residents)`, matching `deaths-registered-ew` (`Table_1`/`Table_4`). |
| `DBC-10` | Statistical contract, units, small numbers & manifest caveats | **WARN** | All 5 statistical safeguards & units pass, **but** `manifest.yaml`, `validation_notes.md` and connector comments falsely state Nomis publishes no `MEASURE=2` values for cause `98` (`under28d`) when `78` E/W neonatal mortality rate cells per 1,000 live births (`OBS_STATUS=A`) exist and are excluded for unit safety; also `deaths_by_cause_ew.py` sets `notion_registry_url=""`. |

---

## Check-by-Check Evidence

### 1. Integrity (`DBC-1` — **PASS**)

- **Method:** Independent Python script (`hashlib.sha256`, `csv.DictReader`, `yaml.safe_load`) run on `2026-12-02` without importing `people.connectors.*`.
- **Raw files (`14` entries in `manifest.yaml` `raw_evidence` + `raw/2026-12-02/retrieval_log.csv`):**
  - `nm_161_1_2013.csv` (`576,381` B): `af27e8a14a987352084e45b6c57686e8a94446ee5d0f5dd0236cc465bff63f2c` — matches `manifest.yaml` and `retrieval_log.csv`.
  - `nm_161_1_2014.csv` (`576,363` B): `5f4629c276b33779fbe00d86d297d02be9a026e97eb3fae079b3184e45591e0d` — match.
  - `nm_161_1_2015.csv` (`576,356` B): `bb5b15b8a67ed30c6f24ae3189840c99dd74a65418b3b0263596a2ad2f1b1d87` — match.
  - `nm_161_1_2016.csv` (`576,392` B): `36bc90ed0ad59d2abbe379ea8978d0b94fc7bebdaca0664b6a5742258bc57940` — match.
  - `nm_161_1_2017.csv` (`576,450` B): `de3a2e0ac878e9d0eb6f7d6da09991b898203741af151d82606a1c3957baec5f` — match.
  - `nm_161_1_2018.csv` (`576,388` B): `4469d03d297434f01b6a5b18fd167aaaf4d466ba74f03ad9ceb4b062408ce082` — match.
  - `nm_161_1_2019.csv` (`576,402` B): `b41312de61fc9a95c105656d4cf52bec568a082638bf34ca0c70b090a85059fb` — match.
  - `nm_161_1_2020.csv` (`576,253` B): `51339ec932873293ac92a74ec435f53309b6bf3fffa570287dc298cd85f6544c` — match.
  - `nm_161_1_2021.csv` (`576,351` B): `cf967302e4317a76c04416c6969dfc953341e5b02dbb62dba667aa09ff259833` — match.
  - `nm_161_1_2022.csv` (`576,390` B): `6ee5b818522b1637d7d67fbb04052627b6f9fe5f0f73dce0571c1d9b2499da27` — match.
  - `nm_161_1_2023.csv` (`576,391` B): `c9438f960aa7ca700780d8259c1fcc6a0241aeddbfc1dfb67e047d4ff57af3c4` — match.
  - `nm_161_1_2024.csv` (`576,353` B): `926124340980046ba28ef0581944ac36e11eedca32cb804aaeb5a343a4012f5b` — match.
  - `nm_161_1_2025.csv` (`576,385` B): `8741081fd4cd700f92aeb0edd3b8c8c02ee94f95e580765046662c8652723d8b` — match.
  - `ons_leading_causes_revised2016.html` (`60,595` B): `0c8a2e8cbdc8d030c82d235c31bddc1fac673756545709dd9118f77068bdad11` — match.
- **Curated CSV (`curated/observations.csv`):**
  - Recomputed SHA-256: `7bdb8d409c98b6d6892be52e44d87c8e9aaf46267bce33bee01935b0ace02197` (`8,499,147` B; matches `README.md`, `validation_notes.md`, and prompt; `manifest.yaml` `Manifest` schema does not store a curated checksum field).
  - Exact 10-column header: `indicator_id,period_start,period_end,geography_code,geography_label,value,unit,observation_status,source_version,notes`.
  - Row count: **`18,252`** (`final`: `17,693`; `missing`: `559`; `suppressed`: `0`).
  - Units cleanly separated across the two measures: `deaths (registered)` (`10,998` rows) and `per 100,000 population (ESP2013 age-standardised)` (`7,254` rows); `0` unit mixing.
  - Dates: all `18,252` rows follow `YYYY-01-01` to `YYYY-12-31` (`2013`–`2025`) with identical start/end year (`0` invalid dates).
  - Unique keys `(geography_code, period_start, sex, cause_code, series, unit)`: `18,252` unique keys (`0` duplicates); `0` malformed floats; `0` missing/empty value mismatches; `0` malformed/duplicate `notes` keys.

---

### 2. Independent Raw CSV Reconciliation (`DBC-2` — **PASS**)

- **Method:** Read all `13` raw files (`raw/2026-12-02/nm_161_1_2013.csv` … `nm_161_1_2025.csv`, `36,660` total raw rows across `5` geographies × `94` causes × `3` sexes × `2` measures × `13` years) directly with `csv.DictReader`.
- **Chapter sum identity (`20` chapters `1–18, 20, 22` == `99` `All causes, aged 28 days and over`):**
  - Tested **`195` combinations** (`13` years × `5` raw geographies × `3` sexes) → **`0` failures**.
  - Example (`2025`, `Total mortality`, `Total`): sum of 20 chapters = `569,205` == cause `99` (`569,205`).
- **Neonatal identity (`98` `Aged under 28 days - cause unclassified` + `99` `28d+` == `0` `All causes, all ages`):**
  - Tested **`195` combinations** → **`0` failures**.
  - Example (`2025`, `Total mortality`, `Total`): `1,783 + 569,205 = 570,988` == cause `0` (`570,988`).
- **Geography additive identities:**
  - `England (2092957699) + Wales (2092957700) + Resident outside England and Wales (2092957716) == Total mortality (2092957715)`: tested **`3,666` combinations** (`13` years × `94` causes × `3` sexes) → **`0` failures**. Example (`2025`, `all causes`, `Total`): `534,020 + 35,767 + 1,201 = 570,988`.
  - `England + Wales == Nomis England and Wales residents-only (2092957703)`: tested **`3,666` combinations** → **`0` failures**. Example (`2025`, `all causes`, `Total`): `534,020 + 35,767 = 569,787`.
- **Full raw-to-curated cell check:** Rebuilding expected keys directly from raw (excluding `2092957703`, `2092957716`, `MEASURE=2` on `2092957715`, and `MEASURE=2` on cause `98`) reconciled all **`18,252 / 18,252`** curated rows with `0` missing/extra keys, `0` value/status mismatches, and `0` `flag_u` mismatches (`642` `<20`-death ASMR rows).
- **Important finding on Cause `98` (`MEASURE=2`):** Raw files actually contain `117` non-empty `OBS_STATUS=A` cells (`78` England/Wales) under `CAUSE_OF_DEATH=98, MEASURE=2` (e.g., 2025 England `3.00`, Wales `3.04`). Cross-check against Series DR 2025 `Table_1` col 11 (`Neonatal mortality rate per 1,000 live births`: 2025 Eng `3`, Wal `3.1`; 2024 Eng `3.09` vs `3.1`, Wal `2.51` vs `2.6`; 2021 Eng `2.94` vs `2.9`, Wal `2.92` vs `2.8`) proves these are **neonatal mortality rates per 1,000 live births**, NOT ESP2013 ASMRs. Excluding them is essential to avoid unit mixing, though the manifest/notes prose claiming Nomis publishes no values there is wrong (addressed in `DBC-10`).

---

### 3. Value Comparisons vs Series DR 2025 & Bulletin (`DBC-3` — **PASS**)

- **Sources opened (`2026-12-02`):**
  - `data/people/deaths-registered-ew/raw/2026-12-02/annualdeathregistrations2025.xlsx` (`Table_1`, `Table_4`, `Table_5`, `Notes`).
  - Live ONS bulletin: `https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/deaths/bulletins/deathsregistrationsummarystatistics/2025` (released `25 September 2026`).
  - Live Nomis age `<1` query (`https://www.nomisweb.co.uk/api/v01/dataset/NM_161_1.data.csv?geography=2092957715,2092957699,2092957700&cause_of_death=999310,999312,999326,999328,999345&gender=0,1,2&age=0,1&measure=1&measures=20100&time=2020..2025`) to verify `Table_4`'s `"All ages (excluding under 1)"` scope difference.
- **Note on cause-specific ASMRs:** Series DR 2025 (`annualdeathregistrations2025.xlsx`) and its bulletin publish ASMRs **only for all causes** (`Table_1`, `Table_2`, `Figure 3`); `Table_4` and `Table_5` publish death counts (and `%` of deaths) only. Cause-specific ASMRs could therefore not be sourced from Series DR 2025 and were independently checked against live Nomis API responses in `DBC-4`.
- **Summary totals across Series DR 2025:**
  - `Table_1` all-cause ASMR (`2016`–`2025`, England & Wales, `3` sexes = **`60` pairs**): **`60 / 60`** match within `0.05` (Series DR rounds to 1 d.p., Nomis gives 2 d.p.). Across `2013`–`2015`, 17/18 match within `0.05`, while `2014 Wales male` differs by `0.15` (`1201.25` vs `1201.1`) because Nomis last updated 2014 in `2016` (pre-2021-Census MYE rebasing).
  - `Table_1` all-cause deaths (`2013`–`2025`, `E&W incl. non-residents`, `England`, `Wales`, `3` sexes = `117` pairs): `108` identical; `9` differ by `1`–`2` with exact offsetting signs between England and Wales (`2023` Eng `−1`/Wal `+1` all & female; `2014` Eng `−2`/Wal `+2` all & male; `2013` Eng `−2`) and `0` difference on `K04000001`.
  - `Table_5` ICD-10 chapters (`2016`–`2025`, `K04000001`, `All places`, `20` chapters × `3` sexes = **`600` pairs**, plus `20` `under28d` pairs): **`600 / 600`** + **`20 / 20`** exact integer match (`0` differences).

**Individual comparison sample (`40` explicit pairs across ASMRs and counts, both sexes, multiple years & causes):**

| Series / Cause | Year | Geography | Sex | Curated (`deaths-by-cause-ew`) | Series DR 2025 / Bulletin | Notes / Match |
| --- | --- | --- | --- | ---: | ---: | --- |
| All causes ASMR | 2025 | England | all | `905.04` | `905` (`Table_1` & bulletin) | Exact within 0.1 d.p. rounding |
| All causes ASMR | 2025 | England | male | `1065.24` | `1065.2` (`Table_1`) | Exact within rounding |
| All causes ASMR | 2025 | England | female | `773.82` | `773.8` (`Table_1`) | Exact within rounding |
| All causes ASMR | 2025 | Wales | all | `1010.05` | `1010.1` (`Table_1`) | Exact within rounding |
| All causes ASMR | 2025 | Wales | male | `1168.1` | `1168.1` (`Table_1`) | Exact |
| All causes ASMR | 2025 | Wales | female | `878.18` | `878.2` (`Table_1`) | Exact within rounding |
| All causes ASMR | 2024 | England | all | `927.51` | `927.5` (`Table_1`) | Exact within rounding |
| All causes ASMR | 2024 | Wales | all | `1017.85` | `1017.9` (`Table_1`) | Exact within rounding |
| All causes ASMR | 2020 | England | all | `1070.98` | `1071` (`Table_1`) | Exact within rounding |
| All causes ASMR | 2020 | Wales | all | `1145.67` | `1145.7` (`Table_1`) | Exact within rounding |
| All causes ASMR | 2016 | England | all | `985.32` | `985.3` (`Table_1`) | Exact within rounding |
| All causes ASMR | 2016 | Wales | all | `1089.38` | `1089.4` (`Table_1`) | Exact within rounding |
| `LC18` Dementia & Alzheimer's | 2025 | `K04000001` | all | `72,272` | `72,272` (`Table_4` & bulletin) | Exact |
| `LC18` Dementia & Alzheimer's | 2025 | `K04000001` | male | `26,398` | `26,398` (`Table_4`) | Exact |
| `LC18` Dementia & Alzheimer's | 2025 | `K04000001` | female | `45,874` | `45,874` (`Table_4`) | Exact |
| `LC18` Dementia & Alzheimer's | 2025 | England | all | `68,087` | `68,087` (`Table_4`) | Exact |
| `LC18` Dementia & Alzheimer's | 2025 | Wales | all | `4,162` | `4,162` (`Table_4`) | Exact |
| `LC18` Dementia & Alzheimer's | 2024 | `K04000001` | all | `68,273` | `68,273` (`Table_4`) | Exact |
| `LC18` Dementia & Alzheimer's | 2020 | `K04000001` | all | `70,047` | `70,047` (`Table_4`) | Exact |
| `LC30` Ischaemic heart diseases | 2025 | `K04000001` | all | `52,639` | `52,639` (`Table_4`) | Exact |
| `LC30` Ischaemic heart diseases | 2025 | `K04000001` | male | `35,481` | `35,481` (`Table_4`) | Exact |
| `LC30` Ischaemic heart diseases | 2025 | `K04000001` | female | `17,158` | `17,158` (`Table_4`) | Exact |
| `LC30` Ischaemic heart diseases | 2025 | England | male | `32,929` | `32,929` (`Table_4`) | Exact |
| `LC30` Ischaemic heart diseases | 2025 | Wales | female | `1,144` | `1,144` (`Table_4`) | Exact |
| `LC02m` Lung cancer | 2025 | `K04000001` | all | `27,471` | `27,471` (`Table_4`) | Exact |
| `LC02m` Lung cancer | 2025 | `K04000001` | male | `14,315` | `14,315` (`Table_4`) | Exact |
| `LC02m` Lung cancer | 2025 | `K04000001` | female | `13,156` | `13,156` (`Table_4`) | Exact |
| `LC02m` Lung cancer | 2024 | England | all | `26,023` | `26,023` (`Table_4`) | Exact |
| `LC02m` Lung cancer | 2025 | Wales | all | `1,787` | `1,787` (`Table_4`) | Exact |
| `LC14` Chronic lower respiratory | 2025 | `K04000001` | all | `30,421` | `30,420` (`Table_4`) | `+1` age `<1` (`Table_4` excludes `<1`) |
| `LC14` Chronic lower respiratory | 2025 | England | male | `14,118` | `14,118` (`Table_4`) | Exact |
| `LC14` Chronic lower respiratory | 2025 | Wales | female | `1,105` | `1,105` (`Table_4`) | Exact |
| `LC28` Influenza and pneumonia | 2025 | `K04000001` | male | `12,003` | `11,997` (`Table_4`) | `+6` age `<1` (`Table_4` excludes `<1`) |
| `LC28` Influenza and pneumonia | 2025 | Wales | all | `1,515` | `1,515` (`Table_4`) | Exact |
| `LC12` Cerebrovascular diseases | 2025 | Wales | all | `1,814` | `1,814` (`Table_4`) | Exact |
| `LC47` COVID-19 | 2020 | `K04000001` | all | `73,766` | `73,766` (`Table_4`) | Exact (`U10.9=0`, `U12.9=0`, `<1=0`) |
| `LC47` COVID-19 | 2021 | `K04000001` | all | `67,369` | `67,348` (`Table_4`) | `+19` (`U12.9`) + `2` (`<1`) (see `DBC-7`) |
| `LC47` COVID-19 | 2022 | `K04000001` | all | `22,484` | `22,445` (`Table_4`) | `+30` (`U12.9`) + `9` (`<1`) (see `DBC-7`) |
| `chapter-X` Respiratory diseases | 2025 | `K04000001` | all | `69,613` | `69,613` (`Table_5`) | Exact |
| `chapter-XXII` Special purposes | 2025 | `K04000001` | all | `3,095` | `3,095` (`Table_5`) | Exact (`3,094` `LC47` + `1` `U04.9`) |

---

### 4. Fresh Live Nomis API & Rendered Web Table (`DBC-4` — **PASS**)

- **Live API CSV calls (explicit single-cell parameters, distinct from connector's 5-geo/94-cause bulk URL, fetched `2026-12-02`):**
  1. `https://www.nomisweb.co.uk/api/v01/dataset/NM_161_1.data.csv?geography=2092957699&cause_of_death=999328&gender=1&age=0&measure=1,2&measures=20100&time=2025`:
     - `LC30` Ischaemic heart diseases, England, 2025, Male: Deaths = **`32,929`**, ASMR = **`126.02`**. Curated CSV: `32929.0`, `126.02` (**exact match**).
  2. `https://www.nomisweb.co.uk/api/v01/dataset/NM_161_1.data.csv?geography=2092957700&cause_of_death=999213&gender=2&age=0&measure=1,2&measures=20100&time=2024`:
     - `LC02m` Malignant neoplasm of trachea, bronchus and lung, Wales, 2024, Female: Deaths = **`834`**, ASMR = **`43.69`**. Curated CSV: `834.0`, `43.69` (**exact match**).
  3. Additional JSON check (`.../NM_161_1.data.json?geography=2092957699&cause_of_death=999345&gender=0&age=0&measure=1,2&measures=20100&time=2020`):
     - `LC47` COVID-19, England, 2020, Total: Deaths = **`69,299`**, ASMR = **`128.77`**. Curated CSV: `69299.0`, `128.77` (**exact match**).
- **Rendered Nomis web-table query (`https://www.nomisweb.co.uk/query/asv2htm`, opened in Cursor browser on `2026-12-02`):**
  - Constructed via `summary.asp?mode=construct&version=0&dataset=161` → `stdListComponent.asp?menuopt=12&subcomp=100` (`countries = All`) → `submit.asp?forward=yes&menuopt=201&subcomp=` → `View data in your web browser` (`/query/asv2htm`).
  - Rendered HTML table (`ONS Crown Copyright Reserved [from Nomis on 2 December 2026]`, `A00-R99,U00-Y89 All causes, all ages`, `Gender: Total`, `Age: total (all ages)`, `measure: Deaths`, `2025`):
    - `Total mortality`: **`570,988`** (curated `K04000001`: `570988.0`) — **exact match**.
    - `England`: **`534,020`** (curated `E92000001`: `534020.0`) — **exact match**.
    - `Wales`: **`35,767`** (curated `W92000004`: `35767.0`) — **exact match**.
    - `England and Wales` (residents-only): **`569,787`** (raw `2092957703`: `569787`, excluded from curated) — **exact match**.
    - `Resident outside England and Wales`: **`1,201`** (raw `2092957716`: `1201`, excluded from curated) — **exact match**.

---

### 5. Suicide & Self-Harm Rule (`DBC-5` — **PASS**)

- **Exact Nomis title (`999339`):** `LC41 Suicide and injury/poisoning of undetermined intent` (verified in raw CSVs, curated `notes`, and live SDMX `https://www.nomisweb.co.uk/api/v01/dataset/NM_161_1/cause_of_death/999339TYPE1006/def.sdmx.xml`).
- **Definition verified (`ons_leading_causes_revised2016.html` + Nomis SDMX `999339TYPE1006`):**
  - `ons_leading_causes_revised2016.html` lists `X60–X84, Y10–Y34` (`Suicide and injury/poisoning of undetermined intent`).
  - Nomis SDMX `999339TYPE1006/def.sdmx.xml` confirms `ChildCount=2`: block `2550` (`X60-X84 Intentional self-harm`) and block `2570` (`Y10-Y34 Event of undetermined intent`), queried at `age=0` (all ages combined).
  - It is **not** the ONS National Statistics suicide definition (`X60–X84, Y87.0` age `10+`; `Y10–Y34, Y87.2` age `15+`). Every `LC41` row carries `suicide_definition=not applied: X60-X84, Y10-Y34 all ages (not the ONS National Statistics definition)`.
- **Method-of-death exclusion:** Inspected all `94` unique `CAUSE_OF_DEATH` codes across all `13` raw CSVs and `curated/observations.csv` (`0`, `98`, `99`, `20` chapters, `71` `LC*` groups): `0` single ICD-10 codes (`X60–X84`, `Y10–Y34`) or sub-blocks (`2550`, `2570`) exist; `LC01a-f` are verified non-intentional accidents only.
- **No-rate-under-20 rule & smallest count:** Minimum `LC41` death count across all stored geographies (`E92000001`, `W92000004`, `K04000001`), years (`2013`–`2025`), and sexes is **`48`** (`W92000004`, `2014`, `female`, ASMR `3.09`), followed by `57` (`2016` Wales female) and `60` (`2020` Wales female). Because every national cell has `>= 48` deaths (`>= 20`), `SUPPRESS_RATE_UNDER = {"LC41": 20}` triggers on `0` cells (`suppressed = 0`). Samaritans helpline (`116 123`) is documented in `manifest.yaml` and `README.md`.

---

### 6. `559` `missing` Rows and Zeros (`DBC-6` — **PASS**)

- **Missing rows:** Exactly `559` curated rows have `observation_status = "missing"`.
  - All `559` are ASMR rows (`per 100,000 population (ESP2013 age-standardised)`), all `559` have empty `value` (`""`, none written as `0`), and all `559` carry `gap=publisher_status=Q (These figures are missing)`.
  - Cross-matched 1-to-1 with raw CSVs: every one corresponds to raw `OBS_STATUS = "Q"` and raw `OBS_VALUE = ""`.
  - Underlying death counts for those `559` cells: **`378`** have `0` deaths, **`87`** have `1` death, and **`94`** have `2` deaths (`max = 2`).
- **Zeros:** All `499` rows with `value = 0.0` are published death counts (`unit = "deaths (registered)"`, `observation_status = "final"`), matching raw `OBS_VALUE = "0"` and `OBS_STATUS = "A"`. Zero missing ASMR cells are written as `0`.
- **No uniform `<10` rate threshold on Nomis:** `412` ASMR cells with `1–9` deaths carry published values (and all `642` ASMR cells with `<20` deaths — range `3–19` — carry `flag_u=u`, while non-flagged ASMRs have minimum `20` deaths).

---

### 7. COVID-19 (`LC47`) Definition & `2020`–`2025` Pattern (`DBC-7` — **FAIL**)

- **2020–2025 trajectory (`PASS` on values):** `2013`–`2019` are `0` deaths everywhere (`LC47` and `chapter-XXII`). From `2020`–`2025`, `K04000001` all-sex counts show `73,766` (`2020`) → `67,369` (`2021`) → `22,484` (`2022`) → `11,847` (`2023`) → `6,634` (`2024`) → `3,094` (`2025`); England ASMRs follow `128.77 → 116.69 → 37.96 → 19.45 → 10.58 → 4.79` (`Wales: 132.03 → 109.14 → 39.69 → 23.22 → 13.09 → 6.82`), matching a genuine pandemic curve and live Nomis data.
- **What ONS leading-causes page says:** `ons_leading_causes_revised2016.html` (last updated `12 October 2017`) predates COVID-19 and contains **no `LC47` or `U07` entry**.
- **Why `"U07.1, U07.2"` in curated `notes` is NOT correct (`FAIL`):**
  - Curated `notes` on every `LC47` row write `icd10=not stated on the ONS list (ONS COVID-19 definition: U07.1, U07.2)`, and `manifest.yaml` `open_questions` asks whether `U09.9` or `U10.9` is included.
  - **Live Nomis SDMX definition (`https://www.nomisweb.co.uk/api/v01/dataset/NM_161_1/cause_of_death/999345TYPE1006/def.sdmx.xml`, opened `2026-12-02`)** explicitly defines `LC47` (`999345`) with `ChildCount=4`:
    1. `127001`: `U07.1 COVID-19, virus identified`
    2. `127002`: `U07.2 COVID-19, virus not identified`
    3. `128009`: `U10.9 COVID-19 Multisystem inflammatory syndrome associated with COVID-19`
    4. `129009`: `U12.9 COVID-19 vaccines causing adverse effects in therapeutic use unspecified` (`U09.9` is not present in `NM_161_1`).
  - **Arithmetically verified** against live Nomis counts (`2020`–`2025`, `Total mortality`):
    - `2020`: `69,762 + 4,004 + 0 + 0 = 73,766` (== `LC47`)
    - `2021`: `67,202 + 147 + 1 + 19 = 67,369` (== `LC47`)
    - `2022`: `22,440 + 9 + 5 + 30 = 22,484` (== `LC47`)
    - `2023`: `11,841 + 0 + 1 + 5 = 11,847` (== `LC47`)
    - `2024`: `6,629 + 1 + 3 + 1 = 6,634` (== `LC47`)
    - `2025`: `3,090 + 0 + 0 + 4 = 3,094` (== `LC47`; `chapter-XXII` also includes `1` `U04.9` SARS death → `3,095`).
  - Furthermore, **ONS Series DR 2025 `Table_4` and `Notes` note 21** define COVID-19 as **`U07.1, U07.2, U10.9`** (excluding `U12.9`!). This explains why Nomis `LC47` exceeds Series DR `Table_4` by `+21` in `2021` (`19` `U12.9` + `2` under-1 deaths) and `+39` in `2022` (`30` `U12.9` + `9` under-1 deaths). Curated `notes` must not cite `U07.1, U07.2` alone.

---

### 8. `2025` Final vs Provisional Status (`DBC-8` — **PASS**)

- **Nomis metadata (`https://www.nomisweb.co.uk/api/v01/dataset/NM_161_1.overview.json` & `https://www.nomisweb.co.uk/datasets/mortsa`, opened `2026-12-02`):** `lastupdated = "2025-10-09 09:30:00"`, and `2025` lacks a `revisions` timestamp in the `date` dimension; `OBS_STATUS` is `A` (not provisional).
- **Three independent confirmations that `2025` in Nomis is FINAL:**
  1. **Nomis cause-list metadata (`https://www.nomisweb.co.uk/api/v01/dataset/NM_161_1/cause_of_death/def.sdmx.xml`):** Explicitly states `"For the latest year, data are presented by final underlying cause of death"` (national/regional level).
  2. **Final Sep 2026 vs Provisional May 2026 ONS releases:** ONS's provisional May 2026 release (`27 May 2026`) gave provisional 2025 ASMRs of `906.9` (England) and `1,008.7` (Wales); ONS's **final** Series DR 2025 (`25 Sep 2026`) gives `905` (`905.0`) and `1,010.1`. Nomis `2025` holds `905.04` (England) and `1,010.05` (Wales) — matching the **final September 2026** figures.
  3. **Cause-level match:** All `60 / 60` `2025` ICD-10 chapter counts (`20` chapters × `3` sexes) match final Series DR 2025 `Table_5` with `0` differences (`e.g., chapter-IX 133,527; chapter-II 152,979; chapter-X 69,613`), and `Table_4` leading causes match exactly (`LC18` `72,272`; `LC30` `52,639`; `LC02m` `27,471`).
- **Conclusion:** `observation_status = "final"` is accurate (though the `manifest.yaml` `open_questions` item asking Validation to confirm `2025` final cause split is now resolved and can be retired).

---

### 9. Residents-Only E&W & Geography Label Consistency (`DBC-9` — **PASS**)

- **Exclusion verified:** In `curated/observations.csv`, `geography_code` contains only `E92000001` (`7,293` rows), `W92000004` (`7,293` rows), and `K04000001` (`3,666` rows). Neither raw `2092957703` (`England and Wales`, residents only, e.g., `569,787` in 2025) nor `2092957716` (`Resident outside England and Wales`, `J99000001`, `1,201` in 2025) is present.
- **Nomis UI warning verified:** Nomis's live geography query screen (`stdListComponent.asp`, opened `2026-12-02`) confirms `"Selecting the country 'England and Wales' will summarise deaths within England and Wales to individuals who were also resident in England and Wales... To look at all registered deaths, select 'Total mortality'"`.
- **Cross-indicator consistency with `deaths-registered-ew`:** In `deaths-by-cause-ew`, all `3,666` `K04000001` rows use exact label `England and Wales (includes non-residents)`, matching `deaths-registered-ew` (`Table_1`/`Table_4`, `3,465` rows, and fixed in Wave A close-out for `Table_10`). Zero ambiguity.

---

### 10. Statistical Rules, Units & Manifest Caveats (`DBC-10` — **WARN**)

- **Verified statistical safeguards (`PASS`):**
  - *Registrations, not occurrences:* All `18,252` rows carry `basis=registration, underlying cause` and `YYYY-01-01`–`YYYY-12-31`; `manifest.yaml` and `README.md` warn against joining to occurrence data.
  - *Nations never summed:* Only `K04000001` (directly from Nomis `Total mortality`), `E92000001`, and `W92000004` stored; Scotland/NI absent; caveats forbid summing England and Wales.
  - *Units & ESP2013 labelled:* Every count row uses `deaths (registered)` and every ASMR row uses `per 100,000 population (ESP2013 age-standardised)`.
  - *Small-number handling:* `642` ASMR rows with `3–19` deaths carry `flag_u=u`; `559` missing ASMR cells (`0–2` deaths) have empty value and `observation_status=missing`.
  - *All 70 non-COVID `LC*` ICD-10 ranges* in `LC_ICD10` match `ons_leading_causes_revised2016.html` verbatim (`0` mismatches; `LC03` and `LC38` Nomis title quirks documented).
- **Documentation & connector issues (`WARN`):**
  1. **Factually wrong Cause `98` `MEASURE=2` claim:** `manifest.yaml` (line 141), `validation_notes.md` (line 44), and `deaths_by_cause_ew.py` (line 275) state `"ASMR for neonatal deaths (cause 98) is never published, so no rows"` / `"Nomis publishes no ASMR here at all"`. In reality, the raw CSVs hold `78` England/Wales published rows (`OBS_STATUS=A`) under `CAUSE_OF_DEATH=98, MEASURE=2`, which are **neonatal mortality rates per 1,000 live births** (verified against Series DR `Table_1` col 11). Excluding them is essential to avoid mixing units, so the text must state that Nomis publishes a neonatal rate per 1,000 live births under `MEASURE=2` for cause `98` and it is excluded as non-ESP2013.
  2. **Connector `notion_registry_url` regression risk:** `manifest.yaml` (line 222) specifies `https://app.notion.com/p/42a65471768581919276fcc81725524d`, whereas `src/people/connectors/deaths_by_cause_ew.py` (line 609) still writes `notion_registry_url=""`. Re-running the connector will blank out `manifest.yaml`'s link unless updated in code.

---

## Ready Status Recommendation

**Recommendation: Not Ready**

All underlying numerical observations match ONS/Nomis accurately, and no recalculation or data change is needed (subject to owner confirmation on keeping Nomis's published `LC47`). However, the dataset should **not** be marked Ready or loaded to Postgres/Supabase while curated `notes` on `LC47` rows embed an incomplete ICD-10 definition (`U07.1, U07.2` instead of `U07.1, U07.2, U10.9, U12.9`) and while `manifest.yaml` / `validation_notes.md` state that cause `98` `MEASURE=2` is never published.

### Required Fixes for the People Agent

1. **Fix `LC47` COVID-19 ICD-10 definition (`DBC-7`):**
   - In `src/people/connectors/deaths_by_cause_ew.py` (`LC_ICD10["LC47"]`, `OPEN_QUESTIONS`, and `caveats`), replace `"not stated on the ONS list (ONS COVID-19 definition: U07.1, U07.2)"` with the verified Nomis SDMX `999345TYPE1006` definition **`"U07.1, U07.2, U10.9, U12.9 (Nomis LC47; not on 2017 ONS list; includes vaccine adverse effects U12.9 unlike Series DR Table_4 U07.1, U07.2, U10.9)"`**, retire the resolved `LC47` and `2025` final-cause open questions (noting `CL_161_1_CAUSE_OF_DEATH` + Sep 2026 Series DR match), and document the `U12.9` + `<1` reconciliation against Series DR `Table_4`.
2. **Fix Cause `98` (`under28d`) `MEASURE=2` explanation (`DBC-10`):**
   - In `src/people/connectors/deaths_by_cause_ew.py` (line 275 comment and `build_manifest` `transformations`), `manifest.yaml`, and `validation_notes.md`, state accurately that Nomis publishes **neonatal mortality rates per 1,000 live births** (`78` England/Wales cells, `OBS_STATUS=A`) under `CAUSE_OF_DEATH=98, MEASURE=2`, and they are excluded because they are not ESP2013 age-standardised rates.
3. **Preserve `notion_registry_url` in connector (`DBC-10`):**
   - Set `notion_registry_url="https://app.notion.com/p/42a65471768581919276fcc81725524d"` in `src/people/connectors/deaths_by_cause_ew.py` (`build_manifest`), re-run `cd src && uv run python -m people.connectors.deaths_by_cause_ew` to regenerate `curated/observations.csv` and `manifest.yaml`, and update `validation_notes.md` / `README.md` with the updated CSV SHA-256.

---

## Re-check after fixes

**Date:** 2026-12-02 (after the People agent applied the three required fixes and re-ran the connector). Targeted re-check only; Validation did not run the connector and changed no data, manifest, code, status, Postgres or Supabase.

| # | Re-check | Verdict | Evidence |
| --- | --- | --- | --- |
| R1 | New curated CSV: SHA-256, row count, only LC47 `icd10=` text changed | **PASS** | SHA-256 `9fa921174b81866231ac93797d21352cde887db85b404458305394b159d4eecc` (matches the hand-off), 18,252 rows. Validation did not save the old file, so the fallback was used: all 18,252 rows reconcile to the raw per-year CSVs on value and status (0 mismatches; 18,252 unique raw keys used). Statuses `final` 17,693 / `missing` 559; units unchanged (10,998 deaths, 7,254 ESP2013 ASMR); geographies and labels unchanged; 0 duplicate keys; 0 bad dates. LC47 rows: 195, all with `icd10=U07.1, U07.2, U10.9, U12.9`. LC47 spot values unchanged: E&W 2020 `73,766`, 2025 `3,094`; England 2020 `69,299`, ASMR `128.77`; Wales 2020 `4,382`, ASMR `132.03`. Because every value, status, geography and unit still matches raw, the only possible change is note text, and that is the LC47 `icd10=` text. |
| R2 | 14 raw hashes in the manifest equal the files on disk | **PASS** | 14/14 match; `retrieval_log.csv` rows also 0 mismatches. |
| R3 | LC47 wording; no stale text | **PASS** | Manifest caveats, `validation_notes.md` (line 40), `README.md` (line 46), connector docstring (line 38), `LC_ICD10["LC47"]` (line 208) and `build_manifest` caveats all say `U07.1, U07.2, U10.9, U12.9` and explain that Series DR Table_4 omits `U12.9` (examples 2021: 67,369 v 67,348; 2022: 22,484 v 22,445; remainder = deaths under 1 year). Search for `U09`, `U07.1, U07.2` alone and `never published` finds none in the four files and the connector. |
| R4 | Cause 98 `MEASURE=2` wording | **PASS** | Manifest `transformations` (lines 141-145), `validation_notes.md` (line 42) and the connector comment (lines 274-280) now say Nomis does publish it (`OBS_STATUS=A`; 117 cells, 78 for E&W), that it is the neonatal mortality rate per 1,000 live births (matches Series DR Table_1 col 11), and that it is excluded on purpose to avoid mixing units. |
| R5 | `notion_registry_url` | **PASS** | Manifest line 230 = `https://app.notion.com/p/42a65471768581919276fcc81725524d`; connector `NOTION_REGISTRY_URL` (line 67) is passed to `build_manifest()` (line 628), so a re-run keeps it. Connector not run by Validation. |
| R6 | `open_questions` hold only open items | **WARN** | Four entries. Entries 1-3 (depth, suicide definition, residents-only E&W) are now worded as orchestrator decisions ("orchestrator decision 2026-12-02") but still sit in the `open_questions` list; the manifest schema has no `decisions` field. Only entry 4 (LC03/LC38 title differences) is a note, not a question. The LC47 and 2025-final questions were correctly retired. Not blocking; the UI must treat entries 1-3 as decisions. |
| R7 | DBC-1 and DBC-2 re-run on the new curated CSV | **PASS** | Header exact; 18,252 rows; 0 dup keys; 0 bad dates; no unit mixing. On the curated CSV itself: 117 combinations (3 stored geographies x 13 years x 3 sexes) where the 20 chapters sum to `28d+` and `under28d + 28d+ = all` → 0 failures. Raw-side identities (195, 195, 3,666, 3,666) are unchanged because no raw file changed (R2). |

**Minor leftovers (not blocking):** `validation_notes.md` still carries the builder's original check log with two superseded sentences (line 33 "Not done: a read of the rendered Nomis table… Validation should do two" and line 46 "Open question for Validation" on 2025). The "Not verified" section and the fixes section correct them, but the stale lines remain readable.

### Final recommendation: **Ready with caveats**

No blocking issue remains. Data, units, statuses and metadata all verified. The recommendation is for the data; Registry status and the Supabase load stay with the Orchestrator.

**Caveats the UI must carry:**
1. Registrations in the calendar year, not occurrences; never join to an occurrence series.
2. `K04000001` is "England and Wales (includes non-residents)", counts only (no ASMR). England and Wales rates are shown separately; never add England + Wales to a total (2025: 534,020 + 35,767 + 1,201 non-residents = 570,988).
3. ASMR is ESP2013 per 100,000, England and Wales only. 642 rows rest on fewer than 20 deaths (`flag_u=u`, unreliable). 559 empty rates (0 to 2 deaths) are "not published", never zero.
4. `LC41` is titled "Suicide and injury/poisoning of undetermined intent" (X60-X84, Y10-Y34, all ages), never "suicides"; no methods, no rates under 20 deaths, Samaritans 116 123.
5. `LC47` COVID-19 = `U07.1, U07.2, U10.9, U12.9` (Nomis). It can exceed ONS Series DR Table_4 (omits `U12.9`, and excludes under-1s); do not put the two sources on one chart without saying so.
6. Chapters, leading causes and sub-groups overlap and are not additive; `under28d` has no cause and must be added back for an all-causes total; chapter XXII is zero before 2020.
7. Cause titles are Nomis's (LC03, LC38 differ from the ONS list). Cause-specific ASMRs were checked only against live Nomis, not Series DR (which publishes all-cause ASMR only).
8. Source line: ONS mortality statistics via Nomis NM_161_1, retrieved 2026-12-02; 2025 is final.
