# Kickoff — People – Domain 01 components of change (PE-G2-01D)

**Notion:** [01 – Population & Demography](https://app.notion.com/p/41c65471768581439137e77702283fdf)  
**Registry:** [Population components of change](https://app.notion.com/p/41c654717685813da486e5d63455ac90)  
**Opened:** 2026-11-28  
**Owner:** People – Paths: `src/people/`, `data/people/population-components-of-change/`

Unlocks Notion experience **The Population Equation**.

## Goal

1. Ingest official mid-year **components of change** for the UK and four nations from ONS **MYEB5** (same mid-2011–mid-2025 workbook already pinned for age structure / subnational).
2. Emit typed rows: opening population, births, deaths, natural change, internal net (and in/out when published), international in/out/net, other change, closing population.
3. Reconcile closing = opening + natural + international net + internal net + other (publisher arithmetic, including rounding).
4. G1 notes dims: `boundary_version`, `geography_level`, `kind=<component>`, `measurement_type=estimate`.
5. Validation sample vs mid-2025 bulletin rounded UK figures → cloud load → registry Ready.

## Do not

- Invent a residual when the published other_change already exists
- Treat LTIM (People 02) as the Equation stock bridge
- Mix registration-year vital stats with mid-year components without labelling
- React creative redesign (functional Equation view only after Ready)
- LAD25 invent

## Exit

Handover + QA → Validation → cloud → functional Equation baseline.
