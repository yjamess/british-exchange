# Kickoff — People – Domain 01 Population & Demography (research audit)

**Sector:** [People & Society](https://app.notion.com/p/40d654717685819e8d4ff7a613402ee3)  
**Work plan:** PE-G1-01  
**Opened:** 2026-11-18 – **Closed (research):** 2026-11-18  
**Owner:** People – **Paths:** `src/people/`, `data/people/`  
**Must follow:** [handover-people-g1-denominators-geography.md](handover-people-g1-denominators-geography.md) – [people-g1-taxonomy-ownership.md](people-g1-taxonomy-ownership.md)  
**Handover:** [handover-people-01-population.md](handover-people-01-population.md)

**No React. No Ready from research alone.** Inventory delivered; next = PE-G2-01A ingest.

---

## Domain question

How is Britain's population changing?

Flagship direction from Notion: **The Changing Population** — size and historical change, age structure, births/deaths (natural change), migration contribution only where official components reconcile, spatial comparisons. Keep measured history separate from projections.

---

## Goal

1. Independently verifiable **source inventory** for Domain 01 (ONS + NRS/NISRA as needed): URL, licence, geography, frequency, units, revision behaviour, UK-nation limitations.
2. Map each candidate to a **registry row** (open/update — status Scoping/Sourcing, not Ready).
3. Apply the G1 contract: every population candidate must support `geography_code` + `boundary_version` + sex/age/measurement_type (notes dims).
4. Plan transfer of `population-by-uk-nation` from Regions → People (do not leave duplicate owners).
5. Sample QA plan against official tables for seed pins; licence audit; short list of visual possibilities (questions first, charts second).
6. Handover: `docs/handover-people-01-population.md`.

---

## Ingest priority (from G1 handover — research order)

1. Contract notes on existing `uk-population-estimate` + `subnational-population-estimate`
2. Nation series ownership cleanup (`population-by-uk-nation` → People)
3. Vintage-tagged subnational MYE / region time series / LAD25 when published
4. Age structure
5. Births and deaths
6. Components of change (only if official)
7. Projections as separate ids
8. Life expectancy → Follow People 04; do not fork

---

## Do not

- Edit `src/economy/`, `data/economy/`, Housing/Economy React, or Regions geometry packs.
- Mark Ready or skip Validation.
- Build `/people` explorer pages.
- Prorate populations onto new LA codes without official lookups.
- Equate net migration with foreign-born stock.
- Mix projection series into historical charts.

---

## Exit

Orchestrator reviews handover → schedules Validation only for pins with raw+curated+checksums → owner visual review before any G3.
