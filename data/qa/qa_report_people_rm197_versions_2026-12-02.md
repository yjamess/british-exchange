# QA report — People: RM197 version 1 vs version 2, and the "number of dependent children" claim — 2026-12-02

Validator: Validation agent. Read-only: no People, web, docs, Notion or cloud file was changed.
Reproduce the RM197 numbers with: `PYTHONPATH=src uv run python -m validation.qa_people_rm197_versions_2026_12_02`
(script: `src/validation/qa_people_rm197_versions_2026_12_02.py`).

## Scope

- Indicator: `census-household-composition-extended` (RM197 rows: 662 = 331 LTLAs x `multigenerational` + `total`).
- Pinned files: `data/people/census-household-composition-extended/raw/2026-12-02/RM197-2021-1.csv`, `curated/observations.csv`, `manifest.yaml`.
- Evidence downloaded for this check (in `/tmp/qa_ons_check/`): RM197 v1 and v2 `.xlsx`/`.txt` (supplied), RM197 v2 `.csv` (downloaded by me), RM132 `.txt`, RM009 `.txt`, and the ONS workbook "Households containing dependent children" (`hcdc.xlsx`).

## Summary (plain language)

1. **The pinned RM197 numbers are right.** ONS version 2 holds exactly the same numbers as version 1. Only the metadata (release date and a version-history entry) changed. The manifest's claim "the v2 CSV has the same SHA-256 as the v1 download" is **true**. What was "refuted" earlier was a different thing: the `.xlsx` and `.txt` files differ in checksum, and that is explained by the metadata change.
2. **The manifest's claim that no table splits households by the number of dependent children (1, 2, 3 or more) is false.** ONS publishes one: *Households containing dependent children: Census 2021* (released 5 March 2024), table 1b, at local-authority level (331 LTLAs). It was missed because it is a static ONS spreadsheet on the ONS website, not an entry in the ONS dataset API that the 287-dataset scan used.

## Checks

| ID | Check | Result | Notes |
|----|-------|--------|-------|
| R1 | Four RM197 checksums re-computed from `/tmp/qa_ons_check/` | pass | Match the values supplied (table below). |
| R2 | v2 CSV vs pinned v1 CSV (byte-for-byte) | pass | I downloaded `RM197-2021-2.csv` (ONS redirects `download.ons.gov.uk/.../versions/2.csv` to `static.ons.gov.uk/datasets/RM197-2021-2.csv`): 281,370 bytes, SHA-256 `002f9337…98fbe`, **identical** to the pinned `RM197-2021-1.csv`. |
| R3 | `Dataset` sheet v1 vs v2, all 3,310 rows | pass | 0 differing rows. Both workbooks also equal the CSV row for row. |
| R4 | LTLA `multigenerational` and `total` (tenure cells) v1 vs v2 | pass | 331 LTLAs: 0 cells differ, largest difference 0. England + Wales sums: 527,957 multi-generational; 24,783,220 total households. |
| R5 | Pinned curated RM197 rows vs v2 recomputed, cell by cell | pass | 662 of 662 rows equal (0 differences, 0 missing). |
| R6 | What changed inside the workbook | info | Only `xl/sharedStrings.xml` and `xl/worksheets/sheet2.xml` (the `Metadata` sheet) differ. The `Dataset` sheet XML is byte-identical. |
| R7 | What changed in the `.txt` | info | `diff` shows only: Issued 2023-04-25 → 2023-04-28, Version 1 → 2, and the four file URLs (`versions/1` → `versions/2`) and xlsx size 98604 → 98625. |
| R8 | "No count of households by number of dependent children in any table" | **fail** | See below. A table exists. |
| R9 | The nearest ONS dataset-API tables (RM006, TS003, RM132, RM009) | pass (as the orchestrator found) | None gives 1 / 2 / 3+ children. See below. |

### R1 — the four checksums (SHA-256)

| File | Bytes | SHA-256 |
|------|-------|---------|
| `RM197_v1.xlsx` | 98,604 | `e146ce7f27bdc56e408e9055cca1239c83137c985c2a06ec1f59b5292b9a9526` |
| `RM197_v2.xlsx` | 98,625 | `36a11de3fc31e23ecacd01422ca37edfaf10035ffb09a5b31676b665c49b161b` |
| `RM197_v1.txt` | 4,950 | `751e992593f169ca394c9d6cebd5796b555efd8c561e811a000ea0720c520e2c` |
| `RM197_v2.txt` | 4,950 | `43a5a6af39361930c889bda2ed0be0f7223480ff91f21e96731bc797e85ecd45` |
| `RM197_v2.csv` (extra) | 281,370 | `002f93374606741788866a2f29efc7935d1486b62edb3c78d91e333148e98fbe` (= pinned v1 CSV) |

### R6 — what changed in the metadata (v1 → v2)

- `Release Date`: 25 Apr 23 → 28 Apr 23.
- `Version`: 1 → 2; `Dataset Version URL` points at `/versions/2`.
- `Version History`: v2 adds an entry "Version Number 2, Release date 28 Apr 23"; v1 entry kept.
- ONS lists **no change description** (`Latest Changes: []`), so the reason for v2 is not stated. The data being unchanged suggests a republish for metadata/housekeeping only.

## Dependent-children finding (R8, R9)

**Claim tested:** "the 2021 Census publishes no count of households or families by number of dependent children (1, 2, 3+) in any table."

### A table that does publish it

- **Name:** *Households containing dependent children: Census 2021* (ONS "Children in families" release, 5 March 2024; contact census.customerservices@ons.gov.uk).
- **Page:** <https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/families/datasets/householdscontainingdependentchildrencensus2021>
- **File:** <https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/birthsdeathsandmarriages/families/datasets/householdscontainingdependentchildrencensus2021/census2021/householdscontainingdependentchildrencensus2021.xlsx> (120,575 bytes, SHA-256 `b4b1c64674662eff2c4eaa3e3a6798cef4eb610d8e3b96d078bf6d7513ba1ab0`, retrieved 2026-12-02).
- **Bulletin that introduces it:** <https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/families/bulletins/childreninfamiliesinenglandandwales/census2021>
- **Table ID:** there is no `RMxxx`/`TSxxx` ID. It is a static "reference table" workbook with sheets `1a`–`1d`.
- **Table 1b** — "Household composition by the number of dependent children by local authority": **LTLA level**. 331 areas (181 E07 + 59 E06 + 36 E08 + 33 E09 + 22 W06), 2022 boundaries. Rows per area: *No dependent children / One dependent child / Two dependent children / Three or more dependent children*. Columns: lone parent (female), lone parent (male), non-step couple, step couple, lone step-parent, other household types, total. Unit: households.
- **Table 1a** — England and Wales total by number of dependent children, with overcrowding: 17,737,335 no children; 3,101,950 one; 2,793,350 two; 1,150,565 three or more (sum 24,783,200). Tables 1c (disability) and 1d (employed adults) are also by number of dependent children but have no local-authority rows.
- **Caveats (ONS note 1):** counts are **rounded to the nearest 5** and counts under 10 are suppressed with `c`. In table 1b, 904 of 9,268 cells are `c` (mostly "lone step-parent" and small "other household types" cells). The `Total number of households` column is always populated.
- **Cross-check against RM197 (pinned):** summing 1b's totals gives 24,783,260 households vs RM197 24,783,220. Per LTLA the difference is at most 12 (308 of 331 within 5), which is what rounding plus ONS cell perturbation would give. So 1b is the same population of households (England and Wales, Census Day 2021).
- **Why it was missed:** these tables are on the ONS website as static workbooks. The metadata scan used the ONS dataset API (287 Census datasets), which does not list them. They are also not in the Nomis bulk files.

### Other tables in the same release (checked by title and bulletin only, not downloaded)

| Dataset | URL | Note |
|---------|-----|------|
| Dependent children by family type and age | <https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/families/datasets/dependentchildrenbyfamilytypeandagecensus2021> | Counts of children (people), by local authority and single year of age. Not a household count; not verified further. |
| Household characteristics of dependent children | <https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/families/datasets/householdcharacteristicsofdependentchildrencensus2021> | Children by tenure, overcrowding, adults employed. |
| Multi-generational family households | <https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/families/datasets/multigenerationalfamilyhouseholdscensus2021> | Dependent children in multi-generational households. |
| Step-families, blended families and dependent children | <https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/families/datasets/stepfamiliesblendedfamiliesanddependentchildrencensus2021> | Step and blended families. |

These four were not opened. Only *Households containing dependent children* was downloaded and checked.

### Dataset-API tables that do NOT give a count (confirms the orchestrator's scan)

| Table | Dimension | What it gives |
|-------|-----------|---------------|
| RM006 (v1) | `hh_dependent_children_6b` | Age band of the **youngest** dependent child, not how many. The label says "number of dependent children … by the age of the youngest child", which is misleading. |
| RM132 (v1), <https://www.ons.gov.uk/datasets/RM132> | `hh_dependent_children_3a` | Only yes/no: "No dependent children" vs "Household with dependent children" (tenure x children). OA-level lowest geography. Not 1 / 2 / 3+. |
| TS003 (v4) | `hh_family_composition_15a` | Text mentions "the number of dependent children", but the categories are only no children / dependent children / all non-dependent. |
| RM009 (v4) | `concealed_family_type_11a` | Concealed vs unconcealed family, with / without dependent children. No count. |
| Census 2021 dictionary, "Dependent children in household and their age" | classifications 6a, 6b, 3a, 3b | No classification gives 1 / 2 / 3+. <https://www.ons.gov.uk/census/census2021dictionary/variablesbytopic/demographyvariablescensus2021/dependentchildreninhouseholdandtheirage> |

## Verdict

**Must the census-extended RM197 pin change? No.**

- The pinned file is the v1 CSV. The v2 CSV is byte-for-byte identical, and the v2 workbook's `Dataset` sheet is cell-for-cell the same as v1 and as the CSV. All 662 pinned RM197 values equal the v2 recomputation (0 differences). Nothing about the numbers needs to be re-pinned or re-curated.
- Optional, wording only (People decides): the manifest says "latest is version 2 (2023-04-28), whose CSV has the same SHA-256 as the version 1 download". That is correct. It would be clearer to add that the v2 `.xlsx` and `.txt` differ from v1 only in metadata (release date 28 Apr 2023, version history). If People prefers to record v2 as the pin ("latest"), the only effect is the `source_version` label and the URL; the values and the file hash stay the same.

**What must change (separate from the RM197 pin):** the claim in the manifest (`caveats`, `status_note`) and in the work-plan that no ready-made 2021 table has a split by number of dependent children (1, 2, 3 or more) is **wrong**. Households containing dependent children, table 1b, has it at LTLA level (rounded to 5, with suppression). People should either (a) add it as a new indicator or extension (own source and checksum; do not mix its rounded counts with the unrounded TS003/RM006/RM197 counts), or (b) reword the claim to "not in the ONS dataset API or Nomis bulk; published only in the ONS reference workbook". Anything downstream (glossary, `terms.ts`, copy) that repeats "the number of dependent children is not in any of these tables" should be re-read; "these tables" (TS003, RM006, RM197) stays true.

## Hand-off

- Blockers: none for RM197. One factual correction needed for the dependent-children statement (owner: People; Orchestrator to clerk the registry note).
- Evidence kept in `/tmp/qa_ons_check/` (not committed): `RM197_v2.csv`, `RM132.txt`, `RM009.txt`, `hcdc.xlsx`. The report quotes their checksums; re-download from the URLs above if `/tmp` is cleaned.
- Script: `src/validation/qa_people_rm197_versions_2026_12_02.py` (RM197 checks only; table 1b checks were run interactively and are described above).
