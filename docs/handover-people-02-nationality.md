# Handover — PE-G2-02O LTIM top nationalities (Tables 3a–3f)

**Date:** 2026-12-01 · **Owner:** People (Orchestrator executing) · **Kickoff:** [agent-kickoff-people-02-nationality.md](agent-kickoff-people-02-nationality.md)
**QA:** [qa_report_people_g2_02o_ltim_nationality_2026-12-01.md](../data/qa/qa_report_people_g2_02o_ltim_nationality_2026-12-01.md) — **13 pass / 1 warn / 0 fail**

## Hand-off

| Item | Value |
| --- | --- |
| Indicator | `ltim-migration-by-nationality` |
| Source | ONS LTIM provisional, YE June 2026, Tables 3a–3f (no new download; shared pin) |
| URL | `https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/populationandmigration/internationalmigration/datasets/longterminternationalimmigrationemigrationandnetmigrationflowsprovisional/yearendingjune2026/nov2026publicationspreadsheetfinal.xlsx` |
| Retrieved | same timestamp as the shared LTIM pin (`long-term-international-net-migration` manifest) |
| SHA-256 | `589660bb050a4706aecb79c5615e2cdac1cb259b3d76ee67d774c1b47127cafc` |
| Entrypoint | `uv run python -m people.connectors.ltim_migration_by_nationality` |
| Names | `src/people/connectors/nationality_names.py` (25 nationalities → country + ISO3; PE-G2-02Q extends it) |
| Output | `data/people/ltim-migration-by-nationality/` (`manifest.yaml`, `curated/observations.csv`, `raw/`) |
| Rows | **900** = (4 tables × 4 reasons + 2 tables × 1 total) × 10 nationalities × 5 periods |
| Cloud | Postgres release **371**, current, 900 observations (direct `DATABASE_URL`; RLS on) |
| QA | `uv run python -m validation.qa_people_g2_02o_ltim_nationality_2026_12_01` |

## What the data is

- Year ending June only, **YE Jun 22 → YE Jun 26 P** (five points). Only YE Jun 26 P is provisional; YE Jun 25 R is revised and final.
- Three separate groups: EU+ visa holders (3a/3b), EU settled status (3c/3d, **total only**), non-EU+ (3e/3f).
- Reasons where published: all reasons, work-related, study-related, other. The "all reasons" figure is as published, never derived.
- Notes dims: `source_table`, `nationality`, `country`, `iso3`, `nationality_group`, `flow`, `reason`, `rank_ye_jun_2026`, `period`, `revision`, `period_type=year_ending`, `measure_type=flow`.

## Findings that change the UI

1. **The ten are per table, not per group.** Each table ranks its own ten by its YE Jun 2026 value, so the immigration and emigration lists differ: non-EU+ has Nepalese only in immigration and Canadian only in emigration; EU settled differs in 3 of 10 names (immigration only: Dutch, German, Slovak; emigration only: Greek, Hungarian, Lithuanian). `rank_ye_jun_2026` is therefore **per (group, flow)**. A country in one list but not the other has no value for the other flow: show "Not published", never zero.
2. **Rounding bites.** Values are rounded to the nearest thousand. EU+ visa and EU settled numbers are mostly 0–6,000; change rows for them are coarse. Work + study + other can differ from "all reasons" by rounding (QA tolerance ±2,000: all rows within).
3. **Source quirk fixed:** `"Bulgarian "` has a trailing space in Table 3d. Names are stripped.

## Not done here (by design)

- No net by nationality (not published).
- No merge of the three groups.
- Registry (Notion): no earlier row existed (the "row #4 in Scoping" note was stale). A new row was created as Ready on 2026-12-01: https://app.notion.com/429654717685810f94ffc8140383d292 — linked in the manifest.
- UI: Nationalities › Board (slice 1) is next, per [design-people-migration-nationality.md](design-people-migration-nationality.md).
