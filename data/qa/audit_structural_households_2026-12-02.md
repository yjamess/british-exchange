# Structural and visual consistency audit: People › Domain 03 Households and family life

**Date:** 2 December 2026
**Auditor:** orchestrator's audit agent (read-only)
**Skill followed:** `.cursor/skills/structural-consistency-audit/SKILL.md`, Mode B (finishing a domain)
**Page checked:** `/people?domain=households` (all six tabs)
**Who closes the domain:** the owner. This audit only reports. It does not close, fix, commit or write to Notion or the cloud.

## 1. Verdict

**Not clean: 0 P0, 5 P1, 10 P2.**

The shell is right. The six tabs follow the Explorer frame (tabs, figures, controls, stage, one Notes foot), every menu option opens on data, every request stays under the 10,000-row cap, and nothing wider than a phone screen appears at 390px. The domain is not ready for the owner to close until the five P1 findings are fixed or knowingly accepted. All five are small to medium changes. None needs new data.

The P1 findings in one line each:

| ID | Plain-language problem |
|----|------------------------|
| S-01 | The Map draws today's council boundaries, but the Census data uses 2021 boundaries. 19 councils in the data have no shape, and 6 shapes have no data. |
| S-02 | The Map does not say so. The hatched "no figure" areas have no key, the source line has no `Boundaries:` part, and the Notes name the wrong boundary set. |
| S-03 | Six indicators are Ready in the cloud and the registry, but no tab shows them. |
| S-04 | The Map has no council search, and the selected council is not kept in the web address. |
| S-05 | On Living arrangements and Families, the three headline figures ignore the Sex, Year and Family type menus. |

Gate 2 (instruments live) is not the same as Gate 4 (this audit's shell bar). Gate 2 is met for Households. Gate 4 is not yet met because of the P1 list.

## 2. What was inspected

- **Files read in full:** `HouseholdsCanvas.tsx`, `households-model.ts`, `households-slice.ts`, `households-shared.tsx`, `households-data.tsx`, `households-families.tsx`, `households-living.tsx`, `households-partnerships.tsx`, `terms.ts`, `citations.ts`, `web/src/brand/sector-pages.ts` (Households block), `web/src/brand/reference/copy.ts`, `reference/build.ts`, `load.ts` (Households parts), `domain-sources.ts`.
- **Rules re-read:** `docs/visual-identity.md`, `.cursor/rules/explorer-stage.mdc`.
- **Served data:** I started the API read-only on port 8000 (store reported `postgres`). I read all nine Households indicators the UI uses, page by page, and checked every menu option against the rows that come back.
- **Browser:** I started `next dev` on port 3000 and opened all six tabs. I measured page width at 390px with device emulation (`Emulation.setDeviceMetricsOverride`, width 390, mobile) and took one desktop screenshot of the Map. Both servers are now stopped (nothing is listening on 3000 or 8000).
- **Tools:**
  - `uv run python -m britain_exchange.glossary --check` printed `216 terms valid`.
  - `uv run pytest tests/test_glossary.py` passed (4 tests).
  - `npx tsc --noEmit -p .` gave errors only in `HousingExplorer.tsx` and `PopulationCanvas.tsx`. Those are out of scope. There are none in any Households file.
  - `npx eslint` on every Households file, `terms.ts`, `citations.ts` and `copy.ts` printed nothing (clean).
- **Compared against:** Population and Migration (People peers), plus Housing and Energy maps and the Energy `meta` grammar.

**Not inspected:**
- A full keyboard walk (tab order and focus ring on every control). Roles are right (tabs, comboboxes, buttons), but I did not step through them.
- Mode C (cross-sector drift).
- The claim in the Marital status notes that cells ONS withholds move shares "by well under 0.01 points". I could not confirm or disprove it from the served rows. Hand to Validation.

## 3. Sweep table (S1 to S27)

| ID | Result | Note |
|----|--------|------|
| S1 Source lines | **Fail (Map only)** | Every stage uses `formatSource` correctly. The Map line has no `Boundaries:` part, which Housing, Economy and Energy maps carry (S-02). |
| S2 One Notes foot | Pass | One `FigureRecord` per stage. No Coverage strip. No second Notes. One stray sentence in a stage body (S-11). |
| S3 Controls | Pass | Every menu is in the outer `ControlRow`. |
| S4 Empty states | Pass | `EmptyStage` for loading, not available and in preparation. No catalogue dump and no `data/…json` on screen. |
| S5 Charts | Pass | No leaders, no "FIG." titles, titled panels. |
| S6 Map keys | **Fail** | The legend has no "No figure" key, but hatched areas are drawn (S-02). |
| S7 Map zoom and search | **Fail (partly)** | Zoom, reset and Find buttons exist. There is no council search (S-04). |
| S8 Signal and ink | Pass | No opacity washes, no hard-coded hex colours, no `tokens.css`. |
| S9 URL and Reset | **Fail (partly)** | The chosen council is not in the URL (S-04). Everything else is. Reset covers every menu. |
| S10 Docs agree | Pass | `visual-identity.md`, `explorer-stage.mdc` and `formatSource` agree. |
| S11 Energy frame pack | Pass | Outer `ControlRow`, no body ledes, one foot, `EmptyStage`, titled Data panels, three figures on every strip. |
| S12 Follow | **Fail (deferred)** | Households has no Follow edge. People has no Follow registry at all (S-13). |
| S13 Labelled gaps | Pass | Marriages end in 2023 (stated). 1915–61 and 1849–50 gaps are dashed and named. Small ONS cells are named. Scotland and Northern Ireland are named as not on the Map. |
| S14 Stocks and flows | Pass | Marriages (events), married people (stock), living-alone persons and one-person households are kept apart and say so. |
| S15 Atlas chrome | **Fail** | `AreaMap`, readout and `MapLegend` are present. There is no authority search and no `area` in the URL. Population (the People peer) has both (S-04). |
| S16 Domain sources | Pass | Every series the UI reads is in `sector-pages.ts` (nine of nine). |
| S17 Cloud Ready | Pass | No `store=files`, no `readFile`, no `data/people` in the Households code. API `store` is `postgres`. |
| S18 Empty options | Pass | Every option on every tab draws rows. Defaults open on the latest year with data (2025 for LFS, 2021 for Census). |
| S19 Pooled periods | Pass | The Year menu comes from the same young-adults rows it charts (30 years, 1996 to 2025). |
| S20 Missing as zero | Pass | `?? 0` appears once, in `households-model.ts:685` (adds up small ONS cells). It is disclosed in the Notes. Missing rows draw as dashed gaps. |
| S21 Options vs view | Pass | Options are per measure. A stale link falls back to the first option. |
| S22 One-option menus | Pass | The only single-option case is the "Latest" fallback when no data loads. |
| S23 Multi-select | N/A | No multi-select anywhere in Households. Household size draws six lines, which are a partition (they sum to 29,003,000 for 2025). |
| S24 Loaded but not offered | **Fail** | Six Ready indicators are on no tab (S-03). Several LFS kinds are not in the Data table (S-12). |
| S25 Stale reference lists | **Fail** | 2021 Census councils against December 2025 boundaries (S-01). |
| S26 Honest availability | Pass | A missing indicator shows "Not available". Counts match (see the menu table). |
| S27 Plain labels | **Fail (minor)** | Menu labels are plain. "LFS" and "LTLA" appear in titles and Notes without a Terms entry in some views (S-08). |

**Phone width at 390px:** `documentElement.scrollWidth` equals 390 on all six tabs (Households, Map, Families, Partnerships, Living arrangements, Data). The elements that run past 390 are inside the horizontally scrolling tab and rail strips, which is intended.

## 4. Menu table (one row per control)

| Tab › menu | URL key | Default | Options from | Drives |
|------------|---------|---------|--------------|--------|
| Households › Measure | `anatomy` | Household type | Hard-coded (3) | Lines: 4, 4 or 6 series (partitions) |
| Map › Measure | `measure` | One-person share | Hard-coded (5) | Map, ranked bars, figures. 331 councils each (checked) |
| Families › Measure | `family` | Family type | Hard-coded (5) | Lines |
| Families › Family type | `split` | All families | Hard-coded (4) | Only for "Number of children" (three lines) |
| Partnerships › Measure | `partner` | Marriages | Hard-coded (7) | Lines, or two panels for Married people |
| Partnerships › Couples / Rate per 1,000 / Previous status / Sex | `split` | First option | Hard-coded per measure | Lines (1 to 5) |
| Living arrangements › Show | `live` | Living with parents | Hard-coded (4) | Lines, or ranked bars by age |
| Living arrangements › Sex / Year / Sex / Age | `split` | First option | Sex hard-coded. Year derived from data (30 years). Age hard-coded (4) | Lines, or ranked bars |
| Data › Dataset | `dataset` | Households and families | Hard-coded (10) | One table |
| Data › Measure (households dataset only) | `anatomy` | Household type | Hard-coded (3) | One table |

Rows served for each request, against the API cap of 10,000: families-and-households 680 · census-household-composition 2,744 · census-household-size 3,087 · families-dependent-children 1,060 · living-alone 630 · young-adults 3,960 · marriages 2,302 · divorces 2,101 · marital status 5,625 · married people 66 · living arrangements 4,035. The whole marital-status indicator is 9,726 rows, 274 under the cap, so the page asks for it one category at a time.

## 5. Findings

### P1 (before the owner closes the domain)

**S-01. Map: Census 2021 councils against December 2025 boundaries (S25).**
- **Where:** `HouseholdsCanvas.tsx:572-592` (map), `:620-626` (ranked bars); shapes come from the shared `regions.boundaries-display` pack.
- **Evidence:** the pack has 361 shapes; the Census data has 331 councils. 19 data councils have no shape: Allerdale, Barrow-in-Furness, Carlisle, Copeland, Eden, South Lakeland, Craven, Hambleton, Harrogate, Richmondshire, Ryedale, Scarborough, Selby, Mendip, Sedgemoor, South Somerset, Somerset West and Taunton, and the old Barnsley (`E08000016`) and Sheffield (`E08000019`) codes. Six current shapes have no data: Cumberland, Westmorland and Furness, North Yorkshire, Somerset, Barnsley (`E08000038`) and Sheffield (`E08000039`). In the screenshot, Cumbria, North Yorkshire and Somerset are blank hatch. Barrow-in-Furness is eighth on the one-person ranking but cannot be found on the map; Selby has the same problem on the single-family ranking.
- **Canonical:** `visual-identity.md` › Maps: "No data = paper with a hairline slash", and the Housing note "Unmatched places must show no data". Nothing is fabricated, but the page does not tell the reader why.
- **Fix idea:** keep the ranking and map on one list of places (drop undrawn councils from the ranking, or label them "not on the map"), and say why in the Notes (S-02). Do not re-code councils by hand.

**S-02. Map: the hatch is unexplained, and the source line and Notes name the wrong boundaries (S1, S6).**
- **Where:** `HouseholdsCanvas.tsx:350-355` (source line), `:374-395` (Notes), `:592` (legend).
- **Evidence:** `MapLegend` is called without `extras`, so the legend lists seven bands and no "No figure" key. Scotland, Northern Ireland and the 25 areas in S-01 are all hatched. The source line is `ONS – Census 2021 household composition (TS003) – England and Wales – 2021` with no `Boundaries:` part. The Notes say "Boundary version census2021 (LTLA)", but the map draws ONS December 2025 boundaries.
- **Canonical:** Housing passes `{ mark: "missing", label: "No figure" }` (`RentAreas.tsx:151`, `PriceForms.tsx:221`). Source grammar is `Publisher – series – [Boundaries: …] – geography – [period]`. Housing writes `Boundaries: ONS December 2025` (`housing/canvas/HousingExplorer.tsx:1295`).
- **Fix idea:** add the "No figure" key, add `Boundaries: ONS December 2025 (councils reorganised since the 2021 Census are not matched)` to the source, and correct the Notes line.

**S-03. Six Ready indicators have no page (S24).**
- **Where:** `sector-pages.ts:413-423` (`series` lists nine), `households-model.ts:894-905` (`DATASETS` lists ten, one of which is the page pack). No file under `web/src` mentions the six ids below.
- **Evidence:** `civil-partnership-formations` (383), `lfs-regional-households-and-families` (384), `census-household-composition-extended` (389), `households-with-dependent-children-census-2021` (390), `scotland-census-households` (391), `ni-census-households` (392). All six are in Notion as Ready and load from `postgres` (682, 4,884, 14,413, 9,268, 35 and 65,391 rows). `docs/work-plan.md` (the seven-areas table) marks areas 1, 2, 3, 4, 6 and 7 Ready partly on the strength of them, so the owner may read "Ready" as "on a page". The Scotland output-area file is the known open item and is not counted here.
- **Fix idea:** the owner decides, per indicator, either "build a view or a Data row" or "park it, and say so in the work plan". Do not close with the table as written.

**S-04. Map: no council search, and the chosen council is not in the URL (S7, S9, S15).**
- **Where:** `HouseholdsCanvas.tsx:190` (`area` is local state), `:572-584`.
- **Evidence:** Population has a `SearchControl` (`PopulationCanvas.tsx:936`) and an `area` URL key (`:1435`). Households has neither. A council can only be picked from the map or the ranked bars. Reload loses the selection, and a shared link cannot point to a council.
- **Fix idea:** copy the Population Map's search and `area` URL key.

**S-05. Headline figures ignore the Sex, Year and Family type menus (S18 "figures follow the controls").**
- **Where:** `households-living.tsx:66-81` and `households-families.tsx:49-61`.
- **Evidence:**
  - With "Living with parents" set to Men, or "by age" set to 2015, the strip still reads "Aged 20 to 34 with parents 28.7%, United Kingdom – 2025" (both sexes, latest year). The strip is built from `youngAdultsShare(young.rows, "all", "20-34")` regardless of `split` or `year`.
  - With "Number of children" set to Lone parent, the strip still shows all families (8.51m families, 14.78m children, 1.74 per family) and does not say "all families".
  - The numbers themselves are right: 28.7% in 2025 and 25.4% in 2015 reproduce from the counts, and 14.783m ÷ 8.512m = 1.74.
- **Fix idea:** either follow the menu (year, sex, family type) or label the strip "latest available, both sexes" / "all families".

### P2 (polish; list for the owner)

- **S-06. No guard when the API holds more rows than were returned.** `households-slice.ts:59` and `load.ts:54` ask for `limit=10000` and never read `count`, `returned` or `offset`. Today every request is under the cap, so nothing is lost (see section 4). Marital status has 274 rows of headroom. When a page reads Northern Ireland (65,391 rows) it must page with `offset` or filter. The API paging itself works (`/indicators/{id}/observations` returns `count`, `offset`, `returned`).
- **S-07. ELSEWHERE IN NI (`N11999999`) is not excluded in code.** No Households UI reads Northern Ireland yet, so nothing is exposed today. The cloud holds 33 `N11999999` rows. The exclusion by code must be written in the same change that builds the Northern Ireland view.
- **S-08. Acronyms in titles and Notes without a Terms entry.** "LFS estimate" is in the stage titles for Households, Families and Data (`HouseholdsCanvas.tsx:530,682`; `households-families.tsx:72-96`), but `terms.ts:35-39,52` does not list `lfs` for those views (only for the Living views). "LTLA" appears in the map Notes (`HouseholdsCanvas.tsx:374-395`) and has no entry. Spell them out in the copy rather than add a fourth term.
- **S-09. Middots and an ampersand in figure notes and meta.** `HouseholdsCanvas.tsx:299` (`UK · 2025`), `:322` (`England & Wales · Census Day 2021`), `:554`, `:636`, `:717`, `:726`; `households-model.ts:958`. The locked grammar is an en dash (`Coal – 1995`, `explorer-stage.mdc`) and Energy's `meta` uses en dashes. Migration uses middots too, so this is a People-wide pattern.
- **S-10. Team wording on a public page.** `HouseholdsCanvas.tsx:364` ("Housing owns tenure and stock; Economy owns finances.") and `:589` ("open Housing › Prices to confirm shared tiles are reachable") read as instructions to the team, not the reader.
- **S-11. A figure in the stage body.** `HouseholdsCanvas.tsx:540-545` prints "One-family households in 2025: 19.38m (66.8%)" as a bare `<p>` under the chart. It is correct (19,376,000 ÷ 29,003,000), but body text outside the chart and strip is not the pattern.
- **S-12. Data › Households and families shows only the chosen measure's kinds** (`HouseholdsCanvas.tsx:665-676`). `all_households`, `average_household_size`, couple and lone-parent households, and the second size table are served by `families-and-households` and `census-household-composition` but are on no table. The other Data tables say "every observation as published".
- **S-13. No Follow edges.** `rg 'follow='` finds none under `web/src/brand/people/`. The kickoff and handover plan Follow to People 01 TFR, Housing concealed households and Economy finances. The Notion brief ranks this last (P4), so this is deferred, not forgotten. It is recorded as a gap.
- **S-14. A year typed into the copy.** "Latest published year is 2023; marriages for 2024 and 2025 are not published yet" (`households-partnerships.tsx:174`) and "The latest year published is 2023" (`households-data.tsx:52`) go stale when ONS publishes. It is true today. Derive it from the rows.
- **S-15. No unit test covers `households-model.ts`.** The ratio, share, band and "skip small cells" functions carry most of the page's arithmetic. The numbers I recomputed all matched (see the close audit), but nothing guards them.

## 6. What is consistent

- Frame order on all six tabs: tabs, figure strip, one control row, stage, one Notes foot, Reference band.
- Tab labels follow the locked rules: sentence case, plain words, Map is second after the lead tab, Data is last, ids unchanged.
- Charts use `TimeChart`, `RankBars` and `AreaMap` only. Gaps are dashed, nothing is smoothed, units and periods are in every title. Survey, register and census sources are never joined into one line.
- Reset covers every menu. A stale URL value falls back to the first option.
- Phone width is clean at 390px.

## 7. Intentional variations to keep

- Marriages stop in 2023 and divorces run to 2025 on one strip, with each year labelled.
- Marital status and Living arrangements (couples) use England and Wales, not the UK. This is stated in titles and Notes.
- Scotland and Northern Ireland appear hatched on the England and Wales Map because the Census composition table covers England and Wales only. This is correct, but the legend must say so (S-02).
- Missing years are dashed gaps (families with children, civil partnerships and widowed people in small bands).

## 8. Minimal fix plan (not implemented)

1. S-02 and S-01: add the "No figure" key, the `Boundaries:` part and a corrected Notes line. Make the ranking list only the councils the map can draw, or label the rest.
2. S-05: make the strip follow the menus, or label it.
3. S-04: add `SearchControl` and an `area` URL key, copied from Population.
4. S-03: owner decides what to build for the six indicators.
5. P2 tidy: S-08 to S-11 (copy), S-12 (Data table), S-14 (derive the year), S-06 and S-07 (before any Northern Ireland or Scotland view).

## 9. Gate tick

**B (finishing a domain):** sweeps run, menu table attached, Explorer slots match the references, URL and Reset mostly right, `EmptyStage` right, no P0. (Keyboard walk not run.) **Not ticked**, because of P1 S-01 to S-05 (sweep fails). Follow is recorded as deferred (S-13). The owner closes the domain.
