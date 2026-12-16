# People & Society — G1 taxonomy lock and ownership

**Status:** Locked by Orchestrator – 2026-11-18  
**Notion:** [People & Society](https://app.notion.com/p/40d654717685819e8d4ff7a613402ee3)  
**Rule:** One ingested indicator has one canonical owner. Other sectors Follow; they do not fork pipelines.

No domain dataset is Ready by this lock. No People frontend build is approved. Registry remains the sole indicator-status tracker.

---

## North-star question

Who makes up Britain, how do people live, and how have their opportunities, health, circumstances and communities changed over time?

---

## Ten-domain taxonomy (locked)

| # | Domain | Opening question |
| --- | --- | --- |
| 01 | Population & Demography | How is Britain's population changing? |
| 02 | Migration & Mobility | Who moves to, from and within Britain? |
| 03 | Households & Family Life | How are households and families changing? |
| 04 | Health & Health Outcomes | How healthy is Britain, and where do differences arise? |
| 05 | Healthcare & the NHS | What care can residents access, and how is the system performing? |
| 06 | Education & Skills | What is Britain learning, and how widely are opportunities shared? |
| 07 | Inequality & Social Mobility | How unequal are circumstances and opportunities? |
| 08 | Identity, Culture & Communities | How is Britain's social and cultural composition changing? |
| 09 | Wellbeing & Quality of Life | How do people experience life in Britain? |
| 10 | Social Change & Life Stages | How has growing up and growing older in Britain changed? |

**Note (owner, 2026-12-02):** Moving within Britain and Born abroad were tried as an eleventh and twelfth domain for an afternoon, then folded back into 02 as tabs. The ten-domain rail stands.

**Boundaries kept from the Notion proposal**

- Core crime, policing, justice and courts → Government & Politics (or a future Crime & Justice home). People may Follow victimisation or safety measures only.
- Domain 10 is a synthesis layer that reuses canonical series. It is not a second History ingest pipeline.
- Ethnicity, nationality, country of birth, citizenship and migrant status stay distinct concepts with comparability flags.

---

## Ownership matrix — Economy / Housing / Regions

| Topic | Canonical home | Reuse rule |
| --- | --- | --- |
| Mid-year population, age/sex structure, births/deaths, dependency ratios, population projections | **People 01** | Economy, Housing, Energy, Education and Regions **consume** via shared denominator APIs / Follow. No parallel MYE tables under other sectors. |
| International and internal migration (flows vs stocks; country of birth vs nationality) | **People 02** | Regions links place context; never treat net migration as foreign-born stock. |
| Household types, family relationships, living arrangements, unpaid care (demographic) | **People 03** | Housing owns dwelling stock, tenure, vacancy, quality and property ownership economics. |
| Earnings, jobs, inactivity, macroeconomic living-standard series (AWE, LFS, ASHE, GDP/head) | **Economy** | People links contextually; do not re-ingest. |
| Household financial resources (income, savings, wealth WAS finance sheets, LCF spending) | **Economy 04** | People Follows. Do not stitch LCF + HBAI + national accounts into one “household budget”. |
| Poverty, HBAI low-income, material deprivation, intergenerational mobility, social gradients | **People 07** | **Claims** HBAI / poverty ownership previously parked under Economy 04. Economy keeps ETB / fiscal distribution instruments and links. |
| Healthcare spending (COFOG / TME health) | **Economy 07** | People 04/05 own outcomes and NHS activity/performance. |
| NHS waiting lists, activity, workforce, capacity | **People 05** | England ≠ UK; devolved systems stay separate unless a verified UK series exists. |
| Education institutions, pupils, attainment, qualifications | **People 06** | Government owns education policy/legislation events. |
| Dwelling stock, tenure, completions, affordability, land, ownership titles | **Housing** | People 03 may Follow household–dwelling relationships where definitions match. |
| Place registry, ONS/OS codes, polygons, boundary change history, geographic crosswalks | **Regions** | People observations carry `geography_code` + **boundary version**; Regions owns the spine. Unharmonised joins → unavailable, never silent name-match. |
| Subnational labour / regional GVA atlases already assigned | **Regions** (existing pins) | Economy/People national series link; do not fork. |
| Long-run place and historical series | **History** + **Regions** spine | People 10 reuses Ready observations; ingest only genuinely missing longitudinal social evidence. |

### Resolutions that close open parking lots

1. **HBAI / poverty** — moved from Economy 04 “park until People” to **People 07** ownership. Economy 04 continues household finance instruments already in scope (RHDI, WAS finance, LCF, buffers).
2. **Household composition vs tenure** — People 03 = who lives together; Housing Stock/Tenure = how homes are held and occupied as dwellings. Charts must not imply one is the other.
3. **Population denominators** — People 01 owns the canonical observation layer (including age/sex cuts needed for rates elsewhere). Existing pins `uk-population-estimate` and `subnational-population-estimate` stay under `src/people/` / `data/people/` and are the seed for the G1 denominator investigation — not Energy- or Housing-owned forks.
4. **Versioned geography** — Regions owns boundaries and crosswalks; People owns demographic values keyed to those codes. Current Housing map layers that freeze one LAD vintage for all years remain a Regions honesty problem to fix in the shared spine, not a People duplicate geometry store.
5. **`population-by-uk-nation`** — ingested under Regions with an overlap caveat. **G1 decision (2026-11-18):** canonical owner → **People 01**. Transfer path/registry ownership; Regions may Follow only. Detail: [handover-people-g1-denominators-geography.md](handover-people-g1-denominators-geography.md).

---

## Existing People pins (seed inventory — status unchanged)

| Indicator id | Maps to domain | Notes |
| --- | --- | --- |
| `uk-population-estimate` | 01 | ONS UKPOP national mid-year |
| `subnational-population-estimate` | 01 | MYE2/MYEB; already flags LAD23 vs LAD24 vs Energy LAD25 mismatch |
| `long-term-international-net-migration` | 02 | Flow ≠ stock |
| `life-expectancy-at-birth` | 04 (coordinate with 01) | Longevity outcome; do not duplicate as a second national series |
| `nhs-elective-waiting-list` | 05 | England NHS |
| `gcse-grade-4-english-maths` | 06 | England DfE |

None of these become Ready for People UI solely from this G1 lock. Re-validation and cloud completeness still apply before explorer use.

---

## Paths

| Agent | Owns |
| --- | --- |
| People | `src/people/`, `data/people/` |
| Economy | `src/economy/`, `data/economy/` — no People forks |
| Housing | `src/housing/`, `data/housing/` — no demographic MYE forks |
| Regions | `src/regions/`, `data/regions/` — geography spine |
| Validation | `src/validation/`, `data/qa/` after People marks evidence Ready for QA |
| Orchestrator | Shared contract, work plan, kickoffs, Follow wiring |
