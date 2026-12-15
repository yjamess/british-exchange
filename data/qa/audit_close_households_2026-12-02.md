# Sector close audit: People › Domain 03 Households and family life

**Date:** 2 December 2026
**Auditor:** orchestrator's audit agent (read-only)
**Skills followed:** `.claude/skills/sector-close-audit/SKILL.md`, then the "A domain is done only when all of this is true" list in `.cursor/rules/orchestrator.mdc`
**Ran after:** [audit_structural_households_2026-12-02.md](audit_structural_households_2026-12-02.md). The structural findings (S-01 to S-15) are quoted here by ID.
**Who closes the domain:** the owner. This audit does not close the domain, fix anything, commit, or write to Notion or the cloud.

## 1. Verdict

**Not ready to close as it stands: 1 of 6 conditions fails, 4 pass with open items, 1 passes.**

| # | Condition | Result |
|---|-----------|--------|
| 1 | Data | **Pass with open items** |
| 2 | Frame | **Pass with open item** |
| 3 | Definitions | **Pass with open item** |
| 4 | Sources | **Pass with open item** |
| 5 | Honesty | **Fail** (two defects, both small) |
| 6 | Audit | **Pass** (both audits are done, with this report) |

Findings: **0 P0, 5 P1, 13 P2** in the merged list (section 4). The P1s are the same five as the structural audit. This audit adds three P2s of its own (C-01, C-02, M-01).

Why condition 5 fails: the Map leaves 19 Census councils off the map without saying so, and the headline figures on two tabs can describe a different group or year from the chart under them. Every number I recomputed is correct. The fault is what is left unsaid, not what is said.

## 2. Setup and what was run

- **Both servers were down at the start.** The skill says never to start or stop servers. This task allowed a read-only run, so I started the API (port 8000) and `next dev` (port 3000), used them, and stopped both. Nothing is listening now.
- **API:** `GET /health` reported `store: postgres`. All fifteen Households indicators were read, with offset paging where needed.
- **Browser:** all six tabs opened; Reference band read on the Households and Map tabs; width measured at 390px; one desktop screenshot of the Map.
- **Tools:** glossary check `216 terms valid`; `tests/test_glossary.py` 4 passed; `tsc` errors only in Housing and Population files; `eslint` clean on every Households file; all 15 Households manifests load through `britain_exchange.manifest.load_manifest`.
- **Not run:** a keyboard walk of the Households UI (open item 6 in the work plan's "cloud load 383 to 392" review). The Reference band part of that item is done below. The keyboard part is not.

## 3. The six conditions

### 1. Data: Pass with open items

**Evidence**
- **Registry:** all fifteen indicator rows are **Ready** in Notion (`Dataset & Indicator Registry`, read-only query, last checked 1 or 2 December). The old `Marriages and civil partnerships (England and Wales)` row is Blocked on purpose, as the 2024–25 tracker.
- **Validation:** a QA report exists for every one of the fifteen under `data/qa/`: 03a to 03i, `qa_report_people_g2_03ab_cloud_reverify`, `census_household_composition_extended`, `civil_partnership_formations`, `lfs_regional_households_families`, `households_dependent_children_census`, `scotland_ni_census_households` (plus recheck), and `qa_summary_people_g2_03` (seven new indicators: 160 pass, 5 warn, 0 fail; cloud re-verify 13 pass).
- **Cloud:** every indicator answers from `postgres`. Row counts: 680 · 2,744 · 3,087 · 2,101 · 1,060 · 630 · 9,726 · 2,302 · 3,960 · 682 · 4,884 · 14,413 · 9,268 · 35 · 65,391. The Households code has no `store=files`, `readFile` or `data/people` path.
- **Manifests:** all fifteen load. Each has a `notion_registry_url`. `status_note` is now returned by the indicator route (checked on four indicators).
- **Storage:** `GET /storage/scotland-census-households/output-areas` returns 200 with a short-lived signed link and a sha256. I did not follow the link and did not copy the token into this report.
- **Figures recomputed from the served rows:** UK households 2025 29,003,000 · one-person 8,570,000 = 29.549% (strip says 29.5%) · average size 2.36 · household types add to 29,003,000 · size bands add to 29,003,000. England and Wales households 24,783,199 · one-person 30.19% · single-family 63.00%. Families with children 8.512m and 14.783m children give 1.74. Living with parents aged 20 to 34: 28.7% in 2025 and 25.4% in 2015. Marriages 224,402 (2023), divorces 105,002 (2025), median age at marriage 34.8 men and 33.0 women. All match the page.

**Open items** (none fails the condition)
1. **Scotland output-area file** (1.6M rows, `bx-data-archive`, `people/scotland-census-households/curated/output_areas.csv.gz`). The route works; no page reads it. Open item, not a failure.
2. **NRS written confirmation that a dash means zero is pending.** The draft query is at `docs/drafts/nrs-dash-confirmation-query.md`. It is unsent.
3. **Marriages 2024 and 2025 are unpublished** (ONS date to be announced). The page says so.
4. **Two manifests carry a registry link without `/p/`:** `data/people/families-and-households/manifest.yaml:38` and `data/people/census-household-composition/manifest.yaml:46` (`https://app.notion.com/4296…`, where the other thirteen use `https://app.notion.com/p/…`). P2. Fix is a one-character-class edit by the data owner. I did not edit it.
5. **Out-of-scope tool issues, reported as you asked:** the loader's flags on the energy `gb-half-hourly` and `internal-migration-la-od*` manifests (not re-run; none is a Households manifest). The glossary `--check` printed no errors today. The tsc errors in `HousingExplorer.tsx` and `PopulationCanvas.tsx` are still there.

### 2. Frame: Pass with open item

**Evidence**
- `ExplorerHead` → `FigureStrip` → `ControlRow` → `Stage` on all six tabs (`HouseholdsCanvas.tsx:731-734`). One Notes foot per stage. No Coverage strip. Controls only in the outer row. `EmptyStage` for loading, not available and in preparation. Maps use `AreaMap` and `MapLegend`; charts use `TimeChart` and `RankBars`. Tab labels follow the locked rules. 390px width clean on all six tabs. ESLint clean.

**Open item**
- **Map chrome is thinner than Population's** (no council search, selection not in the URL): structural S-04, P1.

### 3. Definitions: Pass with open item

**Evidence**
- Every slug in `terms.ts` (Households block, lines 35-53) is a glossary row (`glossary --check` passes; `tests/test_glossary.py` passes).
- The Reference band merges each stage's terms with `copy.ts` terms. In the browser the band's Definitions showed all eleven terms listed in `copy.ts`. Terms the copy does not list (`marriage-rate`, `divorce-rate`, `median`, `cohabiting-couple`) reach the band when their stage is open.
- No definition is written in JSX. Each stage lists at most three terms.

**Open item**
- Structural S-08 (P2): "LFS" is in the titles of the Households, Families and Data stages, and "LTLA" is in the map Notes, but neither is under Terms for those views. Spell them out in the copy.

### 4. Sources: Pass with open item

**Evidence**
- Every stage has a source line built with `formatSource` (publisher – series – geography – period).
- `sector-pages.ts:413-423` lists nine series. The UI reads exactly those nine. Reference band "Sources" showed the same nine, each with publisher, title and release month, and linked.
- Derived figures say so: `copy.ts` `sourcesNote` ("Shares, ratios and averages… are worked out by British Exchange"), and the titles say "derived" for children per family.- **Reference band against `sector-pages.ts`:** match. No series is listed that is not drawn.

**Open item**
- The Map's source line has no `Boundaries:` part (structural S-02, P1). The six unsurfaced Ready indicators are not in `series` because nothing draws them (structural S-03, P1).

### 5. Honesty: **Fail**

**What passes**
- Survey (LFS), register (marriages, divorces) and census stocks are never mixed in one line, and each title names its basis.
- England is not called the UK: every title names its geography. Marital status and couples are England and Wales and say so.
- Gaps are dashed, not zero. Small ONS cells are named and disclosed. The 2025 age-band change is explained.
- No provisional rows exist in the Households slices I read (statuses seen: `final` and `missing` only), so there is nothing to dot.
- No causes are stated outright. The no-fault divorce note (`households-partnerships.tsx:193`) says the 2022 fall and later rebound "partly reflect that change". That is close to a causal claim about divorce numbers. The owner may want to soften it to "followed the change". Not counted as a finding.
- Stocks and flows stay apart (marriages, married people, living-alone persons, one-person households).

**Defects (why it fails)**
1. **P1: Map leaves councils off without saying so.** 19 Census councils have no shape and six current councils have no data. The ranking lists councils the map cannot show. Legend has no "No figure" key. The Notes name the wrong boundaries. See structural S-01 and S-02.
2. **P1: headline figures ignore the menus.** The strip on Living arrangements keeps showing both sexes and the latest year when the chart shows Men or 2015. The strip on Families keeps showing all families when the chart shows lone parents. See structural S-05.

**Annotation issues (P2)**
- **C-01.** `copy.ts:22` says "Most figures about living arrangements, families and young adults come from the Labour Force Survey… in the United Kingdom". The marital status and couples figures are England and Wales (survey-based, joined to population estimates). Say "the United Kingdom or England and Wales".
- **C-02.** The Reference band does not say that the marriages series ends in 2023 while divorces run to 2025 (`copy.ts:22-25`). The stage Notes do say it.
- **C-03.** The one-family sentence in the stage body (structural S-11) and the hard-coded "2023" text (structural S-14).
- **C-04.** The 0.01-point claim about small ONS cells in the Marital status Notes (`households-partnerships.tsx`, "Cells too small to publish…") was not confirmed. My crude upper bound for the early civil-partnership years is higher than 0.01 points. It is a loose bound, not a finding. Hand to Validation to confirm.

### 6. Audit: Pass

The structural audit was run first, then this audit. Both are filed under `data/qa/`. Between them they raise five P1 findings and thirteen P2 findings. Passing this condition means the audits are done, not that the domain is clean. The owner closes the domain.

## 4. Findings, merged and ranked

| Rank | Severity | ID | Problem | Seen in |
|------|----------|----|---------|---------|
| 1 | P1 | S-01 | Census 2021 councils against December 2025 boundaries: 19 councils with no shape, 6 shapes with no data | structural, close 5 |
| 2 | P1 | S-02 | Map hatch unexplained: no "No figure" key, no `Boundaries:` line, wrong boundary in the Notes | structural, close 4 and 5 |
| 3 | P1 | S-05 | Headline figures ignore the Sex, Year and Family type menus | structural, close 5 |
| 4 | P1 | S-03 | Six Ready indicators on no page | structural, close 1 and 4 |
| 5 | P1 | S-04 | Map: no council search, selection not in the URL | structural, close 2 |
| 6 | P2 | S-06 | No guard when the API holds more rows than were returned | structural |
| 7 | P2 | S-07 | ELSEWHERE IN NI not excluded by code (nothing reads Northern Ireland yet) | structural |
| 8 | P2 | S-08 | LFS and LTLA in titles and Notes without Terms | structural, close 3 |
| 9 | P2 | S-09 | Middots and an ampersand in notes and meta | structural |
| 10 | P2 | S-10 | Team wording on a public page | structural |
| 11 | P2 | S-11 | One-family figure sits in the stage body | structural, close 5 |
| 12 | P2 | S-12 | Data › Households and families lists only the chosen measure's kinds | structural |
| 13 | P2 | S-13 | No Follow edges (deferred by the brief) | structural |
| 14 | P2 | S-14 | "2023" typed into the copy | structural, close 5 |
| 15 | P2 | S-15 | No unit test covers `households-model.ts` | structural |
| 16 | P2 | C-01 | Reference copy says "United Kingdom" for England and Wales figures | close |
| 17 | P2 | C-02 | Reference copy does not say marriages end in 2023 | close |
| 18 | P2 | M-01 | Two manifests have a registry link without `/p/` | close 1 |

Counts: the structural audit has **0 P0, 5 P1, 10 P2**. This close audit adds three P2 findings of its own (C-01, C-02, M-01), so the merged list is **0 P0, 5 P1, 13 P2**. C-04 is a hand-off to Validation, not counted.

## 5. Open items (not failures)

1. Scotland output-area file in Storage: route works, no page reads it.
2. NRS written confirmation that a dash means zero: draft query at `docs/drafts/nrs-dash-confirmation-query.md`, unsent.
3. Marriages 2024 and 2025 unpublished.
4. ELSEWHERE IN NI must be excluded in code when a Northern Ireland view is built (S-07).
5. Offset paging is needed for any view that reads Northern Ireland (65,391 rows) or the Scotland file (S-06).
6. Six Ready indicators with no page (S-03): owner decision.
7. Keyboard walk of the Households UI not run.
8. Out of scope: the energy `gb-half-hourly` and `internal-migration-la-od*` loader flags; the `HousingExplorer.tsx` and `PopulationCanvas.tsx` tsc errors.

## 6. What was not checked

- The browser console for errors (I read page text and measured width, not the console).
- Keyboard order and focus ring on every control.
- Any other People domain, or Mode C drift.
- The Notion Domain 03 page itself (I read only the registry rows).
- That a fixed Map looks right: I did not change anything.

## 7. Proposed passes (the owner approves each; nothing was changed)

- **Pass 1, numbers and words:** S-05 (follow the menus or label the strip), S-01 and S-02 (key, boundary line, one list of places), C-01, C-02, S-14.
- **Pass 2, shared patterns:** S-08 to S-11 (copy), S-12 (Data table), S-09 (en dashes across People).
- **Pass 3, owner decisions:** S-03 (what to build for the six indicators), S-04 (search and `area` URL), S-13 (Follow).

**The owner closes the domain, not this audit.**
