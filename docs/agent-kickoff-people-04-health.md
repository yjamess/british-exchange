# Kickoff — People – Domain 04 Health & Health Outcomes

**Sector:** [People & Society](https://app.notion.com/p/40d654717685819e8d4ff7a613402ee3)  
**Domain brief:** [04 · Health & Health Outcomes](https://app.notion.com/p/41c65471768581f5b4afceac411d742a)  
**Work plan:** Wave A–C Ready + UI; **Wave D opened 2026-12-15** (illness / mental health)  
**Owner:** People – **Paths:** `src/people/`, `data/people/`  
**Must follow:** [people-g1-taxonomy-ownership.md](people-g1-taxonomy-ownership.md)  
**Source inventory:** [handover-people-04-health.md](handover-people-04-health.md) (read first: §3 families, §5 statistical contract, §6 order, §8 display rules)  
**Pin pattern:** `src/people/connectors/_pinned.py` (pin + checksum, ONS symbols `[x] [z] [w] [u]`). Do not edit that file without telling the Households orchestrator; both domains import it.

## Hand-off: Wave D to the People agent (2026-12-15)

**Orchestrator opened Wave D** after Wave C cloud + UI. Illness and mental health outcomes — not NHS services (Domain 05).

| Task | Indicator (planned) | Notes |
| --- | --- | --- |
| PE-G2-04L | `qof-disease-prevalence-england` | NHS England QOF 2025–26 registers; diagnosed prevalence only |
| PE-G2-04M | `disability-prevalence-uk` | DWP Family Resources Survey; survey, not Census |
| PE-G2-04N | `suicides-uk` | ONS suicides definition (exact ICD ages); Samaritans 116 123; never methods of death |
| PE-G2-04O | APMS / CMD (if pinable) | Adult Psychiatric Morbidity Survey — confirm release file before Registry Scoping |

**Prompt:**

> You are the People agent for British Exchange. Read `AGENTS.md`, this Wave D hand-off, and `docs/handover-people-04-health.md` (§3 areas 3–5, §5 honesty locks). Scope then ingest PE-G2-04L → 04N on `src/people/` and `data/people/` only. Create Registry Scoping rows before pin. Diagnosed ≠ survey ≠ self-report; never sum overlapping conditions; suicide is not a proxy for overall mental health; no NHS waits/treatment. Use `_pinned.py` (do not edit). Do not mark Ready, load Supabase, or edit UI. Return per indicator: URLs, checksums, row counts, caveats.

### Wave D — not in this pass
- Devolved GP-register systems (Scotland/Wales/NI) unless an England-first pin lands cleanly with them; cancer prevalence; MBRRACE; Wave E behaviours.

---

## Hand-off: life-table re-pin 2023–25 (2026-12-15)

**Calendar task, overdue.** ONS published *National life tables – life expectancy in the UK: 2023 to 2025* on **10 December 2026**. Re-pin **both** series the same day (rule: never leave them on different editions).

| Indicator | Connector | Landing |
| --- | --- | --- |
| `life-expectancy-at-birth` | `life_expectancy_at_birth.py` | [National life tables: UK](https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/lifeexpectancies/datasets/nationallifetablesunitedkingdomreferencetables) |
| `life-expectancy-nations-ages` | `life_expectancy_nations_ages.py` | [Period expectation of life (ex)](https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/lifeexpectancies/datasets/periodexpectationoflifeexbysingleyearofage) |

**Also:** re-read [OSR register row 743](https://osr.statisticsauthority.gov.uk/) (National Life Tables accreditation) and note status in validation notes.

**Prompt:**

> You are the People agent for British Exchange. Re-pin `life-expectancy-at-birth` and `life-expectancy-nations-ages` together to the ONS 2023–25 National life tables edition (released 10 December 2026). Read `AGENTS.md`, this kickoff section, and the two connectors. Confirm direct download filenames from each landing page, update PIN / URL / SHA / release date / SOURCE_VERSION, write new raw under a dated `raw/2026-12-15/` (or today's date), rebuild curated observations, update manifests and READMEs. Keep the UK age-0 ownership rule (nations-ages still drops K02000001 age 0). Do not load Supabase, do not edit UI or citations (orchestrator does that after Validation). Return: URLs, checksums, row counts, sample UK age-0 ex values for 2023–25 vs bulletin (female 83.3, male 79.4), and OSR 743 note.

## Hand-off: Wave C to the People agent (2026-12-15)

**Orchestrator opened Wave C** (owner: push through Health without per-step approval). Deepens inequalities and lived health. **Do not** ingest full nation IoD polygon packs in this pass — deprivation labels already come from `hle-by-deprivation-ew`; IoD as a standalone geography pack stays later.

| Task | Indicator | Registry |
| --- | --- | --- |
| PE-G2-04H | `health-inequalities-sii-rii-england` | [SII/RII Fingertips](https://app.notion.com/p/43765471768581419de9c86d632c9c9a) |
| PE-G2-04I | `avoidable-mortality-by-deprivation-ew` | [Avoidable by deprivation](https://app.notion.com/p/43765471768581eb9f8fd3839e7dc6d2) |
| PE-G2-04J | `census-general-health-ew` | [TS037](https://app.notion.com/p/43765471768581f98a21f0899f421504) |
| PE-G2-04K | `census-disability-ew` | [TS038](https://app.notion.com/p/4376547176858183b883f542273c164a) |

**Prompt:**

> You are the People agent for British Exchange. Read `AGENTS.md`, `docs/agent-kickoff-people-04-health.md` (Wave C hand-off) and `docs/handover-people-04-health.md` (§3 areas 4+8, §5, §6 Wave C). Build PE-G2-04H → 04K in order on `src/people/` and `data/people/` only. First Fingertips (F3) ingest is 04H — one thin connector reusable later. Prefer age-standardised Census ASP files for 04J/04K. Follow the source gate and Do-not list. Use `_pinned.py` (do not edit). For each indicator: pin raw, typed observations, manifest with Notion registry URL, connector `main()`, README, validation notes; reconcile sample cells to publisher tables. Do not mark Ready, load Supabase, edit UI/glossary/`terms.ts`, or touch Households. Return per indicator: URLs, retrieval date, entrypoint, paths, checksums, row counts, caveats.

### PE-G2-04H — SII / RII (England, Fingertips)
- Indicators: `92901`, `93190` (life expectancy SII at birth / 65); `92031`, `90825` (HLE SII). England, regions, LAs as published.
- Record: publisher, period, geography, sex; never plot against ONS three-year `hle-by-deprivation-ew` without labelling both sources and methods.
- Checks: match published Fingertips values for a sample of areas/years; note designation / provisional flags.

### PE-G2-04I — Avoidable mortality by deprivation (E&W)
- Source: ONS socioeconomic inequalities in avoidable mortality (latest release; confirm 2025/2026 edition at pin).
- Record: avoidable / preventable / treatable as published; deprivation groups; rates and counts as published. Classification ≠ individual judgement.
- Checks: sample figures vs bulletin; England vs Wales never summed into UK.

### PE-G2-04J — Census general health (TS037)
- Prefer `TS037ASP` (age-standardised) for place comparisons; store geography levels Nomis/ONS publish.
- Census Day 2021; E&W only.

### PE-G2-04K — Census disability (TS038)
- Prefer `TS038ASP`. Equality Act two-stage wording. **Do not** mix with Scotland 2022 / NI 2021 single-stage wording.
- Checks: England and Wales totals vs Census bulletin; categories as published.

### Wave C — not in this pass
- Full IoD / WIMD / SIMD / NIMDM geography packs; MBRRACE; Wave D–E behaviours. **UI for Wave C:** done by orchestrator 2026-12-15 (Data + Gaps › Avoidable).

---

## Hand-off: Wave B to the People agent (2026-12-09)

**Owner opened Wave B.** Causes (`deaths-by-cause-ew`) already Ready — **do not re-ingest**. Remaining Wave B indicators only:

| Task | Indicator | Registry |
| --- | --- | --- |
| PE-G2-04E | `life-expectancy-local-areas` | [local areas](https://app.notion.com/p/42a654717685810eb482dece3e677ff2) |
| PE-G2-04F | `deaths-scotland` | [Scotland NRS](https://app.notion.com/p/42a654717685812da571d3836bd05b8f) |
| PE-G2-04G | `deaths-northern-ireland` | [NI NISRA](https://app.notion.com/p/42a65471768581b7aa54d7da1d6a6831) |

**Orchestrator readiness check (2026-12-09):**
- Landing pages respond: [ONS local LE dataset](https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/healthandlifeexpectancies/datasets/lifeexpectancyforlocalareasoftheuk) (2001–03 to 2022–24 edition, released 10 Dec 2025, ~35 MB xlsx); [NRS ASDR ESP](https://nrscotland.gov.uk/publications/age-standardised-death-rates-calculated-using-the-european-standard-population/) (2025 spreadsheet published 3 Nov 2026); [NISRA RGAR 2025 Deaths](https://www.nisra.gov.uk/publications/registrar-general-annual-report-2025-deaths) (Excel + ODS, 19 Nov 2026).
- Direct download URLs / filenames: **confirm at pin time** from each landing page (not hard-coded here).
- Pattern connectors: `life_expectancy_nations_ages.py`, `deaths_registered_ew.py`. Use `_pinned.py`; do not edit it.
- Nations rule (owner): each nation keeps its own registrar definition and registration basis. **Never sum** Scotland + NI + E&W into a UK total. Store and label separately.

**Prompt to start the People agent:**

> You are the People agent for British Exchange. Read `AGENTS.md`, `docs/agent-kickoff-people-04-health.md` (Wave B hand-off) and `docs/handover-people-04-health.md` (§3, §5, §6, §8). Build Wave B remaining tasks PE-G2-04E, PE-G2-04F, PE-G2-04G in that order on `src/people/` and `data/people/` only. Do **not** re-ingest `deaths-by-cause-ew` (already Ready). Follow the source gate and Do-not list. Use `src/people/connectors/_pinned.py` (do not edit it). For each indicator: pin raw with SHA-256, write typed observations, `manifest.yaml` with the Notion registry URL, connector with `main()`, README and validation notes; reconcile sample cells against the published bulletin or tables. Do not mark Ready, load to Supabase, edit UI / glossary / `terms.ts`, or touch Economy, Housing, Energy, Regions or Households connectors. Return per indicator: source URLs, retrieval date, entrypoint, output paths, checksums, row counts, and caveats.

### PE-G2-04E — Life expectancy for local areas
- Source: ONS Life expectancy for local areas of the UK, 2001–03 to 2022–24 (10 Dec 2025)
- Keep: period life expectancy at birth and other published ages; sex; LAs, ICBs, regions, nations, Scottish/Welsh health boards, NI LGDs as published; **95% intervals**; Aug 2025 boundaries as stated by ONS
- Record: **abridged** tables — differ ~0.1 year from complete national tables; never splice with `life-expectancy-nations-ages` or `life-expectancy-at-birth` into one series. City of London and Isles of Scilly excluded by publisher — do not invent values. Prefer the main three-year rolling dataset over the single-year “official statistics in development” companion unless the owner later asks for it.
- Checks: reproduce a sample of LA and nation figures from the bulletin; geography codes and labels match the published file.

### PE-G2-04F — Deaths, Scotland (NRS)
- Source: NRS age-standardised death rates using ESP2013 (2025 edition, 3 Nov 2026)
- Keep: ASDR (ESP2013), sex and geography levels the spreadsheet publishes (Scotland, NHS boards, council areas); units `per 100,000 (ESP2013)` or as labelled
- Record: **registration** basis (NRS 8-day rule); not occurrences; Scotland only — never add to E&W Series DR
- Checks: match a sample of Scotland / board rates to the published sheet; note any provisional years

### PE-G2-04G — Deaths, Northern Ireland (NISRA)
- Source: NISRA Registrar General Annual Report 2025 — Deaths tables (19 Nov 2026)
- Keep: counts and rates NISRA publishes for NI and LGDs (HSC trust rates only if the tables include them with a stable time series — RGAR notes rebased MYE gaps for trusts)
- Record: registration basis; ICD-10 where applicable; NI only — never sum with other nations
- Checks: reproduce 2025 NI total deaths (bulletin: 17,754) and a sample LGD figure; prefer age-standardised rates if present in the Deaths or related RGAR tables — if only crude rates / counts exist, store what is published and say so in the manifest (do not invent ESP2013 rates)

### Wave B — not in this pass
- `deaths-by-cause-ew` (already Ready)
- MBRRACE-UK; Wave C–E; UI changes; cloud load

---

## Hand-off: Wave A to the People agent (2026-12-02)

**Orchestrator readiness check (done 2026-12-02):**
- Registry rows exist at Scoping for 04A–04D and open correctly (links in `docs/work-plan.md`).
- The five landing pages respond (HTTP 200): single-year life expectancy, HLE UK, Series DR, HLE by deprivation England, HLE by deprivation Wales.
- **Not yet verified:** the direct workbook filenames named in each task (they are taken from the research notes). The People agent confirms each from the landing page at pin time.
- National life tables 2023–25 are due **10 Dec 2026** and were not out at the time of writing. Check the release page before pinning 04A and the re-pin of `life-expectancy-at-birth`. If they are out, pin the new edition and say so in the manifest.
- MBRRACE-UK is out of scope (licence blocked). Nothing from `timms.le.ac.uk` or `npeu.ox.ac.uk` is to be downloaded into `data/people/`.

**Prompt to start the People agent (paste into a new chat):**

> You are the People agent for British Exchange. Read `AGENTS.md`, `docs/agent-kickoff-people-04-health.md` and `docs/handover-people-04-health.md` (§3, §5, §6). Build Wave A of People Domain 04 Health, tasks PE-G2-04A to PE-G2-04D, in order, on `src/people/` and `data/people/` only. Follow the source gate and the Do-not list in the kickoff. Use `src/people/connectors/_pinned.py` (do not edit it) and copy `life_expectancy_at_birth.py` as the pattern. For each indicator: pin raw with SHA-256, write typed observations, `manifest.yaml`, connector with `main()`, README and validation notes, then reconcile against the published bulletin and, for 04A, against the Ready `life-expectancy-at-birth` rows. Do not mark anything Ready, load to Supabase, edit UI files, glossary or `terms.ts`, or touch Economy, Housing, Energy, Regions or the Households domain. Return, per indicator: source URLs, retrieval date, entrypoint, output paths, checksums, and any caveat you found that is not already in the kickoff.

---

**No Ready from this kickoff alone.** Each indicator passes People ingest → Validation → cloud load → Registry Ready. The UI waits for cloud Ready. Claude creative design is on HOLD (owner decision, Notion brief).

---

## Domain question

How healthy is Britain, how has that changed over time, and why do health outcomes differ across places and populations?

## Boundary reminders

- **Domain 04** owns population health, illness, disability, mental health outcomes and mortality rates and causes.
- **Domain 05** owns services, referrals, waits, treatment, staffing. No mental healthcare provision here.
- **Domain 01** owns births, fertility, total deaths and denominators: reuse, never re-ingest.
- **Economy** owns spending and labour-market series (including sickness inactivity). **Domain 09** owns life satisfaction, anxiety (ONS4) and loneliness.

---

## Wave A tasks (P1 longevity and healthy years, plus the first deprivation gap)

### PE-G2-04A — Life expectancy by nation and single age
- Indicator (proposed): `life-expectancy-nations-ages`
- Source: ONS period expectation of life by single year of age, UK and constituent countries, 1980–82 to 2022–24 (or 2023–25 if published 10 Dec 2026: check the release page first)
- Direct file: `…/datasets/periodexpectationoflifeexbysingleyearofage/current/timeseries3yearex19802022.xlsx` (verify the filename at pin time)
- Keep: UK, GB, E&W, England, Wales, Scotland, NI as published; sex; single age 0–100; 3-year period labels; no intervals published (do not invent any)
- Checks: reproduce age-0 and age-65 values for a sample of periods against the bulletin; age 0 must match the Ready `life-expectancy-at-birth` rows to the published decimal. Note complete vs abridged tables differ by about 0.1 year and must not be spliced.

### PE-G2-04B — Healthy life expectancy (UK)
- Indicator (proposed): `healthy-life-expectancy-uk`
- Source: ONS health state life expectancies, UK, 2011–13 to 2022–24 (released 19 Feb 2026); file `healthylifeexpectancyuk.xlsx`
- Keep: HLE and life expectancy at birth and 65, sex, 5-year age bands as published, areas (UK, nations, regions, upper-tier areas), 95% intervals, NI series start 2014–16
- Record in the manifest: **Official statistics in development**; December 2024 method change makes the series incomparable with earlier releases and with the NI DoH series; City of London and Isles of Scilly excluded
- Derived measures (`years in poor health = LE − HLE`, `share of life in good health = HLE ÷ LE`) are **not stored as source data**. List the formula in the manifest `transformations`. The UI computes them and labels them as Exchange-derived. Do not subtract intervals; say so.

### PE-G2-04C — Deaths registered, England and Wales
- Indicator (proposed): `deaths-registered-ew` (replaces the Scoping row *Deaths registered England and Wales*)
- Source: ONS Deaths registered in England and Wales, Series DR 2025 (25 Sep 2026); file `annualdeathregistrations2025.xlsx`
- Keep: counts, age-specific rates, age-standardised rates (**ESP2013**), leading causes, sex, regions, LAs, with the publisher's suppression markers
- Record: **registrations, not occurrences**; E&W combined includes non-residents while England and Wales separately exclude them (so parts do not sum to the total); ICD-10 and coding changes (IRIS 2014, MUSE 5.8 from 2022, COVID codes); Death Certification Reform 9 Sep 2024
- Do not re-ingest total deaths: People 01 `population-components-of-change` owns those. State which tables overlap and reconcile one year.

### PE-G2-04D — Healthy life expectancy and life expectancy by deprivation (England and Wales)
- Indicator (proposed): `hle-by-deprivation-ew` (owner added to Wave A, 2026-12-02)
- Source: ONS healthy life expectancy by national area deprivation, England (IMD deciles, `hleimd2224eng.xlsx`) and Wales (WIMD quintiles, `hleimd2224wal.xlsx`), 2022–24, released 15 Apr 2026
- Keep: life expectancy and HLE at birth and 65, sex, decile or quintile, the published slope index of inequality (SII) and range, 95% intervals, the period labels
- Record: England and Wales are **two series, not one** (IMD deciles vs WIMD quintiles; never compare across); IMD 2015, 2019 and 2025 (and WIMD 2014, 2019, 2025) are mixed within the series, so store the index vintage the publisher states per period; **Official statistics in development**
- Do not scope Scotland (SIMD) or Northern Ireland (NIMDM) here. They are separate sources and not yet in the Registry.
- **Fingertips cross-check (owner accepted Fingertips, 2026-12-02):** this wave does **not** ingest Fingertips. In the validation notes only, compare the England SII for life expectancy at birth (`92901`, 2022–24) and HLE (`92031`) with the SII published in the ONS workbook, and say whether they agree and why they might not (different deprivation vintage, method, simulated intervals). Use `…/api/all_data/csv/for_one_indicator?indicator_id=<id>`, save nothing under `data/people/`, and ignore rows labelled "Limits for SII regression charts". Do **not** use Fingertips `90366` as a life-expectancy source: it is a single-year OHID series, not the ONS three-year series.

### Nations rule (owner decision, 2026-12-02)
Each nation is stored and shown with its own registrar's definition. **Never sum nations into a UK total** and never compose one from different bases. Scotland and Northern Ireland deaths are Wave B.

### Not in this wave
MBRRACE-UK perinatal and maternal mortality. The owner has **requested** data from HQIP (2026-12-02); no reply is recorded yet (route in the handover §7a). Do not download them into `data/people/`, load them or republish them until the permission is recorded in the Registry rows.

---

## For every task (source gate, from the Notion brief)

1. Verify the exact original URL, publisher, release, licence, reference period, geography and boundary version, denominators, classification (ICD-10 / HLE definition), survey design and precision, standardisation, revisions and suppression.
2. Raw snapshot under `data/people/<id>/raw/<date>/` with SHA-256 and retrieval timestamp; curated typed observations; `manifest.yaml`; connector `people.connectors.<module>` with `main()`; README.
3. Run `cd src && uv run python -m people.connectors.<module>`; validate the curated file against the source tables.
4. Hand off to Validation with: source URLs, retrieval date, entrypoint, output paths, checksums. Do not mark Ready.
5. Registry: one row per indicator (Scoping → Sourcing → Ingesting → Validation). The registry has no "Source identified" status; use Scoping and say it in the caveats.
6. Unit labels must say what is measured: `years`, `deaths`, `per 100,000 (ESP2013)`. Observation status: `provisional` only where the publisher says so.

## Do not

- Edit Economy, Housing, Energy or Regions trees, or the Households orchestrator's connectors and manifests.
- Mark anything Ready, or skip Validation.
- Pin an old edition without checking for a newer one (National life tables 2023–25 is due 10 Dec 2026).
- Join period and cohort life expectancy, complete and abridged tables, or registrations and occurrences into one series.
- Store derived years-in-poor-health values as if they were published.
- Ingest NHS referral, therapy, waiting-list or staffing data, or subjective wellbeing.

## Exit

Orchestrator reviews the handover → Validation (P1 wave) → cloud load via `britain_exchange.load_ready` → Registry Ready → glossary rows and `terms.ts`, `citations.ts`, `series` entries → functional Health shell (G3) → owner review before any Claude presentation brief.
