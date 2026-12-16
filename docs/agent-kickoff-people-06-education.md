# Kickoff — People Domain 06 Education & Skills

**Sector:** [People & Society](https://app.notion.com/p/40d654717685819e8d4ff7a613402ee3)  
**Domain:** [06 · Education & Skills](https://app.notion.com/p/41c65471768581daa658d12ffe13b14e)  
**Opened:** 2026-12-15 · **Task:** PE-G1-06 → Wave A after owner confirms slice  
**Owns:** `src/people/`, `data/people/` (People agent) · UI/glossary/Registry (Orchestrator)

## Remit

Audit official education sources across the ten research areas, register indicators, ingest and validate, then ship a **functional** explorer with the brand kit. Ten areas = coverage, **not** ten tabs. Claude creative redesign comes **after** functional close.

## Boundaries (locked)

| Topic | Home |
| --- | --- |
| Schools, pupils, attainment, attendance, SEN, FE, HE (People catalogue) | People **06** |
| Employment, earnings, public education spending | Economy — Follow |
| Social mobility / inequality synthesis | People **07** — Follow later |
| Family context | People **03** — Follow |
| Child health outcomes | People **04** — Follow |
| Population denominators | People **01** |

Honesty: pupil ≠ enrolment ≠ school ≠ staff FTE ≠ start ≠ completion ≠ graduate. England KS2/GCSE/SEN ≠ automatic UK. No school-quality rankings from raw outcomes. Destinations only from genuinely linked official cohorts.

## Seed (reuse)

- `gcse-grade-4-english-maths` — listed on sector page / catalogue. Confirm Ready vs seed in G1; re-pin if needed; never fork.

## P1 first slice (proposed Wave A — confirm with owner)

Schools, pupils, attainment, attendance, official destinations:

1. Schools / pupils / characteristics (DfE school census)  
2. Attendance / persistent absence  
3. KS2 and/or KS4 attainment (pin revised vs provisional carefully)  
4. Sustained destinations where a linked official series exists  

Early years, SEN depth, workforce, FE/HE, adult skills → later waves per brief P2–P4.

## G1 deliverable

Write `docs/handover-people-06-education.md` modelled on `docs/handover-people-04-health.md`:

1. Coverage table for all ten areas (+ transitions cross-cut)  
2. Already-in-repo reuse list  
3. Source families (one connector → many indicators; prefer DfE EES)  
4. Candidate indicator inventory with provisional ids and wave tags  
5. Statistical contract and owner decisions needed  
6. Recommended Wave A–… build order  

Spot-check live publisher URLs. Mark unverified items. No cloud load, nothing Ready from G1 alone.

## Out of scope for G1

- Ingest, Validation, cloud load, UI shell  
- Claude aesthetic brief  
- Domain 05 Healthcare (parked — owner + Claude design)  
- Economy spending / earnings forks  
