# Kickoff — People – Domain 01 long-run population (PE-G2-01J)

**Notion:** [01 – Population & Demography](https://app.notion.com/p/41c65471768581439137e77702283fdf)  
**Opened:** 2026-12-01  
**Closed:** 2026-12-01 — **done** (release **354**; UI deferred)  
**Owner:** People – Paths: `src/people/`, `data/people/population-estimate-long-run/`  
**UI:** **none this pass** — Claude owns People design; Cursor stays on data paths only.

## Goal

1. Pin ONS *UK population estimates 1838 to 2025* workbook.
2. Emit Persons mid-year totals for:
   - UK (Table 1, from mid-1851; keep decade gaps)
   - Great Britain (Table 4)
   - England and Wales (Table 7, from mid-1838)
   - England / Wales / Scotland / Northern Ireland (Tables 10 / 12 / 14 / 17)
3. Notes: `measurement_type=estimate`, `census_day=false`, `not_local_authority=true`.
4. Gate sequence: curated pin → **owner inspect** → Validation → cloud only (no Explorer wiring).

## Do not

- Touch `web/src/brand/people/**` or other People UI while Claude designs
- Invent years between UK 1851 / 1861 / 1871
- Imply LA or age coverage for early years
- Treat mid-year estimates as census-day counts
- Overwrite `uk-population-estimate` (UKPOP) — this is a separate long-run pin

## Exit

Owner Gate 1 OK → Validation → cloud Ready (UI deferred to Claude / later brief).

**Shipped:** QA 13/1/0; Postgres **354**; registry Ready; no People Explorer wiring.
