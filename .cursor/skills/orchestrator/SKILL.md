---
name: orchestrator
description: >-
  Assign British Exchange tasks across sector agents and Validation, prevent
  path/ownership overlap, hold new domains to the Housing / Economy / Energy
  golden standard (frame, terms, definitions, sources), coordinate the two People
  orchestrators (Health and Households), and update the work plan. Use when
  planning work, reviewing progress, or acting as the orchestrator.
---

# Orchestrator skill

Companion to `.cursor/rules/orchestrator.mdc` (always on). The rule says who owns what; this skill says how to run a domain to the standard.

## When invoked

1. Read `AGENTS.md`, `docs/work-plan.md` (your sector's section), and the rule above.
2. List open tasks; assign any unowned work to exactly one agent.
3. Block Validation until the datasets it will check are marked ready for QA.
4. After a milestone, write a short review into the work plan (Shipped / Blocked / Next).
5. Before any UI work, load `.claude/skills/exchange-domain-view/SKILL.md` and read `docs/visual-identity.md`.

## Golden standards (copy these, do not redesign)

Housing & Land, Economy & Public Finance and Energy & Industry are complete. Use the nearest match for each need:

| Need | Reference |
| --- | --- |
| Frame, tabs, menus, Stage | Energy `ConsumptionCanvas.tsx`, `ConsumptionAppetite.tsx`, `GenerationCanvas.tsx`; Housing `canvas/model.tsx` (`VIEWS`) |
| Maps | `@/brand` `RegionMap`, `WorldChoropleth`, `InkMap`, `MapLegend` (`size="wide"`); Housing atlas `AreaMap`; Energy Prices › Map, Economy Wages › Geography of pay |
| Data tab | Housing `canvas/land/LandData.tsx`; Energy Generation Data |
| Policy / events | `web/src/brand/policy/` (`DecisionLedger`, `CatalogueDossier`, `PromiseVerdict`); Housing Policy |
| Custom instrument (one per tab, one ink) | Economy `TaxMachine`, Housing `SupplyMachine`; shared kit in `web/src/brand/instrument/` |
| Chart inspection | `ReadoutCard`, `SeriesLegend`; `TimeChart` `inspect` / `band` for published intervals |
| Terms wiring | Energy `energy/terms.ts`, Housing `housing/canvas/terms.ts`, People `people/terms.ts` |
| Source feet | Economy `economy/citations.ts`, Energy `energy/citations.ts`, People `people/citations.ts` (`PEOPLE_SOURCE`) |
| Reference band copy | `web/src/brand/reference/copy.ts` (`REFERENCE_COPY`) — People `households` and `health` have What to know / terms / sourcesNote; other sectors still empty |
| Follow / next reading | `<Stage follow>`; `domain-sources.ts` per sector |
| Audit | `docs/housing-gate4-audit-2026-11-26.md`, `docs/gate4-audit-economy-sector-2026-11-17.md`, `docs/gate4-audit-*.md` (Energy) |

### The component kit (import from `@/brand`)

- **Charts:** `TimeChart` (lines, bars, stack, bands, marks; `ChangeRows` in the same module), `RankBars`, `SeriesLegend`, `EventRail`.
- **Instruments:** `ToneGrid` (incl. signed), `LabelledColumns`, `TileBridge`, `BlockSquares`, `CalendarSquares`, `SquareStacks`, `StepRows`, `Busbar`, `StageColumns`, `GlyphRows`, `ChartRecorder`, `DurationCurve`, `ReadoutCard`, `PlaceThreads`.
- **Maps:** `InkMap`, `RegionMap`, `WorldChoropleth`, `MapLegend` from `@/brand`. Housing `AreaMap` under `housing/atlas/`. Energy station/field point maps under `brand/charts/` when a Prices-style map is the match.
- **Page and frame:** `SectorPage`, `Explorer` (head, figures, controls, stage), `PrintSelect` / `MenuControl`, `EmptyStage`, `ReferenceBand` and `StageRecord`, `Term` and `GlossaryProvider`.
- **Imagery and motion:** `Plate` (+ plate name maps: dwelling, tenure, energy tech, people glyphs, household, manufacturing, work, spending, gilt holders, trade, ref/icon/scene), `AnnotatedPlate`, `HalftoneMotion`, `DualScramble`, `SpecimenDetailRise`, `DitherField`, `DensityStrip`. People-specific instruments (population equation film, flow tails, arrival layers, birthplace squares, two-way ledger) live in `web/src/brand/people/`; reuse them before building another.

Before building a new instrument, check this list and `docs/visual-identity.md` › Charts. If an existing form fits, use it.

## Glossary, definitions and sources checklist (run for every domain)

**Terms and definitions**

- [ ] Every acronym or term of art in a stage title, section title, meta or Notes foot is wrapped in `<Term slug="…">`. Never inside a plot. First use per stage only. More than three on one stage means the copy should be rewritten in words.
- [ ] Words that sit in menus, captions or figure strips (which cannot carry a marker) are passed via `terms={peopleTerms("<domain>", "<view>")}` on `FigureRecord` / `SourceLine`. Keys in `terms.ts` match the Notes foot a view shows, not the tab.
- [ ] Each new term is one row in `data/glossary/terms.yaml`: `slug`, `short`, `full_name`, `definition` (one sentence, **240 characters or fewer** — the validator rejects more), optional `note`, `sector`, `group`, `related_indicator_ids`, `source_url` (official page).
- [ ] Wording follows the publisher's own definition (ONS, NHS England, DHSC, OHID, NRS, NISRA, Public Health Scotland, StatsWales) or the page's notes. No invented causes.
- [ ] `sector` is `people-society` for People terms, or `shared` when more than one sector uses it. `tests/test_glossary.py::test_people_terms_resolve` only accepts those two for People. A slug used by another sector's term is reused, not duplicated.
- [ ] Slug is unique (`terms.yaml` is validated). Search before adding.
- [ ] `uv run python -m britain_exchange.glossary --check`, then publish with `uv run python -m britain_exchange.glossary`. The site caches the glossary for 10 minutes (`loadGlossary`, `revalidate: 600`).
- [ ] `uv run pytest tests/test_glossary.py` passes.
- [ ] Open the page, change view, and confirm Definitions in the Reference band updates and old terms unregister.

**Sources**

- [ ] Every stage has a source line built with `formatSource`: `Publisher – series – [Boundaries: …] – geography – [period]`. En dash between publisher and series. Drop empty parts. Never a full citation on a chart foot.
- [ ] Each source line string lives in the domain's `citations.ts` (`PEOPLE_SOURCE.<key>`), not inline.
- [ ] Every indicator the domain draws is in `series` on its domain entry in `web/src/brand/sector-pages.ts`. That list is what builds the Reference band's Sources (publisher, title, release, link) and its citation. An indicator missing from `series` silently disappears from Sources.
- [ ] The catalogue row carries `publisher`, `title`, `release_date`, `source_url` and `retrieved_at`. A blank `source_url` gives an unlinked source.
- [ ] Derived or Exchange-calculated figures are labelled as derived in the stage meta, the Notes foot and `sourcesNote` in `web/src/brand/reference/copy.ts`.
- [ ] `REFERENCE_COPY` in `copy.ts` has an entry for the domain when it needs **What to know** (plain sentences, each true of the published series, no method essays, no causes) or a derived-measure note. People `households` and `health` already have entries; economy / energy / housing are still empty — write a domain block when that sector needs shared What to know.
- [ ] The Data tab lists observation tables only, with sources in the Notes foot. No `data/...json` paths on screen.
- [ ] Provisional values are dotted; gaps stay visible; latest available is stated when a strip ignores a control.

## Anti-duplication checklist

- [ ] Each agent edits only its own `src/<sector>/` and `data/<sector>/`
- [ ] Validation writes checks and `data/qa` only (no silent data edits)
- [ ] No two agents own the same output file
- [ ] One indicator, one canonical owner (`docs/people-g1-taxonomy-ownership.md`); other sectors Follow
- [ ] One source, one connector; many indicators can share it (`src/people/connectors/_pinned.py` is the shared pin helper)
- [ ] Contested People files are edited by exact-string replacement only (see the rule)

## Running People domain orchestrators (Health, Households, Sector)

1. Each orchestrator opens its own work-plan section and kickoff doc (`docs/agent-kickoff-people-04-health.md` for Health; Education under Domain 06 in the work plan).
2. Declare file ownership at the start. Anything in the contested list in the rule is touched with exact-string edits, after a fresh read.
3. New domain packs: add the key to `PeoplePackKey` in `domain-sources.ts` and `DOMAIN_PACKS.<key>`, a loader branch in `load.ts`, and a matching entry in `PEOPLE_TERMS`. Add; do not reorder.
4. Health and Households do not run the sector audit. When both exit, the sector orchestrator runs `structural-consistency-audit` then `.claude/skills/sector-close-audit`.
5. If two domains need the same source (for example a shared denominator), the existing owner keeps it and the other Follows. Settle that in the work plan before anyone ingests.
6. Sector orchestrator advances **06 Education** (and later domains) without rewriting Health or Households connectors or manifests.

## Cloud completeness

Source of truth is Supabase, not the laptop. A series is not Ready for UI until it loads from Postgres or Storage with no local file. Observation series go through the sector connector and `britain_exchange.load_ready`; heavy packs go to Storage (`bx-data-archive`) through `britain_exchange.archive_data`. Never hand-edit a loaded pack.

## Work plan task format

```markdown
### PE-G2-04A — Title
- Owner: People | Validation | Orchestrator (UI) | Orchestrator (clerk)
- Status: todo | in_progress | blocked | done
- Inputs: ...
- Output: indicator id, rows, release number, QA report path, registry link
- Notes: comparability limits, provisional periods, what is out of scope
```

Gates: G1 research audit → G2 ingest, QA, cloud load, registry Ready → G3 UI shell → G4 structural audit. Registry statuses: Inbox → Scoping → Sourcing → Ingesting → Validation → Ready (or Blocked). The registry has no "Source identified" or "To validate"; use Scoping with the label in the caveats.
