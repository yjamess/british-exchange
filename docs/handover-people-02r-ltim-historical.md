# Hand-off — PE-G2-02R LTIM Table 2.02, country of last or next residence (1991–2019, discontinued)

| Item | Value |
|------|-------|
| Indicator | `ltim-historical-country-of-residence` |
| Source | ONS "Long-term international migration 2.02, country of last or next residence, UK and England and Wales (Discontinued after 2019)" |
| Landing | https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/internationalmigration/datasets/longterminternationalmigrationcountryoflastornextresidencetable202 |
| Files pinned | `2.02ltimcountryoflastornextresidence2004to2019.xls` (edition 2020-11-26, sheet `Table 2.02`, SHA-256 `0ad65efb…c6fc0`) and `2.02ltimcountryoflastornextresidence1991to2015.xls` (edition 2016-12-01, sheet `Table 2.02a`, SHA-256 `6d39a103…f32`) |
| Entrypoint | `uv run python -m people.connectors.ltim_historical_country_of_residence` |
| Output | `data/people/ltim-historical-country-of-residence/` (`manifest.yaml`, `curated/observations.csv`, `raw/`) |
| Rows | 9,775 — `LTIM-2.02-new` 3,620 · `LTIM-2.02-old` 6,155 |
| Unit | persons (source is thousands; × 1,000), calendar years |
| Geographies | United Kingdom `K02000001`, England and Wales `K04000001` |
| QA | `data/qa/qa_report_people_g2_02r_ltim_historical_2026-12-01.md` — 17 pass / 0 warn / 0 fail |
| Cloud | Postgres release **374** |

## It is two series, not one
The brief said "1991–2019". The source is not one series. ONS changed the country groupings in 2016 and kept each grouping in the edition that used it, so there are two classifications:

| `series=` | Grouping | Years | Groups |
|-----------|----------|-------|--------|
| `LTIM-2.02-old` | EU / Commonwealth / Other Foreign | 1991–2015 | 21 |
| `LTIM-2.02-new` | EU / Other Europe / Asia / Rest of the World | 2004–2019 | 19 |

1991–2003 exists **only** under the old groups. In the overlap (2004–2015) the two agree on All countries, but the groups are different sets of countries (Gibraltar, the Vatican, Armenia, Azerbaijan, Georgia, Malta and Cyprus move), so groups are never compared or merged across them. Both series use the same `kind` words in places (`all`, `eu`, `eu15`), so **always filter by `series` first**.

## Notes dims
`series; grouping=old|new; source_table; kind=<group slug>; label; level; parent; children_complete; area=uk|ew; flow=immigration|emigration|net; bound=central|ci95; revision=as_published|census_2011_revised|original; vintage; period_type=calendar_year; method_break=2019; measure_type=flow_survey`

## How to load it (important)
The whole indicator is 9,775 rows, which fits one request, but each series is better loaded on its own: `?series=LTIM-2.02-new` (3,620) or `?series=LTIM-2.02-old` (6,155). Add `&category=<kind>` and `&geography_code=` for one group and area. Slices were checked against the live API (old Commonwealth, UK: 150 rows; new Asia, UK: 96).

## What was checked
- Every curated value equals its raw cell, read independently by **header text** (not column numbers): 9,775 cells, 0 differ.
- Inflow minus outflow equals the published net in every year and area (the **original** net where the UK figure was census-revised).
- 1,020 parent = sum-of-children checks pass within rounding (old "EU" shows only EU15 and EU8, so its children are checked as "never more than the parent").
- The workbook's own "Revised net migration" table (Notes sheet) matches the stored revised and original UK net for 11 + 11 years.
- The 2016 edition's Table 2.02b and the 2020 edition's Table 2.02 agree exactly on all 2,708 shared 2004–2015 cells: ONS did not revise them between editions.
- UK net migration is positive in every year 1994–2019, as the ONS 2018 bulletin states (1991: +44k, 1992: −13k, 1993: −1k).

## Findings the UI must respect
- **Discontinued; never join to the administrative LTIM.** This is the survey-based (International Passenger Survey) series. The administrative series (year ending June 2012 onward) differs by up to about 240k a year at year ending December 2012–2019 (for example 2019 emigration 368k here, 605k there; 2018 immigration 604k here, 825k there). The QA report has the full table. Show this as a separate "Earlier records" view with the method break stated.
- **2011 Census revision.** The UK All-countries net for 2001–2011 was revised, but the groups were not, so groups do **not** sum to the revised net in those years (they sum to the original). Both are stored: `revision=census_2011_revised` (no interval published) and `revision=original` (with interval). The gap is up to 67k a year.
- **Country of last or next residence** is where the migrant came from or went to. It is not nationality and not country of birth.
- **EU membership is as at the time of migration** (EU15, EU25 from 2004, EU27 from 2007, EU28 from July 2013), so "EU" is not a fixed set of countries.
- **Emigration is stored as a positive count**; net is signed.
- **`ci95` is the published ±95% half-width of the survey component**, not a full uncertainty bound, and it is not turned into lower and upper rows here. A band is `central ± ci95`. It is **not** the revision-based interval in `ltim-migration-uncertainty`.
- **Absent ≠ zero.** `z` (not applicable, e.g. EU2 before 2007) and `:` (not available) are left out, never written as 0.
- Rounded to thousands: small groups read 0 or 1,000.

## Not done
- UI (Earlier records tab, slice 4) — left to Claude.

## Registry
[Notion row](https://app.notion.com/42965471768581ee9023dec5cffb5827) — Ready, 2026-12-01; linked in the manifest.
