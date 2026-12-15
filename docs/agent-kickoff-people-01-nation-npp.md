# Kickoff — People – Domain 01 nation NPP (PE-G2-01I)

**Notion:** [01 – Population & Demography](https://app.notion.com/p/41c65471768581439137e77702283fdf)  
**Opened:** 2026-12-01  
**Closed:** 2026-12-01 — **done** (release **353**; Futures Place live)  
**Owner:** People – Paths: `src/people/`, `data/people/population-projections-by-uk-nation/`

Extends **Britain's Possible Futures** with England / Wales / Scotland / NI.

## Goal

1. Pin ONS 2024-based Z3–Z6 zips: `en1.zip`, `wa2.zip`, `sc1.zip`, `ni1.zip`.
2. Emit nation totals for the same seven scenarios as UK Z1 (principal + fertility / migration / population variants).
3. Notes: `measurement_type=projection`, `do_not_sum_to_uk=true`. UK stays on `national-population-projections`.
4. Gate sequence: curated pin → **owner inspect** → Validation → cloud → Futures Place control.

## Do not

- Sum nations to invent UK
- Splice onto MYE history charts
- Claim forecasts

## Exit

Owner Gate 1 OK → Validation → cloud Ready → Futures nation selector.

**Shipped:** QA 17/0/0; Postgres **353**; registry Ready; Futures Place + Data nations series.
