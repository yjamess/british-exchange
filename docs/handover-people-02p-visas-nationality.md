# Hand-off — PE-G2-02P Home Office visas granted by nationality

| Item | Value |
|------|-------|
| Indicator | `home-office-visas-by-nationality` |
| Source | Home Office, Immigration system statistics YE Sep 2026, "Entry clearance visa applications and outcomes detailed datasets", sheet `Data_Vis_D02` |
| URL | https://assets.publishing.service.gov.uk/media/6afd7db5df17de35d3a44e5f/entry-clearance-visa-outcomes-datasets-sep-2026.xlsx |
| Released | 2026-11-26 · retrieved 2026-12-01 |
| SHA-256 | `e43c612005bca999558b8f0b9eca069e7f9c316c77b50816b79171a81bd28004` |
| Entrypoint | `uv run python -m people.connectors.home_office_visas_by_nationality` |
| Names module | `src/people/connectors/home_office_nationality_names.py` (219 names, hand-matched) |
| Output | `data/people/home-office-visas-by-nationality/` (`manifest.yaml`, `curated/observations.csv`, `raw/`) |
| Rows | 25,638 · 217 nationalities · 6 routes · calendar 2014–2025 and YE Sep 2015–2026 |
| Unit | visa grants (outcome `Issued`) |
| QA | `data/qa/qa_report_people_g2_02p_home_office_visas_nationality_2026-12-01.md` — 16 pass / 0 warn / 0 fail |
| Cloud | Postgres release **372** |

## Decision on row count (Orchestrator)
Full set kept (25,638 rows), not top N. The API returns one route at a time with `?category=<route>` (`kind=` in notes); the largest slice is 4,632 rows (~3 MB), under the 10,000 limit. The UI must load a slice **on demand**, not with the page.

## Notes dims
`series=HO-ISS-Vis_D02; source_table=Vis_D02; nationality; country; iso3; region; kind=work|study|family|visitor|other|all; event=grant; period_type=calendar|year_ending; period_label; measure_type=administrative`

## What was checked
- Every YE Sep 2026 route total equals the Home Office summary table (work 229,637 · study 338,019 · family 55,687 · visitor 2,240,271 · all 2,931,854).
- Seventy comparisons against Vis_01 (calendar 2014–2025 plus YE Sep 2025/2026): 0 differ.
- Every curated value equals an independently recomputed sum of the raw rows.
- "All" applicant type is **not** a subtotal of main + dependant, so applicant types are added together; the grand total proves it.

## Findings the UI must respect
- **Visitor visas are 76% of all grants.** Never default to "All routes"; never fold visitor into "other".
- **Absent ≠ zero.** The source lists only combinations that occurred. Missing = no row.
- **43 nationalities have a correct code but no shape on the 110m map** (small states and territories). They appear in ranks and tables, not on the map.
- **Five names are not countries** (`Stateless`, `Refugee`, `Other and unknown`, `British overseas citizens`, `Former Yugoslavia`): kept in totals, empty `iso3`, never drawn.
- Two names have grants only before 2014 (Serbia and Montenegro, Montserrat) and so have no rows.
- Map ids `KOS` (Kosovo), `PSX` (Palestine) and `CYN` (Northern Cyprus) are the map's own ids, not ISO.
- Hong Kong includes some British Nationals (Overseas) (publisher note 13).
- Grants are not people and not arrivals. Do not put them beside LTIM counts as if they measured the same thing.

## UI groundwork (for Claude)
`web/src/brand/people/migration-model.ts` (`VisaRoute`, `visaBoard`, `VISA_PERIOD_ENDS`), `useIndicatorSlice.ts` (on-demand loader with a session cache), `citations.ts` (`homeOfficeVisasNationality`). The `routes` view is **not** wired yet.

## Registry
[Notion row](https://app.notion.com/429654717685816687ddcec9740e1882) — Ready, 2026-12-01; linked in the manifest.

## Not done
- The Visas and asylum › By nationality view (UI) — left to Claude.
