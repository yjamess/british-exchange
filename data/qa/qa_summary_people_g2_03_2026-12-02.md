# QA summary — People Domain 03 Households & Family Life (2026-12-02, round 2 after People's fixes)

**Owner:** Validation (read-only). Validation does **not** mark anything Ready; the Orchestrator decides.
**Method:** every figure re-computed straight from the raw files with openpyxl / zipfile / csv (no `people.connectors.*` imports). For each indicator, *every* raw cell is compared with the curated CSV, including how ONS symbols (`[x]` `[z]` `[u]` `[w]`) are handled. Round 2 adds: M0 (every raw checksum in each manifest re-computed, registry URL well-formed) and M-checks that test each claim People wrote into the manifests against the raw workbooks / zips (not against People's description).

## Results

| Indicator | Report | Pass / Warn / Fail | Ready recommendation | Verdict | Why |
|---|---|---|---|---|---|
| `young-adults-living-with-parents` (03C) | [report](qa_report_people_g2_03c_young_adults_2026-12-02.md) | 22 / 0 / 0 | **yes** | **cleared for cloud load** | 20–34: 2015 25.4224%, 2025 28.6743% (Notion claim 25.4% → 28.7% verified). 3,960 cells reconcile. Manifest definition/caveats match the ONS Notes and "Covid-19 and LFS" sheets word for word. |
| `living-alone-by-age-sex` (03D) | [report](qa_report_people_g2_03d_living_alone_2026-12-02.md) | 19 / 1 / 0 | **yes** | **cleared for cloud load** | 630 rows reconcile. The 54 rows with no CV class are exactly male + female "65 and over" 1996–2022: raw Table 6 has CV = `[x]` **and** CI = `[x]` there (estimate is a real number); curated has no `cv`/`ci95` on those 54 rows and a–d on the other 576. Warn = source only (2014: Table 6 says 7,598k, Tables 5/7/8 say 7,599k). |
| `families-dependent-children` (03E) | [report](qa_report_people_g2_03e_families_children_2026-12-02.md) | 24 / 0 / 0 | **yes** | **cleared for cloud load** | 1,060 rows = 1,080 raw cells − 20 `[z]` (civil-partner 1996–2005, both tables; ONS: civil partnerships began Dec 2005). 0 `[z]` rows stored; 10 `[u]` rows are value-less `missing` with `gap=u`; 0 symbol text in `cv=`; 0 value rows without a CV class. 83 of 90 civil-partner / same-sex-cohabiting value rows are CV d ("often d" is true). |
| `marital-status-living-arrangements` (03F) | [report](qa_report_people_g2_03f_marital_living_2026-12-02.md) | 27 / 0 / 0 | **yes** | **cleared for cloud load** | 11,946 raw cells reconcile; 391 `[w]`→0 rows carry no `cv`; all 9,040 other `cv` are a–d; 295 `[u]` missing. 2025 shares in the manifest (49.065 / 10.832 / 2.206 / 51.111 / 34.918 %) re-computed exactly. Age-group changes 2025 (0–15→0–17, 16–19/20–24→18–24, 16–29→18–29) and the unbroken-group lists confirmed from raw. |
| `divorces-and-dissolutions` (03G) | [report](qa_report_people_g2_03g_divorces_2026-12-02.md) | 21 / 1 / 0 | **yes-with-caveat** | **cleared for cloud load** | Headline numbers match. Warn = the documented 2-event ONS inconsistency in 2021 (see below). Manifest caveat verified. |
| `marriages-england-wales` (03H) | [report](qa_report_people_g2_03h_marriages_2026-12-02.md) | 28 / 0 / 0 | **yes** | **cleared for cloud load** | Every number in the new caveat re-derived: all-marriage rates every year 1862–2023 (3 series); first/remarriage rates exactly 1991–2023; Table 10b all 7 series 2014–2023; 41 of 47 years 1915–1961 are `[x]` and only 1919/24/29/34/52/57 have counts; 1841 appears twice (six overlapping rows). |
| `census-household-size` (03I) | [report](qa_report_people_g2_03i_census_household_size_2026-12-02.md) | 19 / 3 / 0 | **yes-with-caveat** | **cleared for cloud load** | 3,087 rows = 343 × 9, bands sum to total everywhere. `status_note` verified number by number: E&W 24,783,199 equal in TS017 and TS003; 254 of 343 codes differ; max 7; England 23,436,090 vs 23,436,086. Warns: Σ-of-children hierarchy and one-person gaps not mentioned in the manifest (optional FR-03I-2), and `official_release_date` not supported by the zip metadata (FR-03I-3). |
| Re-verify 361 `families-and-households` | [report](qa_report_people_g2_03ab_cloud_reverify_2026-12-02.md) | script 8/0/0; cloud + pin checks pass | **yes (still valid)** | n/a (already in cloud) | Cloud release 361, current, only release; 680 cloud rows = 680 curated, 0 mismatches. Manifest checksum = pinned `a89eaa3d…`, raw re-hashes to it; manifest and CSV last modified 2026-12-01 18:06:25 (before People's regeneration at 2026-12-02 17:23:55). |
| Re-verify 362 `census-household-composition` | same report | script 8/0/0; cloud + pin checks pass | **yes (still valid)** | n/a (already in cloud) | Cloud release 362, current, only release; 2,744 = 2,744, 0 mismatches. Manifest checksum = pinned `86f1a409…`; manifest and CSV last modified 2026-12-01 19:53:44. |

Totals for the seven new indicators: **160 pass / 5 warn / 0 fail**. Cloud re-verify: **13 pass / 0 warn / 0 fail**.

## Answers to the Orchestrator's questions

**Divorces 2021 — which wording is right? Both.** Raw Table 1, 2021 (E&W): All 114,185 dissolutions / 113,505 divorces / 682 CP dissolutions; Opposite-sex 111,934 / 111,934 / 2; Same-sex total 2,251 / 1,571 / 680. So: (a) 113,505 + 682 = 114,187 ≠ 114,185 (all row, −2) and (b) 111,934 vs 111,934 + 2 (opposite-sex row, −2) are the **same 2 events** seen in two rows. Every column adds across partnership types (114,185 = 111,934 + 2,251; 113,505 = 111,934 + 1,571; 682 = 2 + 680), the same-sex row is consistent, and the opposite-sex "all dissolutions" figure equals divorces alone. That is exactly People's claim ("the 2 opposite-sex CP dissolutions are not in the 'all dissolutions' column"): **verified, and the wording in the manifest is correct**. No other year or row is affected (2021 is the only year in which all ≠ divorces + CP). The *reason* (first opposite-sex CP dissolutions) is an inference; the numbers are verified.

**Living-alone: no CV class on 54 rows** — confirmed in raw Table 6 (see table above). The estimate is real; ONS publishes `[x]` for CV and CI on the 65+ male/female rows 1996–2022.

**361 / 362 manifests "byte-unchanged"** — a byte-for-byte comparison is **not possible**: `data/people` is untracked in git and no earlier file hash was recorded. Evidence instead: the manifest's checksum equals the pinned value in my 03A/03B scripts; the raw files re-hash to it; manifest and curated CSV timestamps are from 2026-12-01 (before the 2026-12-02 regeneration); the curated CSVs still equal the live cloud rows. Baseline hashes for next time: manifest `families-and-households` `dbb7b63d718e…182669e7`, `census-household-composition` `5bc3a40233b7…e9b29` (full values in the report).

**Registry URLs:** all seven `notion_registry_url` values resolve to the correct Notion row (read-only fetch), each with Status = Validation. Notion was not edited.

## Fix requests — round 1 closed, round 2 only optional doc points

| ID | Status |
|---|---|
| FR-03E-1 (skip `[z]`; no symbol in `cv=`) | **Closed — verified** (03E V10b, V10c, V8) |
| FR-03F-1 (2015 base) | **Closed — verified** (manifest states no like-for-like 18+ base; 2025 shares exact; see nuance) |
| FR-03G-1 (2021 caveat) | **Closed — verified** (03G M1) |
| FR-03H-1/2/3 (rates wording; overlap; `[x]` years) | **Closed — verified** (03H V17, M1–M3). UI/API reminder stays: never key by `period_end` year, never zero-fill/join the 1915–1961 gaps. |
| FR-03I-1 (`status_note`) | **Closed — verified** number by number (03I M1) |

| New ID | Indicator | Severity | Issue | Suggested fix |
|---|---|---|---|---|
| FR-03G-2 | `divorces-and-dissolutions` | low, doc only, optional | ONS Notes 28–29: CP dissolution rates are published only for 2007–2019; stored numeric CP rates are exactly 2007–2019, but the manifest does not say so. | One caveat sentence. |
| FR-03I-2 | `census-household-size` | low, doc only, optional | TS017 is not additive across geographies (Σ309 English LTLAs +24 vs England; Σ22 Welsh −4; England + Wales +5 vs E&W); one-person differs from TS003 at 49 codes (max 3). | Add "use each geography's own total; do not sum or subtract across geographies/tables". |
| FR-03I-3 | `census-household-size` **and** Ready `census-household-composition` | informational | `official_release_date` 2022-11-02 is not in the raw evidence: the zip's own metadata says `Issued: 2022-12-13` (member files dated 2022-11-03). 362 in the cloud carries the same 2022-11-02. | Orchestrator/People to confirm the intended date (release-page date vs Nomis "Issued"); no value impact. |
| doc nits | marriages, marital, living-alone | informational | Not verifiable from raw: marriages `revision_notes` ("corrected figure labels; 2021–22 correction"), marital "previous edition 15 Oct 2025", divorces "Scotland/NI publish separately". Marital caveat "cannot be reproduced" is true for a published 18+ base; an assumed even split of 16–19 does reach 52.35% / 32.56%. Living-alone transformation sentence "65+ and 75+ … overlap" — only 65+ overlaps. | Optional wording. |

## Not run / out of scope

- Nothing was "not run": database access worked (SELECT-only, session `read_only`, URL never printed). The seven new indicators have **no cloud release yet** (check C3); they are not "Ready for UI" until loaded (`AGENTS.md` cloud rule). Next step: load, then re-run `qa_people_g2_03ab_cloud_reverify`-style cloud check for the seven.
- Bulletin-only figures I could not recompute from the workbooks: marriages bulletin's 6,179 + 1,368 = 7,547 civil partnerships (only the exclusion is verified).
- FastAPI routes not called; Notion/web/docs/people files not edited.
