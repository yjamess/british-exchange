# Kickoff — People – Domain 02 Migration & Mobility (research audit)

**Sector:** [People & Society](https://app.notion.com/p/40d654717685819e8d4ff7a613402ee3)  
**Domain brief:** [02 · Migration & Mobility](https://app.notion.com/p/41c654717685819d9a5edefd4ff31f8d)  
**Work plan:** PE-G1-02  
**Opened:** 2026-12-01  
**Owner:** People – **Paths:** `src/people/`, `data/people/`  
**Must follow:** [people-g1-taxonomy-ownership.md](people-g1-taxonomy-ownership.md) – [handover-people-01-population.md](handover-people-01-population.md)  
**Handover (this task):** `docs/handover-people-02-migration.md`

**No Ready from research alone. Claude creative redesign HOLD.** Functional Explorer shell after G2 cloud pins + Validation, copying Population / Energy stage grammar.

---

## Domain question

How do people move into, out of and around Britain, and how has that movement changed over time?

### Four candidate experiences (Notion — functional first)

| Experience | Job |
| --- | --- |
| Britain's Migration Ledger | Arrive / leave / net over time; definitions and revisions |
| Journeys Within Britain | Internal relocation; gain/lose areas; OD only if published |
| Residents and Origins | Foreign-born / passport / year-of-arrival stocks (census) |
| The Moving Population | Compatible characteristics + admin routes kept separate |

---

## Goal

1. Independently verifiable **source inventory** for Domain 02 (ONS LTIM, ONS internal migration, Home Office immigration system, Census resident composition, NRS/NISRA where needed): URL, release id/date, licence, geography, frequency, units, revision behaviour, UK-nation limitations.
2. Inspect Registry and existing connectors first — **reuse** `long-term-international-net-migration` and People 01 components / denominators; do not re-ingest.
3. Map each candidate to a **registry row** (open/update — status Scoping/Sourcing, not Ready from research).
4. Apply the logical contract from the Notion brief: `measure_type` (stock/flow/admin), `direction`, origin/destination only when published, nationality ≠ birthplace, UK/GB/E&W coverage explicit. Census years differ (E&W/NI 2021, Scotland 2022).
5. Sample QA plan against official headlines; interpretation boundary locked (visa ≠ arrival; asylum application ≠ LTIM; stock ≠ that year's flow).
6. Short list of functional chart/table/map baselines (questions first). Handover: `docs/handover-people-02-migration.md`. Update Notion Domain 02 status section when research closes.

---

## Ingest priority (research order)

1. Audit / re-validate existing seed `long-term-international-net-migration` (May 2026 pin) — check for newer LTIM release
2. LTIM immigration + emigration gross flows (same workbook family if available) — separate indicator ids
3. LTIM characteristics only where the published sheets measure them
4. Reuse People 01 `population-components-of-change` international migration components (Follow, no duplicate)
5. ONS internal migration England & Wales (in/out/net; bilateral OD only if a separate publish exists)
6. Home Office immigration system statistics (visa / asylum / settlement) — label as administrative events
7. Census 2021 (E&W) + Scotland/NI resident composition (stocks)
8. Historical continuity / method breaks — never force a false continuous series

---

## Do not

- Edit Economy / Housing / Energy trees or Regions geometry packs.
- Mark Ready or skip Validation.
- Build Claude creative redesign (HOLD); functional shell only after G2.
- Equate net migration with foreign-born stock; mix visa grants into LTIM; invent OD flows or Sankey links.
- Silently harmonise census identities, age bands or boundaries across nations.
- Fork People 01 population denominators or components pipelines.

---

## Exit

Orchestrator reviews handover → opens PE-G2-02* ingest tasks for first-priority pins → Validation after raw+curated+checksums → owner visual review before any Claude presentation brief.
