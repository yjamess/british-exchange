# Handover — People 04 Health & Health Outcomes (G1 research audit)

**Date:** 2026-12-02 · **Task:** PE-G1-04 · **Notion:** [04 · Health & Health Outcomes](https://app.notion.com/p/41c65471768581f5b4afceac411d742a) · **Taxonomy:** [people-g1-taxonomy-ownership.md](people-g1-taxonomy-ownership.md)

This audit checked the nine research areas against the repo, the cloud API, the Registry and live publisher pages. **Nothing here is Ready except `life-expectancy-at-birth`.** Every other row is *identified*: a real official source exists, but no pin, QA or cloud load has happened.

**How far to trust this.** Three research agents verified editions, release dates and URLs against publisher pages on 2026-12-02. The Orchestrator spot-checked six direct URLs (HLE UK, local-area life expectancy, Series DR, avoidable mortality, Census TS038 bulk zip, Fingertips API): all returned HTTP 200 with the expected file type. Anything else must be re-verified at the pin step, as the source gate in the brief requires. Items marked **NOT VERIFIED** were not confirmed.

---

## 1. Coverage by research area

| # | Area | Brief priority | Status | Notes |
| --- | --- | --- | --- | --- |
| 1 | Life expectancy and healthspan | P1 | **Ready (partial)** + identified | Ready: UK, age 0, male/female only. Missing: age 65, nations, local areas, healthy life expectancy (HLE), deprivation. UK disability-free life expectancy (DFLE) is **blocked** (ONS paused it after 2020–22). |
| 2 | Mortality and causes of death | P1 | identified | England and Wales (E&W) from ONS; Scotland and Northern Ireland (NI) from their registrars. ONS no longer publishes a UK-wide annual series. |
| 3 | Disease prevalence, long-term conditions | P2 | identified | Four separate GP-register systems, one per nation, plus cancer registries and surveys. |
| 4 | Disability and limiting illness | P2 | identified | E&W Census 2021 fits our existing Nomis pipeline. Scotland and NI use different question wording. |
| 5 | Mental health outcomes | P2 | identified (some blocked) | Strong survey sources; child survey stale (2023); OHID self-harm admissions paused. |
| 6 | Health behaviours and risk factors | P4 | identified | Smoking, alcohol, drugs, obesity, activity. Most local detail comes via the OHID Fingertips API. |
| 7 | Maternal, infant, child health | P4 | identified | ONS E&W perinatal and child mortality, NCMP child obesity. MBRRACE-UK is **not OGL** (see §5). |
| 8 | Health inequalities and geography | P3 | identified | Deprivation gaps are the strongest data. Routine mortality by ethnicity or religion is **thin or blocked**. |
| 9 | Avoidable and premature mortality | P4 | identified | ONS avoidable mortality is now **E&W only**; Scotland, NI and Wales publish their own. |

---

## 2. Already in the project (reuse, do not re-ingest)

| Item | Where | Use |
| --- | --- | --- |
| `life-expectancy-at-birth` | People · Ready · Postgres release 113, 86 rows | Area 1. ONS National life tables UK 2022–24 (10 Dec 2025), age 0, male/female, UK. **Re-pin due 10 Dec 2026** (2023–25 edition). The manifest points at an on-disk raw file that is no longer local; re-pinning also restores the local pin. |
| Registry row *Deaths registered England and Wales* | Scoping, no data | Becomes the E&W deaths task. Its source URL (2025 summary) is superseded by the full Series DR (§4). |
| `population-components-of-change`, `total-fertility-rate-england-wales`, MYE and age-structure series | People 01 · Ready | Denominators for rates; birth and total-death counts. Domain 04 owns rates, causes and outcomes; it does not re-ingest births or total deaths. |
| Economic inactivity (long-term / temporary sick) | Economy | Follow only. |
| EHS accessibility adaptations, Category 1 hazards | Housing | Follow only. |
| `nhs-elective-waiting-list` | People 05 | Out of scope. |
| Healthcare spending | Economy 07 | Out of scope. |
| Disability employment (LFS A08) | Economy | Follow only. |
| ONS "anxiety yesterday" personal wellbeing, WEMWBS, loneliness | People 09 | Out of scope; flag only. |

---

## 3. Source families (one connector per source, many indicators)

| Family | Source | Feeds | Script route (spot-checked ✓) |
| --- | --- | --- | --- |
| **F1 ONS life expectancy** | National life tables (nations, single age), life expectancy for local areas, HLE UK, HLE × deprivation E&W, MSOA HLE, projected life tables | Area 1, 8 | Direct XLSX over HTTP ✓ |
| **F2 ONS deaths** | Series DR; Nomis `NM_161_1` cause CSV API; avoidable mortality (+ deprivation tables); suicides; alcohol-specific deaths; drug poisoning; child, infant and perinatal mortality; linked births | Areas 2, 5, 6, 7, 8, 9 | Direct XLSX ✓; Nomis CSV API |
| **F3 OHID Fingertips API** | PHOF, mortality, smoking, alcohol, obesity, activity, NCMP, SII/RII, premature mortality, disease profiles | Areas 3, 5, 6, 7, 8, 9 | `fingertips.phe.org.uk/api/all_data/csv/for_one_indicator?indicator_id=<id>` ✓ (re-checked 2026-12-02; one indicator per call; whole-profile pulls time out) |
| **F4 Census 2021 via Nomis bulk** | `TS037` general health, `TS038` disability, plus `…ASP` age-standardised files | Areas 4, 8 | `nomisweb.co.uk/output/census/2021/census2021-ts038.zip` ✓. Same pattern as the Households Census ingests. |
| **F5 Surveys and GP registers (England)** | QOF 2025–26, Health Survey for England 2024, APMS 2023/4, NDRS cancer registrations and prevalence, primary-care dementia data, FRS disability, ONS smoking | Areas 3, 4, 5, 6 | Static XLSX/CSV links on release pages (resolve hrefs at pin time) |
| **F6 Devolved** | NRS, NISRA, Public Health Scotland, Public Health Wales, StatsWales API, DoH NI | Areas 2, 3, 5, 7, 9 | Mixed. Several direct URLs **NOT VERIFIED**. |

**Fingertips risk:** DHSC is replacing Fingertips with *Find public health data* (beta Aug/Sep 2026, launch 2027, new API). Build F3 as one thin connector so a migration is a single change. Terms are OGL v3.0 with Crown attribution and access date. **Accepted by the owner 2026-12-02** (§7).

**Fingertips API, checked 2026-12-02 (all HTTP 200):**
- Profiles: `/api/profiles` (38). Indicator metadata: `/api/indicator_metadata/csv/by_profile_id?profile_id=<id>` and `…/by_indicator_id?indicator_ids=<id>`. Data: `/api/all_data/csv/for_one_indicator?indicator_id=<id>` (one indicator per call; `90366` returned 113,292 rows, 28 MB; `92901` 15,714 rows).
- Columns: indicator id and name, area code, name and type, sex, age, category type and category (deprivation deciles), time period and its sortable form, value, 95% limits, count, denominator, value note, trend flags. Keep the **value note** (provisional flags live there) and the **time period range** (`1y`, `3y`).
- Useful profiles: Mortality (`125`, 75 indicators), PHOF (`19`, 176), Suicide Prevention (`91`), Adult mental health (`50`), Child and Maternal Health (`105`), Alcohol (`87`), Smoking (`18`), Obesity and activity (`32`). Profile `154` (Inequality Tools) returned no indicators.
- Metadata carries `Copyright: © Crown copyright` and an OGL re-use statement per indicator. Record it in the manifest `licence` field and cite it.
- **Trap: two life-expectancy series for England.** Fingertips `90366` is an OHID single-year series (`1y`; the 2025 value is flagged "based on provisional mortality and population data") and is not the ONS three-year series that `life-expectancy-nations-ages` stores (latest 2022–24). Never put them on one chart or in one series; if both appear, each carries its own publisher and period. For Wave A use the ONS file. `90366` also holds life expectancy by IMD decile, which duplicates the ONS deprivation file.
- **Trap: SII vintage.** `92901` blends IMD 2010, 2015, 2019 and 2025 across its periods, and its confidence intervals are simulated. Rows labelled "Limits for SII regression charts" are chart helpers, not measurements: filter them out.

---

## 4. Indicator inventory

Proposed ids are provisional (People confirms them in G2; they follow existing People naming, no `health-` prefix). "Wave" is the recommended build order in §6.

### 1 · Life expectancy and healthspan

| Proposed id | Source and edition | Gap it fills | Wave | Status |
| --- | --- | --- | --- | --- |
| `life-expectancy-at-birth` | ONS NLT UK 2022–24 | already Ready (UK, age 0) | re-pin 10 Dec | **Ready** |
| `life-expectancy-nations-ages` | ONS period expectation of life by single year of age, 1980–82 to 2022–24, UK, GB, E&W and four nations, age 0–100 | age 65, nations | A | identified |
| `life-expectancy-local-areas` | ONS Life expectancy for local areas, 2001–03 to 2022–24, LAs, ICBs, regions, nations, 95% intervals | map + local gaps | B | identified |
| `healthy-life-expectancy-uk` | ONS Health state life expectancies, 2011–13 to 2022–24 (released 19 Feb 2026) | healthspan; years in poor health derived (`LE − HLE`) | A | identified |
| `hle-by-deprivation-ew` | ONS HLE by national area deprivation, England (IMD deciles) and Wales (WIMD quintiles) separately, with SII (released 15 Apr 2026) | deprivation gap | A (owner, 2026-12-02) | identified |
| `hle-msoa-ew` | ONS HSLE for MSOAs, 2019–23 (30 Jul 2026) | small-area map | later | identified |
| `life-expectancy-projected-cohort` | ONS past and projected period and cohort life tables, 2024-based (15 May 2026) | period vs cohort | later | identified |
| UK `dfle` | ONS DFLE, last edition 2020–22 | disability-free years | — | **blocked** (paused, Census wording mismatch) |
| `dfle-england-fingertips` | OHID Fingertips `93562` (birth), `93523` (65): disability-free life expectancy, England | disability-free years | C (candidate) | **found 2026-12-02; provenance, method and period NOT VERIFIED.** Do not treat the UK DFLE block as lifted. Check whether it is the ONS series or an OHID one before scoping. |

### 2 · Mortality and causes of death

| Proposed id | Source and edition | Wave | Status |
| --- | --- | --- | --- |
| `deaths-registered-ew` | ONS Series DR 2025 (25 Sep 2026): counts, age-specific, **ESP2013** age-standardised rates, leading causes, regions, LAs | A | identified (replaces Scoping row) |
| `deaths-by-cause-ew` | Nomis `NM_161_1` mortality statistics, 2013–2025, full ICD-10 | B | identified |
| `deaths-weekly-ew` | ONS weekly provisional deaths (live; 2 Dec 2026) | later | identified |
| `deaths-scotland`, `deaths-northern-ireland` | NRS (ASDR 2025, 3 Nov 2026), NISRA (19 Nov 2026); shown beside England and Wales, never summed (owner, 2026-12-02) | B | identified (file URLs NOT VERIFIED) |
| UK vital statistics | ONS, stopped at 2021 | — | **unsupported** (discontinued) |

### 3 · Disease prevalence and long-term conditions

| Proposed id | Source and edition | Wave | Status |
| --- | --- | --- | --- |
| `qof-disease-prevalence-england` | NHS England QOF 2025–26 (27 Aug 2026), 21 registers; diagnosed prevalence only, never care performance | D | identified |
| `gp-disease-prevalence-scotland` / `-wales` / `-northern-ireland` | PHS (29 Sep 2026), StatsWales/DHCW (12 Nov 2026), DoH NI NICAF (19 May 2026); each uses a different system | later | identified |
| `cancer-incidence` (England, Scotland, Wales, NI) | NDRS 2024 (5 Nov 2026); PHS 2024; PHW 2022; NICR 2023 | D | identified |
| `cancer-prevalence-england` | NDRS 2022 snapshot | later | identified |
| `dementia-primary-care-england` | NHS England primary care dementia data (Sep 2026) | later | identified |
| `hse-longstanding-illness-england` | HSE 2024 (27 Jan 2026) | later | identified |

### 4 · Disability and limiting illness

| Proposed id | Source and edition | Wave | Status |
| --- | --- | --- | --- |
| `census-disability-ew` | Census 2021 `TS038` + `TS038ASP` (age-standardised), Nomis bulk | C | identified |
| `census-general-health-ew` | Census 2021 `TS037` + `TS037ASP` | C | identified |
| `census-disability-scotland` / `-northern-ireland` | Scotland's Census 2022; NISRA Census 2021 (`CT0040`) | later | identified (single-stage wording, **not** comparable with E&W Equality Act wording; Scotland 2022 learning-disability counts invalid) |
| `disability-prevalence-uk` | DWP Family Resources Survey 2024–25 (26 Mar 2026) | D | identified |

### 5 · Mental health outcomes

| Proposed id | Source and edition | Wave | Status |
| --- | --- | --- | --- |
| `suicides-uk` | ONS (13 Oct 2026), NRS (3 Nov 2026), NISRA (19 Nov 2026): intentional self-harm age 10+ plus undetermined intent age 15+ | D | identified |
| `adult-mental-disorders-england` | APMS 2023/4 (validated clinical scales) | D | identified |
| `child-mental-disorders-england` | MHCYP 2023 wave 4 (21 Nov 2023; no later wave) | later | identified (stale; mode break vs 2017) |
| `mental-health-gp-registers` | QOF depression and severe mental illness registers | later | identified (help-seeking, not true prevalence) |
| `depressive-symptoms-gb` | ONS OPN PHQ-8 (Apr 2025, irregular) | later | identified |
| `psychological-distress-ghq12` | UKHLS, SHeS, HSNI | later | identified (HSE dropped GHQ-12 in 2024) |
| OHID self-harm hospital admissions | Fingertips `21001` frozen at 2023/24 | — | **blocked** (paused; reflects coding, not need) |
| ONS "anxiety yesterday" | ONS wellbeing | — | **Domain 09** |

### 6 · Health behaviours and risk factors

| Proposed id | Source | Wave | Status |
| --- | --- | --- | --- |
| `adult-smoking-uk`, `smoking-england-local` | ONS APS (6 Oct 2026); OHID `92443` | E | identified |
| `adult-obesity-activity-england` | HSE 2024 measured BMI, alcohol, activity | E | identified |
| `physical-activity-local` | Sport England Active Lives via Fingertips `93014`, `93881`, `93982` | E | identified |
| `alcohol-specific-deaths-uk` | ONS (11 May 2026); OHID `91380` | E | identified |
| `drug-poisoning-deaths` | ONS E&W (4 Nov 2026); NRS; NISRA | E | identified |
| `diet-ndns-uk` | NDNS 2019–23 | later | identified (method break) |
| `illicit-drug-use-ew` | ONS CSEW; next edition **9 Dec 2026** | wait | identified |

### 7 · Maternal, infant and child health

| Proposed id | Source | Wave | Status |
| --- | --- | --- | --- |
| `infant-child-mortality-ew` | ONS (11 May 2026) + OHID `92196`, `92705`, `92530` | E | identified |
| `birthweight-preterm-ew` | ONS linked births / summary; OHID `20101`, `91743` | E | identified |
| `childhood-obesity-ncmp` | OHID NCMP 2025/26 (3 Nov 2026), Fingertips `90319`, `90323`, `20601`, `20602` | E | identified |
| `infant-mortality-scotland-ni` | NRS, NISRA | later | identified |
| `child-death-reviews-england` | NCMD (11 Nov 2026); licence NOT VERIFIED | later | identified |
| `perinatal-mortality-uk`, `maternal-mortality-uk` | MBRRACE-UK | — | **identified, licence blocker** (© HQIP, not OGL; maternal report is PDF only) |

### 8 · Health inequalities and geography

| Proposed id | Source | Wave | Status |
| --- | --- | --- | --- |
| `hle-by-deprivation-ew` | see area 1 | A | identified |
| `health-inequalities-sii-rii-england` | OHID Fingertips `92901` and `93190` (life expectancy at birth and 65), `92031` and `90825` (HLE at birth). England, regions, LAs by IMD decile. Cross-checked in Wave A against `hle-by-deprivation-ew` | C | identified (first F3 ingest) |
| `avoidable-mortality-by-deprivation-ew` | ONS socioeconomic inequalities in avoidable mortality (2 Nov 2026) | C | identified |
| `indices-of-deprivation` | MHCLG IoD 2025 (England); WIMD 2025; SIMD 2020v2; NIMDM 2017 | C | identified (**keep per nation; never compare deciles across nations**) |
| `census-health-by-ethnicity-religion-ew` | Census 2021 ethnic-group and religion by health | later | identified |
| `rural-urban-health-england` | Defra rural statistics (Jun 2026) | later | identified |
| `mortality-by-ethnic-group-ew` | ONS DCR 2025 | — | **blocked** (counts only; 20.4% missing ethnicity; no rates) |

### 9 · Avoidable and premature mortality

| Proposed id | Source | Wave | Status |
| --- | --- | --- | --- |
| `avoidable-mortality-ew` | ONS avoidable mortality 2025 (2 Nov 2026): avoidable, preventable, treatable, age-standardised, and years of life lost (ages 1–74 from the 2023 edition) | E | identified |
| `premature-mortality-england` | OHID mortality profile (`108`, `40401`, `40501`, `40601`, `40701`, `93721`) | E | identified |
| `avoidable-mortality-scotland` / `-northern-ireland` | NRS (17 Nov 2026); NI DoH (25 Mar 2026) | later | identified |
| Wales avoidable | PHW republishes ONS E&W | — | do not ingest |

---

## 5. Statistical contract for this domain (what must not go wrong)

1. **Unit discipline.** Counts, crude rates, age-standardised rates (ESP2013), life-table expectancy and survey percentages are different things. Never plot one against another, and label every unit.
2. **Period vs cohort life expectancy.** Period assumes today's mortality continues; cohort models improvement. Do not mix (a gap of about seven years).
3. **Overlapping three-year windows** (2020–22, 2021–23, 2022–24) share years. No significance claims between overlapping windows.
4. **Complete vs abridged life tables** differ by about ±0.1 year. Do not splice them into one series.
5. **HLE is "Official statistics in development".** The December 2024 method change (logistic regression plus Census interpolation) revised the whole series. It is not comparable with earlier releases or with the NI Department of Health series. Years in poor health and share of life in good health are **derived by the Exchange** and labelled so.
6. **Registration vs occurrence.** ONS E&W annual tables count registrations; coroner lags move deaths between years (suicide median delay is about six months in England). Scotland and NI differ. Never join registration and occurrence years.
7. **E&W ≠ UK.** E&W "combined" includes non-residents; England and Wales separately exclude them, so the parts do not sum to the total. Scotland, NI and Wales use different registrars and definitions.
8. **Deprivation indices are per nation and per vintage.** IMD 2015, 2019 and 2025 (and WIMD) are mixed inside the ONS series; SIMD and NIMDM are separate. Never compare deciles across nations.
9. **Diagnosed ≠ true prevalence ≠ self-report.** GP registers (help-seeking), validated symptom scales and self-reported conditions measure different things. Condition counts overlap: **never sum conditions into "people with a condition"**. Cancer incidence (new diagnoses) and prevalence (people alive) are separate series.
10. **Mental health instruments do not interchange:** CIS-R (APMS), PHQ-8, GHQ-12, SDQ and WEMWBS (Domain 09) measure different constructs. Children and adults only when the instrument matches.
11. **Census disability wording.** E&W uses the two-stage Equality Act question; Scotland 2022 and NI 2021 kept the single-stage 2011 wording. Use age-standardised files (`…ASP`) for any place or year comparison.
12. **Suicide and self-harm.** Use the publishers' exact definition (ICD-10 X60–X84, Y87.0 age 10+; undetermined Y10–Y34, Y87.2 age 15+). Apply ONS's rule of no rates under 20 deaths, three-year averages with intervals for small areas, **no methods of death**, and neutral support signposting (Samaritans 116 123). Do not use it as a proxy for overall mental health.
13. **Risk factors are context, not cause.** Do not stack smoking or obesity prevalence against mortality as an explanation. Avoidable mortality is a classification, not a judgement on any one death.
14. **Small numbers.** Infant mortality and local suicide counts are volatile; suppress or pool as the publisher does.
15. **Denominators come from People 01.** Match year, age, sex and boundary vintage. Do not extrapolate old populations to new boundaries.

**Thin or unsupported (say so on the page, do not paper over):** no UK-wide annual deaths or avoidable mortality from ONS (compose from four registrars, or show nations separately); no UK DFLE since 2020–22; no routine mortality rates by ethnicity or religion; MHCYP has no wave after 2023; HSE skipped 2023; NSW 2024–25 lost accreditation; OHID self-harm admissions paused; HLE sample falling in Scotland and NI after 2026.

---

## 6. Recommended build order

Waves follow the brief's priorities and share connectors, so each wave adds many indicators for little new code.

| Wave | Brief priority | Contents | Why first |
| --- | --- | --- | --- |
| **A** | P1 + first P3 | `life-expectancy-nations-ages`, `healthy-life-expectancy-uk`, `deaths-registered-ew`, `hle-by-deprivation-ew`, plus the 10 Dec re-pin of `life-expectancy-at-birth` | One question the public asks first: how long, in what health, and how it differs by deprivation. Four ONS workbooks, direct downloads, all F1 and F2. Fingertips SII (`92901`, `92031`) is a Validation cross-check only; nothing from F3 is ingested in this wave. |
| **B** | P1 | `life-expectancy-local-areas`, `deaths-by-cause-ew`, Scotland and NI deaths | Adds places and causes; unlocks a real map. |
| **C** | P3 | SII/RII (Fingertips), avoidable mortality by deprivation, indices of deprivation, Census `TS037` / `TS038` | The rest of the inequality story; first F3 and F4 use. |
| **D** | P2 | QOF registers, cancer incidence, FRS disability, APMS, suicides | Illness and mental health; needs the most definition work. |
| **E** | P4 | Behaviours (smoking, alcohol, drugs, obesity), infant and child, avoidable and premature mortality | Mostly Fingertips and ONS reference tables once F2 and F3 exist. |

**Calendar notes:** ONS National life tables 2023–25 lands **10 Dec 2026** (re-pin `life-expectancy-at-birth` and the nations file the same day); NI Department of Health life expectancy 2023–25 published 1 Dec 2026; CSEW drug misuse YE March 2026 lands **9 Dec 2026**; Public Health Wales framework **15 Dec 2026**. Wave A should pin the **2022–24** files only after confirming whether the 2023–25 edition is out, so we do not pin a stale edition.

---

## 7. Owner decisions (2026-12-02)

1. **First slice: Wave A plus the deprivation gaps.** `life-expectancy-nations-ages`, `healthy-life-expectancy-uk`, `deaths-registered-ew` and `hle-by-deprivation-ew` (moved up from Wave C). The explorer opens with only what is Ready, as Households did.
2. **UK-wide mortality: nations side by side.** Each nation keeps its own registrar's definition and registration basis. No UK total is composed, and the nations are never summed. Scotland and Northern Ireland follow in Wave B.
3. **MBRRACE-UK: request made to HQIP (owner, 2026-12-02).** Route in §7a. Until a written reply is recorded (date, contact, wording) it stays out of the build. Both Registry rows stay Blocked. If the reply covers HQIP only, ask NPEU separately for the maternal report.
4. **Registry: wave by wave.** Wave A and B rows were created on 2026-12-02 (Scoping); later waves open as they start. Two Blocked MBRRACE-UK rows were added the same day.
5. **Fingertips: accepted (owner, 2026-12-02).** One thin F3 connector, built so the 2027 migration to *Find public health data* is a single change. Wave A stays on the ONS workbooks (they cover every Wave A series directly). Fingertips is used in Wave A only as an **independent cross-check** for `hle-by-deprivation-ew` (SII `92901` and `92031`) and is first **ingested** in Wave C. Orchestrator reading of "I'm fine with Fingertips"; say if you want it ingested earlier.

### 7a. Where to get permission for MBRRACE-UK data (researched 2026-12-02)

MBRRACE-UK reports are commissioned by the Healthcare Quality Improvement Partnership (HQIP), which holds the copyright (© HQIP) and is the data controller. The reference tables we would ingest are published aggregate tables, so the **copyright request route** applies, not the data access route.

| Need | Route | Contact | Cost |
| --- | --- | --- | --- |
| **Reproduce published tables, text or charts** (what we need: aggregate perinatal mortality tables) | HQIP [copyright requests](https://www.hqip.org.uk/about-us/our-policies/copyright-requests/) | `communications@hqip.org.uk` | Free to charities, UK publicly funded bodies, educational publishers and the NHS, and for non-commercial use. Fees apply to commercial or revenue-generating use: £100 administration plus £500 per figure or table, £200 per page. |
| Small amounts of **unpublished** aggregate data | HQIP information sharing request (not a full data access form) | `datasharing@hqip.org.uk` | Not stated |
| **Record-level or linked data** (not needed) | [HQIP data access request](https://www.hqip.org.uk/programmes-data/requesting-access-to-hqip-data/data-access-request/) (monthly DARG review; MBRRACE-UK sends applicants to HQIP) | `datasharing@hqip.org.uk` | From £1,210 (anonymous data), non-refundable |

- **What to ask for:** written permission to hold and display the MBRRACE-UK perinatal (and, separately, maternal) reference-table figures on British Exchange, with a named citation. Say whether the site is free to read, and whether it earns revenue. The fee depends on that answer, and it is the owner's to give.
- **Attribution HQIP asks for:** cite the report (for example *Gallimore ID et al., MBRRACE-UK Perinatal Mortality Surveillance: UK Perinatal Deaths of Babies Born in 2024, Leicester: TIMMS, 2026*) and credit HQIP as copyright holder. Its data sharing agreement asks for the line "This publication is based on data collected by or on behalf of the Healthcare Quality Improvement Partnership, who have no responsibility or liability for the accuracy, currency, reliability and/or correctness of this publication." Use whatever wording the written permission specifies.
- **data.gov.uk check (done 2026-12-02): MBRRACE-UK is not listed there.** On the new National Data Library search, "MBRRACE" returns 0 results, and "perinatal mortality surveillance" (590 hits) shows only ONS, GLA, ISD Scotland and NHS Digital entries. HQIP does publish other programmes there (National Maternity and Perinatal Audit, Child Mortality and Social Deprivation), but not MBRRACE-UK. So HQIP's "already on data.gov.uk" fee exemption does **not** apply and the copyright request is needed. The old CKAN API (`/api/action/package_search`) was returning a "technical difficulties" page during the check, so the result comes from the website search only.
- **Two copyright holders for the maternal report.** The Oxford Research Archive record states "© 2025 Healthcare Quality Improvement Partnership (HQIP) and National Perinatal Epidemiology Unit (NPEU), University of Oxford", under the Archive's standard terms (no open licence). Ask both. NPEU is reachable via `mbrrace-uk@npeu.ox.ac.uk` (the address ONS itself refers people to). The perinatal site footer reads "© 2026 HQIP".
- **Where the files are.** Perinatal: Excel reference tables (`MBRRACE_Reference_Tables_2024.xlsx`, published 11 June 2026) and PDF reports on the TIMMS site, so an Excel connector is possible once permitted. Maternal: PDF only (compiled report, 122 pages, DOI 10.5287/ora-4javr692x, 11 Sept 2025), with no data release.
- **Do not** publish, store in `data/people/` or load to Supabase any MBRRACE figure while the licence is unresolved. Record the permission (date, contact, wording) in the Registry row and the manifest `licence` field before ingest.
- **Registry:** two Blocked rows exist (`perinatal-mortality-mbrrace-uk`, `maternal-mortality-mbrrace-uk`), both P2.

### 7b. Maternal report extraction procedure (done as a feasibility check; nothing stored)

The compiled report PDF was downloaded to a temporary folder outside the repo and the text layer extracted with `pypdf` (`uv run --with pypdf`). **No figures were copied into the repo, the Registry or any curated file.** What the check established:

| Finding | Detail |
| --- | --- |
| Tables are machine-readable | The text layer keeps row and column order, so the surveillance tables parse with a plain-text row parser. No OCR needed. |
| Surveillance tables are in Chapter 2 | Tables 2.1 to 2.19, on PDF pages 19 to 40. |
| Tables worth extracting once permitted | **2.1** rolling three-year rates 2003–05 to 2021–23; **2.2** discrete triennia; **2.3 / 2.4** by cause; **2.6** maternal mortality ratio per 100,000 live births; **2.12** rate by age, IMD quintile (England only) and ethnic group (England only); **2.13** relative risks across two periods. |
| Traps for the parser | Mixed dash characters (`-` and `–`) in confidence intervals; reference rows read `1 (Ref) -`; table footnotes (`*Data for England only…`) sit in the body; multi-line row labels (for example "V (Most deprived/ lowest 20%)"); Table 2.13's printed column label reads "comparing 2020-22 with 2018-20" although the columns are 2018–20 and 2021–23 (apparent publisher typo: raise it with the publisher, do not "fix" silently). |
| Statistical rules to carry into the build | Overlapping triennia (Table 2.1) are rolling windows and must never be summed or counted as independent; rates are per 100,000 **maternities** (women giving birth), not per live birth (Table 2.6 is the live-birth ratio); ethnic group and deprivation use **England-only** denominators while the headline is UK; "White" includes not known; small numbers (for example the Mixed ethnic group) carry wide intervals; the topic needs the responsible-presentation treatment used for suicide. |
| Reconciliation checks to run at ingest | Direct + indirect = total in every row; age-group maternities sum to the stated total; rate = deaths ÷ maternities × 100,000 to the published precision; the UK headline for 2021–23 matches the report's own executive summary. |
| Recommended route | Do not build a PDF scraper into `connector.py`. Write a documented one-off extraction procedure (page list above, parser, checks), record the PDF checksum, and re-run it for each annual report. |

## 8. Provisional shape of the explorer (proposal for G3, owner decides; not a tab per area)

Built from the data's questions, using Housing and Energy tab rules (sentence case, Map for places, Data last): **Life and health** (life expectancy and healthy years, over time) · **Deaths** (counts and age-standardised rates, causes) · **Map** (local life expectancy, local rates) · **Gaps** (deprivation, nations) · **Data**. Illness, mental health and risk factors join as their waves land. Claude owns creative direction after owner review; this only fixes what the data can answer.

## 9. Paths

- **People (data):** `src/people/connectors/`, `data/people/<indicator-id>/`
- **Orchestrator (UI, after cloud Ready):** `web/src/brand/people/` (`HealthCanvas.tsx`, `health-model.ts`, keys in `terms.ts`, `citations.ts`, `domain-sources.ts`), `data/glossary/terms.yaml`
- **Validation:** `data/qa/`
- **Kickoff for Wave A:** [agent-kickoff-people-04-health.md](agent-kickoff-people-04-health.md)

## 8. Explorer display rules for Wave A (orchestrator decisions, 2026-12-02)

These bind the Health explorer builder. They are decisions, not suggestions.

1. **Deprivation index breaks (`hle-by-deprivation-ew`).** Each line is drawn in segments, one per index vintage (England: IMD 2015, IMD 2019, IMD 2025; Wales: WIMD 2014, WIMD 2019, WIMD 2025). Put a labelled gap at each boundary, for example "index change: IMD 2019 to 2025". Never draw a line, a difference or a change across a boundary. Read the vintage from each row's `notes` field (`deprivation_index=`). Quote the SII and the decile gap only within one vintage, and make the 2022–24 headline say which index it uses (IMD 2025 in England, WIMD 2025 in Wales). England and Wales are never on one chart.
2. **Cornwall and Isles of Scilly (`deaths-registered-ew`, Table 2).** The source publishes one value for the combined area, under the code `E06000052, E06000053`. Show it as one area named "Cornwall and Isles of Scilly". Never show a figure under either code alone, never split it, never compute a per-council rate from it, and join on the combined code string. Say on the page that the area is combined in the source.
3. **UK age 0 (`life-expectancy-nations-ages`).** The UK age-0 life expectancy series is `life-expectancy-at-birth`, which is the Ready series. The nations-ages series holds no UK (K02000001) age-0 rows. A Health view that shows age 0 for the UK reads from `life-expectancy-at-birth`. England, Wales, Scotland and Northern Ireland at age 0 come from `life-expectancy-nations-ages`.
4. **Registry links.** Each manifest's `notion_registry_url` names its own Registry row. Do not point any indicator at the generic database link.

5. **National death totals (04C decision, 2026-12-02).** `deaths-registered-ew` keeps `STORE_NATIONAL_TOTAL_COUNTS = False`. National calendar-year registered totals are not stored here, because People 01 `population-components-of-change` already holds total deaths on a mid-year basis. Two bases would sit side by side in one domain. If a Health page needs a national total, it links to that series and labels the mid-year basis. Registration counts and mid-year counts never share one chart.
6. **Typed deprivation index (not added, 2026-12-02).** The index stays in the row `notes` as `deprivation_index=`. A typed column would change the shared observation contract for every sector, and the parse is contained in one helper in `health-model.ts`. Revisit if a second sector needs the same break logic.

7. **Deaths by cause (`deaths-by-cause-ew`, orchestrator rulings 2026-12-02).**
   - **LC41 label.** Always use the publisher's title, "Suicide and injury/poisoning of undetermined intent" (ICD-10 X60–X84 and Y10–Y34, all ages, combined). It is not the ONS suicide definition (X60–X84, Y87.0 age 10+; Y10–Y34, Y87.2 age 15+), so the UI never writes "suicides" for it. A separate ONS suicides indicator (`suicides-uk`, Wave D) is the only place that word is used.
   - **Responsible presentation.** Wherever LC41 is shown: no method of death, no single-code breakdown, no rates under 20 deaths, no ranking language, and a neutral support line (Samaritans, 116 123).
   - **Residents-only England and Wales.** The Nomis "England and Wales" rate (residents only) is not stored. It would reuse `K04000001` for a different population from `deaths-registered-ew` (which includes non-residents). Show England and Wales separately for rates by cause.
   - **Blocks and age bands.** Not stored in this wave. All-ages rows only. Revisit in Wave E.
   - **COVID-19 (LC47).** Validation confirmed Nomis publishes it as ICD-10 U07.1, U07.2, U10.9 and U12.9. Series DR 2025 Table_4 uses U07.1, U07.2 and U10.9, so U12.9 (vaccine adverse effects) is the one difference. Keep Nomis's range; the caveat says LC47 here can differ from Series DR on that code. Do not put an LC47 count from this series beside a Series DR count without saying so.
   - **Titles.** Keep Nomis's cause titles; match to ONS wording by LC code.
   - **Basis.** Registration, underlying cause. Never mix with `deaths-registered-ew` leading-cause tables on one chart without stating both sources; prefer one source per chart.

Also: `life-expectancy-nations-ages` and `life-expectancy-at-birth` are both 2022–24 editions. Both are re-pinned together on 10 Dec 2026 if the 2023–25 National life tables are published that day.
