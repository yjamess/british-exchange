# Validation notes: deaths-scotland

Author: People agent, 2026-12-09. Builder's own checks, not the independent Validation QA. Nothing is marked Ready and nothing is loaded to the cloud.

## Output

| | |
|---|---|
| `curated/observations.csv` | **21,356 rows** |
| SHA-256 (csv) | `dc63e07c8e92b65906b403966c2a65361faf108bf5d0af4c66b77c03b3c4cdc3` |
| By unit | 5,560 + 19 `suppressed` rates per 100,000 (ESP2013); 5,498 + 81 `suppressed` rates per 100,000 under 75; 5,099 deaths; 5,099 deaths under 75 |
| Geography | Scotland 5,264; 32 council areas 7,680; combined council area 240; 14 NHS boards 8,172 |
| Raw SHA-256 | `5ddc0762bcff194afa08b41ac54e0718eceebedb969c8f3c1afa3c3b1e9678d0` (same bytes from the exploratory and the connector download) |
| Retrieved | 2026-12-09T19:24:22Z (HTTP 200); `raw/2026-12-09/retrieval_log.csv` |
| Repeat run | same CSV hash; raw file not re-downloaded |
| Cells read | 12,130 published cells in 8 sheets; 11,158 distinct cells after removing 972 repeats (checked equal); each gives a rate row, plus a count row where the count is published and is not the national all-cause total: 21,356 rows |

## Source gate

- Landing page (checked 2026-12-09) offers "Age Standard Death Rates Tables, 2025" (XLSX 979.34 KB), "Charts, 2025" (not used) and the methodology PDF. Cover sheet: "published at 09:30 on Tuesday 03 November 2026", time period 1994 to 2025.
- Cover revisions: mid-2023 and mid-2024 population estimates updated; 2023 and 2024 rates recalculated in this edition.
- Standardisation (methodology PDF): ESP2013, 90-94 and 95+ combined into 90+. Basis: "Registration year" column. The statutory 8-day registration period named in the brief is **not stated** in the workbook, cover or NRS pages read, so it is not claimed as verified.
- Provisional: none marked. NRS says weekly, monthly and quarterly releases are provisional until finalised the following autumn; this annual edition is the final.
- Note 5 (SIMD / urban-rural 2025 rates use mid-2024 populations) applies to Tables 7-12 only, which are not stored.

## Reconciliation (all passed; run by the connector)

External, NRS Registrar General's Annual Statistical Tables of Vital Events 2025 (published 25 Aug 2026, https://www.nrscotland.gov.uk/publications/adoptions-births-deaths-marriages-and-civil-partnerships-in-scotland-2025-registrar-generals-annual-statistical-tables-of-vital-events/):
- Deaths registered 2025 = **61,726**; 2024 = **62,291**. Workbook Table1 all causes, persons: equal.
- ASMR 2025: persons 1,074 (+-8), males 1,238 (+-13), females 935 (+-10) per 100,000. Workbook: 1,073.79 (half-width 8.1), 1,237.82 (13.3), 935.22 (10.1). Equal when rounded.

Within the workbook:
- Male + female = persons deaths, every year 1994-2025, both age scopes, all causes.
- The 32 council areas add exactly to Scotland every year 2006-2025 (all ages and under 75); so do the 14 NHS boards. Clackmannanshire + Stirling = the combined row every year.
- Board causes in Tables 5 and 6 (cancer, circulatory, respiratory, COVID-19, all other causes) add exactly to each board's all-cause count, every board, year and age scope.
- Scotland rows repeated in Tables 3-6 equal Tables 1-2 (no conflict among the 972 repeated cells).
- "Age and sex standardised" = mean of the male and female rates (to 0.0005) for every cause and year in Tables 1-2.
- Every published rate lies inside its own limits.
- Coverage: 32 council areas, 14 boards, 1 combined area, each with 20 years x 3 sexes in Tables 3-4.

Independent re-read of the raw sheets against the curated file, 2025, persons, all causes:

| Area | Deaths | Rate | Lower | Upper | Sheet |
|---|---|---|---|---|---|
| Glasgow City | 6,220 | 1,344.4173 | 1,312.1989 | 1,376.6357 | Table3CA |
| East Renfrewshire | 936 | 779.3556 | 730.6712 | 828.0400 | Table3CA |
| Orkney Islands | 244 | 819.0003 | 718.3354 | 919.6651 | Table3CA |
| Clackmannanshire and Stirling | 1,688 | 1,094.7949 | 1,044.3620 | 1,145.2278 | Table3CA |
| Greater Glasgow and Clyde | 12,742 | 1,159.4639 | 1,140.1269 | 1,178.8009 | Table3HB |
| Lothian | 8,658 | 1,014.1991 | 993.7231 | 1,034.6751 | Table3HB |

All equal the curated values. Table6 Ayrshire and Arran, COVID-19, 2025, under 75: 3 deaths, rate and limits `[l]` in the source, stored as a count of 3 and a `suppressed` rate.

## Found along the way

1. **GSS codes are not in the NRS workbook.** Codes were mapped from the ONS local-areas workbook (S12 council areas, S08 boards; ONS prints boards as "NHS <name>"). The connector raises if any NRS name has no code. Orchestrator should know the mapping is hard-coded (46 names).
2. NRS publishes a **"Combined council area"**, Clackmannanshire and Stirling, as well as the two councils. It is stored under the compound code `S12000005, S12000030` (same convention as Cornwall and Isles of Scilly in `deaths-registered-ew`). The UI should show it once and never add it to its members.
3. The NRS landing page says NISRA does not publish ESP death rates. NISRA's 2025 workbook does (Table 5.7b): see `deaths-northern-ireland`.
4. Western Isles has no COVID-19 row for 2020 in Tables 5 and 6: not a zero, simply absent. (Two published numbers in Table2 are whole numbers, 23 and 17; they are real values, not truncated.)
5. 100 rates are `[l]` (Table5 19, Table6 81; respiratory and COVID-19 at board level). All of them sit on small counts; Table6 respiratory under 75 is the biggest block (50).
6. The 2025 Table1 "All causes, Age and sex standardised" row is 1,086.52 (mean of 1,237.82 and 935.22), which is **not** the persons rate 1,073.79. Do not mix the two sex labels in one line.

## Not verified

- The 8-day registration period as stated by NRS.
- A re-read of the NRS interactive charts workbook (not used).
- Table7-12 (not stored).
- Whether the probable-suicide counts match the separate NRS probable suicides publication (a different source and registry row).
