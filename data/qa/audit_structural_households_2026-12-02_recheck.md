# Structural and visual audit, round two: People › Domain 03 Households & Family Life

Date: 2026-12-02. Mode: read-only (Mode B of `.cursor/skills/structural-consistency-audit/SKILL.md`). No source file, Notion page, cloud table or git state was changed. This file and the close-audit recheck are the only files written.

**The owner closes the domain. This audit does not.** It only reports what the code, the served data and the browser show today.

## Verdict

**Pass with open items. Zero P0, zero P1.** All five first-round P1s (S-01 to S-05) are fixed. 18 P2 findings and 1 P3 remain (8 carried over from round one, 10 new). None of them wrongs a number or hides a gap.

| Severity | Count | Meaning |
| --- | --- | --- |
| P0 | 0 | Wrong number, broken page, or data not from the cloud |
| P1 | 0 | Breaks the standard (missing key, menu that does nothing, unlabelled gap) |
| P2 | 18 | Polish, wording, accessibility, drift between code and docs |
| P3 | 1 | Housekeeping |

## What was run

| Check | Result |
| --- | --- |
| `uv run python -m britain_exchange.glossary --check` | **228 terms valid** |
| `uv run pytest -q` | **130 passed, 1 error.** The error is `tests/test_policy_records.py::test_pledges_load_with_existing_event_ids`, caused by `data/energy/gb-half-hourly/manifest.yaml` missing `indicator_id`, `source_url`, `series_id`, `update_cadence`. That file is Energy's, outside Households. |
| API (`:8000`) and `next dev` (`:3000`) | Started for the browser checks, stopped at the end. |
| Browser | One tab of my own in the in-IDE browser. |

### Limits of the browser checks (read these before trusting "pass")

- **No screenshots.** The IDE browser window is hidden, so `browser_take_screenshot` and `Page.captureScreenshot` time out. Everything below is from the DOM, computed styles, CDP queries and served data. I did **not** see the page. Northern Ireland shading and the `labelSide` tab position are therefore **not visually confirmed**.
- **Key presses are untrusted events.** Tab does not move focus and Enter on a native button does nothing. Keys the page's own JavaScript handles (ArrowDown, ArrowUp, Escape, Enter inside the combobox lists) do work. So Tab order was **not** tested by pressing Tab.
- **The Nations compared map is a canvas.** Its values cannot be read as text. Synthetic clicks did not select a nation. I recomputed the Nations values from the served rows but could not read them off the page.
- **Phone width** was measured by loading each tab in a 390 px wide frame, not on a real phone.

## Keyboard walk (what I pressed, what happened)

Page: `/people?domain=households&view=atlas&measure=one_person_share`.

| # | Control | Pressed | Result |
| --- | --- | --- | --- |
| 1 | Measure menu (Stage control) | ArrowDown | List opens, first item highlighted. |
| 2 | Measure menu | ArrowDown twice | Highlight moves to "Lone-parent share". Nothing is chosen yet. |
| 3 | Measure menu | Enter | Lone-parent share chosen; URL gains `measure=lone_parent_share`; the title changes. |
| 4 | Measure menu | ArrowDown, then Escape | List closes; value unchanged. Focus drops to `<body>` (see N-08). |
| 5 | Find a council (search combobox) | typed `wes` | 12 suggestions listed; first highlighted; `aria-expanded=true`. |
| 6 | Search combobox | ArrowDown (one press per call) | Highlight moves one row each press (West Berkshire to West Devon to West Lancashire). **The URL does not change.** |
| 7 | Search combobox | Escape | List closes; the typed text stays; the chosen council is unchanged (Barrow-in-Furness). Focus stays in the box. |
| 8 | Search combobox | ArrowDown | List reopens, highlight moves to West Lindsey. |
| 9 | Search combobox | Enter | West Lindsey chosen; URL gains `area=E07000142`; the box clears and shows the council in the placeholder; focus stays in the box. |

A confusing result earlier in the session (the URL gaining `area=` "after ArrowDown") was my own mistake: I sent ArrowDown and Enter in one batch and the two ran together. Run one at a time (rows 6 to 9) the box behaves correctly: ArrowDown only moves the highlight.

Not tested because of the tool limit: Tab and Shift+Tab order, Enter on the Reset and Clear buttons, Space on buttons, and the ranked-bar buttons. These need a real keyboard.

## Round-one findings: status

### P1s

| ID | Round one | Now | Evidence |
| --- | --- | --- | --- |
| S-01 | Map drew today's boundaries; 19 councils had no shape | **Fixed** | `HouseholdsCanvas.tsx:910` passes `boundaries={{ tiles: CENSUS_2021_TILES, places: pack.places }}`. The tile layer `lad` has 331 features. Each Map measure has 331 of 331 councils with a shape. The "not drawn" sentence no longer shows (`boundaryNote`, `HouseholdsCanvas.tsx:396`). |
| S-02 | No key, no `Boundaries:` part, wrong Notes | **Fixed** | `:925` "No figure" key only when `blank > 0`; `:569` `Boundaries: ONS Local Authority Districts, December 2021 boundaries (BGC, generalised 20 m)`; Notes name the 2021 set. One caveat in N-10: the source line is not printed on any sector page (shared template). |
| S-03 | Six Ready indicators on no tab | **Fixed** | 383 on Partnerships (Civil partnerships formed); 384 as the Place menu on Households (checked for London); 389 as four Map measures; 390 as the Map council record (Barrow-in-Furness, rank 8 of 331); 391 and 392 as the Nations compared map. Each has a citation (`citations.ts`), a terms entry and a line in the domain's `series` (`sector-pages.ts`). The Data tab does not list them yet (expected, see S-12). |
| S-04 | No council search, no `area` in the URL | **Fixed** | `SearchControl` "Find a council" (`HouseholdsCanvas.tsx:728`); `area` read and written (`:185`, `:207`). A non-matching `area` in the URL is ignored. Walked by keyboard above. |
| S-05 | Strips ignored the Sex, Year and Family type menus | **Fixed** | Families, Number of children, Lone parent: strip 1.95m, 3.18m, 1.64, labelled "lone parent families", all match the rows. Living with parents, Men: 34.9%, 30.5% (2015), 2.33m, labelled "men", all match the rows. |

### The ten P2s

| ID | Round one | Now |
| --- | --- | --- |
| S-06 | `limit=10000` and no check of `count` | **Open.** `households-slice.ts:59` unchanged. Safe today, but not by a wide margin: in round one Marital status had 274 rows of headroom under the 10,000 cap. The API now supports `offset`, but the hook does not use it. |
| S-07 | `N11999999` not excluded | **Fixed.** `NI_NOT_A_PLACE` in `households-model.ts`; the Nations map drops it. |
| S-08 | "LFS estimate" in titles with no Terms entry; "LTLA" in Notes | **Partly fixed.** "LTLA" is gone. "LFS estimate" is still in the titles at `HouseholdsCanvas.tsx:835` and `:1056`, `households-families.tsx:76,83,88,100`, `households-living.tsx:182,216,276`, but `terms.ts:35` (`anatomy`), `:44` (`anatomy-place`), `:45` (`families-type`), `:46` (`families`), `:60` (`data`) do not list `lfs`. Only the Living views do. |
| S-09 | Middots and an ampersand in meta | **Changed.** Ampersands are gone from the UI text. Middots remain: `HouseholdsCanvas.tsx:862, 1009, 1091, 1100`, `households-model.ts:1215`. Golden sectors use an en dash. |
| S-10 | Team wording on a public page | **Fixed.** Both sentences are gone. |
| S-11 | A figure in the stage body | **Open, and one more.** `HouseholdsCanvas.tsx:847` (one-family households) and now `:979` (census dates under the Nations map). Both are `<p className={t.stageTitle}>`. |
| S-12 | Data tab shows only the chosen measure's kinds | **Open.** `HouseholdsCanvas.tsx:1043` unchanged. `DATASETS` (`households-model.ts:1150-1161`) lists 10 datasets and none of the six new indicators. |
| S-13 | No Follow edges | **Open (deferred).** `rg 'follow='` finds none under `web/src/brand/people/`. |
| S-14 | A year typed into copy | **Open.** `households-partnerships.tsx:187,208` and `households-data.tsx:52` ("2023"). True today. |
| S-15 | No unit test for `households-model.ts` | **Open.** No `*households*.test.*` under `web/`. |

## New findings

All P2 unless stated. Each says what, where, the evidence and why.

- **N-01. Counts from 1,000 to 9,999 are rounded to the nearest thousand.** Root cause: `fmtPeopleCompact` at `households-model.ts:56` uses `toFixed(0)` for thousands. Evidence: civil partnerships formed in 2023, All couples, is 7,547 in the served rows (`CPF-T1`) and the chart end label reads "8K". Opposite-sex 6,179 would read "6k". The number is not wrong, but one figure of precision is lost on exactly the series built this round. Fix the formatter (for example one decimal below 10,000), not each chart.
- **N-02. `docs/visual-identity.md` is stale.** Its Maps section lists only the `boundaries` and `gb-basemap` tiles. The code now has a third set, `boundaries-2021` (`map/ink.ts:19`, `InkMap.tsx:143`, `AreaMap.tsx`). Per the orchestrator rule, shipped code wins; fix the doc.
- **N-03 (P3). The PMTiles metadata carries laptop paths.** The tile file's embedded metadata names a local build path. Harmless to readers, but it is a path leak in a public file. Rebuild the tile with clean metadata when next regenerated.
- **N-04. The cloud's `status_note` for `families-and-households` is stale.** The detail route now returns `status_note` (`src/britain_exchange/api.py` about lines 544 and 593) but the cloud copy does not match `data/people/families-and-households/manifest.yaml:33`. Re-publish the manifest note.
- **N-05. The API page cap applies only when `limit` is sent.** With no `limit` the route returns every row (`api.py` around the observations route, `MAX_PAGE_SIZE = 10_000` is checked only on the `limit` parameter). Today the Households tables are small. A caller that omits `limit` on a big table (Northern Ireland has 65,391 rows) would get everything. Give `limit` a default equal to the cap.
- **N-06. The label "Married couples with dependent children" leaves out civil-partnership couples.** The connector's source category is "Married or civil partnership couple: Dependent children" (`src/people/connectors/census_household_composition_extended.py:99-106`). `terms.ts` covers it through `map-married-children`, but the menu label (`households-model.ts:115`) and Map title do not say it. Say "Married or civil partnership couples" in the label.
- **N-07. Nations compared values cannot be read without the mouse.** The map is a canvas with no text for each nation (`RegionMap`), and I could not select a nation by synthetic click. The values appear only in a caption after a click. Add the four values as text under the map.
- **N-08. Focus is lost after choosing from, or closing, a menu.** After Enter on a Measure item, and after Escape, `document.activeElement` is `<body>`, not the trigger (`MenuControl`/`PrintSelect` in `web/src/brand/template/Explorer.tsx`). I could not compare with a golden sector in this session, so I do not know if it is shared. The search combobox keeps focus correctly.
- **N-09. The search combobox does not set `aria-activedescendant`.** `Explorer.tsx:556-574`: ArrowDown and ArrowUp move `active` and set `aria-selected` on the row, but the input has no `aria-activedescendant`, so a screen reader is not told which row is highlighted. Shared template.
- **N-10. The source line is not printed on sector pages.** `FigureRecord` returns null on sector pages and sends notes to the Reference band; the `source` prop is not shown. So the `Publisher – series – geography – period` line, including `Boundaries:`, is built but is only in the Reference band. This is true for the golden sectors too, so it is a template choice, not a Households defect. Recorded because the S-02 fix is only visible there.
- **N-11. Reference band copy still says the sector is mostly UK.** `web/src/brand/reference/copy.ts:23` ("Most figures about living arrangements, families and young adults come from the Labour Force Survey ... in the United Kingdom") and no line saying marriages stop in 2023 (round-one C-01 and C-02). The Census maps and partnership series are England and Wales.

## Checklist verdict by section

| Section | Verdict | Note |
| --- | --- | --- |
| Frame (`ExplorerHead` > `FigureStrip` > `ControlRow` > `Stage`) | Pass | Same shell as the golden sectors, six tabs. |
| Controls and menus | Pass with open item | Every menu option draws something (see the menu table). N-08, N-09 are accessibility notes. |
| Charts (`TimeChart`, `RankBars`, bands, gaps) | Pass with open item | Gaps are dashed or left blank, not zero. N-01 (rounding). |
| Maps (`AreaMap`, `RegionMap`) | Pass | 331 of 331; "No figure" key; Boundaries in the source line; NI shading not visually confirmed. |
| Notes foot and Terms | Pass with open item | S-08 (`lfs` not listed on five views). Glossary check passes. |
| Sources and citations | Pass | Six new series each have a citation, a terms entry and a `series` line. |
| Honesty (survey vs census, England vs UK, provisional, no causes) | Pass | A search for cause words in Households files finds one hit, `HouseholdsCanvas.tsx:583` ("uncertainty is higher ... because the samples are smaller"), which explains survey uncertainty, not a trend. `ELSEWHERE IN NI` excluded. England is never labelled UK. S-14 and N-06 are wording notes. |
| Data tab | Pass with open item | S-12; six new indicators not listed (expected). |
| Phone width (390 px) | Pass | See below. |
| Docs | Open item | N-02. |

### Menu table (every option checked against served data)

| Tab | Menu | Options | Result |
| --- | --- | --- | --- |
| Households | Measure | Household type, Family type, Household size | Each draws. |
| Households | Place (household size and family type) | UK, 9 regions, England, Wales, Scotland | London household size checked (3.68m households). |
| Map | Measure | 9 | Each has 331 of 331. Scotland and NI appear in Nations compared only for the three size measures (`isNationMeasure`, `households-model.ts:338`). |
| Map | Find a council | 331 councils | Walked by keyboard. |
| Families | Measure, Family type | 5 measures; family type on Number of children | Strip follows Family type. |
| Partnerships | Measure, Couples | includes Civil partnerships formed | Draws 2006 to 2023, gap for 2019. |
| Living arrangements | Show, Sex, Year | 4 measures | Strip follows Sex and Year. |
| Data | Dataset | 10 | Loads. |

## Numbers recomputed from served rows, compared with the page

| Tab | Figure | Rows | Page | Match |
| --- | --- | --- | --- | --- |
| Families | Families with children, all, UK 2025 | 8,512,000 | 8.51m | Yes |
| Families | Dependent children / per family | 14,783,000; 1.7367 | 14.78m; 1.74 | Yes |
| Families | Lone parent: families, children, per family | 1,946,000; 3,183,000; 1.636 | 1.95m; 3.18m; 1.64 | Yes |
| Living arrangements | Men 20 to 34 with parents, 2025 | 2,328,000 / 6,678,000 = 34.86% | 34.9%; 2.33m | Yes |
| Living arrangements | Same, 2015 | 1,977,000 / 6,477,000 = 30.52% | 30.5% | Yes |
| Households | London 2025: households, one-person share, average size | 3,683,000; 1,076,000 / 3,683,000 = 29.21%; 2.46 | 3.68m; 29.2%; 2.46 | Yes |
| Households | London size bars 1 and 2 persons | 1,076,000; 1,148,000 | 1.08M; 1.15M | Yes |
| Partnerships | Civil partnerships formed 2023, all couples | 7,547 | "8K" | Value right, rounded (N-01) |
| Map | One-person share, married-children share, four-plus share, Allerdale and Barrow-in-Furness records (earlier in this session) | recomputed from the rows | matched | Yes |
| Nations compared | One-person share: England 30.09%, Wales 31.89%, Scotland 37.06%, NI 30.52%. Five-plus share: 6.99%, 5.56%, 4.25%, 8.95% | recomputed from rows (E and W from TS017, Scotland `UV406`, NI `MS-E02`) | not readable on the page (canvas) | **Not compared on the page.** The legend bands ("Below 5.0%" and "9.0% and above") are consistent with those values. |

## Phone width (390 px, in a 390 px frame)

All seven views loaded (Households, Map twice, Families, Partnerships with civil partnerships, Living arrangements, Data): `scrollWidth` 390 equals `clientWidth` 390, so the page never scrolls sideways. The only elements wider than 390 px are the sector rail list and the header scramble text, both shared and clipped. The Map and Nations panel were measured after a fixed wait of 6.5 seconds; I did not confirm in the frame that the map tiles had finished drawing.

## Expected and still open (not failures)

NRS written confirmation of the dash as zero (draft `docs/drafts/nrs-dash-confirmation-query.md`, unsent); the Scotland output-area page is not built (the signed-link route exists, no page reads it); marriages 2024 and 2025 unpublished; Data-tab rows for the six new indicators; two manifests with a registry link without `/p/`; no Follow edges; the energy and migration manifest flags (outside Households); `tsc` errors in `HousingExplorer.tsx` and `PopulationCanvas.tsx` (out of scope).

## Not inspected

Screenshots of any tab; NI shading and the `labelSide` position; Tab order; Enter and Space on Reset, Clear, and the ranked-bar buttons; real-phone rendering; contrast ratios; the Households tab with every Place and Measure combination (London was checked).
