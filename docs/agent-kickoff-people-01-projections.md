# Kickoff — People – Domain 01 national population projections (PE-G2-01G)

**Notion:** [01 – Population & Demography](https://app.notion.com/p/41c65471768581439137e77702283fdf)  
**Registry:** [National population projections](https://app.notion.com/p/41c6547176858124b3c9dbc293528ee3)  
**Opened:** 2026-11-29  
**Closed:** 2026-11-29 — **done** (release **351**; Futures live)  
**Owner:** People – Paths: `src/people/`, `data/people/national-population-projections/`

Unlocks **Britain's Possible Futures**.

## Goal

1. Pin ONS Z1 *Zipped population projections data files, UK* — **2024-based** (`uk1.zip`).
2. Emit UK total population (persons) for mid-years 2024–2124 for:
   - principal (`ppp`)
   - high / low fertility (`hpp` / `lpp`)
   - high / low migration (`pph` / `ppl`)
   - high / low population (`hhh` / `lll`)
3. Notes: `measurement_type=projection`, `scenario=<code>`, `base_year=2024`. Never treat as observed history.
4. Validate principal mid-2025 ≈ summary 69,502,341; cloud → Ready → Futures UI.

## Do not

- Splice projections onto estimate charts as continuous history
- Invent UK from nations or vice versa
- Claim forecasts / political scenarios
- LAD / subnational NPP in this pin

## Exit

QA → cloud → Futures functional baseline.

**Shipped:** QA 10/0; Postgres **351**; registry Ready; `/people?domain=population&view=futures`.
