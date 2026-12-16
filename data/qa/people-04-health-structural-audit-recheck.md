# Structural Audit Re-check — People & Society Domain 04 (Health)

**Date:** 2026-12-03 · **Mode:** B re-audit (previous FAIL/WARN only, plus brief PASS regression) · **Read-only; this file is the only write.**
Previous report: `data/qa/people-04-health-structural-audit.md` (5 PASS / 3 WARN / 1 FAIL).

## Summary

- **PASS: 7 of 7 requested checks.** FAIL: 0. WARN: 0.
- Previous FAIL (Check 2, Data tab period) is **fixed**. All previous WARNs are **fixed** (Cornwall outline, Map search/legend/size/Reset, terms.ts, Data-tab period labels).
- `tsc`: 9 errors, **0 in Health or AreaMap files** (all pre-existing: `HousingExplorer.tsx:942`, `PopulationCanvas.tsx` ×8). `health-model.test.mjs`: **9/9 pass**. `britain_exchange.glossary --check`: 228 terms valid.
- Residual Low notes (not failures, unchanged): `health-map.tsx:72` and `:134` hardcode "December 2025" boundaries rather than reading `pack.geometry`; `health-life.tsx` does not mention the ~0.1 year complete-vs-abridged life-table difference; `tests/test_glossary.py:107` still scans only Population and Migration canvases for `peopleTerms` calls (Health is covered by `web/scripts/health-model.test.mjs`).

## Check verdicts

### 1. Every `formatSource` in health-*.tsx has a period — **PASS**
- `health-life.tsx:71,73,74` pass `span` (`spanOfWindows`, `:55`).
- `health-deaths.tsx:127-136` passes `span` (`spanOf(series)`, `:118`).
- `health-map.tsx:69-75` passes `String(year)` as the fifth argument.
- `health-gaps.tsx:97-102` passes `span` (`:92`, `windowLabel(min) to windowLabel(max)`).
- `health-data.tsx:98` (the previous FAIL) now passes `first to latest`, or a single value if they match.

### 2. Data-tab period labels read as windows — **PASS**
- `health-data.tsx:85-88` sorts rows by `period_end` and takes `periodText(...)` of the first and last row, replacing the old `String(endYear)`.
- `health-data.tsx:91-92` shows "Latest period" and "First period" from those values, so 3-year datasets read "2022–24" and "2011–13".
- The stage titles in life and gaps use window spans too (`health-gaps.tsx:92`, `health-life.tsx:55`).

### 3. Map: Cornwall, search, legend, size, Reset — **PASS**
- **Both outlines:** `health-map.tsx:101-102` `mapCodes()` returns `CORNWALL_PARTS` (`["E06000052","E06000053"]`, `health-model.ts:365`) when the selection is `CORNWALL_COMBINED`. `AreaMap.tsx:196-198` draws `inCodes(selectedCodes)` for several codes. `focusPlace` (`:200`) fits the bounds of all codes. Clicking either shape selects the combined code (`publishedCode`, `health-model.ts:428`).
- **Search:** `HealthCanvas.tsx:322-332` has `SearchControl` ("Find an authority") in the outer `ControlRow`. It matches by name or code over the published authorities (`:245-257`) and sets `area`.
- **"No figure" key:** `health-map.tsx:148` passes `extras={unpainted > 0 ? [{ mark: "missing", label: "No figure" }] : []}`. The hatched key appears only while a drawn area has no value. This is honest, and differs from Households only in being conditional.
- **Size:** `HealthCanvas.tsx:437` sets `size={view === "map" ? "wide" : "normal"}`.
- **Year:** the Map year is now a `YearSliderControl` (`:335-340`).
- **Reset:** every `ResetButton` is conditional on a control being off default (`:275`, `:297-310`, `:340-347`, `:362-376`, `:389`). The Map Reset also covers area and search text.

### 4. terms.ts health keys — **PASS** (`web/src/brand/people/terms.ts:75-93`)
- **Slugs exist:** all 13 distinct slugs are in `data/glossary/terms.yaml` (`provisional` 239, `confidence-interval` 1680, `period-life-expectancy` 1823, `healthy-life-expectancy` 1834, `years-in-poor-health` 1845, `deprivation-decile` 1856, `imd` 1867, `wimd` 1878, `slope-index-of-inequality` 1888, `age-standardised-rate` 1899, `esp-2013` 1909, `deaths-registered` 1919, `official-statistics-in-development` 1940). The glossary `--check` passes.
- **`confidence-interval`:** present on `healthy`, `rate`, `age`, `map`, `gaps`, `gaps-wales`, `gaps-life`, `gaps-life-wales`, `data-hle`, `data-deaths-rate`, `data-deaths-age`, `data-gaps` and `data-gaps-wales`. It is correctly absent from `life`, `poor` (derived, no interval), `count` and `data-life`.
- **`official-statistics-in-development`:** present on `gaps` (`:83`) and `gaps-wales` (`:84`), also on `healthy`, `data-hle` and `data-gaps-wales`.
- **Wales quintile keys:** `gaps-wales`, `gaps-life-wales` and `data-gaps-wales` no longer list `deprivation-decile`. Only England's `data-gaps` (`:91`) lists it, and England uses tenths.
- **Unused keys:** `provisional` does not appear in any Health list. `age-standardised-rate` and `esp-2013` appear only on `rate`, `map` and `data-deaths-rate`. `data-deaths-count` and `data-deaths-age` no longer list them. Dataset ids in `health-data.tsx:20-65` map to the split keys.
- Each list has at most four slugs; the test at `health-model.test.mjs` enforces this.

### 5. AreaMap backward compatibility — **PASS**
- `AreaMap.tsx:72` types `selected: string | string[]`. `selectedKey` (`:104`) is the string, or the array joined with `|`. `selectedCodes` is `selectedKey.split("|")`. A string with no pipe gives one code, so the single-code path `one(selectedCodes[0])` (`:196`) is the original filter. `""` still yields `one("")`.
- Hover and compare checks use `selectedCodes.includes(...)` (`:188-189`), which is equivalent for one code. "Find" is disabled when no selected code is drawn (`:236`).
- Callers still pass strings: Housing `PricesMapStage.tsx:574` (`selected`), `QualityGeography.tsx:412` (`picked ?? ""`), `Displacement.tsx:148`, `WhoOwns.tsx:176`, `SupplyGeography.tsx:213` (`area`). Households `HouseholdsCanvas.tsx:904` (`area`). Population `PopulationCanvas.tsx:1605` (`area`). Only Health passes an array (`health-map.tsx:126`).

### 6. tsc and model tests — **PASS**
- `cd web && npx tsc --noEmit -p .`: exit 2, **9 errors, 0 in Health or AreaMap files** (`HealthCanvas.tsx`, `health-*`, `AreaMap.tsx`, or the Health entries in shared files). The 9 are `HousingExplorer.tsx:942` and `PopulationCanvas.tsx:248,1188,1228,1341,1381,1394,1407,1479`, unchanged from the first audit.
- `node --test scripts/health-model.test.mjs`: **9 pass, 0 fail**.

### 7. Honesty rules — **PASS**
- **Causal wording:** a scan of `HealthCanvas.tsx` and `health-*` finds no causal claims. The only "because" is the method note at `health-life.tsx:84` (why no interval is shown on a derived figure).
- **Survey vs register:** life (register), healthy (survey) and derived poor-health stay on separate series (`health-life.tsx:51-74`). Deaths use registrations only.
- **England vs UK, nations not summed:** `LIFE_PLACES` and `DEATH_NATIONS` stay separate. `health-life.tsx:87` says "never added up; England is not the United Kingdom".
- **Deprivation breaks:** `segmentsOf` (`health-model.ts:519`) splits by `deprivation_index`, and `breakRules` (`:579`) labels the breaks. The England and Wales gap places stay separate.
- **UK age 0:** `health-model.ts:149` (`age === "0" && place.code === UK`) reads it from `life-expectancy-at-birth`.
- **No national death totals in Deaths:** `countSeries` (`:314-318`) filters `geo_level === "region"`, and `health-deaths.tsx:5` refers readers to People › Population.
- **Missing values:** the Map draws no-value areas as hatched, never as zero (`health-map.tsx:101-104,148`).

## Shared-file isolation (brief)
`sector-pages.ts:437-443` lists the five Health series. `domain-sources.ts` and `PeopleCanvas.tsx` Health entries are present. Households and Population callers are unchanged; AreaMap is the only shared edit.

## Verdict
**Gate: clean for the checks requested.** 0 FAIL, 0 WARN. Optional Low polish: the three residual notes above. This audit covers the structural checks only; Validation owns the data checks.
