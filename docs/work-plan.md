# British Exchange — Work plan

## Sector status and People split · 2026-12-15

**Owner decision (2026-12-02, still current):** Housing & Land, Economy & Public Finance and Energy & Industry are **complete** and are the golden standard for every later sector (frame, charts, maps, Notes foot, terms, sources, Data tab, policy ledger, Reference band). People & Society is the sector in progress. Rule: [`.cursor/rules/orchestrator.mdc`](../.cursor/rules/orchestrator.mdc); checklists: [`.cursor/skills/orchestrator/SKILL.md`](../.cursor/skills/orchestrator/SKILL.md).

**OMD refresh (2026-12-15, sector orchestrator):** Orchestrator rule + skill updated for golden-sector status, People Health / Households / Sector ownership, component kit (`PlaceThreads`, plate families, map import paths), glossary/definitions/sources checklist, and `REFERENCE_COPY` (People households + health filled). Disk cleanup (screenshots, dist, `.next`, lab-tiles) done locally; not part of this commit.

**Owner decision (2026-12-15) — design handoff:** Cursor ships each domain with the **existing brand kit** (Explorer shell, `TimeChart`, maps, instruments from `@/brand`). That functional G3 does **not** wait for Claude creative design. After a domain's data + functional shell are done, the **owner + Claude** push the visual design further. Older "Claude creative redesign HOLD" lines mean *Claude does not redesign mid-build*; they do **not** block G3. Matches the People hub workflow: Cursor data/research → owner/ChatGPT visual scope → Claude creative → G4.

**Owner decision (2026-12-15) — domains 05–10 assigned:** All ten Notion domain briefs are complete. Orchestrator may open Wave C onward without waiting for 03/04 formal close. Sequencing from the hub: **C** 04 Health / 05 Healthcare / 06 Education → **D** 07–09 → **E** 10.  
**Owner redirect (2026-12-15, same evening):** Domain **05 Healthcare** is **owner + Claude design** right now — Cursor does **not** run G1/G2/G3 on 05 until that design pass hands back. **Active Cursor build: Domain 06 Education & Skills** (then 07+).
| Sector | Status |
| --- | --- |
| Housing & Land | Complete (Gate 4: [housing-gate4-audit-2026-11-26.md](housing-gate4-audit-2026-11-26.md)) |
| Economy & Public Finance | Complete (Gate 4: [gate4-audit-economy-sector-2026-11-17.md](gate4-audit-economy-sector-2026-11-17.md)) |
| Energy & Industry | Complete (domain Gate 4 audits `gate4-audit-*.md`; close audit 2026-11-26) |
| People & Society | In progress — 01–02 built; 03–04 deep; **05 Claude design**; **06 Education Wave A Ready + G3 shell** |
| Government, Infrastructure, Regions, History | Seed configuration only; start after People closes |

**People runs two orchestrators in parallel** (Economy 09 / 10 precedent):

| Orchestrator | Domain | Section in this plan |
| --- | --- | --- |
| Households | 03 Households & family life | "People – Domain 03 Households & Family Life" below |
| Health | 04 Health & health outcomes | "People – Domain 04 Health & Health Outcomes · Wave C" below |
| **Sector (this chat)** | 06+ (05 parked for Claude) | "People – Domain 06 Education & Skills" below |

Neither domain orchestrator runs the sector audit. Shared People files are edited by exact-string replacement only (list in the rule). Glossary slugs are unique across `terms.yaml`.

## People – Domain 04 Health & Health Outcomes · Wave C · 2026-12-02

**Notion:** [04 · Health & Health Outcomes](https://app.notion.com/p/41c65471768581f5b4afceac411d742a) — scope approved 2026-12-02; the nine research areas are coverage requirements, **not nine tabs**. Claude creative redesign is **owner+Claude after functional close** (2026-12-15 handoff); do not block G3 on it.  
**Kickoff:** [agent-kickoff-people-04-health.md](agent-kickoff-people-04-health.md) · **Handover:** [handover-people-04-health.md](handover-people-04-health.md)  
**Ownership:** People (`src/people/`, `data/people/`) for data; Orchestrator (Health) for UI, glossary, sources and the Registry.  
**Status (2026-12-15):** Wave A–D Ready in cloud. **Owner override:** Health explorer is **seven research tabs + Data** (defy “nine areas ≠ tabs”): Life and health · Deaths · Long-term conditions · Disability · Mental health · Rich and poor areas · Avoidable deaths · Data. Behaviours and maternal/infant omitted until Ready. **Deepen (2026-12-15):** Disability (FRS age/region/impairment + Census severity) and Mental (suicide counts, APMS CMHC, QOF mental registers) on-stage; APMS release 424 Ready. **HLE Notes (2026-12-15):** Life and health › Healthy life expectancy — What this shows / How it is counted reworded (self-rated health + 95% interval as survey uncertainty; inspect-only, no chart band); years in poor health notes that no interval is invented. **Next:** Wave E / MBRRACE still HQIP-blocked; spot-check deepen + HLE Notes on deploy; chart-form wiring inventory deferred by owner. Owner+Claude visual push when domain exits.

### PE-G1-04 — Health research audit
- Owner: People (Orchestrator executing the audit)
- Status: **done** (2026-12-02)
- Inputs: Notion brief; [people-g1-taxonomy-ownership.md](people-g1-taxonomy-ownership.md); repo connectors and manifests; cloud `/indicators`; Registry; live publisher pages
- Output: [handover-people-04-health.md](handover-people-04-health.md) (coverage by area, source families, ~60 candidate indicators, statistical contract, build order, owner decisions); kickoff for Wave A
- Notes: three research agents verified editions and URLs on 2026-12-02; Orchestrator spot-checked six direct URLs (all 200, correct file types). Everything except the existing `life-expectancy-at-birth` is **identified**, not Ready.

### Review — PE-G1-04 (2026-12-02)
- **Shipped:** Coverage inventory for all nine areas. One series Ready (`life-expectancy-at-birth`: UK, age 0, 86 rows, release 113). Wave order A–E by the brief's priorities. Six source families, so one connector feeds many indicators (ONS life expectancy, ONS deaths, OHID Fingertips API, Census via Nomis bulk, England surveys and GP registers, devolved registrars).
- **Blocked or thin (say so on the page):** UK disability-free life expectancy (ONS paused after 2020–22); no UK-wide annual mortality from ONS (discontinued; E&W only); no routine mortality rates by ethnicity or religion; OHID self-harm admissions paused; child mental health survey stale (2023); MBRRACE-UK perinatal and maternal mortality are © HQIP, not OGL.
- **Time-sensitive:** ONS National life tables 2023–25 lands **10 Dec 2026**; pin Wave A only after checking whether that edition is out.
- **Owner decisions (2026-12-02):** (1) first slice = Wave A **plus** `hle-by-deprivation-ew`; (2) UK mortality shown as **nations side by side**, never summed into a UK total; (3) MBRRACE-UK: owner is **seeking permission from HQIP** (copyright requests, `communications@hqip.org.uk`; route and costs in handover §7a), so it stays out of the build until a written reply is recorded; (4) Registry rows **wave by wave**.
- **Registry (2026-12-02):** seven new Scoping rows (Wave A: [life expectancy by nation and age](https://app.notion.com/p/42a65471768581e09530d54b638dd4a5), [healthy life expectancy UK](https://app.notion.com/p/42a65471768581efa837fc946412ce65), [HLE by deprivation E&W](https://app.notion.com/p/42a6547176858106a715ee6bf84c1d2a); Wave B: [local-area life expectancy](https://app.notion.com/p/42a654717685810eb482dece3e677ff2), [deaths by cause E&W](https://app.notion.com/p/42a65471768581919276fcc81725524d), [deaths Scotland](https://app.notion.com/p/42a654717685812da571d3836bd05b8f), [deaths Northern Ireland](https://app.notion.com/p/42a65471768581b7aa54d7da1d6a6831)); existing [Deaths registered E&W](https://app.notion.com/p/41c65471768581c49890d9a82c7b74c3) row updated to the full Series DR source. All at Scoping, none Ready. The existing `life-expectancy-at-birth` row stays Ready.
- **Health explorer built (2026-12-02, 21:00 UTC, Health UI builder [18530ddf](18530ddf-eb02-4f35-ab50-8567b9bebd21)):** five tabs (Life and health · Deaths · Map · Gaps · Data) in `web/src/brand/people/health-*.tsx|ts`, frame `ExplorerHead → FigureStrip → ControlRow → Stage`. Five series declared in `sector-pages.ts`, health keys in `terms.ts`, `citations.ts`, `reference/copy.ts`, `domain-sources.ts`. `node --test scripts/health-model.test.mjs` 9/9; `tsc` shows no errors in Health files (9 pre-existing errors in Population and Housing). Not browser-checked (owner: skip browser checks). **Shared-file note:** one `health-asmr` break and one format branch were added to `web/src/brand/housing/atlas/model.ts` (Housing-owned); additive, accepted; move to `health-model.ts` if Housing wants it clear. **Structural audit (2026-12-02, 21:08 UTC):** [report](../data/qa/people-04-health-structural-audit.md): 5 PASS, 3 WARN, 1 FAIL. The FAIL (Data-tab source line missing its period) and the WARNs (single-year labels on rolling windows, Cornwall and Isles of Scilly outlined only as E06000052, Map search and legend, glossary keys in `terms.ts`) went back to the Health UI builder for fixes. Re-audit before the close audit. **Fixes landed (21:15 UTC):** all five findings fixed by the Health UI builder; orchestrator re-checked: every `formatSource` call in `health-*.tsx` carries a period, `tsc` shows 0 errors in Health files (9 pre-existing in Population and Housing), `health-model.test.mjs` 9/9. **Shared component sign-off:** `housing/atlas/AreaMap.tsx` `selected` now takes one code or a list (outlines every part of Cornwall and Isles of Scilly); orchestrator reviewed it as backward compatible for single-code callers. Glossary note: `terms.yaml` has no quintile term (Wales uses quintiles); the `deprivation-decile` definition names it. Add one if the owner wants it.
- **Causes ingest built (2026-12-02, 21:16 UTC, [Causes ingest](c7643f4d-c241-48ed-85db-94d6dca51dd9)):** `deaths-by-cause-ew`, Nomis NM_161_1, 2013–2025, 18,252 rows (10,998 counts, 7,254 ASMR; 559 genuine gaps), SHA-256 `7bdb8d40…2197`, 94 causes (20 ICD-10 chapters, 71 ONS leading-cause rows). Chapters sum to all causes in 195 of 195 combinations; 60 of 60 ASMR match Series DR to 0.05. **Orchestrator rulings** in `docs/handover-people-04-health.md` §8 item 7 (LC41 label, responsible presentation, no residents-only E&W rate, no blocks or age bands). Not Ready, nothing loaded. Validation launched ([Causes Validation](ceb3e6e8-fdf9-4a85-821a-7df6be1b326d)) to write `data/qa/people-04-health-causes.md`. Next: fix pass if needed, Registry row to Validation, owner approval to load, then a causes view on the Deaths tab.
- **Causes Validation (2026-12-02, 21:32 UTC, [Causes Validation](ceb3e6e8-fdf9-4a85-821a-7df6be1b326d)):** `data/qa/people-04-health-causes.md`: 8 PASS, 1 FAIL, 1 WARN; numbers verified (195 of 195 chapter sums, 60 of 60 ASMR, live Nomis API and rendered web table match, LC41 has no method rows). Recommendation Not Ready until three metadata fixes: LC47 ICD-10 range (Nomis lists U07.1, U07.2, U10.9, U12.9; Series DR drops U12.9), a false "never published" note on cause 98 neonatal rates, and the connector blanking `notion_registry_url`. Orchestrator ruled: keep Nomis's LC47 with the corrected label and caveat; residents-only E&W rate stays out. Fix pass sent to [Causes ingest](c7643f4d-c241-48ed-85db-94d6dca51dd9); targeted re-check, then owner approval to load, then the causes view on Deaths.
- **Causes view built (2026-12-03, [Health UI builder](18530ddf-eb02-4f35-ab50-8567b9bebd21)):** Deaths tab measure "Leading causes of death" (`health-causes.tsx`): Show rate or count, Sex, Place (England or Wales, never combined), Year; one-cause time series with England and Wales as separate lines. LC41 keeps its published title, Samaritans line, no method of death, ICD-10 range in the Notes foot. LC47 range U07.1, U07.2, U10.9, U12.9 with the Series DR caveat. Glossary-slug test and causes test added. Orchestrator re-check: `tsc` 9 pre-existing errors, none in Health; `health-model.test.mjs` 11/11; live API `store=postgres` returns England causes rows (7,293). **Open (minor):** the `healthBoundaries` citation still reads "December 2025" as a fixed string. Close audit running ([Close audit](5d75b4ca-05d9-4cc7-9aad-65fa779684c5)) to write `data/qa/people-04-health-close-audit.md`.
- **Close audit H-1 fixed (2026-12-06):** close audit blocked on honesty (rates under 20 deaths / `flag_u` drawn solid). Owner chose withhold. Health UI builder started the fix then hit a usage limit; orchestrator finished it. 541 leading-cause ASMR rows in the curated file carry `flag_u` (all also under 20 deaths) and are now withheld, count stays visible. Data-tab LC41/LC47 notes added. Re-check appended to `data/qa/people-04-health-close-audit.md`: H-1 **PASS**, honesty cleared. `health-model.test.mjs` 12/12. **Owner can close Health**, subject to non-blocking leftovers below.
- **Housekeeping (2026-12-06):** causes manifest entries 1–3 moved from `open_questions` to `decisions` (Validation R6); LC03/LC38 title note stays in `open_questions`. `healthBoundaries` citation now names the pack update date and id (`source updated 29 April 2026; regions.gb-boundaries-source`). Notion brief [04 · Health](https://app.notion.com/p/41c65471768581f5b4afceac411d742a) progress rewritten for 6 December 2026 (Ready series, area table, owner decisions, next).
- **Health re-audit clean (2026-12-03, [re-audit](331113dd-4002-4b39-94fa-77f9294295ff)):** `data/qa/people-04-health-structural-audit-recheck.md`: all seven checks PASS after the fixes. Causes view on the Deaths tab and three low notes (hard-coded "December 2025" boundary label, life-table method note, glossary-slug test) sent to the Health UI builder ([Health UI builder](18530ddf-eb02-4f35-ab50-8567b9bebd21)). Close audit after that re-audit.
- **Deaths by cause Ready (2026-12-03, owner approved load):** `deaths-by-cause-ew` loaded to Postgres (release 411, 18,252 observations) and served by the live API with `store=postgres`. Validation re-check: Ready with caveats (`data/qa/people-04-health-causes.md`). Registry row set to Ready. **Still open:** the causes view on the Deaths tab; a Health explorer re-audit after the fixes (running, `data/qa/people-04-health-structural-audit-recheck.md`); the `open_questions` entries 1–3 in the causes manifest are decisions and should move to a `decisions` key (Validation R6, not blocking).
- **Owner decisions (2026-12-02, 21:05 UTC):** (1) add leading causes now, so a People agent is ingesting `deaths-by-cause-ew` (Nomis `NM_161_1`, ICD-10, Wave B) under the suicide definition and no-method rule; no cloud load until Validation passes and the owner approves; the Deaths tab gets a causes view after that. (2) Keep all four Gaps menus. **Open:** structural audit running (`data/qa/people-04-health-structural-audit.md`); close audit after the owner reviews.
- **Wave A QA closeout and orchestrator decisions (2026-12-02, 20:50 UTC):** Validation closed the four open checks in `data/qa/people-04-health-wave-a-closeout.md` (rows appended to the checks CSV). **04A-12 PASS:** OSR register row 743 (National Life Tables, accredited 20 Apr 2011). **04B-13:** the ONS bulletin has no 65 to 69 figures, so the check is retired as worded; the dataset match stands as PASS (7,326 of 7,326 rows). **04D-14:** group population weights are not published, so the check is closed as "not reproducible from published data"; the published SII values are used as published and are not recalculated. **04D-15 PASS:** Fingertips 90825 carries no designation, and the LE sheets carry none. **Caveat correction:** OSR moved the APS-based health state life expectancies from "suspended" (9 Oct 2024) to "cancelled" (24 Aug 2026). Corrected in the two connectors and two manifests; live metadata pushed after owner approval. **Next checks:** re-read OSR row 743 and re-pin both life-table series on 10 Dec 2026.
- **Wave A display rules and Registry links (2026-12-02, orchestrator, 19:50 UTC):** explorer display rules written as `docs/handover-people-04-health.md` §8 (deprivation index segments with a labelled gap at each boundary; Cornwall and Isles of Scilly shown only as the combined area; UK age 0 read from `life-expectancy-at-birth`). Each of the four manifests now names its own Registry row. Fixed a loader gap: `load_ready.py` `METADATA_FIELDS` omitted `notion_registry_url` and `agent_owner`, so `--metadata` never wrote them; the four rows now store their own links (verified read-only). The `hle-by-deprivation-ew` open question is closed as a decision. Still open: glossary rows in `terms.yaml`, citations and series declarations, the Health shell, unverified items 04A-12, 04B-13, 04D-14, 04D-15, and the 04C national death-count storage choice. Test failures in `tests/test_policy_events.py` and `tests/test_policy_records.py` belong to other work and were not touched.
- **Wave A Ready (2026-12-02, 19:30 UTC, owner approved "load all"):** four series loaded to Postgres and served by the live API with `store=postgres`: `life-expectancy-nations-ages` (release 388, 43,344 obs), `healthy-life-expectancy-uk` (386, 146,520), `deaths-registered-ew` (385, 29,877), `hle-by-deprivation-ew` (387, 13,552). `life-expectancy-at-birth` unchanged (86). Registry rows set to Ready. **Still open before the Health shell (GLOSS and G3):** explorer wiring and break markers (04D index, 04C Cornwall code, 04A UK age 0 from the Ready series), per-manifest Registry links, the glossary seed, citations and series declarations, the 10 Dec re-pin.
- **Wave A Validation (2026-12-02, 19:21 UTC):** report `data/qa/people-04-health-wave-a.md`. 04A, 04B, 04D recommended Ready with caveats; 04C Not Ready (QA 04C-11, Table 10 caveat and label). Orchestrator decision: UK age 0 is owned by `life-expectancy-at-birth`, so 04A drops K02000001 age 0 (86 rows). Fix pass `0fc3031f-b3da-4a35-84c6-7e6f55ff88bb` done (fixes A, B, C; hashes in `data/people/*/curated/observations.csv` verified by orchestrator). Targeted re-check `54dfb4a8-fe5f-4d60-b001-6de6a7f1da8a` passed (`data/qa/people-04-health-wave-a-recheck.md`): all three fixes hold, 04C cleared. Candidates for cloud load: 04A, 04B, 04C, 04D, each with caveats (04A UK age 0 from `life-expectancy-at-birth`; 04C compound Cornwall code; 04D index break). Still open before Ready: per-manifest Registry links, unverified items 04A-12, 04B-13, 04D-14, 04D-15, undecided national death-count storage (04C). Registry rows set to Validation. Cloud load **not** started; waits for owner approval after targeted re-check.
- **Wave A built (2026-12-02, 18:49–19:01 UTC):** 04A–04D complete by People agent `9e68629a-e19f-4304-b307-0badd68c576c`. Not Ready, not loaded. Validation launched as `20ca5e2e-5caa-47ab-9972-40ebcec31803` (writes `data/qa/people-04-health-wave-a.md` only). Open orchestrator findings: (1) UK age-0 rows in `life-expectancy-nations-ages` duplicate the Ready `life-expectancy-at-birth` series; (2) England and Wales deprivation index vintage breaks at 2021–23 to 2022–24, needs UI caveat; (3) 2023–25 life tables status to confirm on 10 Dec; (4) Registry links for the four rows still to set.
- **Wave A launched (2026-12-02, 18:43 UTC):** People agent subagent `9e68629a-e19f-4304-b307-0badd68c576c` running PE-G2-04A → 04D in sequence, with the Fingertips cross-check in 04D. Scope: `src/people/` and `data/people/` only; no cloud load, nothing Ready, no commit. Owner review and Validation follow its report.
- **Wave A handed off (2026-12-02):** readiness check and a paste-ready People agent prompt are at the top of `docs/agent-kickoff-people-04-health.md`. Landing pages for 04A–D respond; direct workbook filenames are still to be confirmed at pin time.
- **Owner, later 2026-12-02:** (5) **HQIP data request made**; MBRRACE-UK stays Blocked until a written reply is recorded. (6) **Fingertips accepted**: one thin F3 connector. Wave A stays on ONS workbooks; Fingertips SII (`92901`, `92031`) is a Validation cross-check in 04D and is first ingested in Wave C. Findings (API routes, single-year vs three-year life expectancy trap, SII vintage, DFLE candidate `93562` / `93523` unverified) are in handover §3.
- **Still open:** none that block Wave A.
- **Next:** PE-G2-04A–D (Wave A); People ingests, then Validation. Wave A should pin only after checking whether the 10 Dec 2026 edition is out.

### PE-G2-04A — Life expectancy by nation and single age
- Owner: People → Validation → Orchestrator (cloud) · Status: **Ready with caveats** (2026-12-02; release 388) · Indicator: `life-expectancy-nations-ages`
- Inputs: ONS period expectation of life by single year of age (2022–24, released 10 Dec 2025; 2023–25 due 10 Dec 2026)

### PE-G2-04B — Healthy life expectancy (UK)
- Owner: People → Validation → Orchestrator (cloud) · Status: **Ready with caveats** (2026-12-02; release 386; OSR cancelled 24 Aug 2026, caveat corrected) · Indicator: `healthy-life-expectancy-uk`
- Inputs: ONS health state life expectancies 2011–13 to 2022–24 (19 Feb 2026). Official statistics in development; derived poor-health years are computed in the UI and labelled Exchange-derived.

### PE-G2-04C — Deaths registered, England and Wales
- Owner: People → Validation → Orchestrator (cloud) · Status: **Ready with caveats** (2026-12-02; release 385; national totals not stored, see handover §8) · Indicator: `deaths-registered-ew`
- Inputs: ONS Series DR 2025 (25 Sep 2026). Registrations, not occurrences; ESP2013 rates; reuse People 01 for total deaths.

### PE-G2-04D — Healthy life expectancy and life expectancy by deprivation (England and Wales)
- Owner: People → Validation → Orchestrator (cloud) · Status: **Ready with caveats** (2026-12-02; release 387; index breaks segmented in the UI, SII as published) · Indicator: `hle-by-deprivation-ew` (owner moved it into Wave A, 2026-12-02)
- Inputs: ONS HLE by national area deprivation, England (IMD deciles) and Wales (WIMD quintiles), 2022–24 (15 Apr 2026). Two separate series; index vintages mixed within each; Official statistics in development.

### Wave B opened (2026-12-09, owner)
- **Scope left:** `life-expectancy-local-areas`, `deaths-scotland`, `deaths-northern-ireland` (nations side by side, never summed). **`deaths-by-cause-ew` already Ready** (release 411) — not re-ingested.
- **Kickoff:** [agent-kickoff-people-04-health.md](agent-kickoff-people-04-health.md) › Wave B hand-off. People agent: PE-G2-04E → 04G in order. No cloud load, nothing Ready, no UI until Validation + owner approval.
- **Landing pages checked 2026-12-09:** ONS local LE dataset (2001–03 to 2022–24 edition, released 10 Dec 2025); NRS ASDR ESP page (2025 tables published 3 Nov 2026); NISRA RGAR 2025 Deaths (19 Nov 2026, Excel tables). Direct filenames confirmed at pin time.
- **Out of scope:** MBRRACE-UK; Wave C–E; re-pin of national life tables (calendar leftover, separate).

### Review — Wave B ingest (2026-12-09, [People Wave B](52ff20c4-de58-4993-b0ad-f5554ac2936d))
- **Shipped (not Ready):** three connectors + curated files under `data/people/`; each connector re-ran with identical curated SHA. Paths: `life_expectancy_local_areas` (398,560 obs), `deaths_scotland` (21,356; 100 suppressed rates), `deaths_northern_ireland` (2,335).
- **Orchestrator rulings (before Validation):** (1) Keep `STORE_NATIONAL_TOTAL_COUNTS = False` for Scotland and NI (People 01 owns national death totals). (2) NI Trust ODS codes ZT001–ZT005 are organisation ids, not map geographies — rates may be stored; **UI must not choropleth-join Trusts** until a geography decision. (3) Clackmannanshire+Stirling compound area stays compound; never add to members. (4) Do not claim NRS 8-day rule in Notes until a published NRS citation is found. (5) Local LE curated ~148 MB — plan bulk load path at cloud step.
- **Next:** Validation → `data/qa/people-04-health-wave-b.md`; Registry → Validation; owner load approval only after QA Pass (or Pass with caveats).

### Review — Wave B Validation (2026-12-09, [Wave B Validation](6e8fca50-1da6-4329-8a12-57dfb0db9e75))
- **Report:** [people-04-health-wave-b.md](../data/qa/people-04-health-wave-b.md) — 50 checks: 37 pass, 12 warn, **1 fail**.
- **04E** `life-expectancy-local-areas`: **Not Ready** — 21 English county councils (`E10…`) labelled `geo_level=local_authority`; manifest claims lower-tier only. Values match ONS (398,560). Fix: People metadata/label only (`county` for E10 + manifest/README); then targeted re-check.
- **04F** `deaths-scotland`: **Ready with caveats** (load pending).
- **04G** `deaths-northern-ireland`: **Ready with caveats** (load pending).
- **Next:** People fix pass on 04E → Validation re-check → owner approval to load 04E–04G (bulk path for 04E ~148 MB).

### Review — 04E-13 People fix (2026-12-09, [People fix](a6110a3e-2fa2-4c50-b4e5-63e44cb5b42f))
- **Shipped:** `geo_level=county` for 21 `E10` English counties; 294 lower-tier stay `local_authority`. Values unchanged (notes only on 18,480 rows). Curated SHA `c91dbf9a…3c77`. Manifest/README corrected; sheet-3 200/400 wording aligned.
- **Next:** Validation targeted re-check of 04E-13 (append to `data/qa/people-04-health-wave-b.md`).

### Review — 04E-13 re-check cleared (2026-12-09)
- Hung [04E re-check](e51670d7-1c6a-40c2-b84f-0002650745d6) stopped (full workbook re-parse). Orchestrator lean pass: SHA `c91dbf9a…`; 21 `E10` = `county`; 294 LA; City/Scilly absent; docs corrected. Appended to [people-04-health-wave-b.md](../data/qa/people-04-health-wave-b.md).
- **04E / 04F / 04G:** all **Ready with caveats**. **Blocked only on owner cloud-load approval** (no UI until then).

### Review — Wave B cloud + UI (2026-12-09, owner approved load)
- **Loaded:** `deaths-northern-ireland` release **412** (2,335); `deaths-scotland` **413** (21,356); `life-expectancy-local-areas` **414** (398,560). Registry → Ready.
- **UI:** Deaths › Nations draws E&W + Scotland + NI (never summed). Map › Measure adds life expectancy at birth (UK local areas; counties excluded). Life + Gaps dual-sex charts use separate cool/warm tone families so females and males do not share a colour.
- **Series / Data tab / citations:** three indicators added to `sector-pages.ts`, `HEALTH_DATASETS`, `PEOPLE_SOURCE`.





### PE-G2-04E — Life expectancy for local areas (UK)
- Owner: People → Validation → Orchestrator (cloud) · Status: **Ready with caveats** (04E-13 cleared 2026-12-09; cloud load pending owner) · Indicator: `life-expectancy-local-areas`
- Registry: [Life expectancy for local areas of the UK](https://app.notion.com/p/42a654717685810eb482dece3e677ff2)
- Inputs: ONS *Life expectancy for local areas of the UK*, 2001–03 to 2022–24 (released 10 Dec 2025). Abridged tables; 95% intervals; LAs / ICBs / regions / nations as published; City of London and Isles of Scilly excluded by publisher. Never splice with complete national tables (~0.1 yr). Feeds Map depth / local gaps UI after Ready.
- Entrypoint: `cd src && uv run python -m people.connectors.life_expectancy_local_areas` · raw `2788875e…cd08` · curated `8307e7ee…21f5`

### PE-G2-04F — Deaths registered, Scotland (NRS)
- Owner: People → Validation → Orchestrator (cloud) · Status: **Ready with caveats** (QA 2026-12-09; cloud load pending owner) · Indicator: `deaths-scotland`
- Registry: [Deaths registered, Scotland (NRS)](https://app.notion.com/p/42a654717685812da571d3836bd05b8f)
- Inputs: NRS age-standardised death rates (ESP2013), 2025 edition (published 3 Nov 2026). Registration basis. Scotland, NHS boards, council areas as published. Shown beside E&W — never summed into a UK total. National total death counts not stored (People 01).
- Entrypoint: `cd src && uv run python -m people.connectors.deaths_scotland` · raw `5ddc0762…78d0` · curated `dc63e07c…c3`

### PE-G2-04G — Deaths registered, Northern Ireland (NISRA)
- Owner: People → Validation → Orchestrator (cloud) · Status: **Ready with caveats** (QA 2026-12-09; cloud load pending owner) · Indicator: `deaths-northern-ireland`
- Registry: [Deaths registered, Northern Ireland (NISRA)](https://app.notion.com/p/42a65471768581b7aa54d7da1d6a6831)
- Inputs: NISRA Registrar General Annual Report 2025 — Deaths tables (19 Nov 2026). Registration basis; NI / LGDs; ESP2013 rates in Table 5.7b (NI + districts). Trust count geography uses ODS ZT001–ZT005 (not map-safe). Shown beside other nations — never summed. National total death counts not stored (People 01).
- Entrypoint: `cd src && uv run python -m people.connectors.deaths_northern_ireland` · raw `5522b49e…b8ea` · curated `70eb6734…`

### PE-G2-04-REPIN — National life tables 2023–25
- Owner: Orchestrator (People agents stalled) · Status: **Ready** (2026-12-15) — Postgres releases **415** (at-birth, 88) and **416** (nations-ages, 44,352); QA `data/qa/people-04-health-life-tables-repin-2026-12-15.md`
- Pins: `nltuk198020233.xlsx` + `timeseries3yearex19802023.xlsx`. UK age 0 2023–25: F 83.25 / M 79.35 (bulletin 83.3 / 79.4). OSR 743 still accredited. Citations updated.
- Kickoff: [agent-kickoff-people-04-health.md](agent-kickoff-people-04-health.md) › life-table re-pin.

### PE-G2-04H → 04K — Wave C (opened 2026-12-15)
- Owner: People → Validation → Orchestrator · Status: **in_progress**
- Scope this pass: `health-inequalities-sii-rii-england` ([Registry](https://app.notion.com/p/43765471768581419de9c86d632c9c9a)), `avoidable-mortality-by-deprivation-ew` ([Registry](https://app.notion.com/p/43765471768581eb9f8fd3839e7dc6d2)), `census-general-health-ew` ([Registry](https://app.notion.com/p/43765471768581f98a21f0899f421504)), `census-disability-ew` ([Registry](https://app.notion.com/p/4376547176858183b883f542273c164a)). Full IoD packs deferred. Waves D–E follow after C Ready.
- Kickoff: [agent-kickoff-people-04-health.md](agent-kickoff-people-04-health.md) › Wave C.
- **04J/04K Census Ready (2026-12-15):** ingest [Census](ff80875e-80e2-4709-8477-fbdd2937e832); Validation [Census Validation](33b1e94a-6667-4b41-922f-b31cacb184d4) **Ready with caveats** (`data/qa/people-04-health-wave-c-census.md`); Postgres **417** disability (3,670), **418** general health (4,037); Registry Ready. Caveats travel with UI: counts ≠ ASP %; no county+district double-count; no sum of limited-a-lot + limited-a-little for bulletin disabled %.
- **04H/04I inequalities Ready (2026-12-15):** ingest [SII + avoidable](f12d3a54-ee5d-406d-9a1c-dfed9933f565); Validation [Inequalities Validation](3f29d76e-50cd-4389-a15f-e59c74e55d61) **Ready with caveats**; Postgres **419** avoidable-by-deprivation (19,460), **420** SII England (16,058); Registry Ready.
- **Wave C UI (2026-12-15):** Data tab datasets for all four Wave C series (+ Wave B INFO/table rows that were missing); `sector-pages` health series list; citations; glossary (`avoidable-mortality`, `census-general-health`, `disability-equality-act`); Gaps measure **Avoidable mortality** (four menus kept — Age locks to 0–74). Fingertips SII stays Data-only (England). Census stays Data-only this pass.
- **Blocked on permission:** MBRRACE-UK ([perinatal](https://app.notion.com/p/42a65471768581e0a221cb4a799e184a), [maternal](https://app.notion.com/p/42a654717685818ea9f3f4bf46dbed55)).
- **Next:** Wave D opened below (illness / mental health). Spot-check Gaps › Avoidable and Data on deploy when convenient.

### PE-G2-04L → 04N — Wave D (opened 2026-12-15)
- Owner: People (orchestrator executing) → Validation → Orchestrator · Status: **Ready (cloud + Data UI)**
- Ingested + Validated + loaded 2026-12-15 (no subagent — stuck Wave C UI agent cancelled):
  - `qof-disease-prevalence-england` — **history extended 2026-12-15:** 2,836 obs; seven nat/reg pins covering **2018–19 to 2025–26** (later book wins on overlap); release 422 still the live cloud cut — **re-validate + reload before UI sees the new years**; [Registry](https://app.notion.com/p/43765471768581ba9d8cd9e954bbb619)
  - `disability-prevalence-uk` — 138 obs; DWP FRS 2024–25 ch4 ODS; release 421; [Registry](https://app.notion.com/p/437654717685817d8a02f580522641b2)
  - `suicides-uk` — 3,375 obs; ONS E&W Table_1 only (no methods); release 423; [Registry](https://app.notion.com/p/43765471768581d5b226fdcfb96de7a7)
- QA: `data/qa/people-04-health-wave-d.md`
- UI: Data tab datasets `qof` / `frs_disability` / `suicides`; series + citations + glossary (`qof-recorded-prevalence`, `frs-disability`, `ons-suicide`); Causes Notes point to Data › Suicides + Samaritans 116 123.
- Honesty locks: diagnosed ≠ survey ≠ self-report; never sum conditions; suicide ≠ overall mental health; Samaritans 116 123; no NHS waits (Domain 05).
- **Blocked on permission:** MBRRACE stays out (HQIP).

### PE-G2-04O — Disability / Mental deepen (2026-12-15)
- Owner: Health orchestrator · Status: **Ready (cloud + on-stage UI)**
- FRS reload: tables 4.5a / 4.5b / 4.6 impairment shares → 238 obs; release **421**; QA `data/qa/people-04-health-disability-mental-deepen.md`
- APMS: `apms-common-mental-disorders-england` — 168 obs; NHS Digital Chapter 1 Table 1.3; release **424**; [Registry](https://app.notion.com/p/4376547176858118b11ef12d8a17c865)
- Disability tab measures: prevalence · age · region · impairment types · Census severity (E&W)
- Mental tab measures: suicide rate · suicides registered · common mental conditions (APMS) · GP registers (QOF DEP/MH/DEM)
- Contested: `sector-pages` + APMS series; citations `healthApms`; glossary `apms-cmhc`; Data dataset `apms_cmhc`; terms keys `disability-census` / `mental-cmhc` / `mental-qof` / `data-apms`
- Honesty: FRS impairments overlap (never sum); APMS ≠ QOF ≠ suicides; Samaritans 116 123; no method of death
- Devolved GP registers / cancer still deferred
- **Next:** spot-check Disability and Mental on deploy; Wave E when scheduled

### GLOSS-04-PEOPLE-HEALTH — Health terms and sources
- Owner: Orchestrator
- Status: **In place (2026-12-15)** — Health glossary rows live in `data/glossary/terms.yaml` (incl. HLE, years in poor health, FRS disability, APMS CMHC, QOF, suicide); `people/terms.ts` health keys wired; `REFERENCE_COPY.people.health` carries Terms + derived years-in-poor-health `sourcesNote` (What to know stays empty because each view owns its Notes). Deepen terms (`apms-cmhc`, `frs-disability`, …) added with PE-G2-04O.
- Output: keep slugs unique; run `uv run python -m britain_exchange.glossary --check` after any contested edit; cite via `PEOPLE_SOURCE` and `sector-pages` `series`.
- Notes: follow the checklist in the orchestrator skill (Glossary, definitions and sources). Do not invent causes; England ≠ UK unless a UK series exists.

---

## People – Domain 02 Migration by nationality · 2026-12-01

**Design:** [design-people-migration-nationality.md](design-people-migration-nationality.md) (rev. 2, six tabs plus Data) — functional spec for the nationality slices. **Claude holds the design for the rest of Migration** (owner decision, 2026-12-01): numbered lab first at `/design-lab/migration`, owner picks before any port.
**Kickoff:** [agent-kickoff-people-02-nationality.md](agent-kickoff-people-02-nationality.md)
**Ownership:** People (`src/people/`, `data/people/`) for data; Orchestrator for UI (`web/src/brand/people/`) and the crosswalk table.

### Review — nationality brief (2026-12-01)
- **Shipped:** Design spec (Map, Three counts, Survey years lens); data kickoff with corrections
- **Blocked:** nothing yet; UI waits on cloud Ready per slice
- **Corrections to the People brief:** (1) Census item needs a **new** pin — release 360 is `TS004` broad groups with no named countries; named countries are in `TS012` (84 categories); (2) split Home Office into one indicator per unit (grants vs claims); (3) pre-compute year-ending and calendar periods; (4) survey intervals stored as lower/upper bounds
- **Owner decisions:** six tabs plus Data — new `nationalities` (Board | Three counts) and `history` (label *Earlier records*); existing ids unchanged; grants by nationality becomes a By nationality breakdown on Visas and asylum; visas by nationality first, asylum claims by nationality a separate later indicator
- **Next (updated 2026-12-02):** PE-G2-02O shipped 2026-12-01 (see its section below); 02P–02R, 02S and 02T are built — see the 2026-12-02 entries.

### PE-G3-02C — Migration lab → Explorer port (Claude holds design)
- Owner: Orchestrator (Claude) · Status: **slice 1 built** (2026-12-02); owner confirms each slice
- Lab: `/design-lab/migration` (owner picks 2026-12-01: 3, 5, 6, 8, 9, 10, 11, 12, 13; 7 dropped; 1/2/4 replaced by 12/13)
- Slice 1 International — **built:** `MigrationLedger` (lab 08: year ending June columns, Total | By nationality via `cols`, house timeline play, 90% interval hairlines) replaces the quarterly TimeChart; By age = `ToneGrid signed` (lab 09). Shared: `--bo-loss-0…6` tokens, `lossColor`, `ToneGrid signed`, `MapLegend ramp="loss"`, `TimeChart` band `label` (fixes "Spread of local authorities" on the interval). Identity › Grids › Signed grids exception recorded.
- Slice 2 Within Britain — **built** (2026-12-02): Breakdown "From elsewhere" → **Between places** (id `od`): Places = Regions and nations | London boroughs (`TwoWayLedger`, lab 12, tile picker) | Local authorities (lab 03: `AreaMap` + `FlowTail` + RankBars, Show = Moves into/out of via `odir`); By age → lab 13 (`AreaMap` one age across places + `LabelledColumns` one place across ages + RankBars; keys `iarea`, `odir`, `iage`, `isex`). Totals unchanged. Fixes: `internal-migration-age-sex` now loads in 9 parts by category × demographic (was truncated at 10k of 56,088 rows); Barnsley/Sheffield old codes mapped to map codes (`mapCode`); Migration pack carries LA geometry.
- Slice 3 Residents — **built** (2026-12-02): Measure adds **Birthplace that stands out** (lab 05, `BirthplaceSquares`; computed on the server in `birth-standout.ts` from TS012 read one country at a time + TS015 totals; withheld if any read fails; 2021-only districts mapped to region); **Year of arrival** → layers (lab 06, `ArrivalLayers`: E&W + regions + one added LA via `carea`). Birthplace and Passports unchanged. Citation `censusBirthDetailed` added.
- Slice 4 Nationalities — **built** (2026-12-02): Show = **Top ten** | **Three counts** (`nshow`; lab 10): LTIM immigration (LabelledColumns, emigration line), Home Office visas granted by nationality (LabelledColumns + routes RankBars), Census 2021 born there (ReadoutCard); figure strip switches to the three counts. Server module `nationality-counts.ts` (visas all + 5 routes, TS012 E&W). **Board world map + arcs removed** (nationality ≠ origin; spec already said no map). Citations `visasNationality`, `censusBirthDetailed`.
- Slice 5 Earlier records — **built** (2026-12-02): new view `history` ("Earlier records", before Data; keys `hflow`, `hgroup`): LTIM Table 2.02 as two TimeCharts (older groups 1991–2015, newer 2004–2019) on a shared 1991–2019 axis and scale, 95% interval band, post-2011-Census revised net as reference; never joined to admin LTIM. Citation `ltimHistorical`.
- Open: phone-width check of the new instruments; browser check of the Data view series added 2026-12-02 (see the Data view entry below).

### PE-G3-02D — Migration split (owner, 2026-12-02)
- Decision: Migration splits into three People domains — **Migration** (to and from the UK), **Moving within Britain**, **Born abroad** (Census 2021) — one view per tab, at most 2 menus per tab where the data allows. Done in order; owner checks each step.
- **Step 1 — built:** Migration tabs are Over time · Reasons · Ages · Nationalities · Visas · Asylum (+ Within Britain · Residents until steps 2–3) · Data. Breakdown menu → tabs; Mid-year change dropped (Population › Births, deaths and migration has it); Visas and asylum split (route menus filtered); Earlier records → Over time › Period "1991 to 2019 (survey)", never joined to the admin series; Three counts → panels under Nationalities when a nationality is clicked (Show menu gone). Old links (`lens=`, `view=routes`, `view=history`, `nshow=`) land on the new tab (`asTab`). `tsc` no new errors; eslint 0 errors; headless check of every tab and the legacy links.
- **Step 2 — built:** **Moving within Britain** is People's eleventh domain (`domain=moving`, after Migration; owner approved the eleventh slot). Tabs Map · Between places · Ages · Data (Breakdown menu gone; Data offers the four internal-migration series only). Same canvas in `moving` mode (`MigrationCanvas domain="moving"`); `loadMoving` loads internal series + LA geometry, and Migration no longer loads them. Old links (`domain=migration&view=journeys[&jlens=]`, internal Data series) redirect server-side (`legacyPeopleRedirect`). Rail icon `i-ref-people-moving.png` from Geograph *Removal van in Christchurch Road* (Basher Eyre, CC BY-SA 2.0), registered in `data/icon-refs/people/`. Taxonomy doc amended. `tsc` no new errors; eslint 0 errors.
- **Step 3 — built:** **Born abroad** is People's twelfth domain (`domain=born-abroad`, after Moving within Britain). Tabs Birthplace · Stands out · Passports · Year of arrival · Data (Measure and Nation menus gone). Birthplace: one `AreaMap` of local authorities across England, Wales and Northern Ireland (share of usual residents; residents for the total; bands `born-*-share` in `housing/atlas/model.ts` from the 2021 spread), a regions-and-nations list (E&W regions, Wales, Northern Ireland — each its own share, never summed), and the top-countries cards (region from the server pack, district on demand via `useBirthPlaceTop`). Census 2021 districts merged in April 2023 are summed into their councils on the map (`censusMapCode`); merged councils and NI districts do not open cards. EU-only / NI-only categories leave the other nation blank. `loadBornAbroad` loads the Census stocks + geometry; Migration keeps only the E&W total for Nationalities' share line. Old Residents and Census Data links redirect (`legacyPeopleRedirect`). Rail icon `i-ref-people-born-abroad.png` from *Brick Lane street signs* (James Cridland, CC BY 2.0). `tsc` no new errors; eslint 0 errors. Not browser-checked (owner: skip browser checks).
- **Folded back (owner, 2026-12-02):** twelve People domains felt wrong, and internal moves and people born abroad are still migration. Moving within Britain and Born abroad are tabs in Migration again: Over time · Reasons · Ages · Nationalities · Visas · Asylum · **Within Britain** (View = Map | Between places | Ages) · **Born abroad** (View = Birthplace | Stands out | Passports | Year of arrival) · Data. Kept from steps 2–3: one view per sub-view, the E&W + NI Birthplace map, list and cards, the loader split (`loadMoving`, `loadBornAbroad` merged in `buildPeople`). Removed: the two rail entries, ids, pack keys and `domain` prop. `legacyPeopleRedirect` sends `domain=moving` / `domain=born-abroad` links to the matching Migration tab and View; old `jlens` / `rm` links work unchanged. Rail icons `i-ref-people-moving.png` / `i-ref-people-born-abroad.png` stay on disk and in `data/icon-refs/people/` but are not in the catalogue. `tsc` no new errors; eslint 0 errors. Owner may revisit the structure when the People sector is finished.
- **Tab order (owner, 2026-12-02):** Over time · Nationalities · Ages · Reasons · Visas · Asylum · Within Britain · Born abroad · Data (how many → who → why and by which route → within Britain → born abroad).
- **Over time redesigned (owner, 2026-12-02):** the year-ending-June `MigrationLedger` (lab 08) is replaced by two shared `TimeChart` panels — *Came and left* (immigration and emigration, year ending each quarter) and *Net migration* with the Table 2 revision-based 90% interval as a band. Columns menu (`cols`) removed; Period and Nationality stay. `MigrationLedger.tsx` is no longer imported (file kept).

### PE-G2-02O — LTIM top nationalities (Tables 3a–3f)
- Owner: People → Validation → Orchestrator (cloud)
- Status: **done** (2026-12-01)
- Inputs: pinned `nov2026publicationspreadsheetfinal.xlsx` (no new download)
- Output:
  - Indicator `ltim-migration-by-nationality` — **900** rows (25 nationalities; YE Jun 22 → YE Jun 26 P)
  - Connector `people.connectors.ltim_migration_by_nationality`; names in `nationality_names.py`
  - Handover [handover-people-02-nationality.md](handover-people-02-nationality.md)
  - QA [qa_report_people_g2_02o_ltim_nationality_2026-12-01.md](../data/qa/qa_report_people_g2_02o_ltim_nationality_2026-12-01.md) — **13 pass / 1 warn / 0 fail**
  - Postgres release **371**
- Notes: ten chosen per table by YE Jun 2026 value, not re-ranked per year; **lists differ by flow** (rank is per group + flow); three groups separate; no net; Registry (Notion) row created Ready 2026-12-01

### Review — PE-G2-02O (2026-12-01)
- **Shipped:** Tables 3a–3f cloud Ready (release 371)
- **Blocked:** none
- **Warn (V7):** immigration and emigration top-ten lists differ as published — the board shows each table's own ten, and the foot says so
- **Next:** PE-G2-02P → 02R shipped (see review below); PE-G3-02B slices 2–4 are UI, left to Claude

### PE-G2-02P — Home Office visas by nationality
- Owner: People → Validation → Orchestrator (cloud)
- Status: **done** (2026-12-01) — [handover](handover-people-02p-visas-nationality.md)
- Inputs: Immigration system statistics YE Sep 2026, `entry-clearance-visa-outcomes-datasets-sep-2026.xlsx`, `Data_Vis_D02` (pinned, SHA-256 `e43c6120…8004`)
- Output: indicator `home-office-visas-by-nationality` (unit: visa grants), 25,638 rows, release **372**
- QA: [qa_report_people_g2_02p_home_office_visas_nationality_2026-12-01.md](../data/qa/qa_report_people_g2_02p_home_office_visas_nationality_2026-12-01.md) — **16 pass / 0 warn / 0 fail**
- Notes: full set kept; API serves one route at a time (`?category=`); UI must load on demand. Visitor = 76% of grants.

### PE-G2-02Q — Census detailed birthplace + name crosswalk
- Owner: People → Validation → Orchestrator (cloud; Orchestrator adds crosswalk table)
- Status: **done** (2026-12-01) — [handover](handover-people-02q-census-birthplace.md)
- Inputs: Census 2021 `TS012` via Nomis bulk (pinned, SHA-256 `8ab15357…296d`)
- Output: indicator `census-country-of-birth-detailed`, 28,469 rows (83 columns × 343 places), release **373**; `data/people/reference/nationality_crosswalk.csv` (244 rows)
- QA: [qa_report_people_g2_02q_census_birthplace_detailed_2026-12-01.md](../data/qa/qa_report_people_g2_02q_census_birthplace_detailed_2026-12-01.md) — **17 pass / 0 warn / 0 fail**
- Notes: name match only; E&W 2021 only; parents and children overlap (`is_leaf=true`); TS004 and TS012 are different classifications and are never mixed. Crosswalk is in the cloud (see Review — three issues, below): `nationality_crosswalk`, `GET /reference/nationality-crosswalk`.

### PE-G2-02R — LTIM historical by country of residence (Table 2.02)
- Owner: People → Validation → Orchestrator (cloud)
- Status: **done** (2026-12-01) — [handover](handover-people-02r-ltim-historical.md)
- Inputs: ONS LTIM Table 2.02, two pinned editions (2020 edition, new groupings 2004–2019; 2016 edition, old groupings 1991–2015)
- Output: indicator `ltim-historical-country-of-residence`, 9,775 rows in two series (`LTIM-2.02-new` 3,620; `LTIM-2.02-old` 6,155), release **374**
- QA: [qa_report_people_g2_02r_ltim_historical_2026-12-01.md](../data/qa/qa_report_people_g2_02r_ltim_historical_2026-12-01.md) — **17 pass / 0 warn / 0 fail**
- Notes: **two classifications, not one 1991–2019 series** (1991–2003 only under the old groups); discontinued, never joined to admin LTIM (differs by up to ~240k a year); 2011 Census revised UK net kept alongside the original (groups sum to the original); `ci95` kept as published ± half-width, not turned into bounds; load by `?series=`.

### Review — PE-G2-02Q and 02R (2026-12-01)
- **Shipped:** TS012 detailed birthplace + crosswalk (release 373); LTIM Table 2.02 history (release 374). All data tasks of the nationality package (O, P, Q, R) are cloud Ready.
- **Blocked:** none.
- **Findings for Claude:** (1) 02R is two series — filter by `series` first; (2) TS004 vs TS012 differ, never mix; (3) census-revised net ≠ sum of groups for 2001–2011.
- **Orchestrator fix:** manifests recorded `connector_module: __main__` when run with `python -m`. `Connector.write_hand_off` now resolves the real module name; the four connectors of this package were regenerated. Five older People manifests (`internal-migration-age-sex`, `internal-migration-region-od`, `ltim-migration-by-age-sex`, `ltim-migration-by-reason`, `ltim-migration-uncertainty`) still say `__main__` until their next run.
- **QA lesson:** the first 02R QA draft passed one check vacuously (read the wrong header row, compared 16 cells instead of 2,708). The check now requires the exact derived count.
- **Registry:** four rows created Ready in the Notion registry (02O–02R) and linked from each manifest. No earlier nationality row existed.
- **Next:** PE-G3-02B slices 2–4 (UI, Claude). Glossary terms for Population and Migration are done (GLOSS-03-PEOPLE, 2026-12-02); terms for the new nationality tables are in that list.

### Review — three issues settled before slices 2–4 (2026-12-01)
Owner raised three issues; each is closed.
1. **Nationality is not a place — no map.** The spec and slice 1 shaded nationality on a world map, which reads as "people came from X" and contradicts the spec's own rule (nationality ≠ place of origin ≠ country of birth). **Decision: ranked bars** (no tile grid: it needs a new instrument and invites the same reading). Applied to slice 1 (built), the visas By nationality view and Three counts titles (spec). Labels use the publisher's nationality name ("Indian"); the country name appears only on the country-of-birth panel. Spec: [design-people-migration-nationality.md](design-people-migration-nationality.md) rev. 3.
2. **Earlier records cannot be one 1991–2019 group line.** Table 2.02 is two classifications that overlap and do not share group names. **Decision:** a `Grouping` control — All countries 1991–2019 (default) · Current groups 2004–2019 · Earlier groups 1991–2015 — one classification per chart. Only the "All countries" total is continuous, because all 152 overlapping cells are identical across the two tables (re-checked on the curated file), with a seam mark at 2016. URL: `hflow`, `hgrouping`, `hgroup`.
3. **Crosswalk now in the cloud.** Migration `012_nationality_crosswalk.sql` (RLS on, no policies, no `anon`/`authenticated` grants — checked live), loader `uv run python -m britain_exchange.nationality_crosswalk` (validates the People CSV, loads 244 rows), route `GET /reference/nationality-crosswalk[?source=ltim|home_office]` (25 + 219 rows; six null `iso3`, stored as NULL not ''). The People CSV stays the pin and People's file; Orchestrator owns the table, loader and route. **Slice 3 is no longer blocked on this.**

### PE-G3-02B — Migration nationality UI
- Owner: Orchestrator
- Status: **slice 1 built** (2026-12-01); slices 2–4: **data ready, UI left to Claude** (owner direction: data first)
- Slices: 1 Nationalities › Board — **done** · 2 Visas and asylum › By nationality (P ready) · 3 Nationalities › Three counts (Q ready) · 4 Earlier records (R ready)
- Slice 1 shipped: tab `nationalities` (URL `nflow`, `ngroup`, `nreason`, `nperiod`, `country`); ranked bars (fixed YE Jun 2026 order, nationality names) + change rows (YE Jun 2022 → 2026 provisional); **no map** (revised 2026-12-01, see the review above); Data series "LTIM top ten nationalities"; one Notes foot. Reason control hidden for EU settled (total only); an unpublished reason falls back to the total.
- Shared components: unchanged. The earlier `WorldChoropleth` `countNoun` prop was removed again, so Energy and Economy are untouched.
- Checks: `tsc` clean for touched files (remaining errors are existing, in `PopulationCanvas` / `HousingExplorer`); `eslint` 0 errors; browser-checked on `/people?domain=migration&view=nationalities` after the map was removed.

---

## People – Domain 03 Households & Family Life · 2026-12-01

**Notion:** [03 · Households & Family Life](https://app.notion.com/p/41c65471768581788408d50cf4aebd20) — depth pass closed for owner decision; Claude creative redesign **HOLD**.  
**Kickoff:** [agent-kickoff-people-03-households.md](agent-kickoff-people-03-households.md)  
**Ownership:** People (`src/people/`, `data/people/`) — Follow People 01 TFR / Housing concealed / Economy finances; no forks.

### Households — later waves? No.

**No Health-style B–E plan.** Domain 03 is one depth pass (**03A–I** plus the Scotland/NI and extended census loads). Owner (2026-12-15): the four items below are **close requirements**, not optional polish — still not a Wave C–E ladder.

| Close requirement | Status | Owner | Kind |
| --- | --- | --- | --- |
| Marriages 2024–25 | **blocked** — ONS release still unpublished (provisional Dec 2026–Jan 2027) | People (watch → ingest when out) | Re-pin / extend `marriages-england-wales`; tracker `marriages-and-civil-partnerships` stays Blocked until then |
| Scotland output-area page | **done** — Data › Scotland Census signed Storage download | Orchestrator (UI) | **UI only** — no new ingest |
| NRS dash-as-zero confirmation | **waiting** — owner sent 2026-12-15 | Owner (reply) → Orchestrator (file in QA / Notes) | Method note; site still treats `-` as zero until NRS confirms |
| P4 Follow links | **todo** — no People Follow edges yet | Orchestrator (UI) | Fertility → People 01; concealed → Housing; **not** new ingest |

Do not open a Households Wave C/D/E. Close waits on these four (marriages may remain Blocked if ONS has not published).

### PE-G1-03 — Households research audit
- Owner: People (Orchestrator executing)
- Status: **done** (2026-12-01)
- Inputs: Notion Domain 03 brief; [people-g1-taxonomy-ownership.md](people-g1-taxonomy-ownership.md); cross-sector backlog
- Output: [handover-people-03-households.md](handover-people-03-households.md); Registry Scoping rows; Notion Domain 03 status updated
- Notes: LFS Families and households **2025** (17 Apr 2026) is first pin — 29.0m UK households; Census TS003 for Atlas; marriages E&W still unpublished

### Review — PE-G1-03 (2026-12-01)
- **Shipped:** Source inventory; interpretation boundary (household ≠ dwelling ≠ family); first-pin target + headlines
- **Blocked:** Marriages/civil partnerships E&W 2024–2025 until Dec 2026–Jan 2027
- **Next:** **PE-G2-03A** — pin `familiesandhouseholdsuk2025.xlsx`; Validation; then Households functional shell

### PE-G2-03A — Families and households LFS 2025 (UK)
- Owner: People → Validation → Orchestrator (cloud)
- Status: **done** (2026-12-01)
- Inputs: [handover-people-03-households.md](handover-people-03-households.md); ONS 2025 xlsx
- Output:
  - Indicator `families-and-households` — **680** rows (UK 1996–2025; household types, size, family types)
  - Connector `people.connectors.families_and_households`
  - Checksum `a89eaa3d7f519bfa949c7cfa12f531b8c7a86c704adcb70e81f49567ae724a91`
  - QA [qa_report_people_g2_03a_families_households_2026-12-01.md](../data/qa/qa_report_people_g2_03a_families_households_2026-12-01.md) — **8 pass / 0 warn / 0 fail**
  - Postgres release **361**
  - Registry Ready: [Families and households (UK LFS)](https://app.notion.com/p/42965471768581e58196d2e26daed20f)
- Notes: 2025 UK 29,003,000 households · 29.5% one-person · avg size 2.36; LFS survey ≠ census

### Review — PE-G2-03A (2026-12-01)
- **Shipped:** LFS families/households cloud Ready (361)
- **Blocked:** Marriages still unpublished
- **Next:** **PE-G3-03** Households Anatomy functional shell; then Census TS003 Atlas

### PE-G3-03 — Households Anatomy functional shell
- Owner: Orchestrator (UI)
- Status: **done** (2026-12-01)
- Inputs: release 361; [handover-people-03-households.md](handover-people-03-households.md); `exchange-domain-view` skill
- Output:
  - `/people?domain=households&view=anatomy` — LFS household/family/size TimeCharts
  - Tab labels (plain words; ids stable): Households · Map · Families · Living arrangements · Data — not Notion experience titles
  - Paths: `HouseholdsCanvas.tsx`, `households-model.ts`, `PeopleCanvas.tsx`, `load.ts`
- Notes: Claude redesign HOLD; experience names ≠ tab contract

### Review — PE-G3-03 (2026-12-01)
- **Shipped:** Households domain Ready in rail; Anatomy + Data from cloud 361
- **Blocked:** none for Anatomy
- **Next:** **PE-G2-03B** Census TS003 household composition (Atlas)

### PE-G2-03B — Census TS003 household composition (Atlas)
- Owner: People → Validation → Orchestrator (cloud + UI)
- Status: **done** (2026-12-01)
- Inputs: [handover-people-03-households.md](handover-people-03-households.md); Nomis `census2021-ts003.zip`
- Output:
  - Indicator `census-household-composition` — **2744** rows (E&W country/region/LTLA; composition kinds)
  - Connector `people.connectors.census_household_composition`
  - Checksum `86f1a4097a2e1cd69e162cd5d36f75ce2f23c05e5da70a81075e36fbde9c92f1`
  - QA [qa_report_people_g2_03b_census_hh_comp_2026-12-01.md](../data/qa/qa_report_people_g2_03b_census_hh_comp_2026-12-01.md) — **8 pass / 0 warn / 0 fail**
  - Postgres release **362**
  - Map UI: `/people?domain=households&view=atlas` — one-person / single-family / lone-parent shares
  - Registry Ready: [Census household composition (England and Wales)](https://app.notion.com/p/42965471768581479729f1b975cd847c)
- Notes: E&W 24,783,199 households · 30.2% one-person · 63.0% single-family; stock ≠ LFS survey

### Review — PE-G2-03B (2026-12-01)
- **Shipped:** TS003 cloud Ready (362); Households Map choropleth + rank bars
- **Blocked:** Marriages still unpublished; Formation / Living arrangements wait on next pins
- **Next:** **PE-G2-03C/D** divorces / young adults (or marriages when published)

### Review — Notion scope update (Orchestrator, 2026-12-02)
- **Notion brief changed:** seven research areas are *coverage*, not tabs; each must end as Ready / Source identified / To validate / Blocked / Out of scope with indicator ids; priorities P1 living arrangements → P2 formation/dissolution → P3 geography/history → P4 cross-sector Follow; verify 361–362 and the 25.4% → 28.7% claim before publishing; **recheck the marriage release schedule — do not assume blocked.**
- **Finding (corrects the 2026-12-01 handover):** marriages are **not** blocked. ONS published final *Marriages in England and Wales: 2023* on 18 Nov 2025 (series from 1837); only **2024–2025 are unpublished** (next release TBA). Divorces and dissolutions 2024+2025 (23 Sep 2026) and Marital status and living arrangements (31 Jul 2026) are also out. The 25.4% (2015) and 28.7% (2025) figures reproduce from the ONS counts (3,295k/12,961k; 3,783k/13,193k).
- **Delegation (the Orchestrator does not do role work):** ingestion (People) → independent QA (Validation) → registry (Orchestrator clerk) → UI shell (Orchestrator/UI) → cloud load (after QA).

### PE-G2-03C → 03I — Households depth ingest (2026-12-02)
- Owner: People (connectors built; Orchestrator executed the first build before delegation was enforced) → **Validation** → Orchestrator (cloud + UI)
- Status: **in_progress** — curated + manifests on disk, **not Ready, not in cloud**; Validation running
- Shared helper: `src/people/connectors/_pinned.py` (pin + checksum, ONS symbol handling `[x] [z] [w] [u]`); no new dependency
- Output (all pinned under `data/people/<id>/raw/2026-12-02/`, run with `cd src && uv run python -m people.connectors.<module>`):

| Task | Indicator | Rows | Source | Checks done at build |
| --- | --- | --- | --- | --- |
| 03C | `young-adults-living-with-parents` | 3,960 | ONS `youngadults2025.xlsx` (17 Apr 2026), UK LFS, 1996–2025, ages 15–34, by sex | 20–34 share 25.4% (2015) / 28.7% (2025) from counts |
| 03D | `living-alone-by-age-sex` | 630 | Families and households 2025 Table 6 (same pin as 361) | 2025 total 8.57m |
| 03E | `families-dependent-children` | 1,080 | same workbook, Tables 3–4 | 8.512m families, 14.783m children, 1.946m lone-parent |
| 03F | `marital-status-living-arrangements` | 9,726 | ONS E&W 2002–2025 (31 Jul 2026) | bulletin 49.1% / 10.8% / 2.2% of 18+ reproduce |
| 03G | `divorces-and-dissolutions` | 2,101 | ONS 2024+2025 edition (23 Sep 2026), E&W 1858–2025 | 105,961 / 105,002 / 959 |
| 03H | `marriages-england-wales` | 2,302 | ONS 2023 workbook (18 Nov 2025), E&W 1837–2023 | 224,402 / 216,901 / 7,501; rate 18.1; median age 34.8 / 33.0 |
| 03I | `census-household-size` | 3,087 | Nomis TS017, E&W country/region/LTLA | 24,783,199 households; bands sum to total |

- Notes: LFS = survey with CV/CI kept; divorces/marriages = administrative events (never divide divorces by same-year marriages — the published rate uses married population); marital status ≠ cohabitation; "not in a couple" ≠ living alone; marital/living age groups break in 2025.
- Gates: Validation reports → Orchestrator reviews → cloud load → Registry Ready → UI loads from cloud.
- **Registry (2026-12-02, all at Validation, none Ready):** [young adults](https://app.notion.com/p/429654717685813eaf9ef322daf50be3) · [living alone](https://app.notion.com/p/42a65471768581adad56d2b366e831a9) · [families with dependent children](https://app.notion.com/p/42a6547176858189af06ebbe5777fe5e) · [marital status and living arrangements](https://app.notion.com/p/42a6547176858123ae02e7ec9d33a1d3) · [divorces and dissolutions](https://app.notion.com/p/429654717685811caea7c48cb9ae99f2) · [marriages E&W](https://app.notion.com/p/42a6547176858176bcd4d88ee8178327) · [census household size](https://app.notion.com/p/42a65471768581c8a704ee5a8401dd04). Scoping rows: [civil partnership formations](https://app.notion.com/p/42a6547176858153894ee71816a1c4e9) · [TS003 extended](https://app.notion.com/p/42a654717685815eb20be5f185ba7a33) · [Scotland census households](https://app.notion.com/p/42a6547176858183a199feae42037f82) · [NI census households](https://app.notion.com/p/42a654717685812bbfe8e781a9d717a5).
- **Open registry decisions (Orchestrator):** (1) the registry has no "Source identified" / "To validate" status — those rows sit at Scoping with the label in their caveats; (2) old row [`marriages-and-civil-partnerships`](https://app.notion.com/p/42965471768581288b3fc8065bebf9ab) is Blocked and is correct only for the unpublished 2024–2025 edition — keep it as the 2024–25 tracker, with `marriages-england-wales` as the Ready-to-2023 series; (3) manifests' `notion_registry_url` still point at the registry database — update to the row URLs after Validation (re-running a connector rewrites manifest timestamps, so not while QA reads them).

### Review — PE-G2-03C → 03I Households depth (Registry clerk, 2026-12-02)
- **Shipped:** seven indicators Validation-cleared and loaded to the cloud: `census-household-size` (376), `divorces-and-dissolutions` (377), `families-dependent-children` (378), `living-alone-by-age-sex` (379), `marital-status-living-arrangements` (380), `marriages-england-wales` (381), `young-adults-living-with-parents` (382). Census release dates corrected to 2022-12-13 for releases 360, 362, 368, 369. Validation post-load re-check: 78 pass / 6 warn / 0 fail (warnings do not block) — [summary](../data/qa/qa_summary_people_g2_03_2026-12-02.md), [re-check](../data/qa/qa_recheck_people_g2_03_post_load_2026-12-02.md). **Registry:** all seven rows set to **Ready** (Evidence / output = release id + connector path + QA path; Last checked 2026-12-02). This supersedes the "all at Validation, none Ready" line above. Old row `marriages-and-civil-partnerships` left Blocked as the 2024–25 tracker. Notion Domain 03 page: 1 December status replaced by a seven-area status table.
- **Caveats recorded in Notion notes:** divorces — civil partnership dissolution rates exist for 2007–2019 only; census household size — totals do not add across geographies, one-person counts differ from TS003 at 49 codes.
- **Blocked:** marriages 2024–2025 (unpublished, next release TBA). Civil partnership formations: source identified, not downloaded. Scotland and NI household sources: still to validate. Areas 5–7 statuses on the Notion page are carried from the status table below (written before Validation) and need an Orchestrator refresh.
- **Next:** UI surfacing decision for the new indicators (PE-G3-03B); civil partnership formations dataset; TS003 extended columns; decide whether to show the marital `married_partnership` category (66 rows, not shown in the UI); update manifests' `notion_registry_url` to row URLs now QA is finished.

### PE-G3-03B — Households functional shell, second pass (UI)
- Owner: Orchestrator (UI) · Status: **in_progress** (delegated 2026-12-02)
- Scope: extend `HouseholdsCanvas.tsx` by research question, not by research area. Proposed tabs: Households · Map · Families · Partnerships · Living arrangements · Data (ids `anatomy`, `atlas`, `formation`, **`partnerships` (new)**, `apart`, `data`; old links keep working). Claude creative redesign remains **HOLD**.

### Households — seven research areas, status (Orchestrator, 2026-12-02)

| # | Area | Status | Indicators / gap |
| --- | --- | --- | --- |
| 1 | Household composition | **Ready** (361, 362, 389) | `families-and-households`, `census-household-composition`; TS003 deeper columns (dependent-children splits, 66+, other types) **Ready** (389) |
| 2 | Household size | **Ready** | `families-and-households` (Table 5), `census-household-size` (376); LFS regional households and families **Ready** (384) |
| 3 | Families and children | **Ready** (census dependent children 390; Scotland 391 and NI 392) | `families-and-households` (Table 1), `families-dependent-children` (378), `households-with-dependent-children-census-2021` (390) |
| 4 | Marriage, partnerships, separation | **Ready** (marriages to 2023 only) | `marriages-england-wales` (381), `divorces-and-dissolutions` (377), `marital-status-living-arrangements` (380); civil partnership formations **Ready** (383); marriages 2024–25 **Blocked** (unpublished) |
| 5 | Living arrangements | **Ready** | `young-adults-living-with-parents` (382), `living-alone-by-age-sex` (379), `marital-status-living-arrangements` (380); multigenerational households in the census extended file **Ready** (389) |
| 6 | Household geography | E&W LA **Ready**; Scotland **Ready** (391); NI **Ready** (392) | Scotland census households **Ready** (391); NI census households **Ready** (392); E&W map is not a UK map |
| 7 | Household and family change | **Ready** (long runs loaded) | Long runs: marriages 1837–2023 (381), divorces 1858–2025 (377), civil partnership formations 2005–2023 (383), UK LFS 1996–2025 (361); no cohort/longitudinal claims |

### Review — Households cloud load 383 to 392 (2026-12-02)
- **Shipped:** Releases 383 to 392 loaded and read back with 0 mismatches. NI release 392 has 5,032 float-rounding differences on average_size (display only). Census household composition extended 389 is Ready. Households with dependent children 390 is Ready. Scotland 391 is Ready (35 derived totals; output-area file in Storage bx-data-archive, sha256 checked). NI 392 is Ready. LFS regional 384 is Ready.
- **Open:** (1) Scotland NRS written confirmation of dash as zero is pending. (2) The output-area UI route is not built, so the page cannot yet read the Storage file. (3) The API caps limit at 10,000, so any page that needs all rows must filter or page. (4) ELSEWHERE IN NI must be excluded by code in the UI. (5) Three other manifests (energy gb-half-hourly, two internal-migration-la-od) are flagged missing required fields by the loader. They are not Households and are owned by other agents. (6) Households UI keyboard and Reference band browser checks have not yet been re-run after the new data.

### Review — Households structural and close re-audit (2026-12-02 recheck; work continuing 2026-12-06)
- **Verdict:** Structural and close re-audits: **pass with open items**; 0 P0, 0 P1; all first-round P1s S-01 to S-05 fixed.
- **Reports:** [structural recheck](../data/qa/audit_structural_households_2026-12-02_recheck.md), [close recheck](../data/qa/audit_close_households_2026-12-02_recheck.md).
- **Progress since first audit:** Map now uses 2021 LA boundaries (331/331); API has offset paging and default limit=10000; Scotland output-area signed route exists but no page; NRS dash confirmation draft unsent at `docs/drafts/nrs-dash-confirmation-query.md`.
- **UI P2 polish (2026-12-06):** Middots → en dashes; stage-body figures and data-driven years already fixed; `households-model.test.mjs` added (4 pass). Browser check passed: 331 LAs, Find a council URL, Nations RankBars, civil partnerships **7.5k**, marital Notes, six Data datasets, Reference UK vs E&W / marriages end 2023.
- **Remaining open (non-blocking):** the four leftovers in **Households — later waves? No.** above; Energy gb-half-hourly manifest outside Households.
- **Close:** Owner closes the domain, not the audit. Ready for owner close decision. No further Households wave ladder.

### Review — Households Map simplify (2026-12-09)
- **Decision:** Map answers one question — where household-type shares concentrate by council (Census Day 2021, E&W). Flagship = LA choropleth; one supporting RankBars list; council search / readout kept.
- **Shipped:** Removed the four-nations `RegionMap` + nations RankBars stack and their on-demand Scotland/NI size fetches from `HouseholdsCanvas`. Notes now say Scotland and NI sit on Data, not as a second map. Dead `isNationMeasure` / `nationShares` helpers removed from `households-model.ts` (`NATION` / `NI_NOT_A_PLACE` kept for Data filters). Measure menu cut from nine to five (one-person, single-family, lone-parent, four-or-more, with dependent children); family-type child splits and five-plus dropped. Highest readings hidden while a council is in focus.
- **Blocked:** none.
- **Next:** Owner visual pass / close decision; leftovers unchanged.

### Review — Households close requirements opened (Orchestrator, 2026-12-15)
- **Owner:** the four leftovers are **required for close**, not deferred polish.
- **Checked today:** ONS *Marriages and civil partnerships in England and Wales: 2024 and 2025* is still **not published** (provisional window Dec 2026–Jan 2027; release calendar still provisional). Tracker row stays Blocked.
- **Opened tasks below:** PE-G2-03J (marriages watch), PE-G3-03C (Scotland OA UI), PE-G1-03N (NRS letter), PE-G3-03D (P4 Follow).
- **Also:** mark PE-G3-03B done (shell audited; Map simplify shipped).

### PE-G3-03B — Households functional shell, second pass (UI) — clerk
- Status: **done** (supersedes `in_progress` above) — Partnerships tab + depth indicators on page; Map simplify 2026-12-09; audits pass with open items.

### PE-G2-03J — Marriages 2024–25 extend
- Owner: People → Validation → Orchestrator (cloud + Partnerships UI)
- Status: **blocked** (ONS unpublished as of 2026-12-15)
- Inputs: [ONS release placeholder](https://www.ons.gov.uk/releases/marriagesandcivilpartnershipsinenglandandwales2024and2025); Ready series `marriages-england-wales` (381); Blocked tracker [`marriages-and-civil-partnerships`](https://app.notion.com/p/42965471768581288b3fc8065bebf9ab)
- Output when unblocked: re-pin workbook; extend Ready series through 2024–25; QA; cloud reload; Partnerships Notes drop “ends 2023”; close tracker or set Ready
- Notes: do not invent 2024–25 counts. Watch weekly until ONS publishes.

### PE-G3-03C — Scotland Census output-area page
- Owner: Orchestrator (UI)
- Status: **done** (2026-12-15)
- Inputs: `scotland-census-households` Ready (391); Storage OA gzip; `GET /storage/scotland-census-households/output-areas` (live sign checked: 200, sha256 `c417fbdd…eba0`, 8.5 MB gzip)
- Output:
  - `fetchOutputAreasLink` in `web/src/lib/api.ts`
  - `ScotlandOutputAreasDownload` on Households › Data › Scotland Census — under the nation totals table; signed download for 1,622,705 OAs (not dumped into the browser table)
  - Notes: derived-sum caveat + dash-as-zero pending NRS
  - Download panel stays visible while the 35 derived rows load
- Notes: no OA choropleth (no OA boundary tiles; file too large). Browser table load can stall if the local API pool is exhausted (`PoolTimeout`); the Storage sign route is independent and was verified live.

### PE-G1-03N — NRS dash-as-zero confirmation
- Owner: Owner (sent) → Orchestrator (file reply in QA / Notes)
- Status: **waiting** — owner sent 2026-12-15; draft copy kept at [nrs-dash-confirmation-query.md](drafts/nrs-dash-confirmation-query.md)
- Output when reply arrives: record under `data/qa/`; update Scotland Notes / manifest caveat if `-` is not always zero
- Notes: site still treats `-` as zero under the 2 Dec 2026 owner decision until NRS confirms.

### PE-G3-03D — P4 Follow links (fertility + concealed)
- Owner: Orchestrator (UI)
- Status: **todo**
- Inputs: `docs/connections-contract.md`; Energy/Economy `*StageFollow` pattern; People 01 `total-fertility-rate-england-wales`; Housing `concealed-households`
- Output: People sector edges + `PeopleStageFollow` (or shared Follow) on Households stages — Families / Partnerships → Population fertility; Living arrangements → Housing concealed / insecurity as contextual Follow. No new ingest; honesty: no causal claim.
- Notes: `ConnectionOrigin.sector` today is energy|housing|economy only — extend to `people` carefully; contested People files by exact-string edit.

### People domain readiness (Orchestrator, 2026-12-15 → updated same day)

| Domain | Data ready? | Next |
| --- | --- | --- |
| 01 Population | **Complete** | Owner+Claude redesign / LAD25 external as assigned |
| 02 Migration | Deepen staged done (Scot blocked) | Scotland when a pinable open file appears; owner+Claude redesign when ready |
| 03 Households | Depth + cloud Ready; **close leftovers** | PE-G2-03J (blocked) · PE-G1-03N (waiting) · PE-G3-03D (todo); PE-G3-03C done |
| 04 Health | Wave A–D Ready; deepen shipped | Wave E / MBRRACE HQIP-blocked; owner+Claude redesign after exit |
| **05 Healthcare** | Seed `nhs-elective-waiting-list` only | **Parked — owner + Claude design** (Cursor G1 deferred) |
| **06 Education** | Wave A **cloud Ready** + **G3 shell** (releases 425–432) | Registry Ready clerk; structural audit optional |
| 07–10 | Notion briefs complete | After 06 Wave A / owner assign |

---

## People – Domain 05 Healthcare & the NHS · 2026-12-15

**Notion:** [05 · Healthcare & the NHS](https://app.notion.com/p/41c65471768581a6b446c1c51a7278c7) — Wave C research scope approved 2026-12-02.  
**Status:** **Parked for Cursor** (owner redirect 2026-12-15). Owner is designing with Claude now. Kickoff draft remains at [agent-kickoff-people-05-healthcare.md](agent-kickoff-people-05-healthcare.md) for when design hands back. Seed: `nhs-elective-waiting-list`. Do not open PE-G1-05 / Wave A until the owner says so.

### PE-G1-05 — Healthcare research audit
- Owner: People (Orchestrator) · Status: **todo** (deferred; briefly opened then parked same day)
- Notes: Resume after Claude design pass. Pathways ≠ patients; England ≠ UK; outcomes stay in 04; spending in Economy 07.

---

## People – Domain 06 Education & Skills · 2026-12-15

**Notion:** [06 · Education & Skills](https://app.notion.com/p/41c65471768581daa658d12ffe13b14e) — Wave C research scope approved 2026-12-15; ten areas = coverage, **not ten tabs**.  
**Kickoff:** [agent-kickoff-people-06-education.md](agent-kickoff-people-06-education.md) · **Handover:** [handover-people-06-education.md](handover-people-06-education.md)  
**Ownership:** People (`src/people/`, `data/people/`) for data; Orchestrator for UI, glossary, sources and Registry. Earnings/spending Follow Economy; social mobility synthesis Follows into People 07.  
**Design:** Functional G3 with brand kit; Claude creative **after** domain exit.  
**Seed already in repo:** `gcse-grade-4-english-maths` — Registry Ready but local raw gone, Railway `/indicators` unreachable on audit day; **re-pin** before explorer use; do not fork.

### PE-G1-06 — Education research audit
- Owner: People (research auditor)
- Status: **done** (2026-12-15)
- Inputs: Notion Domain 06 brief; [people-g1-taxonomy-ownership.md](people-g1-taxonomy-ownership.md); seed GCSE connector/manifest; Registry; live DfE EES HTML + `api.education.gov.uk/statistics/v1`; devolved/UCAS/ONS landings
- Output: [handover-people-06-education.md](handover-people-06-education.md) — ten-area coverage, seven source families, candidate inventory with wave tags, statistical contract, Wave A–D build order, owner decisions, paste-ready Wave A Registry Scoping drafts; six CSV spot-checks HTTP 200
- Notes: P1 Wave A proposed = pupils/FSM, absence, KS2 RWM, KS4 grade 4+ / Attainment 8 re-pin, national KS4 sustained destinations. Progress 8 unsupported for 2024/25–2025/26. HESA access NOT VERIFIED (403). Cloud catalogue NOT VERIFIED (Railway app missing).

### Review — PE-G1-06 (2026-12-15)
- **Shipped:** Education G1 handover; Wave A indicator id list; Scoping drafts; seed GCSE re-pin diagnosis (manifest release date stale; live 2025/26 provisional engmath_94 = 64.8).
- **Blocked:** owner Wave A confirm; Railway `/indicators` restore before any Ready/cloud claim; HESA licence path before HE ingest.
- **Next:** Owner confirms Wave A → People ingest (prefer cloud agent for G2) → Validation → cloud load → functional Education shell.

### Owner decisions — Education Wave A (2026-12-15, ~23:08 Europe/London)
- Owner confirmed Wave A as handover §6 (full slice including national KS4 destinations).
- Progress 8 omitted while DfE cannot publish it.
- Single GCSE id kept; re-pin only.

### PE-G2-06A — Education Wave A ingest
- Owner: People → Validation → Orchestrator (cloud) · Status: **Ready with caveats — cloud loaded** (2026-12-15, owner yes)
- Indicators (England, DfE EES): `school-pupils-headcount-england`, `school-fsm-eligibility-england`, `pupil-absence-overall-england`, `pupil-persistent-absence-england`, `ks2-expected-standard-rwm-england`, `gcse-grade-4-english-maths` (re-pin), `ks4-attainment-8-england`, `ks4-sustained-destinations-england` (national first)
- Inputs: [handover-people-06-education.md](handover-people-06-education.md); [agent-kickoff-people-06-education.md](agent-kickoff-people-06-education.md) Wave A hand-off
- Output: connectors + manifests + curated CSVs under `src/people/` / `data/people/`; checksums; no cloud load; nothing Ready until Validation + owner load yes
- Notes: GCSE status mapping fixed (Provisional stays provisional; Revised and Final are final). KS2 uses the 10 Dec 2026 revised file (63.47, headline 63%). Absence is autumn and spring 2025/26, not the full-year API series. No Progress 8. No UK total.

### Review — PE-G2-06A ingest (2026-12-15)
- **Shipped:** Eight England indicators. Headline checks passed: pupils 8,920,227; FSM 26.5%; autumn+spring absence 6.60% and persistent absence 17.50%; KS2 revised RWM 63.47 (final); GCSE grade 4+ 64.8 (provisional); Attainment 8 46.2 (provisional); KS4 sustained destination 91.3% for 2023/24 mainstream leavers. Curated row counts 88 / 77 / 40 / 40 / 8 / 8 / 8 / 60. Raw SHA-256 values are on each manifest. Connectors re-run from the pins. Branch: `cursor/education-wave-a-ingest-dda0`.
- **Blocked:** Not loaded to cloud. Not Ready. Full academic-year absence 2025/26 is not published; the Statistics API full-year file still ends at 2024/25 and was not spliced in.
- **Next:** Validation → `data/qa/people-06-education-wave-a.md`. Cloud load waits for a QA pass and an owner yes.

### PE-G2-06A-QA — Education Wave A Validation
- Owner: Validation · Status: **done** (2026-12-15)
- Inputs: eight manifests + curated under `data/people/`; [handover-people-06-education.md](handover-people-06-education.md) caveats; live DfE EES / Statistics API
- Output: [people-06-education-wave-a.md](../data/qa/people-06-education-wave-a.md) — pass 28 / warn 5 / fail 1; no People data edits
- Notes: Headlines and England/unit/checksum checks pass. GCSE status mapping fixed. KS2 revised (not provisional headlines). Absence autumn+spring. Progress 8 absent. **Fail:** destinations latest cohort is publisher Provisional but curated as final.

### Review — PE-G2-06A-QA (2026-12-15)
Validation closed Wave A sample QA in `data/qa/people-06-education-wave-a.md`: seven indicators **Ready with caveats** (pending cloud load); `ks4-sustained-destinations-england` **Not Ready** until People maps Provisional→provisional (C17). No silent data edits. Cloud load still waits on the destinations fix + owner yes.

### PE-G2-06A-FIX — Destinations provisional status
- Owner: People · Status: **done** (2026-12-15)
- Scope: `ks4_sustained_destinations_england.py` — map Provisional → `observation_status=provisional`; keep version on the pin; rebuild curated; caveat latest cohort. Optional absence `frequency` polish.
- Output: fixed curated + manifest; then Validation C17 re-check → `data/qa/people-06-education-wave-a-recheck.md`

### Review — PE-G2-06A-FIX (2026-12-15)
- **Shipped:** Destinations extract now carries publisher `version`; 2023/24 → `provisional`, earlier cohorts → `final` (Revised). Curated 60 rows; pin SHA `d63b9f56…250e1b8a`. Caveats note latest cohort Provisional. Absence manifests: `frequency: annual (autumn and spring terms)`.
- **Blocked:** none for data (C17 re-check passed).
- **Next:** Owner cloud load yes for all eight.

### PE-G2-06A-QA-RECHECK — Destinations C17 only
- Owner: Validation · Status: **done** (2026-12-15)
- Scope: `ks4-sustained-destinations-england` (+ optional absence frequency polish); no re-audit of the other seven Wave A indicators; no People data edits
- Output: [people-06-education-wave-a-recheck.md](../data/qa/people-06-education-wave-a-recheck.md)

### Review — PE-G2-06A-QA-RECHECK (2026-12-15)
- **C17:** **pass** (was fail). Pin SHA matches manifest `d63b9f56…250e1b8a`; pin has `version`; 2023/24 all four series `provisional` / `edition=Provisional`; earlier Revised cohorts `final`; headline **91.3%**; 60 rows. Absence `frequency` polish **pass**.
- **Destinations Ready recommendation:** **Ready with caveats** (after cloud load).
- **Blocked:** none for data.
- **Next:** Cloud load done below.

### Review — PE-G2-06A cloud load (2026-12-15, ~23:48 Europe/London)
- **Owner:** approved load.
- **Shipped:** All eight Wave A series in Supabase Postgres as current releases (via MCP SQL; no local `.env` / service-role in this VM). Spot-check headlines match QA: pupils **8,920,227**; FSM **26.5%**; absence **6.60%** / persistent **17.50%**; KS2 **63.47** final; GCSE **64.8** provisional; A8 **46.2** provisional; destinations **91.3%** provisional.

| Indicator | Release | Rows |
| --- | ---: | ---: |
| `gcse-grade-4-english-maths` | **425** | 8 |
| `ks2-expected-standard-rwm-england` | **426** | 8 |
| `ks4-attainment-8-england` | **427** | 8 |
| `ks4-sustained-destinations-england` | **428** | 60 |
| `pupil-absence-overall-england` | **429** | 40 |
| `pupil-persistent-absence-england` | **430** | 40 |
| `school-fsm-eligibility-england` | **431** | 77 |
| `school-pupils-headcount-england` | **432** | 88 |

- **Blocked:** Notion Registry Ready clerk still to do (Scoping → Ready + Evidence). Railway `/indicators` serve depends on deploy reading this Postgres.
- **Next:** PE-G3-06 Education functional shell (Pupils · Attendance · Attainment · Destinations · Data); Registry clerk.

### PE-G3-06 — Education functional shell
- Owner: Orchestrator (UI) · Status: **done** (2026-12-16)
- Scope: Tabs Pupils · Attendance · Attainment · Destinations · Data; brand kit only; England Wave A series from cloud; no Map (national only); no Progress 8; contested-file exact-string adds.
- Output: `EducationCanvas` + model/slice/stages; `PEOPLE_READY_DOMAINS` includes education; glossary/citations/sector-pages/`reference/copy.ts` wired.

### Review — PE-G3-06 (2026-12-16)
- **Shipped:** Functional Education explorer (Pupils · Attendance · Attainment · Destinations · Data). Eight cloud series declared in `sector-pages.ts` and loaded via `loadEducation()`. Honesty notes: England only; FSM universe ≠ headcount Total; absence autumn+spring; no Progress 8; provisional dotted; destinations linked cohort. Glossary slugs: `fsm`, `persistent-absence`, `key-stage-2`, `key-stage-4`, `attainment-8`, `sustained-destination`. `node --test scripts/education-model.test.mjs`; `tsc` clean for education files.
- **Blocked / remaining:** Notion Registry Ready clerk; Railway `/indicators` serve depends on deploy; Wave B SEN/workforce not opened; Claude creative redesign after domain exit; Domain 05 still owner+Claude.
- **Glossary:** six Education slugs upserted to Postgres `glossary_term` (2026-12-16).
- **Next:** Registry clerk; optional structural audit before close; then Domain 07+ when owner opens Wave D.

---

## People – Domain 02 Migration & Mobility · Wave B · 2026-12-01

**Notion:** [02 · Migration & Mobility](https://app.notion.com/p/41c654717685819d9a5edefd4ff31f8d) — Wave B scope approved; G1/G2 source audit in progress. Claude creative redesign **HOLD**.  
**Kickoff:** [agent-kickoff-people-02-migration.md](agent-kickoff-people-02-migration.md)  
**Ownership:** People (`src/people/`, `data/people/`) — reuse People 01 components/denominators; no Economy/Housing forks.

### PE-G1-02 — Migration research audit
- Owner: People (Orchestrator executing)
- Status: **done** (2026-12-01)
- Inputs: Notion Domain 02 brief; seed `long-term-international-net-migration`; [people-g1-taxonomy-ownership.md](people-g1-taxonomy-ownership.md)
- Output: [handover-people-02-migration.md](handover-people-02-migration.md); five Registry Scoping rows; Notion Domain 02 status updated
- Notes: Latest LTIM = YE June 2026 (26 Nov 2026); seed YE Dec 2025 is stale; stocks / flows / admin events locked apart

### Review — PE-G1-02 (2026-12-01)
- **Shipped:** Source inventory (18 candidates); interpretation boundary; LTIM re-pin target + headlines (imm 738k / emi 661k / net 77k YE Jun 26 P); Scoping rows for immigration, emigration, internal E&W, HO headlines, census birthplace
- **Blocked:** none for research
- **Next:** **PE-G2-02A** — download + pin `nov2026publicationspreadsheetfinal.xlsx`; immigration + emigration + net connectors; Validation; then Migration Ledger shell

### PE-G2-02A — Re-pin LTIM ledger (net + gross flows)
- Owner: People → Validation → Orchestrator (cloud)
- Status: **done** (2026-12-01)
- Inputs: [handover-people-02-migration.md](handover-people-02-migration.md); ONS YE Jun 2026 xlsx; [agent-kickoff-validation-people-02-ltim.md](agent-kickoff-validation-people-02-ltim.md)
- Output:
  - Shared parser `people.connectors.ltim_table1` + three pins — **228 rows each**
  - Raw checksum `589660bb050a4706aecb79c5615e2cdac1cb259b3d76ee67d774c1b47127cafc`
  - YE Jun 26 All nationalities: 738k / 661k / 77k
  - QA [qa_report_people_g2_02a_ltim_2026-12-01.md](../data/qa/qa_report_people_g2_02a_ltim_2026-12-01.md) — **9 pass / 2 warn / 0 fail**
  - Postgres releases: emigration **355** · immigration **356** · net **357** (`load_ready --via-rest`)
  - Registry **Ready** (Notion URLs filled on imm/emi manifests)
- Notes: Warns = expected ±1k rounded net gaps; Table 2 uncertainty deferred

### Review — PE-G2-02A (2026-12-01)
- **Shipped:** LTIM YE Jun 2026 imm/emi/net cloud Ready
- **Blocked:** none
- **Next:** **PE-G3-02** — Britain's Migration Ledger functional shell on `/people?domain=migration` (Claude redesign HOLD)

### PE-G3-02 — Migration Ledger functional shell
- Owner: Orchestrator (UI)
- Status: **done** (2026-12-01) — subagent stopped; orchestrator shipped
- Inputs: releases 355–357; [handover-people-02-migration.md](handover-people-02-migration.md); `exchange-domain-view` skill; Population shell as pattern
- Output:
  - `/people?domain=migration&view=ledger` — LTIM imm/emi/net TimeChart; nationality MenuControl
  - Tab **labels** (plain public words; ids stable): International · Within Britain · Residents · Visas and asylum · Data — not Notion experience titles
  - Paths: `MigrationCanvas.tsx`, `migration-model.ts`, `PeopleCanvas.tsx`, `load.ts`, `types.ts`
- Notes: Provisional YE periods kept (dotted); Claude redesign HOLD; experience names ≠ tab contract

### Review — PE-G3-02 (2026-12-01)
- **Shipped:** Migration domain Ready in rail; Ledger + Data from cloud LTIM 355–357
- **Blocked:** none for Ledger
- **Next:** **PE-G2-02B** internal migration E&W (Journeys)

### PE-G2-02B — Internal migration England & Wales (Journeys)
- Owner: People → Validation → Orchestrator (UI)
- Status: **done** (2026-12-01)
- Inputs: ONS `internalmigration2025tables.xlsx` (YE Jun 2025, LAD23); [handover-people-02-migration.md](handover-people-02-migration.md)
- Output:
  - Indicator `internal-migration-england-wales` — **987 rows** (318 LA × 3 + 11 region/country × 3)
  - Connector `people.connectors.internal_migration_england_wales`
  - Checksum `f3249f85fb995b49d9c8eb2a9fbf37cd251b5f63a103f2d9d8792fa0beafb698`
  - QA [qa_report_people_g2_02b_internal_migration_2026-12-01.md](../data/qa/qa_report_people_g2_02b_internal_migration_2026-12-01.md) — **8 pass / 0 fail**
  - Postgres release **358**
  - UI: `/people?domain=migration&view=journeys` — RankBars; Data series option
- Notes: E&W only; LAD23; OD matrix deferred; London net −131,961 YE Jun 2025

### Review — PE-G2-02B (2026-12-01)
- **Shipped:** Internal migration cloud Ready + Journeys RankBars
- **Blocked:** none for region/LA ranks; map optional later
- **Next:** **PE-G2-02C** Home Office admin series (Moving Population)

### PE-G2-02C — Home Office immigration system headlines
- Owner: People → Validation → Orchestrator (UI)
- Status: **done** (2026-12-01)
- Inputs: Immigration system statistics YE Sep 2026; [handover-people-02-migration.md](handover-people-02-migration.md)
- Output:
  - Indicator `home-office-immigration-system` — 76 rows (work / study / family grants, asylum claims, settlement; calendar + YE Sep)
  - Connector `people.connectors.home_office_immigration_system`
  - Checksums: visas `fec9385c…` · asylum `7dc6655d…` · settlement `e86bfb33…`
  - QA [qa_report_people_g2_02c_home_office_2026-12-01.md](../data/qa/qa_report_people_g2_02c_home_office_2026-12-01.md) — **9 pass / 0 warn / 0 fail**
  - Postgres release **359** (`load_ready --via-rest`)
  - Registry Ready: [Home Office immigration system headlines](https://app.notion.com/p/42965471768581d2a651d2a789e6f455)
  - UI: `/people?domain=migration&view=routes` — TimeChart; Data series option
- Notes: Administrative events ≠ LTIM; YE Sep 2026 work 229,637 · study 338,019 · family 55,687 · asylum 73,589 · settlement 240,921

### Review — PE-G2-02C (2026-12-01)
- **Shipped:** HO admin cloud Ready + Moving Population Routes
- **Blocked:** Census Residents still open (PE-G2-02D)
- **Next:** **PE-G2-02D** Census stocks (Residents and Origins) or Wave C next domain

### PE-G2-02D — Census stocks (Residents and Origins)
- Owner: People → Validation → Orchestrator (UI)
- Status: **done** (2026-12-01) — country of birth; passports / year-of-arrival deferred
- Inputs: Census 2021 E&W TS004; [handover-people-02-migration.md](handover-people-02-migration.md)
- Output:
  - Indicator `census-country-of-birth` — **3,087** rows (3 countries + 9 regions + 331 LTLA × 9 kinds)
  - Connector `people.connectors.census_country_of_birth`
  - Checksum `03d7a27b31672a47827779ba5d35aa8727734fd24946fbc2e2d4eeb0e378b50f`
  - QA [qa_report_people_g2_02d_census_birth_2026-12-01.md](../data/qa/qa_report_people_g2_02d_census_birth_2026-12-01.md) — **9 pass / 0 warn / 0 fail**
  - Postgres release **360**
  - Registry Ready: [Census country of birth](https://app.notion.com/p/42965471768581998a4fe4da8f540c6b)
  - UI: `/people?domain=migration&view=residents` — RankBars; Data series option
- Notes: E&W non-UK born 10,017,972 (16.8%); stocks ≠ LTIM; passports TS005 / year-of-arrival TS015 deferred

### Review — PE-G2-02D (2026-12-01)
- **Shipped:** Census birth cloud Ready + Residents RankBars; Domain 02 four experiences functional
- **Blocked:** none for birthplace stocks; passports / YoA / Scotland-NI later
- **Next:** Deepen research coverage chronologically — Table 2 uncertainty first

### PE-G2-02E — LTIM Table 2 uncertainty intervals
- Owner: People → Validation → Orchestrator (cloud + UI)
- Status: **done** (2026-12-01)
- Inputs: same YE Jun 2026 workbook as PE-G2-02A; sheet ``2``
- Output:
  - Indicator `ltim-migration-uncertainty` — **612** rows (17 YE × 3 flows × 4 nationality × 3 bounds)
  - Connector `people.connectors.ltim_migration_uncertainty`
  - Checksum `589660bb050a4706aecb79c5615e2cdac1cb259b3d76ee67d774c1b47127cafc` (shared pin)
  - QA [qa_report_people_g2_02e_ltim_uncertainty_2026-12-01.md](../data/qa/qa_report_people_g2_02e_ltim_uncertainty_2026-12-01.md) — **8 pass / 0 warn / 0 fail**
  - Postgres release **363**
  - UI: International TimeChart net band; Data series option
  - Registry Ready: [LTIM migration uncertainty intervals](https://app.notion.com/p/4296547176858149a440db7981fe5811)
- Notes: YE Jun 26 net All 77k inside 31k–128k; YE Jun 2022+ only

### Review — PE-G2-02E (2026-12-01)
- **Shipped:** Table 2 cloud Ready + International uncertainty band
- **Blocked:** none for intervals
- **Next:** **PE-G2-02F** LTIM reason (Tables 4a/4b) — Migration characteristics

### PE-G2-02F — LTIM Tables 4a/4b migration by reason
- Owner: People → Validation → Orchestrator (cloud + UI)
- Status: **done** (2026-12-01)
- Inputs: same YE Jun 2026 workbook; sheets ``4a`` / ``4b``
- Output:
  - Indicator `ltim-migration-by-reason` — **1848** rows
  - Connector `people.connectors.ltim_migration_by_reason`
  - QA [qa_report_people_g2_02f_ltim_reason_2026-12-01.md](../data/qa/qa_report_people_g2_02f_ltim_reason_2026-12-01.md) — **8 pass / 0 warn / 0 fail**
  - Postgres release **364**
  - UI: International Breakdown → By reason; Data series option
  - Registry Ready: [LTIM migration by reason](https://app.notion.com/p/4296547176858196bc2bc5850ec0bffa)
- Notes: EU+ visa / non-EU+ only; YE Jun 26 non-EU+ immigration 550k (study 257k)

### Review — PE-G2-02F (2026-12-01)
- **Shipped:** Reason cloud Ready + International reason lens
- **Blocked:** British / all-nationalities reason not published
- **Next:** **PE-G2-02G** LTIM age/sex (Tables 7a–7d) or internal age/sex deepen

### PE-G2-02G — LTIM Tables 7a–7d migration by age and sex
- Owner: People → Validation → Orchestrator (cloud + UI)
- Status: **done** (2026-12-01)
- Inputs: same YE Jun 2026 workbook; sheets ``7a``–``7d``
- Output:
  - Indicator `ltim-migration-by-age-sex` — **2304** rows
  - Connector `people.connectors.ltim_migration_by_age_sex`
  - QA [qa_report_people_g2_02g_ltim_age_sex_2026-12-01.md](../data/qa/qa_report_people_g2_02g_ltim_age_sex_2026-12-01.md) — **8 pass / 0 warn / 0 fail**
  - Postgres release **365**
  - UI: International Breakdown → By age; Data series option
  - Registry Ready: [LTIM migration by age and sex](https://app.notion.com/p/4296547176858114a204fda8800e5ea9)
- Notes: YE Dec 2022+; British / EU+ visa / EU settled / non-EU+

### Review — PE-G2-02G (2026-12-01)
- **Shipped:** Age/sex cloud Ready + International age lens
- **Blocked:** none for published age/sex
- **Next:** Internal deepen (age/sex or OD) or Residents passports / YoA

### PE-G2-02H — Internal migration by age and sex (T3/T7)
- Owner: People → Validation → Orchestrator (cloud + UI)
- Status: **done** (2026-12-01)
- Inputs: same YE Jun 2025 workbook as PE-G2-02B
- Output:
  - Indicator `internal-migration-age-sex` — **56,088** rows
  - Connector `people.connectors.internal_migration_age_sex`
  - QA [qa_report_people_g2_02h_internal_age_sex_2026-12-01.md](../data/qa/qa_report_people_g2_02h_internal_age_sex_2026-12-01.md) — **8 pass / 0 warn / 0 fail**
  - Postgres release **366**
  - UI: Within Britain → By age
  - Registry Ready: [Internal migration by age and sex](https://app.notion.com/p/4296547176858114b6a8c615808bcd22)
- Notes: London 20–24 net +30,356; London 0–4 net −16,854

### PE-G2-02I — Internal migration region OD (T6)
- Owner: People → Validation → Orchestrator (cloud + UI)
- Status: **done** (2026-12-01)
- Output:
  - Indicator `internal-migration-region-od` — **132** rows
  - Connector `people.connectors.internal_migration_region_od`
  - QA [qa_report_people_g2_02i_internal_region_od_2026-12-01.md](../data/qa/qa_report_people_g2_02i_internal_region_od_2026-12-01.md) — **8 pass / 0 warn / 0 fail**
  - Postgres release **367**
  - UI: Within Britain → From elsewhere
  - Registry Ready: [Internal migration region OD](https://app.notion.com/p/429654717685818a9ae4d55f23eb4945)
- Notes: SE→London 88,491; LA×LA OD still deferred

### Review — PE-G2-02H/I (2026-12-01)
- **Shipped:** Internal age/sex + region OD cloud Ready; Journeys breakdowns
- **Blocked:** LA×LA OD pack deferred
- **Next:** Residents passports / year-of-arrival

### PE-G2-02J — Census passports held (TS005)
- Owner: People → Validation → Orchestrator (cloud + UI)
- Status: **done** (2026-12-01)
- Inputs: Nomis `census2021-ts005.zip`
- Output:
  - Indicator `census-passports-held` — **4,459** rows
  - Connector `people.connectors.census_passports_held`
  - QA [qa_report_people_g2_02j_census_passports_2026-12-01.md](../data/qa/qa_report_people_g2_02j_census_passports_2026-12-01.md) — **9 pass / 0 warn / 0 fail**
  - Postgres release **368**
  - UI: Residents → Measure Passports
  - Registry Ready: [Census passports held](https://app.notion.com/p/429654717685813e9f52c3b7793147b1)
- Notes: E&W non-UK passport 5,889,413 (9.9%); no passport 8,019,680 (13.5%); Polish 760,146

### PE-G2-02K — Census year of arrival (TS015)
- Owner: People → Validation → Orchestrator (cloud + UI)
- Status: **done** (2026-12-01)
- Inputs: Nomis `census2021-ts015.zip`
- Output:
  - Indicator `census-year-of-arrival` — **5,488** rows
  - Connector `people.connectors.census_year_of_arrival`
  - QA [qa_report_people_g2_02k_census_yoa_2026-12-01.md](../data/qa/qa_report_people_g2_02k_census_yoa_2026-12-01.md) — **9 pass / 0 warn / 0 fail**
  - Postgres release **369**
  - UI: Residents → Measure Year of arrival
  - Registry Ready: [Census year of arrival](https://app.notion.com/p/4296547176858192bc92f57a5d1e7cda)
- Notes: Arrived 2020–21 679,592; arrived 2017 onwards derived sum

### Review — PE-G2-02J/K (2026-12-01)
- **Shipped:** Residents passports + year-of-arrival cloud Ready; Measure control on Residents
- **Blocked:** none for this research area
- **Next:** Immigration system asylum decisions deepen, or Historical + Follow People 01

### PE-G2-02L — Home Office asylum decisions deepen
- Owner: People → Validation → Orchestrator (cloud + UI)
- Status: **done** (2026-12-01)
- Inputs: same YE Sep 2026 asylum ODS as PE-G2-02C (Asy_00a)
- Output:
  - Indicator `home-office-immigration-system` — **166** rows (was 90; + decisions / grants / refusals / awaiting / grant rate)
  - QA [qa_report_people_g2_02l_home_office_asylum_2026-12-01.md](../data/qa/qa_report_people_g2_02l_home_office_asylum_2026-12-01.md) — **5 pass / 0 warn / 0 fail**
  - Postgres release **359** reload
  - UI: Visas and asylum route menu
  - Registry Ready refreshed: [Home Office immigration system headlines](https://app.notion.com/p/42965471768581d2a651d2a789e6f455)
- Notes: YE Sep 2026 grants 34,891; refusals 61,036; grant rate 37.8%

### Review — PE-G2-02L (2026-12-01)
- **Shipped:** Asylum decisions on Routes; Residents passports/YoA complete
- **Blocked:** none for HO deepen
- **Next:** Historical notes + Follow People 01 components

### PE-G2-02M — Historical notes + Follow People 01 components
- Owner: Orchestrator (UI only — no new ingest)
- Status: **done** (2026-12-01)
- Output:
  - Ledger Breakdown **Mid-year change** Follows `population-components-of-change` (UK international in/out/net)
  - Ledger Notes: LTIM revision continuity + MYEB5 ≠ LTIM method/period caveat
  - Data series: Mid-year components (People 01)
- Notes: No duplicate MYEB pipeline; Claude redesign still HOLD

### Review — PE-G2-02M (2026-12-01)
- **Shipped:** Migration research-coverage deepen complete for the seven areas (functional)
- **Blocked:** Claude redesign HOLD; LA×LA OD deferred; Scotland/NI census deferred
- **Next:** Staged deepen — LA×LA OD → Scotland census → NI census

### PE-G2-02N — Staged deepen: LA×LA OD + Scotland/NI census
- Owner: People → Validation → Orchestrator
- Status: **done** (2026-12-01) — Stages 1, 3, 4 shipped; Stage 2 blocked
- Stages:
  1. **LA×LA OD** — **done** — IM2025-T2 Storage pack `people.internal-migration-la-od` (102,080 flows); QA 6 pass; Journeys From elsewhere → Local authorities
  2. **Scotland Census 2022 birthplace** — **blocked** — UKDS UV204 CSV 403 then site-wide **502** (2026-12-01); Notion Registry Blocked + Cross-sector **BX-BACK-010**; leave off Residents Nation menu
  3. **NI Census 2021 birthplace** — **done** — `ni-census-country-of-birth` (MS-A16); QA 6/6; release **370** (180 obs); Notion Ready
  4. **Residents coverage** — **done** — Nation control (England and Wales / Northern Ireland) on Birthplace; passport + YoA stay E&W; honest Notes
- Deferred still: 60 MB detailed age×sex LA×LA; Claude redesign HOLD; Scotland when downloadable

### Review — PE-G2-02N Stage 1 (2026-12-01)
- **Shipped:** LA×LA OD Storage pack + Journeys Places control
- **Blocked:** none for Stage 1
- **Next:** Stage 2 Scotland Census 2022 birthplace

### Review — PE-G2-02N Stages 2–4 (2026-12-01)
- **Shipped:** NI MS-A16 birthplace cloud Ready; Residents Nation + NI kind/place menus; Notes label nation gaps
- **Blocked:** Scotland Census 2022 open table (UKDS 403 / no free bulk pin yet)
- **Next:** Wave C / Domain 03, or Scotland when a pinable open file appears

### Review — PE-G2-02N Nationality arcs (2026-12-02)
- **Shipped:** Nationalities tab is map-first (`WorldChoropleth` size wide) with ink arcs from each top-ten non-EU+ nationality's country to the UK for **immigration** (width = published persons). Emigration shows tones only, no arcs (table gives nationality of leavers, not destination). Ranked list and change rows sit below the map. Notes explain both.
- **Pin:** `ltim-migration-by-nationality` — release 371, 900 obs (cloud)
- **Verified:** `tsc` — no new errors (9 pre-existing in Housing / PopulationCanvas); eslint 0 errors; rendered HTML shows 10 arc paths from India / China / etc. to GBR
- **Owner visual check:** done (2026-12-02)
- **Blocked:** none
- **Next:** Domain 02 remaining — Scotland census (UKDS, BX-BACK-010); Claude redesign HOLD; G4 QA after redesign

### Review — Birthplace top three by region (2026-12-02)
- **Shipped:** Residents › Birthplace (England and Wales, by region): click a region row to see its three largest named countries of birth as specimen cards, built on the default Energy specimen grid (`generation.module.css`, unchanged). Country outline is the plate (solid ink), then name, share of all usual residents, bar, residents count. URL param `brg`.
- **Data:** `census-country-of-birth-detailed` (TS012), region rows, named countries only (leaf + `named_country`). Loader `loadBirthRegions` in `birth-standout.ts`, server-side, in `MigrationPack.birthRegions`.
- **Passports:** Polish passport removed from the menu (TS005 publishes Poland as its own line, but it sat beside broad groups). Data kept. Passports have no country breakdown, so no top three for passports.
- **Verified:** cross-check of top three per region against the curated file; `tsc` — no new errors; eslint 0 errors.
- **Decided (2026-12-02):** shares are of non-UK-born residents in the region (total − UK-born, TS012), the same derivation as the England and Wales non-UK born. Pack field `nonUkBorn`. London: India 9.0%, Romania 4.9%, Poland 4.2%.
- **Update (2026-12-02):** the panel is `BirthplaceTopCountries`. With nothing chosen it shows **England and Wales, top six** (India, Poland, Pakistan, Romania, Ireland, Italy) instead of an empty prompt; a chosen region shows its three. **Local authorities** now work the same way: click one of the 25 bars and its three largest countries appear, read on demand (one call, about 80 rows) by `useBirthPlaceTop`, not preloaded. Ranking is one shared function, `birth-top.ts`, used by the server loader and the browser. Changing Places clears the pick (`brg`), since a region code is not an authority code. Limit: only the 25 authorities with the most non-UK-born are clickable. Not browser-checked.
- **Next, in order (as written 2026-12-02, since done — see the 02S and 02T entries):**
  1. **PE-G2-02S** — detailed internal migration age × sex LA × LA flows (~60 MB, IM2025 detailed release, not yet pinned). Download and pin with checksum, connector, QA, cloud Ready, then Journeys UI.
  2. **Asylum claims by nationality** — later indicator (Home Office), not started.
- **Still open from Domain 02:** Scotland census birthplace (blocked, BX-BACK-010); Data-view series for the new indicators; phone-width check; Claude redesign on hold.

### PE-G2-02S — Internal migration LA × LA by sex and age (2026-12-02)
- **Status:** data ready (Storage) and wired to Journeys › Within Britain › Between places › **By age**: under the age profile for the chosen authority, a ranked panel of the five places people aged X came from (or went to), by sex and age band. Owner chose this view (2026-12-02).
- **Load:** the browser fetches the 14 MB pack once, only while By age is open (`useInternalAgeSexPack`); it is not in the server page props. Pure lookup in `internal-age-sex.ts`.
- **Transfer:** `GET /packs/{id}` and `/packs/rel/…` now gzip the body when the browser accepts it (`_pack_response` in `api.py`). The age × sex pack goes from 14.7 MB to about 3.2 MB on the wire; compressed once per process (cached), about 0.07 s after the first request. Responses carry `Vary: Accept-Encoding`. Tests: `tests/test_runtime_packs.py` (13 pass with network access).
- **Source:** ONS IM2025 detailed estimates on 2023 LAs (YE Jun 2025), `detailedestimates2025on2023las.xlsx`, 63,901,024 bytes, SHA-256 `4376539c…bfc0ef`, pinned in `data/people/internal-migration-la-od-age-sex/raw/2026-12-02/`.
- **Connector:** `src/people/connectors/internal_migration_la_od_age_sex_pack.py`. Single-year ages are added into the five-year bands Journeys uses (`0_4 … 85_89, 90_plus`). Output: 791,074 flows, 320 places, 2 sexes, 19 age bands, 14.0 MiB.
- **Pack:** `people.internal-migration-la-od-age-sex` → `people/internal-migration-la-od-age-sex/curated/la_od_age_sex.json`, registered in `PACK_REGISTRY`, pushed to Storage (`archive_data push --keep-local`).
- **QA:** [qa_report_people_g2_02s_la_od_age_sex_2026-12-02.md](../data/qa/qa_report_people_g2_02s_la_od_age_sex_2026-12-02.md) — **7 pass / 1 warn / 0 fail**. Totals agree with the raw workbook (4,052,242.86 vs 4,052,250). Every pair agrees with the all-age T2 pack within 1 person (rounding). Warn: detailed file has no direct Scotland↔Northern Ireland moves; T2 has 1,880 NI→Scotland and 1,495 Scotland→NI (recorded as a caveat in the pack).
- **Checks:** `tsc` — no new errors (existing ones in `PopulationCanvas.tsx` and `HousingExplorer.tsx` only); eslint 0 errors on the touched files. Not yet checked in a browser.
- **Registry:** Notion row created (2026-12-02), Status Ready, Sector People & Society.
- **Data view:** `internal-la-age-sex` series (Data › Between places: Area, Sex, age-band table with moved in, moved out and net). Built 2026-12-02, not yet browser-checked.
- **Next:** browser check of By age on a place with a 90+ or small band, and of the Data series.

### PE-G2-02T — Home Office asylum claims by nationality (2026-12-02)
- **Status:** data ready (Postgres release 375, 3,976 observations, `home-office-asylum-claims-by-nationality`). Data view series `asylum-nationality` built 2026-12-02, not yet browser-checked.
- **Source:** Home Office Immigration system statistics, year ending September 2026, dataset `Data_Asy_D01` (claims by nationality; main applicants and dependants). Workbook pinned at `data/people/home-office-asylum-claims-by-nationality/raw/2026-12-02/asylum-claims-datasets-sep-2026.xlsx`, SHA-256 `0e691e88958be1b430a49e7db7fc5e054c5713619fef62be38f659d72e8c115e`.
- **Connector:** `src/people/connectors/home_office_asylum_claims_by_nationality.py`. Quarters are added up once into calendar years and years ending September. One observation per nationality and period, `kind=all`, so the API serves it with `category=all`. Headline check: year ending September 2026 total of 73,589.
- **Notion:** registry row created (2026-12-02); the manifest links it.
- **QA:** [qa_report_people_g2_02t_asylum_claims_by_nationality_2026-12-02.md](../data/qa/qa_report_people_g2_02t_asylum_claims_by_nationality_2026-12-02.md) — **8 pass / 0 warn / 0 fail**.
- **Built (2026-12-02):** Visas and Asylum › Route (Visas) / Measure (Asylum) menu ends with **Grants by nationality** / **Claims by nationality** (`hobreak=nationality`). Board: ten largest nationalities in the latest period (with All other nationalities), then the same ten first → latest. No map. Component `MigrationNationalityBoard.tsx`; shares `boardNotice` with the Data table. Visas board is all routes.
- **Checked:** `tsc` and eslint clean for the migration files; the Visas board rendered with live data (India 650k, China 587k … YE Sep 2026 provisional).
- **Not checked:** the Asylum board in a browser; the Route menu change from the board; the Data series in a browser (browser checks stopped at the owner's request).
- **Next:** browser check of the Asylum board and the Data series when convenient.

### Data view — visas, asylum and LA by age (2026-12-02)
- **Built:** three Data series in `MigrationCanvas.tsx`: `visas-nationality` (PE-G2-02P, Route + Period), `asylum-nationality` (PE-G2-02T, Period), and `internal-la-age-sex` (PE-G2-02S, Area + Sex). Tables live in `MigrationDataNationality.tsx`. URL keys `vroute` (visa route; default Work) and `period` (shared with Visas and asylum); `iarea` and `isex` for the age table.
- **Load:** visas and asylum each load one slice when their series is open (`useIndicatorSlice`); the age pack is shared with Between places › By age and loads once.
- **Checks:** `tsc` — no new errors (existing ones in `PopulationCanvas.tsx` and `HousingExplorer.tsx` only); eslint 0 errors on touched files (warnings only, all pre-existing).
- **Not yet:** browser check of the three series, and phone-width check.

### People domain readiness (Orchestrator, 2026-12-09)

| Domain | Data ready? | Next |
| --- | --- | --- |
| 01 Population | **Complete** | Claude redesign / LAD25 external as assigned |
| 02 Migration | Deepen staged **done** (Scot blocked) | Scotland when a pinable open file appears |
| 03 Households | Depth pass done; owner close pending | Leftovers only — **not** Wave C–E (see Domain 03 section) |
| 04 Health | Wave A under way | Health Wave B–E (Health only) |
| 05–10 | Seed only | Wait for People close / owner assign |

---

## People – PE-G2-01D Population Equation (components) · 2026-11-28

- Owner: People → Validation → Orchestrator (UI)
- Status: **done** (ingest + Validation + cloud + functional Equation)
- Inputs: ONS MYEB5 (same mid-2011–mid-2025 workbook as age structure); [agent-kickoff-people-01-components.md](agent-kickoff-people-01-components.md)
- Output:
  - Indicator `population-components-of-change` — 812 rows (UK + 4 nations × change years × published kinds)
  - Connector `people.connectors.population_components_of_change`
  - QA [qa_report_people_g2_01d_components_2026-11-28.md](../data/qa/qa_report_people_g2_01d_components_2026-11-28.md) — **16 pass / 1 warn / 0 fail**
  - Postgres release **345** (`--via-rest`)
  - Status matrix [people-01-status-2026-11-28.md](people-01-status-2026-11-28.md)
  - UI: `/people?domain=population&view=equation` — SignedColumns + TimeChart; Data series option
- Notes: UK mid-2025 reconciles exactly; MYEB5 closing 69,483,939 vs rounded UKPOP +39 (warn). LAD25 still blocked.

### PE-G2-01E — Generations baseline (dependency + mid-year births/deaths) · 2026-11-28
- Owner: People → Orchestrator (UI)
- Status: **done** (superseded visually by 01F TFR unlock)
- Output:
  - `population-dependency-ratio` — 225 rows; release **349**; QA [qa_report_population_dependency_ratio_2026-11-28.md](../data/qa/qa_report_population_dependency_ratio_2026-11-28.md)
  - Registry Ready: [Population dependency ratio](https://app.notion.com/p/4266547176858113a294d306a8f76d92)

### PE-G2-01F — Period fertility (TFR) · 2026-11-28
- Owner: People → Validation → Orchestrator (UI)
- Status: **done**
- Inputs: ONS birth registrations 2025; [agent-kickoff-people-01-tfr.md](agent-kickoff-people-01-tfr.md)
- Output:
  - `total-fertility-rate-england-wales` — 94 rows (EWE ASFR history 1938–2025 + Table_1 published 2025 spots)
  - QA [qa_report_people_g2_01f_tfr_2026-11-28.md](../data/qa/qa_report_people_g2_01f_tfr_2026-11-28.md) — **13 pass / 0 fail**
  - Postgres release **350**
  - Registry Ready (renamed from Live births Scoping): [Total fertility rate (England and Wales)](https://app.notion.com/p/41c65471768581b69963c96a36d35457)
  - UI: Generations TFR chart live; fertility EmptyStage removed
- Notes: Period fertility only; not UK; not completed family size. EWE ASFR-derived 2025 = 1.394 vs bulletin 1.39.

### PE-G2-01G — National population projections (Futures) · 2026-11-29
- Owner: People → Validation → Orchestrator (UI)
- Status: **done**
- Inputs: ONS Z1 UK 2024-based `uk1.zip`; [agent-kickoff-people-01-projections.md](agent-kickoff-people-01-projections.md)
- Output:
  - `national-population-projections` — 707 rows (7 scenarios × 2024–2124)
  - QA [qa_report_people_g2_01g_npp_2026-11-29.md](../data/qa/qa_report_people_g2_01g_npp_2026-11-29.md) — **10 pass / 0 fail**
  - Postgres release **351**
  - Registry Ready: [National population projections](https://app.notion.com/p/41c6547176858124b3c9dbc293528ee3)
  - UI: `/people?domain=population&view=futures` — scenario bundles + horizon; EmptyStage removed
- Notes: Principal mid-2025 = 69,502,341; mid-2050 principal 72.5m vs high/low pop 81.8m / 66.5m. Not forecasts; not spliced onto history.
- **Next:** Owner walk-through of full Population domain; LAD25 remains blocked; Claude redesign HOLD

### Review — PE-G2-01D–01G (2026-11-29)
- **Shipped:** Equation + Generations + Futures functional baselines from cloud
- **Blocked:** PE-G2-01B LAD25
- **Next (owner 2026-12-01):** density pin → nation NPP packs → census history later; Claude redesign HOLD

### PE-G2-01H — Population density (separate pin) · 2026-12-01
- Owner: People → Validation → Orchestrator (UI)
- Status: **done — Gate 3 (owner click-through)**
- Inputs: ONS mid-2025 UK tables MYE5; [agent-kickoff-people-01-density.md](agent-kickoff-people-01-density.md)
- Output:
  - Curated 6,060 rows; QA 16 pass / 1 warn / 0 fail
  - Postgres release **352**; registry Ready
  - UI: Growing measure “People per sq km”; Data series “Population density”
- Next: owner Gate 3 click-through → then PE-G2-01I nation NPP
- Notes: Official MYE5 only; LAD25 gaps stay unavailable

### PE-G2-01I — Nation NPP packs (Z3–Z6) · 2026-12-01
- Owner: People → Validation → Orchestrator (UI)
- Status: **done — Gate 3 (owner click-through)**
- Inputs: ONS Z3 EN / Z4 WA / Z5 SC / Z6 NI 2024-based zips; [agent-kickoff-people-01-nation-npp.md](agent-kickoff-people-01-nation-npp.md)
- Output:
  - Curated 2,828 rows; QA 17 pass / 0 warn / 0 fail
  - Postgres release **353**; registry Ready
  - UI: Futures Place control (UK Z1 + nations Z3–Z6); Data series for nations
- Notes: Never invent UK from nations; Wales file is `wa2.zip`. Owner Gate 3 OK 2026-12-01.

### Review — PE-G2-01H–01I (2026-12-01)
- **Shipped:** Density (352) + nation NPP (353); Growing density measure; Futures Place
- **Blocked:** PE-G2-01B LAD25
- **Deferred:** PE-G2-01J deeper census history
- **Next:** Owner visual review / Claude redesign HOLD; census only when asked

### PE-G2-01J — Long-run / historical population · 2026-12-01
- Owner: People → Validation → Orchestrator (UI)
- Status: **done** (cloud Ready + Explorer wired 2026-12-01)
- Inputs: ONS *UK population estimates 1838 to 2025*; [agent-kickoff-people-01-long-run.md](agent-kickoff-people-01-long-run.md)
- Output:
  - Curated 812 rows; QA 13 pass / 1 warn / 0 fail
  - Postgres release **354**; registry Ready
  - UI: Changing Population **Span** Recent | Long run; Data series “Long-run mid-year (1838–2025)”
- Notes: Mid-year estimates not census-day; UK decade gaps kept; LA focus stays on atlas (no long-run LA pin)

### Review — PE-G2-01J UI + Domain 01 close (2026-12-01)
- **Shipped:** Long-run chart + Data table on `/people?domain=population&view=changing&span=long`
- **Owner:** Walk-through done; Claude owns visual redesign separately
- **Known external:** PE-G2-01B LAD25 (ONS not published) — honest map gaps only
- **Verdict:** **Domain 01 Population & Demography complete** for live Explorer (site Index may still say In preparation — leave for now)

### PE-G2-01J-FIX — Long-run mid-2025 provisional status · 2026-12-01
- Owner: People (connector) → cloud reload
- Status: **done**
- Fix: `population_estimate_long_run` marks `year >= 2025` as `provisional` (match UKPOP / nations); curated regenerated; QA L15 pass; `--via-rest` reload (812 obs, release **354**)

### PE-G2-01H-FIX — Density mid-2025 provisional · 2026-12-01
- Owner: People (connector) → cloud reload
- Status: **done**
- Fix: `population_density` marks `year >= 2025` provisional (same MYE family as UKPOP / Equation components); curated regenerated; `--via-rest` reload

## Economy chart fixes + stale re-pins · 2026-11-28

- Owner: Orchestrator (UI) + Economy (ingest)
- Status: **done** (UI + re-pins + Validation + cloud + label follow-ups)

### UI (Orchestrator — done)
1. **TimeChart stacks** — provisional years hatch in the layer tone (per-period columns). Spending share 2025–26 no longer draws solid. Blast radius: Tax / Employment / Energy Consumption / Housing Mortgage & Temporary life share stacks.
2. **Growth › Growth per person** — gap chart is **year-on-year change in the gap** (SignedColumns), not the clamped level. Notes updated.
3. **Employment › Hours** — stage title already uses LFS three-month window (`Jun–Aug 2026`), matching the figure strip.

### Re-pins (Economy — local curated done 2026-11-28)
| Wave | Release | Notes |
|------|---------|-------|
| **LMS** | **2026-11-17** Jul–Sep | Rates/levels, inactivity reasons, hours, FT/PT, vacancies, workforce jobs, involuntary PT. Underemployment EMP16 still on older workbook date (2026-08-18). |
| **PSF** | **2026-11-20** (October bulletin) | AHHY/EBFT/HF6W/HF6X/DZLS/NMFX + composition + CG cash bridge. True “November 2026” PSF bulletin is due **22 Dec 2026** — not published yet. |
| **PRDY** | **2026-11-17** | LZVB + LZVA through 2026 Q3. **Confirmed Index 2024=100** (ONS title); unit/definition/Growth labels corrected after re-pin. |
| **Debt anatomy** | DMO QR **Apr–Jun 2026** | Portfolio + gilt holdings (holdings through Q1 2026). Market-value **net** dropped: that QR’s Net column reprints uplifted-nominal net (net > gross; documented). |

### Validation (done 2026-11-28)
- Script: `src/validation/qa_economy_repin_2026_11_28.py`
- Report: [qa_report_economy_repin_2026-11-28.md](../data/qa/qa_report_economy_repin_2026-11-28.md) — **51 pass / 1 warn / 0 fail** at first pass; R6 closed by label follow-up below

### Cloud load (done 2026-11-28)
- `uv run python -m britain_exchange.load_ready --via-rest` for 32 indicators
- Releases **314–344** (plus underemployment upsert **258**): LMS family, PSF + composition + CG bridge, LZVB/LZVA, DMO portfolio + gilt holdings

### Label follow-ups (done 2026-11-28 evening)
1. **NMFX title** → **Central government debt interest** (was “Public sector…”; CDID is CG-only). Cloud release **333**.
2. **GVA section R** typo **entrainment → entertainment** — root was LLA workbook header; connector now uses official SIC 2007 names (`gva-by-industry-section`). Reloaded release **230**.
3. **PRDY base** confirmed **2024 = 100** on 17 Nov pin; specs + curated units + GrowthCanvas (reads base from pack unit) updated. Cloud releases **331** / **332**.
- Next: owner spot-check Debt / Growth / Output by industry against cloud; re-QA after 22 Dec PSF

## Economy Policy shell align · 2026-11-26

- Owner: Orchestrator
- Status: **done**
- Output: `/economy?domain=policy` — tabs **Timeline** / **Promise & delivery** / **Data** (Housing–Energy locked labels). ExactRegister off Timeline (tables on Data). PromiseVerdict matches Energy (sources in Notes rows; finding = status only). Changes moved to Data › Changes and reversals (no Source column). Connected records in open Timeline card. Legacy `view=changes` → Data.
- Notes: Follow connection `changes` → `data`.

## Economy Chart | Table rollout · 2026-11-26

- Owner: Orchestrator
- Status: **Phase 1 done** (Inflation); domains 02–10 queued chronologically
- **Rule:** outer `ChartTableControl` + `SeriesSurface` / `RankSurface` (`?read=table`); never `TimeChart showTable`. Kit: `web/src/brand/template/ChartTable.tsx`. Docs: visual-identity + explorer-stage.
- **Phase 1 — Inflation (`/economy?domain=inflation`):** Chart | Table on Changing price, What £1 buys (path chart), What's driving it. Skipped: Everyday basket, Data.
- **Queued:** 02 Wages → 03 Employment → 04 Household → 05 Growth → 06 Tax → 07 Spending → 08 Debt → 09 Trade → 10 Policy (skip Data / map / custom walls / policy ledger same as Energy).
- **Doc nit:** exchange-domain-view skill aligned (exact values = Data or outer Chart|Table, not on the instrument).

## Energy Policy polish (Timeline + Promise) · 2026-11-26

- Owner: Orchestrator
- Status: **done**
- Output: Open cards decluttered (no Measured-context outlinks on Timeline; short sources; plain commencement). Related Exchange places + full sources in Notes. Promise `verdict` reading measure capped; single Promised cell no longer full-slab. Dossier caveat only when a chart is present. Identity note updated.
- Next: Owner click-through `/energy?domain=policy` Timeline + Promise & delivery

## SpecimenDetailRise (shared isolate-wall motion) · 2026-11-26

- Owner: Orchestrator
- Status: **done**
- Output: `web/src/brand/SpecimenDetailRise.tsx` — Economy Employment + Energy Field Guide migrated; `IndustryDetailRise` removed. Manufacturing deferred until branch plates exist.
- Notes: Rise = layout; `HalftoneMotion` = plate loop. Documented in exchange-motion skill.

## Energy – Close-audit pass 1 + nits · 2026-11-26

- Owner: Orchestrator
- Status: **done** (pass 1 data + eslint/formatting nits)
- **Data (pushed `--keep-local`):**
  - `energy.industrial-policy-pledges` — coal + 50 GW offshore marked not scored (GB vs UK); dropped stored “16.7 GW” / end-2025 MW sentences; 40 GW stays scored with “Due by 2030…” only
  - `energy.industrial-policy-events` — interconnector context links `networks/border` → `imports/connectors`
  - `energy.imports-shock-events` — follow labels sentence case
- **UI:** energy eslint **40 → 0**; `fmtMt` thousands separator; useMemo on observation arrays; unused imports; primary-energy strip `—`; low-carbon dead `event` param; mixed-dp helpers on a few strips
- **Verified:** live `/packs/…` on :8000; eslint clean; no new energy `tsc` errors (HousingExplorer / PopulationCanvas pre-existing)
- **Follow-up (2026-11-26):** Climate Change Act REPD link → `generation/atlas` (pushed); Low-carbon `fmtGw` keeps sub-1 GW as GW (e.g. `0.350 GW`), not MW
- **Next:** pass 2 deeper title-case / URL-param sweep if wanted; browser check of Promise & delivery + Imports Events + CCA link

## Energy Chart | Table rollout · 2026-11-26

- **Orchestrator — done:** Housing Ages pattern (`read=table`) on Energy chart stages — outer `ChartTableControl`, `SeriesSurface` / `RankSurface` / `CompareRowsSurface`. Wired on Generation, Consumption, Prices, Fossils, Imports, Low-carbon, Manufacturing, Jobs, Networks Queue. Skipped: Map tabs, Data tabs, Policy ledger, Field Guide wall.

## GLOSS-03-ENERGY — Terms and References · 2026-11-26

1. **Orchestrator — complete:** add 42 official-source definitions to `data/glossary/terms.yaml`; publish the 171-row shared registry to Supabase.
2. **Orchestrator — complete (revised):** `web/src/brand/energy/terms.ts` selects up to three glossary slugs for each declared view across all ten domains. Slugs pass via `FigureRecord terms={…}` into Notes / ReferenceBand (Housing pattern) — not a stage-body “Terms in this view” acronym strip. List titles use plain `full_name` when `short` is a code.
3. **Orchestrator — complete:** automatic path remains `Term` → stage scope → `FigureRecord` → `StageRecord` → ReferenceBand Definitions. Changing views unregisters old terms. Existing shared Economy terms are reused for manufacturing jobs, pay and productivity.
4. **Orchestrator — validation:** glossary validation, three Python tests and two Energy view-coverage tests pass. Full TypeScript check reports existing errors in HousingExplorer and PopulationCanvas, with none in Energy. UI changes are local pending the normal deployment.

Editing: change term selections in `web/src/brand/energy/terms.ts`; edit definitions in the YAML pin, then run `uv run python -m britain_exchange.glossary` to publish. References reads these same definitions automatically.

## GLOSS-03-PEOPLE — Population and Migration terms · 2026-12-02

1. **Orchestrator — complete:** 29 new `people-society` rows in `data/glossary/terms.yaml` (206 rows total, published to Supabase; `/glossary?sector=people-society` returns 29 plus 9 shared). Wording follows ONS (LTIM bulletin YE June 2026, methods pages) and Home Office immigration statistics, or the page's own notes. Each is one sentence of 240 characters or fewer, with an official source link.
2. **Orchestrator — complete:** `web/src/brand/people/terms.ts` (Energy pattern) keys each Notes foot to its terms: `population.{changing, shape, equation, generations, growing, density, futures, data}`, `migration.{ledger, nationalities, history, routes, visas-nationality, asylum-nationality, residents}`, `moving.{journeys, age-flows}`. Up to three each; the combined visa, asylum and settlement notes list four. Wired through `FigureRecord terms={peopleTerms(…)}` in `PopulationCanvas.tsx` and `MigrationCanvas.tsx`. Households keeps `["ons"]`.
3. **Orchestrator — decided:** the old `["provisional", "ons"]` lists on Migration were replaced by the per-view lists. `provisional` stays where the notes call a figure provisional; `ons` is no longer listed (the source line already names it).
4. **Orchestrator — validation:** `glossary --check` passes (206 rows). `tests/test_glossary.py::test_people_terms_resolve` checks that every slug resolves to a shared or `people-society` row and that every `peopleTerms("…", "…")` call has a list. Checked in the browser: Migration › Residents shows Usual resident, Country of birth and Census 2021 under Definitions.
5. **Open:** `test_economy_figure_terms_resolve` fails on an uncommitted Economy edit (`EmploymentCanvas.tsx` lists `workforce-jobs`, an Energy-sector term). That is Economy's file: give it a shared row, or list a different slug. Not caused by this task.

6. **Orchestrator — complete (2026-12-02):** Earlier records load resilience. (a) `loadMigration` now asks the API for the UK rows only (`geography_code=K02000001`) of `ltim-historical-country-of-residence`; the indicator also holds England and Wales rows (`area=ew`) that no view reads. The download halves (7.3 MB to 3.7 MB, 1.5 s to 0.5 s) and stays well under the API's 10,000-row cap (9,775 before). (b) The chart and the Data table no longer say "not loaded from the cloud yet" for every empty case: `HistoryUnavailable` (`MigrationRefTables.tsx`) separates a failed request (`pack` is null: "could not be reached just now… a loading problem, not missing data"), an empty cloud table, and a selection with no estimate. Other panels that share the old wording are unchanged.

Editing: change selections in `web/src/brand/people/terms.ts`; edit definitions in the YAML pin, then run `uv run python -m britain_exchange.glossary` to publish. The site caches the glossary for 10 minutes (`loadGlossary`, `revalidate: 600`), so new rows can take up to 10 minutes to appear on a running server.

## Energy – Networks Queue simplify · 2026-11-26

- **Orchestrator — done:** Queue is a register snapshot, not a time series. Dropped gate / status / family filter menus. Map tab label fixed to **Map**; dropped Layer toggle (always substations + lines). View id `grid` unchanged.
- **Orchestrator — done (follow-up):** Dropped Measure toggle — “Already connected” is almost only Built rows, so it sits as a figure-strip total (pin-date MW Connected), not a second stage. Queue gets Housing-style **View › Chart | Table** (`read=table`): Chart = progress columns + plant bars; Table = exact ranks + largest agreements. Energy time-series domains keep **Data** tabs as the Housing Table-tab equivalent; Chart|Table is for same-view exact readings (Ages / Pathways pattern).


## Energy – Half-hourly GB pack (Storage) – 2026-11-26

**Goal:** Hour-by-hour NESO generation + demand in Supabase Storage so lab / explorer forms can read Ready grain from the API (not monthly-only Postgres, not laptop CSV).

### E-HH-01 — Half-hourly generation + demand pack
- Owner: Energy
- Status: **done**
- Inputs: NESO Historic GB Generation Mix (reuse 2024 pin) + Historic Demand Data 2024
- Output: pack `energy.gb-half-hourly` → `data/energy/gb-half-hourly/curated/half_hourly.json`; connector `energy.connectors.gb_half_hourly_pack`; `GET /packs/energy.gb-half-hourly`; Storage archived (`--keep-local`)
- Notes: 17,568 half-hours each series; clock-change days 46/50 on demand. Monthly Ready `gb-generation-mix-half-hourly` unchanged in Postgres.

### E-HH-02 — Validation sample QA
- Owner: Validation
- Status: **done** — **PASS** (8 pass / 1 warn / 0 fail)
- Inputs: `data/energy/gb-half-hourly/validation_notes.md`; raw in `bx-data-archive`
- Output: [qa_report_energy_gb_half_hourly_2026-11-26.md](../data/qa/qa_report_energy_gb_half_hourly_2026-11-26.md)
- Notes: C4 warn = ≤3 MW int-rounding on fuel sum vs NESO `GENERATION`; Jan Gas bridges exactly to Ready monthly

### E-HH-03 — Lab extract reads pack via API
- Owner: Orchestrator (UI)
- Status: **done**
- Inputs: `energy.gb-half-hourly`; design-lab forms 02–04
- Output: `/design-lab/energy-inspo` — server `fetchPackJson`; helpers `halfHourly.ts`; tiles 02 wind hour×week, 03 ND recorder week, 04 ND duration
- Notes: Other tiles still mock. No `node:fs`.

### Review — Half-hourly pack + lab (2026-11-26)
- **Shipped:** Pack + Storage; Validation PASS; lab 02–04 on real NESO 2024 grain via API
- **Blocked:** none for this slice
- **Next:** Owner click-through `/design-lab/energy-inspo`; optional promote forms into Generation explorer

---

## Energy – Explorer stage drift – 2026-11-26

- Owner: Orchestrator (UI)
- Status: **done**
- Inputs: Owner stage-rule drift list (Map labels, unused PricesGeography, Manufacturing places bars, Prices Data gap, Low-carbon Capacity mislabel, chart rings)
- Output: Consumption/Prices/Manufacturing place tabs labelled **Map** (Prices Map second + Data last); Prices › Map wired to `PricesGeography`; Manufacturing › Map uses `RegionMap` + ranked list; Prices Data observation tables; Low-carbon › Capacity shows capacity / generation / load factor (not dial-only); TimeChart comment aligned with identity rings (left circles — charts use rings, maps use squares)
- Notes: Ids unchanged (`geography`, `regions`, `places`, `capacity`) so share links keep working

### Review — Energy stage drift (2026-11-26)
- **Shipped:** Tab labels, Prices map + Data, Manufacturing map, Capacity content, marker comment decision
- **Blocked:** none
- **Next:** Owner click-through on `/energy` Prices Map, Manufacturing Map, Low-carbon Capacity

---

## Housing – Gate 4 audit remediation – 2026-11-26

**Audit:** [housing-gate4-audit-2026-11-26.md](housing-gate4-audit-2026-11-26.md)  
**Verdict:** No domain fully clean. Numbers first; then shared patterns; off-brand rebuilds as separate decisions.  
**Residual:** Browser console not inspected (parallel load killed dev server). Re-check after Pass 1–2 with one agent.

### H-G4-P1 — Wrong / misleading numbers
- Owner: Orchestrator (UI); Housing data for Development sites hectares only
- Status: **todo**
- Inputs: Audit §1
- Output: Code fixes for Land (appeals years, Appeals strip), Prices (provisional flags, volume YoY, real-terms month, map title, strip ≤3), Displacement (Harborough >100%), Renting (England in regional change + notes), Quality (year labels, archetype values, Energy geography, Condition caveats, Data default), Policy (pledge unscored/year, source links, 1919 URL, Archive archive labels), Ownership (survey window labels, wealth dates from data), Affordability (Ages FY labels from data, Who can buy ONS wording). Development sites recorded-area figure **hidden/flagged** pending ingest.
- Notes: Do not treat hectares as a UI rounding bug — suppress now; Housing owns ingest flag/suppress.

### H-G4-P1-DATA — Development sites area units
- Owner: Housing
- Status: **todo** (blocked on Orchestrator hide in P1)
- Inputs: Brownfield / development-sites connector; implausible LA areas (Hackney 2,104 ha, Cheshire West 30,680 ha)
- Output: Detect m²-as-ha (or other unit errors) at ingest; flag or drop area; Validation sample vs a few known borough areas
- Notes: UI must not re-publish 499k ha until this lands

### H-G4-P2 — Shared labelling patterns
- Owner: Orchestrator
- Status: **todo** (after P1)
- Inputs: Audit §2; `formatSource` / `SourceLine` in `web/src/brand/template/Explorer.tsx`
- Output: Figure strips follow Place/Period **or** Notes say "latest available" (~8 domains); provisional marks on Prices/Renting/Supply/Regional change; fix shared source-line order then per-domain sources; remove table codes from screen; move stage-body explanations to Notes; sentence-case titles; "−" not hyphen; no middots/em dashes in titles
- Notes: One strip rule applied everywhere — do not invent per-domain exceptions

### H-G4-P3 — Off-brand + nits
- Owner: Orchestrator (nits); owner decision on rebuilds
- Status: **todo** (after P2)
- Inputs: Audit §3–§4
- Output: ~40 nits (dead code, "—" not "0", full series in tables). **Decisions needed:** Land use/Green Belt → shared map kit; Quality cutaway → one ink; Green Belt city marks (no circles); Prices Map/Data fade removal
- Notes: Do not silently rebuild Land SVG maps or cutaway colours inside P1/P2

### Review — Housing Gate 4 audit intake (2026-11-26)
- **Shipped:** Audit filed; three-pass remediation locked in work plan
- **Blocked:** Development sites hectares (data); Land SVG + Quality cutaway (owner decisions)
- **Next:** Owner go on Pass 1 (numbers), or authorize Orchestrator to start H-G4-P1

---

## Housing – View tab rename pass – 2026-11-25

- Owner: Orchestrator
- Status: **done**
- Output: `VIEWS` labels in `web/src/brand/housing/canvas/model.tsx`; rules in `docs/visual-identity.md`, `.cursor/rules/explorer-stage.mdc`, `.cursor/rules/visual-identity.mdc`, `.claude/skills/exchange-domain-view/SKILL.md`
- Notes: Ids unchanged. Map (not Geography); Data last; plain labels (Years of pay, How stock changes, Land use, Green Belt, Public cost, Promise & delivery, …). Prices/Renting already settled earlier the same day.

---

## Cross-sector – Indicator relationship layer – 2026-11-23

**Goal:** Reusable, evidence-led relationships between canonical indicators; Wider Context strip under explorers; no second registry; no graph DB.

**Audit:** [relationship-system-audit.md](relationship-system-audit.md)  
**Design lab (UI directions):** `/design-lab/beneath` (A Shared clock – B Spread – C Constellation + Reference band)  
**Existing nav layer:** [connections-contract.md](connections-contract.md) – `web/src/brand/connections/`

### REL-01 — Architecture audit
- Owner: Orchestrator
- Status: **done** (2026-11-23)
- Output: [relationship-system-audit.md](relationship-system-audit.md)
- Notes: Owner approved dual-layer design; layout **A Shared clock**; pilot **Housing › Prices**

### REL-02 — Relationship registry + API (smallest slice)
- Owner: Orchestrator
- Status: **done** (2026-11-23)
- Output: migration `009_indicator_relationship.sql` – pin `data/relationships/relationships.yaml` – loader `britain_exchange.relationships` – `GET /relationships` – docs [relationship-registry.md](relationship-registry.md)
- Notes: 6 Ready edges loaded to Supabase; YAML fallback when not on Postgres

### REL-03 — Wider Context + Prices pilot
- Owner: Orchestrator
- Status: **done (code)** (2026-11-23) — visual pass 2 applied same day
- Output: `WiderContext` Shared clock under HousingExplorer when `domain=prices`; sources `uk-average-house-price`
- Pilot edges: price-to-earnings – CPI – mortgage rate – private rent – rent-to-earnings – nominal earnings
- Pass 2: presentation bands (comparison / derived / context); CPI dual indexed chart; readable value gloss; 3 + expand; dropped kind badge, truncated caveats, “keeps place”
- Pass 3: coverage labels = plain place names; readout title nowrap; owner decision — **defer further cross-sector edges** until more sectors have Ready evidence (do not infer)
- Notes: Open `/housing?domain=prices` and scroll below the stage.

### Review — Relationship layer pilot (2026-11-23)
- **Shipped:** Registry + API + Shared-clock Wider Context on Housing › Prices
- **Blocked:** none for pilot code
- **Next:** Owner click-through; then expand domains / add agent proposal workflow

---

## People & Society – G1 sector architecture – 2026-11-18

**Notion:** [People & Society](https://app.notion.com/p/40d654717685819e8d4ff7a613402ee3)  
**Taxonomy + ownership lock:** [people-g1-taxonomy-ownership.md](people-g1-taxonomy-ownership.md)  
**Kickoff:** [agent-kickoff-people-g1-denominators-geography.md](agent-kickoff-people-g1-denominators-geography.md)

North-star: *Who makes up Britain, how do people live, and how have their opportunities, health, circumstances and communities changed over time?*

No People frontend. No Ready by scoping. Registry remains the indicator-status tracker. Cloud completeness applies before any explorer use.

### PE-G1-TAX — Confirm ten-domain taxonomy + ownership
- Owner: Orchestrator
- Status: **done** (2026-11-18)
- Inputs: Notion G1 architecture; Economy 04 HBAI parking; Housing stock/tenure; Regions employment/boundaries practice
- Output: [people-g1-taxonomy-ownership.md](people-g1-taxonomy-ownership.md) — domains 01–10 locked; ownership matrix vs Economy / Housing / Regions
- Notes: HBAI/poverty → People 07; household composition → People 03; dwelling tenure/stock → Housing; population denominators → People 01; geography spine → Regions

### PE-G1-DENOM — Canonical population denominators (investigation)
- Owner: People (Orchestrator coordinates)
- Status: **done** (2026-11-18) — Orchestrator accepted
- Inputs: `uk-population-estimate`, `subnational-population-estimate`; taxonomy lock
- Output: [handover-people-g1-denominators-geography.md](handover-people-g1-denominators-geography.md) — schema via Observation + notes dims; selection rules; seed gaps
- Notes: One reusable population layer; derived ratios carry separate provenance; UK/GB/nation scope preserved; transfer `population-by-uk-nation` → People

### PE-G1-GEO — Versioned geography contract (investigation)
- Owner: Regions + People (shared interface; Regions owns spine)
- Status: **done** (2026-11-18) — same handover accepted
- Inputs: Housing fixed Dec 2025 boundaries; Energy LAD25 vs MYE LAD23/24 mismatch; ONS mid-year geography editions
- Output: `geography_code` + `boundary_version` contract; crosswalk policy; no silent name joins; LAD Barnsley/Sheffield fix path
- Notes: Do not store duplicate polygons under `data/people/`; Dec 2025 map freeze OK for v1 if labelled

### PE-G1-01 — Domain 01 Population & Demography research audit
- Owner: People
- Status: **done** (2026-11-18)
- Inputs: Notion Domain 01 candidate inventory; [agent-kickoff-people-01-population.md](agent-kickoff-people-01-population.md); G1 handover
- Output: [handover-people-01-population.md](handover-people-01-population.md); five new registry Scoping rows; nation series → People; LAD25 honesty locked
- Notes: Re-pin on ONS LAD25 MYE when published; until then Barnsley/Sheffield intensity = unavailable (not zero)

### PE-G2-01A — Population contract + national re-pins
- Owner: People → Validation → Orchestrator
- Status: **done** (2026-11-18) — Validation **PASS** → registry Ready
- Inputs: Domain 01 handover steps A–D
- Output: mid-2025 UK 69,483,900 + nations under `data/people/`; G1 notes dims; subnational `boundary_version` tags; Validation QA `data/qa/qa_report_validation_people_g2_01a_2026-11-18.md` (29/0/0); script `validation.qa_people_g2_01a_2026_11_18`
- Notes: Cloud load still required before production UI; LAD25 still unavailable

### Review — PE-G2-01A Validation (2026-11-18)
- **Shipped:** Independent PASS on UK + nation + subnational packages; Ready in registry
- **Blocked:** PE-G2-01B (ONS LAD25 MYE)
- **Next:** Cloud load (done same day)

### PE-G2-01A-CLOUD — Cloud load Ready population series
- Owner: Orchestrator
- Status: **done** (2026-11-18)
- Output: Postgres releases — `uk-population-estimate` 117 – `subnational-population-estimate` 116 – `population-by-uk-nation` 307 (current); Storage pack `people.population` pushed (`--keep-local`)
- Notes: Production UI can read these without the laptop

### PE-G2-01B — LAD25 subnational re-pin
- Owner: People → Validation
- Status: **blocked** — ONS has **not** published LAD25-keyed MYE (checked 2026-11-18)
- Evidence: England & Wales mid-2025 edition labelled **2023 local authority boundaries**; Barnsley/Sheffield still under `E08000016` / `E08000019` (not `E08000038` / `E08000039`)
- Output (when unblocked): `boundary_version=LAD25` observations; Energy intensity join for new codes
- Notes: Do not map predecessor populations onto new codes; keep intensity **unavailable** for LAD25-only codes

### PE-G2-01-VERIFY — Live verify Ready population series
- Owner: Orchestrator
- Status: **done** (2026-11-18)
- Output: [people-01-ready-verify-2026-11-18.md](people-01-ready-verify-2026-11-18.md) — Postgres releases 117 / 307 / 116 + pack; experience gap map
- Notes: First Notion Domain 01 sequence item closed

### PE-G2-01C — Population age structure (Shape of Britain)
- Owner: People → Validation
- Status: **done (People)** – cloud-loaded release **308** (2026-11-18) – `band=` dims re-pinned
- Inputs: MYEB1; [agent-kickoff-people-01-age-structure.md](agent-kickoff-people-01-age-structure.md)
- Output: `population-age-structure` (675 rows; bands 0–15 / 16–64 / 65+ × sex); QA `data/qa/qa_report_population_age_structure_2026-11-18.md`
- Notes: UK mid-2025 band sum 69,483,939 vs UKPOP 69,483,900 (+39 LA-sum rounding). Next evidence for Equation = components of change

### PE-G3-01 — Population visual review shell
- Owner: Orchestrator (UI)
- Status: **done** (owner walk-through + long-run Span 2026-12-01)
- Output: `/people?domain=population` — Economy-pattern PeopleSector; Notion experience tabs
- Ready charts: Changing Population (Recent | Long run) – Shape of Britain – Population Equation – Generations – Futures – Where Britain Is Growing – Data
- EmptyStage (honest): LAD25 map gaps only
- Paths: `web/src/brand/people/*`, `web/src/app/api/people/domain/route.ts`
- Parallel: Claude visual redesign; site Index may still say In preparation (leave)

### People domain readiness (Orchestrator, 2026-12-01) — superseded by Domain 02 block at top

**Verdict (Domain 01):** Population & Demography **complete** for live Explorer. Open `/people?domain=population&view=changing&span=long`.  
**Next sector focus:** Domain 02 Migration — PE-G1-02 research audit (see top of work plan).

---

## GLOSS-03-ECONOMY — Glossary and instrument terms – 2026-11-17

1. **Orchestrator — complete:** add 49 sourced economy definitions to the shared registry pin (129 terms overall); seed in `docs/glossary-seed-economy.md`.
2. **Orchestrator — complete:** expose Terms through existing FigureRecord Notes panels across all ten economy domains, preserving household survey references.
3. **Orchestrator — validation:** glossary validation and three focused tests pass; all 129 terms published to Supabase (52 economy entries). Frontend build unavailable because web dependencies are not installed.


## Economy & Public Finance – Dual orchestrators → sector Gate 4 – 2026-11-17

**Owner decision:** Run **two Domain Orchestrators in parallel**, then one **sector-wide structural audit**.

| Track | Kickoff | Scope | Exit |
|-------|---------|-------|------|
| **Orchestrator 09** | [agent-kickoff-orchestrator-economy-09.md](agent-kickoff-orchestrator-economy-09.md) | Trade & Investment restructure closeout + Gate 4 re-run | Domain 09 ready for sector audit |
| **Orchestrator 10** | [agent-kickoff-orchestrator-economy-10.md](agent-kickoff-orchestrator-economy-10.md) | Economic Policy deepen Gate 2 → Gate 4 | Domain 10 complete |
| **Sector Orchestrator** | *(after both exit)* | Mode B structural-consistency-audit across `/economy` domains 01–10 | Economy sector Gate 4 roll-up |

**Anti-overlap:** 09 owns `InvestmentCanvas` + trade/FDI/business packs; 10 owns `PolicyCanvas` + `data/economy/economic-policy/`. Neither starts the sector audit. Validation only after each track’s evidence is Ready for QA.

### EC-ORCH-09 — Domain 09 restructure closeout
- Owner: Orchestrator (Domain 09 track)
- Status: **done** (2026-11-17) — exit to Sector Orchestrator
- Inputs: restructure open list below; pack `economy.goods-trade-partner-commodity`
- Output: Validation Ready – dossier products – maps – business-home decision – Notion – Gate 4 re-run
- Notes: Detail in kickoff; do not edit Policy paths

#### EC-ORCH-09 backlog
| ID | Owner | Status | Notes |
|----|-------|--------|-------|
| VAL-EC-09-OTS | Validation | **done** | PASS → Ready – `data/qa/qa_report_economy_goods_trade_partner_commodity_2026-11-17.md` |
| EC-09-DOSSIER | Orchestrator | **done** | Trading world dossier uses OTS SITC1 pack; BoP totals kept separate in copy/sources |
| EC-09-MAPS | Orchestrator | **done** (2026-11-17) | Services lens + FDI partner WorldChoropleth + UK nation RegionMap (ONS Countries BUC) |
| EC-09-BUSINESS-HOME | Owner | **done** | Moved to Employment › British firms (2026-11-26) |
| EC-G4-09R | Orchestrator + Validation | **done** | [gate4-audit-economy-09-trade-2026-11-17.md](gate4-audit-economy-09-trade-2026-11-17.md) – QA `data/qa/qa_economy_domain09_gate4_2026-11-17.md` |

### Review — Domain 09 closeout (2026-11-17)
- **Shipped:** OTS Ready + dossier; services lens; FDI partner map; UK nation RegionMap; business rails kept; Gate 4 re-run PASS
- **Blocked:** none
- **Next:** Hand back to **Sector Orchestrator** for EC-G4-SECTOR (Domain 10 already exited). Do not start sector audit from this chat.

### EC-ORCH-10 — Domain 10 deepen to Gate 4
- Owner: Orchestrator (Domain 10 track)
- Status: **done** (2026-11-17) — exit to Sector Orchestrator
- Inputs: Gate 2 seed; [agent-kickoff-economy-10-policy.md](agent-kickoff-economy-10-policy.md) – [agent-kickoff-orchestrator-economy-10.md](agent-kickoff-orchestrator-economy-10.md)
- Output: cross-links – budgets/measures – Validation QA – Gate 4 audit – Notion
- Notes: Domain 10 complete. Do not edit Investment / trade paths.

### EC-G4-SECTOR — Economy sector structural audit
- Owner: Sector Orchestrator + Validation roll-up
- Status: **done** (2026-11-17) — Ready; P1 Follow closed same day
- Inputs: live `/economy` domains 01–10; prior domain Gate 4 audits; `.cursor/skills/structural-consistency-audit`
- Output: [gate4-audit-economy-sector-2026-11-17.md](gate4-audit-economy-sector-2026-11-17.md)
- Notes: Follow edges added for Tax machine/burden/gap – Spending deepen – Policy institutions/eras/changes; `sector-pages` catalogue comment + OTS series id

### Review — Dual-orchestrator plan
- **Shipped:** Orchestrator 09 and 10 exited; sector Gate 4 audit + Follow fixes
- **Blocked:** none
- **Next:** Commit; Notion Control → Economy sector Gate 4 closed. Independent re-audit 2026-11-18 fixed Tax Follow (RA-01), Follow copy, workforce tiles, two stale tests; phone sweep and Domain 06 doc refresh done

---

## Economy – Domain 09 restructure → Trade & Investment – 2026-11-16

Owner decision (2026-11-16): rename to **Trade & Investment**; five experiences — Trade ledger – Trading world – Products – Investment ledger – Capital across borders. Business views (Landscape, Births & deaths) stayed in the rail until 2026-11-26, then moved to Employment › **British firms** (legacy Trade URLs redirect). Route id `investment` kept for Trade share links.

1. **Orchestrator — done:** partner map pack rebuilt as calendar-year totals (it held December only) with a reproducible builder `src/economy/connectors/goods_trade_partners_annual.py`; partial year flagged; pushed to Storage. Reconciles to ONS world total (2024 and 2025, both flows).
2. **Orchestrator — done:** Products takes the commodity lens (Goods/Services × Exports/Imports), latest complete calendar year + largest five over time. Investment ledger adds asset and industry lines over time. Capital across borders adds Into/From the UK partner ranks. EU vs rest of world goods trend (`TradeBlocTrend`) under the country map. UK region lens → UK nation, calendar-year totals; source corrected to HMRC. Plain figure-strip notes.
3. **Economy — done (2026-11-16):** HMRC OTS partner × SITC1 product mix ingested — connector `src/economy/connectors/goods_trade_partner_commodity.py`; 14,508 rows (2023–2025 full + 2026 YTD to Sep); Storage pack `economy.goods-trade-partner-commodity` pushed. Awaiting Validation before Ready / dossier wiring.
4. **Orchestrator — done (2026-11-17):** OTS SITC1 Validation PASS → Ready; Trading world dossier product frames wired to pack (BoP totals ≠ OTS mix labelled in Notes).
5. **Orchestrator — done (2026-11-17):** services countries lens; FDI partner map; UK nation RegionMap; business rails kept; Gate 4 re-run PASS; handed to Sector Orchestrator.

## Economy & Public Finance – Domain 09 Trade, Investment & Business – 2026-11-16

Kickoff: [agent-kickoff-economy-09-trade.md](agent-kickoff-economy-09-trade.md). Notion: [09 – Trade, Investment & Business](https://app.notion.com/p/4146547176858138a339d24221b5bda0).

**Domain 09 question (locked):** What does Britain buy and sell internationally, and where does investment come from? (British firms / demography live on Employment › British firms.)

**Status:** **complete** (2026-11-16) — Gates 2–4; no EmptyStage deferrals on the seven experiences + Data. Route `/economy?domain=investment`. NPEL primary home; Growth Follows. Audit: [gate4-audit-economy-09-trade.md](gate4-audit-economy-09-trade.md) – QA `data/qa/qa_economy_domain09_gate4_2026-11-16.md`.

**Views:** trade – world – products – capital – fdi – data (landscape / births moved to Employment › British firms, 2026-11-26)

### EC-G2-09-00 — Kickoff + Phase 0 reconcile
- Owner: Orchestrator
- Status: **done** (2026-11-16)
- Output: kickoff; work-plan; Notion Ingesting

### EC-G2-09A — Trade Ledger MRET + ex-PM
- Owner: Economy → Validation
- Status: **done**
- Output: `uk-trade-mret` – `uk-trade-ex-precious-metals` – cloud Ready

### EC-G2-09B — Trading World + Products
- Owner: Economy → Validation
- Status: **done**
- Output: goods partner/commodity/regional – services – `economy.goods-trade-partners-annual` Storage pack

### EC-G2-09C — Investment deepen
- Owner: Economy → Validation
- Status: **done**
- Output: `business-investment-by-asset` – `business-investment-by-industry` (+ NPEL)

### EC-G2-09D — FDI
- Owner: Economy → Validation
- Status: **done**
- Output: `uk-fdi`

### EC-G2-09E — Business population + demography
- Owner: Economy → Validation
- Status: **done**
- Output: `uk-business-enterprises` – `business-demography` – `company-insolvencies`

### EC-G3-09 — InvestmentCanvas
- Owner: Orchestrator
- Status: **done**
- Output: eight views live; `ECONOMY_READY_DOMAINS` includes investment; Follows wired

### EC-G4-09 — Gate 4
- Owner: Orchestrator + Validation
- Status: **done**
- Output: gate4 audit incl. 390px; Notion Control → complete

---

## Adopt Electric spectrum – 2026-11-15

1. **Orchestrator — in progress:** user selected Electric spectrum. Promote twelve chart inks and companion sage ground to shared brand tokens; use one sequence for lines/stacks/legend/readout; let dense legends wrap full names; update visual identity and mark study adopted. Verify live ten-series spending chart, mobile and shared checks.

## Alternative chart palettes – 2026-11-15

1. **Orchestrator — complete:** three lab-only twelve-ink palette studies at `/design-lab/palettes` (Electric spectrum, Mineral daylight, Citrus & ink), linked from lab index. Real HMT spending functions compared against current five-ink palette. TimeChart accepts opt-in comparison tones; live tokens/defaults intact. Full names, line/composition modes, focus, contrast measurements, companion grounds and greyscale inspection included. TypeScript and targeted ESLint passed; browser verified ten unique series colours per study, view/focus controls and 390px layout. Every proposed chart ink has ≥3:1 contrast against paper (minimums 3.44/3.31/3.08). Screenshots `/private/tmp/bx-palette-{desktop,mobile,stack}.png`.

## Complete sector readout sweep – 2026-11-15

1. **Orchestrator — complete:** audited all ten Energy domains; migrated remaining custom selected-place/field-guide records and shared station, field, network and country map readouts; Useful Energy now uses shared card with pointer/touch/focus/Escape inspection. Added shared inline placement API.
2. **Housing sub-agent — complete:** audited all ten Housing domains; migrated custom map, selected-feature, comparison and scenario readouts in ten Housing components.
3. **Orchestrator — complete:** reviewed Housing handoff; full TypeScript passed and targeted ESLint has no errors (four existing Energy warnings). Checked Energy field guide and Housing supply at desktop/mobile widths; Useful Energy keyboard/pointer/Escape/mobile checks passed. Full coverage: [readout-rollout.md](readout-rollout.md).

## Shared inspection readout – 2026-11-15

1. **Orchestrator — complete:** extracted Tax Machine’s labelled paper card into exported `ReadoutCard`; migrated TaxYearRows, TaxDragRows, RevenueRows, shared TimeChart and legacy chart hover cards across Housing, Economy and Energy. People has no current readout implementation. Single-series values retain their labels; missing/provisional states, keyboard inspection and chart swatches are preserved. Removed obsolete card CSS. Added usage guidance to visual identity and exchange-domain-view. Targeted ESLint and TypeScript passed. Visually compared Tax Machine and Economy inflation cards at 1440px, plus inflation at 390px; screenshots in `/private/tmp/bx-readout-{tax,economy,mobile}.png`. Housing/Energy full-page visual checks were limited by slow page loads; their cards use the same shared renderers.

## Source-foot placement reference – 2026-11-15

1. **Orchestrator — implemented:** applied exchange-domain-view, explorer-stage rule and visual-identity shared source layout: one Sources & notes disclosure with source names in its summary, View data at right, disclosure content below, mobile source wrapping. Shared FigureRecord covers Economy, Housing and Energy. Browser screenshot comparison remains outstanding.

## Compact Economy source feet – 2026-11-15

1. **Orchestrator — complete:** per user clarification, Economy feet show publisher and source name only; removed coverage/date suffixes and the KAI7 pin. Shared desktop foot aligns source beside Notes and Data, with source wrapping below on mobile. Targeted lint and diff checks run.

## Shared explorer header spacing – 2026-11-15

1. **Orchestrator — complete:** removed the question’s additional 24px top margin. The shared header now uses its 16px grid gap on both sides of the question, across sectors and screen sizes. Verified shared CSS and checked the targeted diff.

## Glossary presentation – 2026-11-15

1. **Orchestrator — complete:** refined glossary typography, entry spacing, search feedback and section navigation within the shared visual identity. Targeted ESLint and TypeScript checks passed; browser visual review remains outstanding. Follow-up: data-catalogue inspired ruled search, numbered section headings and aligned column labels; retains PlainPage per visual-identity.md. Follow-up ESLint passed; full TypeScript check now reports unrelated nullable-number errors in TaxCanvas.tsx:517 and :522.

## Energy & Industry – Domain 01 Electricity Generation – 2026-11-06

Follow [Energy & Industry](https://app.notion.com/p/40d6547176858194bc18cec7be0a812d) and [Electricity Generation domain brief](https://app.notion.com/p/410654717685812d9babc01e2f053c63). Kickoff: [agent-kickoff-generation.md](agent-kickoff-generation.md).

**Domain 01 question (locked):** How did Britain move from coal-fired electricity to today's generation mix, what does that change actually mean, and what connects power generation to the rest of the country?

**Status:** **complete** (2026-11-09) — Gates 1–4; Gate 4 re-check cleared body-note drift. Audit: [gate4-audit-generation.md](gate4-audit-generation.md) – prior QA `data/qa/qa_energy_domain01_gate4_2026-11-06.md`.  
**Updated:** 2026-11-09  
**Orchestrator:** this chat  
**Rule:** Notion Gate 2 = named flagship + Ready evidence + one journey — not a recycled line-chart shell. Gate 1 composition studies required before locking UI.

1. **Done — Domain 01–10 Gate 2** – deepen wave complete
2. **Done — Gate 3 tranche A** – stations Ready – gas Dissected Bill layers (2.3.4)
3. **Done — G3B-00 source discovery** – `data/energy/gate3-source-discovery/`
4. **Done — Gate 3 gated** – Ofgem+CPIH Ready – NSTA licence – DNO Blocked note
5. **Done — Gate 3 tranche B** – Imports – IoP/BRES – REPD/TEC/5.10 – NSTA spatial — all Ready
6. **Done — UI / UX pass** – Generation history + map (Housing pan/zoom; Notes/Data grammar)
7. **Done — Gate 4** – Domains 01–07 structural audits closed 2026-11-09 (national DNO Blocked; SSEN pilot = N06)
8. **Done — Station atlas wave 2** – Regions (mapped GW ranks) + Openings & closures (DESNZ List of Electricity Generators decades) on `/energy?domain=generation&view=atlas` (`atlas=regions|openings`); live points carry region / operational / commission years; historical register experimental (Notes caveat) — no invented joins to live sites; map foot instruction strip removed

### E01 — Gate 1 evidence + fuel taxonomy
- Owner: Energy + Orchestrator
- Status: done
- Output: kickoff taxonomy + annual grain; `web/src/brand/energy/fuels.ts`
- Notes: aggregates excluded; stack history uses five groups

### E02 — Gate 2 Changing Current (first explorer)
- Owner: Orchestrator (UI) + Energy (series already Ready)
- Status: done
- Inputs: `electricity-generation-by-source`; `Explorer` / `SectorPage`; brand charts
- Output: `/energy?domain=generation` – Changing Current – Compare – Data – Share/Absolute – two-year compare – URL state – Follow-this-fuel – a11y
- Notes: locked Notion question in `sector-pages.ts`; Housing Notes/Coverage/stageTitle pattern applied

### E03 — Gate 3 capacity / atlas / short-interval
- Owner: Energy + Orchestrator (+ Validation)
- Status: done
- Inputs: DUKES 5.12.C; NESO year mix; REPD operational
- Output: Capacity – Year – Renewables atlas all live and Ready
- Notes: see E03a–c

### E03a — Validation QA capacity (Gate 3)
- Owner: Validation
- Status: done
- Output: `data/qa/qa_report_electricity_capacity_2026-11-06.md`

### E03b — A Year in Power (NESO half-hourly, GB)
- Owner: Energy + Orchestrator
- Status: done
- Output: `gb-generation-mix-half-hourly`; `/energy?domain=generation&view=year`
- Notes: QA 6/6; Notion Ready

### E03c — Renewables atlas (REPD, honest coverage)
- Owner: Energy + Orchestrator + Validation
- Status: done
- Output: `renewable-energy-planning-operational`; `/energy?domain=generation&view=atlas`
- Notes: QA 9/9; Notion [Ready](https://app.notion.com/p/41065471768581eaa19fc687e6b766f7)

### E03d — Station atlas polish (OSGB points – fossil/nuclear – coal extras)
- Owner: Energy (+ Validation for Ready)
- Status: done (ingest); Validation pending for `uk-power-stations-dukes`
- Output: `energy.geo.osgb`; REPD `atlas.json` points; `uk-power-stations-dukes`; `StationPointMap`; coal reading “From peak to zero” + closure milestones
- Notes: `/energy?domain=generation&view=atlas` — family filter; NI DUKES sites listed not plotted; QA draft `data/qa/qa_uk_power_stations_dukes_2026-11-06.md`

### E04 — Gate 4 structural + editorial audit
- Owner: Orchestrator + Validation
- Status: done (re-check 2026-11-09)
- Output: `data/qa/qa_energy_domain01_gate4_2026-11-06.md` (13/13 pass) – [gate4-audit-generation.md](gate4-audit-generation.md)
- Notes: 2026-11-09 moved remaining atlas/year body method notes into Notes foot

### Review — Energy Domain 01 (complete)
- **Shipped:** Gates 1–4; Station atlas (REPD + DUKES 5.11); six explorer views
- **Blocked:** none for stations ingest — Validation QA **pass** 2026-11-07 (`qa_report_uk_power_stations_dukes_2026-11-07.md`) → Ready
- **Next:** Domains 07+ when Orchestrator schedules (01–06 Gate 4 closed)

---

## Energy & Industry – Domain 02 Energy Consumption – 2026-11-06

Follow [Energy Consumption](https://app.notion.com/p/410654717685812499c8ca3a99f1b9c2). Kickoff: [agent-kickoff-consumption.md](agent-kickoff-consumption.md).

**Domain 02 question (locked):** Who uses Britain's energy, for what purposes, where does it go, and how has this changed over time?

**Status:** **complete** (2026-11-07) — intensity + cutaway closed; Domain 03 Prices unblocked.

### C01 — Gate 1 evidence + Metabolism visual language
- Owner: Energy + Orchestrator
- Status: done
- Inputs: ECUK 2026 (C/U/W/P/I); catalogue XLSX; `industrial-energy-consumption` Ready
- Output: `data/energy/energy-consumption-ecuk/` (five XLSX + methodology PDF, `source_register.csv`, `GATE1_TAXONOMY.md`, `GATE1_METABOLISM.md`)
- Notes: Flagship choice = stacked composition + W1 strip. C1 2025 all-final total 127 688.54 ktoe. Subnational still separate product.

### C02 — Gate 2 national final consumption + Metabolism spine
- Owner: Energy → Validation → Orchestrator (UI)
- Status: done
- Inputs: C01 pin
- Output: `final-energy-consumption-by-sector` (2912 obs); `primary-energy-flow-allocation` (336 obs); `/energy?domain=consumption`
- QA: `data/qa/qa_report_energy_consumption_c1_w1_2026-11-06.md` — 15 pass / 1 warn
- Registry: [Final energy consumption by sector](https://app.notion.com/p/4106547176858136bf03d3c05acc909b) – [Primary energy flow allocation](https://app.notion.com/p/41065471768581d18928cb6afe8cc5e1) Ready
- Notes: 2025 all-final Total 127 688.54 ktoe; Industry 616/616 matches Ready industrial series

### C03 — Gate 3 partial (ingest + first UI)
- Owner: Orchestrator (UI) + Energy (new pins)
- Status: done (partial vs Notion §3)
- Output: useful toggle; Follow electricity; U3 end-use; subnational regions
- Notes: Declared “done” too early — remaining gaps are C04–C08

### C04 — The Changing Appetite (Notion §3B)
- Owner: Orchestrator
- Status: done
- Inputs: `final-energy-consumption-by-sector`
- Output: view `appetite` — Absolute / Share / Index; Then/Now two-year compare; URL `compare` / `base`
- Notes: Demand narrative distinct from Generation; no causal fuel-substitution claims

### C05 — The Useful Energy Experiment (Notion §3D)
- Owner: Energy + Orchestrator
- Status: done (published path); user-scenario recalculation deferred
- Inputs: W1 useful/rejected; `curated/assumed_efficiencies.json` from Assumed Efficiencies sheet
- Output: view `useful` — modelled bands + coefficients table; no national efficiency score
- Notes: User scenarios withheld until labelled as non-DESNZ

### C06 — Energy Geography depth (Notion §3C)
- Owner: Energy + People + Validation
- Status: done (totals + intensity); UI polish 2026-11-07 — shared `RegionMap` + search/click
- Inputs: `subnational-final-consumption` + `authorities.json` + People `subnational-population-estimate` + brand `RegionMap` (`web/src/brand/map/`)
- Output: Measure Total | Per resident; map + clickable nation/region ranks (Housing `geoSplit`); LA SearchControl + clickable top-20 / match ranks; place drill-down
- Notes: Denominator mid-year ONS; regions fall back to mid-2024; Barnsley/Sheffield April-2025 codes unmatched (warn); StationPointMap stays generation-specific

### C07 — Inside Britain's Energy Use depth (Notion §3A)
- Owner: Orchestrator + Energy
- Status: done
- Output: purpose-drawn `energyCutaway` plate (`l-16-energy-cutaway.png`) + chips; U3; U1 cross-sector Ready

### C08 — Follow journeys + Gate 4 audit
- Owner: Orchestrator + Validation
- Status: done; re-audit note 2026-11-07
- Output: `data/qa/qa_energy_domain02_gate4_2026-11-06.md` + population QA `qa_report_subnational_population_estimate_2026-11-07.md`

### Review — Energy Domain 02
- **Shipped:** Metabolism – Appetite – end-use (U3+U1 + cutaway plate) – geography (map+LA+intensity) – Useful Experiment – Follow 1–4 – Data
- **Blocked:** none for Domain 02 product gaps
- **Next:** Domain 03 Prices Gate 2 (done below)

---

## Energy & Industry – Domain 03 Energy Prices & Costs – 2026-11-07

Follow [Energy Prices & Costs](https://app.notion.com/p/41065471768581b6a1f2c431166de362). Kickoff: [agent-kickoff-prices.md](agent-kickoff-prices.md).

**Domain 03 question (locked):** What does energy really cost British households and industries, how has that changed, and what is being compared?

**Status:** **complete** (2026-11-09; UI empty-state polish 2026-11-10) — Gates 1–4. Flagship Dissected Bill + Afford – Shock – Geography – Wholesale. Gate 4: [gate4-audit-prices.md](gate4-audit-prices.md). Earnings / MPP cloud packs still backlog for Afford & Wholesale charts.

### P01 — Gate 1 + domestic bills ingest + QA
- Owner: Energy → Validation
- Status: done
- Output: `domestic-electricity-bills` Ready; reuse `industrial-electricity-prices`; Gate 1 under `data/energy/energy-prices/`
- QA: `data/qa/qa_report_domestic_electricity_bills_2026-11-07.md` — 9 pass / 1 warn

### P02 — Gate 2 UI vertical slice (thin)
- Owner: Orchestrator (UI)
- Status: done (superseded by P04 for flagship encoding)
- Inputs: Ready `domestic-electricity-bills` + `industrial-electricity-prices`
- Output: `/energy?domain=prices` – views `bill` – `economies` – `data`

### P03 — QEP 2.2.4 unit + standing ingest + QA
- Owner: Energy → Validation
- Status: done
- Output: `domestic-electricity-unit-standing` (2048 obs); connector `domestic_electricity_unit_standing.py`
- QA: `data/qa/qa_report_domestic_electricity_unit_standing_2026-11-07.md` — 9 pass / 1 warn → Notion **Ready** ([Validation](ad3fed92-0bf0-4340-befa-7f708775f268))
- Notes: reconstruction `fixed + unit×3400` exact vs Ready 2.2.1 Overall/All 2014–2025; Orchestrator receipt UI used this as trusted layers after Ready

### P04 — Dissected Bill receipt rebuild (Study C)
- Owner: Orchestrator (UI)
- Status: done
- Inputs: Ready bills + unit/standing; `GATE1_COMPOSITION.md` Study C
- Output: engraved receipt (unit × kWh + fixed + official total) – historical dial – exact table – Tariff·All gates layers
- Files: `PricesCanvas.tsx` – receipt CSS in `generation.module.css` – `loadPrices().layers` – `sector-pages.ts`
- Notes: Fixed/Variable do not invent layers from aggregate 2.2.4 / 2.3.4; gas layers shipped Gate 3 tranche A

### P05 — Gate 3 UI: Ofgem + CPIH + Cost Shock + Regional
- Owner: Orchestrator (UI) – data already Ready (Ofgem, CPIH, QEP layers)
- Status: done (2026-11-07)
- Inputs: `ofgem-default-tariff-cap` – `cpih-index` (Economy) – unit/standing regions
- Output: `/energy?domain=prices` – `bill_measure=cash|real` – Ofgem pin panel – views `shock` – `regions` – Data links
- Files: `PricesCanvas.tsx` – `prices-model.ts` – `load.ts` – `citations.ts` – `sector-pages.ts`
- Notes: Real pounds = Exchange CPIH restate (labelled). Regional = DESNZ PES/LDZ reconstruct, not Ofgem Annex 9 regions. Ofgem pin is recent periods only.

### P06 — Dissected Bill receipt UX (hover detail)
- Owner: Orchestrator (UI)
- Status: done (2026-11-07)
- Inputs: P04/P05 Study C receipt
- Output: receipt lines no longer navigate away; hover/focus detail pane under £ strips with Open catalogue record; bill controls Fuel·Year·Region·Payment·Use·Compare; Data tab removed (Notes View data); one typical-bill TimeChart; HTML figures table removed
- Files: `BillReceipt.tsx` – `billReceipt.module.css` – `PricesCanvas.tsx` – `docs/agent-kickoff-prices.md`

### P07 — Gate 4 structural audit + fixes
- Owner: Orchestrator
- Status: done (2026-11-09)
- Output: [gate4-audit-prices.md](gate4-audit-prices.md)
- Notes: Wholesale Notes P0; Geography copy; Reset `capPeriod`; tariff leak; EmptyStage; jargon

### Review — Energy Domain 03 (complete)
- **Shipped:** Study C Dissected Bill; Afford; Shock; Geography; Wholesale; gas bill total; Follow → Consumption
- **Shipped (P05–P07):** Ofgem + CPIH + Gate 4 fixes
- **Blocked:** none for Gate 4 close
- **Backlog (not Gate 4):** Annex 9 map restore; editorial essay; optional Economy 7 unit/standing layers
- **Next:** Domains 07+ when scheduled

---

## Energy & Industry – Domain 04 Oil, Gas & Fossil Fuels – 2026-11-07

Follow [Oil, Gas & Fossil Fuels](https://app.notion.com/p/410654717685815db976d589af8be69f). Kickoff: [agent-kickoff-fossils.md](agent-kickoff-fossils.md).

**Domain 04 question (locked):** Where did Britain's fossil fuels come from, what was extracted, and how did domestic production change?

**Status:** **complete** (2026-11-09) — Gates 1–4. North Sea – Extraction – Gap – Reserves – Data. Gate 4: [gate4-audit-fossils.md](gate4-audit-fossils.md).

### F01 — Gate 1 taxonomy + crude ingest + QA
- Owner: Energy → Validation
- Status: done
- Output: `crude-oil-production` Ready; reuse gas + primary; Gate 1 under `data/energy/oil-gas-fossil-fuels/`

### F02 — Thin Gate 2 UI
- Owner: Orchestrator
- Status: done (superseded by F04 / F05)
- Output: `/energy?domain=fossil` – extraction – fuels – data

### F03 — Gate 1 composition (flagship honesty)
- Owner: Orchestrator
- Status: done
- Output: `GATE1_COMPOSITION.md` — Study C interim superseded by F05 NSTA atlas

### F04 — Extraction Century ledger rebuild (Study C)
- Owner: Orchestrator (UI)
- Status: done
- Output: ledger (crude Mt – gas GWh – **historical coal Mt**) – peak plate – dial – exact table

### F05 — North Sea Time Machine + supporting Gate 3
- Owner: Energy (ingest) + Orchestrator (UI) + Validation
- Status: done
- Inputs: Ready `nsta-ukcs-fields` / licences; new `nsta-field-production` (PPRS); new `uk-oil-gas-reserves`
- Output: `/energy?domain=fossil` views — `northsea` – `extraction` – `gap` – `reserves` – `fuels` – `data` (legacy `view=closures` redirects to `northsea&status=ceased&scale=field`)
- QA: `data/qa/qa_report_nsta_field_production_2026-11-07.md` – `qa_report_uk_oil_gas_reserves_2026-11-07.md` — **pass**
- Notes: Field centroids + PPRS annual by field; national DESNZ totals never summed from incomplete maps. Ceased-field register lives inside North Sea (Status = ceased) — NSTA fields only, not coal mines / BGS. Reserves glossary uses historic 1P/2P/3P/2C.

### F06 — Gate 4 structural audit + fixes
- Owner: Orchestrator
- Status: done (2026-11-09)
- Output: [gate4-audit-fossils.md](gate4-audit-fossils.md)
- Notes: leaders defaults; FigureStrip Selected-field only on Field scale; chart-reference token

### Review — Energy Domain 04 (complete)
- **Shipped:** North Sea atlas + extraction – gap – reserves – Data; coal Mt; PPRS; Closure Register in Status = ceased; Gap Follow → Imports Resilience
- **Blocked:** none for Gate 4 close
- **Backlog (not Gate 4):** BGS coalfields; NSTA wells/NDR; DUKES F.1 NGL; editorial essay
- **Unit lock:** Mt – bcm – Mtoe – % labelled separately; Fossils gas bcm is display-only (Imports gas stays GWh)
- **Next:** Domains 07+ when scheduled

---

## Energy & Industry – Domain 05 Energy Imports & Security – 2026-11-07

Follow [Energy Imports & Security](https://app.notion.com/p/410654717685813f8062c65191f6c0bb). Kickoff: [agent-kickoff-imports.md](agent-kickoff-imports.md).

**Domain 05 question (locked):** Where does Britain's imported energy enter the system, how has reliance changed, and what does resilience actually mean?

**Status:** **complete** (2026-11-09) — Gates 1–4. Lifelines – Resilience – Shock – Connectors – trade – Data. Dial retired. Gate 4: [gate4-audit-imports.md](gate4-audit-imports.md).

### I01 — Gate 1 gap + dependency ingest + QA
- Owner: Energy → Validation
- Status: done
- Output: `energy-import-dependency` Ready; reuse `energy-imports-and-exports`

### I02 — Thin Gate 2 UI
- Owner: Orchestrator
- Status: done (superseded by I04 / I05)
- Output: `/energy?domain=imports` – dependency – trade – data

### I03 — Gate 1 composition
- Owner: Orchestrator
- Status: done
- Output: `data/energy/energy-imports-security/GATE1_COMPOSITION.md` — Study D locked flagship; Study C supporting
- Notes: Partner/terminal series Ready after G3B; Study B (fake map) remains rejected

### I04 — Dependency ledger + Connectors rebuild (Study C)
- Owner: Orchestrator (UI)
- Status: done (Dial tab retired 2026-11-08 — pairing folded into Resilience)
- Output: Britain's Connectors – gross trade; former Dial honesty strip on Resilience
- Files: `ImportsCanvas.tsx` – `imports-model.ts` – `loadImports().interconnectors` – `sector-pages.ts`

### I05 — Lifelines Map flagship (Study D)
- Owner: Orchestrator (UI)
- Status: done (choropleth upgrade 2026-11-08)
- Inputs: Ready `oil-imports-by-country` – `gas-trade-by-partner` – `lng-imports-by-terminal` (G3V-B1)
- Output: `/energy?domain=imports` default `view=lifelines` – Oil/Gas `WorldChoropleth` – top-10 / `list=all` RankBars – partner history TimeChart – LNG RankBars-only
- Files: `ImportsCanvas.tsx` – `imports-model.ts` – `partner-geo.ts` – `web/src/brand/map/WorldChoropleth.tsx` – `world-countries-display.json` – `loadImports()` – `citations.ts` – `GATE1_COMPOSITION.md`
- Notes: Natural Earth 110m country fills (not Study B routes); unmatched partners RankBars-only; oil kt ≠ gas GWh; gas Net = UK aggregate only; no Lifelines Exact figures echo table

### I06 — Resilience Test (ET 1.3 sibling ratios)
- Owner: Energy (ingest) → Validation → Orchestrator (UI)
- Status: done
- Inputs: same pinned `ET_1.3_SEP_26.xlsx` as import dependency
- Output: Ready `fossil-fuel-dependency` – `low-carbon-energy-share`; `/energy?domain=imports&view=resilience`
- Files: `et13_dependency_sheets.py` – `fossil_fuel_dependency.py` – `low_carbon_energy_share.py` – QA 2026-11-08 – `ImportsCanvas` resilience tab
- Notes: three separate ratios; never one security score; storage deferred

### I07 — Shock & Response (editorial event cards)
- Owner: Orchestrator (UI + editorial seed)
- Status: done (Decision Ledger body 2026-11-08)
- Inputs: Ready interconnectors – gas partners – operator / DESNZ / National Grid / Statnett pins
- Output: `shock-events.json` (4 cards) – `/energy?domain=imports&view=shock&event=` – brand `DecisionLedger` + context TimeChart
- Files: `ImportsCanvas.tsx` – `imports-shock-events.ts` – `citations.ts` – `EnergyCanvas.tsx` (`?event=` retained on imports)
- Notes: chart = context only; France–UK aggregate ≠ IFA alone; GWh ≠ MW; no parallel event HTML card

### I08 — Interconnector capacity MW (NESO register)
- Owner: Energy → Validation → Orchestrator (UI)
- Status: done
- Inputs: NESO Interconnector Register CKAN `64f7908f-…` pin 2026-11-08
- Output: Ready `electricity-interconnector-capacity`; Connectors view Built MW RankBars + table
- Files: `neso_interconnector_register.py` – package under `data/energy/electricity-interconnector-capacity/` – QA 2026-11-08 – `ImportsCanvas` / `loadImports` / `imports-model`
- Notes: import-side firm TEC; GWh ≠ MW; GB ≠ UK; Moyle restrictions noted

### I09 — Natural gas storage (DUKES 4.4a)
- Owner: Energy → Validation → Orchestrator (UI)
- Status: done
- Inputs: DUKES_4.4.xlsx pin 2026-11-08
- Output: Ready `natural-gas-storage`; Resilience Test stock + capacity GWh chart
- Files: `natural_gas_storage.py` – package – QA 2026-11-08 – `ImportsCanvas` resilience panels
- Notes: 2016 series break labelled; never one security score; 4.4b sites deferred

### I10 — Gate 4 structural audit + fixes
- Owner: Orchestrator
- Status: done (2026-11-09)
- Output: [gate4-audit-imports.md](gate4-audit-imports.md)
- Notes: Data body note removed; plain table titles; quarterly period labels

### Review — Energy Domain 05 (complete)
- **Shipped:** Lifelines – Resilience – Shock (Decision Ledger) – Connectors – trade – Data. Dial retired. Gate 4 closed.
- **Blocked:** none for Gate 4 close
- **Backlog (not Gate 4):** optional 4.4b sites; LNG map pins (RankBars until Ready); Study B fake routes stay rejected
- **Honesty:** country choropleth + named LNG terminals — not shipping arrows; Resilience ≠ single score; events ≠ causes; MW ≠ GWh; publisher-native units never on one unmarked axis
- **Cross-domain:** Fossils Gap Follow → Imports Resilience; full dependency chart only on Resilience
- **Next:** Domains 07+ when scheduled

---

## Energy & Industry – Domain 06 Renewables & Nuclear – 2026-11-07

Follow [Renewables & Nuclear](https://app.notion.com/p/4106547176858123a229f9dbcb1a93e7). Kickoff: [agent-kickoff-renewables.md](agent-kickoff-renewables.md).

**Domain 06 question (locked):** How much low-carbon electricity is installed, generated and planned, and where is the new energy landscape taking shape?

**Status:** Gate 4 **passed with fixes** (2026-11-08) — Field Guide – Pipeline – Buildout (+ EventRail) – journeys. Audit: [gate4-audit-renewables.md](gate4-audit-renewables.md).

### R01 — Gate 1 inventory + load factors ingest + QA
- Owner: Energy → Validation
- Status: done
- Output: `renewable-electricity-load-factors` Ready; reuse capacity + generation + REPD atlas

### R02 — Gate 1 composition
- Owner: Orchestrator
- Status: done
- Output: `data/energy/renewables-nuclear/GATE1_COMPOSITION.md` — Study C locked interim

### R03 — Capacity ≠ Output field card (Study C)
- Owner: Orchestrator (UI)
- Status: done
- Output: `/energy?domain=low-carbon` – tech selector – MW/TWh/% ledger – dial – table – Follow → Generation atlas
- Files: `RenewablesCanvas.tsx` – `renewables-model.ts` – `loadRenewables()` – Energy wiring – `sector-pages.ts`
- Notes: Nuclear capacity+generation only; load factor n/a; no REPD fork

### R04 — Gate 3 UI – Pipeline + nuclear LF
- Owner: Orchestrator (UI)
- Status: done
- Inputs: Ready `renewable-energy-planning-pipeline` – `plant-load-factors` (G3B / G3V-B3)
- Output: `/energy?domain=low-carbon&view=pipeline` – Capacity ≠ Output nuclear % from DUKES 5.10 – Data archive for both
- Files: `RenewablesCanvas.tsx` – `renewables-model.ts` – `loadRenewables()` – citations
- Notes: Active vs not-proceeding lanes; Operational still on Generation atlas

### R05 — Gate 3 UI – Field Guide + Buildout + journeys
- Owner: Orchestrator (UI)
- Status: done
- Output: default `view=guide` specimens – Buildout chronology – Observatory journey links
- Files: `RenewablesFieldGuide.tsx` – `ENERGY_TECH_PLATES` – `e-*.png` – `energy-tech-types.py`
- Notes: Plate area is never MW; Built/Generating/Running measure control

### R06 — Gate 4 structural audit + fixes
- Owner: Orchestrator (UI)
- Status: done
- Output: `docs/gate4-audit-renewables.md`
- Fixes: capacity-led year default; ExactRegister on Capacity; drop field-card body method note; Buildout EventRail from Ready industrial-policy events; journey note cleanup
- Notes: Narrow viewport live pass residual P2 only

### Review — Energy Domain 06
- **Shipped:** Field Guide – Capacity ≠ Output – Pipeline – Buildout (EventRail context) – Data – journeys – Gate 4
- **Still open:** optional mobile screenshot pass; no invented causal arrows on Buildout
- **Next sector deepen:** Domain 07 Networks (done below)

---

## Energy & Industry – Domain 07 Power Networks – 2026-11-07

Follow [Power Networks](https://app.notion.com/p/410654717685813e95fde77447f38ad5). Kickoff: [agent-kickoff-networks.md](agent-kickoff-networks.md).

**Domain 07 question (locked):** How does power move across Britain, where are the constraints and how is the network being changed?

**Status:** Gates 1–4 + SSEN Invisible Grid pilot shipped (2026-11-09). Gate 4: [gate4-audit-networks.md](gate4-audit-networks.md). **N07 held** — NGET/Connections 360 pending operator email; national DNO still Blocked.

### N01 — Gate 1 inventory + ET 5.6 ingest + QA
- Owner: Energy → Validation
- Status: done
- Output: `electricity-interconnector-flows` Ready; reuse GB half-hourly Imports fuel

### N02 — Gate 1 composition
- Owner: Orchestrator
- Status: done
- Output: `data/energy/power-networks/GATE1_COMPOSITION.md` — Study C locked interim

### N03 — Border anatomy + After Dark lite (Study C)
- Owner: Orchestrator (UI)
- Status: done
- Output: `/energy?domain=networks` – Border ledger – dial – corridor table – GB Imports fuel – Follow a megawatt strip
- Files: `NetworksCanvas.tsx` – `networks-model.ts` – `loadNetworks()` – Energy wiring – `sector-pages.ts`
- Notes: no invented map; GB ≠ UK labelled; same ET 5.6 as Imports Connectors (link, no fork)

### N04 — Connections Queue + cable capacity MW
- Owner: Orchestrator (UI) – Energy (Ready series already in)
- Status: done
- Output: `&view=queue` (NESO TEC RankBars + largest lines) – `&view=capacity` (built import TEC MW RankBars)
- Series: `transmission-entry-capacity-register` – `electricity-interconnector-capacity` (link Imports Connectors — no fork)
- Cloud: capacity loaded to Postgres 2026-11-09 (`load_ready --only electricity-interconnector-capacity`)

### N05 — Gate 4 structural audit + fixes
- Owner: Orchestrator
- Status: done
- Output: [gate4-audit-networks.md](gate4-audit-networks.md)
- Fixes: pack defaults – empty Capacity ControlRow – sector series list – cloud load for capacity

### N06 — SSEN DNO topology pilot (Invisible Grid Layer 1)
- Owner: Energy → Validation → Orchestrator (UI)
- Status: done
- Inputs: Operator drop pin `raw/2026-11-09/` under `data/energy/ssen-dno-pilot/`
- Output: `ssen-distribution-network-atlas`; connector `ssen_dno_pilot.py`; lean atlas 4 649 substations + 14 412 EHV/EHV+ lines; packs `energy.ssen-dno-atlas` / `energy.ssen-dno-spatial-meta`
- Registry: [SSEN distribution network atlas](https://app.notion.com/p/4136547176858141b066ff8d9b836ca9) – mark **Ready** (Notion write needs your approval)
- Cloud: raw + atlas in `bx-data-archive`; counts in Postgres (`load_ready` 2026-11-09)
- QA: `data/qa/qa_report_ssen_distribution_network_atlas_2026-11-09.md` — Pass 8 / Fail 0
- UI: `/energy?domain=networks&view=grid` – `NetworkTopologyMap` – Area / Layer / Lines controls
- Honesty: SEPD+SHEPD only; overhead only; not spare capacity; HV 11 kV in raw archive only
- Backlog: optional SSEN licence-area boundaries; further open DNO pilots when supplied
- **Held (N07):** NGET/TO circuit GIS – Connections 360 — no clean public reuse; product owner emailing operators

### N07 — NGET / TO circuit GIS + Connections 360
- Owner: Orchestrator (licence) → Energy (ingest if cleared)
- Status: blocked / held
- Notes: Public NGET route-map terms forbid commercial use. Connections 360 is not a drop-in open national topology. Resume only after written licence clearance from operator email.
- Notion: [Cross-sector backlog BX-BACK-004](https://app.notion.com/p/41465471768581a5bef6d539d77dad53) — national / transmission network maps (2026-11-10)

### Review — Energy Domain 07 (Study C + Queue + Capacity + SSEN pilot)
- **Shipped:** Border – Queue – Capacity – Invisible Grid SSEN pilot – After Dark lite – Data – Gate 4
- **Shipped (N06):** Validation Ready path + Networks map tab
- **Held:** NGET/TO GIS – Connections 360 (email outreach — N07)
- **Blocked for national Invisible Grid:** multi-DNO GIS; spare capacity; thermal £
- **Parked (2026-11-10):** no further Networks UI until public/cleared layers — resume on N07 replies or a named open NESO spine

---

## Energy & Industry – Domain 08 Manufacturing – 2026-11-07

Follow [Manufacturing](https://app.notion.com/p/41065471768581afa032dec7299a7cfb). Kickoff: [agent-kickoff-manufacturing.md](agent-kickoff-manufacturing.md).

**Domain 08 question (locked):** What does Britain manufacture today, how has the composition of output changed, and where does production take place?

**Status:** **deepen wave** (2026-11-10) — M05–M07 Gate 4 closed; M08 Composition + M09 Industry Ledger + Output vs Jobs deepen while owner redesigns Anatomy.

### M01 — Ready trio + productivity
- Owner: Energy → Validation
- Status: done
- Output: output index – GVA share – employment – output-per-hour Ready

### M02 — Thin Gate 2 UI
- Owner: Orchestrator
- Status: done (superseded by M04)

### M03 — Gate 1 composition
- Owner: Orchestrator
- Status: done
- Output: `data/energy/manufacturing/GATE1_COMPOSITION.md` — Study C locked interim

### M04 — Production Anatomy card rebuild (Study C)
- Owner: Orchestrator (UI)
- Status: done
- Output: `/energy?domain=manufacturing` – four-measure ledger – dial measure switch – Output vs Jobs – exact table
- Files: `ManufacturingCanvas.tsx` – `manufacturing-model.ts` – `GATE1_COMPOSITION.md`

### M05 — Subsector Production Anatomy (IoP by division)
- Owner: Orchestrator (UI) – Energy (Ready series already in)
- Status: done (verified 2026-11-10 — 13 subsections ChangeRows; From/Level/Industry dials)
- Inputs: Ready `manufacturing-iop-by-division` (Gate 3 B); national Ready quartet
- Output: `/energy?domain=manufacturing` Anatomy — SIC subsection/division catalogue (ChangeRows of index levels) – branch TimeChart – national section C ledger + dial – Data branch table
- Files: `ManufacturingCanvas.tsx` – `manufacturing-model.ts` – `loadIopByDivision()` – views / citations / sector-pages
- Pack: `energy.manufacturing-iop-annual` → `curated/annual_means.json` (year-means; not the ~34k monthly CSV — that hung SSR)
- Honesty: catalogue compares index change / levels — not industry size or additive shares; never IoP÷jobs

### M06 — Manufacturing Atlas lite (BRES regions)
- Owner: Orchestrator (UI)
- Status: done (2026-11-10) — Places tab: RankBars + ChangeRows; Data table
- Inputs: Ready `bres-manufacturing-employee-jobs-by-region`
- Output: `/energy?domain=manufacturing&view=places` — regional employee-jobs ranks / change — not a fake plant map
- Notes: 2024p no NI; employee jobs ≠ JWR7 workforce jobs

### M07 — Gate 4 structural audit
- Owner: Orchestrator
- Status: done (2026-11-10)
- Output: `docs/gate4-audit-manufacturing.md` — Ready

### M08 — Industrial Composition
- Owner: Orchestrator (UI)
- Status: **removed** (2026-11-10) — content already on Output vs Jobs / Places; misleading name

### M09 — Industry Ledger (SIC specimens)
- Owner: Orchestrator (UI)
- Status: **removed** (2026-11-10) — duplicated Anatomy volume change in a form the site does not use

### M10 — Places branch × region (Nomis)
- Owner: Energy + Orchestrator (UI)
- Status: done (2026-11-10)
- Output: `bres-manufacturing-jobs-by-division-region` (1584 obs) loaded; Places Industry/Branches menus filter Nomis SIC×region
- Honesty: GB only (no NI); Table 4 still used for all-manufacturing; employee jobs ≠ workforce jobs

### Review — Energy Domain 08 (flagship deepen)
- **Tabs (locked):** Anatomy – Output vs Jobs – Places – Data
- **Shipped:** Anatomy; Places (+ Nomis branch×region); Gate 4; Output vs Jobs; Data; Follow anatomy↔places
- **Pack:** `energy.manufacturing-iop-annual` – Nomis division×region curated + Postgres
- **Still deferred:** British Product Ledger (true products/trade); full regional GVA atlas; editorial

---

## Energy & Industry – Domain 09 Jobs & Productivity – 2026-11-07

Follow [Jobs & Productivity](https://app.notion.com/p/4106547176858136acd8c6d6369fa87e). Kickoff: [agent-kickoff-jobs.md](agent-kickoff-jobs.md).

**Domain 09 question (locked):** Where did industrial employment change, how did output per worker or hour change, and who experienced those changes?

**Status:** **complete** (2026-11-10) — Gates 1–4. Landscape – Atlas – Productivity – Data. Gate 4: [gate4-audit-jobs.md](gate4-audit-jobs.md).

### J01 — Ready trio inventory
- Owner: Energy → Validation
- Status: done
- Output: employment – output index – output-per-hour Ready; reuse map under `data/energy/jobs-productivity/`

### J02 — Gate 1 composition
- Owner: Orchestrator
- Status: done
- Output: `data/energy/jobs-productivity/GATE1_COMPOSITION.md` — Study C locked interim; Atlas unlocked when BRES Ready

### J03 — Labour Landscape + Productivity Machine (Study C)
- Owner: Orchestrator (UI)
- Status: done
- Output: `/energy?domain=industrial-work` – jobs/volume/productivity ledger – paired charts – formula panel – Data
- Files: `JobsCanvas.tsx` – `jobs-model.ts` – Energy wiring (reuses Manufacturing pack — no fork)
- Notes: never IoP÷jobs; GB/UK N/A (UK national)

### J04 — Gate 3 Employment Atlas + PRDY deepen
- Owner: Energy → Validation → Orchestrator (UI)
- Status: done (2026-11-10)
- Inputs: Ready BRES region + Nomis division×region (reuse Manufacturing); new `manufacturing-output-per-job` (DJ4P) – `manufacturing-productivity-hours` (DK3V)
- Output: `/energy?domain=industrial-work&view=atlas` – Productivity `measure=hour|job` + hours chart – Data tables
- QA: `data/qa/qa_report_manufacturing_output_per_job_2026-11-10.md` – `qa_report_manufacturing_productivity_hours_2026-11-10.md` — **pass**
- Cloud: both loaded Postgres 2026-11-10

### J05 — Gate 4 structural audit
- Owner: Orchestrator
- Status: done (2026-11-10)
- Output: [gate4-audit-jobs.md](gate4-audit-jobs.md)

### J06 — ASHE manufacturing pay (Pay tab)
- Owner: Energy → Validation → Orchestrator (UI)
- Status: done (2026-11-10)
- Inputs: Owner pin `ashetable42025revised.zip` (Downloads → `data/energy/ashe-manufacturing-earnings/raw/2026-11-10/`)
- Output: Ready `ashe-manufacturing-earnings` (96 obs) – `/energy?domain=industrial-work&view=pay`
- QA: `data/qa/qa_report_ashe_manufacturing_earnings_2026-11-10.md` — **pass**
- Notes: Weekly gross + hourly ex-OT – All + Full-Time – section C + divisions; cash £ only

### Review — Energy Domain 09 (complete)
- **Shipped:** Labour Landscape – Employment Atlas – Productivity Machine (hour/job + hours) – Pay (ASHE) – Data – Gate 4
- **Honesty:** Workforce Jobs ≠ BRES employee jobs; never IoP÷jobs; hours = official DK3V; ASHE median ≠ mean
- **Backlog (not Gate 4):** Industrial Lives (plant openings/closures — owner sourcing); ASHE multi-year / real £; demographics
- **Next:** Domain 10 Gate 3 when scheduled; resume Industrial Lives when register arrives

---

## Energy & Industry – Domain 10 Industrial Policy – 2026-11-07

Follow [Industrial Policy](https://app.notion.com/p/41065471768581dca8fbf13058c8dce5). Kickoff: [agent-kickoff-industrial-policy.md](agent-kickoff-industrial-policy.md).

**Domain 10 question (locked):** Which public decisions, incentives, institutions and investments shaped Britain's energy and industrial trajectory, and what can the evidence actually establish?

**Status:** Gate 2 **shipped** (2026-11-07) — Study C expandable Decision Ledger. Promise Ledger UI shipped 2026-11-10 (verdict panel; scoring still data-blocked — 0/9 pledges meet match rule).

### P01 — Gate 1 inventory + composition
- Owner: Orchestrator
- Status: done
- Output: `data/energy/industrial-policy/` – `GATE1_COMPOSITION.md` Study C locked

### P02 — Events seed (shared `policy_event` shape)
- Owner: Orchestrator
- Status: done
- Output: `events.json` — six checked records (5 Acts + Modern Industrial Strategy programme); topics extended in `britain_exchange.policy_event`
- Notes: Assent dates from legislation.gov.uk introductory text; commencement mostly unpinned (honest)

### P03 — Decision Ledger UI (Study C)
- Owner: Orchestrator (UI)
- Status: done
- Output: `/energy?domain=policy` – large electric titles – expand/collapse dossiers – exact table – `?event=`
- Files: `PolicyCanvas.tsx` – `policy-events.ts` – `policy.module.css` – Energy wiring
- Notes: **No tabs.** Linked Ready series are context journeys only — never causal.

### Review — Energy Domain 10 (Gate 2)
- **Shipped:** Decision Ledger accordion; six seeded decisions; typed relationships; Follow links into Generation / Networks / Jobs / Manufacturing
- **Commencement pins (2026-11-10):** principal dates for 1989 / 2000 / 2008 / 2023 Acts (not every SI); Register figure uses en-GB date format
- **Blocked / Gate 3:** Promise vs Outcome; exhaustive commencement SI catalogue; business-investment spark; Counterfactual Desk
- **Next:** Sector Gate 3 polish (tranche A below)

---

## Energy & Industry – Gate 3 tranche A – 2026-11-07

**Goal:** Close Validation backlog that already has evidence; deepen Prices Dissected Bill for gas. Spatial true flagships stay parked.

### G3A-01 — Validation `uk-power-stations-dukes`
- Owner: Validation
- Status: done
- Output: `data/qa/qa_report_uk_power_stations_dukes_2026-11-07.md` — **pass** → Ready
- Notes: SHA match; 74 stations / 68 plotted; NI skipped; complements REPD

### G3A-02 — Ingest QEP 2.3.4 gas unit + standing
- Owner: Energy
- Status: done
- Output: `domestic-gas-unit-standing` – connector `domestic_gas_unit_standing` – 1 920 obs
- QA: `data/qa/qa_report_domestic_gas_unit_standing_2026-11-07.md` — **pass** (UK Overall 2023 reconstruct = 2.3.1 bill)

### G3A-03 — Prices UI gas layers
- Owner: Orchestrator (UI)
- Status: done
- Output: `/energy?domain=prices&bill_fuel=gas` – receipt layers from 2.3.4 + total 2.3.1
- Files: `prices-model.ts` – `load.ts` – `PricesCanvas.tsx`

### Review — Gate 3 tranche A
- **Shipped:** Stations Ready; gas Dissected Bill layers
- **Still open Gate 3:** Field Guide / BRES / subsector IoP / Imports (tranche B); Ofgem+CPIH Validation; NSTA spatial ingest
- **Next:** Gate 3 tranche B — **locked order below** (sources in `data/energy/gate3-source-discovery/`)

### G3B-00 — Source discovery (parked Gate 3)
- Owner: Energy (research subagent)
- Status: done
- Output: `data/energy/gate3-source-discovery/README.md` + `source_register.csv`; patches to domain source registers
- Notes: discovery only — no ingest. Top ready: DUKES 3.7/4.5/4.6 – IoP DIOP subsectors – REPD full + DUKES 5.10. Gated wave closed separately (G3G).

### G3G-01 — Ofgem default-tariff cap pin archive
- Owner: Energy
- Status: done (ingest; Validation pending — **not Ready**)
- Output: `data/energy/ofgem-default-tariff-cap/` – `energy.connectors.ofgem_default_tariff_cap` – 4 periods × 3 measures (12 obs)
- Notes: GB only (K03000001); Annex 9 GB average inc VAT Other Payment Method; dual-fuel Oct–Dec 2026 = £1,723.36

### G3G-02 — NSTA open-data licence
- Owner: Orchestrator / Energy
- Status: done (unlocked)
- Output: `data/energy/oil-gas-fossil-fuels/licence/` (PDF pin + README)
- Notes: NSTA User Agreement — required attribution. Spatial ingest may proceed.

### G3G-03 — Economy CPIH L522
- Owner: Economy
- Status: done (ingest; Validation pending)
- Output: `data/economy/cpih-index/` – `economy.connectors.cpih_index` – 465 months – 2026-09 = 144.0
- Notes: Energy real-terms must **link** this id — never fork under `data/energy/`

### G3G-04 — National DNO topology
- Owner: Orchestrator
- Status: blocked nationally; **SSEN pilot open** (see N06)
- Output: `data/energy/power-networks/DNO_TOPOLOGY_BLOCKED.md` (updated 2026-11-09)
- Notes: National multi-DNO still Blocked. SSEN SEPD+SHEPD pilot ingesting under `ssen-distribution-network-atlas`.

### G3B — Locked order (in progress 2026-11-07)
1. **Imports Lifelines** — DUKES 3.7 + 4.5a + 4.6 — Owner: Energy – Status: done (**Ready**)
   - `oil-imports-by-country` (896) – `lng-imports-by-terminal` (130) – `gas-trade-by-partner` (464)
   - 4.5b capacity deferred; no invented landfalls
2. **Manufacturing / Jobs atlas spine** — IoP DIOP + BRES Table 4 — Owner: Energy – Status: done (**Ready**)
   - `manufacturing-iop-by-division` (33 984; K22A excluded) – `bres-manufacturing-employee-jobs-by-region` (71; ≠ JWR7; 2024p no NI; 2015–18 deferred)
3. **Field Guide + Networks queue** — REPD non-op + DUKES 5.10 + NESO TEC — Owner: Energy – Status: done (**Ready**)
   - `renewable-energy-planning-pipeline` (142) – `plant-load-factors` (300) – `transmission-entry-capacity-register` (2211)
   - Same REPD pin as operational sibling; DNO still Blocked
4. **NSTA UKCS spatial** — fields/licences (licence cleared) — Owner: Energy – Status: done (**Ready**)
   - `nsta-ukcs-fields` (478 polys WGS84) – `nsta-ukcs-licences` (345 Extant Production offshore, ~41 855 km²)
   - Attribution required; blocks/sub-areas deferred; UKCS offshore only

### G3V-B1 — Validation Imports Lifelines
- Owner: Validation → Orchestrator
- Status: done
- Scope: `oil-imports-by-country` – `lng-imports-by-terminal` – `gas-trade-by-partner`
- Output: three `data/qa/qa_report_*_2026-11-07.md` — all **pass** (soft warns only)
- Notes: Registry → **Ready** for all three

### G3V-B2 — Validation IoP + BRES
- Owner: Validation → Orchestrator
- Status: done
- Scope: `manufacturing-iop-by-division` – `bres-manufacturing-employee-jobs-by-region`
- Output: two `data/qa/qa_report_*_2026-11-07.md` — **pass-with-warns** (no blockers)
- Notes: Registry → **Ready**. IoP: DIOP correction context; BRES: Employment sheet title vs employee-jobs measure.

### G3V-B3 — Validation Field Guide + Networks
- Owner: Validation → Orchestrator
- Status: done
- Scope: `renewable-energy-planning-pipeline` – `plant-load-factors` – `transmission-entry-capacity-register`
- Output: three `data/qa/qa_report_*_2026-11-07.md` — all **pass** (cosmetic warns only)
- Notes: Registry → **Ready** for all three

### G3V-NSTA — Validation NSTA UKCS spatial
- Owner: Validation → Orchestrator
- Status: done
- Scope: `nsta-ukcs-fields` – `nsta-ukcs-licences`
- Output: `data/qa/qa_report_nsta_ukcs_fields_2026-11-07.md` (**pass**) – `data/qa/qa_report_nsta_ukcs_licences_2026-11-07.md` (**pass**, W1 region label)
- Notes: Both registry rows → **Ready**. W1: P534 REGIONS includes secondary “Onshore” while LOCATION=OFFSHORE — map copy caveat only.

### G3V — Validation backlog (gated packages)
- Owner: Validation → Orchestrator
- Status: done
- Scope: `ofgem-default-tariff-cap` – `cpih-index`
- Output: `data/qa/qa_report_ofgem_default_tariff_cap_2026-11-07.md` (warn→fixed) – `data/qa/qa_report_cpih_index_2026-11-07.md` (**pass**)
- Notes: Energy fixed Jul–Sep TDCV footnotes (period-dated `1c` columns). Both registry rows → **Ready**.

### Review — Gate 3 gated
- **Shipped:** Ofgem pin-archive Ready; CPIH Ready; NSTA licence unlock; DNO Blocked doc
- **Needs you only if:** more DNO pilots, or replies from NGET/Connections 360 outreach (N07 held)
- **Tranche B:** B1–B3 + NSTA **Ready** (Validation closed 2026-11-07)
- **Next:** Domains 08+ backlog as scheduled; Domains 01–07 Gate 4 closed; SSEN Invisible Grid pilot = N06
- **Domain 06 (2026-11-08):** Gate 4 passed — Field Guide – Pipeline – Buildout – nuclear DUKES 5.10 LF
- **Domain 07 (2026-11-09):** Gate 4 + SSEN pilot map shipped; **N07 held** pending operator email

---

## Housing & Land – Gate 2 – Domains 01–10 – 2026-11-04

Follow [Housing & Land product scope](https://app.notion.com/p/40d65471768581feaca9f75117f149c0).

**Status (2026-11-10):** **Gate 2 done** for Housing Domains 01–10 — instruments live and open Validation items closed. That is **not** Energy’s Gate 4 structural-audit bar; Housing has **not** run a full Gate 4 sweep per domain.

**Registry catch-up (2026-11-10):** Validation **PASS** on **23** series that were live but missing/stale in Notion — report `data/qa/qa_housing_registry_catchup_23_2026-11-10.md`. Created 14 Ready rows; flipped 9 Sourcing/Ingesting/Validation rows to Ready (EHS core + brownfield + net-additions-by-authority). Still open outside the 23: `local-plan-status` council-page sample; `planning-appeals` formal registry row.

**Polish / backlog (not Gate blockers) — updated 2026-11-10:**

| Domain | Item | Status |
|--------|------|--------|
| 05 Supply | Map atlas / per-1,000 dwellings rates | **Done** — LA AreaMap + `gm=rate` (stock open ÷ Tables 100/109) |
| 06 Land | Labelled gaps (allocations, case apps) | **Verified** — honesty copy live ([domain06-gap-hunt-2026-11-10.md](domain06-gap-hunt-2026-11-10.md)) |
| 09 Ownership | Monthly CCOD/OCOD refresh cadence | **Done** — runbook in [`data/housing/corporate-owned-titles/README.md`](../data/housing/corporate-owned-titles/README.md) (no in-repo cron) |
| 10 Policy | Help to Buy FTB quarterly | **Done** — Release Table 2 in `help-to-buy-equity-loan` (41 quarters; cumulative 328,346) |
| 10 Policy | 1919 / 1947 commencement | **Done** — 1919 by 1793 default; 1947 by s.120(2) + SI 1948/213 |
| 10 Policy | London AHP 2016-23 by year | **Closed as labelled gap** — GLA programme names do not map to MHCLG totals; cumulative London stays on the annual report; do not invent a year path |

1. **Done — Domain 01 (prices):** History – Types – Segments – Transactions – Map – Data.
   - **Review 2026-11-10 (Energy frame):** Data / Transactions as titled panels; ledes moved to Notes feet; empties use `EmptyStage`. History / Types / Segments / Map already used outer place/measure/period controls.
   - **Done (2026-11-15):** Recorded-sales search loaded after Pro upgrade — `price-paid-2025` **992 278** rows in `price_paid_transaction`; `GET /housing/price-paid` live. BX-BACK-001 closed.
2. **Done — Domain 02 (Renting):** Monthly – Map – Change – Index – By size – Table ([brief](https://app.notion.com/p/40e65471768580d6ab18c12c0424c865)).
3. **Done — Domain 03 (Affordability):** [Notion brief](https://app.notion.com/p/40e654717685817cb98bdec53c60b676).
   - **Live:** Budget (BoE IUMBV34 default rate) – Map – Ages – Rent burden – Households – Ratio – Table.
   - **Series:** `ehs-housing-costs-by-age` (Annex Tables 2.7 and 4.4), `ehs-mortgage-by-age` (FA2555), `rent-to-earnings-ratio` (derived), `housing-purchase-affordability`, `mortgage-rate-2yr-fixed` (Economy).
   - **Caveats:** the 2016 ONS age chart is removed. Ages shows the English Housing Survey share of income for ages 16–34 and 65 or over (mortgage, private rent, social rent). Ages 35–64 are unpublished in that release; FA2555 covers mortgagors at finer ages, including 35–64. Rent burden is derived PIPR×AFF1. Purchase affordability uses household disposable income and financial years. Budget deposit stays 10%; the quoted rate is a 75% loan-to-value product and the mismatch is written beside the rate. Map download says year; geography says England and Wales.
   - **Do not fork:** house-price and PIPR rent pipelines.
4. **Done for Gate 2 — Domain 04 (Housing Stock & Tenure):** [Notion brief](https://app.notion.com/p/40e65471768581b39a4ceb6876e88c22).
   - **Live:** Composition (CSV of the three-group denominator, 31 March, and categories) – Dwelling types – Geography (31 March year slider, Table 109) – Vacancy – Second homes – Tenure – Data.
   - **Series:** `dwelling-stock-by-tenure`, `vacant-dwellings` (615), `second-homes` (Council Taxbase Table 4, England, 2021–2025), `dwelling-stock-by-region` (109), `dwelling-stock-by-district` (100), `dwelling-type` (Census TS044 households).
   - **Caveats:** dwellings ≠ households; Table 100 private sector not OO/PR and the district list stays on the latest year; vacancy rate is October Table 615 ÷ 31 March Table 104, same calendar year, Exchange-derived; second homes are not in that rate. Table 4 prints a year (stored as 1 October). The second-homes premium starts in 2025.
   - **QA:** `data/qa/qa_housing_stock_2026_11_04.md` — PASS. `second-homes` Validation PASS 2026-11-10 (`data/qa/qa_report_second-homes_2026-11-10.md`) — England 2025 total 267,894; identity none+discount+premium.
5. **Done — Domain 05 (Construction & Supply):** [Notion brief](https://app.notion.com/p/40e65471768581ffb44ef707f8ccf483). Kickoff: [agent-kickoff-supply.md](agent-kickoff-supply.md).
   - **Live:** Supply (Machine) – Pipeline – Geography – Who builds – Data.
   - **Series:** `net-additional-dwellings`, `net-additions-by-authority`, `housing-starts`, `housing-completions` (tenure), `affordable-housing-supply`, `planning-decisions-granted`.
   - **QA:** `data/qa/qa_housing_supply_net_additions_2026_11_04.md`, `data/qa/qa_housing_supply_affordable_2026_11_04.md`.
   - **Polish 2026-11-10:** Geography LA AreaMap + per-1,000 dwellings (`gm=rate`, stock open from Tables 100/109). Still later: Table 123, delivery vs targets, devolved nations.
6. **Done — Domain 06 Planning & Land:** [Notion brief](https://app.notion.com/p/40e65471768581f6bdacec2e38c31367). Kickoff: [agent-kickoff-land.md](agent-kickoff-land.md).
   - **Views (Notion):** Land Explorer – Development Sites – Planning Decisions – Historical Change – Data.
   - **Live:** Land Explorer — publisher FeatureServers + EA flood + Storage CSV dumps (brownfield / Article 4 / TPO). Development Sites — brownfield inventory. Planning Decisions — P120 Decision Machine + Inspectorate appeals (`pm=appeals`). Historical change — Green Belt hectares + landmark-year England boundary map (`gby`). Data tables split by dataset.
   - **Labelled gaps (closed as gaps):** Local-plan allocations (no England polygon feed); case-level applications (Planning Data unavailable). Brownfield ≠ allocation; P120 ≠ case files. Gap hunt: [domain06-gap-hunt-2026-11-10.md](domain06-gap-hunt-2026-11-10.md).
7. **Done — Domain 07 (Housing Quality):** [Notion brief](https://app.notion.com/p/40e654717685816cb965c1336cb686e5). Kickoff: [agent-kickoff-quality.md](agent-kickoff-quality.md).
   - **Live:** Inside Britain's Homes – Energy Anatomy – State of Repair – Geography (English regions and the three survey areas) – Data, one series at a time.
   - **Labels:** the 15% figure is the non-decent share. EPC bands do not carry an overlap caveat. The Data source line follows the selected indicator.
   - **QA:** EHS inside + wave2 Validation PASS (re-run 2026-11-10: `qa_housing_ehs_inside_home_2026_11_04.md` failures=0; `qa_housing_quality_wave2_2026_11_04.md` fails=0). Sample counts are not confidence intervals.
   - **2026-11-10:** EPC register loaded to Postgres (`epc-domestic-lodgements` 26 244; `epc-domestic-lodgements-by-local-authority` 216 918). Geography scale chip unlocks Local authorities – EPC certificates (lodgements + A–C share).
8. **Done — Domain 08 (Housing Insecurity):** [Notion brief](https://app.notion.com/p/40e65471768581a2a277cc76f104f990). Kickoff: [agent-kickoff-insecurity.md](agent-kickoff-insecurity.md). Catalogue ingested, including RO4 spend and the rough sleeping data framework. Registry rows are Ready.
   - **Views (locked):** Pathways – Temporary Housing – Displacement – Housing Need – Cost – Data.
   - **Full source set (do not skip):** H-CLIC / TA – rough sleeping – MoJ possessions – Table 600 – CORE – Census concealed – TA spend – devolved returns.
   - **Verify headlines:** 135,580 TA hh – 177,530 children (31 Mar 2026) – 83,850 assessed Q1 2026 – 4,793 rough sleeping autumn 2025.
   - **Rule:** stocks ≠ flows; homelessness ≠ rough sleeping; no wait-time from 600÷lettings.
9. **Done — Domain 09 (Ownership & Property Economics):** [Notion brief](https://app.notion.com/p/40e6547176858199b8e5c169cbbdee84). Kickoff: [agent-kickoff-ownership.md](agent-kickoff-ownership.md).
   - **Views (locked):** Who owns – Mortgages – Wealth – Data. (Property Rights folded into Who owns.)
   - **Live:** Who owns — CCOD/OCOD corporate titles map + RankBars (`corporate-owned-titles`, QA PASS 2026-11-10) – Mortgage machine – Wealth distribution (`household-net-property-wealth`) – Data.
   - **Review 2026-11-10 (Energy frame):** Wealth age filter on outer `ControlRow` (URL: `wa`). One `FigureRecord` Notes foot. Empties use `EmptyStage`.
   - **Also live (2026-11-10):** Mortgages purpose (lines) and loan-to-value (stack) history; Wealth waves and rounds drawn apart; HMRC `estates-residential-property` (Table 12.3) on Wealth with the 1 Jan 2022 reporting break. QA PASS for `mortgage-approvals`, `residential-mortgage-book`, `household-net-property-wealth`; buy-to-let relabelled "Of which buy to let".
   - **Dropped (owner, 2026-11-10):** phase 4 company/title lookup and Companies House joins. Counts only. Inheritance is not a chain.
   - **Polish 2026-11-10:** monthly CCOD/OCOD refresh runbook (`data/housing/corporate-owned-titles/README.md`). WAS wealth (`household-net-property-wealth`) already QA PASS 2026-11-10.
10. **Done — Domain 10 (Housing Policy & History) Gate 2 anchors:** [Notion brief](https://app.notion.com/p/40f6547176858196aeacd8c3155fee87). Kickoff: [agent-kickoff-policy.md](agent-kickoff-policy.md).
   - **Question:** How did Britain build the housing system it has today, and which decisions shaped the way we live?
   - **Live:** Timeline – Promise vs delivery – Archive – Data. Register from Storage pack `housing.policy-events` (no webpack `events.json` import).
   - **1980 Chapter I:** commencement pinned 3 October 1980 (enacted s.153(1); eight weeks from Royal Assent). Context → `right-to-buy-sales-and-replacements`.
   - **1919 / 1947:** commencement pinned 2026-11-10 (1793 default; s.120(2) + SI 1948/213).
   - **Promise sources (2026-11-10):** `right-to-buy-sales-and-replacements`, `right-to-buy-one-for-one`, `help-to-buy-equity-loan`, `affordable-homes-programme-delivery`, `parliament-housing-milestones`, `house-building-completions-by-country`. **8 of 9 pledges scored.** QA: `data/qa/qa_housing_promises_rtb_htb_2026_11_10.md`.
   - **Registry (2026-11-10):** Notion Ready rows for the six promise indicators + `corporate-owned-titles`, `estates-residential-property`, `dwelling-stock-by-district`, `ehs-housing-costs-by-age`; `rough-sleeping-framework` last-checked refreshed.
   - **Polish 2026-11-10:** Help to Buy FTB quarterly (Release Table 2) ingested into `help-to-buy-equity-loan`.
   - **Labelled gap (closed):** London AHP 2016-23 by year — GLA names ≠ MHCLG programme; cumulative London only.
   - **Still open:** Renters’ Rights social-housing appointment when made.

**Domain 03 question (locked):** Who can actually afford to live in Britain?  
**Domain 04 question (locked):** What homes does Britain actually have, who occupies them, and how has that changed?  
**Domain 05 question (locked):** How many homes is Britain building, where are they being built, and why does the number delivered differ from the number planned?  
**Domain 06 question (locked):** How is Britain's land used, who decides what can be built on it, and how do those decisions shape the country?  
**Domain 07 question (locked):** What is the actual condition of Britain's homes, and how does housing quality differ according to location, building characteristics and tenure?  
**Domain 08 question (locked):** What happens when people cannot secure, maintain or remain in a stable home?

**Orchestrator:** this chat  

**Domain 09 question (locked):** Who owns Britain's property, how is that ownership structured, and how does housing generate, concentrate and transfer wealth?

**Domain 10 question (locked):** How did Britain build the housing system it has today, and which decisions shaped the way we live?

**Status:** Domains 01–06 and 08 Gate 2 instruments live (Domain 06 closed 2026-11-10 with allocations + case applications as labelled gaps); Domain 04 `second-homes` Validation **PASS** 2026-11-10; Domain 07 EHS + EPC Validation **PASS** (re-confirmed 2026-11-10); Domain 09 Ownership complete (all series QA); Domain 10 Policy live (register from Storage; 8/9 pledges scored); cloud must-fix 2026-11-10 closed.
**Updated:** 2026-11-10

### T01 — Affordability scenario engine + official ratio stage
- Owner: Orchestrator (Next.js)
- Status: done
- Output: `affordability/scenario.ts` + Experiment canvas; `npm run test:affordability`

### T02 — Geography of affordability map
- Owner: Orchestrator
- Status: done
- Output: `build_afford_atlas.py` → `afford-atlas.json`; Map via `PricesMapStage` `variant="afford"`

### T03 — Ages / rent burden / households / BoE rate
- Owner: Housing + Economy + Orchestrator
- Status: done
- Output: connectors + Postgres load; Ages / Rent burden / Households views; Budget BoE default
- QA: `data/qa/housing_domain03_affordability_2026_11_04.md`
- **5 Nov 2026:** Removed the 2016 ONS age chart (`housing-affordability-by-age`) from data and code. Ages now leads with EHS Annex Tables 2.7 and 4.4.

### T04 — Validation (spot QA filed)
- Owner: Validation
- Status: done (spot checks; no silent rewrites)

## Sector pages (UI)

- Owner: Orchestrator (Next.js)
- Status: Energy Domain 01 Generation **complete**. Next Energy: Domain 02 Consumption. Housing Domains 03–06 and 08–09 Gate 2 done; Domain 07 / 10 still open where noted.
- **Domain 02 Renting review (2026-11-05):** chart, map, table and download share place, property, period and measure. The table follows the series being inspected (index and bedroom rents included) and can download the full series. The index baseline is read from the series unit. A date range inherited from another domain no longer blanks the chart. Social rent is one tab, with the total, the rent type and the housing-needs split of the same lettings. Social rents in pounds are not estimated. The private-rent note distinguishes the official stock measure from an advertised asking rent.
- **Review 2026-11-10 (Energy frame):** Social rent breakdown lifted to outer `ControlRow` (URL: `lettings`). Empties use `EmptyStage`. Data / Social rent as titled panels. One `FigureRecord` Notes foot on Social rent and Data. Private-rent chart views keep shared place/property/period controls.
- Branding: [visual-identity.md](visual-identity.md)
- Then: Energy Domain 02 Consumption (or Economy); Housing Domain 10 / 06 / 09 as needed
- Homepage: deferred

### T05 — Net additional dwellings + components (Supply Machine)
- Owner: Housing
- Status: done (curated + loaded; Validation Ready 2026-11-10 for Table 122 LA series)
- Inputs: Live Table 118 ODS (pin 2026-11-04)
- Output: `data/housing/net-additional-dwellings/` (1,181 obs); spot QA `data/qa/qa_housing_supply_net_additions_2026_11_04.md`; LA series `net-additions-by-authority` Ready via `qa_housing_registry_catchup_23_2026-11-10.md`
- Notes: England 2024–25 unrounded: net 208,600 – new-build 190,602 (provisional); component identity PASS; Table 122 England = Σ LAD = 208,600

### T06 — Starts + tenure on Table 213; Geography 122; affordable supply
- Owner: Housing
- Status: done
- Output: `housing-starts` (776), `net-additions-by-authority` (8,784), `affordable-housing-supply` (277); completions tenure extended

### T07 — Supply canvas (Machine – Pipeline – Geography – Who builds – Data)
- Owner: Orchestrator
- Status: done
- Output: `canvas/supply/*` + Who builds affordable products tab

### T08 — Validation Domain 05
- Owner: Validation
- Status: done (spot QA; Ready for Gate 2)
- Output: `data/qa/qa_housing_supply_net_additions_2026_11_04.md`, `data/qa/qa_housing_supply_affordable_2026_11_04.md`

### Review — Housing Domain 03 Affordability
- **Shipped:** Budget (+ BoE rate) – Map – Ages – Rent burden – Households – Ratio – Table
- **Blocked:** none for Gate 2 Domain 03
- **Next:** was Domain 04 (done)
- **Review 2026-11-10 (Energy frame):** Ages breakdown + Budget price-benchmark lifted to outer `ControlRow`s (URL: `ages`, `bench`). Body ledes removed. Sliders stay as the Budget instrument. One `FigureRecord` Notes foot on Budget / Ages / Households / Data. Empties use `EmptyStage`. Households / Ages / Data as titled panels.

### Review — Housing Domain 04 Stock & Tenure
- **Shipped:** Composition – Dwelling types (TS044 households) – Geography (year slider through Table 109; district ranks stay on the latest Table 100; England total is a sentence, not a bar) – Vacancy (October ÷ 31 March labelled) – Second homes (Council Taxbase Table 4, England, 2021–2025) – Tenure – Data
- **Blocked:** none for Gate 2 — `second-homes` Validation PASS 2026-11-10
- **Next:** was Domain 05 Supply
- **Review 2026-11-10 (Energy frame):** Composition / Types / Geography controls lifted to outer `ControlRow`s (URL: `sy`, `sp`, `sgm`). Body ledes and in-stage year/measure chrome removed. One `FigureRecord` Notes foot per view. Empties use `EmptyStage`. Vacancy/Tenure/Data as titled panels. Vacancy strip capped at three.

### Review — Housing Domain 05 Construction & Supply
- **Shipped:** Tables 118/122/213/1000 – Supply Machine – Pipeline – Geography – Who builds (builder + affordable) – Data
- **Blocked:** none for Gate 2
- **Next:** Domain 06 Planning & Land (map / per-1k rates are Domain 05 polish only)
- **Review 2026-11-05:** The net-additional-dwellings record opens from the catalogue query. Pipeline keeps applications and dwellings on separate charts and says so. Geography ranks local authority districts only. Who builds opens on the builder; affordable products are a separate measure, labelled as a financial year. Data lists every supply series, the Live Table 118 term definitions, the CSV, and the England reconciliation ledger, with (P) on a provisional year. The Supply Machine uses a View menu (section or ledger) and a financial-year menu.
- **Review 2026-11-10 (Energy frame S1–S5):** Machine / Who builds / Geography controls lifted to outer `ControlRow`s (URL: `panel`, `wb`, `gm`). Body ledes and in-stage measure tabs removed. One `FigureRecord` Notes foot per view. Who builds strip is three mode-aware figures. Empties use `EmptyStage`. Data is panel stack without opening lede.

### T08b — Validation Domain 04 second-homes
- Owner: Validation
- Status: done (2026-11-10)
- Inputs: pinned `Tables_1_-_5_2025.ods` Table 4; curated `second-homes`
- Output: `data/qa/qa_report_second-homes_2026-11-10.md` — PASS; Notion Ready
- Notes: Independent ODS re-read (not connector parser). 2025 total 267,894; identity none+discount+premium.

### T09 — Domain 06 Phase 1 (P120 expand + Decision Machine)
- Owner: Housing + Orchestrator
- Status: done (Phase 1 stats + Decision Machine; spatial later)
- Inputs: Live Tables P120–P138 ODS (existing pin); Notion brief Planning & Land
- Output: expanded `planning-decisions-granted` (171 obs); `canvas/land/PlanningDecisionMachine.tsx`; land views Land Explorer – Development Sites – Planning Decisions – Historical Change – Data
- QA: `data/qa/qa_housing_land_2026_11_04.md` — PASS

### T10 — Domain 06 Development Sites (brownfield inventory)
- Owner: Housing + Orchestrator
- Status: done (stats inventory; spatial parcels later with Land Explorer)
- Inputs: Planning Data brownfield-land CSV dump + local-authority entity map
- Output: `brownfield-land` (49 obs); `canvas/land/DevelopmentSites.tsx`; coverage notes; registry Ready
- QA: `data/qa/qa_housing_brownfield_2026_11_04.md` — PASS (32,353 current sites)
- Registry: [Brownfield land register](https://app.notion.com/p/40e65471768581ad87d4d6ea4e676890); [Planning Data coverage](https://app.notion.com/p/40e6547176858188b67de94e9865e76f) (Scoping)

### Review — Housing Domain 06 Planning & Land
- **Shipped:** Land Explorer (publisher FeatureServers + EA flood + Storage dumps) – Development Sites (brownfield) – Planning Decisions (P120 + Inspectorate appeals) – Historical Change (hectares + landmark GB years) – Data. Explorer frame Energy-standard (2026-11-10).
- **Labelled gaps (accepted):** Local-plan allocations — no England polygon feed (re-probe 503). Case-level applications — Planning Data stub / 403 dump; keep P120. Do not scrape LPA portals. London GLA allocations only if commissioned as a labelled pilot.
- **Next:** none for Domain 06 Gate 2. Earlier GB SHP years deferred until MHCLG GeoServer recovers.
- **Closed:** 2026-11-10 (T13–T15 + gap closeout).

### T13 — Domain 06 Land Explorer (Orchestrator)
- Owner: Orchestrator
- Status: done (2026-11-10)
- Inputs: Publisher FeatureServers + EA flood + Planning Data collection CSV dumps in Storage; `brownfield-land` England totals
- Output: `LandExplorer` briefing, then the live query; `LandData` tables by dataset
- Notes: Flood from EA FeatureServer (no national dump). Article 4 / TPO / brownfield from `bx-data-archive`. Cached live JSON is a request cache, not a set of starting places.

### T14 — Domain 06 Historical Green Belt geometries (Orchestrator)
- Owner: Orchestrator / Housing
- Status: done (2026-11-10)
- Inputs: MHCLG English local authority Green Belt annual boundaries (ArcGIS FeatureServer mirrors; GeoServer SHAPE-ZIP was 504); existing `green-belt-area` hectare series
- Output: Landmark plates `2010-11`, `2019-20`…`2024-25` in Storage (`housing.green-belt-history-*`); Historical Change `gby` "Map date" control + England map (outline, named cities, key) under the hectare chart. Rebuilt 2026-11-10 at ≈0.5 km after the 5–8 km first build was unreadable; duplicate `2022` dropped.
- Notes: Land Explorer keeps the current designation only. No invented intermediate years. Earlier years deferred until official zip recovers.
- Gap hunt: [domain06-gap-hunt-2026-11-10.md](domain06-gap-hunt-2026-11-10.md) — appeals = T15 candidate; allocations + case applications stay labelled gaps.

### T15 — Domain 06 PINS appeals casework (Orchestrator)
- Owner: Orchestrator / Housing
- Status: done (2026-11-10)
- Inputs: [Planning Inspectorate Casework Database](https://www.gov.uk/government/publications/planning-inspectorate-appeals-database) XLSX (OGL); field quality notes
- Output: `housing.planning-appeals` summary pack; Planning decisions › Measure = Appeals (TimeChart + RankBars). Not geocoded.
- Notes: 91,038 decided cases kept (2021–2026). Allow rate = Allowed ÷ (Allowed + Dismissed). Raw XLSX → Storage; curated JSON is the UI pack.

### T16 — Domain 06 labelled-gap closeout (Orchestrator)
- Owner: Orchestrator
- Status: done (2026-11-10)
- Inputs: Re-probe Planning Data local-plan / planning-application (503 / 403); [domain06-gap-hunt-2026-11-10.md](domain06-gap-hunt-2026-11-10.md)
- Output: Honesty copy on Land Explorer – Development Sites – Planning Decisions – Data; Domain 06 marked Done
- Notes: Allocations and case applications stay labelled gaps. No scrape; no London pilot unless commissioned.

### T17 — Domain 06 Local plan status (Orchestrator)
- Owner: Orchestrator / Housing
- Status: done — instrument live; Validation sample of 10 council plan pages still open (not in the 23-series catch-up)
- Inputs: Planning Data `local-plan.csv` + `organisation.csv` bulk files (OGL); found in the [gap hunt](domain06-gap-hunt-2026-11-10.md)
- Output: `local-plan-status` (536 obs, Postgres release 172); `housing.local-plan-status` summary pack; Planning decisions › Measure = Local plans (`pm=plans`): plan age bands, adoption year of today's plans, preparation stage, every-council table
- Headlines (as at 2026-11-10): 293 of 310 LPAs have an adopted plan in the data; 212 adopted 5+ years ago; 137 preparing a new plan
- Notes: Plan status, not allocations. Joint plans credited to each member; their housing figure is not attributed to one council. Adoption date falls back to `start-date` for 202 plans. 17 LPAs with no plan in the data (mostly new unitaries; North Herts is a data gap). Spot-checked adoption dates: Arun, Bury (PfE), Birmingham, Cornwall, Oxford, Leeds, Peak District. Validation: sample 10 councils' own plan pages.
- Not done: Green Belt appeals panel on Historical change (waits for the map zoom work in that file).

### T11 — Domain 07 Housing Quality (cutaway + EHS)
- Owner: Housing + Orchestrator
- Status: done (instruments live; EHS Validation PASS — re-run 2026-11-10)
- Inputs: [Housing Quality brief](https://app.notion.com/p/40e654717685816cb965c1336cb686e5); EHS live tables DA3201 / DA4101 / DA5101 / DA7101 / DA6101 / DA6201 + Ch2 annex
- Output: kickoff; Inside Britain's Homes; Energy; State of Repair; Geography; Data
- Notes: Survey estimates stay separate from the EPC register. The non-decent share is labelled as non-decent.

### T12 — Domain 07 Energy Anatomy
- Owner: Housing + Orchestrator
- Status: done (instrument live; Validation PASS in wave2 / inside-home reports)
- Inputs: DA6101 – DA6201 – DA7101 – Ch2 AT2.9/2.13/2.14
- Output: `ehs-heating` – `ehs-insulation` – `ehs-energy-improvement`; `canvas/quality/EnergyView.tsx`
- Headlines 2024: A–C 56.2% – central heating 92.8% – wall insulation 54.3% – loft ≥200mm 41.7% – improvable to C 42% – mean cost £7,480
- Caveat: EHS survey ≠ EPC register (EPC on Geography scale)

### T12b — Domain 07 EPC certificate register
- Owner: Housing + Orchestrator
- Status: done (2026-11-10)
- Inputs: EPB live tables D1 / EB1 / NB1 (pinned 2026-10-29); curated in Storage
- Output: Postgres releases 166 / 167; Geography `qscale=epc` (lodgements + A–C share); Data lists both indicators; `period_start` observation filter
- QA: `data/qa/qa_housing_quality_wave2_2026_11_04.md` — EPC section PASS (already filed)

### Review — Housing Domain 07 Housing Quality
- **Shipped:** Inside Britain's Homes – Energy – State of Repair – Geography (survey regions + EPC local authorities) – Data
- **QA:** EHS + EPC Validation signed off (`qa_housing_ehs_inside_home_2026_11_04.md`, `qa_housing_quality_wave2_2026_11_04.md` — re-run 2026-11-10 fails=0).
- **Kept:** Survey versus administrative labels, suppressed and missing cells, source links, and the full export. Sample counts are shown as a base, not as a confidence interval.
- **Review 2026-11-10 (Energy frame):** Filters lifted to outer `ControlRow`s (URL: `qf`/`qarch`/`qar`/`qt`/`qy`/`qcat`/`qm`/`qk`/`qi`/`qs`/`qscale`/`qp`). Body ledes removed. One `FigureRecord` Notes foot per view. Empties use `EmptyStage`. Data is panel stack. Figure strip capped at three.
- **Review 2026-11-10 (EPC):** Register loaded from Storage → Postgres; Geography LA map live.

### T13 — Domain 08 Housing Insecurity (full catalogue)
- Owner: Housing + Orchestrator
- Status: done (catalogue ingested; registry rows Ready)
- Inputs: [Housing Insecurity brief](https://app.notion.com/p/40e65471768581a2a277cc76f104f990); kickoff [agent-kickoff-insecurity.md](agent-kickoff-insecurity.md)
- Output: H-CLIC/TA – rough sleeping snapshot + data framework – MoJ – Table 600 – CORE – Census concealed – devolved TA – RO4 spend; Pathways – Temporary Life – Displacement – Housing Need – Data
- Registry: 19 Domain 08 rows marked Ready in the Dataset & Indicator Registry

### T14 — Domain 08 England H-CLIC + TA ingest
- Owner: Housing
- Status: done (loaded Postgres)
- Verified: 135,580 TA hh – 177,530 children – 83,850 owed duty – A3 support needs – MD3 priority need – TA2 composition

### T15 — Domain 08 rough sleeping + MoJ + 600 + CORE + concealed + devolved
- Owner: Housing
- Status: done (loaded Postgres)
- Output: snapshot 4,793 – possession – Table 600 – CORE – `concealed-households` (352,979 England) – `homelessness-devolved-ta` (Sc/W/NI)
- Deferred: Scotland SPARQL machine feed (bulletin transcription remains)

### T16 — Domain 08 Pathways / Temporary Life / Displacement / Need UI
- Owner: Orchestrator
- Status: done (canvas instruments live)
- Output: `Pathways` – `TemporaryLife` – `Displacement` – `HousingNeed` – `InsecurityData`

### T17 — Domain 08 Validation
- Owner: Validation
- Status: done (spot QA)
- Output: `data/qa/qa_housing_insecurity_2026_11_04.md` — PASS with deferred notes

### T18 — Domain 09 mortgage stocks and flows
- Owner: Housing
- Status: done (Postgres: approvals 1,554 rows, MLAR book 1,248 rows)
- Output: `mortgage-approvals` – `residential-mortgage-book`
- Verify: Sep 2026 house-purchase approvals 53,443 – Q2 2026 balances £1,760,582 million – gross advances £77,381 million
- Reused: Economy `mortgage-rate-2yr-fixed` (IUMBV34). Not forked

### T19 — Domain 09 canvas
- Owner: Orchestrator
- Status: done (Who owns rewrite 2026-11-10)
- Output: Who owns CCOD/OCOD map + RankBars (`corporate-owned-titles`) – mortgage time charts – WAS wealth – Data. Property Rights tab removed.
- Notes: QA PASS `data/qa/qa_report_corporate_owned_titles_2026-11-10.md`. Named title-level rows still out of scope (licence).

### T21 — Domain 09 wealth table into Postgres
- Owner: Housing
- Status: done (release 997, 119 rows). Validation spot-check of Table 3.8 and Table 3.19 still open
- Output: `data/housing/household-net-property-wealth/`

### T20 — Domain 10 anchor Acts and Time Machine
- Owner: Orchestrator (shared event shape) + Housing (the housing file and the canvas)
- Status: done (2026-11-10 — Chapter I + 1919/1947 commencement pinned)
- Inputs: [Housing Policy & History](https://app.notion.com/p/40f6547176858196aeacd8c3155fee87)
- Output: `britain_exchange.policy_event`; `data/housing/policy-events/events.json`; Time Machine on `/housing?domain=policy`
- Notes: 1919 assent **and** commencement **31 July 1919** (1793 default; s.52 short title only). 1947 assent 6 August 1947; passing-day list under s.120(2); appointed day **1 July 1948** (SI 1948/213). Housing Act 1980 Chapter I (right to buy) **3 October 1980** by enacted s.153(1). Context link: `right-to-buy-sales-and-replacements`. Renters’ Rights Act 2025 Chapter 1 (except s.25(3)) appointed 1 May 2026 for private assured tenancies only (SI 2026/421).

### Review — Housing Domain 10 Policy & History
- **Shipped:** Register and views (Timeline – Promise – Archive – Data). 1980 Chapter I, 1919 and 1947 commencements pinned. Help to Buy FTB quarterly in `help-to-buy-equity-loan`. Promise scoring 8/9.
- **Labelled gap (closed):** London AHP 2016-23 by year.
- **Open:** Renters’ Rights social-housing appointment when made.
- **Next:** social-housing commencement when the SI is made.

### Review — Housing Domain 08 Insecurity
- **Shipped:** Pathways stack – Temporary Life – Displacement – Waiting for a Home – Cost of Insecurity – Data glossary – RO4 homelessness spend (multi-year) – rough sleeping data framework
- **Blocked / deferred:** Scotland SPARQL (devolved TA stays a bulletin transcription). Gross temporary-accommodation entries and exits are not published in open MHCLG live tables (labelled gap); Temporary Life shows net quarter-end stock change instead. No origin–destination file, so Displacement stays duty location.
- **Next:** Notion registry rows marked Ready; resume Domain 07 State of Repair when you want
- **2026-11-05:** Catalogue links use `/data?record=`. Displacement says England. Lettings axis prints financial years. The five-years-or-more band is labelled open-ended in the drawing and the table. The brief no longer names a Health sector. Pathways is one stage at a time (View, Stage, Place, Quarter), with an All stages table. The flow diagram and the stacked plates are gone.
- **Review 2026-11-10 (Energy frame):** Already on frame — outer `ControlRow`s, `EmptyStage`, one `FigureRecord` Notes foot per view. No further shell drift found.
- **2026-11-10 (Cost + TA net):** Cost view shipped from Revenue Outturn multi-year England RO4 (120 obs). Temporary Life adds net stock change; QA addendum `data/qa/qa_housing_insecurity_cost_2026_11_10.md`.

## Registry / Postgres

| Status | Count |
|--------|------:|
| Ready (on disk / Postgres after load) | 54 |
| Blocked | 0 |
| Inbox | 0 |

## Review

### Pre-merge P0/P1 (this branch)

- Owner: Orchestrator
- Status: done (awaiting human merge approval — do not auto-merge)
- Next: human review / PR approval only

### Performance — domain loading and import locks (5 November 2026)

1. Orchestrator: record migrations once, enforce checksums and bound lock waits — implemented; existing local database verified and baselined.
2. Orchestrator: scope Housing payloads to the selected domain, retain bounded caching and deduplicate concurrent requests — implemented and tested across ten domains.
3. Orchestrator: mount exact-value tables only when opened; add route loading feedback — implemented.
4. Orchestrator: measure and document the remaining cold-load cost — recorded in `docs/performance.md`; browser validation unavailable and local Next smoke request timed out. End-to-end cold-page performance remains open.

### Structural — Energy domain-scoped loading (9 November 2026)

- Owner: Orchestrator
- Status: done
- Inputs: Housing `loadHousing(domain)` + `domain-sources.ts`; Energy route was loading twelve packs on every `/energy` open
- Output: `web/src/brand/energy/domain-sources.ts`; `loadEnergy(scope)`; `/energy` reads `?domain=` and loads only that domain’s packs; domain switches use `router.push` so the server refills; docs in `docs/performance.md`
- Notes: Visual structure unchanged.

### Structural — Energy evidence, readiness, view modules (9 November 2026)

- Owner: Orchestrator
- Status: done (first tranche)
- Inputs: consistency risks before completing Energy — evidence content drift; readiness inferred from loads; growing domain/view conditionals
- Output:
  - `web/src/brand/energy/views/*` — per-domain tabs, allowed URL params, evidence contract (source, definition, method, geography, period, dataHref)
  - `npm run test:evidence` — structural audit of those fields + readiness helpers + canvas imports
  - Domain index status from `domainUiStatus` (never from empty packs); `STAGE_EMPTY` distinguishes **In preparation** vs **Series unavailable**
  - Domain switches strip query keys via `allowedParams(domain)`
  - Doc: `docs/energy-evidence-contract.md`
- Next (still open): wire Notes feet to read evidence modules at runtime (remove parallel copy); Housing `views/` mirror; split large loaders; provenance contract; distinguish missing vs failed at the loader Result layer

### Structural — Explorer URL / browser-history contract (9 November 2026)

- Owner: Orchestrator
- Status: done (Energy fully migrated)
- Inputs: Housing push-on-domain / replace-on-control vs Energy’s fragile delete lists; need reliable hops before connections
- Output:
  - Shared utility `web/src/brand/navigation/explorer-url.ts` (resolve / patch / switch / commit)
  - Energy adapter `web/src/brand/energy/navigation.ts` (`useEnergyNavigation`)
  - Domain hops via `goDomain` (push; portable `year` only)
  - All Energy canvases (Generation…Policy) use `sync` — no local `history.replaceState`
  - `npm run test:url`; doc `docs/explorer-url-contract.md`
- Notes: `retain` allowlist is consumed by the Connections engine (below). Housing can point `setQuery` at this utility when convenient.

### Structural — Portable station selection (9 November 2026)

- Owner: Orchestrator
- Status: done
- Inputs: Power Station Atlas as proof that connections fit the Explorer; selection details must not live only in Atlas UI state
- Output:
  - `StationRef` / `StationSelection` + `resolveStationSelection` / `parseStationKey` in `station-model.ts`
  - Atlas evidence panel reads the portable selection (identity, technology, dates, geography honesty, national generation href)
  - URL `station=repd:…|dukes:…` only; region labels flagged as filter/caption — not join keys (`geographyCode`/`geometryId` reserved null)
  - `npm run test:station`; doc `docs/station-selection.md`
- Notes: No employment/government links yet. Future joins must use validated geography identifiers or geometry.

### Structural — P2 editorial hierarchy & Reset (9 November 2026)

- Owner: Orchestrator
- Status: done
- Inputs: Audit P2 — Energy tabs mixed long instrument names with task labels; Reset often shown at defaults
- Output:
  - Energy `views/*` tab `label`s shortened (Metabolism, Bill, Lifelines, Anatomy…); optional `instrument` keeps figure names
  - Stage titles unchanged (still use full instrument names in canvases)
  - Energy `ResetButton`s gated on adjusted filters (Housing pattern) across Generation, Consumption, Prices, Fossils, Imports, Renewables, Manufacturing, Jobs, Networks
- Notes: Does not change visual identity tokens or mobile overflow (P0)

### Structural — Connections contract (9 November 2026)

- Owner: Orchestrator
- Status: done (Energy seed + locked chrome)
- Inputs: brief kinds (direct / contextual / analytical); explorer-url `retain`; station selection; ad-hoc Follow hrefs; design-lab/follow
- Output:
  - Contract: `docs/connections-contract.md`
  - Module: `web/src/brand/connections/` — types, resolve, `ENERGY_CONNECTIONS`, **`FollowStep` + `ArrivalFrom`** (lab **1 + 4** locked)
  - One `primary` Follow per origin; `via` / `via_return` query keys on hops; Arrival chip in `EnergyCanvas`
  - Migrated: Changing Current, Atlas station, Imports, Fossils gap, Prices bill
  - Lab: `/design-lab/follow`; `npm run test:connections`
- Gate: mark registry edges `ready` only when destination instruments are cloud-served (Cloud Completeness). Cross-sector edges deferred until geography identifiers exist.
- Notes: No graph UI; no auto-discovery; strip capped so other sectors cannot grow a related-links dump.
- **Housing (same day):** `housing.ts` registry + `FollowStep` / `ArrivalFrom` in `HousingExplorer`; primary hops Prices↔Afford, Renting→Afford, Stock→Supply, Supply↔Land, Insecurity→Renting, Ownership mortgages→Afford; cross-sector Quality›Energy→Energy bills (ratings ≠ bills).
- **Housing Follow coverage (2026-11-10):** Full Ready domain/view coverage — Policy→Supply; Quality (non-Energy)→Stock; Ownership (non-Mortgages)→Stock tenure; Insecurity›Cost→Affordability rent burden. Cross-sector People/Government/Regions still deferred (geography joins).

### Energy generation usability — 7 November 2026

1. Orchestrator: simplify generation navigation and explain each view’s question and coverage — implemented.
2. Orchestrator: use a zero-baseline historical chart by default; keep selected-year breakdown stable and below the chart; separate year picking from fuel selection — implemented.
3. Orchestrator: move guided stories out of the primary control row into an optional disclosure — implemented.
4. Validation: browser connection unavailable; code validation recorded in the task handoff. No source data or fuel taxonomy changed.

### Cloud data offload — 7 November 2026

- Owner: Orchestrator
- Status: **done** (Phase 1 archive + Phase 2 schema/load) — superseded for UI by **Cloud Completeness** below
- Project: Supabase `british-exchange` (`wqofhaddnavcthuqpijv`, eu-west-2)
- Storage: private bucket `bx-data-archive` (Free plan ≤50 MB/object — large files gzipped on push)
- Index: `data/_archive_index.json` (~847 MiB logical archived; local `data/` ≈ 219 MiB)
- Tooling: `uv run python -m britain_exchange.archive_data push|pull|status|push-largest`
- Postgres: migrations applied; Ready observations loaded via PostgREST (`load_ready --via-rest`) — 132 indicators
- Env: `SUPABASE_URL` + `SUPABASE_ANON_KEY` in `.env` (gitignored)
- **Shipped:** laptop relief + cloud archive + cloud observation spine
- **Gap:** Phase 1 archived blobs; explorers still `readFile` many of them from local `data/`

### Cloud Completeness — Supabase as sole live store (9 November 2026)

- Owner: Orchestrator (API + Storage contract); Energy / Housing / Economy keep ingest ownership
- Status: **in_progress** — governing rule for every sector going forward
- Mandate: production UI and Railway must not need local `data/`. Observations → Postgres; heavy packs → Storage + API. Local disk = connector/QA cache only. New sector pages inherit this; no new `node:fs` pack loaders.
- Gate: restore audit P0 availability **via cloud**, not by re-pinning files on the laptop. Connections wait until instruments they need are cloud-served.

#### Remaining disk readers (inventory)

| Surface | Still reads local | Target |
|---------|-------------------|--------|
| FastAPI Ready observations | OK when `DATABASE_URL` → Supabase (`store=postgres`) | Keep; disable file fallback in production |
| Energy `load.ts` | atlas.json, stations.json, station-history, efficiencies, population, geography/authorities, NSTA points/CSV, Ofgem components, some observations.csv, boundaries.geojson | Storage + `/energy/...` pack routes (or Postgres where tabular) |
| Housing atlas `server.ts` | housing-atlas / rent-atlas / map packs under `data/housing` | Storage + existing or new API pack routes |
| Housing Next routes | `api/housing/regions`, `housing/land-layers/*` | Same — Storage-backed |
| Bundled JSON imports | ~~Energy / Housing policy-events~~ (packs via API) | done — Storage packs; Housing Policy no longer webpack-imports `events.json` |

#### Tasks

### CC01 — Production store gate
- Owner: Orchestrator
- Status: done
- Output: `britain_exchange.runtime.require_postgres`; `/health` → 503 when required store missing; Ready `/indicators*` refuse files; auto-on for Railway (`RAILWAY_*`) or `BX_REQUIRE_POSTGRES=1`; `.env.example` updated
- Notes: Dev keeps file fallback when require flag is off

### CC02 — Energy pack API (atlas / stations / geography)
- Owner: Orchestrator (+ Energy for checksum pins)
- Status: done (Energy UI path)
- Inputs: Energy `load.ts` disk inventory; `bx-data-archive`
- Output: `GET /packs` + `GET /packs/{id}`; `britain_exchange.packs.PACK_REGISTRY`; Energy `load.ts` uses `fetchPackJson`/`fetchPackText` only (no `node:fs`); 13 Energy/regions/people packs pushed to Storage (`--keep-local`); tests in `tests/test_runtime_packs.py`
- Notes: Unblocks Generation Atlas/Map, Consumption geography, Useful efficiencies, Fossils field atlas in deploy once API has Supabase env

### CC03 — Housing pack API (atlas / regions / land layers)
- Owner: Orchestrator (+ Housing ingest unchanged)
- Status: done (Housing UI path)
- Inputs: `housing/atlas/server.ts`, land-layers routes, regions route, policy.server, EHS JSON
- Output: Housing packs in `PACK_REGISTRY`; `GET /packs/rel/{path}` for planning-layer plates; atlas/geometry/EHS/policy registries + regions/land-layers routes use `fetchPack*`; packs pushed to Storage (`--keep-local`)
- Notes: Rent observations already cloud. Live Planning Data spawn removed from Next. **2026-11-10:** live path on FastAPI (`GET /housing/land-layers/{code}` → pack, else `query_place`). Default live builder is `publisher_layers.py` (ONS LAD, MHCLG Green Belt 2022, Natural England, Historic England NHLE, EA Flood Map for Planning FZ2/FZ3). Brownfield / Article 4 / TPO from Planning Data **collection CSV dumps** in Supabase Storage (`housing.brownfield-land-csv`, `housing.article-4-direction-area-csv`, `housing.tree-preservation-zone-csv`) — not the live entity API; laptop stays thin. Verified York (flood + A4) and Leeds (flood + A4 + TPO truncated at 400). **2026-11-10 (cloud must-fix):** Housing Policy register loads from pack `housing.policy-events` via `/api/housing/policy` — no webpack `events.json` import.

### CC04 — Sector rule lock-in
- Owner: Orchestrator
- Status: done (docs)
- Output: `AGENTS.md` Cloud Completeness section; README reframed; this work-plan block
- Notes: Future sectors (People, Government, …) use Postgres + Storage from day one — no parallel laptop UI path

### CC05 — Housing cloud gaps (three series + Policy pack)
- Owner: Orchestrator (+ Housing curated pins)
- Status: done (2026-11-10)
- Inputs: local curated rebuilds; `load_ready`; `archive_data push`; PolicyCanvas cutover
- Output:
  - Postgres current releases: `dwelling-stock-by-district` (release 164, 26 235 obs), `rough-sleeping-framework` (release 165, 43 452 obs)
  - Storage pack `housing.ehs-costs-by-age` (Affordability › Ages) refreshed
  - Policy: `events.ts` helpers-only; `PolicyPayload.events` / eras / relationships from Storage; `PolicyCanvas` / `model` no longer import register constants
- Notes: Rough-sleeping Storage CSV re-push may need delete-then-upload when TUS 409s; Postgres path is what the Insecurity Data view uses. EHS is pack JSON, not observation rows.

- **Shipped:** CC01–CC05 (Energy + Housing explorers off laptop for Ready series and Policy register)
- **Blocked:** none for these four surfaces; Railway still needs `DATABASE_URL` + `SUPABASE_*`
- **Next:** verify deploy Affordability Ages / Stock / Insecurity Data / Policy Timeline. Registry catch-up for 23 live series closed 2026-11-10 (`qa_housing_registry_catchup_23_2026-11-10.md`).

### Energy generation structure — 7 November 2026 (supersedes label tidy-up)

1. Orchestrator: reconcile the supplied Notion brief with Housing's single-stage structure — completed; rationale in `docs/generation-ux.md`.
2. Orchestrator: replace the stacked history/composition/fuel mini-page with one changing chart surface; remove duplicate visuals in Compare, Monthly and Map; pair Capacity scales — implemented.
3. Orchestrator: put historical annual observations in Data, preserve fuel context and use URL-derived state; keep sources and catalogue access — implemented.
4. Validation: TypeScript and rendering/state tests passed; browser visual verification blocked by unavailable/unreliable browser control. This is not full brief sign-off.

### Energy station investigation — 7 November 2026

1. Orchestrator: inventory the existing station evidence; 3,080 REPD coordinate points across 20 technology labels plus 68 DUKES coordinate points — inspected.
2. Orchestrator: build technology/search/storage filtering, fixed-scale map with ONS context, and one persistent station-evidence panel — implemented.
3. Orchestrator: connect explicit station technology matches to latest complete national ET 5.1 generation; add descriptive generation readings — implemented without station-output or causal inference.
4. Validation: TypeScript and model/rendering tests; visual browser verification remains outstanding.

---

## Energy accuracy wave — 2026-11-10

Audit → Waves A–D (shared fixes, domain bugs, duplicates, wording). Charts never plot provisional points.

### EA01 — Wave A shared nine
- Owner: Orchestrator + Energy (connectors) + Validation (sample)
- Status: done
- Output:
  - A1: TimeChart stack axis defaults to % labels
  - A2: ONS manufacturing connectors parse final + revision window; curated reloaded to Postgres; UI drops provisional from series / year means
  - A3–A4: per-view complete-year menus (Fossils Reserves, Afford, Buildout, Jobs, Manufacturing); IoP annual_means omit part years
  - A5: AnnualSeriesTable uses fmtT + cadence
  - A6: RankBars signed zero-baseline; net corridor flows keep sign
  - A7: `energy.industrial-policy-events` + `energy.imports-shock-events` packs; fetchPackJson; archived to Storage
  - A8–A9: Next reading plain English + live links; Reset matches tab defaults
- Notes: Validation sample = connector status counts after reload (IoP 21876 final / 432 provisional; employment 189/4; etc.)

### EA02 — Wave B domain bugs
- Owner: Orchestrator
- Status: done
- Notes: Map separate renewables/storage/fossil buckets; Data keeps fuel group; Bill vs URL; Shock cash labels; Consumption Data/Geography copy; Jobs Pay %; Landscape 1978; Monthly imports title; Crude oil and NGLs

### EA03 — Wave C duplicates
- Owner: Orchestrator
- Status: done
- Notes: Kept Manufacturing Places (Jobs Atlas redirects); kept Imports Connectors (Networks Capacity redirects); removed restating ledger/cards

### EA04 — Wave D wording
- Owner: Orchestrator
- Status: done
- Notes: Body method notes → Notes foot; no History in-chart labels; codes stripped from body; sentence-case titles; user empty states; Useful “User scenario — not a DESNZ statistic”; one-ink station/field maps

- **Shipped:** EA01–EA04
- **Blocked:** none
- **Next:** browser spot-check Reserves/Afford/Jobs/Metabolism stacks; optional Validation formal QA note under `data/qa/`

---

## Energy finalise Mode B audit — 2026-11-10

**Owner working board (chronological):** [gate4-energy-domain-checklist-2026-11-10.md](gate4-energy-domain-checklist-2026-11-10.md) — §0 once, then domains 01→10.  
Evidence: [finalise audit](gate4-audit-energy-finalise-2026-11-10.md) – [availability / Codex](gate4-energy-availability-2026-11-10.md) – [source QA](../data/qa/qa_energy_finalise_sources_2026-11-10.md).

**Verdict:** Sector **not** Gate-4-final. Cloud loads + most shell P1s landed; remaining = browser/Railway verify per domain + held/deferred tracks.

### EF01 — Cloud honesty (P0)
- Owner: Energy → Validation → Orchestrator
- Status: **done (cloud load)** — six observation series in Postgres (releases 174–179); weights Storage + Notion registry (no Postgres duplicate). Local pin delete waits on Railway proof in domain checklist Session A
- Notes: See availability doc “Resumed after storage cutover”

### EF02 — Shell P1 (Reset / source / Follow / year pool / prep empty)
- Owner: Orchestrator
- Status: **done (code)** — view-scoped Reset; `formatSource` feet; Jobs year intersection; prep EmptyStage; Follow for Policy / Jobs Pay / LC Capacity. Networks Queue/Grid Follow **held** with N07
- Notes: Browser visual re-check still open on domain checklist

### EF03 — Polish P2 + phone
- Owner: Orchestrator (+ imagery for plates)
- Status: **partial** — Policy Reset + sampled labels + demand/bill missing≠zero done; EF09 phone/Data/key/hydration code fixes landed; Fossils map triage + sector 390px re-measure + plates **open** on checklist §0 / 04 / 06

### EF04 — Local closure + cloud resume (2026-11-10)
- Owner: Orchestrator
- Status: **superseded by domain checklist** — local + cloud evidence recorded in availability doc; owner walks 01→10 for visual close
- Output: availability matrix; shell fixes; Follow; cloud loads; QA pack

### Held / owner (unchanged — not on shell critical path)
- Networks N07 — operator email; no further Networks UI until cleared layers
- Manufacturing Anatomy redesign; Product Ledger; regional GVA atlas
- Networks N07 / BX-BACK-004 (national maps); Jobs Industrial Lives (owner register); optional Imports 4.4b/4.5b + LNG pins; Consumption user-scenario; Energy Promise UI wire (draft `pledges.json` only)

- **Next:** Session **B** (domains 01→05 desktop click-through). Session A cloud spot-check **done** locally 2026-11-10 (see below). Do not claim Energy Gate 4 final until the checklist board is ticked.

### EF06 — Session A cloud verify + DB pool (2026-11-10)
- Owner: Orchestrator
- Status: **done (local cloud)** — Afford – Wholesale – Reserves – Resilience – Anatomy weights all populated from Supabase; Resilience EmptyStage root cause was Supabase `EMAXCONNSESSION` (session pool_size 15) under Energy SSR parallel fetches
- Output: `psycopg[binary,pool]` + shared `ConnectionPool` in `britain_exchange.db` (default max 8, `BX_DB_POOL_MAX`); FastAPI lifespan closes pool; `loadSeriesPack` one silent retry + log; Resilience stage draws if any ratio pack loads
- Evidence: postgres `store=` for the seven Session A series; weights Storage SHA matches local pin; browser figures recorded on [domain checklist](gate4-energy-domain-checklist-2026-11-10.md)
- Remaining: deploy pool to Railway and re-spot-check production; then Sessions B–C desktop/390px; pin delete after Railway proof

### EF07 — Menus 01–05 sweep (parallel to Session B – 2026-11-10)
- Owner: Orchestrator (read-only)
- Status: **done (note)** — [gate4-energy-menus-01-05-2026-11-10.md](gate4-energy-menus-01-05-2026-11-10.md)
- Output: Afford / Resilience / Imports view year pools **pass**; **P1** Fossils › Reserves year menu = union of 2P + oil_production → empty recoverable figures for 1970–72; S27 residuals P2 only
- Next: Energy agent or Session B polish — intersect Reserves years on oil_2p ∩ gas_2p (or equivalent) before Gate 4 final

### EF08 — Source feet S1 / formatSource (2026-11-10)
- Owner: Orchestrator
- Status: **done** — structure + Housing-voice rewrite
- Output:
  - Structure: every Energy Notes foot via `energySource` → `formatSource`; 47/47 views have geography + period; slash / mid-`·` geographies cleaned
  - Voice (Housing match): rewrote `citations.ts` so publisher – series reads like `MHCLG – Live Table 213` — expanded bare ET/DUKES/QEP/BRES/ASHE/TEC; table numbers stay inside the series name; multi-publisher lists publishers first (`DESNZ – ONS – …`). Cleaned period evidence of acronym-only labels and mid-string `·`
- Audit: [finalise](gate4-audit-energy-finalise-2026-11-10.md) S1/S10 Pass, E-FIN-07 done; checklist §0 Notes feet verified
- Next: none for source feet; Session B continues desktop click-through

### EF09 — UI bug batch (phone / Data / keys / hydration – 2026-11-10)
- Owner: Orchestrator
- Status: **done (code)** — browser re-measure still open on checklist §0 phone pass
- Output:
  - Jobs › Pay 390px: RankBars name column `minmax(0, …)` + wrap (shared `instrument.module.css`) — no more `max-content` page blow-out
  - Networks › Data: interconnector table uses `interconnectorAnnualSeries` (one row per year) under “annual sum of quarters”
  - Networks › Invisible Grid: uniquify SSEN substation/line ids in `loadNetworks` (operator pin reused `UNKNOWN` ids → 47 duplicate React keys)
  - Manufacturing › Data 390px: `.wrap` branch cells + fixed table layout under 560px so names wrap inside the stage
  - Renewables › Buildout: earliest capacity year from capacity series (not load-factor-only 2008)
  - Manufacturing › Anatomy: share/volume year pools capped to last complete IoP/output year (no default part-year 2026)
  - Fossils › North Sea: stable field count + `localeCompare(..., "en-GB")` sort; drop locale grouping on constant GWh copy
  - TimeChart default `gaps="dashed"` (Housing grammar) — empty stretches between observations draw as dashed, not blank (fixes Fossils coal mid-series hole among others)
- Next: Session C phone 390px sweep to confirm; Railway still on EF06

---

## Observation storage / uniqueness — Phase 1 – 2026-11-10

Audit: [audit-observation-storage-uniqueness.md](audit-observation-storage-uniqueness.md). QA: [../data/qa/qa_observation_identity_hash_2026-11-10.md](../data/qa/qa_observation_identity_hash_2026-11-10.md).

### OS01 — Note dictionary + identity_hash (Phase 1)
- Owner: Orchestrator
- Status: **done (production)**
- Output: `004` applied via batched RW transactions after Pro upgrade; `schema_migration` recorded; collision groups = 0

### OS02 — Phase 2 drop legacy unique / notes column
- Owner: Orchestrator
- Status: **done (production)**
- Output: `005` applied; `VACUUM FULL observation` (+ note table); loader/store already on join path
- Production measure after cutover: observation indexes **499 MB → ~196 MB pre-vacuum**, then full rewrite; see QA note
- Incident lesson: never one-shot fat DDL on Free Plan disk; Pro + batched `BEGIN; SET TRANSACTION READ WRITE; …` required while platform read-only lingered


### EF05 — Resume after storage cutover (2026-11-10)
- Owner: Orchestrator + Validation
- Status: cloud observation gaps closed; remaining visual/suppression checks open
- Output: six missing indicators loaded (1,450 rows, releases 174–179); all six FastAPI metadata/observations HTTP 200, store=postgres, notes preserved; weights verified from Storage with disk fallback disabled (1,110 rows; no duplicate Postgres copy). Source checks and registry catch-up recorded in `data/qa/qa_energy_finalise_sources_2026-11-10.md`.
- Follow: Policy Ledger → Generation History; Jobs Pay → Labour Landscape; Low-carbon Capacity → Generation History. Cloud-backed destinations verified. Networks hold unchanged.
- Validation: 38 web tests and TypeScript; six raw checksum/key checks; all earnings months and MPP numeric source cells; exact weights reproduction/additive checks and independent Section C samples.
- Remaining: browser access host unavailable, so desktop/390px inspection pending; Fossils suppression/glyph triage; full stale-menu sweep and deployed Railway verification; held owner content unchanged. Energy not Gate-4-final.

---

## Economy & Public Finance – Gate 1 orchestration – 2026-11-10

**Status:** Wave A **G3 complete** (2026-11-11) for Explorer UI + cloud Ready loads. Review Gate **locked**. **Wave B unblocked** for evidence kickoffs (still no Wave B UI until Wave B G2+G3).  
**Notion Control:** [Economy Sector Control](https://app.notion.com/p/414654717685811caf11f9bfb7b3ef83)  
**Sector:** [Economy & Public Finance](https://app.notion.com/p/40d65471768581419ceaefe6dec32ba2)  
**Overlap:** [economy-overlap-matrix.md](economy-overlap-matrix.md)  
**Wave A review:** [economy-wave-a-review-2026-11-11.md](economy-wave-a-review-2026-11-11.md)  
**Visual contract:** [economy-visual-contract.md](economy-visual-contract.md)  
**Kickoff template:** [agent-kickoff-economy-domain.md](agent-kickoff-economy-domain.md)  
**Orchestrator:** this chat  
**Rule (locked 2026-11-11):** Finish Wave A **G2** (done) and Wave A **G3** (Explorer build under shared shell + Review Gate visual contract) **before** opening Wave B (03·06·07). No parallel Wave B research while Wave A G3 is open.

Wave A production rail: Inflation – Wages – Growth – Debt (`sector-pages.ts`).

### EC-G1-01 — Notion Sector Control + domain stubs
- Owner: Orchestrator
- Status: done (2026-11-10)
- Output: Control Page + domains 01–10 under Economy workspace; sector status → Gate 1 in progress
- Notes: Wave A = 01·02·05·08; B = 03·06·07; C = 04·09·10

### EC-G1-02 — Overlap matrix + inventory
- Owner: Orchestrator
- Status: done (2026-11-10)
- Output: `docs/economy-overlap-matrix.md`
- Notes: 17 Economy pins mapped; Energy Jobs/BRES/ASHE manufacturing + Housing mortgage/CPI links recorded; recommend `business-investment` primary home in Domain 09

### EC-G1-03 — Repo artefacts (skill + kickoff template)
- Owner: Orchestrator
- Status: done (2026-11-10)
- Output: `.cursor/skills/economy-agent/SKILL.md` (no UI before Review Gate); `docs/agent-kickoff-economy-domain.md`

### EC-G1-04 — Wave A kickoffs (01 – 02 – 05 – 08)
- Owner: Orchestrator → Economy domain subagents
- Status: done (kickoffs 2026-11-10; artefacts returned 2026-11-11)
- Inputs: overlap matrix; existing `data/economy/` pins; Notion domain pages
- Output: kickoffs + `docs/handover-economy-01-inflation.md` – `…-02-wages.md` – `…-05-growth.md` – `…-08-debt.md`
- Notes: See EC-G2-WA

### EC-G1-05 — Visual elevation lab (orchestrator-owned)
- Owner: Orchestrator
- Status: done (lab + draft contract 2026-11-10)
- Output: `/design-lab/economy-elevation`; `docs/economy-visual-contract-draft.md`
- Notes: Winners fold into Review Gate visual contract only; production canvas still frozen

### EC-G2-WA — Wave A evidence review
- Owner: Orchestrator
- Status: done (2026-11-11)
- Output: [economy-wave-a-review-2026-11-11.md](economy-wave-a-review-2026-11-11.md)
- Decisions: NPEL → Domain 09; HF6X for debt%; AWE GB override approved in principle; L55O next CPIH rate pin; GDP re-pin before Growth Ready
- Notes: Four artefacts accepted; **not** G3; Validation P0 = `cpi-index` + debt trio

### EC-G2-VAL — Validation P0 (Wave A)
- Owner: Validation → Orchestrator Ready flip
- Status: **done** (2026-11-11)
- Output:
  - `data/qa/qa_report_cpi_index_2026-11-11.md` — pass → Ready ([registry](https://app.notion.com/p/41565471768581feb1d3e53475e9220a))
  - `data/qa/qa_report_public_sector_debt_trio_2026-11-11.md` — pass → Ready (HF6W / DZLS / NMFX)
  - Script: `src/validation/qa_economy_wave_a_p0_2026_11_11.py`
- Notes: W1 raw absent locally (gitignore); re-pin after 18/20 Nov releases

### EC-G2-PIN — Wave A+ pins L55O + HF6X
- Owner: Economy → Validation → Orchestrator
- Status: **done** (2026-11-11)
- Output:
  - `cpih-inflation` (L55O) Ready — QA `qa_report_cpih_inflation_2026-11-11.md`; 2026-09 = 3.6%
  - `public-sector-net-debt-percent-gdp` (HF6X) Ready — QA `qa_report_public_sector_net_debt_percent_gdp_2026-11-11.md`; 2026-09 = 94.0% (warn: OBR forecast tail)
- Notes: Unlocks CPI vs CPIH rate view + debt %GDP dial without deriving from ABMI

### EC-G2-GROWTH — Growth QNA + earnings Ready
- Owner: Economy → Validation → Orchestrator
- Status: **done** (2026-11-11)
- Output:
  - ABMI/IHXW/NPEL on **QNA** (2026-09-29); LZVB on PRDY (2026-08-17) — QA `qa_report_economy_growth_qna_2026-11-11.md`
  - IHXW: `zero_as_missing_before=1955-01-01` → 36 pre-1955 zeros → missing; first real 1955 Q1 = 2,936
  - AWE: geography override **K03000001 / Great Britain** on `nominal-earnings` + `real-earnings` — QA `qa_report_economy_earnings_2026-11-11.md`
  - Registry Ready flips: `real-gdp`, `real-gdp-per-head`, `business-investment`, `labour-productivity`, `nominal-earnings`, `real-earnings`
- Notes: Live ONS re-fetch blocked in this session (DNS); curated re-written from existing QNA/AWE pins. Re-pin ABMI/IHXW/NPEL after 12 Nov; LZVB + AWE after 17 Nov. Energy Prices joins earnings by year — GB code change is safe.

### EC-G2-CLOSE — Wave A G2 closed
- Owner: Orchestrator
- Status: **done** (2026-11-11)
- Output: Wave A domains 01·02·05·08 evidence + Validation Ready; Control board updated
- Notes: Review Gate + G3 still required before Wave B

### EC-G3-PREP — Review Gate → Wave A G3
- Owner: Orchestrator
- Status: **done** (2026-11-11)
- Inputs: `docs/economy-visual-contract-draft.md`; `/design-lab/economy-elevation`; Wave A Ready series
- Output: Locked [economy-visual-contract.md](economy-visual-contract.md); Wave A rail in `sector-pages.ts`
- Notes: Sage/straw by domain family; hero `containerPort` print; proof-tile rail until Economy REF_ICON set; ship order 01→08→05→02

### EC-G3-01 — Inflation domain (Changing Price of Britain)
- Owner: Orchestrator
- Status: **done** (2026-11-11)
- Output: `/economy?domain=inflation` (rate – index – data); CPI/CPIH switch; cloud-loaded MM23 quartet
- Notes: `chart_contract` CPIH flags fixed

### EC-G3-02 — Wages domain (Pay cheque vs prices)
- Owner: Orchestrator
- Status: **done** (2026-11-11)
- Output: `/economy?domain=wages` (real – pay vs prices – cash – data); GB≠UK chip
- Notes: Cloud-loaded AWE + CPIH

### EC-G3-03 — Growth domain
- Owner: Orchestrator
- Status: **done** (2026-11-11)
- Output: `/economy?domain=growth` (GDP – per head – productivity – data)
- Notes: QNA ABMI/IHXW + PRDY LZVB cloud-loaded; IHXW missing pre-1955

### EC-G3-04 — Debt domain (Debt dial)
- Owner: Orchestrator
- Status: **done** (2026-11-11)
- Output: `/economy?domain=debt` (dial measure switch – data); HF6X official %GDP
- Notes: Never derive %GDP from ABMI

### EC-G3-CLOSE — Wave A G3 closed
- Owner: Orchestrator
- Status: **done** (2026-11-11)
- Output: Four Wave A domains live under [economy-visual-contract.md](economy-visual-contract.md); Ready series in Supabase
- Notes: G4 structural audit still pending. Wave B evidence may start; Wave B UI still gated on B G2+G3.

### EC-G3-RAIL — Ten-domain rail + REF_ICON plate set
- Owner: Orchestrator (+ owner photo-refs)
- Status: **done** (2026-11-11) — **owner confirmed outlines/plates placed**
- Output: `sector-pages.ts` economy → 01–10; `REF_ICON_PLATES.economy*` (ten `i-ref-economy-*.png`); rail wired in `EconomyCanvas`
- Notes: Status from `ECONOMY_READY_DOMAINS`, never from packs. Wave B/C canvases still gated on their own G2+G3.

### EC-G4 — Structural consistency audit (Wave A Economy)
- Owner: Orchestrator
- Status: **done** (2026-11-11) — conditional close
- Output: [gate4-audit-economy-wave-a-2026-11-11.md](gate4-audit-economy-wave-a-2026-11-11.md)
- Notes: No P0. P1 partially closed by EC-DB-01/02 (Inflation + Wages Follow + `domain-sources.ts`). Remaining P1: Follows on Growth – Debt. P2: 390px measure; sage/straw on Growth/Debt.

### EC-WB-KICK — Wave B evidence kickoffs (03 – 06 – 07)
- Owner: Orchestrator → Economy domain subagents
- Status: **done** (kickoffs 2026-11-11)
- Output: [agent-kickoff-economy-03-employment.md](agent-kickoff-economy-03-employment.md) – […-06-tax.md](agent-kickoff-economy-06-tax.md) – […-07-spending.md](agent-kickoff-economy-07-spending.md)
- Notes: Evidence + Notion only — no Wave B canvases until each domain’s G2+G3

### EC-DB-CYCLE — Chronological deep briefs (Energy/Housing bar)
- Owner: Orchestrator
- Status: **Wave A done** (2026-11-11) — 01 – 02 – 05 – 08 elevated
- Inputs: Locked Wave A G3; Energy Prices-style deep briefs; owner chronological order
- Output: Notion deep brief + canvas elevation per domain before treating UI as “deep”
- Notes: Wave A order **01 → 02 → 05 → 08** complete. Wave B **03 → 06 → 07** only after each domain’s G2+G3. Wave B canvases still gated.

### EC-DB-01 — Inflation deep brief + elevation
- Owner: Orchestrator
- Status: **done** (2026-11-11)
- Output: Notion Domain 01 deep brief (*The Changing Price of Britain*); `connections/economy.ts` + `EconomyStageFollow`; `economy/domain-sources.ts`; Inflation tabs Categories / Everyday basket (`EmptyStage`); sage Data section breaks; ArrivalFrom on Economy explorer
- Notes: Follows — rate→Energy bill – index→Housing prices – data→Wages vs-prices. Re-pin after **18 Nov** CPI. Source feet: no CDID / `source_version` pin leaks (`economy/citations.ts`).

### EC-01-EDIT — Inflation editorial pass (brief 01–04)
- Owner: Orchestrator
- Status: **done** (2026-11-11)
- Output: *What £1 buys* rebuilt to brief 02 (Year + Measure; `PoundBuys` area-true instrument; cost-of-£1 `TimeChart`; derived, said so in Notes); public copy cleaned on all tabs (no pp / COICOP / planned-not-ready / owner notes); peak figure on Changing price; sage removed from Inflation + Wages Data (contract: paper only); sector band hero = night (template)
- Notes: Provisional bug fixed in EC-01-PROV (latest month only; charts plot final).

### EC-01-CLOSE — Inflation domain close
- Owner: Orchestrator
- Status: **done** (2026-11-11) — Categories + Everyday basket wired; provisional fixed; contributions shipped
- Done: tabs 01 Changing price – 02 What £1 buys – 03 What's driving it (contributions default + annual-rates lens) – 04 Everyday basket – Data
- Notes: Basket Notes state official statistics in development; pin ends Jan 2025. Charts / Data tables use **final** rows only.
- Editorial (Orchestrator, 2026-11-11): *What £1 buys* = two titled coin cards (`PoundBuys`, King Charles III reverses under Royal Mint permission — `docs/permissions/royal-mint-coins.md`; light/ink-numeral variant). *Everyday basket* = price-tag wall (`BasketWall`): Show menu + search over 326 items, year menus (January prices), Play the months, pinned till strip; featured ten drawn + 20 generic type plates (`basket-items.py`). Basket loads by January + per item (API caps 10k rows) — `basket-load.ts`. Public copy and Follow lines de-jargoned.
- Later (owner): tidy weaker plates (kettle, ticket, hammer, broccoli; scale of chair/bike/car); Clothing and Recreation not yet in the basket pin.

### EC-01-CONTRIB — CPIH contributions by COICOP division
- Owner: Economy / Orchestrator
- Status: **done** (2026-11-11) — Ready + cloud + UI
- Output: CDIDs L5H5–L5HG → `cpih-contribution-*` (165 months each); QA [qa_report_economy_01_contributions_2026-11-11.md](../data/qa/qa_report_economy_01_contributions_2026-11-11.md); Supabase releases 204–215; Categories Lens = Contributions | Annual rates
- Notes: Aug 2026 sum 3.28pp vs headline 3.3%. Rounding L5GO not pinned.

### EC-01-PROV — CPI/CPIH observation_status fix
- Owner: Economy / Orchestrator
- Status: **done** (2026-11-11)
- Output: `OnsTimeseriesConnector` marks latest month provisional only; older months `final`. Everyday basket archive all `final`. Reloaded headline quartet + 12 COICOP + basket to Supabase.
- Notes: Spot-check cloud: `cpi-inflation` 452 final / 1 provisional; basket 802 final.

### EC-01-COICOP — Ingest CPIH COICOP divisions
- Owner: Economy (Orchestrator CDID map)
- Status: **Ready** (2026-11-11) — cloud-loaded + UI wired
- Output: [economy-01-coicop-cdid-map.md](economy-01-coicop-cdid-map.md); 12 pins `cpih-inflation-*`; QA pass; Supabase releases 191–202; Inflation › What's driving it RankBars
- Notes: CPIH annual rates L55P–L55Z + L562 only.

### EC-01-BASKET — Official average prices (everyday basket)
- Owner: Economy
- Status: **Ready** (2026-11-11) — cloud-loaded + UI wired
- Output: `everyday-basket-average-prices` (802 obs); QA pass; Supabase release 203; Inflation › Everyday basket
- Notes: Official statistics in development; pin ends Jan 2025. Post-2025 live tool download still open. **Superseded by EC-01-BASKET-X** (Category1 expand).

### EC-01-BASKET-X — Everyday basket Category1 expand
- Owner: Economy → Validation → Orchestrator
- Status: **Ready** (2026-11-11) — ingest + QA pass + Supabase reload (release 203, 26 306 obs)
- Inputs: ONS shopping-prices pre-2025 xlsx; Orchestrator Category1 allowlist
- Output: `everyday-basket-average-prices` (26 306 obs, 326 items); `curated/items.json`; QA [qa_report_everyday_basket_expand_2026-11-11.md](../data/qa/qa_report_everyday_basket_expand_2026-11-11.md); kickoff [agent-kickoff-validation-economy-01-basket-expand.md](agent-kickoff-validation-economy-01-basket-expand.md)
- Notes: Groups = Food and drink (+ establishments) – Household items – Services – Health – Transport. Original 10 slug overrides kept. Clothing / Recreation excluded. Search UI owner-owned (no `web/` in this task).

### EC-DB-02 — Wages deep brief + elevation
- Owner: Orchestrator
- Status: **done** (2026-11-11)
- Output: Notion Domain 02 deep brief (*Pay cheque vs prices*); Wages Follows; Wage ladder `EmptyStage`; sage Data breaks
- Notes: Follows — real→Inflation CPIH – vs-prices→Inflation index – cash→Energy afford – data→Energy Jobs pay. Re-pin after **17 Nov** AWE. National ASHE planned-not-ready.

### EC-DB-02b — Wages – The Value of Work
- Owner: Orchestrator
- Status: **done** (2026-11-11)
- Inputs: Notion Domain 02 §7 approved refinement; Ready `real-earnings` (A2FC)
- Output: `/economy?domain=wages&view=value` — Compare year menu; distance-to-peak figures; TimeChart peak/year rules; exact levels table; Follow → Inflation CPIH
- Notes: Final months only. Peak = observed high in pin. ASHE ladder still EmptyStage.

### EC-DB-05 — Growth deep brief + elevation
- Owner: Orchestrator
- Status: **done** (2026-11-11)
- Output: Notion Domain 05 deep brief locked; `/economy?domain=growth` tabs produce – ledger – productivity – revisions – data; Follows → Energy Jobs productivity – Debt dial – Wages real; provisional = latest quarter only (reloaded)
- Notes: Live vintage stamp updated 2026-11-14 → **PN2 2026-11-12** (ref yr 2024, through 2026 Q3). Productivity half of BX-BACK-005 still waits on **17 Nov** PRDY.

### EC-05-REPIN-GDP — Post-12-Nov GDP first estimate (BX-BACK-005 half)
- Owner: Economy → Validation → Orchestrator
- Status: **done** (2026-11-14) — GDP half closed; productivity half still open
- Output: Live source switched **QNA→PN2** (QNA stayed on 2026-09-29; PN2 published Q3). Re-pinned `real-gdp` / `real-gdp-per-head` / `business-investment`; Supabase releases **225** / **226** / **224**; Storage archive `raw/2026-11-14/*_pn2.json`; QA [qa_report_economy_05_gdp_repin_2026-11-14.md](../data/qa/qa_report_economy_05_gdp_repin_2026-11-14.md) **pass**; Produce Notes stamp → PN2 2026-11-12
- Spot: ABMI 2026 Q3 = 749 999 (£m); QoQ ~+0.7% / YoY ~+1.9% vs [ONS bulletin](https://www.ons.gov.uk/economy/grossdomesticproductgdp/bulletins/gdpfirstquarterlyestimateuk/julytoseptember2026)
- Notes: Revisions pack still Aug-PN2 vs Sep-QNA rebase (BX-BACK-008). Prefer QNA again only when its `releaseDate` is newer than PN2.

### EC-DB-05c — Growth §7 refine (Produce – Ledger – Engine honesty)
- Owner: Orchestrator
- Status: **done** (2026-11-11) — UI refinements; release-gated work on Notion Cross-sector backlog
- Output: Produce measure definitions + vintage Notes; Growth Ledger **From** baseline menu (2019 Q4 default – 2008 – 1990 – 1979 – 1955; URL `base`); Data cells body type (no `bo-fig`)
- Parked → [Cross-sector backlog](https://app.notion.com/p/41465471768581a5bef6d539d77dad53): **BX-BACK-005** GDP/productivity re-pins + vintage-band rebuild – **BX-BACK-007** Anatomy GVA – **BX-BACK-008** full Revision Archive
- Notes: IHXW pre-1955 already blank in curated (not charted as zero). Structural audit still open after Wave A polish. **BX-BACK-006 closed** by EC-05-HOURS.

### EC-05-HOURS — Productivity hours (LZVA) + Engine UI
- Owner: Economy → Validation → Orchestrator
- Status: **Ready** (2026-11-11)
- Output: `labour-productivity-hours` (221 obs, LZVA/PRDY); connector `economy.connectors.labour_productivity_hours`; QA [qa_report_labour_productivity_hours_2026-11-11.md](../data/qa/qa_report_labour_productivity_hours_2026-11-11.md); Supabase release **223**; registry [Ready](https://app.notion.com/p/41565471768581e788f5d9373c99e34c); Growth › Productivity Engine dual chart (hours + output per hour)
- Notes: Same periods as LZVB; accounting split labelled (not causal; not ABMI). Re-pin with LZVB after **17 Nov** (BX-BACK-005). Design lock: Produce/Ledger keep total output; Engine stays hours+OPH only (not GDP on the same instrument).

### EC-05-DATA — Next Economy data wave (output index – Anatomy – Revisions)
- Owner: Economy (later)
- Status: **partial** — Anatomy GVA ingest done (EC-05-GVA); Engine output + full Revision Archive still open
- Output: [agent-kickoff-economy-05-data-wave.md](agent-kickoff-economy-05-data-wave.md)
- Scope remaining: (1) pin ONS **productivity output** index (BX-BACK-009); (2) dated GDP vintages for full Revision Archive (BX-BACK-008)
- Notes: Do not invent output from ABMI.

### EC-05-GVA — Industry GVA by SIC section (BX-BACK-007)
- Owner: Economy → Validation → Orchestrator
- Status: **Ready** (2026-11-14) — ingest + Validation pass + Anatomy UI live
- Output: `gva-by-industry-section` (7098 obs); connector `economy.connectors.gva_by_industry_section`; source [GDP(O) LLA](https://www.ons.gov.uk/economy/grossdomesticproductgdp/datasets/ukgdpolowlevelaggregates/current) release 2026-11-12; Supabase release **230**; QA [qa_report_gva_by_industry_section_validation_2026-11-14.md](../data/qa/qa_report_gva_by_industry_section_validation_2026-11-14.md); registry [Ready](https://app.notion.com/p/4186547176858181a65bd3ad760c924a)
- UI: `/economy?domain=growth&view=anatomy` — RankBars shares (current prices) – ChangeRows vs compare quarter – Data table – `anatomy-model.ts`
- Spot: 2026 Q3 current-price Total GVA 726 868 £m; A–T sum within £1; Manufacturing C ≈ 8.4% (not L4NT)
- Notes: `kind=current_price` → API `category`; `series=` = section letter. Do not fork Energy `manufacturing-share-of-gva`.

### EC-DB-05b — Growth vintage-band store
- Owner: Economy (+ Orchestrator UI)
- Status: **done** (2026-11-11)
- Output: `economy.connectors.gdp_vintage_band` → `data/economy/gdp-vintage-band/curated/band.json`; pack id `economy.gdp-vintage-band` in `PACK_REGISTRY` + Storage (`--keep-local`); Growth › Revisions plots PN2 vs QNA rebased to 2019 Q4 = 100 (GDP – per head)
- Notes: Absolute £ levels kept in spot table only (ratio ~1.045). Do not overlay levels.
- **Rebuilt 2026-11-14:** vintages are now `first` (PN2 2026-08-12, 2023 prices) vs `latest` (PN2 2026-11-12, 2024 prices), spot at the shared latest quarter (2026 Q2). The 12 Nov PN2 carried the 29 Sep QNA history unchanged (max index diff 0.00), so QNA-vs-Nov would plot two identical lines. Pack pushed to Storage (`--keep-local`). UI ids `pn2`/`qna` → `first`/`latest`; copy is plain words (no PN2/QNA on screen).

### EC-V-05b — Validation Growth vintage-band
- Owner: Validation
- Status: **done** (2026-11-11)
- Output: [qa_report_economy_05_vintage_band_2026-11-11.md](../data/qa/qa_report_economy_05_vintage_band_2026-11-11.md) — **pass** (19/19); kickoff [agent-kickoff-validation-economy-05-vintage-band.md](agent-kickoff-validation-economy-05-vintage-band.md)
- Notes: Rebased indexes trusted for Revisions; rebuild pack after 12 Nov GDP re-pin.

### EC-G4-05 — Growth Gate 4 structural + Validation roll-up
- Owner: Orchestrator (+ Validation priors)
- Status: **done** (2026-11-15)
- Output: [gate4-audit-growth.md](gate4-audit-growth.md) – [qa_economy_domain05_gate4_2026-11-15.md](../data/qa/qa_economy_domain05_gate4_2026-11-15.md)
- Cleanups: Follow on Anatomy → Employment industry – Revisions → Produce; Stage Follow on all six views
- Notes: connections tests 23/23; calendar PRDY **17 Nov** remains; full Revision Archive deferred

### Review — Economy Domain 05 (complete)
- **Shipped:** Gates 2–4 – Produce – Ledger – Anatomy – Productivity – Revisions (two-vintage) – Data – Follows complete
- **Calendar:** Re-pin LZVB + LZVA after **17 Nov 2026**
- **Deferred:** Full Revision Archive – Engine output index – regional GVA
- **Next:** Wave B Tax/Spending polish – Wave C

### EC-DB-08 — Debt deep brief + elevation
- Owner: Orchestrator
- Status: **done** (2026-11-11)
- Output: Notion Domain 08 deep brief (*What Britain owes*); `/economy?domain=debt` tabs dial – borrowing – interest – data; Follows → Growth ledger/data; PSF `observation_status` fixed (latest month only provisional) + cloud reload releases 49–51 / 188; 12-month rolling sums labelled derived
- Notes: HF6X official only. Re-pin after **20 Nov** PSF.

### EC-DB-08b — Debt §7 visual refinement (approved 2026-11-12)
- Owner: Orchestrator (+ Validation for stock-flow bridge)
- Status: **done** (2026-11-14) — Cost of Debt + CG Cash to debt + Gate 4; open tail: PSF re-pin **20 Nov**
- **2026-11-14 (owner-approved):** Tab **Cash to debt** shows the **central government** cash-to-debt bridge (REC3) — `cg-cash-debt-reconciliation` loaded to Postgres (release **236**) + archived; `debt-bridge-model.ts`; Period menu (last twelve months – financial years from 2000/01); RankBars cash → named adjustments with Change in debt as the reference; 12-month-sum TimeChart; Data tab FY table. Scope stated on screen as central government; not labelled public sector. Tab order: owes – who owns – anatomy – repayment – borrowing – cash to debt – interest – data. Plain-word pass on dial / borrowing / interest labels and Notes.
- **2026-11-14 visual pass (owner-directed):** Follow lines in plain words; Data tab tiles = tables / latest month / release; Ownership groups holders under 0.5% as "Other holders"; Anatomy replaces the 4-quarter stack (three fills) with ChangeRows Q1→selected quarter, basis menu "Held outside government / All in issue", no "uplifted nominal" on screen; Repayment leads with the 10-year bars, line chart = All gilts + index-linked reference (conventional dropped), Reset hidden on views without controls; Cost of debt = one chart (12-month sum ink, month reference) matching Borrowing, Scope tile → "A year earlier" 12-month sum; Machine 12-month chart from 2010. Open: active-tab style renders blank in headless Chromium on every tab — check in Arc.
- Inputs: Notion Domain 08 §7 + §8 data work order; live `/economy?domain=debt`; cloud Ready HF6W / HF6X / DZLS / NMFX
- Tasks:
  1. **EC-DB-08b-1…3** Dial / Cost of debt / conceptual Machine — **done** (Cost of Debt: separate month + 12m panels; CG scope Notes)
  2. **EC-DB-08b-3v** PSNB→PSND sample — **done – fail** → [qa_report_economy_08_borrowing_machine_2026-11-14.md](../data/qa/qa_report_economy_08_borrowing_machine_2026-11-14.md)
  3. **EC-DB-08c** Official reconciliation evidence (Notion §8) — **done** (see below)
  4. **EC-DB-08b-4** Re-pin PSF after **20 Nov 2026**
  5. **EC-DB-08b-5** Structural audit — **done** 2026-11-14 → [gate4-audit-debt.md](gate4-audit-debt.md)
- Do not: invent residual; numeric public-sector Machine; Fiscal Balance without 06/07

### EC-DB-08c — Borrowing Machine official reconciliation evidence (Option 1)
- Owner: Economy → Validation → Orchestrator
- Status: **done** (2026-11-14) — evidence Ready; gate = CG cash/debt only; **numeric public-sector Machine deferred**
- Output:
  - Source matrix [economy-08-borrowing-machine-source-matrix.md](economy-08-borrowing-machine-source-matrix.md)
  - Decision memo [economy-08-borrowing-machine-decision-memo.md](economy-08-borrowing-machine-decision-memo.md)
  - Package `data/economy/cg-cash-debt-reconciliation/` (Appendix A + 14 REC3 CDIDs; 5343 obs)
  - Connector `economy.connectors.cg_cash_debt_reconciliation`
  - QA [qa_report_economy_08_cg_cash_debt_rec3_2026-11-14.md](../data/qa/qa_report_economy_08_cg_cash_debt_rec3_2026-11-14.md) — **pass** (disk+live pin, re-parse, identity 317/317 from 2000-04, Appendix A FY samples £0)
  - Kickoff closed: [agent-kickoff-economy-08-borrowing-machine.md](agent-kickoff-economy-08-borrowing-machine.md)
- Gate: verified **central-government** M98R+adj=MW4W only — may later name a separate CG cash/debt instrument; **not** public-sector Borrowing Machine
- Residual Orchestrator: registry row + optional cloud load for REC3; PSF re-pin 20 Nov
- Do not: UI numeric public-sector Machine; conflate with Debt Anatomy / ownership / repayment (EC-DB-08d)

### EC-V-08c — Validation REC3 CG cash/debt package
- Owner: Validation
- Status: **done – pass** (2026-11-14)
- Output: [qa_report_economy_08_cg_cash_debt_rec3_2026-11-14.md](../data/qa/qa_report_economy_08_cg_cash_debt_rec3_2026-11-14.md) – script `validation.qa_economy_08_cg_cash_debt_rec3_2026_11_14`
- Notes: Pre-2000-04 monthly gaps are official (workbook); not a connector fail. Re-run after 20 Nov PSF.

### EC-DB-08d — What Britain Owes – Debt Anatomy / Ownership / Repayment
- Owner: Economy → Validation → Orchestrator G3
- Status: **done** (2026-11-14) — G2 curated + Validation pass + cloud **231–235** + G3 UI + Gate 4
- Views: `/economy?domain=debt&view=anatomy|ownership|repayment` — [UI](0695d331-2624-4bd8-9f0f-29f837b1e77f)
- Packages: `dmo-gilts-in-issue` – `dmo-gilt-future-redemptions` – `gilt-holdings-by-sector` – `dmo-debt-portfolio-composition` – `dmo-government-holdings` (Data tab only)
- QA: `data/qa/qa_report_economy_08_dmo_d8b_d1a_2026-11-14.md` – `…_debt_ownership_2026-11-14.md`
- Gate 4: [gate4-audit-debt.md](gate4-audit-debt.md) — Follow edges + Cash to debt label + `dmo_pins` checksum share
- Open (non-blocking): registry rows; ONS CDIDs; NS&I panel; PSF re-pin **20 Nov**
- Deferred: numeric public-sector Borrowing Machine; invent totals ≠ HF6W

### EC-02-PROV — AWE observation_status fix
- Owner: Economy / Orchestrator
- Status: **done** (2026-11-11)
- Output: Offline re-curate `nominal-earnings` / `real-earnings` → latest month provisional only; cloud reload (releases 179 / 52). Fixes empty Wages charts that filtered to `final`.
- Notes: Same root cause as EC-01-PROV / Debt PSF — curated written before mark_latest applied.

### EC-02-ASHE — National Wage ladder (ASHE Table 1)
- Owner: Economy / Orchestrator
- Status: **done** (2026-11-11)
- Output: `ashe-national-earnings` from `ashetable12026provisional.zip`; connector `economy.connectors.ashe_national_earnings`; QA pass; cloud release **217**; `/economy?domain=wages&view=ladder` RankBars (All / Full-Time); Follow → Energy Jobs Pay
- Notes: Spot All median **£673.1** – Full-Time **£811.2**. UK ≠ GB AWE. Manufacturing Table 4 stays Energy. Re-pin on 2026 revised.

### EC-02-GEO — Geography of Pay (ASHE Table 7 workplace)
- Owner: Economy / Orchestrator
- Status: **done** (2026-11-11)
- Output: `ashe-regional-earnings` from `ashetable72026provisional.zip`; connector `economy.connectors.ashe_regional_earnings`; QA pass; cloud release **218**; `/economy?domain=wages&view=geography` RegionMap + RankBars (English regions) + nations RankBars; Coverage All / Full-Time; Follow → Wage ladder + Energy Jobs Pay
- Notes: Workplace ≠ residence (Table 8 deferred). Spot Full-Time UK **£811.2** – London **£1038.1**. LA rows curated for later AreaMap. Re-pin on 2026 revised.

### EC-02-ASHE-B — Wages domain data completion (ASHE extensions)
- Owner: Economy
- Status: **done – Validation PASS – Ready** (2026-11-11)
- Output (no frontend):
  1. `ashe-national-earnings` — 2026 provisional + 2025 revised; sheets All / Full-Time / Part-Time; **72** obs; cloud release **220**; QA `data/qa/qa_report_ashe_national_earnings_2026-11-11b.md`
  2. `ashe-regional-earnings` — 2026 provisional + 2025 revised workplace Table 7.1a; **1576** obs; cloud release **222**; QA `…_regional_earnings_2026-11-11b.md`
  3. `ashe-industry-earnings` **(new)** — Table 4.1a SIC sections A–U; median/mean/percentiles; All + Full-Time; both editions; **954** obs; cloud release **219**; QA `…_industry_earnings_2026-11-11.md`
  4. `ashe-region-industry-earnings` **(new)** — Table 5.1a workplace region × SIC section medians; 2026 provisional; **402** obs; cloud release **221**; QA `…_region_industry_earnings_2026-11-11.md`
- Entrypoints: `economy.connectors.ashe_national_earnings` – `ashe_regional_earnings` – `ashe_industry_earnings` – `ashe_region_industry_earnings` (+ shared `ashe_common.py`)
- Archive: Storage push `--keep-local` for all four packs under `data/economy/`
- **Manufacturing boundary:** Energy `ashe-manufacturing-earnings` remains authoritative for manufacturing Jobs Pay (section C + divisions 10–33). Economy Table 4 pack loads all sections including C for Wages — link only; do not fork Energy.
- Coverage gap: Table 5.1a has no England / NI × section cross-tabs (regions + Wales + Scotland only). Table 8 residence deferred.
- **Validation (2026-11-11):** Independent sample QA **pass** — script `src/validation/qa_economy_02_ashe_b_2026_11_11.py`; report `data/qa/qa_report_economy_02_ashe_b_2026-11-11.md`. Registry Status → **Ready** (all four). Spots: national All median 673.1/641.7; PT 288.1; FT London 1038.1/959.5; FT Manufacturing C 808.6/774.0 (= Energy); London×C 947.2.

### EC-V-02-ASHE-B — Validation ASHE-B Ready flip
- Owner: Validation
- Status: **done** (2026-11-11)
- Output: `data/qa/qa_report_economy_02_ashe_b_2026-11-11.md` – Notion Ready on national / regional / industry / region-industry
- Notes: No data edits. UI may now treat multi-year + industry series as trusted.

### EC-CTRL — Economy control-density parity (Energy frame)
- Owner: Orchestrator
- Status: **done** (2026-11-15)
- Output: Generation-style **From** / Month / **Series** menus where Ready packs already hold history; Data tabs show one full series (no 24-row truncate). Shared helper `web/src/brand/economy/series-window.ts`.
- Shipped: Debt (From + Data Series) – Inflation (From + categories Month + Data Series) – Growth (produce From via `start` + Data Series) – Wages (Data Series) – Employment (From on rates/inactive/hours/vacancies + Data Series)
- Skipped (honest): Tax/Spending prep EmptyStages; MultiMenu / ExactRegister; chart `showTable={false}` kept (Energy convention)

### Review — Economy deep-brief cycle (01 – 02 – 05 – 08)
- **Shipped:** Inflation – Wages – Growth **Gate 4 closed** ([gate4-audit-growth.md](gate4-audit-growth.md)) – Debt **Gate 4 closed** – Employment **Gate 4 closed**
- **Shipped (08):** Dial – anatomy – ownership – repayment – borrowing – **Cash to debt** – Cost of debt – Data; Follows complete; numeric PS Machine deferred
- **Shipped (05):** Produce – Ledger – Anatomy – Productivity Engine – Revisions (two-vintage) – Data; Follows complete
- **Shipped (03):** Workforce – Rates – Outside – Industry plates – Hours – Vacancies – Geography – Data
- **Shipped (control density 2026-11-15):** EC-CTRL — From / Month / Data Series across Debt – Inflation – Growth – Wages – Employment
- **Next:** Wave B Tax/Spending polish; calendar re-pins (**17 Nov** LMS + PRDY productivity – **20 Nov** PSF)
- **Still deferred:** Numeric public-sector Borrowing Machine; full Growth Revision Archive. (Employment underemployment UI + occupation closed 2026-11-15 — EC-G2-03d)
- **Blockers for user:** none — Domains 03 – 05 – 08 Gate 4 closed barring calendar re-pins

---

## Economy – Employment British firms (ex-Trade) · 2026-11-26

- Owner: Orchestrator
- Status: **done**
- Output: Trade Landscape + Births & deaths combined into Employment › **British firms** (`view=firms`); pack fields on `EmploymentPack`; Trade figure strip ≤3; legacy `investment&view=landscape|births` → `employment&view=firms`.
- Notes: Enterprises ≠ jobs honesty kept in Notes + Follow.

## Economy & Public Finance – Domain 03 Employment & Labour Market – 2026-11-14

Follow [03 – Employment & Labour Market](https://app.notion.com/p/414654717685813fb55ad2fc81cd4e4f). Kickoff: [agent-kickoff-economy-03-employment.md](agent-kickoff-economy-03-employment.md).

**Domain 03 question (provisional):** Who is in work in Britain, who is inactive, and how has the labour market changed?

**Flagship (Notion-locked):** **The British Workforce** — working-age composition (employed / unemployed / inactive). Signature second: **Outside the Workforce**.

**Views:** workforce – rates – inactive – industry – hours – vacancies – geography – **British firms** – data

**Status:** **complete** (2026-11-15) — Gates 2–4. Gate 4: [gate4-audit-employment.md](gate4-audit-employment.md) – Validation roll-up `data/qa/qa_economy_domain03_gate4_2026-11-15.md`.  
**Updated:** 2026-11-26 (British firms tab from Trade)  
**Orchestrator:** this chat  
**Rule:** Rates do not compose a population. Flagship uses matched official **counts**. Link Energy Jobs manufacturing — never fork. Underemployment UI deferred; EMP04 occupation labelled gap. Firms are enterprises, not jobs.

### EC-G2-03 — Employment Phase 0 evidence gate
- Owner: Economy → Validation → Orchestrator
- Status: **done** (Economy Phase 0, 2026-11-14) — Validation QA still open
- Inputs: Notion Domain 03 deep brief; kickoff; pins `employment-rate` (LF24) – `economic-inactivity-rate` (LF2S) last retrieved 2026-11-03 / release 2026-10-19; overlap matrix
- Output:
  1. Re-pin LF24 + LF2S vs latest LMS; provisional = latest month only
  2. Count/rate inventory (CDIDs) for employed – unemployed – inactive – economically active — same age/geo/SA basis
  3. Companion registry rows + ingest for any series required to prove flagship composition (or explicit Blocked if ONS does not publish matched counts)
  4. Gap list for Outside the Workforce – industry/occupation – hours – vacancies – geography (planned-not-ready unless scoped)
  5. Four artefacts → `docs/handover-economy-03-employment.md`; Notion plan checkboxes updated
- Do not: frontend; fork Energy manufacturing / BRES; invent rate→composition; claim claimant count = ILO unemployment
- **Economy status note (2026-11-14):**
  - Re-pinned LF24 + LF2S (`raw/2026-11-14/`); ONS release still **2026-10-19**; checksums unchanged vs 2026-11-03 pin; spots Jul 2026 (Jun–Aug) **75.3%** / **20.9%**; `observation_status` fixed to **latest month provisional only**
  - Flagship composition **proven** from matched UK 16–64 SA counts: LF2G 32,823 + LF2I 1,675 + LF2M 9,091 = 43,589 (~LF2O 43,590)
  - New indicators ingested + registry → Validation: `employment-level` (LF2G), `unemployment-level` (LF2I), `economic-inactivity-level` (LF2M), `unemployment-rate` (LF2Q, not MGSX)
  - Handover: `docs/handover-economy-03-employment.md` – Notion Domain 03 Phase 0 checkboxes + experience states updated
  - Next LMS release **17 Nov 2026** — re-pin all six after bulletin
  - **Next:** Validation task VAL-EC-03-LMS (sample QA vs A02 SA / Oct 2026 bulletin → `data/qa/`) before Ready / G3

### EC-DB-03 — Employment deep brief (Orchestrator)
- Owner: Orchestrator
- Status: **done** (Notion elevated 2026-11-14) — G3 UI still gated on Validation Ready + Review
- Output: Notion Domain 03 deep brief (six experiences – phased programme – evidence gate); kickoff refreshed
- Notes: Canvas `/economy?domain=employment` only after G2 Ready + Review + G3 authorisation

### VAL-EC-03-LMS — Validation LMS flagship set
- Owner: Validation → Orchestrator (subagent hit weekly usage limit; Orchestrator completed QA)
- Status: **done – pass** (2026-11-14)
- Inputs: [handover-economy-03-employment.md](handover-economy-03-employment.md) – kickoff [agent-kickoff-validation-economy-03-lms.md](agent-kickoff-validation-economy-03-lms.md)
- Series: LF24 – LF2S – LF2G – LF2I – LF2M – LF2Q (UK 16–64 SA; release 2026-10-19)
- Output: [qa_report_economy_03_lms_2026-11-14.md](../data/qa/qa_report_economy_03_lms_2026-11-14.md) — **50/0/0 pass**; script `validation.qa_economy_03_lms_2026_11_14`
- Notes: Bulletin confirms LF24 75.3% / LF2S 20.9%; composition 43,589 vs LF2O 43,590; LF2Q 4.9% kept distinct from bulletin 16+ 4.7%. Registry → **Ready** (all six).
- Do not: edit curated; frontend; Energy manufacturing QA as Economy

### EC-03-CLOUD — Cloud load LMS six
- Owner: Orchestrator
- Status: **done** (2026-11-14)
- Inputs: Ready packages under `data/economy/{employment,unemployment,economic-inactivity}-*/`
- Output: Supabase via `load_ready --via-rest` — releases **45–46** (rates) – **237–240** (levels + LF2Q); 666 obs each
- Notes: Production UI may read these without local files

### EC-G3-03 — The British Workforce (flagship UI)
- Owner: Orchestrator
- Status: **done** (2026-11-14)
- Output: `/economy?domain=employment` — views workforce – rates – inactive (EmptyStage) – data; `EmploymentCanvas` + `workforce-model`; pack load + Follows (Wages – Energy Jobs)
- Notes: Composition from LF2G/LF2I/LF2M only; rates tab labels denominators; GB≠UK chip in Follow honesty

### EC-G4-03 — Employment Gate 4 structural + Validation roll-up
- Owner: Orchestrator (+ Validation priors)
- Status: **done** (2026-11-15)
- Output: [gate4-audit-employment.md](gate4-audit-employment.md) – [qa_economy_domain03_gate4_2026-11-15.md](../data/qa/qa_economy_domain03_gate4_2026-11-15.md)
- Cleanups: Follow on inactive – hours – vacancies – geography; Hours Notes honesty (EMP16/YCCX Ready not drawn); `sector-pages` series list; industry specimen wall restored
- Notes: connections tests 23/23; no curated rewrites

### Review — Economy Domain 03 (complete)
- **Shipped:** Gates 2–4 – Workforce – Rates – Outside the Workforce (incl. discouraged) – Working Week – Demand – Industry (JOBS02 + plates) – Geography (HI00) – Data – Follows complete
- **Closed 2026-11-15 (EC-G2-03d):** Underemployment + involuntary part-time drawn on Working Week; occupation ingested from Nomis APS (EMP04 discontinued) and drawn on What Britain Does for Work
- **Calendar:** Re-pin LMS / HI00 / EMP16 / YCCX / APS after **17 Nov 2026**
- **Next:** Wave B Tax/Spending polish – Wave C

### EC-G2-03c — Employment labelled gaps (Economy)
- Owner: Economy → Validation → Orchestrator
- Status: **done – Ready + cloud** (2026-11-15)
- Kickoff: [agent-kickoff-economy-03-gaps.md](agent-kickoff-economy-03-gaps.md)
- Handover: [`handover-economy-03-gaps.md`](handover-economy-03-gaps.md)
- Owns: JOBS02 industry sections – underemployment – discouraged levels
- Do not: React; fork Energy manufacturing; invent discouraged from %; invent shares of DYDC; Geography atlas (Regions owns)
- **Economy status note (2026-11-15):**
  - `workforce-jobs-by-industry` — JOBS02 WFJ SA, sections A–T + total. 2026 Q2 total **36,734** (matches DYDC), manufacturing **2,460** (matches Energy JWR7). Section sum 36,733 (rounding). No shares stored.
  - `underemployment` — EMP16 NSA, aged 16+, **people** (banner says thousands; rate identity holds). Apr–Jun 2026 level **2,768,796**. No SA twin.
  - `involuntary-part-time` — YCCX, thousands SA, UK: All. Jul 2026 = **915**.
  - `inactivity-reason-discouraged` — LFL8, the INAC01 SA all-persons level. Jul 2026 = **30**. Seven reasons sum **9,090** vs LF2M **9,091**.
  - `inactivity-reason-discouraged-rate` — LF77 **0.3%**. Not a level. Do not multiply by LF2M.
  - Not ingested: EMP04 occupation (LFS people by SOC); JOBS02 employee/self-employment/NSA sheets; EMP16 overemployment; LF8B wants-a-job subset (Jul 2026 = 19).
  - Registry: five rows → Ready after Validation. Cloud releases **255–259**.

### EC-G2-03d — Occupation + Working Week UI (Economy → Validation → Orchestrator)
- Owner: Economy (ingest) – Validation (QA) – Orchestrator (G3 UI)
- Status: **done – Ready + cloud + UI** (2026-11-15)
- Handover: [handover-economy-03-occupation.md](handover-economy-03-occupation.md)
- **EMP04 is discontinued** (ONS, last edition Apr–Jun 2018). Source is the official successor: Nomis APS `NM_17_5` / `aps210`.
- `employment-by-occupation` — nine SOC 2020 major groups, UK, 16+, people + share + denominator, rolling twelve-month windows from Jan–Dec 2021. Jul 2025–Jun 2026: Professional **27.2%**, all in employment **33,470,000**. 361 rows. People, not jobs.
- Validation: [qa_report_economy_03_occupation_2026-11-15.md](../data/qa/qa_report_economy_03_occupation_2026-11-15.md) **15/0/0**. Cloud: Postgres 361 rows – archive pushed, local deleted.
- UI: Working Week — want-more-hours rate (EMP16) + part-time-could-not-find-full-time (YCCX) panels, figure strip Average hours – Part-time – Want more hours, Notes rewritten. What Britain Does for Work — occupation `RankBars` (latest final window). Data — three new series. `tsc` / `eslint` clean; headless desktop 1440 inspected vs Energy Consumption.
- Open: Notion registry row for `employment-by-occupation` (MCP cannot open the registry); SOC 2010 windows not bridged.

### RG-EMP-GEO — Geography of Employment (Regions)
- Owner: Regions → Validation → Orchestrator
- Status: **done – Regions hand-off** (2026-11-15)
- Kickoff: [agent-kickoff-regions-employment-geography.md](agent-kickoff-regions-employment-geography.md)
- Handover: [handover-regions-employment-geography.md](handover-regions-employment-geography.md)
- **Shipped:** HI00 three series – release **2026-10-20** – sha `ff374cf9…` – 5343 rows each – employment 16–64 **column fix** (was 16+ mis-parse) – ILO unemployment 16+ – inactivity 16–64

### VAL-RG-EMP-GEO — Validation HI00 regional labour
- Owner: Validation → Orchestrator (in-orchestrator)
- Status: **done – pass** (2026-11-15)
- Output: [qa_report_regions_employment_geography_2026-11-15.md](../data/qa/qa_report_regions_employment_geography_2026-11-15.md) — **59/0/0**
- Notes: NE employment **70.5** (not ~55.3); all 13 geos × 3 measures match bulletin Jun–Aug 2026; cloud releases **252–254**

### EC-G3-03-GEO — Economy Geography tab (Orchestrator)
- Owner: Orchestrator
- Status: **done** (2026-11-15)
- Output: `/economy?domain=employment&view=geography` — RankBars + ChangeRows; measure control (employment / unemployment / inactivity); Regions HI00 packs via API (no Economy fork)
- Notes: No UK/GB invent; Claimant≠ILO; Stage Follow on

### EC-VAL-03-GAPS — Validation Economy 03c packs
- Owner: Validation → Orchestrator (in-orchestrator)
- Status: **done – pass** (2026-11-15)
- Output: [qa_report_economy_03_gaps_2026-11-15.md](../data/qa/qa_report_economy_03_gaps_2026-11-15.md) — **24/0/0**
- Notes: JOBS02 total 36,734 + C 2,460; EMP16 people identity; YCCX 915; LFL8 30; LF77 0.3 not ×LF2M; seven reasons 9,090 vs LF2M 9,091

### EC-03c-CLOUD — Cloud load gap packs
- Owner: Orchestrator
- Status: **done** (2026-11-15)
- Releases: **255** discouraged – **256** discouraged-rate – **257** involuntary-part-time – **258** underemployment – **259** workforce-jobs-by-industry

### EC-G3-03-GAPS — Industry + discouraged UI
- Owner: Orchestrator
- Status: **done** (2026-11-15)
- Output: Industry RankBars (JOBS02 A–T) – Outside the Workforce includes LFL8 discouraged – Geography wired
- Deferred UI: underemployment / involuntary part-time on Working Week

### EC-G2-03b — Employment domain completion (remaining experiences)
- Owner: Economy → Validation → Orchestrator
- Status: **done** (2026-11-14)
- Kickoff: [agent-kickoff-economy-03-employment-complete.md](agent-kickoff-economy-03-employment-complete.md)
- Handover: [`handover-economy-03-employment-complete.md`](handover-economy-03-employment-complete.md)
- **Shipped:** reason levels LF63/65/67/69/6B/6D – YBUV – YCBE/YCBH – AP2Y – DYDC
- **Blocked / planned-not-ready:** discouraged levels; JOBS02 industry; underemployment; Geography
- **Link only:** Energy manufacturing / BRES

### EC-VAL-03-COMPLETE — Validation employment completion packs
- Owner: Validation → Orchestrator (in-orchestrator)
- Status: **done – pass** (2026-11-14)
- Output: [qa_report_economy_03_employment_complete_2026-11-14.md](../data/qa/qa_report_economy_03_employment_complete_2026-11-14.md) — **82/0/0**; script `validation.qa_economy_03_employment_complete_2026_11_14`
- Notes: sum reasons 9,060 vs LF2M 9,091; AP2Y 691; DYDC 36,734 Q2; FT/PT 16+ labelled

### EC-03b-CLOUD — Cloud load completion packs
- Owner: Orchestrator
- Status: **done** (2026-11-14)
- Output: releases **241–251** (hours – FT/PT – six reasons – vacancies – workforce-jobs)

### EC-G3-03b — Employment remaining experiences UI
- Owner: Orchestrator
- Status: **done** (2026-11-14)
- Output: `/economy?domain=employment` — inactive – industry – hours – vacancies – geography EmptyStage; Follow industry → Energy Jobs
- Notes: Reason RankBars + stack; FT/PT age-break in Notes; industry sections EmptyStage under workforce-jobs chart

### EC-03-CSV — Owner ONS CSV pins beside JSON
- Owner: Economy
- Status: **done** (2026-11-14)
- Inputs: six CSVs copied into `data/economy/inactivity-reason-*/raw/2026-11-14/*.csv` (LF63/65/67/69/6B/6D)
- Output: second `raw_evidence` rows + package READMEs; spot-check vs curated/JSON **pass** (no re-curate); note in `inactivity-reason-pack/reconciliation_notes.md`

---

---

## Economy & Public Finance – Domain 06 Taxation & Revenue – 2026-11-14

Follow [06 – Taxation & Revenue](https://app.notion.com/p/414654717685816bb414e87ccbd501fc). Kickoff: [agent-kickoff-economy-06-tax.md](agent-kickoff-economy-06-tax.md).

**Domain 06 question (provisional):** How does Britain raise public money, who contributes, and how has the tax system changed?

**Flagship (Notion-locked):** **What Britain Raises** — AHHY public-sector taxes + NICs. Signature concept: **The Tax Machine** (rules — not G2 UI).

**Status:** Wave B **G3 complete deepen** (2026-11-15) — `/economy?domain=tax` – Raises – Machine – Anatomy – Burden – Time Machine – Gap – Data.  
**Updated:** 2026-11-15  
**Orchestrator:** this chat  
**Rule:** AHHY ≠ HMRC cash. No invented tax/GDP. No mixing HMRC cash into ONS accruals. Tax Machine / Time Machine ≠ tax advice.

### EC-G2-06 — Taxation Phase 0 evidence gate
- Owner: Economy → Validation → Orchestrator
- Status: **done** (2026-11-14)
- Inputs: Notion Domain 06 deep brief; kickoff; pin `tax-receipts` (AHHY)
- Output: Re-pin AHHY; accounting note; breakdown inventory (no component ingest); handover [`handover-economy-06-tax.md`](handover-economy-06-tax.md)
- **Economy note:** release **2026-10-20**; spot **2026-09 = 88,127** £m NSA; 353 final + 1 provisional; next PSF **20 Nov**

### EC-VAL-06 — Validation tax-receipts (AHHY)
- Owner: Validation → Orchestrator (completed in-orchestrator after prior Validation agent usage limit)
- Status: **done – pass** (2026-11-14)
- Output: [qa_report_economy_06_tax_receipts_2026-11-14.md](../data/qa/qa_report_economy_06_tax_receipts_2026-11-14.md) — **12/0/0**; script `validation.qa_economy_06_tax_receipts_2026_11_14`
- Notes: Registry → **Ready**; cloud release **54** (354 obs)

### EC-G3-06 — What Britain Raises (flagship UI)
- Owner: Orchestrator
- Status: **done** (2026-11-14)
- Output: `/economy?domain=tax` — views raises – anatomy – machine – data; `TaxCanvas`; month + derived 12-month sum; Follows → Debt
- Notes: AHHY ≠ HMRC cash in Notes; no tax/GDP; Anatomy/Machine EmptyStage

### EC-G2-06B — Anatomy of Revenue reconcile discovery
- Owner: Economy
- Status: **done** (2026-11-15) — [Anatomy revenue discovery](29437e87-656d-4b0f-af2c-8823c478b331)
- Inputs: [handover-economy-06-tax.md](handover-economy-06-tax.md) §2.2; Notion Domain 06 Anatomy brief
- Output: [economy-06-anatomy-source-matrix.md](economy-06-anatomy-source-matrix.md) + [handover-economy-06-anatomy.md](handover-economy-06-anatomy.md); kickoff [agent-kickoff-economy-06-anatomy.md](agent-kickoff-economy-06-anatomy.md)
- **Verdict:** `path-found-ons-nab` — Appendix D heads `MF6P + AIIH + NMHM + AHGR = AHHY` (Sep 2026 spot 88,127). Prefer EmptyStage until pin task; proposed id `tax-receipts-composition`. Never HMRC cash under AHHY.
- Do not: ingest components until Orchestrator opens pin; frontend; mix frameworks
- Blockers for pin: AHGR PUSF `/data` 404 (workbook/residual); next PSF 20 Nov

### EC-G2-06C — Tax Machine statute pin (income tax + employee NICs)
- Owner: Economy → Validation
- Status: **done** (2026-11-15) — [Tax Machine statute pin](66717d30-f2ad-40d8-9d09-543e0ab79455) – Validation-ready (not Ready)
- Inputs: Notion Tax Machine brief; GOV.UK rates/allowances; Scotland separate
- Output: `data/economy/tax-machine-rules/` – id `tax-machine-income-tax-rules` – years 2025–26 + 2026–27 – E/W/NI + Scotland – [handover-economy-06-tax-machine.md](handover-economy-06-tax-machine.md)
- Self-QA: pass – sample £80k E/W/NI → IT £19,432 – NICs £3,610.60 (separate stage)
- Do not: frontend calculator; Ready without Validation; invent rates; blend NICs into income tax

### EC-VAL-06C — Validation tax-machine-income-tax-rules
- Owner: Validation
- Status: **done – pass** (2026-11-15) — [Validate Tax Machine rules](a4da3eba-f921-4097-a753-a4128c67de88) – **25/0/0**
- Inputs: [handover-economy-06-tax-machine.md](handover-economy-06-tax-machine.md); kickoff [agent-kickoff-validation-economy-06-tax-machine.md](agent-kickoff-validation-economy-06-tax-machine.md)
- Output: [qa_report_economy_06_tax_machine_2026-11-15.md](../data/qa/qa_report_economy_06_tax_machine_2026-11-15.md); script `validation.qa_economy_06_tax_machine_2026_11_15`
- Notes: Registry → **Ready** – [Tax Machine income-tax rules](https://app.notion.com/p/4196547176858125b10af2e78e4b5c6c); cloud load below

### EC-06C-CLOUD — Cloud load tax-machine-income-tax-rules
- Owner: Orchestrator
- Status: **done** (2026-11-15)
- Output: `load_ready --via-rest --only tax-machine-income-tax-rules` → release **261** – 46 observations

### EC-G4-06 — Gate 4 / polish What Britain Raises
- Owner: Orchestrator
- Status: **done** (2026-11-15)
- Inputs: live `/economy?domain=tax`; structural-consistency-audit; Anatomy + Tax Machine handovers
- Output: EmptyStage/Notes honesty polish in `TaxCanvas`; [gate4-audit-economy-06-tax.md](gate4-audit-economy-06-tax.md); [qa_economy_domain06_gate4_2026-11-15.md](../data/qa/qa_economy_domain06_gate4_2026-11-15.md)
- Notes: Anatomy EmptyStage (pin gated); Tax Machine EmptyStage until Review Gate UI; phone 390px deferred

### EC-G3-06C — Tax Machine calculator UI (Review Gate)
- Owner: Orchestrator
- Status: **done** (2026-11-15)
- Inputs: Ready `tax-machine-income-tax-rules` (cloud 261); Validated arithmetic
- Output: `/economy?domain=tax&view=machine` — tax year – place – gross presets; income-tax + employee NICs step tables; URL `ty`/`juris`/`gross`; model `tax-machine-model.ts` (API observations only)
- Notes: Educational not advice; presets ≤ £100k; Scotland labelled; stages separate; matches QA spots (£80k → IT £19,432 – NICs £3,610.60)

### EC-G2-06B-PIN — Anatomy composition pin (`tax-receipts-composition`)
- Owner: Economy → Validation → Orchestrator (UI)
- Status: **done** (2026-11-15) — [Pin Anatomy tax composition](3e23d995-ba70-4a64-8e4b-2a8ff05fc36b) – Validation-ready
- Inputs: [economy-06-anatomy-source-matrix.md](economy-06-anatomy-source-matrix.md); kickoff [agent-kickoff-economy-06-anatomy-pin.md](agent-kickoff-economy-06-anatomy-pin.md)
- Output: `data/economy/tax-receipts-composition/` – 1,509 rows – identity exact Jul/Aug/Sep 2026 – [handover-economy-06-anatomy-pin.md](handover-economy-06-anatomy-pin.md)
- AHGR: Appendix D Time Series (PUSF `/data` still 404)
- Registry: [Validation](https://app.notion.com/p/419654717685818dac2bc06033d4a01c)
- Do not: frontend; HMRC cash; JW2O as total; Ready without Validation

### EC-VAL-06B — Validation tax-receipts-composition
- Owner: Validation
- Status: **done – pass** (2026-11-15) — [Validate tax composition](a701de41-4a3e-4e97-bf74-f92845bea6ec) – **23/0/0**
- Inputs: [handover-economy-06-anatomy-pin.md](handover-economy-06-anatomy-pin.md); kickoff [agent-kickoff-validation-economy-06-anatomy.md](agent-kickoff-validation-economy-06-anatomy.md)
- Output: [qa_report_economy_06_tax_composition_2026-11-15.md](../data/qa/qa_report_economy_06_tax_composition_2026-11-15.md)
- Notes: Registry → **Ready**; identity 345 months; AHGR workbook-sourced

### EC-06B-CLOUD — Cloud load tax-receipts-composition
- Owner: Orchestrator
- Status: **done** (2026-11-15)
- Output: `load_ready --via-rest --only tax-receipts-composition` → release **262** – 1,509 observations

### EC-G3-06B — Anatomy of Revenue UI
- Owner: Orchestrator
- Status: **done** (2026-11-15)
- Output: `/economy?domain=tax&view=anatomy` — RankBars + stack history; Measure Pounds / Share; `tax-anatomy-model.ts`
- Notes: Four Appendix D heads under AHHY; not HMRC cash; AHGR may be small negative

### EC-G3-06-TABS — Notion six-experience tab rail
- Owner: Orchestrator
- Status: **done** (2026-11-15)
- Output: Tax canvas tabs match brief order — Raises – Machine – Anatomy – Burden – Time Machine – Gap – Data; last three = honest EmptyStages (Effects of taxes and benefits / rates archive / Measuring tax gaps)
- Notes: no invented distributional, historical, or gap series

### EC-G2-06D — Who Bears the Tax Burden? evidence pin
- Owner: Economy → Validation → Orchestrator (UI)
- Status: **done** (2026-11-15) — [Pin tax burden evidence](d4d53c6f-ff16-48aa-88bd-1c003255d6f3)
- Inputs: Notion §D; kickoff [agent-kickoff-economy-06-burden.md](agent-kickoff-economy-06-burden.md)
- Output: `effects-of-taxes-and-benefits` (ETB Table 8 + Table 2a FYE 2024) + [handover-economy-06-burden.md](handover-economy-06-burden.md); registry [Validation](https://app.notion.com/p/41965471768581f5a6d8f652ce533d8c)
- Do not: frontend; invent shares; fairness claims; Ready without Validation

### EC-VAL-06D — Validation effects-of-taxes-and-benefits
- Owner: Validation
- Status: **done** (2026-11-15) — [Validate tax burden pin](d0960c46-0e3d-42e5-856e-c53586293bf6) – **PASS 30/0/0**
- Inputs: [handover-economy-06-burden.md](handover-economy-06-burden.md); kickoff [agent-kickoff-validation-economy-06-burden.md](agent-kickoff-validation-economy-06-burden.md)
- Output: `data/qa/qa_report_economy_06_burden_2026-11-15.md`
- Do not: edit curated; frontend; Ready without PASS

### EC-G3-06D — Who Bears the Tax Burden? UI
- Owner: Orchestrator
- Status: **done** (2026-11-15) — Notion Ready – `load_ready` release **263** (42 obs) – RankBars live
- Inputs: Ready `effects-of-taxes-and-benefits`; `tax-burden-model.ts`; Explorer shell
- Output: `/economy?domain=tax&view=burden` – measure menu (`bm`) – published ETB denominators only
- Do not: invent direct×disposable/expenditure shares; fairness claims

### EC-G2-06E — Tax Time Machine evidence pin
- Owner: Economy → Validation → Orchestrator (UI)
- Status: **done** (2026-11-15) — Economy self-QA pass; fiscal drag deferred
- Inputs: Notion §E; Ready `tax-machine-income-tax-rules`; kickoff [agent-kickoff-economy-06-timemachine.md](agent-kickoff-economy-06-timemachine.md)
- Output: `tax-machine-income-tax-history` – `data/economy/tax-machine-income-tax-history/` – years 2010–11…2026–27 – [handover-economy-06-timemachine.md](handover-economy-06-timemachine.md) – ask `EC-VAL-06E`
- Do not: frontend; invent rates; silent Scotland=rUK

### EC-VAL-06E — Validation tax-machine-income-tax-history
- Owner: Validation
- Status: **done** (2026-11-15) — [Validate Time Machine history](bd21d3c2-d6e8-4c81-bc5a-c98054ba2011) – **PASS 64/2/0**
- Inputs: [handover-economy-06-timemachine.md](handover-economy-06-timemachine.md); kickoff [agent-kickoff-validation-economy-06-timemachine.md](agent-kickoff-validation-economy-06-timemachine.md)
- Output: [qa_report_economy_06_timemachine_2026-11-15.md](../data/qa/qa_report_economy_06_timemachine_2026-11-15.md) – script `validation.qa_economy_06_timemachine_2026_11_15`
- Notes: Scotland 2017–22 gap documented; NICs weekly×52 ≠ Ready PAYE annual PT/UEL (warn only); fiscal drag deferred
- Follow-up: Notion **Ready** – cloud release **265** (228 obs)

### EC-G3-06E — The Tax Time Machine UI
- Owner: Orchestrator
- Status: **done** (2026-11-15) — [Ship Time Machine G3 UI](1e29eddb-b240-4f8a-8d8b-089cfd22a8e6) – cloud **release_id=265**
- Inputs: Ready `tax-machine-income-tax-history` – release **265** – Explorer shell
- Output: `/economy?domain=tax&view=timemachine` live – Place / Stage / Tax year – PA + basic-upper TimeCharts – band RankBars – NICs separate stage – Scotland 2017–22 gap honest
- Do not: invent Scotland 2017–22; blend NICs into income tax; fiscal-drag calculator

### EC-G2-06F — Tax Gap evidence pin
- Owner: Economy → Validation → Orchestrator (UI)
- Status: **done** (2026-11-15) — [Pin HMRC tax gap evidence](c648ca7e-a93c-4fee-becd-538466e762aa)
- Indicator: `hmrc-tax-gap` – package `data/economy/hmrc-tax-gap/` – MTG 2026 – 2024–25 headline £59.2bn / 6.4%
- Registry: [Ready](https://app.notion.com/p/41965471768581969367c87a93f92f58)
- Inputs: Notion §F; kickoff [agent-kickoff-economy-06-tax-gap.md](agent-kickoff-economy-06-tax-gap.md)
- Output: HMRC Measuring tax gaps pin + [handover-economy-06-tax-gap.md](handover-economy-06-tax-gap.md)
- Do not: frontend; equate gap with fraud; invent components; Ready without Validation

### EC-VAL-06F — Validation hmrc-tax-gap
- Owner: Validation
- Status: **done** (2026-11-15) — [Validate HMRC tax gap pin](dfa99a9c-fe24-441f-bb22-76f0049532ed) – **PASS 32/0/0**
- Inputs: [handover-economy-06-tax-gap.md](handover-economy-06-tax-gap.md); kickoff [agent-kickoff-validation-economy-06-tax-gap.md](agent-kickoff-validation-economy-06-tax-gap.md)
- Output: `data/qa/qa_report_economy_06_tax_gap_2026-11-15.md`
- Do not: edit curated; frontend; Ready without PASS

### EC-G3-06F — The Tax Gap UI
- Owner: Orchestrator
- Status: **done** (2026-11-15) — [Ship Tax Gap G3 UI](d467f22d-2c14-4203-85a9-dae5af094e31) – cloud **release_id=264**
- Inputs: Ready `hmrc-tax-gap`; QA PASS 32/0/0; Explorer shell
- Output: `/economy?domain=tax&view=gap` live – by tax / by behaviour / history – gap ≠ fraud Notes
- Do not: invent components; equate gap with fraud

### EC-G2-06E-SCOT — Scotland income-tax bands 2017–18…2022–23
- Owner: Economy → Validation → Orchestrator (UI refresh)
- Status: **done** (2026-11-15) — Validation **PASS** 77/0/0; Orchestrator may re-load cloud + refresh Time Machine gap copy
- Inputs: Ready `tax-machine-income-tax-history`; kickoff [agent-kickoff-economy-06-scotland-bands.md](agent-kickoff-economy-06-scotland-bands.md)
- Output: Scotland 2017–18…2022–23 pinned (`pinned_govscot_hmrc_sit`); [handover-economy-06-scotland-bands.md](handover-economy-06-scotland-bands.md)
- Do not: invent bands; copy E/W/NI; frontend; Ready without Validation
- Validation: **`EC-VAL-06E-SCOT`** PASS

### EC-VAL-06E-SCOT — Validation Scotland 2017–22 bands
- Owner: Validation
- Status: **done** (2026-11-15) — **PASS** 77/0/0; Ready recommendation **yes** (cloud re-load + gap-copy refresh)
- Inputs: [handover-economy-06-scotland-bands.md](handover-economy-06-scotland-bands.md); kickoff [agent-kickoff-validation-economy-06-scotland-bands.md](agent-kickoff-validation-economy-06-scotland-bands.md)
- Output: [qa_report_economy_06_scotland_bands_2026-11-15.md](../data/qa/qa_report_economy_06_scotland_bands_2026-11-15.md) – script `validation.qa_economy_06_scotland_bands_2026_11_15`
- Years checked: 2018–19, 2020–21, 2022–23 (primary) + 2017–18, 2019–20, 2021–22
- Blockers: none; fiscal drag still deferred; Notion Ready / UI = Orchestrator
- Do not: silently rewrite curated bands; flip Ready without Orchestrator

### EC-G2-06B-DRILL — Anatomy CG drill under MF6P
- Owner: Economy → Validation → Orchestrator (UI)
- Status: **done** (2026-11-15) — Economy pin + Validation **PASS**; Ready flip / cloud / UI = Orchestrator
- Inputs: [economy-06-anatomy-source-matrix.md](economy-06-anatomy-source-matrix.md); kickoff [agent-kickoff-economy-06-anatomy-cg-drill.md](agent-kickoff-economy-06-anatomy-cg-drill.md)
- Output: `data/economy/tax-receipts-cg-composition/` – 1,113 rows – identity exact Jul/Aug/Sep 2026 (354 months) – [handover-economy-06-anatomy-cg-drill.md](handover-economy-06-anatomy-cg-drill.md) – registry [Validation](https://app.notion.com/p/41965471768581ceb258cd766de891cb)
- Do not: HMRC cash under AHHY; rewrite four-head Ready package; frontend; Ready without Validation

### EC-VAL-06B-DRILL — Validation tax-receipts-cg-composition
- Owner: Validation
- Status: **done** (2026-11-15) — **PASS** 25/0/0; Ready recommendation **yes**
- Inputs: [handover-economy-06-anatomy-cg-drill.md](handover-economy-06-anatomy-cg-drill.md); kickoff [agent-kickoff-validation-economy-06-anatomy-cg-drill.md](agent-kickoff-validation-economy-06-anatomy-cg-drill.md)
- Output: [qa_report_economy_06_tax_cg_composition_2026-11-15.md](../data/qa/qa_report_economy_06_tax_cg_composition_2026-11-15.md) – script `validation.qa_economy_06_tax_cg_composition_2026_11_15`
- Checks: V1 identity NMBY+NMCU+LIQR=MF6P **354** months exact; V2 leaves vs PUSF+workbook; V3 MF6P vs Ready composition **0** mismatches; V4 accruals caveats; V5 no HMRC cash / LIBR·NZGF·CPRN deferred
- Blockers: none for Ready (calendar re-pin after **20 Nov 2026** PSF)
- Follow-up: Notion **Ready** – cloud release **266** (1,113 obs)

### EC-G3-06B-DRILL — Anatomy CG drill UI
- Owner: Orchestrator
- Status: **done** (2026-11-15) — Level `al` AHHY heads vs CG under MF6P; release **266** confirmed (1,113 obs)
- Inputs: Ready `tax-receipts-cg-composition` – release **266** – existing Anatomy tab
- Output: `/economy?domain=tax&view=anatomy&al=cg` — RankBars + stack; `taxCgComposition` in TaxPack; `anatomyCg*` in `tax-anatomy-model.ts`
- Do not: invent LIBR/NZGF/CPRN; HMRC cash; rewrite four-head AHHY package

### EC-G3-06E-SCOT — Time Machine UI refresh (Scotland 2017–22)
- Owner: Orchestrator
- Status: **done** (2026-11-15) — cloud history **262** obs (release **265** upsert); removed hardcoded `SCOTLAND_GAP_YEARS`
- Output: Scotland 2017–22 selectable from pinned data; Notes no longer call those years a gap

### EC-G2-06E-DRAG — Fiscal drag examples
- Owner: Economy → Validation → Orchestrator (UI)
- Status: **done** (2026-11-15) — Economy self-QA **pass** 10/10; `fiscal_drag_status.json` → **documented**
- Inputs: kickoff [agent-kickoff-economy-06-fiscal-drag.md](agent-kickoff-economy-06-fiscal-drag.md); ONS **AWE KAI7** (EMP release 2026-10-19)
- Output: `curated/fiscal_drag_examples.json` (3 profiles) + `awe_kai7_tax_year.csv` + raw `kai7_emp.json`; [handover-economy-06-fiscal-drag.md](handover-economy-06-fiscal-drag.md)
- Earnings path: tax-year mean KAI7 ×52, **2021–22…2025–26**; Scotland 2017–22 bands **unchanged**
- Do not: invent wage growth; frontend calculator; Ready flip by Economy
- Validation: **`EC-VAL-06E-DRAG`** **done** (PASS 16/1/0)

### EC-VAL-06E-DRAG — Validation fiscal-drag examples
- Owner: Validation
- Status: **done** (2026-11-15) — PASS **16 pass / 1 warn / 0 fail**
- Inputs: [handover-economy-06-fiscal-drag.md](handover-economy-06-fiscal-drag.md); kickoff [agent-kickoff-validation-economy-06-fiscal-drag.md](agent-kickoff-validation-economy-06-fiscal-drag.md)
- Output: [qa_report_economy_06_fiscal_drag_2026-11-15.md](../data/qa/qa_report_economy_06_fiscal_drag_2026-11-15.md); script `validation.qa_economy_06_fiscal_drag_2026_11_15`
- Findings: KAI7 checksum + tax-year ×52 match; E/W/NI liability + KAI7-indexed counterfactual recompute; Scotland uses Scottish bands; 2017–22 fingerprint `c3ab0cbf…8f1a` unchanged; status=`documented` / `ready=false`
- Warn (non-blocking): package `manifest.yaml` `transformations` has unquoted colon — `yaml.safe_load` fails (owner: Economy quote-fix optional)
- UI recommendation: Orchestrator **may** ship Time Machine fiscal-drag overlay (educational caveats); do **not** flip Registry Ready for fiscal-drag alone
- Do not: rewrite curated bands; frontend by Validation; Ready without Orchestrator

### EC-G3-06E-DRAG — Tax Time Machine fiscal-drag overlay UI
- Owner: Orchestrator
- Status: **done** (2026-11-15) — [Ship fiscal drag Time Machine UI](dff17af1-9614-4918-bcd7-c88ab79d740c)
- Inputs: Validation PASS 16/1/0; pack `economy.tax-fiscal-drag` (Storage archived); Explorer shell
- Output: `/economy?domain=tax&view=timemachine&ts=income-tax&tf=fiscal-drag` – Focus + Profile menus – effective rate + tax £ TimeCharts – E/W/NI extra-tax panel – Notes cite ONS KAI7 (not deferred)
- Honesty: educational only; 3 JSON profiles only; Scotland = actual bands (no freeze); NICs excluded
- Do not: flip Notion Registry Ready for fiscal-drag alone; rewrite Scotland bands / Burden / Gap / Anatomy

### Review — Economy Domain 06 (complete deepen)
- **Shipped:** AHHY flagship + Gate 4; Tax Machine; Anatomy (+ **CG drill G3**, cloud **266**); **Burden G3** (cloud **263**); **Tax Gap G3** (cloud **264**); **Time Machine G3** (cloud **265**, PASS 64/2/0) + **fiscal-drag overlay G3** (pack `economy.tax-fiscal-drag`, status `documented`)
- **Scotland 2017–22:** Validation PASS 77/0/0 – cloud **262** obs – Time Machine UI gap hardcode removed
- **Fiscal drag:** Validation PASS 16/1/0 – pack archived – **EC-G3-06E-DRAG done** — Frozen thresholds focus on Time Machine; **no** Registry Ready flip for drag alone
- **Calendar:** re-pin AHHY + composition (+ CG drill) after **20 Nov 2026** PSF; AWE KAI7 next release **17 Nov 2026**

---

## Economy & Public Finance – Domain 07 Public Spending & Services – 2026-11-14

Follow [07 – Public Spending & Services](https://app.notion.com/p/41465471768581df9c9ad184839231b7). Kickoff: [agent-kickoff-economy-07-spending.md](agent-kickoff-economy-07-spending.md).

**Domain 07 question (provisional):** What does the state spend, and where does managed expenditure go?

**Flagship:** **What the state spends** — EBFT Total Managed Expenditure. TES/COFOG, DEL/AME, real terms, long-run Table 4.2, ESA Table 11 live. OSCAR blocked-as-tme-composition.

**Status:** Wave B **Gates 2–4 closed** (2026-11-15) — `/economy?domain=spending` – Gate 4 [gate4-audit-economy-07-spending.md](gate4-audit-economy-07-spending.md).  
**Updated:** 2026-11-15  
**Orchestrator:** this chat  
**Rule:** No invented function shares. No residual identity with Tax or Debt. TME ≠ TES ≠ ESA without labelled Notes.

### EC-G2-07 — Spending Phase 0 evidence gate
- Owner: Economy → Validation → Orchestrator
- Status: **done** (2026-11-14)
- Inputs: Notion Domain 07 stub; kickoff; pin `total-managed-expenditure` (EBFT)
- Output: Re-pin EBFT; accounting note; OSCAR/COFOG inventory (no component ingest); handover [`handover-economy-07-spending.md`](handover-economy-07-spending.md)
- **Economy note:** release **2026-10-20**; spot **2026-09 = 123,791** £m NSA; 353 final + 1 provisional; next PSF **20 Nov**; raw sha `2669443f…` (unchanged vs 2026-11-03 vintage)
- Do not: frontend; invent COFOG shares; residual Tax−Spend=Borrow charts

### EC-VAL-07 — Validation total-managed-expenditure (EBFT)
- Owner: Validation → Orchestrator (completed in-orchestrator after prior Validation agent usage limit)
- Status: **done – pass** (2026-11-14)
- Inputs: [`handover-economy-07-spending.md`](handover-economy-07-spending.md); `data/economy/total-managed-expenditure/`
- Output: [qa_report_economy_07_tme_2026-11-14.md](../data/qa/qa_report_economy_07_tme_2026-11-14.md) — **17/0/0**; script `validation.qa_economy_07_tme_2026_11_14`
- Notes: Registry **Ready** confirmed; cloud release **55** (354 obs). Spots 1997-04 / 2012-01 / 2026-08 / 2026-09 match raw JSON; provisional = latest only.
- Do not: edit curated; frontend; invent COFOG / residual identities

### EC-07-CLOUD — Cloud load TME
- Owner: Orchestrator
- Status: **done** (2026-11-14)
- Output: `load_ready --via-rest` → release **55** – 354 observations

### EC-G3-07 — What the state spends (flagship UI)
- Owner: Orchestrator
- Status: **done** (2026-11-14)
- Output: `/economy?domain=spending` — views spends – function – delame – data; `SpendingCanvas`; month + derived 12-month sum; Follows → Tax (primary) – Debt (registry)
- Notes: TME ≠ OSCAR/TES/COFOG in Notes; no residual Tax−Spend=Borrow; Function/DEL·AME EmptyStage

### Review — Economy Domain 07
- **Shipped:** EBFT Ready + cloud + G3 *What the state spends*
- **EmptyStage:** Where spending goes – DEL and AME (real-terms gap in Notes)
- **Calendar:** Re-pin after **20 Nov 2026** PSF
- **Next:** Wave B deepen — Function / DEL·AME source discovery (opened 2026-11-15)

### EC-G2-07B — Function / DEL·AME source discovery
- Owner: Economy ([Economy function discovery](5a77541a-a50c-41f5-9b26-933a43fb2ddd))
- Status: **done** (2026-11-15)
- Inputs: [handover-economy-07-spending.md](handover-economy-07-spending.md) §2.2–2.3; kickoff [agent-kickoff-economy-07-function.md](agent-kickoff-economy-07-function.md)
- Output: [economy-07-spending-source-matrix.md](economy-07-spending-source-matrix.md) + [handover-economy-07-function.md](handover-economy-07-function.md); Notion Domain 07 deepen notes
- **Verdict:** Function **`path-found-tes-cofog`** (PSS/PESA Table 5.4); DEL·AME **`path-found-pss-table-1-1`** (Table 1.1). Spot Health 2024-25 = **242,429** £m; DEL+Dept AME+Other AME = table TME **1,290,012**. Neither is a split of monthly EBFT (FY sum gap ~£4.8bn in 2024-25). OSCAR / ESA / real-terms monthly deferred.
- Do not: frontend; invent EBFT shares; residual Tax−Spend=Borrow; equate TME with services without a labelled gap

### EC-G2-07B-PIN — Function / DEL·AME pin
- Owner: Economy ([Economy function pin](b0c42301-14e2-436d-a04a-a168bb1dff79))
- Status: **done** (2026-11-15) — Validation-ready (not Ready)
- Inputs: matrix + [handover-economy-07-function.md](handover-economy-07-function.md); kickoff [agent-kickoff-economy-07-function-pin.md](agent-kickoff-economy-07-function-pin.md)
- Output: `data/economy/tes-by-function/` (140 rows) – `data/economy/tme-del-ame/` (20 rows) – connectors – [handover-economy-07-function-pin.md](handover-economy-07-function-pin.md)
- Spots: Health 2024-25 **242,429**; DEL+Dept AME+Other AME = table TME **1,290,012**; raw sha match discovery
- Registry: [TES](https://app.notion.com/p/41965471768581c5a15bea3cca34d474) – [DEL/AME](https://app.notion.com/p/419654717685815dbb3de6db75d6a00d) — **Validation**
- Do not: frontend; rescale onto EBFT; Ready without Validation

### EC-VAL-07B — Validation function / DEL·AME pins
- Owner: Validation ([Validate Economy 07 pins](8a31c479-8ef4-41e0-a765-58020201bac2))
- Status: **done – pass** (2026-11-15) — **7 pass / 1 warn / 0 fail**
- Inputs: [handover-economy-07-function-pin.md](handover-economy-07-function-pin.md); kickoff [agent-kickoff-validation-economy-07-function.md](agent-kickoff-validation-economy-07-function.md)
- Output: [qa_report_economy_07_function_delame_2026-11-15.md](../data/qa/qa_report_economy_07_function_delame_2026-11-15.md); script `validation.qa_economy_07_function_delame_2026_11_15`
- Notes: Warn = documented 2023-24 £1m TES rounding; EBFT FY gap context only. Registry → **Ready** (Orchestrator)

### EC-07B-CLOUD — Cloud load tes-by-function + tme-del-ame
- Owner: Orchestrator
- Status: **done** (2026-11-15)
- Output: `load_ready --via-rest` → `tes-by-function` release **267** (140 obs) – `tme-del-ame` release **268** (20 obs)

### EC-G3-07B — Function / DEL·AME UI
- Owner: Orchestrator
- Status: **done** (2026-11-15)
- Output: `/economy?domain=spending&view=function|delame` — RankBars + history; Measure Pounds/Share; FY menu; Data tables; model `spending-function-model.ts`
- Notes: TES/COFOG ≠ monthly EBFT; Other AME kept; no residual function; Notes cover services↔table-TME bridge

### Review — Economy Domain 07 (deepen)
- **Shipped:** EBFT flagship; `tes-by-function` + `tme-del-ame` Ready – cloud **267**/**268** – G3 Function + DEL·AME
- **Warn:** 2023-24 £1m TES rounding (published cells kept)
- **Calendar:** re-pin EBFT after **20 Nov 2026** PSF; next PSS cycle Nov/Feb/Apr
- **Superseded:** long-run / ESA / OSCAR / Gate 4 — see Review (complete) below

### EC-G2-07C-PIN — Real terms pin (Tables 1.2 + 4.3)
- Owner: Economy
- Status: **done** (2026-11-15) — Validation-ready (not Ready)
- Inputs: [economy-07-spending-source-matrix.md](economy-07-spending-source-matrix.md) §E; kickoff [agent-kickoff-economy-07-real-pin.md](agent-kickoff-economy-07-real-pin.md)
- Output: `data/economy/tme-del-ame-real/` (20 rows) – `data/economy/tes-by-function-real/` (322 rows) – [handover-economy-07-real-pin.md](handover-economy-07-real-pin.md)
- Spots: Table 1.2 resource DEL 2025-26 **496,670** (equals nominal); Table 4.3 Health 2024-25 **250.8** £bn (Table 4.2 companion 242.4, not curated)
- Registry: [real DEL/AME](https://app.notion.com/p/419654717685815ba4c7d9d669dd661b) – [real TES](https://app.notion.com/p/4196547176858116bd53d358fb541942) — **Validation**
- Do not: frontend; deflate monthly EBFT; plan years; Ready without `EC-VAL-07C`

### EC-VAL-07C — Validation real-terms pins
- Owner: Validation ([Validate Economy 07 real](47dff7d3-163a-47cf-a25b-dfd065a318df))
- Status: **done – pass** (2026-11-15) — **8 pass / 0 warn / 0 fail**
- Inputs: [handover-economy-07-real-pin.md](handover-economy-07-real-pin.md); kickoff [agent-kickoff-validation-economy-07-real.md](agent-kickoff-validation-economy-07-real.md)
- Output: [qa_report_economy_07_real_2026-11-15.md](../data/qa/qa_report_economy_07_real_2026-11-15.md); script `validation.qa_economy_07_real_2026_11_15`
- Notes: Registry → **Ready** (Orchestrator)

### EC-07C-CLOUD — Cloud load real-terms pins
- Owner: Orchestrator
- Status: **done** (2026-11-15)
- Output: `tme-del-ame-real` release **269** (20) – `tes-by-function-real` release **270** (322)

### EC-G3-07C — Real terms UI + Services narrative
- Owner: Orchestrator
- Status: **done** (2026-11-15)
- Output: `/economy?domain=spending&view=real` (Instrument DEL·AME / Functions) – `view=services` (TES↔adjustments↔table TME bridge)
- Notes: 2025-26 prices labelled; not monthly EBFT; Services uses nominal `tes-by-function` bridge rows

### Review — Economy Domain 07 (real terms + services)
- **Shipped:** Real terms Ready – cloud **269**/**270** – G3 Real + Services narrative
- **Opened next:** Table 4.2 long-run + ESA Table 11 pins – OSCAR decision – Gate 4 after Ready
- **Calendar:** re-pin EBFT after **20 Nov 2026** PSF

### EC-G2-07D-PIN — Table 4.2 long-run + ESA Table 11
- Owner: Economy ([Economy long-run ESA](cddf794a-48d1-4647-9196-df11c5ebbc6f))
- Status: **done** (2026-11-15) — Ready after Validation PASS
- Inputs: matrix §A/§C; kickoff [agent-kickoff-economy-07-longrun-esa.md](agent-kickoff-economy-07-longrun-esa.md)
- Output: `tes-by-function-long-run` 322 rows – `esa-gg-expenditure-by-function` 330 rows – [handover-economy-07-longrun-esa.md](handover-economy-07-longrun-esa.md)
- Spots: Health 4.2 **242.4** £bn – ESA 2024 Total **1,330,532** – Health **253,191**; coversheet = bad copy (GG confirmed)
- Registry: [long-run](https://app.notion.com/p/4196547176858108be4bd40a2251cd7b) – [ESA](https://app.notion.com/p/41965471768581f88f08d3b6a730dc52) — **Ready**

### EC-G2-07F-OSCAR — OSCAR decision (no ingest)
- Owner: Economy (same pass)
- Status: **done** (2026-11-15) — **`blocked-as-tme-composition`**
- Output: [economy-07-oscar-decision-memo.md](economy-07-oscar-decision-memo.md) – Inbox draft id `oscar-control-budget` only
- Do not: curated OSCAR package

### EC-VAL-07D / EC-VAL-07E — Validation long-run + ESA
- Owner: Validation
- Status: **done – pass** (2026-11-15) — **11 pass / 0 warn / 0 fail** (`L1–L4` – `E1–E5` – `OSCAR` – `C-extra`)
- Inputs: handover; kickoff [agent-kickoff-validation-economy-07-longrun-esa.md](agent-kickoff-validation-economy-07-longrun-esa.md)
- Output: [qa_report_economy_07_longrun_esa_2026-11-15.md](../data/qa/qa_report_economy_07_longrun_esa_2026-11-15.md); script `validation.qa_economy_07_longrun_esa_2026_11_15` (reads workbooks + curated only; no connector import)
- Notes: every curated cell re-read from the workbooks; ESA level-1 sums exact in all 30 years; Table 4.2 leaf gap ≤ 0.2, bridge ≤ 0.1; coversheet bad copy and CG/LG siblings documented

### EC-07D-CLOUD — Cloud load long-run + ESA
- Owner: Orchestrator
- Status: **done** (2026-11-15) — releases **271** (`tes-by-function-long-run`) – **272** (`esa-gg-expenditure-by-function`)
- Command: `uv run python -m britain_exchange.scripts.load_ready --via-rest --only tes-by-function-long-run --only esa-gg-expenditure-by-function`

### EC-G3-07D — Long-run / ESA UI
- Owner: Orchestrator
- Status: **done** (2026-11-15)
- Notes: Function **Span** (Recent / Long run → Table 5.4 vs 4.2); separate **ESA functions** view (calendar year, never on TES axis); Data tables for both

### EC-G4-07 — Gate 4 structural audit (Spending)
- Owner: Orchestrator (+ Validation skill)
- Status: **done** (2026-11-15) — **passed** (phone 390px deferred)
- Output: [gate4-audit-economy-07-spending.md](gate4-audit-economy-07-spending.md) – Mode B structural-consistency-audit
- Views: spends – function (+ Span long-run) – delame – real – services – esa – data
- Cloud: 55 – 267–272 – OSCAR blocked-as-tme-composition (no UI fake)

### Review — Economy Domain 07 (complete)
- **Shipped:** TME – Function (Span recent/long) – DEL/AME – Real – Services – ESA – Data – Gate 4
- **Cloud:** 55 – 267–272 – VAL-07D/E **11/0/0**
- **Blocked kept:** OSCAR `blocked-as-tme-composition` (memo only)
- **Deferred:** phone 390px; EBFT re-pin after **20 Nov 2026** PSF
- **Next:** none for Domain 07 deepen — Orchestrator picks next Economy domain

---

## Economy & Public Finance – Domain 04 Household Finances & Living Standards – 2026-11-15

Follow [04 – Household Finances & Living Standards](https://app.notion.com/p/4146547176858147ba12d76094388df9). Kickoff: [agent-kickoff-economy-04-household.md](agent-kickoff-economy-04-household.md).

**Scope:** this domain only (Wave C). Not a sector-wide Economy close.

**Domain 04 question (locked):** How much financial freedom do British households actually have after the costs of everyday life?

**Flagship (Notion-locked):** **The Household Ledger**. Initial data-led view: **Are We Better Off?** Supporting (evidence-gated): Cost of Living – Financial Buffer – Weight of Debt.

**Status:** **complete** (2026-11-15) — Phase 1 + deepen (Cost – Ledger – Buffer – Debt). Gate 4 deepen: [gate4-audit-household-deepen.md](gate4-audit-household-deepen.md).  
**Updated:** 2026-11-15  
**Orchestrator:** this chat  
**Rule:** Link Inflation / Wages / Housing Affordability / Energy bills / Domain 06 ETB / Housing WAS property wealth / Housing mortgage book — never fork. No fabricated household budgets from mismatched averages.

### EC-G2-04 — Household Finances Phase 0 + Phase 1 evidence gate
- Owner: Economy → Validation → Orchestrator
- Status: **done** (Economy Phase 1, 2026-11-15) — Validation open
- Inputs: Notion Domain 04 expanded brief; kickoff; existing `mortgage-rate-2yr-fixed`; link-only `effects-of-taxes-and-benefits` (Domain 06)
- Output:
  1. Phase 0 inventory + planned-not-ready for Ledger / Cost of Living / Buffer / Debt
  2. Phase 1: `real-household-disposable-income` (DG2R, 286) – `real-household-disposable-income-per-head` (CRXX, 286) – `household-saving-ratio` (DGD8, 254)
  3. Handover [`handover-economy-04-household.md`](handover-economy-04-household.md); registry → Validation
- Spots 2026 Q2: DG2R 457,927 £m – CRXX £6,577 – DGD8 8.8% – CVM ref 2024 – provisional = latest quarter only
- Do not: frontend; fork Housing / Inflation / Wages / ETB / Energy bills; invent reconciled household budgets; Ready without Validation

### VAL-EC-04-RHDI — Validation RHDI / living-standards set
- Owner: Validation → Orchestrator
- Status: **done – pass** (2026-11-15) — 61 pass / 2 warn / 0 fail
- Kickoff: [agent-kickoff-validation-economy-04-rhdi.md](agent-kickoff-validation-economy-04-rhdi.md)
- Series: DG2R – CRXX – DGD8
- Output: [qa_report_economy_04_rhdi_2026-11-15.md](../data/qa/qa_report_economy_04_rhdi_2026-11-15.md) – script `validation.qa_economy_04_rhdi_2026_11_15`
- Notes: Registry → Ready (three pins). Warns: CRXX title omits ESA S.14; DGD8 ONS title £m vs % residual (not Financial Buffer)

### EC-04-CLOUD — Cloud load Domain 04 Ready packs
- Owner: Orchestrator
- Status: **done** (2026-11-15)
- Inputs: Ready packages under `data/economy/real-household-disposable-income{,-per-head}/` – `household-saving-ratio/`
- Output: Supabase `load_ready --via-rest` — releases **273** (DGD8, 254) – **274** (DG2R, 286) – **275** (CRXX, 286)

### EC-G3-04 — Household Finances explorer (Are We Better Off? + honest EmptyStages)
- Owner: Orchestrator
- Status: **done** (2026-11-15)
- Output: `/economy?domain=household` — better-off – saving – ledger/cost/buffer/debt EmptyStages – data
- Files: `HouseholdCanvas.tsx` – `household-model.ts` – pack wiring – Follows
- Notes: Cloud-only packs (273–275); Ledger UI only when Phase 2 evidence Ready; tsc + eslint pass

### EC-G4-04 — Domain 04 Gate 4 structural + Validation roll-up
- Owner: Orchestrator (+ Validation)
- Status: **done** (2026-11-15) — **Ready with fixes**
- Output: [gate4-audit-household.md](gate4-audit-household.md) – [qa_economy_domain04_gate4_2026-11-15.md](../data/qa/qa_economy_domain04_gate4_2026-11-15.md)
- Fixes: catalogue series list (no mortgage as Ready) – Data source foot follows series – EmptyStage see-instead – saving QoQ as percentage points
- Sweeps: 22 pass / 0 fail / 5 N/A

### Review — Economy Domain 04 (Phase 1 complete)
- **Shipped:** Gates 2–4 – Are we better off? – Saving – Data – Follows – cloud **273–275** – RHDI QA 61/2/0
- **Empty by design (until deepen):** Ledger – Cost of Living – Financial Buffer – Weight of Debt
- **Deferred:** phone 390px; UKEA re-pin after **22 Dec 2026**; CRXX ESA S.14 title warn

### EC-G2-04b — Deepen evidence (Ledger – Cost – Buffer – Debt)
- Owner: Economy → Validation → Orchestrator
- Status: **done** (Economy evidence 2026-11-15) — Validation open on LCF; Buffer/Debt already Ready + cloud
- Kickoff: [agent-kickoff-economy-04-deepen.md](agent-kickoff-economy-04-deepen.md)
- **Buffer / Debt:** Ready – cloud **276–277**
- **Cost / Ledger shipped (Validation next):**
  - `family-spending-by-category` — 390 obs – Table 4.1 real £/week – FYE 2025 total £676.60
  - `family-spending-by-income` — 180 obs – 3.1E5/3.2E5 two-adult OECD – Q1/Q5 £407.30 / £1,083.60
  - Handover: [`handover-economy-04-household-deepen.md`](handover-economy-04-household-deepen.md)
- Do not: React; fork ETB / Housing WAS property / Energy bills; invent reconciled budgets; Ready without Validation

### VAL-EC-04-BUFFER-DEBT — Validation Buffer + Debt packs
- Owner: Validation
- Status: **done – pass** (2026-11-15) — 40/0/0
- Series: `household-financial-wealth` – `consumer-credit-outstanding`
- Output: [qa_report_economy_04_buffer_debt_2026-11-15.md](../data/qa/qa_report_economy_04_buffer_debt_2026-11-15.md)
- Notes: Registry → Ready (two pins only). LCF / Housing links not flipped.

### EC-04-CLOUD-B — Cloud load Buffer + Debt
- Owner: Orchestrator
- Status: **done** (2026-11-15)
- Output: releases **276** (`consumer-credit-outstanding`, 1,208) – **277** (`household-financial-wealth`, 447)

### VAL-EC-04-LCF — Validation Cost/Ledger LCF packs
- Owner: Validation
- Status: **done – pass** (2026-11-15) — 38/0/0
- Kickoff: [agent-kickoff-validation-economy-04-lcf.md](agent-kickoff-validation-economy-04-lcf.md)
- Series: `family-spending-by-category` – `family-spending-by-income`
- Output: [qa_report_economy_04_lcf_2026-11-15.md](../data/qa/qa_report_economy_04_lcf_2026-11-15.md)
- Notes: Registry → Ready. Cloud releases **278** – **279**

### EC-G3-04b — Draw Cost – Buffer – Debt – Ledger (honest adjacent)
- Owner: Orchestrator
- Status: **done** (2026-11-15)
- Cloud Ready: 276–279 (+ Phase 1 273–275)
- Output: `/economy?domain=household` — cost – ledger – buffer – debt live; `household-living-model.ts`
- Notes: Ledger = adjacent LCF + ETB (different years), not a fake budget; Follows → Inflation / Tax burden / Housing wealth / Housing mortgages; tsc + eslint pass

### EC-G4-04b — Gate 4 re-check after deepen
- Owner: Orchestrator (+ Validation roll-up)
- Status: **done** (2026-11-15) — **Ready with fixes**
- Output: [gate4-audit-household-deepen.md](gate4-audit-household-deepen.md) – [qa_economy_domain04_gate4_deepen_2026-11-15.md](../data/qa/qa_economy_domain04_gate4_deepen_2026-11-15.md)
- Fixes: source feet follow open table – Data method/status/ETB companion – WAS accreditation label – Cost share EmptyStage
- Cloud: **273–279** (+ ETB companion **263**)

### Review — Economy Domain 04 (complete)
- **Shipped:** Are we better off? – Saving – Cost of Living – Household Ledger (adjacent) – Financial Buffer – Weight of Debt – Data – Follows – Gates 2–4
- **Cloud:** 273–279 – RHDI 61/2/0 – Buffer/Debt 40/0/0 – LCF 38/0/0
- **Honesty kept:** no fake household budget; Cost ≠ CPI basket; Buffer ≠ DGD8; Debt ≠ mortgage-rate burden; Housing property/MLAR link-only
- **Deferred:** phone 390px; UKEA re-pin after **22 Dec 2026**; WAS Round 9 when published
- **Next:** none for Domain 04 — Orchestrator picks next Economy domain


## Economy & Public Finance – Domain 10 Economic policy – 2026-11-15

Owner brief received 2026-11-15 (ten policy areas; one evidence record per decision; five sections; traceability). Kickoff: [agent-kickoff-economy-10-policy.md](agent-kickoff-economy-10-policy.md). Standards: [economy-10-policy-source-standards.md](economy-10-policy-source-standards.md). Peers: Energy Domain 10 (Decision Ledger), Housing Domain 10.

**Domain 10 question (provisional):** Which decisions shaped Britain's economy, why were they introduced, what changed, and what evidence exists about their consequences?

**Flagship:** The economic decision ledger.

**Status:** **complete** (2026-11-17) — Gates 2–4; `/economy?domain=policy` – 26 records – Storage packs – Validation PASS – Gate 4 Ready.  
**Rule:** No causal arrows. Announcement ≠ assent ≠ commencement ≠ repeal. Housing / Energy records referenced by id, never copied. Net debt is not PSNFL; borrowing is not the current budget.  
**Audit:** [gate4-audit-economy-10-policy.md](gate4-audit-economy-10-policy.md) – QA `data/qa/qa_economy_domain10_policy_2026-11-17.md`.

### EP01 — Schema and source standards (brief priority 1)
- Owner: Orchestrator
- Status: **done** (2026-11-15)
- Output: `policy_event.py` — optional `policy_area` (ten areas), `repealed_date`, `dossier` (background – objectives – mechanism – implementation – measures – financial – evaluations – related); statuses announced / proposed / expired / reversed; Economy topics. Housing and Energy files still load unchanged.
- Docs: [economy-10-policy-source-standards.md](economy-10-policy-source-standards.md)

### EP02 — Initial catalogue (brief priority 2)
- Owner: Orchestrator (web-fetch verification against legislation.gov.uk, Hansard, GOV.UK, OBR, Bank of England)
- Status: **done** (2026-11-15, three passes) — 19 records – 19 evidence records – 7 evaluations – 5 eras – 11 relationships
- Output: `data/economy/economic-policy/events.json` – `pledges.json` (4 listed, 0 scored) – `GATE1_COMPOSITION.md` (Study C locked) – `source_register.csv` – `reuse_map.md` – `README.md`
- Anchors: BoE Act 1946 (14 Feb 1946) – BoE Act 1998 (announced 6 May 1997 – assent 23 Apr 1998 – in force 1 Jun 1998, SI 1998/1120) – NMWA 1998 – FSMA 2000 – Pensions Act 2008 – Fiscal Responsibility Act 2010 (repealed 23 Mar 2011) – BRNAA 2011 (SI 2011/892: 23 Mar / 4 Apr 2011) – OBR (4 Apr 2011) – WRA 2012 – FSA 2012 – EU (Future Relationship) Act 2020 – CJRS (20 Mar 2020 → 30 Sep 2021) – Charter for Budget Responsibility, Autumn 2025 (mandate paras 3.6–3.8 quoted)
- Second pass: commencement orders for NMWA / FSMA / Pensions 2008 / WRA 2012 / FSA 2012 / EU(FR)A; FRA 2010 duties; CJRS £70.0bn; TCA dates (Commission); evaluations NAO ×3, LPC, OBR reviews ×3
- Third pass (institutions, brief priority 4): CRCA 2005 + HMRC (18 Apr 2005) – Monetary Policy Committee (1 Jun 1998) – FCA + PRA (1 Apr 2013) – Budget Responsibility Act 2024 (assent 10 Sep 2024; s.1 in force 15 Oct 2024)
- Not pinned (honest): 1992 inflation objective (BoE 1993 PDF over fetch limit); interim OBR day (2014 review says "established in 2010", staff transferred May 2010); 1946 appointed day; UC national roll-out; Low Pay Commission founding date; HM Treasury as an institution record
- Tests: `tests/test_economy_policy_events.py` (39 policy tests pass). Pre-existing failure in `test_industrial_policy_events.py` (stale `retrieved_at`), not touched.

### EP03 — Cloud
- Owner: Orchestrator
- Status: **done** (2026-11-15) — packs `economy.policy-events` – `economy.policy-pledges` registered and pushed to Storage (`bx-data-archive/economy/economic-policy/`). Local files kept for tests.

### EP04 — Gate 2 UI
- Owner: Orchestrator
- Status: **done (code)** (2026-11-15) — `PolicyCanvas.tsx` + `policy-model.ts`; shared `CatalogueDossier` extended with optional evidence sections (no fork); Energy pack loaders take a pack id; Follow edges policy → Debt borrowing / Inflation rate
- Views: ledger (Policy area – Era menus) – institutions – eras – changes – evidence – promise
- Verified: `tsc` clean; eslint no errors; **browser not inspected** (API not running in this session)

### EP-CROSS / EP-BUDGETS / EP-PIN-GAPS / EP-EVAL / EP-PLEDGE — Catalogue deepen
- Owner: Orchestrator (Domain 10)
- Status: **done** (2026-11-17) — 26 events; Housing/Energy `dossier.related`; Budgets Jun 2010 – Autumn 2024 – Autumn 2025 with OBR `financial[]`; pins for 1992 objective, interim OBR 17 May 2010, 1946 appointed day, UC GB full-service 12 Dec 2018, LPC, HMT; IFS UC eval; symmetric rule filed (`docs/economy-10-symmetric-target-scoring-rule.md`); 0 pledges scored
- Output: `events.json` – deepen script – standards docs – Validation kickoff
- Notes: Managed-migration UC completion deliberately not collapsed into one day; Storage packs re-pushed `--keep-local` 2026-11-17

### EP-NOTION — Domain 10 + Control
- Owner: Orchestrator (Domain 10)
- Status: **done** (2026-11-17) — Notion plan page updated; Control already showed Orchestrator 10 deepen

### VAL-EC-10 — Independent Validation
- Owner: Validation
- Status: **done** (2026-11-17) — **PASS** (warns)
- Output: `data/qa/qa_economy_domain10_policy_2026-11-17.md`
- Notes: No silent rewrites; optional later SR&O 1946/237 URL if found

### EC-G3-10 — Gate 3 polish
- Owner: Orchestrator (Domain 10)
- Status: **done** (2026-11-17) — no UI code change required; menus/EmptyStage/Follow already honest for deepen depth

### EC-G4-10 — Gate 4
- Owner: Orchestrator (Domain 10)
- Status: **done** (2026-11-17)
- Output: [gate4-audit-economy-10-policy.md](gate4-audit-economy-10-policy.md) Mode B + 390px browser

### Review — Economy Domain 10 (Orchestrator 10 exit)
- **Shipped:** catalogue deepen 19→26; cross-links; Budgets+OBR; gap pins; pledge rule filed (0 scored); Notion; Validation PASS; Storage; Gate 4 Ready
- **Blocked:** none on Domain 10
- **Next:** Sector Orchestrator after Domain 09 track exits — **do not** start sector audit from this chat

## Review — BX-BACK-001 Price Paid search – 2026-11-15

- **Shipped:** Pro Postgres already live; table was still empty. Restored `pp-2025.csv` from Storage, loaded **992 278** rows (~323 MB). Meta `available: true`; sample search OX28 returns sales.
- **Blocked:** none
- **Next:** hard-refresh Housing › Prices › Transactions; Railway API already points at the same Supabase DB so no redeploy needed for data

## Cross-sector – Terms registry and `Term` marker – 2026-11-14

Decided with owner 2026-11-14. Pages read as if written for people who already know the data. Fix in two layers: expand bare acronyms in copy, and a shared "i" marker that opens a plain definition. Sector by sector, Housing first; the glossary is derived from each sector's real copy, not written in the abstract. Seed: `docs/glossary-seed-housing.md`.

### GLOSS-01 — Terms registry (Orchestrator) — done 2026-11-14

- `data/glossary/terms.yaml`: slug, short, full name, one-sentence plain definition, longer note (optional), sector, related indicator ids, source URL. Shipped: migration `008_glossary_terms.sql`, loader `britain_exchange.glossary`, 77 rows loaded to Supabase.
- Postgres table `glossary_terms` loaded by `src/britain_exchange/` loader; local YAML is connector pin only (cloud rule).
- API: `GET /glossary` (all, by sector) and `GET /glossary/{slug}`.
- Indicator manifests may list `terms: [slug]`.
- Seed from the Housing table; Validation checks each definition against the publisher's own wording.

### GLOSS-02 — `Term` primitive and glossary page (Orchestrator, `web/src/brand/`) — done 2026-11-14

- One component `<Term slug>children</Term>`: small mono "i" in a hairline circle after the term, ink only, no underline on the text. Opens a paper popover on click or keyboard focus (not hover only): short form, full name, one sentence, "More" link. Popover reuses existing disclosure and panel styles.
- Allowed in labels, menus, figure strip, stage meta, Notes foot. Never inside a plot. First occurrence per stage only.
- Rule: more than three markers on one stage means the copy is wrong; send it back to the copy pass.
- "Terms" row inside the existing Sources & notes disclosure listing terms used on that stage. No separate "How to read" section; the one-Notes-foot rule stands.
- `/glossary` page listing terms by sector; footer link; terms included in search alongside indicators.

### GLOSS-03-HOUSING — Housing copy pass (Housing, with Orchestrator review) — first pass done 2026-11-14; owner review of placements pending

- Expand the bare labels listed at the end of `docs/glossary-seed-housing.md`.
- Place `Term` markers on first occurrences across the nine Housing domains.
- No new notes blocks; definitions come from the registry only.
- Then repeat for Energy (GLOSS-03-ENERGY) and Economy (GLOSS-03-ECONOMY), each deriving its own seed first.
