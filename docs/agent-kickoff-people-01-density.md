# Kickoff — People – Domain 01 population density (PE-G2-01H)

**Notion:** [01 – Population & Demography](https://app.notion.com/p/41c65471768581439137e77702283fdf)  
**Opened:** 2026-12-01  
**Closed:** 2026-12-01 — **done** (release **352**; Growing density live)  
**Owner:** People – Paths: `src/people/`, `data/people/population-density/`

Unlocks density on **Where Britain Is Growing** / Data (separate pin).

## Goal

1. Pin ONS UK mid-2025 tables (`mye25tablesuk.xlsx`) — sheet **MYE5**.
2. Emit people per sq km for UK / nations / regions / LAs, mid-2011–mid-2025.
3. Notes: `measurement_type=estimate`, `area_sq_km=`, `boundary_version=LAD24`, SAM land area excl. inland water.
4. **Do not** invent density from map polygons. Keep ONS rounded density.
5. Gate sequence: curated pin → **owner inspect** → Validation → cloud → UI.

## Do not

- Derive density from Housing / Energy geometries
- Map predecessor Barnsley/Sheffield onto LAD25 codes
- Skip owner Gate 1 before Validation

## Exit

Owner Gate 1 OK → Validation QA → cloud Ready → wire Growing / Data.

**Shipped:** QA 16/1/0; Postgres **352**; registry Ready; Growing measure + Data series.
