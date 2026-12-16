# Structural Audit — People & Society Domain 04 (`Health`)

**Date:** 2026-12-02
**Scope:** People & Society Domain 04 (`Health`), read-only static audit + `tsc` / `health-model.test.mjs` verification
**Reference standards:** `docs/visual-identity.md`, `.claude/skills/exchange-domain-view/SKILL.md`, `.cursor/rules/explorer-stage.mdc`, `.cursor/skills/structural-consistency-audit/SKILL.md`, golden sectors (`web/src/brand/housing/canvas/HousingExplorer.tsx`, `web/src/brand/energy/GenerationCanvas.tsx`), and People peers (`PopulationCanvas.tsx`, `HouseholdsCanvas.tsx`)

---

## Summary

- **PASS:** 5 (Checks 4, 6, 7, 8, 9)
- **WARN:** 3 (Checks 1, 3, 5)
- **FAIL:** 1 (Check 2)

The Health domain shell, URL state, cloud loading, data honesty splits (deprivation index breaks, combined Cornwall, no national death totals, UK age-0 routing, non-causal copy), shared-file isolation, TypeScript cleanliness, and model tests are in strong shape. One required fix fails Check 2 (the Data tab `FigureRecord` omits the `period` from `formatSource`), alongside targeted warnings on Data tab 3-year period formatting, Cornwall dual-shape selection outline, Map `SearchControl` / `"No figure"` legend key, and per-stage `terms.ts` slug accuracy.

---

## Check Verdicts & Evidence

### 1. Frame, Tab Order, Notes Foot & Reference Band — **WARN**

**Passes**
- **Frame order (`ExplorerHead → FigureStrip → ControlRow → Stage`):** `web/src/brand/people/HealthCanvas.tsx:370-379` renders `<ExplorerHead>`, `<FigureStrip>`, `{controls}` (`<ControlRow>`), and `<Stage title={...} foot={stage.foot}>`.
- **Tab labels & Data tab last:** `VIEWS` (`HealthCanvas.tsx:67-73`) defines `life` ("Life and health"), `deaths` ("Deaths"), `map` ("Map"), `gaps` ("Gaps"), `data` ("Data") — plain sentence case, `Map` for geography, `Data` last.
- **Three figures per strip:** Every stage returns 3 figures (`health-life.tsx:63-67`, `health-deaths.tsx:73-76,85-89,100-104,108-115`, `health-map.tsx:61-65`, `health-gaps.tsx:73-89`, `health-data.tsx:87-91`).
- **Controls in outer `ControlRow`:** All menus sit inside `ControlRow` (`HealthCanvas.tsx:238-333`); no inline plot toggles (`showTable={false}` on `TimeChart` at `health-life.tsx:173`, `health-deaths.tsx:247`, `health-gaps.tsx:200,234`).
- **One Notes foot & Reference band:** Every stage renders one `<FigureRecord>` passed via `Stage` `foot` (`health-life.tsx:76-109`, `health-deaths.tsx:139-170`, `health-map.tsx:67-88`, `health-gaps.tsx:95-124`, `health-data.tsx:93-105`), feeding `ReferenceBand` through `StageRecordProvider` (`PeopleCanvas.tsx:69-85`, `web/src/brand/reference/StageRecord.tsx:41-61`, `web/src/brand/reference/copy.ts:46-73`). No Coverage strip, no second Notes block.
- **Map-first layout:** `health-map.tsx:108-179` uses `s.stack` with `AreaMap` first (`115-131`), `MapLegend` (`138`), inline `ReadoutCard` (`140-158`), and `RankBars` panels below (`160-177`), avoiding `geoSplit`.

**Warnings (comparison with golden Housing / Energy and `PopulationCanvas`)**
- **Missing council `SearchControl` on Map (`HealthCanvas.tsx:277-297`):** `HousingExplorer.tsx:1572-1582`, `GenerationCanvas.tsx:733-741`, and `PopulationCanvas.tsx:936-945` provide a `SearchControl` so readers can pick any authority by name. Health Map lists only the Top 10 and Bottom 10 in `RankBars` (`health-map.tsx:160-177`), leaving ~300 middle-ranked authorities unreachable except by clicking directly on the map.
- **`MapLegend` omits `"No figure"` key (`health-map.tsx:138`):** `AreaMap` draws hatched `area-missing` fills (`AreaMap.tsx:125,173-176`) for Scotland, Northern Ireland, and any suppressed councils (`deaths-registered-ew/manifest.yaml:69-70`), but `MapLegend` is rendered without `extras={[{ mark: "missing", label: "No figure" }]}` (compare `HouseholdsCanvas.tsx:911`).
- **`Stage` on Map omits `size="wide"` (`HealthCanvas.tsx:375`):** Golden `HousingExplorer.tsx:2086` and `GenerationCanvas.tsx:781` set `size="wide"` for map views; Health leaves `size="normal"` (matching `PopulationCanvas.tsx` / `HouseholdsCanvas.tsx`).
- **Map `Year` uses `MenuControl` instead of `YearSliderControl` (`HealthCanvas.tsx:285-292`):** `Explorer.tsx:676-678` prefers `YearSliderControl` for single-period map redraws (`PopulationCanvas.tsx:950`).
- **Unconditional `ResetButton` (`HealthCanvas.tsx:244,273,293,308,329`):** Rendered even when controls are at defaults (golden `GenerationCanvas.tsx:749-762` and `HousingExplorer.tsx:1548,1585` render `ResetButton` only when dirty).

---

### 2. Source Lines & Citation Keys — **FAIL**

**Fail**
- **Missing `period` on Data tab source line (`health-data.tsx:95`):**
  ```tsx
  source={formatSource("ONS", info.name, set.geography)}
  ```
  `formatSource` receives only 3 arguments (`Publisher`, `series`, `geography`), omitting `period`. Every other Health view passes 4–5 parts including period (`health-life.tsx:71-74`, `health-deaths.tsx:127-136`, `health-map.tsx:69-75`, `health-gaps.tsx:96-102`).

**Passes & Minor Notes**
- All 7 Health citation keys used in stage files exist in `PEOPLE_SOURCE` (`web/src/brand/people/citations.ts:80-93`):
  - `healthLifeAtBirth` (`80-81`) — `health-life.tsx:100`, `health-data.tsx:21`
  - `healthLifeNations` (`82-83`) — `health-life.tsx:100`, `health-data.tsx:27`
  - `healthHle` (`84-85`) — `health-life.tsx:102`, `health-data.tsx:33`
  - `healthPoor` (`86-87`) — `health-life.tsx:103`
  - `healthDeaths` (`88-89`) — `health-deaths.tsx:166`, `health-map.tsx:82`, `health-data.tsx:39,45,51`
  - `healthDeprivation` (`90-91`) — `health-gaps.tsx:119`, `health-data.tsx:57,63`
  - `healthBoundaries` (`92-93`) — `health-map.tsx:83`
- Minor note: `health-map.tsx:72` hardcodes `"Boundaries: ONS local authority districts, December 2025"` rather than reading `pack.geometry?.source`. `citations.ts:80-93` embeds edition/release/indicator id inside `method` via `peopleSource(...)` (following the Households pattern rather than `citations.ts:1-4`).

---

### 3. Glossary Slugs, `terms.ts`, `<Term>`, & No JSX Definitions — **WARN**

**Passes (verified via `Grep` across `data/glossary/terms.yaml`)**
- Every slug in `web/src/brand/people/terms.ts:72-89` and `web/src/brand/reference/copy.ts:56-69` exists in `data/glossary/terms.yaml` with `sector: people-society` or `shared`:
  - `ons` (`terms.yaml:19`), `provisional` (`239`), `confidence-interval` (`1680`), `period-life-expectancy` (`1823`), `healthy-life-expectancy` (`1834`), `years-in-poor-health` (`1845`), `deprivation-decile` (`1856`), `imd` (`1867`), `wimd` (`1878`), `slope-index-of-inequality` (`1888`), `age-standardised-rate` (`1899`), `esp-2013` (`1909`), `deaths-registered` (`1919`), `icd-10` (`1930`, unused in Wave A), `official-statistics-in-development` (`1940`).
- `<Term>` markers sit exclusively in `stageTitle` headings (never inside plots; max 2 per stage):
  - `health-life.tsx:147` (`official-statistics-in-development`)
  - `health-deaths.tsx:210,212,216` (`age-standardised-rate`, `esp-2013`, `deaths-registered`)
  - `health-map.tsx:111,112` (`age-standardised-rate`, `esp-2013`)
  - `health-gaps.tsx:173,175,219` (`deprivation-decile`, `wimd`, `slope-index-of-inequality`)
- `copy.ts:56-69` passes slugs only; no glossary definitions are hardcoded in stage body JSX (only `FigureRecord` `definition` summaries, which are the required stage descriptions).

**Warnings**
- **Wales Gaps & Data keys include `"deprivation-decile"` (`terms.ts:81,83,88`):** `gaps-wales`, `gaps-life-wales`, and `data-gaps-wales` list `"deprivation-decile"` ("One of ten equal groups..."), whereas Wales uses **quintiles** (`wimd_quintile`, "fifth", `health-gaps.tsx:107`, `health-data.tsx:64`) and renders `<Term slug="wimd">` instead.
- **`"confidence-interval"` missing from stage `terms.ts` keys that show/mention 95% intervals (`terms.ts:76,78-83,86-88`):** `95% interval` / `published 95% intervals` appear in `health-deaths.tsx:190,201` (`rate` nations, `age`), `health-map.tsx:154` (`map`), `health-gaps.tsx:115,157,167` (`gaps*`), and `health-data.tsx:52,58,64` (`deaths_age`, `dep_*`), yet `"confidence-interval"` is listed only on `healthy` (`terms.ts:74`) and `data-hle` (`terms.ts:85`). (It is listed globally in `copy.ts:67`.)
- **`"official-statistics-in-development"` missing on HLE Gaps keys (`terms.ts:80-81`):** `health-gaps.tsx:117` names "official statistics in development" when `measure === "healthy"`, and `data-gaps`/`data-gaps-wales` (`terms.ts:87-88`) include it, while `gaps` and `gaps-wales` omit it.
- **Extraneous terms on Data keys (`terms.ts:84-86`):** `data-life` and `data-hle` list `"provisional"` even though both series have only `final` rows (`life-expectancy-nations-ages/manifest.yaml:60`, `healthy-life-expectancy-uk/manifest.yaml:68`; `provisional` is absent from `copy.ts:56-69`). `data-deaths` (`terms.ts:86`) lists `"age-standardised-rate"` and `"esp-2013"` even when `deaths_count` or `deaths_age` is chosen.
- **Test coverage note (`tests/test_glossary.py:106`):** `test_people_terms_resolve()` validates every slug in `PEOPLE_TERMS.health`, but scans only `PopulationCanvas.tsx` and `MigrationCanvas.tsx` for `peopleTerms(...)` calls (Health checks its own keys in `web/scripts/health-model.test.mjs:151-167`).

---

### 4. `sector-pages.ts` & `domain-sources.ts` Alignment — **PASS**

- `web/src/brand/sector-pages.ts:436-444` (`health.series`) lists the exact 5 Health indicators:
  1. `life-expectancy-at-birth`
  2. `life-expectancy-nations-ages`
  3. `healthy-life-expectancy-uk`
  4. `deaths-registered-ew`
  5. `hle-by-deprivation-ew`
- Cross-check against loaders and UI: `loadHealth()` (`web/src/brand/people/load.ts:386-412`) reads the first three; `HealthCanvas.tsx:75-76,212-226` and `HEALTH_DATASETS` (`health-model.ts:636-718`) read `deaths-registered-ew` and `hle-by-deprivation-ew` (plus the 3 pack series). Zero unlisted series are drawn and zero declared series are unused.
- `web/src/brand/people/domain-sources.ts:11,21,43` maps `health: ["health"]` and includes `"health"` in `PeoplePackKey` and `packsFor("all")`.

---

### 5. Honesty Rules — **WARN**

**Passes**
- **No causal claims:** `Grep` for `causes?|because|due to|driven|leads to|results in|explains|responsible for|worsen|improve` across `HealthCanvas.tsx`, `health-*.ts/tsx`, and `copy.ts` (`health`) returned only two code comments (`health-deaths.tsx:5`, `health-slice.ts:17`) and `health-life.tsx:84` (`"...because subtracting two intervals would invent a range."`).
- **Survey vs register never mixed on one chart:** `health-life.tsx:51-54` plots `life` (register), `healthy` (survey), or explicitly labelled `poor` (`life - healthy`) separately; `health-gaps.tsx:58-66` plots either `healthy` or `life` per selection; `health-deaths.tsx` uses registrations only.
- **England ≠ UK; nations never summed:** `LIFE_PLACES` (`health-model.ts:122-128`), `DEATH_NATIONS` (`246-250`), `REGIONS` (`252-262`), and `GAP_PLACES` (`458-474`) keep every country/region separate, with `K04000001` labelled `"England and Wales (includes non-residents)"`.
- **UK age 0 source:** `lifeSeries` (`health-model.ts:149-150`) reads UK (`K02000001`) age 0 exclusively from `life-expectancy-at-birth`, and nations at 0 plus all places at 65 from `life-expectancy-nations-ages`.
- **National death totals excluded:** `countSeries` (`health-model.ts:314-321`) filters strictly to `REGIONS` (`geo_level === "region"`); `health-deaths.tsx:160` explicitly refers national mid-year counts to `People › Population`.
- **Deprivation index breaks:** `segmentsOf` (`health-model.ts:519-530`), `groupSegments` (`533-536`), and `siiSegments` (`539-541`) split lines by `deprivation_index` into distinct `ChartSeries` segments (`health-gaps.tsx:137-168`), and `breakRules` (`health-model.ts:579-597`) draws labelled active rules (`"Index change: <before> to <after>"`) on both charts (`health-gaps.tsx:195,229`). England (IMD tenths) and Wales (WIMD fifths) never share a chart.
- **Provisional & missingness:** `hasValue` (`health-model.ts:34-36`) excludes `null`/non-finite values rather than coercing to zero; `sortedPoints` (`131-135`), `segmentsOf` (`525`), and `poorHealthSeries` (`221`) preserve `provisional: true`; Data tables print `"—"` for nulls (`health-model.ts:726`).

**Warnings**
- **Data tab `FigureStrip` shows single end-years for 3-year windows (`health-data.tsx:85,89-90`):**
  ```tsx
  const years = data.rows.map(endYear).filter(Number.isFinite).sort((a, b) => b - a);
  ...
  { label: "Latest period", value: years.length ? String(years[0]) : "—", note: set.geography },
  { label: "First period", value: years.length ? String(years.at(-1)) : "—", note: set.geography },
  ```
  For the 5 three-year-window datasets (`life_uk`, `life_nations`, `hle`, `dep_england`, `dep_wales`), this displays `"2024"` / `"2013"` instead of `"2022–24"` / `"2011–13"` (`periodText` in `health-model.ts:44-48`), misstating the reporting period of those windows in the headline figures.
- **Cornwall selection outline highlights mainland Cornwall only (`health-map.tsx:100,121` + `AreaMap.tsx:185-192`):** `areaRates`, `mapAreas`, `mapShapes`, and `publishedCode` (`health-model.ts:362-429`) properly combine `E06000052` and `E06000053` under `"Cornwall and Isles of Scilly"`. However, `mapCode(selected)` reduces `CORNWALL_COMBINED` to `CORNWALL_PARTS[0]` (`"E06000052"`), so `AreaMap`'s `one(selected)` filter and `Find` button outline/zoom only mainland Cornwall (`E06000052`) and omit Isles of Scilly (`E06000053`) even when Scilly is clicked.
- **Minor method note (`health-life.tsx:96`):** `healthy-life-expectancy-uk/manifest.yaml:70-73` notes that `life-expectancy-nations-ages` uses complete life tables (~0.1 year difference from abridged life tables paired with HLE); `health-life.tsx:96` names the paired releases cleanly without mentioning that ~0.1 year method difference.

---

### 6. Loading, States & Cloud Completeness — **PASS**

- **Zero local-file reads at runtime:** `Grep` across `HealthCanvas.tsx`, `health-*.ts/tsx`, and `load.ts` found zero `readFile`, `store=files`, or `fetch` of `data/` paths. Data arrives through the API via `loadHealth()` (`load.ts:386-412`) and `useHealthRows()` (`health-slice.ts:43-96`).
- **10,000-row cap safety:** `readParts` (`health-slice.ts:43-49`) throws if `answer.count > answer.returned`, landing in `"error"` → `"Not available"` rather than plotting truncated data. Server-side `loadHealth()` (`load.ts:386-412`) partitions `life-expectancy-nations-ages` by `category` (`0`, `65`) and `healthy-life-expectancy-uk` by `place × band` (~24–430 rows/call, well below 10,000; note `loadSeriesPack` in `load.ts:51-62` itself does not assert `obs.count <= obs.returned`).
- **UI states:** `gateRows` (`health-shared.tsx:29-37`) handles `"Loading"` (`EmptyStage`) and `"Not available"` (on `"error"` or `rows.length === 0`); `NothingToDraw` (`43-45`) handles empty filtered/derived series (`health-life.tsx:111-126`, `health-deaths.tsx:176-178`, `health-gaps.tsx:128-134,213`); `health-map.tsx:92-98,132-136` handles empty rates (`"Not available"`) and missing geometry (`"Map unavailable"` while keeping `RankBars`).

---

### 7. Accessibility & Responsiveness (Static Check) — **PASS**

- **On-brand styling only:** Zero matches for `bo-signal`, `opacity`, `tokens.css`, or inline `style={{…}}` / fixed `px` widths across `HealthCanvas.tsx` and `health-*.ts/tsx`.
- **Semantic markup & ARIA:**
  - `ExplorerHead` uses `role="tablist"` / `role="tab"` / `aria-selected`; `MenuControl` uses Base UI `PrintSelect` (`aria-labelledby`); `ResetButton` and `Clear` / `Show all` use `<button type="button">` (`HealthCanvas.tsx`, `health-map.tsx:144`, `health-data.tsx:146`).
  - `health-map.tsx:141` wraps the focus card in `<aside className={s.stationRecord} aria-live="polite" aria-label="Area record">` and gives `AreaMap` / `RankBars` descriptive `label` / `mapLabel` strings.
  - `health-data.tsx:113-144` pairs `<p id={titleId}>` with `<table className={t.table} aria-labelledby={titleId}>`, `<th scope="col">`, and `<th scope="row">` inside `t.tableWrap` (`width: 100%; max-width: 100%; overflow: auto`, `explorer.module.css:1025-1031`).
- **Focus-visible & responsiveness:** `.bo :focus-visible` (`brand.css:360-363`) applies a 2px `--bo-signal` outline globally alongside `.viewTab:focus-visible`, `.toolBtn:focus-visible`, and `.control select:focus-visible`. Responsive grids (`generation.module.css:253-264`, `explorer.module.css:383-425`) use `minmax(0, 1fr)` and flex wrapping. *(Static check only; live browser viewport check at 390px was not run.)*

---

### 8. Shared-File Safety (`git diff` & Households Isolation) — **PASS**

All Health edits in shared files are strictly additive; `git diff` confirms Households (`HouseholdsCanvas.tsx`, `households-*.ts/tsx`), Population, and Migration blocks are untouched:
- `web/src/brand/people/PeopleCanvas.tsx` (`diff` lines 91–200; file lines `5, 19, 27, 37, 79, 92, 99, 136-137`): imports `HealthCanvas` & `HealthPack`, passes `health={hop.data.health}`, renders `<HealthCanvas pack={health} />`.
- `web/src/brand/people/load.ts` (`diff` lines 374–820; file lines `20, 23, 169, 223-228, 386-412, 481-483, 518`): adds `EMPTY_HEALTH`, `loadHealth()`, and the `"health"` branch in `peopleDomainCache` and `buildPeople`.
- `web/src/brand/people/types.ts` (`diff` lines 1039–1060; file lines `256-273`): adds `HealthPack` and appends `"health"` to `PEOPLE_READY_DOMAINS`.
- `web/src/brand/people/domain-sources.ts` (`diff` lines 300–325; file lines `11, 21, 43`): adds `"health"` to `PeoplePackKey`, `DOMAIN_PACKS.health`, and `packsFor("all")`.
- `web/src/brand/people/citations.ts` (`diff` lines 275–290; file lines `78-93`): appends the 7 `health*` keys at the bottom of `PEOPLE_SOURCE`.
- `web/src/brand/people/terms.ts` (file lines `69-89`, untracked file): appends the `health` object at the bottom of `PEOPLE_TERMS`; `households` (`32-64`) is separate.
- `web/src/brand/sector-pages.ts` (`diff` lines 1168–1178; file lines `436-444`): populates `health.series` with the 5 Health IDs (`households` at `413-429` untouched).
- `web/src/brand/reference/copy.ts` (`diff` lines 1098–1124; file lines `46-73`): adds `people.health` (`people.households` at `21-45` untouched).
- `web/src/brand/housing/atlas/model.ts` (`diff` lines 22–23, 69; file lines `67, 115`): adds `measure === "health-asmr"` breaks and formatting; all `hh-*` and other measures untouched.
- `web/src/brand/people/households*` & `HouseholdsCanvas.tsx`: zero edits from Health (`Grep` in Health files matched only 2 comments at `health-data.tsx:2`, `health-slice.ts:16`).

---

### 9. TypeScript & Health Model Tests — **PASS**

- **`cd web && npx tsc --noEmit -p .`** → exited `1`, **9 errors total**, **0 errors in Health files** (`HealthCanvas.tsx`, `health-*.ts/tsx`, or Health edits in shared files). Existing out-of-scope errors: `src/brand/housing/canvas/HousingExplorer.tsx:942` (1 error) and `src/brand/people/PopulationCanvas.tsx:248,1188,1228,1341,1381,1394,1407,1479` (8 errors).
- **`cd web && node --test scripts/health-model.test.mjs`** → exited `0`, **9/9 tests passed** (`0` failed, `0` skipped).

---

## Prioritised Fix List for Health UI Builder

### High (Blocks clean check)
1. **Add `period` to the Data tab `formatSource` call (`web/src/brand/people/health-data.tsx:95`):** pass the span of `periodText` (e.g., `2011–13 to 2022–24` or `2016 to 2025`, or earliest/latest `periodText` from sorted `data.rows`) as the 4th argument to `formatSource("ONS", info.name, set.geography, span)`.
2. **Fix Data tab `Latest period` and `First period` FigureStrip cards (`web/src/brand/people/health-data.tsx:85,89-90`):** format from `periodText(...)` of the newest and oldest row (after sorting by `period_end`), so 3-year-window datasets display `"2022–24"` / `"2011–13"` rather than `"2024"` / `"2013"`.

### Medium (Honesty, Map parity, & Glossary accuracy)
3. **Outline & zoom both parts of Cornwall and Isles of Scilly (`web/src/brand/people/health-map.tsx:100,121`, `AreaMap.tsx:185-192`):** keep the combined identity so selecting `"E06000052, E06000053"` outlines both `E06000052` and `E06000053` on the map (and fits `Find` across combined bounds) instead of dropping `E06000053`.
4. **Add council `SearchControl` and `"No figure"` legend key on Map (`HealthCanvas.tsx:277-297`, `health-map.tsx:138`):** add a `SearchControl` over the published local authorities (updating `area` in URL) so all ~300+ authorities are reachable, and pass `extras={[{ mark: "missing", label: "No figure" }]}` to `MapLegend`.
5. **Align `PEOPLE_TERMS.health` with what each stage displays (`web/src/brand/people/terms.ts:72-89`):**
   - Remove `"deprivation-decile"` from Wales keys (`gaps-wales`, `gaps-life-wales`, `data-gaps-wales`) unless Wales has a quintile term or stays strictly `"wimd"` + `"slope-index-of-inequality"`.
   - Add `"confidence-interval"` where 95% intervals are shown/noted (`gaps*`, `rate`, `age`, `map`, `data-deaths`, `data-gaps*` — or split `data-deaths` per dataset so `deaths_count` / `deaths_age` do not list `age-standardised-rate` / `esp-2013`).
   - Add `"official-statistics-in-development"` to `gaps` and `gaps-wales` (`health-gaps.tsx:117`), and drop `"provisional"` from `data-life` / `data-hle` (all rows are final).

### Low (Golden-frame polish)
6. **Match golden Map & Reset controls (`HealthCanvas.tsx:244,273,285-293,308,329,375`):** pass `size={view === "map" ? "wide" : "normal"}` to `<Stage>`, consider `YearSliderControl` for Map year (`Explorer.tsx:677`), and render `<ResetButton>` only when state differs from `DEFAULTS`.
7. **Dynamic boundary release & table-method polish (`health-map.tsx:72`, `health-life.tsx:96`, `tests/test_glossary.py:106`):** read the boundary release label from `pack.geometry?.source` instead of hardcoding December 2025; optionally note the ~0.1yr complete-vs-abridged life table difference on `poor`; include `HealthCanvas` / `health-*.tsx` in `test_people_terms_resolve()`.
