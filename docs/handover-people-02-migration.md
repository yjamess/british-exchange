# Handover — People – Domain 02 Migration & Mobility (research audit)

**Work plan:** PE-G1-02  
**Date:** 2026-12-01  
**Owner:** People  
**Kickoff:** [agent-kickoff-people-02-migration.md](agent-kickoff-people-02-migration.md)  
**Notion:** [02 · Migration & Mobility](https://app.notion.com/p/41c654717685819d9a5edefd4ff31f8d)  
**Contracts:** [people-g1-taxonomy-ownership.md](people-g1-taxonomy-ownership.md) – People 01 denominators / components Follow only

**No series marked Ready solely from this audit.** Claude creative redesign HOLD.

---

## Domain question

How do people move into, out of and around Britain, and how has that movement changed over time?

### Research coverage vs tabs (not a tab contract)

Notion experience names (Ledger / Journeys / Residents / Moving Population) are **creative concepts**, not required tab labels. Functional navigation uses plain public words; view **ids** stay stable for share links.

| Research coverage | Functional view id | Public tab label | Baseline when Ready |
| --- | --- | --- | --- |
| International flows (+ nationality characteristics) | `ledger` | International | TimeChart; provisional points |
| Internal moves E&W | `journeys` | Within Britain | RankBars or Map; OD only if published |
| Resident stocks (birthplace / passport / arrival) | `residents` | Residents | Composition; stocks ≠ flows |
| Immigration system admin events | `routes` | Visas and asylum | Separate from LTIM; never a fabricated Sankey |
| Observation tables | `data` | Data | Tables last |

Historical continuity sits on the international series. Population contribution Follows People 01 — not a Migration tab.

---

## Interpretation boundary (locked)

| Do not equate | With |
| --- | --- |
| Visa grant / passenger arrival | Long-term immigration estimate (LTIM) |
| Asylum application or decision | LTIM immigration |
| Foreign-born / non-UK passport stock | Migrants arriving that year |
| Nationality | Country of birth |
| Internal moves | International net migration |
| Rounded immigration − emigration | Rounded net (ONS calculates on unrounded) |

---

## Owner decisions locked this pass

1. **Re-pin LTIM to YE June 2026** (published 26 November 2026) before Domain 02 UI. Seed pin is YE December 2025 (May 2026) and is stale.
2. Split **gross immigration**, **gross emigration**, and **net** into separate indicator ids (or one id with explicit `direction=` / `flow=` notes dims — prefer separate ids for Ledger clarity, matching Population components style).
3. **People 01** keeps `population-components-of-change` international components; Domain 02 Follows for equation story — no duplicate MYEB ingest.
4. Internal migration v1: England & Wales summary moves (age/sex, LA/region, including OD where the summary workbook publishes them). Full 60 MB “detailed” OD packs are optional deepen (Storage pack), not day-one Ready.
5. Home Office series are **administrative events** (`measure_type=administrative`); never charted as LTIM substitutes.
6. Census stocks are England & Wales 2021 (and Scotland 2022 / NI 2021 separately); do not force a UK single stock without labelled coverage.

---

## Source inventory (Domain 02)

Licence default: **Open Government Licence v3.0**. Record `measure_type`, `direction`, geography + boundary version, revision vintage.

| # | Candidate id (proposed) | Publisher | Landing / file | Geo | Freq | Unit | Measure | Notes | Registry action |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `long-term-international-net-migration` | ONS | [LTIM provisional flows](https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/internationalmigration/datasets/longterminternationalimmigrationemigrationandnetmigrationflowsprovisional) — **YE June 2026** `nov2026publicationspreadsheetfinal.xlsx` | UK `K02000001` | quarterly YE | persons | **flow** (net) | Official stats in development; Table 1 All Nationalities; YE Jun 26 P net ≈ 77,000 | **Update** — re-pin; Last checked Nov 2026 |
| 2 | `long-term-international-immigration` | ONS | Same workbook Table 1 Immigration | UK | quarterly YE | persons | flow (in) | Same pin as #1 | **Open** Scoping |
| 3 | `long-term-international-emigration` | ONS | Same workbook Table 1 Emigration | UK | quarterly YE | persons | flow (out) | Same pin as #1 | **Open** Scoping |
| 4 | `ltim-migration-by-nationality` | ONS | Table 1 British / EU+ / Non-EU+ | UK | quarterly YE | persons | flow | Characteristics — nationality groups as published | **Open** Scoping |
| 5 | `ltim-migration-by-reason` | ONS | Tables 4a/4b reason (EU+ visa / non-EU+) | UK | quarterly YE | persons | flow | Reason only where published; not all nationals | **Open** Scoping |
| 6 | `ltim-migration-uncertainty` | ONS | Table 2 revision-based intervals | UK | quarterly YE | persons | flow (interval) | Nov 2026 introduced revision-based 90% intervals | **Open** Scoping (Ledger foot) |
| 7 | `population-components-of-change` (Follow) | ONS | People 01 MYEB5 | UK + nations | annual | persons | flow (component) | International in/out/net as MYE components | **Follow** — already Ready |
| 8 | `internal-migration-england-wales` | ONS | [Internal migration E&W](https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/populationestimates/datasets/internalmigrationinenglandandwales) — YE June 2025 summary (2023 LA boundaries) | E&W LA/region | annual | persons | flow (internal) | In/out/net + OD in summary; **not UK**; LAD23 | **Open** Scoping |
| 9 | `internal-migration-od-detailed` | ONS | Detailed internal migration estimates 2025 (~61 MB) | E&W LA pairs | annual | persons | flow (OD) | Storage pack candidate; not day-one Postgres series | **Open** Scoping (defer pack) |
| 10 | `home-office-work-visas` | Home Office | [Immigration system YE Sep 2026](https://www.gov.uk/government/statistics/immigration-system-statistics-year-ending-september-2026) + [data tables](https://www.gov.uk/government/statistical-data-sets/immigration-system-statistics-data-tables) | UK (admin) | quarterly YE | grants / applications | **administrative** | Work visas — exact table TBD in G2 | **Open** Scoping |
| 11 | `home-office-study-visas` | Home Office | Same | UK | quarterly YE | grants | administrative | Study | **Open** Scoping |
| 12 | `home-office-asylum` | Home Office | Same | UK | quarterly YE | claims / decisions | administrative | Applications ≠ grants ≠ LTIM | **Open** Scoping |
| 13 | `home-office-settlement` | Home Office | Same | UK | quarterly YE | grants | administrative | Settlement / ILR-style | **Open** Scoping |
| 14 | `census-country-of-birth` | ONS | [Census 2021 international migration E&W](https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/internationalmigration/bulletins/internationalmigrationenglandandwales/census2021) | E&W (+ LA) | census | persons | **stock** | ~10.0m non-UK born (16.8%) | **Ready** (release 360) |
| 15 | `census-passports-held` | ONS | Same bulletin family | E&W | census | persons | stock | Non-UK passport holders | **Ready** (release 368) |
| 16 | `census-year-of-arrival` | ONS | Same | E&W | census | persons | stock | Year / period of arrival | **Ready** (release 369) |
| 17 | `scotland-census-country-of-birth` | NRS / UKDS UV204 | [UKDS UV204](https://statistics.ukdataservice.ac.uk/dataset/scotland-s-census-2022-uv204-country-of-birth) | Scotland + CA2019 | census | persons | stock | Reference year **2022** ≠ E&W 2021 | **Blocked** — UKDS 403 then **502** (2026-12-01); BX-BACK-010 |
| 18 | `ni-census-country-of-birth` | NISRA Census 2021 | [MS-A16](https://www.nisra.gov.uk/system/files/statistics/census-2021-ms-a16.xlsx) | NI + 11 LGD | census | persons | stock | Non-UK born 164,640 (8.7%) | **Ready** (release 370) |

### Exact LTIM re-pin target (PE-G2-02A)

| Field | Value |
| --- | --- |
| Edition | Year ending June 2026 |
| Release date | 2026-11-26 |
| Next release | 2027-05-27 |
| File | `nov2026publicationspreadsheetfinal.xlsx` (~143 KB) |
| File URL | `https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/populationandmigration/internationalmigration/datasets/longterminternationalimmigrationemigrationandnetmigrationflowsprovisional/yearendingjune2026/nov2026publicationspreadsheetfinal.xlsx` |
| Bulletin | [Long-term international migration, provisional: YE June 2026](https://www.ons.gov.uk/releases/longterminternationalmigrationprovisionalyearendingjune2026) |
| Headline (All nationalities, YE Jun 26 P) | Immigration 738,000 · Emigration 661,000 · Net 77,000 |
| Seed pin (stale) | May 2026 YE Dec 2025 — `data/people/long-term-international-net-migration/` (manifest only locally; curated may need restore from cloud) |

### Internal migration (Journeys)

- Summary workbook: *Moves by local authorities and regions by age and sex including origin and destination moves, year ending June 2025 (2023 local authority boundaries)* — prefer for v1 charts.
- Detailed OD workbooks exist YE 2012–2025; treat as optional Storage pack.
- Coverage: **England and Wales only**; Scotland/NI internal moves need separate producers — unavailable on UK map until audited.
- Boundary: **2023 LA** — same LAD25 honesty rule as Population (unavailable for new codes without vintage).

### Home Office (Moving Population — admin tab)

- Latest: Immigration system statistics, year ending **September 2026** (26 Nov 2026).
- Data tables hub: https://www.gov.uk/government/statistical-data-sets/immigration-system-statistics-data-tables
- User guide + policy timeline must be cited in Notes; unit labels must say applications / grants / decisions.

### Census stocks (Residents and Origins)

- E&W Census 2021 bulletin released 2 Nov 2022 (static). Prefer Nomis / ONS published datasets for geography cuts; pin exact download in G2.
- Scotland Census 2022 and NISRA 2021 stay separate indicators.

---

## Seed pin status

| Indicator | In repo | Gaps | Next |
| --- | --- | --- | --- |
| `long-term-international-net-migration` | Connector + manifest; Registry Ready; local raw/curated missing | Stale vs YE Jun 2026; net-only (no immigration/emigration ids); no Table 2 intervals | PE-G2-02A re-pin + split flows |

People UI: `PEOPLE_READY_DOMAINS` = `{population}` only — Migration still EmptyStage until G2 Ready + G3 shell.

---

## Sample QA plan (when pins have raw + curated)

| Check | Target |
| --- | --- |
| Q1 | Checksums match pinned YE Jun 2026 xlsx |
| Q2 | YE Jun 26 All nationalities: imm 738k / emi 661k / net 77k (rounded) |
| Q3 | Net ≈ imm − emi on **unrounded** where available; document rounded mismatch |
| Q4 | P / R flags → observation_status provisional / final (+ revision note) |
| Q5 | No Home Office rows in LTIM indicator ids |
| Q6 | Internal migration geos tagged `boundary_version=LAD23` (or as published) |
| Q7 | Census stocks carry `measure_type=stock` and census year |
| Q8 | Components Follow: period/geo match People 01 before joint charts |

---

## Visual possibilities (questions first — functional shell only)

1. **How many arrive, leave, and remain as net?** — Ledger: three series + optional uncertainty band; methods Notes.
2. **Which nationality groups drive the balance?** — Small multiples or MenuControl for British / EU+ / Non-EU+ (Table 1).
3. **Where do people relocate within England & Wales?** — Map / ranks of net internal; OD only from published pairs.
4. **Where do foreign-born residents live?** — Census composition by place; never animated “journeys” from stocks.
5. **What do visas and asylum show?** — Separate admin desk; clear unit labels.

---

## Recommended build sequence

| Step | Task | Gate |
| --- | --- | --- |
| A | PE-G2-02A — Re-pin LTIM YE Jun 2026; immigration + emigration + net (+ optional nationality dims) | Validation → Ready |
| B | Wire Migration Ledger functional view on `/people?domain=migration` | G3 after A cloud |
| C | Follow People 01 components on Ledger / Moving Population where periods align | UI only |
| D | Internal migration E&W summary (Journeys) | Scoping → G2 |
| E | Home Office headline admin series (work / study / asylum / settlement) | Scoping → G2 |
| F | Census E&W stocks (Residents and Origins) | Scoping → G2 |
| G | Detailed OD Storage pack + Scotland/NI census | Defer |
| H | Owner review → Claude brief (HOLD until pasted) | After functional G3 |

---

## Registry checklist

- [x] Inventory mapped to candidate ids
- [x] Latest LTIM / HO / internal / census releases confirmed (2026-12-01)
- [x] Interpretation boundary locked
- [x] Follow People 01 components (no duplicate)
- [x] Notion Scoping rows opened (immigration, emigration, internal E&W, HO headlines, census birthplace); LTIM Ready Last-checked refreshed
- [x] No series marked Ready solely from this audit

---

## Exit

Orchestrator accepts → schedule **PE-G2-02A** immediately; D–F after Ledger ships. Functional Migration shell after first Ready LTIM slice. Claude redesign waits on owner-pasted brief.
