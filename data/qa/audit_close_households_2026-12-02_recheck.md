# Sector close audit, round two: People › Domain 03 Households & Family Life

Date: 2026-12-02. Read-only. Follows `.claude/skills/sector-close-audit/SKILL.md` and the six conditions in `.cursor/rules/orchestrator.mdc` ("A domain is done only when all of this is true"). Companion file: `data/qa/audit_structural_households_2026-12-02_recheck.md` (it holds the keyboard-walk log, the full finding list with file and line, and the limits of the browser checks).

**The owner closes the domain. This audit does not close it, and nothing here changes the registry or the work plan.**

## Verdict

**Ready for the owner to decide. No blocking finding.** Six conditions: 0 fail, 5 pass with open items, 1 pass (Frame). The five first-round blockers (S-01 to S-05) are fixed. The remaining items are wording, one rounding rule, one stale cloud note and deferred work, all listed below.

| # | Condition | Verdict |
| --- | --- | --- |
| 1 | Data | **Pass with open items** |
| 2 | Frame | **Pass** |
| 3 | Definitions | **Pass with open item** |
| 4 | Sources | **Pass with open items** |
| 5 | Honesty | **Pass with open items** |
| 6 | Audit | **Pass with open item** (both audits run; owner decision pending) |

## 1. Data: pass with open items

- **Registry.** All 15 Households releases are Ready in the Notion registry. Ten matched on Series ID and five on registry URL (read-only query). `sector-pages.ts` lists all 15 ids in the Households domain's `series`.
- **Cloud.** Every series I fetched through the API this session came back with `store: postgres` (young adults, families with children, civil partnerships 682 rows, LFS regional 407 rows, census household size, Scotland 35 rows, Northern Ireland 33 rows). No series used a local-file fallback. Map packs `regions.census-2021-boundaries-display` and `regions.census-2021-places` and the tile `/tiles/boundaries-2021.pmtiles` load from the cloud.
- **QA.** I did not re-run Validation. I relied on the Ready status (which the process only gives after QA passes) and on the numbers I recomputed (see condition 5).
- **Tests.** `uv run python -m britain_exchange.glossary --check`: 228 terms valid. `uv run pytest -q`: 130 passed, 1 error, from `data/energy/gb-half-hourly/manifest.yaml` (missing four required fields). That is Energy's file, not Households.
- **API.** Offset paging works (cap 10,000 per request); the detail route returns `status_note`; the signed-link route for the Scotland output-area file exists and no page reads it.

Open items:
- The cloud's `status_note` for `families-and-households` does not match the manifest (`data/people/families-and-households/manifest.yaml:33`). Re-publish.
- The API cap applies only when `limit` is sent; a call without `limit` returns every row. Matters for Northern Ireland's 65,391-row table.
- NRS written confirmation of the dash as zero is pending (draft unsent).
- Two manifests have a registry link without `/p/` (`data/people/census-household-composition/manifest.yaml:46` is one).
- The Scotland output-area page is not built. Marriages 2024 and 2025 are unpublished.
- `households-slice.ts:59` asks for `limit=10000` and never reads `count` (S-06).

## 2. Frame: pass

Explorer shell copied from the golden sectors: `ExplorerHead`, `FigureStrip`, `ControlRow`, `Stage`, one Notes foot (published to the Reference band). Six tabs: Households, Map, Families, Partnerships, Living arrangements, Data. Headline strips follow the Sex, Year and Family type menus (S-05, checked on Families and Living arrangements). At 390 px width no tab scrolls sideways. Keyboard: Measure menu and council search open, move, choose and close with arrows, Enter and Escape. Open accessibility notes N-08 and N-09 are in the structural report; they do not break the frame.

## 3. Definitions: pass with open item

- Glossary check passes (228 terms). The Households keys in `terms.ts` (lines 34 to 63) cover the new Map measures (`map-children`, `map-married-children`, `map-cohabiting-children`, `map-lone-parent-children`) and `anatomy-place`.
- Open: "LFS estimate" is in the stage titles of Households, Families and Data but `lfs` is not listed in `terms.ts` for `anatomy` (:35), `anatomy-place` (:44), `families-type` (:45), `families` (:46) or `data` (:60). Only the Living views list it. The acronym is used without a Terms entry on those views. (First-round S-08, partly fixed: "LTLA" is gone.)

## 4. Sources: pass with open items

- The six new series each have: a citation (`citations.ts`: `civilPartnerships`, `lfsRegional`, `censusCompositionExtended`, `censusDependentChildren`, `scotlandCensusHouseholds`, `niCensusHouseholds`), a Terms entry, and a source line with a `Publisher – series – geography – period` shape.
- The Map source line carries `Boundaries: ONS Local Authority Districts, December 2021 boundaries (BGC, generalised 20 m)` (`HouseholdsCanvas.tsx:569`). The Notes name the 2021 set and say every council with a figure has a shape.
- Derived figures are labelled as derived (children per family, shares of households).
- Open items:
  - The Data tab lists 10 datasets and none of the six new indicators (`households-model.ts:1150-1161`), and shows only the chosen measure's kinds (`HouseholdsCanvas.tsx:1043`). (S-12)
  - `web/src/brand/reference/copy.ts:23` still says "Most figures ... in the United Kingdom" and nothing says that marriages stop at 2023 (C-01, C-02).
  - The source line is not printed on sector pages; it is in the Reference band (shared template, same as the golden sectors).
  - `docs/visual-identity.md` Maps section does not list the third tile set `boundaries-2021`.

## 5. Honesty: pass with open items

- **Numbers** (recomputed from served rows, compared with the page; all match): Families 8.51m, 14.78m, 1.74 (all families) and 1.95m, 3.18m, 1.64 (lone parent). Men 20 to 34 with parents 34.9% (2025), 30.5% (2015), 2.33m. London households 3.68m, one-person share 29.2%, average size 2.46, size bars 1.08M and 1.15M. Civil partnerships formed 2023: 7,547. Map: one-person share, married-children share, four-plus share and the Allerdale and Barrow-in-Furness records (earlier in the session). Three tabs plus the Map were compared on the page.
- **Nations compared:** recomputed from the rows (one-person share England 30.09%, Wales 31.89%, Scotland 37.06%, Northern Ireland 30.52%; five-plus share 6.99%, 5.56%, 4.25%, 8.95%). **Not read off the page**, because the map is a canvas with no text. The legend bands are consistent with the values.
- **Provisional, gaps and units:** gaps are dashed or blank, not zero (civil partnerships 2005 and 2019 are left out as part years and the Notes say so). Units and periods are labelled in titles. Survey (LFS), register (marriages, civil partnerships) and census figures are never added together; Scotland's census day (20 March 2022) is stated under the Nations map.
- **England is not the UK:** the Census maps and partnership series say England and Wales; UK figures are the LFS ones. `ELSEWHERE IN NI` (`N11999999`) is excluded from the Nations map.
- **No causes stated.** One search hit (`HouseholdsCanvas.tsx:583`) explains survey uncertainty, not a trend.
- Open items:
  - Counts from 1,000 to 9,999 are rounded to the nearest thousand (`households-model.ts:56`): 7,547 civil partnerships shows as "8K". Not wrong, but low precision.
  - "Married couples with dependent children" (menu label, `households-model.ts:115`) includes civil-partnership couples (source category "Married or civil partnership couple"). Say so in the label.
  - The year 2023 is typed into copy (`households-partnerships.tsx:187,208`, `households-data.tsx:52`). True today.
  - Nations values are not readable without the mouse.
  - NRS dash-as-zero confirmation pending (the Scotland series treats a dash as zero until NRS confirms).

## 6. Audit: pass with open item

- Structural and visual audit, round two: **pass with open items, 0 P0, 0 P1, 18 P2, 1 P3** (see companion file).
- This close audit: **no failed condition.**
- Round-one P1s: S-01, S-02, S-03, S-04 and S-05 are all **fixed**.
- Round-one P2s: S-07 and S-10 fixed; S-08 partly fixed; S-09 changed (ampersands gone, middots remain); S-06, S-11, S-12, S-13, S-14 and S-15 still open.
- No Follow edges and no unit test for `households-model.ts` (deferred, recorded).
- Per the orchestrator rule, neither Households nor Health runs the sector audit for People; a sector orchestrator does that after both domains exit.

## What I could not check

No screenshots (hidden browser window): Northern Ireland shading, the `labelSide` tab position and any visual claim are unconfirmed. Tab order and Enter or Space on buttons need a real keyboard. Validation was not re-run. The Nations compared values were checked against the rows, not against the page.

## What the owner is deciding

Whether the open items above are acceptable at close, or whether any should be fixed first. The ones with the most effect on a reader are: the "8K" rounding (one formatter), the missing `lfs` Terms entry on five views, the "Married couples" label, and the Reference band wording about the United Kingdom and marriages ending in 2023.
