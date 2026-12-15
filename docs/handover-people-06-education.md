# Handover — People 06 Education & Skills (G1 research audit)

**Date:** 2026-12-15 · **Task:** PE-G1-06 · **Notion:** [06 · Education & Skills](https://app.notion.com/p/41c65471768581daa658d12ffe13b14e) · **Taxonomy:** [people-g1-taxonomy-ownership.md](people-g1-taxonomy-ownership.md) · **Kickoff:** [agent-kickoff-people-06-education.md](agent-kickoff-people-06-education.md)

This audit checked the ten research areas (+ destinations cross-cut) against the repo, the Registry, and live publisher pages. **Nothing here becomes Ready from G1 alone.** The only education pin in the repo is `gcse-grade-4-english-maths`: Registry says Ready, but the cloud API could not serve it on audit day and the local raw/curated files are gone (Storage archive only). Treat it as **seed / re-pin required**, not as a production-ready explorer series.

**How far to trust this.** Live HTTP checks against DfE Explore Education Statistics (EES) HTML + `api.education.gov.uk/statistics/v1` were run on 2026-12-15. Six direct CSV downloads returned HTTP 200 with expected columns (§3a). Spot-checked release pages for KS2, KS4, pupils, absence, workforce, FE, apprenticeships, destinations, UK ETS, LEO and widening participation. HESA pages returned Cloudflare 403 from this agent; treat HE detail as **identified, licence/access NOT VERIFIED**. Production Railway (`british-exchange-production.up.railway.app`) returned **Application not found** for `/indicators*` — cloud catalogue **NOT VERIFIED**. Items marked **NOT VERIFIED** must be re-checked at pin time.

---

## 1. Coverage by research area

Ten areas = coverage, **not** ten tabs. Destinations are a cross-cut only when the publisher publishes a linked cohort.

| # | Area | Brief priority | Status | Notes |
| --- | --- | --- | --- | --- |
| 1 | Early years and school readiness | P4 | identified | Funded early education + EYFSP on EES; eligibility ≠ take-up ≠ GLD. |
| 2 | Schools and pupils | P1 | identified | School census / pupils & characteristics (latest academic year 2025/26, published 4 Jun 2026). |
| 3 | Attendance, absence and exclusions | P1 | identified | Term absence (autumn+spring 2025/26) + weekly attendance publication; suspensions/exclusions separate. Absence ≠ CME ≠ exclusion. |
| 4 | Educational attainment | P1 | identified (seed partial) | KS2 revised 2025/26 (10 Dec 2026); KS4 provisional 2025/26 (15 Oct 2026). Progress 8 **unavailable** for 2024/25 and 2025/26. Seed GCSE needs re-pin onto latest file. |
| 5 | Educational inequality | P2 | identified | FSM / disadvantage gaps and characteristic cuts sit inside attainment + pupils releases; KS2 disadvantage gap index dataset live. Synthesis → People 07 later. |
| 6 | SEN and disability | P2 | identified | SEN in England + EHCP publications on API; admin identification ≠ disability prevalence (People 04 Census/FRS). |
| 7 | Teachers, workforce and school resources | P2 | identified | School workforce in England (2025, 4 Jun 2026) on EES HTML; **not** in the 26-publication statistics API catalogue — pin via release downloads. FTE ≠ headcount ≠ spending. |
| 8 | FE, vocational routes and apprenticeships | P3 | identified | Apprenticeships + FE & skills on EES (both latest 2025/26 as of 10 Dec 2026). Starts ≠ unique learners ≠ achievements. |
| 9 | Higher education and graduate outcomes | P3 | identified (access caveats) | UCAS public pages live; HESA/Jisc blocked by bot wall here; LEO graduate outcomes on EES (2023–24, 25 Jun 2026); widening participation 2024/25. Earnings Follow Economy. |
| 10 | Skills, qualifications and lifelong learning | P4 | identified | APS / Census highest qualification; NEET annual brief on API; UK Education and Training Statistics 2026. Adult skills surveys thin / method-broken — say so. |
| — | Cross-cut: transitions / destinations | with P1/P3 | identified | KS4 and 16–18 destination measures on EES with sustained destination fields — **linked official cohorts only**. |

---

## 2. Already in the project (reuse, do not re-ingest / do not fork)

| Item | Where | Use |
| --- | --- | --- |
| `gcse-grade-4-english-maths` | People 06 · Registry **Ready** (last checked 2026-11-03) · connector + manifest present · local raw/curated **missing** · Storage archive key `people/gcse-grade-4-english-maths/raw/2026-11-03/…` · Railway `/indicators/gcse-grade-4-english-maths` → **404 / app missing** on 2026-12-15 | Area 4 seed. Re-pin from current EES dataset (see §2a); never fork a second GCSE series. |
| Sector catalogue entry | `web/src/brand/sector-pages.ts` → domain `education` lists only this series; `domain-sources.ts` `education: []` | UI shell not built; catalogue only. |
| QA note | `data/qa/people_wave_2026_11_03.md` — 16 rows, last valued 64.8 | Historical local QA; does not prove cloud Ready today. |
| People 01 MYE / age structure | Ready | Denominators for rates when periods/ages align. |
| People 04 child health (NCMP etc.) | Health | Follow only for school-age health context. |
| People 03 family context | Households | Follow later. |
| Economy COFOG / ESA education spending | `tes-by-function*` series note `cofog-09-education`; `esa-gg-expenditure-by-function` note `esa-gf09-education`; CPIH education | **Follow only** — People must not re-ingest public education spending. |
| Economy ASHE / employment | Economy | Graduate earnings and labour outcomes Follow Economy when canonical. |
| People 07 inequality synthesis | not opened | Disadvantage *measures* can live in 06; mobility synthesis waits. |
| Domain 05 Healthcare | parked | Out of scope. |

### 2a. Seed `gcse-grade-4-english-maths` — audit verdict

| Check | Result |
| --- | --- |
| Manifest / connector | Present; pins release id `4d8e7324-89d0-486e-9f66-cb6cb7edd1da`, series `engmath_94_percent`, All state-funded, England |
| Manifest `official_release_date` | `2025-02-05` — **stale label** vs live page metadata: that release version’s `published` is **2026-04-23** (academic year 2024/25) |
| Latest KS4 on EES | Academic year **2025/26 provisional**, published **2026-10-15**; Progress 8 not calculable for 2024/25 or 2025/26 |
| Live API dataset | `National characteristics by school types data` id `18e39901-7fe3-8372-8b2b-33f7ae1e1d12` (latest version published 2026-10-28); CSV header includes `engmath_94_*` and `version`; sample National / All state-funded / Total / Provisional → **64.8** for 2025/26 |
| Local files | Only `manifest.yaml`; raw CSV deleted after Storage upload (`_archive_index.json`, `local_deleted: true`) |
| Cloud Postgres | **NOT VERIFIED** — production host returned Application not found |
| Registry | Status Ready, Priority P2, England, OGL — do not invent a second row; refresh Evidence / Last checked after re-pin + Validation + cloud load |

**Action for Wave A:** re-pin seed onto the current characteristics dataset (include provisional 2025/26; keep revised history; mark provisional dotted). Fix status mapping in the connector (today it marks `revised` as `provisional` — invert that at re-pin). Restore raw from Storage or re-download; do not fork.

---

## 3. Source families (one connector per source, many indicators)

Prefer **DfE EES** for England schools / FE / destinations. Use the Statistics API (`https://api.education.gov.uk/statistics/v1`) where a dataset exists; fall back to release ZIP / data-guidance downloads for publications missing from the API catalogue (notably school workforce).

| Family | Source | Feeds | Script route (spot-checked ✓ / caveat) |
| --- | --- | --- | --- |
| **F1 EES Statistics API** | `GET /publications`, `/publications/{id}/data-sets`, `/data-sets/{id}/csv` | Areas 1–6, 8, destinations, NEET | Live ✓ — 26 publications listed 2026-12-15; gzip CSV |
| **F2 EES release pages / ZIP downloads** | find-statistics HTML + content downloads | Workforce, FE detail, UK ETS, anything not yet on API | Landing pages ✓; individual ZIP file URLs resolve at pin time |
| **F3 Destinations (linked cohorts)** | KS4 destination measures; 16–18 destinations; longer-term destinations; progression to HE/training | Cross-cut | Dataset CSVs live ✓; school-level huge — national / LA first |
| **F4 HESA / Jisc + UCAS** | Student / graduate / graduate outcomes; UCAS end-of-cycle | Area 9 | UCAS landing ✓; HESA **403 Cloudflare** — licence + download path **NOT VERIFIED** |
| **F5 ONS APS / Census qualifications** | Highest qualification, adult learning | Area 10 | ONS education topic ✓; specific APS table URL used in audit **404** — pin Nomis/ONS dataset at ingest |
| **F6 Devolved education stats** | Scottish Government; StatsWales; DE NI | All areas, nation-side-by-side | Collection / topic pages ✓; file-level **NOT VERIFIED** |
| **F7 Economy Follow** | COFOG GF09 / ESA GF09 education spending; ASHE; employment | Spending & earnings context | Already in Economy — Follow only |

### 3a. Spot-checked direct downloads / APIs (2026-12-15)

| # | URL / resource | HTTP | What we saw |
| --- | --- | --- | --- |
| 1 | `…/data-sets/01a0624a-0d56-77e4-8e98-43bbcc0c4255/csv` (KS2 national headlines) | 200 gzip CSV | 11 data rows; 2025/26 `Provisional` RWM expected 63.3 |
| 2 | `…/data-sets/102f9901-7628-f374-bc64-906d075ee072/csv` (KS2 disadvantage gap index) | 200 gzip CSV | Gap index through 2025/26 `Revised` |
| 3 | `…/data-sets/019efe34-f746-72db-a258-06676f74ce09/csv` (funded early education headlines) | 200 gzip CSV | Headline take-up columns present |
| 4 | `…/data-sets/1d419801-a90e-f970-9335-a13623faccbe/csv` (apprenticeship full-year headlines) | 200 gzip CSV | Starts / achievements / participation; 2025/26 National Total starts 378,420 |
| 5 | `…/data-sets/18e39901-7fe3-8372-8b2b-33f7ae1e1d12/csv` (KS4 national characteristics by school types) | 200 gzip CSV | `engmath_94_*`, Attainment 8, Progress fields; 2025/26 Provisional All state-funded Total engmath_94 **64.8** |
| 6 | `…/data-sets/019d4f41-22d1-71b2-a1a7-f3b91026815b/csv` (KS4 leavers destinations) | 200 gzip CSV | Sustained education/employment/apprenticeships destination fields; version column |

Also verified live (landing / metadata, not always full CSV): KS4 2025/26 page; KS2 2025/26-revised; pupils 2025/26; absence; workforce; FE 2025/26; apprenticeships; UK ETS 2026; LEO 2023–24; widening participation 2024/25; publications list API; StatsWales education topic; DE NI statistics; gov.scot school education collection; UCAS data & analysis; ONS education & childcare topic.

**NOT VERIFIED / failed this pass:** HESA HTML (403); OECD PIAAC (403); Railway production indicators (app missing); old content.explore release URL from the seed manifest (404); school-workforce API dataset (publication not in API list); specific ONS APS qualifications dataset URL tried (404).

---

## 4. Indicator inventory

Proposed ids are provisional (People confirms them in G2; naming matches existing People kebab-case, no `education-` prefix unless needed for clarity). "Wave" follows §6.

### 1 · Early years and school readiness

| Proposed id | Source and edition | Gap it fills | Wave | Status |
| --- | --- | --- | --- | --- |
| `funded-early-education-take-up-england` | EES Funded early education and childcare — Headline figures dataset `019efe34-f746-72db-a258-06676f74ce09` (to 2026) | eligibility vs registered take-up | D | identified |
| `eyfsp-good-level-of-development-england` | EES EYFSP results — headline measures by characteristics `019ac0fb-e082-7202-871f-439d6d036893` (to 2025/26) | school readiness | D | identified |
| `eyfsp-by-deprivation-england` | EYFSP deprivation dataset `019ac0fc-29f3-77d7-ae85-73e6d61a4648` | early inequality | D | identified |

### 2 · Schools and pupils

| Proposed id | Source and edition | Wave | Status |
| --- | --- | --- | --- |
| `school-pupils-headcount-england` | EES School pupils and their characteristics 2025/26 (4 Jun 2026) — national/LA pupil counts by phase | A | identified |
| `school-fsm-eligibility-england` | Same publication — FSM eligibility dataset `019e7404-df19-71ce-90a8-f2e3db7dd7fa` | A | identified |
| `school-class-sizes-england` | Class sizes dataset `019e7401-70d1-73ca-9855-bd7258e5a1ca` | later | identified |
| `schools-by-type-england` | School characteristics / school-level tables (careful: school count ≠ pupil count) | A | identified |

### 3 · Attendance, absence and exclusions

| Proposed id | Source and edition | Wave | Status |
| --- | --- | --- | --- |
| `pupil-absence-overall-england` | EES Pupil absence — sessions by reason / overall rates (latest autumn+spring 2025/26, 15 Oct 2026) | A | identified |
| `pupil-persistent-absence-england` | Absence for persistent and severe absentees `019d209c-08dc-74b6-9edb-52d521406fcf` | A | identified |
| `pupil-attendance-weekly-england` | Pupil attendance in schools (weekly) — operational; not a substitute for census absence | later | identified |
| `suspensions-exclusions-england` | Suspensions and permanent exclusions 2025/26 autumn term (19 Nov 2026) | B | identified |
| `children-missing-education-england` | Children missing education census (Jan 2026 pub) | later | identified |

### 4 · Educational attainment

| Proposed id | Source and edition | Wave | Status |
| --- | --- | --- | --- |
| `gcse-grade-4-english-maths` | EES KS4 — `engmath_94_percent` All state-funded; re-pin to dataset `18e39901-7fe3-8372-8b2b-33f7ae1e1d12` | A (re-pin) | **seed / re-pin** |
| `ks4-attainment-8-england` | Same KS4 characteristics file — `attainment8_average` | A | identified |
| `ks2-expected-standard-rwm-england` | KS2 national headlines `01a0624a-0d56-77e4-8e98-43bbcc0c4255` + revised characteristics; pin **revised** when present | A | identified |
| `phonics-year-1-england` | Phonics screening check (8 Oct 2026) | later | identified |
| `ks5-a-level-england` | 16 to 19 performance (12 Nov 2026) | C | identified |
| Progress 8 | KS4 release states **not possible** for 2024/25 and 2025/26 (no KS2 prior attainment) | — | **unsupported** (current years) |

### 5 · Educational inequality

| Proposed id | Source and edition | Wave | Status |
| --- | --- | --- | --- |
| `ks2-disadvantage-gap-index-england` | Disadvantage gap index dataset `102f9901-7628-f374-bc64-906d075ee072` | B | identified |
| `ks4-fsm-grade4-gap-england` | Derived from KS4 characteristics FSM breakdowns (label as derived) **or** publisher gap if published | B | identified |
| Characteristic cuts (sex, ethnicity, SEN, EAL) | Prefer filters inside attainment connectors, not duplicate series | B | identified |
| Social mobility synthesis | People **07** | — | out of scope |

### 6 · SEN and disability

| Proposed id | Source and edition | Wave | Status |
| --- | --- | --- | --- |
| `sen-pupils-england` | SEN in England — pupils by type of SEN provision `019df85e-ab00-7458-a4ff-b381997776cb` | B | identified |
| `ehc-plans-england` | Education, health and care plans (stock / new / timeliness datasets) | B | identified |
| `sen-attainment-ks4-england` | KS4 accountability by SEN provision dataset | B | identified |
| Disability prevalence | People 04 Census / FRS | — | Follow only |

### 7 · Teachers, workforce and school resources

| Proposed id | Source and edition | Wave | Status |
| --- | --- | --- | --- |
| `school-teachers-fte-england` | School workforce in England 2025 (4 Jun 2026) — release download (**not** in API publication list) | B | identified (file URL at pin time) |
| `pupil-teacher-ratio-england` | Same release | B | identified |
| `teacher-vacancies-england` | Same / related tables | later | identified |
| `pgitt-trainee-need-england` | Teacher demand & PGITT need API dataset `01a24156-15c8-7548-9a56-c68baf23613a` ✓ | later | identified |
| Education spending | Economy COFOG/ESA | — | Follow |

### 8 · FE, vocational routes and apprenticeships

| Proposed id | Source and edition | Wave | Status |
| --- | --- | --- | --- |
| `apprenticeship-starts-england` | Apprenticeships full-year headlines `1d419801-a90e-f970-9335-a13623faccbe` | C | identified |
| `apprenticeship-achievements-england` | Same file — achievements column | C | identified |
| `apprenticeship-participation-england` | Same file — participation ≠ starts | C | identified |
| `fe-participation-england` | Further education and skills 2025/26 (10 Dec 2026) | C | identified |
| `fe-workforce-england` | Further education workforce (10 Dec 2026) | later | identified |

### 9 · Higher education and graduate outcomes

| Proposed id | Source and edition | Wave | Status |
| --- | --- | --- | --- |
| `ucas-acceptances-uk` | UCAS end-of-cycle / public data | C | identified (exact file **NOT VERIFIED**) |
| `hesa-he-student-enrolments-uk` | HESA/Jisc students | C | identified (**access NOT VERIFIED**) |
| `widening-participation-he-england` | EES Widening participation in HE 2024/25 (9 Jul 2026) | C | identified |
| `leo-graduate-outcomes-england` | EES LEO graduate and postgraduate outcomes 2023–24 (25 Jun 2026) | C | identified |
| Graduate earnings | Economy ASHE / LEO earnings tables if Economy already owns | — | **Follow Economy** |

### 10 · Skills, qualifications and lifelong learning

| Proposed id | Source and edition | Wave | Status |
| --- | --- | --- | --- |
| `highest-qualification-aps-uk` | ONS APS highest qualification | D | identified (table URL **NOT VERIFIED**) |
| `neet-16-24-uk` | EES NEET statistics annual brief — LFS estimates dataset `019cc380-4628-71be-bdc2-a01a95b64c89` | D | identified |
| `education-training-stats-uk` | Education and Training Statistics for the UK 2026 (12 Nov 2026) — comparative overview only | D | identified |
| Census highest qualification | Census 2021 via Nomis (same bulk pattern as Health/Households) | later | identified |

### Cross-cut · Educational transitions / destinations

| Proposed id | Source and edition | Wave | Status |
| --- | --- | --- | --- |
| `ks4-sustained-destinations-england` | KS4 destination measures — leavers destinations dataset `019d4f41-22d1-71b2-a1a7-f3b91026815b` (sustained education/employment/apprenticeships) | A | identified |
| `ks5-sustained-destinations-england` | 16–19 destination measures | C | identified |
| `progression-to-he-or-training-england` | Progression to HE or training dataset | C | identified |
| Stitched pupil trajectories from unrelated aggregates | — | — | **unsupported** |

---

## 5. Statistical contract for this domain (what must not go wrong)

1. **Unit discipline.** Pupil ≠ enrolment episode ≠ school ≠ staff headcount ≠ staff FTE ≠ apprenticeship start ≠ participation ≠ achievement ≠ graduate ≠ applicant. Label every unit; never plot mismatched units as one series.
2. **Academic year vs calendar year vs financial year.** DfE school stats are usually academic year (Sep–Aug). Store `period_start`/`period_end` as the connector already does for GCSE (`YYYY-09-01` → next `08-31`). Do not join FY spending to academic attainment without an explicit caveat.
3. **Provisional vs revised vs final.** Autumn/provisional KS4 is revised the following year. KS2 2025/26 has a **revised** release (10 Dec 2026) while the headlines API file still carries a Provisional 2025/26 row — pin the publisher’s preferred vintage and mark provisional dotted.
4. **England ≠ UK.** KS2/GCSE/SEN/EHCP/Progress measures are England (and sometimes England state-funded only). Show Scotland / Wales / NI beside, never sum into a fake UK total.
5. **Progress 8 gap.** Not calculable for 2024/25 or 2025/26 (no KS2 prior attainment for those cohorts). Do not invent or impute Progress 8; prefer Attainment 8 + grade 4+ English & maths.
6. **Exam disruption.** 2019/20–2020/21 centre/teacher assessed grades are not fully comparable — keep the seed caveat; extend to any long KS4 chart.
7. **Absence ≠ exclusion ≠ CME ≠ elective home education.** Separate publications; separate series; no stacked “out of school” total unless the publisher defines one.
8. **SEN identification ≠ disability prevalence.** EHCP / SEN support are administrative. Disability outcomes stay with People 04 wording rules.
9. **Apprenticeship starts ≠ unique learners.** A person can start more than once; participation and achievements are different columns in the same file — keep them as separate indicators or clearly labelled measures.
10. **Destinations only from linked cohorts.** Use DfE destination measures (sustained destination definitions). Do not draw pathways by matching separate KS4 / FE / HE headcounts.
11. **No school-quality rankings from raw outcomes.** Intake and context dominate; school-level tables are for maps/Data with suppression and no league-table framing.
12. **HESA ≠ UCAS ≠ DfE HE.** Different universes and years; never splice acceptances, enrolments and graduates into one line without labels.
13. **Earnings and spending Follow Economy.** Do not fork ASHE, COFOG GF09, or ESA GF09 under People.
14. **Denominators from People 01** only when age, year and geography vintage match. Pupil counts from the school census are usually the right denominator for pupil rates — do not silently switch to MYE.
15. **Disclosure.** Respect suppression flags (`c`, `x`, `z`); do not fill gaps.

**Thin or unsupported (say so on the page):** Progress 8 for 2024/25–2025/26; UK-wide exam attainment; comparable SEN across UK nations; HESA bulk reuse until licence confirmed; adult literacy/numeracy long series after survey breaks; Railway cloud read for the GCSE seed until the app responds.

---

## 6. Recommended build order

| Wave | Brief priority | Contents | Why first |
| --- | --- | --- | --- |
| **A** | P1 | Re-pin `gcse-grade-4-english-maths`; add `ks4-attainment-8-england`; `ks2-expected-standard-rwm-england`; `school-pupils-headcount-england` (+ FSM eligibility); `pupil-absence-overall-england` + `pupil-persistent-absence-england`; `ks4-sustained-destinations-england` (national first) | One public story: who is in school, who attends, what they achieve, where they go — all England DfE EES, mostly API CSV. |
| **B** | P2 | Disadvantage gap index; KS4/KS2 characteristic gaps; SEN pupils + EHCP; suspensions/exclusions; school workforce FTE / PTR | Inequality and support without waiting on FE/HE. |
| **C** | P3 | Apprenticeship starts/achievements/participation; FE participation; widening participation; LEO; UCAS/HESA if licence clear; KS5 destinations | Post-16 routes; keep units separate. |
| **D** | P4 | EY take-up + EYFSP; NEET; APS/Census qualifications; UK ETS overview; devolved nation side-by-side; history deepen | Depth and UK composition last. |

**Calendar notes (as of 2026-12-15):** KS2 revised 2025/26 landed **10 Dec 2026** — Wave A should prefer revised KS2 where the measure exists. KS4 2025/26 is still **provisional** (15 Oct 2026). Apprenticeships and FE refreshed **10 Dec 2026**. School census characteristics currently **2025/26** (Jun 2026) — expect the next January census cycle before re-pinning pupils if a newer release appears at ingest.

---

## 7. Owner decisions needed

1. **Confirm Wave A slice** as in §6 (pupils + FSM, absence, KS2 RWM, KS4 grade 4+ / Attainment 8 re-pin, national KS4 sustained destinations). Cut destinations from A if the first explorer should stay smaller.
2. **GCSE seed:** keep single id `gcse-grade-4-english-maths`; re-pin to 2025/26 provisional + history; refresh Registry Last checked only after Validation + successful cloud load (do not treat today’s Registry Ready as cloud-complete).
3. **Progress 8:** omit from Wave A–B while DfE cannot calculate it; document on Notes when KS4 is shown.
4. **Destinations geography:** national (+ region/LA later) before school-level (multi-million-row files).
5. **HESA/Jisc:** confirm whether public aggregate tables are enough under OGL-equivalent terms, or whether a Jisc licence is required before Scoping → Sourcing.
6. **Devolved nations:** side-by-side from Wave D (or earlier if owner wants Scotland/Wales/NI tabs sooner); never a summed UK attainment total.
7. **Registry:** create **Scoping** rows wave by wave (paste drafts in §7a). Do not mark Ready from this audit.
8. **Cloud API outage:** Orchestrator to restore/verify Railway `/indicators` before any Education Ready claim; G1 could not read the catalogue.

### 7a. Paste-ready Registry Scoping drafts (Wave A)

Create as **Scoping** (not Ready). Agent/owner: people. Sector: People & Society. Licence: OGL v3.0 unless noted. Priority: P1.

| Dataset / Indicator | Publisher | Source URL | Series ID (provisional) | Geography | Frequency | Evidence / output (until pin) |
| --- | --- | --- | --- | --- | --- | --- |
| School pupils headcount (England) | DfE | https://explore-education-statistics.service.gov.uk/find-statistics/school-pupils-and-their-characteristics/2025-26 | school-pupils-headcount-england | England | annual | PE-G1-06 handover §4.2 |
| School FSM eligibility (England) | DfE | same | school-fsm-eligibility-england | England | annual | dataset `019e7404-df19-71ce-90a8-f2e3db7dd7fa` |
| Pupil overall absence (England) | DfE | https://explore-education-statistics.service.gov.uk/find-statistics/pupil-absence-in-schools-in-england | pupil-absence-overall-england | England | term / annual | autumn+spring 2025/26 release |
| Pupil persistent absence (England) | DfE | same | pupil-persistent-absence-england | England | term / annual | dataset `019d209c-08dc-74b6-9edb-52d521406fcf` |
| KS2 expected standard RWM (England) | DfE | https://explore-education-statistics.service.gov.uk/find-statistics/key-stage-2-attainment/2025-26-revised | ks2-expected-standard-rwm-england | England | annual | headlines `01a0624a-…` + revised characteristics |
| KS4 Attainment 8 (England) | DfE | https://explore-education-statistics.service.gov.uk/find-statistics/key-stage-4-performance/2025-26 | ks4-attainment-8-england | England | annual | dataset `18e39901-7fe3-8372-8b2b-33f7ae1e1d12` |
| KS4 sustained destinations (England) | DfE | https://explore-education-statistics.service.gov.uk/find-statistics/key-stage-4-destination-measures | ks4-sustained-destinations-england | England | annual | dataset `019d4f41-22d1-71b2-a1a7-f3b91026815b` |

**Existing row to refresh (not duplicate):** [GCSE grade 4+ English and maths](https://app.notion.com/40d65471768581249c47ee48d9be1b17) — after re-pin/QA/cloud, update Evidence, Last checked, and caveats (provisional 2025/26; Progress 8 N/A).

Wave B+ drafts can be opened when Wave A ingest starts (SEN, EHCP, gap index, workforce, exclusions).

---

## 8. Provisional shape of the explorer (proposal for G3, owner decides; not a tab per area)

Built from the data’s questions, using Housing/Energy tab rules (sentence case, Map for places, Data last): **Pupils** (headcount, phase, FSM) · **Attendance** (overall / persistent absence) · **Attainment** (KS2 RWM, GCSE grade 4+ English & maths, Attainment 8) · **Destinations** (sustained KS4 destinations) · **Data**. Gaps, SEN, workforce, FE/HE join as waves land. Claude owns creative direction after owner review; this only fixes what the data can answer. Ten research areas must not become ten tabs.

---

## 9. Paths

- **People (data):** `src/people/connectors/`, `data/people/<indicator-id>/` — start from `gcse_grade_4_english_maths.py`
- **Orchestrator (UI, after cloud Ready):** `web/src/brand/people/` (`EducationCanvas` TBD), keys in `terms.ts`, `citations.ts`, `domain-sources.ts`, `sector-pages.ts`; glossary rows in `data/glossary/terms.yaml`
- **Validation:** `data/qa/`
- **Follow:** Economy spending/earnings; People 01 denominators; People 04 child health; People 07 synthesis later
- **Out of scope:** Domain 05 Healthcare; ingest/UI from this G1 task alone
