# Indicator relationship registry

Typed edges between **canonical indicators** for Wider Context, search and the future AI layer. Complements [Follow / Connections](connections-contract.md) (page navigation). Does **not** replace the Dataset & Indicator Registry or duplicate observations.

**Audit:** [relationship-system-audit.md](relationship-system-audit.md)  
**UI lab:** `/design-lab/beneath` (Shared clock = production layout A)  
**Pilot:** Housing › Prices (`uk-average-house-price`)

## Layers

| Layer | Key | Purpose |
| --- | --- | --- |
| Follow | sector / domain / view | One primary “next reading” hop |
| Relationships | `indicator_id` → `indicator_id` | Evidence-led related series under the explorer |

Contextual relationships must never imply causation.

## Schema (pin → Postgres)

- Pin: `data/relationships/relationships.yaml`
- Table: `indicator_relationship` (`database/migrations/009_indicator_relationship.sql`)
- Loader: `uv run python -m britain_exchange.relationships` (`--check` validates only)

| Field | Notes |
| --- | --- |
| `relationship_id` | Stable slug, e.g. `housing.price->cpi` |
| `source_indicator_id` / `target_indicator_id` | Canonical registry ids |
| `relationship_type` | `denominator` – `derived` – `component` – `comparative` – `contextual` – `geographic` – `historical` |
| `direction` | `directed` – `symmetric` |
| `explanation` | Plain why (non-causal for `contextual`) |
| `geo_compatibility` | `exact` – `england_only` – `gb_only` – `national_only` – `nearest_region` |
| `temporal_compatibility` | Free text (e.g. `monthly`, `annual_vs_monthly`) |
| `dimension_compatibility` | Free text (e.g. `series_filter`) |
| `limitations` | Statistical honesty |
| `preferred_visualisation` | `line` – `pair` – `bands` – `map` – `bars` – `open-explorer-only` |
| `presentation_band` | `comparison` (shared-scale dual chart) – `derived` (ratio / burden) – `context` (background only) |
| `measure_title` | Short label above the figure (e.g. House price to earnings) |
| `value_reading` | One sentence; may include `{value}` for the formatted figure |
| `coverage_place` | Geography name for the readout (England, United Kingdom, …) |
| `editorial_priority` | Lower = earlier; UI shows 3 then “Show more” |
| `status` | `candidate` – `validation` – `ready` – `deferred` – `withdrawn` |
| Destination + `retain` | Explorer Open hop (pathname / domain / view) |
| `observation_params` | Query filters when loading the target series |

## API

- `GET /relationships?source_indicator_id=&target_indicator_id=&status=ready&limit=24`
- `GET /relationships/{relationship_id}`

Status defaults to `ready`. Pass `status=` (empty) for all statuses.

## Frontend

- Component: `WiderContext` in `web/src/brand/connections/` (Shared clock)
- Client fetch: `fetchRelationships` / observations via `@/lib/api`
- Pilot mount: HousingExplorer when `domain=prices`

Coverage marks: exact / nearest published / UK-or-GB-only, inherited from explorer place and `geo_compatibility`.

## Process — add a relationship

1. Confirm both indicators are **Ready** and cloud-served (Postgres observations).
2. Add a row to `data/relationships/relationships.yaml` (Orchestrator or domain agent proposes; Validation for contested joins).
3. `uv run python -m britain_exchange.relationships --check` then load without `--check`.
4. Prefer reusing an existing explorer destination; set honest `limitations` and geo/time compatibility.
5. Do not invent observations or join incompatible populations.
6. Wire Wider Context on a new domain by passing that domain’s primary `sourceIndicatorIds` — no bespoke relationship logic per page.

## Ownership

- Orchestrator: schema, loader, API, Wider Context shell
- Sector agents: propose edges for indicators they own (or cross-link to another owner’s id — never re-ingest)
- Validation: sample QA before `status: ready` when the join is non-obvious
