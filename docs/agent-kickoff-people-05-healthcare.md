# Kickoff — People Domain 05 Healthcare & the NHS

**Sector:** [People & Society](https://app.notion.com/p/40d654717685819e8d4ff7a613402ee3)  
**Domain:** [05 · Healthcare & the NHS](https://app.notion.com/p/41c65471768581a6b446c1c51a7278c7)  
**Opened:** 2026-12-15 · **Task:** PE-G1-05 → Wave A after owner confirms slice  
**Owns:** `src/people/`, `data/people/` (People agent) · UI/glossary/Registry (Orchestrator)

## Remit

Independently audit official healthcare-system sources, register indicators, ingest and validate, then ship a **functional** explorer with the brand kit. Nine research areas = coverage, **not** nine tabs. Claude creative redesign comes **after** functional close (owner 2026-12-15); do not wait on it.

## Boundaries (locked)

| Topic | Home |
| --- | --- |
| Prevalence, mortality, HLE, disability, mental-health *outcomes* | People **04** — Follow only |
| NHS waits, activity, workforce, capacity, mental *services* | People **05** |
| Healthcare public spending | Economy **07** — Follow |
| Population denominators | People **01** |
| Geography spine | Regions |

Honesty: pathways ≠ unique patients; England ≠ UK; provider location ≠ patient residence; do not invent care-pathway diagrams without linked published data.

## Seed (reuse)

- `nhs-elective-waiting-list` — RTT incomplete pathways, England, connector `people.connectors.nhs_elective_waiting_list`. Re-validate / re-pin in Wave A; never fork.

## P1 first slice (proposed Wave A — confirm with owner)

Access and waiting:

1. RTT incomplete / complete pathways (extend seed)  
2. A&E attendances and published wait standards  
3. Diagnostic waiting times  
4. GP appointments (volume / interval as published)  
5. Cancer waiting-time standards (distinct standards kept separate)

Devolved nations: inventory in G1; do not silently harmonise into one UK series.

## G1 deliverable

Write `docs/handover-people-05-healthcare.md` modelled on `docs/handover-people-04-health.md`:

1. Coverage table for all nine areas (Ready / identified / blocked / out of scope)  
2. Already-in-repo reuse list  
3. Source families (one connector → many indicators)  
4. Candidate indicator inventory with provisional ids and wave tags  
5. Statistical contract and owner decisions needed  
6. Recommended Wave A–… build order  

Spot-check live publisher URLs (HTTP 200 + expected file type). Mark unverified items clearly. No cloud load, nothing Ready from G1 alone. Registry rows wave by wave after owner confirms.

## Out of scope for G1

- Ingest, Validation, cloud load, UI shell  
- Claude aesthetic brief  
- Domain 04 outcome series  
- Economy spending series  
