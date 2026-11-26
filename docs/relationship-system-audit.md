# Indicator relationship system — Phase 1 audit

**Date:** 2026-11-23  
**Owner:** Orchestrator  
**Status:** Audit complete – architecture approved – Prices pilot shipped for visual review (2026-11-23).

North star (product): one canonical indicator, multiple experiences; typed relationships that are evidence-led; readers keep exploration context.

---

## Verdict

British Exchange already has a **page-level Follow / Connections** layer and soft **related-indicator ID lists** on manifests and glossary terms. It does **not** yet have an **indicator-level relationship registry**, API, or production **Wider Context** evidence strip. The design for that strip exists in the lab (`/design-lab/beneath`). Postgres can carry the registry; a graph database is not required.

Do not fork a second Dataset & Indicator Registry. Extend shared contract + cloud load patterns already used for glossary.

---

## What exists (reuse)

| Layer | Where | What it is | Fit for Phase 2–3 |
| --- | --- | --- | --- |
| **Follow / Connections** | `web/src/brand/connections/` – [docs/connections-contract.md](connections-contract.md) | ~129 declared edges (Energy 47, Economy 69, Housing 13). Kinds: `direct` / `contextual` / `analytical`. One **primary** Follow per origin; `retain` allowlist; ArrivalFrom (`via` / `via_return`). | **Keep** as stage chrome for “next reading”. Page/view keyed — not enough as the statistical relationship spine. |
| **Explorer URL** | [docs/explorer-url-contract.md](explorer-url-contract.md) | Typed `push` / `replace` / `retain` for geography/period/selection. | **Reuse** for Open-related hops and filter preservation. |
| **Manifest soft links** | `Manifest.related_indicator_ids` – package `manifest.yaml` | Unordered sibling IDs (e.g. ASHE table family). | **Keep** as ingest hints; **not** typed relationships (no kind, compatibility, viz, status). |
| **Glossary** | `data/glossary/terms.yaml` → Postgres → `/glossary` | Terms may list `related_indicator_ids`. | Pattern to copy for load + API; not the relationship store. |
| **Policy links** | `britain_exchange.policy_event` | Event↔event kinds; `LinkedIndicator` with `relationship: "context"` only. | Separate concern (decisions). Do not overload for indicator↔indicator. |
| **Catalogue “Shown alongside”** | `web/src/brand/catalogue/explore.ts` | Derived from which domains declare a dataset — not declared edges. | Discovery only; do not treat as statistical relationships. |
| **Observation spine** | `indicator` / `data_release` / `observation` (+ dims) | Canonical IDs, geography codes, periods, provenance. | **Join target** for relationship endpoints; never duplicate observations. |
| **UI design (lab)** | `/design-lab/beneath` | “Around this figure” with coverage honesty (exact / nearest / national); three layouts; Reference band (know / terms / sources / cite). Placeholder data; framed on **Wages**. | **Promote** chosen layout into brand as Wider Context. |
| **Charts** | `TimeChart`, `RankBars`, maps, `SeriesLegend`, Stage Notes | Shared instruments across sectors. | Prefer embedding / reusing over new chart forks. |

### Notion / ownership (already decided)

- **Dataset & Indicator Registry** remains the only indicator status tracker ([Cross-sector backlog](https://app.notion.com/p/41465471768581a5bef6d539d77dad53) is deferred *product/platform* items — not a second registry).
- Vision ([01 – Vision…](https://app.notion.com/p/408654717685811db1f2dd3698185b25)): Relationship layer on **existing PostgreSQL**; typed Direct / Contextual / Analytical; incompatible geo/time must be labelled; Phase 1 prove one path — still open.
- Connections contract explicitly deferred a Supabase connections table for **v1 Follow**; that non-goal was about page Follows, not the indicator relationship spine proposed here.
- Sector agents own ingest; Orchestrator owns shared contract + API. Cross-sector Follows that need validated geography joins remain deferred in places (People / Government / LA keys).

### Where relationships live today

| Store | Indicator↔indicator? | Typed kind / compatibility / viz / status? |
| --- | --- | --- |
| Frontend `connections/*.ts` | Indirect (via domain/view URLs) | Partial (kind + honesty + retain); **no** geo/time/demo compatibility fields |
| Manifest `related_indicator_ids` | Soft list | No |
| Glossary `related_indicator_ids` | Term → indicators | No |
| Postgres | None | — |
| API | No `/relationships` | — |

---

## Gaps vs the intended relationship layer

1. **No central registry** keyed by **source_indicator_id → target_indicator_id**.
2. **Kinds incomplete** for statistical use: Follow has three kinds; needed set includes denominator / derived / component / comparative / contextual / geographic / historical (map carefully onto brief honesty: contextual ≠ causation).
3. **No compatibility metadata** (geographic, temporal, demographic/dimensional) or published caveats on edges.
4. **No preferred visualisation / editorial priority / validation status** on edges.
5. **No multi-card Wider Context** under explorers — only single Follow + Notes foot (+ lab prototype).
6. **No API** for search / investigations / future AI to read published relationships.
7. Follow registries are **sector-file frontend config** — hard to validate, load to cloud, or reuse outside the web app.

---

## Recommended architecture (Phase 2–5 — for approval)

### Principle: two complementary layers

| Layer | Purpose | Key |
| --- | --- | --- |
| **A. Follow (existing)** | One primary *navigation* hop: “next reading” | sector / domain / view (+ selection) |
| **B. Relationships (new)** | Evidence-led *indicator* edges for Wider Context, search, AI | canonical `indicator_id` |

Do not replace Follow. Do not invent a graph DB. Mirror glossary: **YAML pin → Postgres → FastAPI**.

### B. Relationship registry (smallest useful schema)

Proposed fields (align with your Phase 2 list):

- `relationship_id` (stable slug)
- `source_indicator_id`, `target_indicator_id` (FK → `indicator`)
- `relationship_type` — `denominator` | `derived` | `component` | `comparative` | `contextual` | `geographic` | `historical` (plus optional map from Follow’s `direct`/`analytical` where needed)
- `direction` — `directed` | `symmetric` (and from→to semantics)
- `explanation` — plain why (non-causal for `contextual`)
- `geo_compatibility`, `temporal_compatibility`, `dimension_compatibility` — structured enums + free-text caveat
- `limitations` — statistical honesty
- `preferred_visualisation` — e.g. `line` | `pair` | `bands` | `map` | `bars` | `open-explorer-only`
- `editorial_priority` — integer (Wider Context picks top 3–6 Ready edges)
- `status` — `candidate` | `validation` | `ready` | `deferred` | `withdrawn`
- Provenance: `owner_agent`, `reviewed_at`, optional Notion / QA path

Loader + migration under Orchestrator ownership (`src/britain_exchange/`, `database/migrations/`). Sector agents **propose** rows; Validation gates `ready`.

### API

- `GET /relationships?source_indicator_id=&status=ready`
- `GET /relationships/{relationship_id}`
- Optional later: `?target=`, sector filters for search/AI  
Response includes target metadata (title, sector, geography, frequency) from existing `indicator` rows — no duplicated observations.

### Wider Context (Phase 3)

- Brand component under the primary Stage (outside the framed figure), after Notes / beside or below Follow — layout locked from lab after owner pick (**A Shared clock** / **B Spread** / **C Constellation**).
- Working title in product copy can stay “Around this figure” or “Wider Context”.
- Inherit explorer place/period via existing selection + `retain`; show coverage marks when target cannot match.
- Each card: short explanation, instrument (reuse charts where possible), Open → canonical explorer via Connections/URL contract, source/definition links (Notes / data page / glossary).
- Lazy-load observations; empty/missing → honest empty state.

### Extensibility (Phase 5)

- New domains register relationships in the YAML pin as indicators become Ready — same workflow as glossary terms.
- Follow edges may **reference** a `relationship_id` later (optional) so nav and evidence stay aligned without duplicating honesty copy.

### Explicit non-goals

- Auto-discovered edges from correlation or name similarity  
- Competing indicator registry or duplicated observations  
- Graph UI / force-directed “connections map”  
- Causal language on `contextual` edges  

---

## Pilot readiness (Phase 4 — awaiting your choice)

**Design lab** already mocks **Economy › Wages** with placeholder related cards (rent burden, prices vs pay, working-age population, employment rate, mortgage rate, energy bill share).

**Your note:** first Housing domain as first test while you approve. Housing Domain 01 = **Prices**.

### Candidate edges only if Ready + cloud-served (illustrative — not implemented)

| Source (Prices / wages family) | Target | Likely type | Notes |
| --- | --- | --- | --- |
| `uk-average-house-price` | `house-price-to-earnings-ratio` | derived / comparative | Ratio already Housing-owned; honesty: price ≠ affordability |
| `house-price-to-earnings-ratio` | `ashe-regional-earnings` / `ashe-national-earnings` | denominator / component | Earnings are Economy-owned; do not re-ingest |
| `uk-average-house-price` | `cpih-index` / Inflation explorer | contextual | Prices of homes ≠ CPIH; never imply causation |
| Affordability / rent burden | `rent-to-earnings-ratio` | derived | England-derived; label geography |
| Wages (if pilot is Economy) | Housing rent / affordability, CPIH, `mortgage-rate-2yr-fixed`, Energy bill series, `employment-rate`, People age structure | mix of contextual / comparative | Match lab; only wire Ready series |

**Do not ship** edges that need unsupported joins (e.g. LA pay × England-only rent without labelled coverage).

---

## Suggested implementation order (after approval)

1. Owner: pick Wider Context layout (A/B/C) + pilot origin (Housing › Prices **or** Economy › Wages).  
2. Orchestrator: migration + YAML schema + loader + `GET /relationships`.  
3. Orchestrator: `WiderContext` brand component from lab; wire pilot with 3–6 Ready edges.  
4. Visual review with you before expanding sectors.  
5. Document add-relationship process for domain agents + Validation.

---

## Review — REL-01 (2026-11-23)

- **Shipped:** Audit of connections, manifests, glossary, policy links, schema, API, Notion ownership, beneath lab.
- **Blocked:** Implementation until architecture + pilot surface + layout direction approved.
- **Next:** REL-02 / REL-03 after owner decision.
