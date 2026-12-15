# Independent QA Report — People Domain 04 Health (Wave A)

**Date:** 2026-12-02  
**Role:** Validation (read-only)  
**Scope:** Independent numerical and methodological verification of the four Wave A datasets built by the People agent (`PE-G2-04A` through `PE-G2-04D`). Validation did not edit source code or data, did not mark any indicator Ready, and did not write to Supabase or any cloud store.

Detailed machine-readable check results are also written in [`data/qa/people-04-health-wave-a-checks.csv`](people-04-health-wave-a-checks.csv).

---

## Summary Table

| Dataset | Checks run | Passed | Failed | Warnings | Not verified | Recommended status |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| `life-expectancy-nations-ages` (04A) | 12 | 8 | 0 | 3 | 1 | **Ready with caveats** |
| `healthy-life-expectancy-uk` (04B) | 13 | 10 | 0 | 2 | 1 | **Ready with caveats** |
| `deaths-registered-ew` (04C) | 13 | 9 | 1 | 3 | 0 | **Not Ready** |
| `hle-by-deprivation-ew` (04D) | 15 | 11 | 0 | 2 | 2 | **Ready with caveats** |
| **Total** | **53** | **38** | **1** | **10** | **4** | — |

**Exact fix required before `deaths-registered-ew` (04C) can be Ready (`04C-11`):**
1. Update `src/people/connectors/deaths_registered_ew.py` (`parse_table_10` and `build_manifest`):
   - Change `geography_label` on `Table_10` rows (`K04000001`) from `"England and Wales"` to `"England and Wales (includes non-residents)"` so it matches `Table_1` and `Table_4`.
   - Replace the inaccurate caveat in `manifest.yaml` (`"Table_10's geography is not stated in the table; it is treated as England and Wales (K04000001) and NOT VERIFIED whether non-residents are included"`) with the verified fact from the raw workbook: `Table_10` states `"England and Wales"` in row 1 and `Contents` row 15, cites `[note 5]` (which explicitly states `K04000001` includes non-residents), and its `Under 1` rate matches `Table_1`'s `"England, Wales and Non-residents"` series.
2. Re-run `cd src && uv run python -m people.connectors.deaths_registered_ew` and update `data/people/deaths-registered-ew/validation_notes.md`.

---

## Plain-Language Explanation of Methods & Commands

For transparency and reproducibility (and to make each step easy to follow in Python), every check below was run **without importing `people.connectors.*`**:

- **Checksums (`hashlib.sha256`):** Each `.xlsx` raw file and `curated/observations.csv` was read in 1 MiB binary chunks with Python's standard [`hashlib`](https://docs.python.org/3/library/hashlib.html) module and compared against `manifest.yaml` and `raw/*/retrieval_log.csv`.
- **CSV structure and types (`csv.DictReader`):** Each `observations.csv` was streamed row-by-row with Python's [`csv`](https://docs.python.org/3/library/csv.html) module to check column names, ISO date format (`YYYY-MM-DD`), numeric parsing (`float`), unit labels, `observation_status`, `key=value; ...` syntax in `notes`, and duplicate observation keys.
- **Independent workbook parsing (`openpyxl`):** Each raw `.xlsx` workbook was opened with `openpyxl.load_workbook(..., read_only=True, data_only=True)` to read Cover sheets, Notes sheets, and every data table directly from disk, rather than calling the connector functions.
- **Live ONS & API spot checks (`curl -L`):** Small HTML release pages/bulletins on `www.ons.gov.uk` were fetched with a browser-like `User-Agent` and a 5-second pause between requests. The Ready `life-expectancy-at-birth` series was read via HTTP `GET` from the live public API (`https://british-exchange-production.up.railway.app/indicators/life-expectancy-at-birth/observations`). Fingertips indicator `92901` was streamed into memory from the Fingertips CSV API with nothing saved to disk.

Commands run (from repo root):

```bash
# 1. Recompute SHA-256 hashes and check curated CSV schemas/notes/types for all 4 datasets
uv run python - <<'EOF'
import csv, hashlib, re
from collections import Counter
from pathlib import Path
import yaml

def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()

for ds in ["life-expectancy-nations-ages", "healthy-life-expectancy-uk", "deaths-registered-ew", "hle-by-deprivation-ew"]:
    base = Path("data/people") / ds
    m = yaml.safe_load((base / "manifest.yaml").read_text(encoding="utf-8"))
    for ev in m["raw_evidence"]:
        print(ds, ev["path"], sha256(base / ev["path"]) == ev["checksum_sha256"])
    print(ds, "curated sha256:", sha256(base / m["curated_path"]))
EOF

# 2. Full raw-vs-curated cell comparisons using openpyxl + csv (run separately per dataset)
# 3. Live ONS pages & bulletins (curl -L with browser User-Agent and 5s pauses) + Fingertips 92901 in-memory stream + live Ready API GET
```

---

## 1. `life-expectancy-nations-ages` (PE-G2-04A)

| Check ID | Check | Result | Method / Command | Numbers & Evidence |
| --- | --- | --- | --- | --- |
| `04A-1` | Raw SHA-256 vs manifest & retrieval log | **PASS** | `hashlib.sha256` on `raw/2026-12-02/timeseries3yearex19802022.xlsx` | Computed `0e4965cd6f593dfa3b4451ba461c6b73cd15bc1963efbeb4a9925731c3aa4fb1`; matches `manifest.yaml` and `retrieval_log.csv` (306,723 bytes). |
| `04A-2` | Curated CSV SHA-256 recorded in docs | **WARN** | `hashlib.sha256` on `curated/observations.csv` | Computed `79184e0088f33e3beffa654412a8c01210fdbe7d4b55fcc9eb948fca090f04b7`. Neither `manifest.yaml` nor `validation_notes.md` records a curated CSV checksum (`Manifest` schema only stores `raw_evidence` checksums). |
| `04A-3` | CSV schema, types, units, status, notes | **PASS** | `csv.DictReader` across 43,430 rows | Exact 10 `Observation` columns; `0` empty required fields; `0` invalid dates; `0` non-float values; `unit = "years (period life expectancy at exact age x)"`; `observation_status = "final"` on all `43,430` rows (ONS publishes no provisional cells); `0` malformed/duplicate notes; `0` duplicate keys. |
| `04A-4` | Nations side-by-side (never summed) | **PASS** | Geography & raw sheet audit | 5 separate series (`K02000001`, `E92000001`, `W92000004`, `S92000003`, `N92000002`), `8,686` rows each (`43 × 101 × 2`), taken straight from ONS's 10 sheets. No GB/E&W sheets; no summing across nations. |
| `04A-5` | Period labels & period vs cohort | **PASS** | Period span check & `Contents`/`Notation` sheets | All 43 periods are 3-year windows `1980–82` to `2022–24` (`YYYY-01-01` to `(YYYY+2)-12-31`). Sheet `Notation` confirms period $e_x$; no cohort values mixed; complete vs abridged caveat in `manifest.yaml`. |
| `04A-6` | No derived values stored | **PASS** | Series & unit check | Only published $e_x$ values (`national life tables <Nation>`); `0` derived rows. |
| `04A-7` | Independent raw-to-curated reconciliation | **PASS** | `openpyxl` on all 10 sheets vs `observations.csv` | `43,430 / 43,430` cells match exact float equality (`0` mismatches). 10 sample values verified below. |
| `04A-8` | UK age-0 match vs Ready `life-expectancy-at-birth` | **PASS** | HTTP `GET` to `/indicators/life-expectancy-at-birth/observations` | `86 / 86` UK age-0 rows (`43` windows × `2` sexes) match the live Ready series with `0` mismatches. |
| `04A-9` | 2022–24 currency & 2023–25 status on ONS live pages | **PASS** | `curl -L` (5s pause) on `periodexpectationoflifeexbysingleyearofage` & `nationallifetablesunitedkingdomreferencetables` | Both return HTTP `200` on `2026-12-02` with `Release date: 10 December 2025`, `Next release: To be announced`, and active `.xlsx` link `timeseries3yearex19802022.xlsx`. The 2023–25 tables (expected 10 Dec 2026) are **not published yet**. Manifest caveat is accurate. |
| `04A-10` | Age-0 duplication flag | **WARN** | Cross-indicator check | All `86` UK age-0 rows duplicate Ready `life-expectancy-at-birth`. Documented in `manifest.yaml` `open_questions`; awaits Orchestrator decision. |
| `04A-11` | `notion_registry_url` specificity | **WARN** | `manifest.yaml` check | Set to generic database URL `https://app.notion.com/p/8780d864ff89472cac966464c4db7558` (Orchestrator sets row links). |
| `04A-12` | OSR April 2011 accreditation currency | **NOT VERIFIED** | `Contents` sheet vs OSR site | ONS `Contents` sheet states Accredited Official Statistics; OSR website register not queried separately (same as People `validation_notes.md`). |

**Sample values verified (raw workbook vs curated CSV, plus Ready API comparison for UK age 0):**
- UK Male age 0, `2022–24`: raw `UK Males ex` = `79.12`, curated = `79.12`, Ready API = `79.12`
- UK Female age 0, `2022–24`: raw `UK Females ex` = `83.02`, curated = `83.02`, Ready API = `83.02`
- UK Male age 0, `1980–82`: raw `UK Males ex` = `70.81`, curated = `70.81`, Ready API = `70.81`
- UK Female age 0, `2020–22`: raw `UK Females ex` = `82.57`, curated = `82.57`, Ready API = `82.57`
- UK Male age 65, `2022–24`: raw `UK Males ex` = `18.73`, curated = `18.73`
- UK Female age 65, `2022–24`: raw `UK Females ex` = `21.16`, curated = `21.16`
- England Male / Female age 0, `2022–24`: raw = `79.39` / `83.3`, curated = `79.39` / `83.3`
- Wales Male / Female age 0, `2022–24`: raw = `78.25` / `82.17`, curated = `78.25` / `82.17`
- Scotland Male age 0, `2022–24`: raw = `77.12`, curated = `77.12`
- Northern Ireland Female age 100, `1980–82`: raw = `1.86`, curated = `1.86`

---

## 2. `healthy-life-expectancy-uk` (PE-G2-04B)

| Check ID | Check | Result | Method / Command | Numbers & Evidence |
| --- | --- | --- | --- | --- |
| `04B-1` | Raw SHA-256 vs manifest & retrieval log | **PASS** | `hashlib.sha256` on `raw/2026-12-02/healthylifeexpectancyuk.xlsx` | Computed `63f87d2889802e2f178fc3a0115a0aa2c3cd309ec4597bf9d5afb8eb86b7d5eb`; matches `manifest.yaml` and `retrieval_log.csv` (15,595,526 bytes). |
| `04B-2` | Curated CSV SHA-256 recorded in docs | **WARN** | `hashlib.sha256` on `curated/observations.csv` | Computed `77e0fbd5e1870857445ebe06a4e62b83c75ddf99d14ebea722d184651a55e419`. Not recorded in `manifest.yaml` or `validation_notes.md`. |
| `04B-3` | CSV schema, types, units, status, notes | **PASS** | `csv.DictReader` across 146,520 rows | Exact 10 columns; `0` empty required fields; `0` invalid dates/floats; `unit = "years (healthy life expectancy)"`; `observation_status = "final"` on all `146,520` rows; `0` malformed/duplicate notes; `0` duplicate keys. |
| `04B-4` | Nations, non-summable hierarchies & exclusions | **PASS** | `openpyxl` Notes & curated geo audit | `308` geographies across 7 `area_type` levels directly from Sheet `1`. City of London (`E09000001`) and Isles of Scilly (`E06000053`) absent (Note 6); NI `Local Areas` start `2014-01-01` (`2014–16`, Note 5). Overlapping area levels warned against adding in manifest. |
| `04B-5` | Period labels & period vs cohort | **PASS** | Period span check & Notes/Cover sheets | All `12` periods span 3-year windows `2011–13` to `2022–24` (`YYYY-01-01` to `(YYYY+2)-12-31`). Sullivan abridged period life table only. |
| `04B-6` | No derived values stored | **PASS** | Series & Sheet 1–3 audit | `years in poor health = LE - HLE`, `share of life in good health = HLE / LE`, raw `Proportion (%)` column, and Sheet `3` (`Change in HLE`) are NOT stored; formulas documented in `manifest.yaml` `transformations`. |
| `04B-7` | Independent raw-to-curated reconciliation | **PASS** | `openpyxl` on Sheet `1` vs `observations.csv` | All `146,520` rows match Sheet `1` (`HLE`, `LCI`, `UCI`, labels, `area_type`) with `0` mismatches; `0` ONS symbols in Sheet `1`. |
| `04B-8` | Live ONS bulletin headline reconciliation | **PASS** | `curl -L` on `healthstatelifeexpectanciesuk/latest` | HTTP `200` (released 19 Feb 2026). All verified 2022–24 at-birth headlines match: UK M `60.7` / F `60.9`; England M `60.9` / F `61.3`; Scotland M `59.1`; Wales F `58.5`; South East M `63.0` / F `64.3`; North East M `57.0` / F `56.9`. |
| `04B-9` | Confidence interval bounds on every row | **PASS** | Python check `ci95_lower <= value <= ci95_upper` | `0` violations across all `146,520` rows. |
| `04B-10` | "Official statistics in development" & Dec 2024 caveat | **PASS** | `manifest.yaml`, `notes`, `Cover_sheet`, bulletin | `"Official statistics in development"` present in `manifest.yaml` and on all `146,520` curated rows (`quality=official statistics in development`). December 2024 interim logistic-regression method change and NI DoH non-comparability (Note 7) accurately documented. |
| `04B-11` | Confirm no LE column in raw workbook | **PASS** | `openpyxl` Sheet `1` header inspection | Sheet `1` has 13 columns (`Period`, `Country`, `Area type`, `Area code`, `Area name`, `Sex`, `Sex code`, `Age group`, `Age code`, `HLE`, `LCI`, `UCI`, `Proportion (%)`) — **no life expectancy column exists**, so LE and HLE cannot be checked together here. |
| `04B-12` | `notion_registry_url` specificity | **WARN** | `manifest.yaml` check | Set to generic database URL `https://app.notion.com/p/8780d864ff89472cac966464c4db7558` (Orchestrator sets row link). |
| `04B-13` | Bulletin figures for `65 to 69` age band | **NOT VERIFIED** | Bulletin scope check | Age `65 to 69` values match raw Sheet `1` and Sheet `3`, but were not separately scraped from bulletin HTML tables. |

**Sample values verified (2022–24, Sheet `1` row → curated CSV & CI):**
- UK (`K02000001`) Male `<1`: row 132088 = `60.7` (`60.5`–`60.9`), curated = `60.7` (`60.5`–`60.9`), bulletin = `60.7`
- UK (`K02000001`) Female `<1`: row 132108 = `60.9` (`60.7`–`61.2`), curated = `60.9` (`60.7`–`61.2`), bulletin = `60.9`
- England (`E92000001`) Male `<1`: row 104608 = `60.9` (`60.7`–`61.2`), curated = `60.9` (`60.7`–`61.2`), bulletin = `60.9`
- England (`E92000001`) Female `<1`: row 104628 = `61.3` (`61.0`–`61.6`), curated = `61.3` (`61.0`–`61.6`), bulletin = `61.3`
- Scotland (`S92000003`) Male `<1`: row 131608 = `59.1` (`58.4`–`59.8`), curated = `59.1` (`58.4`–`59.8`), bulletin = `59.1`
- Wales (`W92000004`) Female `<1`: row 146508 = `58.5` (`57.6`–`59.4`), curated = `58.5` (`57.6`–`59.4`), bulletin = `58.5`
- South East (`E12000008`) Female `<1`: row 102268 = `64.3` (`63.5`–`65.0`), curated = `64.3` (`63.5`–`65.0`), bulletin = `64.3`
- North East (`E12000001`) Male `<1`: row 101968 = `57.0` (`56.1`–`57.9`), curated = `57.0` (`56.1`–`57.9`), bulletin = `57.0`
- UK (`K02000001`) Female `65 to 69`: row 132122 = `11.0` (`10.9`–`11.1`), curated = `11.0` (`10.9`–`11.1`)
- Hartlepool (`E06000001`) Male `<1`: row 95928 = `52.1` (`48.5`–`55.7`), curated = `52.1` (`48.5`–`55.7`)

---

## 3. `deaths-registered-ew` (PE-G2-04C)

| Check ID | Check | Result | Method / Command | Numbers & Evidence |
| --- | --- | --- | --- | --- |
| `04C-1` | Raw SHA-256 vs manifest & retrieval log | **PASS** | `hashlib.sha256` on `raw/2026-12-02/annualdeathregistrations2025.xlsx` | Computed `37f23e41db68f6754b7d98b664482e630443460862a3ff327a03bdb5946899ee`; matches `manifest.yaml` and `retrieval_log.csv` (11,957,045 bytes). |
| `04C-2` | Curated CSV SHA-256 recorded in docs | **WARN** | `hashlib.sha256` on `curated/observations.csv` | Computed `36d99d88eab78faa7e1f883dbf89a4201141e12db825c5288c79fcdf31666553`. Not recorded in `manifest.yaml` or `validation_notes.md`. |
| `04C-3` | CSV schema, types, units, status, symbols | **PASS** | `csv.DictReader` + symbol audit across 29,877 rows | Exact 10 columns; `0` empty required fields; `0` invalid dates/floats; 5 explicit units; `observation_status = "final"` on all `29,877` rows (`[p]` not used in Tables 1/2/4/10; `[x]`/`[z]` skipped cleanly; all `9` `[u]` rows in Table 2 preserved with `flag_u=u`); `0` malformed/duplicate notes; `0` duplicate keys. |
| `04C-4` | Nations side-by-side & People 01 boundary | **PASS** | Geography & series audit | Scotland (`S92000003`), NI (`N92000002`), UK (`K02000001`) absent. E&W (`K04000001`) comes only from ONS E&W rows, never summed from England + Wales. National total counts omitted (`STORE_NATIONAL_TOTAL_COUNTS=False`) so People 01 remains canonical owner of total deaths. |
| `04C-5` | Period labels & registrations-not-occurrences | **PASS** | Period span check & manifest/notes audit | Annual registration years (`YYYY-01-01` to `YYYY-12-31`). `manifest.yaml` caveats and `notes` (`basis=registration`) clearly record registrations, not occurrences. |
| `04C-6` | No derived values stored | **PASS** | Series & table selection audit | Only published Tables 1, 2, 4, 10 figures stored; Table 11 modelled excess deaths not ingested. |
| `04C-7` | Raw-to-curated & 2025 bulletin reconciliation | **PASS** | `openpyxl` on Tables 1/2/4/10 vs CSV + `curl -L` on ONS 2025 bulletin | `29,877 / 29,877` curated rows match raw tables (`0` mismatches). Live bulletin (`25 Sep 2026`, HTTP 200) and raw `Table_1` confirm: 2025 E&W deaths = `570,988`, 2024 = `568,613`, 2025 ASMR = `912.9` (bulletin rounds to `913`), Dementia & Alzheimer's = `72,272` (`12.7%`), North East M = `1,189` / F = `880`, Merthyr Tydfil M = `1,509`, Blaenau Gwent F = `1,033.3` (rounds to `1,033`). |
| `04C-8` | Nine English regions sum to England | **PASS** | `openpyxl` Table 2 vs Table 1 (2016–2025) & CSV 2025 | In raw `Table_2`, the 9 English regions sum exactly to `Table_1` England in **all 10 years** 2016–2025. In 2025 (both raw and curated): `29,697 + 76,025 + 56,213 + 49,685 + 59,833 + 61,792 + 50,746 + 88,777 + 61,252 = 534,020`. |
| `04C-9` | England + Wales vs E&W combined non-resident gap | **PASS** | `openpyxl` Table 1 across 2016–2025 | In 2025, England (`534,020`) + Wales (`35,767`) = `569,787`, which is **`1,201` below** E&W combined (`570,988`) due to non-resident deaths (ONS Note 5). Verified across all 10 years 2016–2025 (gap ranges `823` in 2020 to `1,324` in 2018). |
| `04C-10` | `ESP2013` named on every ASMR row | **PASS** | `unit` audit across all 11,068 ASMR rows | All `11,068` ASMR rows (`208` `Table_1` + `10,860` `Table_2`) carry `unit = "per 100,000 population (ESP2013 age-standardised)"`. |
| `04C-11` | Table 10 non-residents caveat & `K04000001` label consistency | **FAIL** | `openpyxl` `Table_10` / `Contents` / `Notes` / `Table_1` check + CSV check | **Inaccurate caveat & inconsistent label:** `manifest.yaml` and `validation_notes.md` say `Table_10`'s geography is *"not stated in the table"* and non-resident inclusion is *"NOT VERIFIED"*. Raw `annualdeathregistrations2025.xlsx` shows: (a) `Table_10` row 1 (`"Age-specific mortality rates by sex, deaths registered 2016 to 2025, England and Wales"`) and `Contents` row 15 state `"England and Wales"`; (b) `Table_10` row 3 links **`[note 5]`**, which defines `K04000001` as **including deaths of non-residents**; (c) numerically, `Table_10` `Under 1` matches `Table_1` `England, Wales and Non-residents` across all sexes (e.g. 2025 All people `4.2` vs England `4.1` / Wales `4.4`; 2020 All people `3.9` vs England `3.8`). Additionally, curated `Table_10` rows label `K04000001` `"England and Wales"` instead of `"England and Wales (includes non-residents)"` used on `Table_1` and `Table_4`. |
| `04C-12` | Compound `geography_code` for Cornwall & Isles of Scilly | **WARN** | Regex check on `geography_code` | `Table_2` stores `"E06000052, E06000053"` (`Cornwall and Isles of Scilly`, matching Note 9). Passes `schema_check.py`, but map/UI joins should handle the non-9-char compound code. |
| `04C-13` | `notion_registry_url` specificity | **WARN** | `manifest.yaml` check | Set to generic database URL `https://app.notion.com/p/8780d864ff89472cac966464c4db7558` (Orchestrator sets row link). |

**Sample values verified (2025, raw workbook vs curated CSV):**
- `Table_1` E&W (`K04000001`) All people: raw row 6 deaths `570,988` (omitted from curated per `STORE_NATIONAL_TOTAL_COUNTS=False`), crude `9.2`, ASMR `912.9` (`910.5`–`915.2`) → curated crude `9.2`, ASMR `912.9` (`910.5`–`915.2`)
- `Table_1` England (`E92000001`) All people: raw row 7 deaths `534,020` (omitted from curated), crude `9.1`, ASMR `905` (`902.6`–`907.5`) → curated crude `9.1`, ASMR `905.0` (`902.6`–`907.5`)
- `Table_1` Wales (`W92000004`) All people: raw row 8 deaths `35,767` (omitted from curated), crude `11.3`, ASMR `1010.1` (`999.5`–`1020.6`) → curated crude `11.3`, ASMR `1010.1` (`999.5`–`1020.6`)
- `Table_2` North East (`E12000001`) Male: raw row 373 deaths `15,081`, ASMR `1189` (`1169.6`–`1208.4`) → curated `15081.0`, `1189.0` (`1169.6`–`1208.4`)
- `Table_2` Merthyr Tydfil (`W06000024`) Male: raw row 723 deaths `389`, ASMR `1509` (`1354.5`–`1663.5`) → curated `389.0`, `1509.0` (`1354.5`–`1663.5`)
- `Table_2` Blaenau Gwent (`W06000019`) Female: raw row 1090 deaths `395`, ASMR `1033.3` (`930.5`–`1136.1`) → curated `395.0`, `1033.3` (`930.5`–`1136.1`)
- `Table_2` City of London (`E09000001`) Female `[u]`: raw row 938 deaths `13`, ASMR `362.7` `[u]` (`187`–`629.6`) → curated `13.0` (`deaths`), `362.7` (`ASMR`, `flag_u=u`, `187.0`–`629.6`)
- `Table_4` E&W Dementia & Alzheimer's (`F01, F03, G30`), All people, All ages (excluding under 1): raw row 6 deaths `72,272`, share `12.7%` → curated `72272.0`, `12.7`
- `Table_10` All people `Under 1`: raw row 6 `4.2` (`4`–`4.3`) → curated `4.2` (`4.0`–`4.3`)
- `Table_10` Male `85 to 89`: raw row 44 `117.2` (`116.2`–`118.3`) → curated `117.2` (`116.2`–`118.3`)

---

## 4. `hle-by-deprivation-ew` (PE-G2-04D)

| Check ID | Check | Result | Method / Command | Numbers & Evidence |
| --- | --- | --- | --- | --- |
| `04D-1` | Raw SHA-256 vs manifest & retrieval log | **PASS** | `hashlib.sha256` on both `.xlsx` files | England (`hleimd2224eng.xlsx`, 802,085 B): `0c9e8052b6dbaafa6dfb9e1ef0f4e0476f4482d0ee264d971552a4617f9299c6`; Wales (`hleimd2224wal.xlsx`, 440,116 B): `065b25f957e2258a936601678a7b1bb78952e3c78dd680b10e8a71d250756c87`. Both match `manifest.yaml` and `retrieval_log.csv`. |
| `04D-2` | Curated CSV SHA-256 recorded in docs | **WARN** | `hashlib.sha256` on `curated/observations.csv` | Computed `b57516a5c186fe784e99ffdd8647a7afde96ef342c80c02fddebaa8df3b06e3f`. Not recorded in `manifest.yaml` or `validation_notes.md`. |
| `04D-3` | CSV schema, types, units, status, notes | **PASS** | `csv.DictReader` across 13,552 rows | Exact 10 columns; `0` empty required fields; `0` bad dates/floats; 5 explicit units; `observation_status = "final"` on all `13,552` rows; `0` malformed/duplicate notes; `0` duplicate keys. |
| `04D-4` | Separate England (IMD) and Wales (WIMD) series | **PASS** | `geography_code` & `notes` key audit | England (`E92000001`, `imd_decile=1..10`, `8,976` rows) and Wales (`W92000004`, `wimd_quintile=1..5`, `4,576` rows) never share a dimension key, never mix deciles and quintiles, and are never summed. Scotland/NI absent. |
| `04D-5` | Period labels & period vs cohort | **PASS** | Period span check & Contents sheets | All `13,552` rows span 3-year windows (`LE` `2011–13` to `2022–24`; `HLE` `2013–15` to `2022–24`). Period expectancy only. |
| `04D-6` | No derived values stored | **PASS** | Series & sheet check | `LE - HLE`, `HLE / LE`, and raw `Proportion (%)` columns (levels, SII, range) are excluded; Exchange-derived formulas documented in manifest `transformations`. |
| `04D-7` | Index vintage break per row & UI caveat | **PASS** | Independent Note 4 match on all 13,552 rows + manifest audit | Every row records `deprivation_index=` matching ONS Note 4: England `IMD 2015` (`2011–13` to `2015–17`), `IMD 2019` (`2016–18` to `2021–23`), `IMD 2025` (`2022–24`); Wales `WIMD 2014` (`2011–13` to `2013–15`), `WIMD 2019` (`2014–16` to `2021–23`), `WIMD 2025` (`2022–24`). Manifest caveats explicitly warn on the `2021–23` to `2022–24` break. |
| `04D-8` | Confidence interval bounds on every row | **PASS** | Python check `ci95_lower <= value <= ci95_upper` | `0` violations across all `13,376` rows with CIs (`13,200` decile/quintile + `176` SII rows). |
| `04D-9` | Full raw-to-curated & ONS bulletin reconciliation | **PASS** | `openpyxl` on Sheets 1/3/4/6 vs CSV + `curl -L` on ONS bulletin | `13,552 / 13,552` rows match raw workbooks (`0` mismatches). Live bulletin (`15 Apr 2026`, HTTP 200) confirms headline 2022–24 at-birth SIIs: England LE `10.4` M / `8.0` F, HLE `19.3` M / `20.1` F; Wales HLE `20.6` M / `23.1` F; and `"Official statistics in development"`. |
| `04D-10` | SII recomputation arithmetic check (3+ series) | **PASS** | Independent OLS midpoint-rank arithmetic from raw deciles/quintiles | Equal-weight OLS ($x_i = (i - 0.5)/N$) reproduces ONS published SII to 1 d.p. on 3+ at-birth 2022–24 series (exact arithmetic below). |
| `04D-11` | Exclusion of `"Limits for SII regression charts"` rows | **PASS** | Substring scan on curated CSV | `0` helper rows in `curated/observations.csv` (`7,848` helper rows found and ignored in Fingertips `92901`). |
| `04D-12` | Fingertips `92901` cross-check | **PASS** | In-memory `curl -L` of Fingertips `92901` CSV API | `2022 - 24` England All ages: Male `10.373953779621` (95% CI `10.275`–`10.472`) agrees with ONS `10.4` (`10.3`–`10.5`); Female `8.02918521189214` (95% CI `7.935`–`8.123`) agrees with ONS `8.0` (`7.9`–`8.1`). `92031` not relied on (MSOA 2019–23 local-authority measure). |
| `04D-13` | `notion_registry_url` & single `source_url` | **WARN** | `manifest.yaml` check | `notion_registry_url` is generic database link (Orchestrator sets row link). Also `manifest.source_url` lists only the England dataset landing page (`Manifest.source_url` is one string; Wales download URL is in `raw_evidence[1].source_url`). |
| `04D-14` | Population-weighted SII across all 176 rows | **NOT VERIFIED** | Equal-weight OLS across all 176 SII rows vs ONS Note 5 | Equal-weight OLS matches `48 / 176` SII rows to 1 d.p. and diverges by up to `0.80` yr (e.g. England Female LE `65 to 69`: `5.2727` vs ONS `4.8`) because ONS Note 5 weights each group by its population size, and group population sizes are not published in the workbooks. |
| `04D-15` | Fingertips `90825` metadata & LE sheet designation | **NOT VERIFIED** | `Cover_sheet ` check + Wave A Fingertips scope limit | `Cover_sheet ` designates HLE as `official statistics in development` and omits a designation for the LE sheets; Fingertips `90825` metadata was not read (remains outside Wave A scope). |

### SII Recomputation Arithmetic (2022 to 2024)

Using equal group shares, each deprivation group $i \in \{1, \dots, N\}$ is placed at the cumulative midpoint $x_i = (i - 0.5)/N$ (so $\bar{x} = 0.5$), and the slope across $[0, 1]$ is:
$$\text{SII}_{\text{OLS}} = \frac{\sum_{i=1}^N (x_i - \bar{x})(y_i - \bar{y})}{\sum_{i=1}^N (x_i - \bar{x})^2}$$

1. **England LE, Male, at birth (`<1`), 2022–24** (`hleimd2224eng.xlsx` Sheet `1` rows 4408..4768 → Sheet `3` row 19):
   - Decile values $y_{1..10}$: `[73.2, 75.7, 77.3, 78.7, 79.7, 80.5, 81.2, 81.8, 82.4, 83.6]`, $\bar{y} = 79.4100$
   - Midpoint ranks $x_{1..10} = [0.05, 0.15, \dots, 0.95]$, $\sum (x_i - 0.5)^2 = 0.825000$
   - $\sum (x_i - 0.5)(y_i - 79.41) = 8.565000$
   - $\text{SII}_{\text{OLS}} = 8.565000 / 0.825000 = 10.3818 \rightarrow \mathbf{10.4}$ (ONS published SII = **`10.4`**, 95% CI `10.3`–`10.5`; **exact 1 d.p. match**).

2. **England HLE, Male, at birth (`<1`), 2022–24** (`hleimd2224eng.xlsx` Sheet `4` rows 3608..3968 → Sheet `6` row 17):
   - Decile values $y_{1..10}$: `[49.8, 54.1, 56.9, 60.1, 62.2, 62.8, 64.0, 65.5, 66.8, 69.2]`, $\bar{y} = 61.1400$
   - $\sum (x_i - 0.5)(y_i - 61.14) = 15.940000$, $\sum (x_i - 0.5)^2 = 0.825000$
   - $\text{SII}_{\text{OLS}} = 15.940000 / 0.825000 = 19.3212 \rightarrow \mathbf{19.3}$ (ONS published SII = **`19.3`**, 95% CI `18.4`–`20.2`; **exact 1 d.p. match**).

3. **Wales LE, Female, at birth (`<1`), 2022–24** (`hleimd2224wal.xlsx` Sheet `1` rows 2228..2388 → Sheet `3` row 31):
   - Quintile values $y_{1..5}$: `[78.4, 80.8, 82.7, 83.4, 85.1]`, $\bar{y} = 82.0800$
   - Midpoint ranks $x_{1..5} = [0.1, 0.3, 0.5, 0.7, 0.9]$, $\sum (x_i - 0.5)^2 = 0.400000$
   - $\sum (x_i - 0.5)(y_i - 82.08) = 3.200000$
   - $\text{SII}_{\text{OLS}} = 3.200000 / 0.400000 = 8.0000 \rightarrow \mathbf{8.0}$ (ONS published SII = **`8.0`**, 95% CI `7.6`–`8.4`; **exact 1 d.p. match**).

4. *(Additional comparison showing why population weights matter at age 65+)* **England LE, Female, `65 to 69`, 2022–24** (`hleimd2224eng.xlsx` Sheet `1` rows 4442..4802 → Sheet `3` row 55):
   - Decile values $y_{1..10}$: `[18.1, 19.3, 20.0, 20.9, 21.4, 21.8, 22.1, 22.3, 22.7, 23.4]`, $\bar{y} = 21.2000$
   - Equal-weight OLS = $4.350000 / 0.825000 = 5.2727 \rightarrow 5.3$ vs ONS published SII = **`4.8`** (95% CI `4.7`–`4.9`), a `+0.47` year difference because older adults are disproportionately weighted toward less deprived deciles (ONS Note 5 weights by group population size, which is omitted from the workbook).

**Additional 04D spot values verified (raw vs curated):**
- England LE Male `<1` decile 1, `2011–13`: `73.9` (`73.8`–`74.0`), `deprivation_index=IMD 2015`
- England LE Female `<1` decile 10, `2016–18`: `86.2` (`86.1`–`86.3`), `deprivation_index=IMD 2019`
- England HLE Female `<1` decile 1, `2022–24`: `48.2` (`47.2`–`49.2`), `deprivation_index=IMD 2025`
- Wales LE Male `<1` quintile 1, `2011–13`: `74.3` (`74.1`–`74.6`), `deprivation_index=WIMD 2014`
- Wales LE Female `<1` quintile 5, `2014–16`: `84.8` (`84.6`–`85.0`), `deprivation_index=WIMD 2019`
- Wales HLE Female `<1` quintile 1, `2022–24`: `47.3` (`44.9`–`49.7`), `deprivation_index=WIMD 2025`

---

## Findings for the Orchestrator

1. **Age-0 duplication (`04A-10`):** All `86` UK age-0 rows (`43` periods × `2` sexes) in `life-expectancy-nations-ages` exactly duplicate the already Ready `life-expectancy-at-birth` series in Postgres (0 mismatches). Decide before UI/cloud load whether `life-expectancy-nations-ages` becomes the canonical owner (superseding or hiding `life-expectancy-at-birth`'s rows) or filters out UK age-0 on display.
2. **2023–25 National life tables status (`04A-9`):** Checked both live ONS pages (`periodexpectationoflifeexbysingleyearofage` and `nationallifetablesunitedkingdomreferencetables`) on **2026-12-02**. Both still show `Release date: 10 December 2025` (`2022–24` edition) and `Next release: To be announced`. The 2023–25 edition (due **10 Dec 2026**) is **not yet published**. Schedule re-pin of both `life-expectancy-nations-ages` and `life-expectancy-at-birth` on 10 Dec 2026.
3. **Table 10 non-residents & label mismatch (`04C-11` — blocks 04C Ready):** Raw `annualdeathregistrations2025.xlsx` confirms `Table_10` **does** state `England and Wales` (row 1 and `Contents` row 15), links ONS **`[note 5]`** (`K04000001` includes non-residents), and matches `Table_1` `England, Wales and Non-residents` (`Under 1` rate `4.2` in 2025 vs England `4.1`). Assign People to update `deaths_registered_ew.py` (`geography_label` on `Table_10` to `"England and Wales (includes non-residents)"` and fix the `manifest.yaml` caveat + `validation_notes.md`). Also note `Table_2` uses compound `geography_code = "E06000052, E06000053"` for `Cornwall and Isles of Scilly` (`04C-12`).
4. **Index-vintage breaks in `hle-by-deprivation-ew` (`04D-7`):** Every row accurately records `deprivation_index=` (`IMD 2015 -> 2019 -> 2025`; `WIMD 2014 -> 2019 -> 2025`), and `manifest.yaml` warns on the `2021–23` to `2022–24` break. When building the Health UI, render an explicit break marker / discontinuity note at `2021–23 -> 2022–24` (and `2015–17 -> 2016–18` / `2013–15 -> 2014–16`) so changes from re-ranking LSOAs are not presented as continuous trend.
5. **Generic `notion_registry_url` in all four manifests (`04A-11`, `04B-12`, `04C-13`, `04D-13`):** All four `manifest.yaml` files still carry `https://app.notion.com/p/8780d864ff89472cac966464c4db7558` (the generic Registry database link). Update each manifest to its specific Notion row URL from `docs/work-plan.md` before or during cloud load. Also note `hle-by-deprivation-ew`'s single-string `manifest.source_url` lists only the England landing page (Wales file URL is in `raw_evidence[1].source_url`).
6. **Items not verified in this QA (`04A-12`, `04B-13`, `04D-14`, `04D-15`):**
   - `04A-12`: Whether OSR's April 2011 National Statistics accreditation for National life tables remains current on the OSR website (ONS `Contents` sheet still states Accredited Official Statistics).
   - `04B-13`: `65 to 69` age-band figures in `healthy-life-expectancy-uk` against the ONS bulletin HTML (verified against raw Sheet `1` and Sheet `3`, not bulletin HTML).
   - `04D-14`: Population-weighted SII calculation across all 176 SII rows (especially `65 to 69`, where equal-weight OLS diverges up to `0.80` years), because group population sizes are not published in the ONS workbooks.
   - `04D-15`: Fingertips `90825` metadata (not fetched, outside Wave A ingest) and whether ONS designates the LE sheets in `hleimd2224eng.xlsx`/`hleimd2224wal.xlsx` separately from the `official statistics in development` HLE sheets (`Cover_sheet ` does not state an LE designation).
7. **Curated CSV checksums (`04A-2`, `04B-2`, `04C-2`, `04D-2`):** None of the four `manifest.yaml` or `validation_notes.md` files record the SHA-256 of `curated/observations.csv` (because `Manifest` has no curated checksum field). Recorded here for audit baseline:
   - `life-expectancy-nations-ages`: `79184e0088f33e3beffa654412a8c01210fdbe7d4b55fcc9eb948fca090f04b7`
   - `healthy-life-expectancy-uk`: `77e0fbd5e1870857445ebe06a4e62b83c75ddf99d14ebea722d184651a55e419`
   - `deaths-registered-ew`: `36d99d88eab78faa7e1f883dbf89a4201141e12db825c5288c79fcdf31666553`
   - `hle-by-deprivation-ew`: `b57516a5c186fe784e99ffdd8647a7afde96ef342c80c02fddebaa8df3b06e3f`

---

## What Validation Did NOT Do

- Did **not** mark any indicator **Ready** in Notion, `docs/work-plan.md`, or manifests.
- Did **not** write to Supabase Postgres, Supabase Storage (`bx-data-archive`), or run `britain_exchange.load_ready` / any upsert.
- Did **not** edit any file under `src/`, `data/people/`, `web/`, `docs/`, or `data/glossary/`.
- Did **not** commit, `git add`, or push any changes.
- Did **not** re-download raw `.xlsx` workbooks or save Fingertips files under `data/people/` (Fingertips `92901` was read strictly in memory; `92031` was not relied on; `90825` was not fetched).
