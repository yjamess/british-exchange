# Design handover — Population Equation (functional baseline)

**For:** Claude Code (after owner approves visual brief)  
**Route:** `/people?domain=population&view=equation`  
**Date:** 2026-11-28  
**Status:** Functional baseline live — creative redesign HOLD until owner brief

## Data contract

| Field | Value |
| --- | --- |
| Indicator | `population-components-of-change` |
| Postgres release | **345** |
| API | `GET /indicators/population-components-of-change/observations` |
| Typed filter | `dimensions.category` = `kind` from notes (`natural_change`, `international_net`, …) |
| Geography | `K02000001`, `E92000001`, `W92000004`, `S92000003`, `N92000002` |
| Period | `YYYY-06-30` = year **to** mid-Y |
| Pack load | `PopulationPack.components` via `loadPopulation()` |

### Kinds present

`population_opening`, `births`, `deaths`, `natural_change`, `internal_in` / `internal_out` (when published), `internal_net`, `international_in`, `international_out`, `international_net`, `other_change`, `population_closing`

UK often omits `internal_in` / `internal_out` (ONS NO DATA) — UI must not invent zeros.

### Reconciliation (do not break)

For each place/year:  
`opening + natural_change + international_net + internal_net + other_change = closing`  
(publisher arithmetic; Rounding warn vs UKPOP is documented).

## Functional UI today (do not fork the shell)

- Frame: ExplorerHead → FigureStrip → ControlRow (Place, Year) → Stage
- Instruments: `SignedColumns` (year contributions) + `TimeChart` (natural vs international history)
- Notes: one `FigureRecord` foot
- Exact values: Data view → series **Components of change**

## Creative latitude (when brief is approved)

Bespoke waterfall / engraved equation instrument is welcome **inside** the stage body only. Keep outer controls, EmptyStage honesty for Generations/Futures, and cloud-only data. No decorative simulated statistics.
