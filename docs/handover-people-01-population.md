# Handover — People – Domain 01 Population & Demography (research audit)

**Work plan:** PE-G1-01  
**Date:** 2026-11-18  
**Owner:** People  
**Kickoff:** [agent-kickoff-people-01-population.md](agent-kickoff-people-01-population.md)  
**Contracts:** [handover-people-g1-denominators-geography.md](handover-people-g1-denominators-geography.md) – [people-g1-taxonomy-ownership.md](people-g1-taxonomy-ownership.md)

**Status (as of 2026-11-29):** Domain 01 functional data complete — see [people-01-status-2026-11-28.md](people-01-status-2026-11-28.md). Releases 117 / 307 / 116 / 308 / 345 / 349 / 350 / **351**. All six experiences live; LAD25 still blocked; Claude redesign HOLD. This file remains the G1 research audit.

---

## Domain question

How is Britain's population changing?

**Flagship:** The Changing Population — size and historical change, age structure, births/deaths (natural change), migration contribution only where official components reconcile, spatial comparisons. Measured history stays separate from projections.

---

## Owner decisions locked this pass

1. **Re-pin** subnational MYE when ONS publishes estimates on **LAD25** (April 2025 / Dec 2025 local-authority codes), with `boundary_version=LAD25` on every row.
2. **Until then: honest gaps.** Energy (and any LAD25 consumer) must show intensity / per-capita as **unavailable** for codes without a matching vintage — today Barnsley `E08000038` and Sheffield `E08000039`. Do not allocate from predecessor codes `E08000016` / `E08000019`.
3. Notes and manifests must say the gap in plain language (missing vintage, not “zero population”).

Evidence that mid-2025 is **not yet** a LAD25 fix: ONS explore-local-statistics still exposes mid-2025 totals under predecessor codes `E08000016` / `E08000019`, while area pages state those areas were replaced in 2025 by `E08000038` / `E08000039`. Treat LAD25 population as **Blocked / unavailable** for those two LAs until an official LAD25-keyed MYE edition exists.

---

## Source inventory (Domain 01)

Licence default: **Open Government Licence v3.0** unless a row says otherwise. All candidates need `geography_code`, `boundary_version`, sex/age/`measurement_type` in notes (G1 contract).

| # | Candidate id (proposed) | Publisher | Landing / dataset | Geo | Freq | Unit | Measurement | UK-nation notes | Registry action |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `uk-population-estimate` | ONS | [UKPOP timeseries](https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/populationestimates/timeseries/ukpop/pop) | UK `K02000001` | annual | persons | estimate | UK usually resident mid-year; excludes short-term migrants | Update — restore curated; add notes dims; re-pin vs mid-2025 bulletin |
| 2 | `population-by-uk-nation` | ONS (+ NRS/NISRA via UK compilation) | [Population estimates time series (pop.csv)](https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/populationestimates/datasets/populationestimatestimeseriesdataset) | EN/WA/SC/NI + UK | annual | persons | estimate | Compiled UK; Scotland/NI methods differ; revisions lag | **Transfer** Regions → People; re-pin mid-2025 |
| 3 | `subnational-population-estimate` | ONS | [UK MYE tables](https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/populationestimates/datasets/populationestimatesforukenglandandwalesscotlandandnorthernireland) (mid-2025 + mid-2011–mid-2025) | nations, regions, LAs | annual | persons | estimate | MYEB LAD23 / MYE2 Apr 2024 today; **LAD25 re-pin when published** | Update caveats; status stays Ready for current vintage only; LAD25 join = unavailable |
| 4 | `population-age-structure` | ONS | Same MYE / MYEB age×sex sheets; bulletin [mid-2025](https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/populationestimates/bulletins/annualmidyearpopulationestimates/mid2025) | UK → LA | annual | persons | estimate | Broad bands first (0–15, 16–64, 65+); single year later | **Open** Scoping |
| 5 | `population-components-of-change` | ONS | MYE components in same UK dataset + bulletin § components | UK / country / LA as published | annual | persons (flows) | estimate | Births, deaths, net international, net internal, other — only as published; no residual invention | **Open** Scoping |
| 6 | `live-births-england-wales` | ONS | [Births in England and Wales](https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/livebirths/bulletins/birthsummarytablesenglandandwales/latest) | England & Wales | annual | births | estimate (registration) | **Not UK**; rates need matched denominators; 2025 TFR used projections provisionally | **Open** Scoping |
| 7 | `deaths-registered-england-wales` | ONS | [Deaths registered in England and Wales](https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/deaths/bulletins/deathsregistrationsummarytables/2025) | England & Wales | annual | deaths | estimate (registration) | Registrations ≠ occurrences; ASMR needs population denom | **Open** Scoping |
| 8 | `vital-statistics-uk` | ONS | [Vital statistics in the UK](https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/populationestimates/datasets/vitalstatisticspopulationandhealthreferencetables) | UK + nations | annual | births/deaths | estimate | Prefer for UK natural-change bridge; check release lag vs MYE components | **Open** Scoping (or merge into #5) |
| 9 | `national-population-projections` | ONS | [NPP 2024-based](https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/populationprojections) – [Z1 zip](https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/populationprojections/datasets/z1zippedpopulationprojectionsdatafilesuk) | UK + nations | annual (projected) | persons | **projection** | Separate ids; scenario/variant required; never on history charts | **Open** Scoping |
| 10 | `life-expectancy-at-birth` | ONS | National life tables UK | UK | annual (3-year tables) | years | estimate | **People 04 owns**; Domain 01 Follow only | No Domain 01 ingest |
| 11 | `long-term-international-net-migration` | ONS | LTIM | UK | annual | persons (flow) | estimate | **People 02 owns**; Domain 01 may Follow for change story — flow ≠ stock | No Domain 01 ingest |

### Devolved producers (link, don’t silently equate)

| Producer | Role |
| --- | --- |
| [NRS mid-year Scotland](https://www.nrscotland.gov.uk/) | Nation detail; UK charts prefer ONS compilation |
| [NISRA mid-year NI](https://www.nisra.gov.uk/) | Nation detail; timing may differ |
| Nomis | Convenient extract of MYE; pin official ONS file as raw evidence when possible |

---

## Seed pin status

| Indicator | In repo | Gaps | Next technical step |
| --- | --- | --- | --- |
| `uk-population-estimate` | Manifest + prior QA (55 rows); curated CSV **missing locally** | Notes dims; mid-2025 re-pin (UK 69.5m / 69,483,900) | Restore curated; re-pin UKPOP; Validation sample |
| `subnational-population-estimate` | Ready pin (5,458 obs); Energy consumer | Mixed LAD23/24; no `boundary_version` on rows; regions mostly mid-2024; **LAD25 codes unmatched** | Add notes dims; keep LAD25 unavailable; re-pin full MYE when LAD25 edition exists |
| `population-by-uk-nation` | Regions connector; curated missing locally | Wrong owner | Move to `src/people/` + `data/people/`; registry owner People |

### LAD25 honesty (required copy pattern)

Use in manifest caveats and chart Notes when a place has no matching population vintage:

> Population for this local authority on April 2025 / LAD25 codes is not yet published in the pinned ONS mid-year estimates (still keyed to predecessor codes for Barnsley and Sheffield). Per-resident figures are unavailable — not zero.

Never fill the gap with predecessor-code population under the new code.

---

## Ownership transfer

| From | To | Action |
| --- | --- | --- |
| Regions `population-by-uk-nation` | People 01 | Change registry Agent/owner → people; relocate connector/data on next ingest; Regions Follow only |

---

## Sample QA plan (when pins have raw + curated)

| Check | Target |
| --- | --- |
| Q1 | Checksums match pinned raw |
| Q2 | UK mid-2025 all-ages ≈ **69,483,900** (ONS bulletin Table 1) |
| Q3 | England / Wales / Scotland / NI match bulletin Table 1 |
| Q4 | Every subnational row has `boundary_version=` in notes |
| Q5 | Energy LAD25 join: `E08000038`/`E08000039` → unavailable until LAD25 MYE |
| Q6 | No projection rows in estimate indicator ids |
| Q7 | Nation labels: UK ≠ GB ≠ England |
| Q8 | Derived dependency / intensity rows marked `measurement_type=derived` |

---

## Visual possibilities (questions first — no G3)

1. **How big is Britain, and how fast is it changing?** — UK (+ nations) mid-year level and annual change; provisional chips.
2. **What is driving change where components exist?** — Stack or small multiples of births, deaths, net international, net internal — only years/geographies with full official components.
3. **How is the age structure shifting?** — Broad age bands over time; dependency as **derived** with formula in Notes.
4. **Where is change concentrated?** — LA/region map on a **single** `boundary_version`; Dec 2025 map chrome OK if labelled; missing vintage → empty, not interpolated.
5. **What might the future look like?** — Separate projections view; variant selector; never overlaid as continuous history.

---

## Recommended build sequence (after this audit)

| Step | Task | Status gate |
| --- | --- | --- |
| A | Contract notes on existing People population connectors | Ingesting → Validation |
| B | Transfer + re-pin `population-by-uk-nation` under People | Validation |
| C | Re-pin `uk-population-estimate` to mid-2025 UKPOP / bulletin | Validation |
| D | Extend subnational pack with explicit `boundary_version`; document LAD25 gap | Validation (warn OK) |
| E | **LAD25 re-pin** when ONS publishes MYE on new codes | Validation → update Energy join |
| F | Age structure (broad bands) | Scoping → … |
| G | Components of change / vital stats | Scoping → … |
| H | National population projections (2024-based) | Scoping → … |
| I | Owner visual review → G3 | Blocked until G2 Ready slice |

---

## Registry checklist

- [x] Inventory mapped to candidate ids
- [x] G1 contract applied in plan
- [x] `population-by-uk-nation` transfer planned
- [x] LAD25 honesty rule written
- [x] Notion rows opened/updated (five Scoping candidates; nation → People; subnational/UK caveats refreshed)
- [x] No series marked Ready solely from this audit

---

## Exit

Orchestrator accepts → schedules ingest tasks A–D now; E waits on ONS LAD25 MYE; F–H as Wave A deepen. Frontend remains forbidden until owner review of a G2 Ready slice.
