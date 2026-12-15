# Validation notes: deaths-registered-ew

Author: People agent, 2026-12-02. Builder's own checks, not the independent Validation QA.

## Source gate

- URL, release date, licence, pin hash: `manifest.yaml` `raw_evidence`.
- Basis: calendar year of registration. Population base: the estimates current at release (ONS note 3). Postcode boundaries as at February 2026 for Table_2 areas.
- Classification: ICD-10 underlying cause; coding software MUSE 5.8 from 1 Jan 2022.
- Standardisation: ESP2013, per 100,000. ONS does not calculate ASMRs for fewer than 10 deaths (`[x]`) or crude rates for fewer than 3; fewer than 20 deaths carry `[u]` (kept and flagged `flag_u=u`).
- Revisions: rates are recalculated each year, so older editions differ.
- Status: none marked provisional.

## Reconciliation (all passed; run by the connector)

Bulletin (25 Sep 2026):
- E&W registered deaths 2025 = 570,988 and 2024 = 568,613 (Table_1 column D).
- ASMR 2025 rounds to 913 per 100,000.
- Dementia and Alzheimer's 2025, all ages, all people: 72,272 deaths, 12.7%.
- 2025 ASMR: North East male 1,189 and female 880; Merthyr Tydfil male 1,509; Blaenau Gwent female 1,033.

Within the workbook:
- Table_1 vs Table_2 for E&W: deaths and ASMR agree for every year 2016–2025 and every sex.
- The nine English regions sum to England for 2025 (regions exclude non-residents).
- E&W vs England + Wales: difference of 1,201 explained by non-residents (ONS note 5).

Bugs found and fixed while building: a dictionary key order mistake in the Table_2 lookup (caught because the check failed loudly), and a `;` inside a notes value (would have broken the `key=value; key=value` format).

## Found along the way

1. The workbook has 12 tables. Tables 3, 5, 6, 7, 8, 9, 11 and 12 are not read (reasons in manifest `transformations`). Table_8 (deaths by IMD decile) and Table_7 (years of life lost) may suit later tasks.
2. People 01 counts the year to mid-year: England 530,443 against 531,954 registrations in 2024 (different basis).
3. Series DR 2025 raw file is 11.4 MB.

## Table_10 geography and non-residents: verified (QA finding 04C-11, fixed 2026-12-02)

Checked by the People agent against `raw/2026-12-02/annualdeathregistrations2025.xlsx` (sha256 `37f23e41...46899ee`, same as the pin):
- `Table_10` row 1 is titled "Age-specific mortality rates by sex, deaths registered 2016 to 2025, England and Wales", and `Contents` row 15 says "England and Wales".
- `Table_10` row 3 links [note 5]. Note 5 says figures for England and Wales combined (K04000001) include deaths of non-residents.
- Numerically, `Table_10` "Under 1" equals `Table_1` "Infant mortality rate" for "England, Wales and Non-residents" in all 30 year × sex rows (0 mismatches). It does not match England (9 mismatches) or Wales (28). Example 2025 all people: 4.2, against England 4.1 and Wales 4.4.

So `Table_10` is K04000001 including non-residents. The 600 curated `Table_10` rows now carry the label "England and Wales (includes non-residents)", the same as `Table_1` and `Table_4`. Only `geography_label` changed on those rows.

| | Rows | SHA-256 of `curated/observations.csv` |
|---|---|---|
| Before | 29,877 | `36d99d88eab78faa7e1f883dbf89a4201141e12db825c5288c79fcdf31666553` |
| After | 29,877 | `827217cb7c2b03a384008efdbedf9fe3b442bc7b38e440d15c20f10ddb175340` |

Compared row by row with the old file: the `value` column is identical for all 29,877 rows, and every other column except `geography_label` is identical. Exactly 600 rows differ, all `Table_10`, label only. Two runs in a row give the same hash.

## Cornwall and Isles of Scilly compound code (QA finding 04C-12): left as published

`Table_2` has one row per year and sex under the code "E06000052, E06000053" (Cornwall and Isles of Scilly, ONS note 9: Isles of Scilly E06000053 grouped with Cornwall E06000052 because of very few deaths). ONS gives a single value for the combined area and no separate values for the two. Splitting would mean copying one number to two areas or inventing a division, so it was **not** split. It is stored as one combined area under its compound code (60 rows). Map and join code must handle that code as a special case.

## Not verified

- Nothing outstanding for Table_10. (Whether the compound Cornwall code joins cleanly to a boundary file is for the UI work to check.)
