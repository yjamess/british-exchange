# Close audit — People & Society Domain 04 Health

**Date:** 2026-12-03 · **Role:** close auditor (read-only; this file is the only write) · **Skill:** `.claude/skills/sector-close-audit/SKILL.md` (annotation and truth check, not a structural audit)
**Scope:** Life and health, Deaths (including Leading causes of death), Map, Gaps and Data tabs. Rules read: `docs/handover-people-04-health.md` §8, `.cursor/rules/orchestrator.mdc` (six-point definition of done), `data/qa/people-04-health-structural-audit-recheck.md` (structural checks not repeated).
**Method:** code reading of `web/src/brand/people/health-*.tsx|ts` and `HealthCanvas.tsx`; read-only GETs on the live API; `node --test scripts/health-model.test.mjs`; `britain_exchange.glossary --check`; `tsc --noEmit`. No browser pass (the skill reserves that for the owner-approved sequential run), no database writes, no loader runs.

## Verdicts

| # | Definition of done | Verdict |
| --- | --- | --- |
| 1 | Data | **PASS** |
| 2 | Frame | **PASS** |
| 3 | Definitions | **WARN** |
| 4 | Sources | **PASS** |
| 5 | Honesty | **FAIL** (one blocking item, plus WARNs) |
| 6 | Audit | **PASS** (audit complete). The close gate stays shut until the point 5 FAIL is fixed. |

## 1. Data: PASS

- **Served from Postgres.** `GET /indicators/<id>/observations?limit=1` on the production API returns `"store":"postgres"` for all six: `life-expectancy-at-birth` (86 rows), `life-expectancy-nations-ages` (43,344), `healthy-life-expectancy-uk` (146,520), `deaths-registered-ew` (29,877), `hle-by-deprivation-ew` (13,552), `deaths-by-cause-ew` (18,252, release 411). Counts equal the work-plan load records.
- **Registry and Validation.** `docs/work-plan.md` records the five Wave A rows and `deaths-by-cause-ew` as Ready (owner-approved loads 2026-12-02 and 2026-12-03). Validation reports: `people-04-health-wave-a.md`, `-wave-a-recheck.md`, `-wave-a-closeout.md` (Ready with caveats), `people-04-health-causes.md` (Not Ready, then Ready with caveats after the re-check R1 to R7). Every manifest carries its own `notion_registry_url`. I did not re-read the Notion rows; the status is taken from the work plan.
- **No local-file fallback in the Health UI.** `load.ts` `loadHealth()` reads series through the API (`loadSeriesPack` / `loadSeriesParts`). The Deaths, Map, Gaps, Data and causes tabs read through `useHealthRows` to `fetchObservations`, and an under-capped or failed request gives "Not available", never a partial chart. A search of the Health files for `readFile`, `fs.`, `store=files` and `data/` finds nothing. Map geometry comes from the shared pack `regions.boundaries-display` (Supabase Storage via the API).
- **Spot checks against the live API.** UK age 0 in `life-expectancy-nations-ages`: 0 rows (age 65: 86 rows), so UK age 0 can only come from `life-expectancy-at-birth`. LC41 in England: 26 rows, one title ("Suicide and injury/poisoning of undetermined intent"), one range ("X60-X84, Y10-Y34"). LC47: one range ("U07.1, U07.2, U10.9, U12.9"). England causes: 47 leading-cause groups, statuses `final` and `missing` only.
- **Tests.** `health-model.test.mjs` 11 of 11; glossary `--check` 228 terms valid; `tsc` shows the same 9 pre-existing errors (`HousingExplorer.tsx:942`, `PopulationCanvas.tsx` ×8), none in Health or `AreaMap.tsx`.

## 2. Frame: PASS

Every tab returns through the single return in `HealthCanvas.tsx`: `ExplorerHead` → `FigureStrip` → `ControlRow` → `Stage` (one `foot`), the order of the Housing and Energy explorers. Menus, the year sliders and the authority search sit in the outer `ControlRow`; Reset buttons are conditional. The causes view did not regress the structural checks: it uses the same outer controls (Show, Place, Year), `s.stack` / `s.panel` sections with `explorerClasses.stageTitle` headings, `TimeChart` with `showTable={false}`, one `FigureRecord` foot, no `Coverage` strip.
Nit: choosing a cause happens by clicking a bar in the stage body (and "Show all causes" is a text button in the body). It is a selection like the Map's area click, not a menu, so I do not count it as drift; 47 causes would not fit a menu.

## 3. Definitions: WARN

- **Passes.** All 13 distinct slugs in `terms.ts` `health` exist in `terms.yaml` (including `icd-10`, line 1930). Every key a stage asks for exists (`life`, `healthy`, `poor`, `rate`, `count`, `age`, `map`, `causes`, `gaps*`, `data-*` including `data-deaths-cause`). Each list has at most four slugs. All Term markers in JSX use registry slugs; no definition is written in JSX. `reference/copy.ts` `health.terms` lists every slug and adds `ons`, so the Reference band carries them all.
- **Open item (WARN, not blocking).** `citations.ts` `healthBoundaries` still names "December 2025 boundaries (ultra-generalised, UK)" as a fixed string. It is accurate today: the live pack `regions.gb-boundaries-source` says "December 2025 boundaries; source updated 29 April 2026". The stage line already reads the label from the pack (`boundaryLabel`), so only the citation can drift.
- **Nit.** The `causes` and `data-deaths-cause` term lists include `age-standardised-rate` and `esp-2013` in count mode, where the stage text does not use them (the structural re-audit removed the same pattern elsewhere). "Underlying cause of death" is a term of art with no glossary row; the foot explains it in a sentence.

## 4. Sources: PASS

- `sector-pages.ts` health `series` lists all six ids: `life-expectancy-at-birth`, `life-expectancy-nations-ages`, `healthy-life-expectancy-uk`, `deaths-registered-ew`, `hle-by-deprivation-ew`, `deaths-by-cause-ew`.
- Every stage builds its source line with `formatSource` (publisher – series – geography – period): Life, Deaths and Map (boundaries named), Gaps, Data (first to latest period), causes (`2013 to 2025`). `citations.ts` has a chart foot for each: `healthLifeAtBirth`, `healthLifeNations`, `healthHle`, `healthPoor`, `healthDeaths`, `healthDeathsByCause`, `healthDeprivation`, `healthBoundaries`.
- Derived figures say so: Years in poor health is labelled "derived; no interval" in the strip, the stage title, the foot (`British Exchange` as publisher) and the Reference band `sourcesNote`.

## 5. Honesty: FAIL

### Blocking

**H-1. Rates built on fewer than 20 deaths are drawn as solid, unflagged values in Leading causes.** `health-model.ts` `drawnValue` withholds a rate only for LC41 (`flag_u` or fewer than 20 deaths). For every other cause it draws the value. In the live API, 352 Wales and 66 England leading-cause rows carry `flag_u` (for example LC06, LC08, LC11, LC13, LC15, LC22, LC39, LC44 in Wales); all 642 flagged rows in the series rest on 3 to 19 deaths. The Validation report (`people-04-health-causes.md`, caveat 3) says the UI must carry this, and the Map and the Data tab for `deaths-registered-ew` do flag low reliability. Here there is no mark on the bar or the line, nothing in the `causes` foot, and the Data tab's causes table has no flag column. A reader will take a three-death rate in Wales as a measured rate.
*Fix (owner picks):* (a) withhold flagged rates in the bars and lines and say so in the foot (matches the LC41 rule, simplest); or (b) draw them with the shared low-reliability mark (dotted or hatched) and add a Reliability column and one foot sentence. Counts are not affected.

### Warnings (not blocking)

- **W-1. Data tab, causes table: no stage-level LC41 / LC47 notes.** The table shows LC41 rows with the publisher title and an ICD-10 column (so the range is visible per row, no method of death, no "suicides"). The Data foot has no LC41 definition, support line or LC47 caveat. The Samaritans line and the title-only statement are in the domain Reference band (`copy.ts` `health.know`), which shows on every tab, so the rule is met at page level. Add one sentence to `INFO.deaths_cause.note` in `health-data.tsx` so the foot matches the Leading causes foot. The note also prints "Manifest id: deaths-by-cause-ew" on screen; drop it.
- **W-2. National registered totals.** The causes view shows an England all-causes registered count (and the Data tab holds E&W combined counts at 570,988 for 2025). Ruling 5 kept national calendar-year totals out of `deaths-registered-ew` because People 01 holds mid-year totals. Nothing draws the two bases together, so the stated rule holds, but the causes foot does not point to People › Population or label the basis difference. Owner decision: leave, or add one pointer sentence.
- **W-3. Typed year in copy.** The causes foot says "Every year, 2025 included, is final"; it goes stale when 2026 is loaded.

### Checked and clean

- **Causes:** no causal wording anywhere in the Health files (searched for because, due to, caused, drives, leads to, explain, improving, and similar); the foot says classifications "are not an account of why any one person died". The only method wording is about coding changes in 2020 and 2022, hedged ("can come from coding").
- **LC41:** published title only; "suicide" appears only in "not the ONS definition of suicide"; no method of death or single-code rows (Validation DBC-5, live API one range); the 20-death rule is coded and tested (11/11); minimum stored count is 48 so it withholds nothing today; Samaritans 116 123 sits under the list, under the chosen-cause chart for LC41, in the foot and in the Reference band.
- **LC47:** range "U07.1, U07.2, U10.9, U12.9" is in the live data and the foot, with the Series DR Table_4 `U12.9` caveat and "not drawn on one chart".
- **Residents-only England and Wales rate:** not stored, not read (`CAUSE_NATIONS` is E92000001 and W92000004 only); England and Wales are separate lines and never added; the E&W combined rows appear only as labelled counts on the Data tab ("includes non-residents").
- **Nations never summed; England is not the UK** (Life foot, Gaps foot, Reference band). **UK age 0 from `life-expectancy-at-birth`** (live API confirms none in nations-ages).
- **Deprivation:** each index vintage is its own stretch with a labelled "Index change: IMD 2019 to IMD 2025" rule; England (IMD tenths) and Wales (WIMD fifths) never share a chart; the range and slope index are the published values, not subtractions.
- **Cornwall and Isles of Scilly:** one combined area on the Map, outlines on both parts, named once; the Data tab renames the combined code. **Gaps visible:** `TimeChart` gaps default to dashed; missing rates show no bar ("not the same as zero"); the Map hatches areas with no value. **Provisional:** none in these series (all `final`); the code carries the flag if one appears.
- **Survey vs register:** Life (register), Healthy (survey) and Deaths (registrations) stay on separate series. The one mix, Years in poor health, is a disclosed derived figure with no interval.
- **Units and periods** are labelled on every title and strip note (three-year windows read "2022–24"; years, per 100,000, per 1,000, counts).

## 6. Audit

This report is the close audit. The structural audit (`people-04-health-structural-audit-recheck.md`) passed 7 of 7 and the causes view did not regress it. **Not checked:** a browser pass of the rendered tabs and console (the owner skipped browser checks for this build); the Notion Registry rows directly; rendered Reference band text.

## Owner's decisions to close

1. **H-1 (blocking):** choose (a) withhold or (b) flag rates under 20 deaths in Leading causes. A re-check by this auditor or the structural auditor follows.
2. **W-1 and W-2:** whether to add the LC41 / LC47 sentence to the Data foot (recommended) and a pointer to People › Population on the basis of national totals.
3. **healthBoundaries:** accept the fixed string as accurate until the next boundary release, or have the citation read the pack.

## Open items that do not block close

- **10 December 2026 re-pin** of `life-expectancy-at-birth` and `life-expectancy-nations-ages` (2023–25 tables), together. It changes `citations.ts` (`healthLifeAtBirth`, `healthLifeNations` name "2022 to 2024 edition; released 10 December 2025"), the handover §8 note, and the Reference copy. Re-read OSR register row 743 the same day.
- **MBRRACE-UK:** written permission from HQIP still outstanding; both Registry rows stay Blocked; out of scope for this close.
- **Causes manifest `open_questions` entries 1 to 3** are orchestrator decisions and should move to a `decisions` key (Validation R6); entry 4 is a note. Stale lines remain in `validation_notes.md` (line 33 and line 46).
- **Notion brief progress update** for Domain 04 (Wave A, B causes view, close).
- **Work plan housekeeping:** PE-G2-04A to 04D still read "todo" below the dated entries; update them to done.
- **Cross-domain:** the Housing-owned `health-asmr` break in `housing/atlas/model.ts` (accepted additive; move to `health-model.ts` if Housing wants it clear); `tests/test_glossary.py` still scans only the Population and Migration canvases (Health is covered by `health-model.test.mjs`); `life-expectancy-at-birth` has no `data/qa/people-04-*` report of its own (a pre-existing Ready series); no glossary row for the Welsh quintile; `suicides-uk` (Wave D) is the only place the word "suicides" may be used.
- **Later waves:** Wave B Scotland and Northern Ireland deaths, local-area life expectancy, blocks and age bands for causes (Wave E).


## Re-check after H-1 fix (2026-12-06, orchestrator)

Owner ruled: withhold the rate where `flag_u` is set or fewer than 20 deaths stand behind it; show the count with a note.

| Check | Verdict | Evidence |
| --- | --- | --- |
| H-1 rate withhold | **PASS** | `rateWithheld` in `health-model.ts` (~410) returns true on `flag_u` or count &lt; 20. `causeBars` / `causeCell` / `causeLines` / `causeWithheldYears` keep those rates out of charts and lists and keep the count. `health-causes.tsx` shows a withheld table and strip notes with `RATE_WITHHELD`. Live curated file: 418 leading-cause ASMR rows carry `flag_u` (66 England, 352 Wales). |
| Data-tab LC41 / LC47 | **PASS** | `health-data.tsx` `deaths_cause.more` carries the LC41 (no method of death; Samaritans 116 123), LC47 (U12.9 caveat) and withhold sentences; the Notes foot spreads `info.more`. |
| Mid-year pointer | **PASS** | `health-causes.tsx` method notes point to People › Population for mid-year totals and say the two are never on one chart. |
| Status from data | **PASS** | `causeStatusNote` reads `observation_status` from the rows; no hard-coded "2025 is final". |
| Tests | **PASS** | `node --test scripts/health-model.test.mjs` 12/12 (includes a flagged-rate withhold test). |

**Close gate:** H-1 is cleared. Honesty point 5 moves to **PASS**. Remaining items are non-blocking (10 Dec re-pin; MBRRACE HQIP).

### Housekeeping closed (2026-12-06, orchestrator)

| Item | Done |
| --- | --- |
| Causes `open_questions` 1–3 → `decisions` | Yes — Validation R6; LC03/LC38 title note left in `open_questions` |
| Notion brief progress | Yes — [04 · Health](https://app.notion.com/p/41c65471768581f5b4afceac411d742a) rewritten 6 December 2026 |
| `healthBoundaries` citation | Yes — now includes `source updated 29 April 2026; regions.gb-boundaries-source` |}
