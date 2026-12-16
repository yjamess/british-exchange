# Handover — People – Domain 03 Households & Family Life (research audit)

**Work plan:** PE-G1-03  
**Date:** 2026-12-01  
**Owner:** People  
**Kickoff:** [agent-kickoff-people-03-households.md](agent-kickoff-people-03-households.md)  
**Notion:** [03 · Households & Family Life](https://app.notion.com/p/41c65471768581788408d50cf4aebd20)  
**Contracts:** [people-g1-taxonomy-ownership.md](people-g1-taxonomy-ownership.md) — Housing tenure/stock Follow; Economy finances Follow; People 01 TFR Follow

**No series marked Ready solely from this audit.** Claude creative redesign HOLD.

---

## Domain question

How are the ways people live together changing?

### Four functional experiences (from Notion)

| Experience | Supported when | Baseline |
| --- | --- | --- |
| The Household Atlas | Census TS003 composition by region/LA | RankBars / Map; stock units = households |
| Anatomy of a Household | LFS household type + size; census size | Composition + size distributions; CI notes for LFS |
| Family Formation | Divorces Ready; marriages when published; births Follow | Event TimeCharts; E&W labelled |
| Living Together and Apart | Living alone by age; young adults with parents; lone parents | Separate panels — no invented household journeys |

---

## Interpretation boundary (locked)

| Do not equate | With |
| --- | --- |
| Household | Family (a household may contain 0–n families) |
| Household / family count | Dwelling stock or tenure (Housing) |
| Household size | Number of bedrooms / rooms |
| LFS 2025 estimate | Census Day 2021 stock |
| Person living alone | One-person household always (usually yes, but keep unit labels) |
| Young adult living with parents | Dependent child |
| Divorce count | Separation / household dissolution in survey sense |
| Concealed family (Housing) | Multi-family household in LFS |

---

## Owner decisions locked this pass

1. **First pin:** ONS Families and households UK 2025 main workbook (`familiesandhouseholdsuk2025.xlsx`, 17 Apr 2026).
2. Split **household stocks (census)** from **annual LFS estimates** — never splice into one unlabelled series.
3. **Northern Ireland:** LFS families/households no longer published for NI; UK totals ≠ GB+NI from this source — label GB / UK carefully as published.
4. Housing retains `concealed-households`; People 03 Follows for need context only.
5. Economy retains household income / wealth / spending; People 03 does not ingest HBAI/LCF/WAS.
6. Marriages E&W 2024–2025 still **unpublished** (provisional window Dec 2026–Jan 2027) — Blocked until release.

---

## Source inventory (Domain 03)

Licence default: **Open Government Licence v3.0**.

| # | Candidate id (proposed) | Publisher | Landing / file | Geo | Freq | Unit | Measure | Notes | Registry |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `families-and-households` | ONS | [Families and households current](https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/families/datasets/familiesandhouseholdsfamiliesandhouseholds/current) — `familiesandhouseholdsuk2025.xlsx` | UK (+ E/S/W tables in sister files) | annual (Q2 LFS) | households / families / persons | **survey estimate** | Bulletin 2025: 29.0m households; 29.5% one-person; CIs in tables | **Open** Scoping |
| 2 | `young-adults-living-with-parents` | ONS | Same release family | UK | annual | persons / % | survey estimate | 20–34 with parents 28.7% (2025) vs 25.4% (2015) | **Open** Scoping |
| 3 | `households-by-type-region` | ONS | Households by type… regions & GB countries | E/S/W + Eng regions | annual | households | survey estimate | Uncertainty measures published | **Open** Scoping |
| 4 | `census-household-composition` | ONS | Nomis [TS003](https://www.nomisweb.co.uk/output/census/2021/census2021-ts003.zip) | E&W country/region/LA | census | households | **stock** | Census Day 2021; 63.0% single-family | **Open** Scoping |
| 5 | `census-household-size` | ONS | Nomis TS017 bulk | E&W | census | households | stock | Size distribution; unit ≠ dwelling size | **Open** Scoping |
| 6 | `divorces-and-dissolutions` | ONS | [Divorces 2024–2025](https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/divorce/datasets/divorcesanddissolutionsinenglandandwales) | E&W | annual | events / rates | **administrative event** | 105,961 dissolutions in 2025 | **Open** Scoping |
| 7 | `marriages-and-civil-partnerships` | ONS | Release window Dec 2026–Jan 2027 | E&W | annual | events | administrative | **Not yet published** | **Blocked** |
| 8 | `total-fertility-rate-england-wales` | ONS | People 01 | E&W | annual | rate | period fertility | **Follow** — already Ready | Follow |
| 9 | `concealed-households` | ONS Census | Housing connector | England | census | families | stock | **Follow** Housing | Follow |

### Exact first pin (PE-G2-03A)

| Field | Value |
| --- | --- |
| Edition | Families and households in the UK: **2025** |
| Release date | 2026-04-17 |
| File | `familiesandhouseholdsuk2025.xlsx` (~209 KB) |
| File URL | `https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/birthsdeathsandmarriages/families/datasets/familiesandhouseholdsfamiliesandhouseholds/current/familiesandhouseholdsuk2025.xlsx` |
| Bulletin | [Families and households in the UK: 2025](https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/families/bulletins/familiesandhouseholds/2025) |
| Headlines (UK 2025) | 29.0 million households · 66.8% one-family · 29.5% one-person · average size 2.36 · 8.6m living alone |
| Method | LFS household dataset, Q2 (Apr–Jun) 2025; accredited official statistics; elevated uncertainty vs pre-pandemic samples |

### Census Atlas pin (PE-G2-03B)

| Field | Value |
| --- | --- |
| Table | TS003 Household composition |
| File | `https://www.nomisweb.co.uk/output/census/2021/census2021-ts003.zip` |
| Coverage | England and Wales only |
| Headlines | 63.0% single-family · 30.2% one-person · 6.8% other (Census Day 2021) |

---

## Cross-sector Follows (do not ingest)

| Series | Owner | Use in People 03 |
| --- | --- | --- |
| Population denominators / age structure | People 01 | Rates / shares only when periods align |
| TFR E&W | People 01 | Family Formation foot / related |
| Concealed families | Housing | Living Together need context |
| Tenure / stock / dwelling type | Housing | Never chart as household composition |
| RHDI / HBAI / WAS / LCF | Economy 04 | Out of scope |

---

## Sample QA plan

| Check | Target |
| --- | --- |
| Q1 | Checksum of pinned 2025 xlsx |
| Q2 | UK 2025 households ≈ 29.0 million (as published, thousand rounding) |
| Q3 | One-person share ≈ 29.5%; one-family ≈ 66.8% |
| Q4 | Average household size ≈ 2.36 |
| Q5 | `measure_type=survey` on LFS rows; `stock` on census |
| Q6 | No NI rows claimed from LFS families when source excludes NI |
| Q7 | Census TS003 E&W single-family ≈ 15.6m / 63.0% |
| Q8 | Divorces 2025 total dissolutions = 105,961 |

---

## Recommended build sequence

| Step | Task | Gate |
| --- | --- | --- |
| A | PE-G2-03A — Pin LFS Families and households 2025 (UK headlines + types) | Validation → Ready |
| B | PE-G3-03 — Anatomy / Living Alone functional shell on `/people?domain=households` | After A cloud |
| C | PE-G2-03B — Census TS003 composition (Atlas) | Scoping → G2 |
| D | PE-G2-03C — Young adults living with parents | Scoping → G2 |
| E | PE-G2-03D — Divorces and dissolutions E&W | Scoping → G2 |
| F | Marriages — wait for Dec 2026 / Jan 2027 publish | Blocked |
| G | Owner review → Claude brief (HOLD) | After functional G3 |

---

## Seed / reuse status

| Indicator | In repo | Gaps | Next |
| --- | --- | --- | --- |
| People 03 households | None | Domain never opened | PE-G2-03A |
| `total-fertility-rate-england-wales` | Ready (People 01) | Follow only | Link in Formation |
| `concealed-households` | Ready (Housing) | Follow only | Do not re-pin |
