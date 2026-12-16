# Validation notes: deaths-northern-ireland

Author: People agent, 2026-12-09. Builder's own checks, not the independent Validation QA. Nothing is marked Ready and nothing is loaded to the cloud.

## Output

| | |
|---|---|
| `curated/observations.csv` | **2,335 rows**, all `final` |
| SHA-256 (csv) | `70eb6734cb1f17bd9d32b91d85c4992b699f8de1d7c86081cc106dcaa555a41c` |
| By unit | 1,510 deaths (60 Northern Ireland age bands, 570 Trust, 880 District); 429 crude rates per 1,000 (Northern Ireland); 396 ASMR per 100,000 (ESP2013: 33 Northern Ireland, 363 District) |
| Raw SHA-256 | `5522b49e61ae9c1ae96419593429d6e7d22a4f28800c8c071d0ba7d96830b8ea` (same bytes from the exploratory and the connector download) |
| Retrieved | 2026-12-09T19:27:50Z (HTTP 200); `raw/2026-12-09/retrieval_log.csv` |
| Repeat run | same CSV hash; raw file not re-downloaded |
| Cells read | 2,435 published cells; 2,355 distinct cells after removing 80 repeats (checked equal); 2,335 rows after leaving out 20 Northern Ireland all-ages death counts (`STORE_NATIONAL_TOTAL_COUNTS`) |

## Source gate

- Landing page (checked 2026-12-09): "Registrar General Annual Report 2025 Deaths", date published 19 November 2026, "In 2025... There were 17,754 deaths registered", documents "Deaths 2025 Tables" (Excel 844 KB; an ODS copy is also offered). The Excel link is `/system/files/statistics/2026-11/Section 5 - Death_Tables_2025_0.xlsx`.
- Cover sheet: "The data presented in this workbook are final and details deaths registered in Northern Ireland up to December 2025"; release 19 November 2026; next release Autumn 2027. Accredited Official Statistics (OSR review April 2012, cover sheet). The new-method excess-deaths tables are "Official Statistics in Development" and are not stored.
- Definitions sheet: deaths that occurred in Northern Ireland, including non-residents, excluding residents who died outside it; all figures by date of registration unless stated; geography by usual residence if in Northern Ireland, otherwise place of death.
- ASMR: note 9, standardised to ESP2013, per 100,000, mid-year population based, "revised using the rebased population estimates". No limits in the workbook.
- Population base: Note 9, ASMRs use the mid-year population estimates for each year, revised with the rebased estimates. Note 8: rebased population data for 2012 onwards are not available at Trust level, which is why Table 5.7a (Trust ASMR) is marked "Not available".

## Reconciliation (all passed; run by the connector)

- **Headline**: 17,754 deaths registered in 2025 (NISRA landing page) = Table 5.1 (males 9,045 + females 8,709) = Table 5.4a and 5.4b Northern Ireland all ages = Table 5.6b Northern Ireland 2025.
- **Districts add to Northern Ireland and to Table 5.1** in every year 2008-2025 (11 districts each year, 18 sums).
- **Trusts add to Table 5.1** in every year 1974-2025 (5 trusts each year, 52 sums).
- **Table 5.4**: 20 age bands add to "All ages" for the Northern Ireland row, 5 Trusts and 11 Districts, for persons, males and females; male + female = persons for every area.
- **Table 5.7b**: Northern Ireland and the 11 districts each have all 3 sexes x 11 years (2015-2025); the persons ASMR lies between the female and male ASMR in every area-year.
- **Table 5.7a** is empty (no data rows). The connector fails if NISRA fills it, so Trust rates cannot be missed.

Independent cross-check of the crude rate against another People series: Table 5.3 gives 9.2064 deaths per 1,000 in 2025; 17,754 / 9.2064 x 1,000 = 1,928,446, against the People 01 `population-by-uk-nation` Northern Ireland mid-2025 estimate of 1,928,400 (that series is rounded to 100). So the crude rate uses the mid-2025 population.

Spot values read from the raw sheets and checked against the curated file:

| Cell | Value |
|---|---|
| Table 5.7b persons, Belfast, 2025 | 1,137.6667 per 100,000 |
| Table 5.7b persons, Northern Ireland, 2025 | 980.2089 (males 1,148.5268; females 843.0648) |
| Table 5.7b males, Fermanagh and Omagh, 2025 | 1,099.0349 |
| Table 5.4b persons, Belfast, all ages, 2025 | 3,247 |
| Table 5.4b persons, Derry City and Strabane, all ages, 2025 | 1,343 |
| Table 5.4a persons, Belfast HSC Trust, all ages, 2025 | 3,494 |
| Table 5.4a persons, Northern Ireland, aged 90+, 2025 | 3,316 |
| Table 5.6a Belfast HSC Trust, 1974 | 5,416 |
| Table 5.3 persons, all ages, 2025 | 9.2064 per 1,000; age 0: 3.7142 |

## Found along the way

1. **NISRA publishes ESP2013 ASMR (Table 5.7b).** The NRS Scotland page says NISRA does not. The kickoff caution ("do not invent ESP2013 if absent") therefore resolves in favour of storing NISRA's published rates, but only for Northern Ireland and districts, with no intervals and no Trust rates.
2. **No Trust code is published.** Trusts are keyed by NHS ODS organisation codes ZT001 Belfast, ZT002 Northern, ZT003 Southern, ZT004 South Eastern, ZT005 Western (ODS reference data, Digital Health and Care Northern Ireland). These identify the organisations, not a geography. Needs an orchestrator decision before any map joins on them.
3. Area names differ between tables ("Newry, Mourne & Down" against "Newry, Mourne and Down"; trailing spaces). Names are normalised ("&" to "and") and mapped to GSS codes; the connector stops on an unknown name.
4. Table 5.6b sheet title says 2008 to 2025, its Contents row says 2008 to 2024; the sheet holds 2025.
5. The Q4 2025 provisional quarterly release gave 17,755 deaths for 2025; the final is 17,754.
6. Northern Ireland deaths by single year of age (5.2, 1955-2025), monthly registrations (5.5), certificate type, birth country, place of death, average age and ethnicity are not read. 5.2 and 5.5 could be added if wanted.
7. Table 5.3 age bands (0, 1-4, ... 75-84, 85+) differ from Table 5.4 (single 5-year bands to 90+); they are stored under their own `age_group` labels and are not merged.

## Not verified

- A published NISRA bulletin figure for the Northern Ireland ASMR (none found; the checks above are internal and via population).
- The ODS-to-Trust-area correspondence (the Trusts in 5.6a before 2007).
- Re-computation of ESP2013 ASMR from age-specific counts and single-year populations (needs the NISRA mid-year estimates by age; People 01 holds only coarse bands).
- The ODS version of the file (not downloaded; identical tables per NISRA).
