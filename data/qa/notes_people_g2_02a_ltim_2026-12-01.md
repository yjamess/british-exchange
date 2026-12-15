# Notes — PE-G2-02A LTIM re-pin — 2026-12-01

**Owner:** People (self-check before Validation)
**Not a Validation sign-off.** Do not mark Ready from this note.

## Pin

One workbook, downloaded once (HTTP 200) and copied into the other two indicator folders. All three files are the same bytes.

| | |
| --- | --- |
| File | `nov2026publicationspreadsheetfinal.xlsx` |
| Release | 2026-11-26 |
| Edition | LTIM provisional, year ending June 2026 |
| Source version | `LTIM provisional YE Jun 2026 (Nov 2026)` |
| Landing | https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/internationalmigration/datasets/longterminternationalimmigrationemigrationandnetmigrationflowsprovisional |
| File URL | https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/populationandmigration/internationalmigration/datasets/longterminternationalimmigrationemigrationandnetmigrationflowsprovisional/yearendingjune2026/nov2026publicationspreadsheetfinal.xlsx |
| Bytes | 146,615 |
| SHA-256 | `589660bb050a4706aecb79c5615e2cdac1cb259b3d76ee67d774c1b47127cafc` |
| Retrieved | 2026-12-01 (`retrieved_at` on each manifest: `2026-12-01T17:15:03.774201+00:00`) |

Relative path in every indicator folder: `raw/2026-12-01/nov2026publicationspreadsheetfinal.xlsx`

| Indicator | Raw copy | Curated rows |
| --- | --- | --- |
| `long-term-international-immigration` | `data/people/long-term-international-immigration/raw/2026-12-01/` | 228 |
| `long-term-international-emigration` | `data/people/long-term-international-emigration/raw/2026-12-01/` | 228 |
| `long-term-international-net-migration` | `data/people/long-term-international-net-migration/raw/2026-12-01/` | 228 |

Parser: `people.connectors.ltim_table1`. Thin connectors: `long_term_immigration`, `long_term_emigration`, `long_term_net_migration`.

```bash
uv run python -m people.connectors.ltim_table1
```

Running any of the three thin modules republishes all three flows, so they cannot drift apart.

## Sample vs official (All nationalities, YE Jun 26 P)

Sheet Table 1, geography `K02000001` United Kingdom. Period bounds `2025-07-01` to `2026-06-30`. Status `provisional`. Notes `revision=P`.

| Flow | Official rounded | Curated | Match |
| --- | --- | --- | --- |
| Immigration | 738,000 | 738000 | yes |
| Emigration | 661,000 | 661000 | yes |
| Net | 77,000 | 77000 | yes |

Rounded immigration − emigration equals published net for this period (738,000 − 661,000 = 77,000).

Same period, other Table 1 columns (also provisional):

| Flow | British | EU+ | Non-EU+ |
| --- | --- | --- | --- |
| Immigration | 109,000 | 79,000 | 550,000 |
| Emigration | 245,000 | 124,000 | 292,000 |
| Net | −137,000 | −45,000 | 258,000 |

For YE Jun 26, British + EU+ + Non-EU+ equals All nationalities for immigration and emigration. For net the parts sum to 76,000, which is 1,000 below the published All nationalities figure. Each cell is rounded on its own.

## What was checked here

- 57 year-ending periods (YE Jun 12 through YE Jun 26) × 4 nationality columns = 228 rows per indicator.
- Geography is only `K02000001` / United Kingdom.
- Each file contains one flow (`flow=immigration`, `flow=emigration`, or `flow=net`). No Home Office, census, or internal-migration rows.
- Flags: 204 rows `final` / `revision=none`; 16 rows `provisional` / `revision=P+R` (YE Mar 25, Jun 25, Sep 25, Dec 25); 8 rows `provisional` / `revision=P` (YE Mar 26, YE Jun 26). This release has no R-only period. Where P is present, status is provisional and R stays in the notes.
- Year-ending anchors: YE Jun 12 → 2011-07-01..2012-06-30; YE Dec 12 → 2012-01-01..2012-12-31; YE Mar 13 → 2012-04-01..2013-03-31; YE Jun 26 P → 2025-07-01..2026-06-30.

## Rounded net gaps (All nationalities)

ONS nets unrounded estimates, then rounds (workbook note 2). Eleven periods differ by exactly 1,000. Every other All-nationalities period, including YE Jun 26, matches.

| Period | Immigration | Emigration | Published net | Imm − emi − net |
| --- | --- | --- | --- | --- |
| YE Mar 13 | 649,000 | 446,000 | 204,000 | −1,000 |
| YE Mar 16 | 803,000 | 506,000 | 298,000 | −1,000 |
| YE Sep 18 | 766,000 | 539,000 | 226,000 | +1,000 |
| YE Dec 19 | 788,000 | 605,000 | 184,000 | −1,000 |
| YE Mar 21 | 629,000 | 496,000 | 132,000 | +1,000 |
| YE Sep 21 | 937,000 | 552,000 | 384,000 | +1,000 |
| YE Mar 22 | 1,069,000 | 495,000 | 575,000 | −1,000 |
| YE Sep 22 | 1,317,000 | 496,000 | 822,000 | −1,000 |
| YE Dec 22 | 1,398,000 | 508,000 | 891,000 | −1,000 |
| YE Jun 23 | 1,466,000 | 543,000 | 924,000 | −1,000 |
| YE Dec 24 | 1,012,000 | 680,000 | 331,000 | +1,000 |

## Caveats

- Official statistics in development. Not comparable, without care, across the June 2021 method change. British estimates before June 2021 use an earlier method (workbook notes 16 and 17).
- Table 1 only. Table 2 revision-based intervals, reason-for-migration tables, Home Office admin events, census stocks, and internal migration are not in these indicator ids.
- Supersedes the May 2026 year-ending December 2025 pin. Next ONS release is scheduled for 2027-05-27.
- Notion registry URL is filled for net migration only. Immigration and emigration URLs were left blank (optional this pass).

## Blockers

None for this ingest. Not done, and not part of this task: Validation report, Ready status, Supabase load, Migration Ledger UI.
