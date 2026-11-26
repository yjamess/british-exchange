# Handover — People G1 – Population denominators + versioned geography

**Work plan:** PE-G1-DENOM – PE-G1-GEO  
**Date:** 2026-11-18  
**Owners:** People (denominators) – Regions (geography spine) – Orchestrator (contract)  
**Kickoff:** [agent-kickoff-people-g1-denominators-geography.md](agent-kickoff-people-g1-denominators-geography.md)  
**Taxonomy lock:** [people-g1-taxonomy-ownership.md](people-g1-taxonomy-ownership.md)

**Status:** Investigation complete – ready for Orchestrator accept – **no Ready claim – no React**

---

## Verdict

1. **People 01 owns one reusable population observation layer.** Other sectors request population by `(geography_code, boundary_version, period, sex, age)` — they do not pin their own MYE tables.
2. **Regions owns the geography spine** (codes, labels, levels, boundary vintages, polygons/PMTiles). People never stores duplicate geometry.
3. **Today’s seeds are usable but incomplete and vintage-blind.** `subnational-population-estimate` already powers Energy intensity; it mixes LAD23 and LAD24 and lacks `boundary_version` on rows. Energy April 2025 codes `E08000038` / `E08000039` (Barnsley / Sheffield) correctly get **no intensity**.
4. **`regions.population-by-uk-nation` overlaps People.** Manifest already warns. Canonical ownership moves to People 01; Regions stops owning national population observations.

---

## A. Proposed population observation schema

Keep the shared CSV columns from `britain_exchange.Observation` ([docs/connector-contract.md](connector-contract.md)). Do **not** fork a second Observation type. Add required demographic keys as **parseable `notes` dimensions** (same pattern as `sex=` / `series=`), then promote to first-class API dimensions when Domain 01 re-pins.

### Required identity (every population row)

| Field | Where | Rule |
| --- | --- | --- |
| `indicator_id` | column | People-owned kebab id |
| `period_start` / `period_end` | column | Mid-year estimates: both `YYYY-06-30` |
| `geography_code` | column | Official GSS code only |
| `geography_label` | column | Publisher label for that code+vintage |
| `value` | column | Persons (or documented unit) |
| `unit` | column | Prefer `persons (mid-year estimate)` |
| `observation_status` | column | `final` / `provisional` / `missing` / … |
| `source_version` | column | Publisher release label + file/edition |
| `publisher` / `series` | manifest + `notes` | e.g. `series=UKPOP` or `series=MYEB1` |
| `boundary_version` | **notes** | Required. See §B. Example: `boundary_version=LAD23` |
| `geography_level` | notes | `uk` \| `country` \| `region` \| `lad` \| `county` \| … |
| `sex` | notes | `all` \| `female` \| `male` (extend only with publisher codes) |
| `age` | notes | `all` \| band (`0-15`, `16-64`, `65+`) \| `age=27` single year |
| `measurement_type` | notes | `estimate` \| `census` \| `projection` \| `derived` |
| `coverage` | notes / caveats | e.g. usually resident; excludes short-term migrants |
| Licence / provenance | manifest + raw evidence | OGL + checksum + retrieval + official release date |

**Example notes string**

```txt
series=MYEB1; boundary_version=LAD23; geography_level=lad; sex=all; age=all; measurement_type=estimate; usually_resident=true
```

### Measurement types (never mix silently)

| Type | Use | Label in UI / Notes |
| --- | --- | --- |
| `estimate` | ONS/NRS/NISRA mid-year | Observed estimate (may be provisional) |
| `census` | Census usually resident counts | Census reference date; category/geography vintage |
| `projection` | National population projections | **Not** an observation of the past; scenario + baseline year |
| `derived` | Exchange ratio (dependency, intensity, per-capita) | Must name inputs + formula; separate provenance |

### Nation / union scope (hard labels)

| Code | Label | Never call it |
| --- | --- | --- |
| `K02000001` | United Kingdom | Great Britain |
| `K03000001` | Great Britain | United Kingdom |
| `K04000001` | England and Wales | England |
| `E92000001` | England | UK |
| `W92000004` | Wales | — |
| `S92000003` | Scotland | — |
| `N92000002` | Northern Ireland | — |

Devolved publishing (NRS, NISRA) may differ in timing and method from the UK compilation. Comparability chip required when a chart mixes nations from different national statistical institutes without the ONS UK compilation.

---

## B. Geography vintage contract (People ↔ Regions)

### Inventory — what exists today

| Asset | Owner | Vintage behaviour | Risk |
| --- | --- | --- | --- |
| `people.population` pack / `subnational-population-estimate` | People | MYEB1 = **LAD23** (Apr 2023); MYE2 mid-2024 = **Apr 2024**; regions/nations mid-2024 only | Mixed vintages in one pack; no `boundary_version` on rows |
| `uk-population-estimate` | People | National UKPOP; K02000001 | Manifest only in tree — **curated CSV missing locally**; no age/sex |
| `population-by-uk-nation` | Regions (overlap) | ENPOP/WAPOP/SCPOP/NIPOP/UKPOP | Duplicate ownership vs People |
| `regions/map-tiles` `boundaries.pmtiles` | Regions | **Fixed Dec 2025** LAD/RGN/CTRY for every period | Honest for overview maps; not historical |
| `housing-boundaries` | Regions | **LAD_DEC_2025_UK_BUC** freeze | Same |
| Energy `authorities.json` | Energy | DESNZ subnational structure (**Apr 2025** LAs) | 359/361 join to People pack; Barnsley/Sheffield new codes unmatched |
| Energy `populationFor()` | Energy UI | Exact year else **fallback mid-2024** | Acceptable only while labelled; must become vintage-aware |

ONS already publishes geography-versioned mid-year editions (e.g. `mid-2019-april-2020-geography`) — [ONS mid-year pop-est editions](https://www.ons.gov.uk/datasets/mid-year-pop-est/editions).

### Regions-owned place spine (proposed)

New design artefact (implement later under `data/regions/`; not a People copy):

| Field | Meaning |
| --- | --- |
| `boundary_version` | Stable id, e.g. `LAD23`, `LAD24`, `LAD25`, `LAD_DEC_2025` |
| `geography_level` | `lad` / `rgn` / `ctry` / … |
| `code_field` | Publisher field name (`LAD23CD`, `LAD25CD`, …) |
| `reference_date` | Boundary reference (ISO date) |
| `valid_from` / `valid_to` | Optional inclusive range for that code in that vintage |
| `code` / `name` | GSS code + label |
| `polygon_pack_id` | e.g. `regions.map-tiles` layer `lad` @ Dec 2025 |
| `licence` / `attribution` | ONS/OS OGL text |

**Crosswalk policy**

1. Join only on **exact GSS code** within a **named `boundary_version`**.
2. Official ONS/OS lookup tables only for code changes (successor/predecessor).
3. **Name-only joins forbidden.**
4. If numerator and denominator vintages differ and no official crosswalk applies → return **unavailable** (not zero, not nearest neighbour).
5. Do not invent historical populations by prorating today’s totals onto old polygons.

### People observation rule

Every subnational population row **must** carry `boundary_version=…` in notes (and later a promoted dimension). National UK/country rows use `boundary_version=CTRY` (or nation codes’ statistical geography vintage as published).

### Consumer API shape (logical)

```txt
get_population(
  geography_code,
  boundary_version,   # required for subnational rates
  period,             # mid-year date or year
  sex="all",
  age="all",
) -> persons | unavailable
```

Energy intensity, Housing per-capita, Economy real GDP per head, etc. pass the **same** `boundary_version` as their numerator geography. If the People layer lacks that vintage → unavailable + Notes honesty.

**Energy fallback** (`populationFor` → mid-2024 when year missing) is an Exchange convenience. Under this contract it becomes either:

- labelled `measurement_type=derived` with `denominator_year≠numerator_year`, or  
- removed once region/LAD time series exist for the required vintage.

---

## C. Denominator selection rules (enforceable)

1. **Same population concept.** Usually resident mid-year ≠ census day count ≠ projection ≠ short-term migrant population.
2. **Same geography vintage.** Code match alone is not enough if LAD23 ≠ LAD25.
3. **Same (or explicitly mapped) age/sex.** A working-age rate needs a working-age denominator from the same source family where possible.
4. **Period match preferred.** If a published rate uses a stated denominator year, keep it. Do not silently use “latest population” for a past rate.
5. **No today’s geography on past rates** unless the publisher supplies a rebased series or an official lookup method you document.
6. **Derived ratios** (`measurement_type=derived`) store formula + input indicator ids + vintages; never present as publisher observations.
7. **UK ≠ GB ≠ England.** Chart geography label must match the denominator code.
8. **Flows ≠ stocks.** Net migration is not a foreign-born denominator.
9. **Workplace ≠ residence.** Energy intensity at LA level is residents in the denominator; City of London-style workplace consumption must stay caveated (existing QA P8).

---

## D. Seed pins — gaps and fix path

| Seed | Keep? | Gaps | Fix |
| --- | --- | --- | --- |
| `uk-population-estimate` | Yes — national spine | No curated CSV in tree; UK only; no `boundary_version` notes; provisional marking coarse | Restore curated hand-off; add notes dims; Validation sample vs UKPOP |
| `subnational-population-estimate` | Yes — interim LA/region pack | Mixed LAD23/LAD24; no per-row `boundary_version`; regions lack time series; Energy LAD25 gaps | Split or tag rows by vintage; re-pin when ONS mid-year on LAD25/Dec 2025 exists; region MYE time series; until then keep unmatched LAs unavailable |
| `population-by-uk-nation` (Regions) | **Transfer** | Ownership clash with People | Move under People 01 (merge or related indicator); Regions `agent_owner` cleared; registry owner → People |
| Age/sex structure | Missing | Needed for dependency, education, health rates | Domain 01 ingest from MYEB / MYE age tables |
| Births / deaths | Missing | Natural change | Domain 01 after denominator layer |
| Components of change | Missing | Only if official components reconcile | Do not invent residual migration |
| Projections | Missing | Future scenarios | Separate indicator ids; never mix on “history” charts |
| Census 2001/11/21 | Later | Category + geography breaks | Domain 01/08 only with comparability flags |
| NRS / NISRA detail | Partial via UK compilation | Timing/method | Prefer ONS UK tables for UK charts; nation-only charts may use NRS/NISRA with chips |

### LAD mismatch fix path (Barnsley / Sheffield)

1. **Now:** intensity unavailable for `E08000038`, `E08000039` (already correct).
2. **Do not** split or allocate from predecessor codes without an official ONS geography change note + lookup.
3. **Next re-pin:** when ONS publishes mid-year estimates on April 2025 / Dec 2025 LAD codes, ingest as `boundary_version=LAD25` (or `LAD_DEC_2025`) and keep older years on their published vintage.
4. Energy may keep Apr 2025 authority list; join only where People has matching vintage.

---

## E. Recommended Domain 01 ingest order

After Orchestrator accepts this handover:

1. **Contract apply** — add `boundary_version` (+ sex/age/measurement_type) notes to existing People population connectors; document in manifests.
2. **Ownership cleanup** — transfer `population-by-uk-nation` → People; align UKPOP with `uk-population-estimate`.
3. **Re-pin / extend subnational MYE** — vintage-tagged LA series; English region time series; LAD25 when published.
4. **Age structure** — broad bands first; single year of age if Domain 01 experiences need it.
5. **Births and deaths** — definitions, rates only with matched denominators.
6. **Components of change** — only where ONS publishes a complete reconciliation.
7. **Projections** — separate ids; scenario metadata required.
8. **Life expectancy** — remains People 04 primary; Domain 01 may Follow, not fork.

Still **no React** until G2 evidence + Validation + owner visual review.

---

## F. Registry notes (do not mark Ready from this doc)

| Action | Indicator | Owner |
| --- | --- | --- |
| Update / confirm | `uk-population-estimate` | People |
| Update (vintage caveats) | `subnational-population-estimate` | People |
| Transfer owner Regions → People | `population-by-uk-nation` | People |
| Open (Scoping) | `population-age-structure` (name TBD) | People |
| Open (Scoping) | births / deaths series (ids TBD) | People |
| Open (Scoping) | `national-population-projections` (name TBD) | People |
| Open (design) | Regions `geography-spine` / boundary-version register | Regions |

Existing Energy consumer of `people.population` stays; after re-pin, Validation re-checks intensity join.

---

## G. Open questions for owner

1. Accept transferring `population-by-uk-nation` fully under People (recommended), or keep a Regions thin Follow that only re-exports People observations?
2. Is a **fixed Dec 2025 map** acceptable for People Domain 01 v1 choropleths (with “Boundaries: ONS December 2025” honesty), with historical boundaries as a later Regions wave?
3. Should Energy’s mid-2024 denominator fallback be removed as soon as region time series exist, or kept as a labelled derived mode?

---

## Exit checklist

- [x] Schema + selection rules clear for Domain 01 research agent
- [x] Regions interface for `boundary_version` specified
- [x] Seed gaps + LAD mismatch fix path documented
- [ ] Orchestrator marks PE-G1-DENOM / PE-G1-GEO **review → done** and opens Domain 01 kickoff
