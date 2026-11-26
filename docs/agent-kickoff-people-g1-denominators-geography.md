# Kickoff — People G1 – Canonical population denominators + versioned geography

**Sector:** [People & Society](https://app.notion.com/p/40d654717685819e8d4ff7a613402ee3)  
**Work plan:** PE-G1-DENOM – PE-G1-GEO  
**Opened:** 2026-11-18  
**Owners:** People (denominators) + Regions (geography spine) – Orchestrator coordinates  
**Paths:** People → `src/people/`, `data/people/` – Regions → `src/regions/`, `data/regions/`  
**Taxonomy lock:** [people-g1-taxonomy-ownership.md](people-g1-taxonomy-ownership.md)

**No React. No Ready claim. No Domain 01 frontend.** Deliver a technical investigation report and a proposed contract that Domain 01 (and later rate-using sectors) can consume.

---

## Why this exists

Energy intensity already joins People `subnational-population-estimate` to DESNZ LAs and drops unmatched codes because LAD vintages differ (MYEB `ladcode23`, MYE2 mid-2024 April 2024, Energy April 2025). Housing boundaries are a single December 2025 freeze for every observation date. Without a versioned geography + denominator contract, every People domain will invent its own join rules.

ONS mid-year editions are already geography-versioned (e.g. `mid-2019-april-2020-geography`, `mid-2021-april-2022-geography`) — see [ONS mid-year pop-est editions](https://www.ons.gov.uk/datasets/mid-year-pop-est/editions).

---

## Goal

Produce one investigation handover that answers:

### A — Canonical population denominators (People)

1. What is the **minimum observation schema** for a reusable population layer? Required keys from the sector brief: publisher/series; geography type + code; **boundary version**; reference date + frequency; sex / age-band / single-age; measurement type (`estimate` | `census` | `projection`); unit; publication/revision vintage; provenance; licence; suppression/coverage.
2. Which existing pins become the seed (`uk-population-estimate`, `subnational-population-estimate`) and what gaps remain (single year of age, nations via NRS/NISRA, components of change, projections)?
3. **Denominator selection rules** for rates, per-capita stats and cohort comparisons — including the ban on silently using today's population/geography to recalculate past rates.
4. How Exchange-derived ratios (e.g. dependency ratio, Energy intensity) declare derivation metadata separately from published source values.
5. How UK / GB / England / England & Wales / devolved nations stay distinct and labelled.

### B — Versioned geography (Regions, People consumes)

1. Inventory current boundary packs (`housing-boundaries`, Energy authorities, any Regions tiles) and record which are **fixed-vintage** vs **period-matched**.
2. Propose the Regions-owned place spine: GSS code, label, geography level, valid-from / valid-to (or boundary vintage id), polygon/pack id, licence.
3. Propose crosswalk policy: official ONS lookups only; name-only joins forbidden; incompatible → `unavailable`.
4. Define how a People observation stores `geography_code` + `boundary_version` so Energy/Housing/Economy rates can request “population for this code at this vintage”.
5. Flag census geography (OA/LSOA/MSOA) and health/education geographies as later waves — do not block Domain 01 on them.

---

## Seed inputs (read first)

| Path | Why |
| --- | --- |
| `data/people/uk-population-estimate/manifest.yaml` | National UKPOP seed |
| `data/people/subnational-population-estimate/manifest.yaml` | Already documents LAD vintage conflict |
| `src/people/connectors/uk_population_estimate.py` | Connector pattern |
| `src/people/connectors/subnational_population_estimate.py` | MYE2/MYEB join behaviour |
| `src/regions/connectors/housing_boundaries.py` | Fixed Dec 2025 caveat |
| `docs/people-g1-taxonomy-ownership.md` | Ownership lock |
| ONS [UK population estimates dataset](https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/populationestimates/datasets/populationestimatesforukenglandandwalesscotlandandnorthernireland) | Official releases + geography-labelled editions |

---

## Deliverables

1. `docs/handover-people-g1-denominators-geography.md` with:
   - Proposed schema (fields + types)
   - Denominator selection rules (short, enforceable)
   - Geography vintage contract (People ↔ Regions interface)
   - Gap list vs seed pins
   - Recommended next ingest order for Domain 01 only
   - Explicit UK-nation / devolved caveats
2. Optional sketch tables or YAML stubs under `data/people/` **only if** they are design artefacts — no new Ready observations.
3. Registry notes: list candidate indicator rows to open/update (do not mark Ready).
4. Open questions for owner review (max one short section).

---

## Do not

- Edit `src/economy/`, `data/economy/`, Housing React, or Economy React.
- Build People explorer pages or Domain 01 charts.
- Mark any series Ready or skip Validation.
- Invent historical LA populations by prorating today's totals onto old boundaries without an official method.
- Treat NRS/NISRA series as identical to ONS England & Wales without a comparability note.
- Duplicate Regions geometry under `data/people/`.
- Equate net international migration with foreign-born resident stock.

---

## Exit criteria

Orchestrator can accept the handover when:

- [ ] Schema + selection rules are clear enough for a Domain 01 research agent to follow
- [ ] Regions interface for boundary version is specified (even if implementation is later)
- [ ] Seed pin gaps and LAD mismatch are documented with a recommended fix path
- [ ] Work plan PE-G1-DENOM / PE-G1-GEO can move to review

Then Orchestrator schedules Domain 01 source audit (separate kickoff) — still no frontend.
