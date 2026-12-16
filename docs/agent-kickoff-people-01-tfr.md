# Kickoff — People – Domain 01 total fertility rate (PE-G2-01F)

**Notion:** [01 – Population & Demography](https://app.notion.com/p/41c65471768581439137e77702283fdf)  
**Registry:** Live births / TFR (birth registrations)  
**Opened:** 2026-11-28  
**Owner:** People – Paths: `src/people/`, `data/people/total-fertility-rate-england-wales/`

Completes **Generations of Britain** fertility panel (period TFR, not completed family size).

## Goal

1. Pin ONS *Births in England and Wales: birth registrations* 2025 edition.
2. Build annual **total fertility rate** (children per woman):
   - Long series: England, Wales and elsewhere, 1938–2025 from Table_10 mother ASFRs (classic five-year bands through “40 and over”).
   - 2025 country spots: England and Wales from Table_1 published TFR (ages 15–44).
3. Validate 2025 EWE ASFR-derived TFR ≈ bulletin **1.39** (within 0.02).
4. Cloud load → registry Ready → remove Generations TFR EmptyStage.

## Do not

- Treat TFR as completed family size
- Mix mid-year MYEB5 births with calendar TFR without labelling
- Invent UK TFR from E&W alone (Scotland/NI out of this pin)
- LAD25 invent

## Exit

QA → Validation notes → cloud → Generations UI.
