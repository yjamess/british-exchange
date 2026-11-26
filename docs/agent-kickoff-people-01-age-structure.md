# Kickoff — People – Domain 01 age structure (PE-G2-01C)

**Notion:** [01 – Population & Demography](https://app.notion.com/p/41c65471768581439137e77702283fdf)  
**Registry:** [Population age structure](https://app.notion.com/p/41c65471768581cda4dfd580c4023618)  
**Opened:** 2026-11-18  
**Owner:** People – Paths: `src/people/`, `data/people/population-age-structure/`

Unlocks Notion experience **The Shape of Britain** (broad bands first).

## Goal

1. Ingest broad age bands **0–15 – 16–64 – 65+** by sex (`female` / `male` / `all`) for UK + four nations.
2. Source: ONS MYEB1 (same family as subnational totals) — `boundary_version=LAD23` for LA grain; nation aggregates labelled honestly.
3. G1 notes dims required. Derived dependency ratios are **out of scope** for this pin (separate derived indicator later).
4. Validation sample vs MYEB sums; cloud load; registry → Ready only after Validation.

## Do not

- React / G3
- Single-year-of-age pyramid yet (bands first)
- LAD25 invent
- Silently treat LA-sum UK as superior to UKPOP when they disagree — document difference

## Exit

Handover + QA → Validation → cloud.
