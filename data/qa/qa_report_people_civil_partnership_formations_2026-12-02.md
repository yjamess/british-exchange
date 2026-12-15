# QA report — 2026-12-02

**Owner:** Validation (read-only)
**Package:** People `civil-partnership-formations` (ONS civil partnership formations, England and Wales, 2023 data tables, released 2025-11-18)
**Script:** `validation.qa_people_civil_partnership_formations_2026_12_02`

## Scope
- People file: `civil-partnership-formations`
- **Verdict: Ready recommendation confirmed** — 47 pass / 4 warn / 0 fail (warns are wording issues only; see below).
- Raw: `data/people/civil-partnership-formations/raw/2026-12-02/cpformationsworkbook2023.xlsx`
- Curated: `data/people/civil-partnership-formations/curated/observations.csv` (682 rows) and `manifest.yaml`
- Method: workbook re-read with openpyxl, columns mapped from header text, every row matched to its cell. No `people.connectors` import.

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1a | Raw SHA-256 equals the value in the brief | pass | computed 782d9455735697d485c3cf51388ef9796fd41d22da70e1925a7b825b3ae8b615 |
| V1b | Raw SHA-256 equals manifest.yaml | pass | manifest 782d9455735697d485c3cf51388ef9796fd41d22da70e1925a7b825b3ae8b615 |
| V1c | Raw SHA-256 equals source_register.csv | pass | 1 register row(s); sha256 782d9455735697d4…; raw_path raw/2026-12-02/cpformationsworkbook2023.xlsx |
| V2a | Independent raw count equals curated row count | pass | 682 raw cells I expect (T1 19 + T2a 171 + T2b 15 + T8a regions 432 + T8b regions 45 = 682); 682 curated rows |
| V2b | Every curated row matches its raw cell (value, year, partnership, sex, geography code, place name, cell pointer) | pass | 682 match / 0 mismatch of 682 raw cells; curated rows with no raw cell: 0; first problems: [] |
| V2c | Symbols in the cells used | pass | non-number symbols in region/country/Table 1 total cells used: none |
| V2d | Year-column quirk: Table 1 prints 2019 as text '2019'; row exists | pass | 2019 all-types value 1165.0 (raw Table 1 C65 = 1165) |
| V3a | No duplicate (indicator, period, geography, partnership, sex, kind) | pass | 0 duplicate keys |
| V3b | Cloud identity: every row's (period, geography, full notes text) is unique | pass | migration 004 hashes the full notes string, so rows differ even though they share a place and year |
| V3c | Years are 2005-2023, each a calendar year | pass | 2005..2023, 19 distinct years |
| V3d | Coverage is gap-free inside each series | pass | all/country 2005-2023 (19 yrs); opposite_sex/country 2019-2023 (5 yrs); opposite_sex/region 2019-2023 (5 yrs); same_sex/country 2005-2023 (19 yrs); same_sex/region 2008-2023 (16 yrs) |
| V3e | Fields complete: no empty value, code, label, unit; status = final | pass | statuses {'final': 682} |
| V3f | Values are whole numbers >= 0 | pass | min 5.0, max 14943.0; zero-valued rows 0 |
| V3g | Zeros are real zeros in the raw cells | pass | 0 raw zero cells |
| V4a | Table 1 total = same-sex + opposite-sex, each year 2005-2023 (curated) | pass | 19 years tested; failures [] |
| V4b | Raw Table 1 own same-sex / opposite-sex columns agree with Tables 2a / 2b and with the total | pass | failures [] |
| V4c | Male + female = same-sex total, every place and year | pass | 201 place-years tested (3 countries + 9 regions); failures [] |
| V4d | Nine English regions sum to England (curated), each year and partnership type | pass | 9 regions; 53 year-type-sex sums tested (same-sex all/male/female 2008-2023 = 48, opposite-sex 2019-2023 = 5); failures [] |
| V4e | England + Wales = England and Wales (curated) | pass | 62 sums tested; failures [] |
| V4f | Table 8's own country rows (E&W, England, Wales) equal Tables 2a / 2b | pass | 159 cells compared; failures [] |
| V5a | No opposite-sex values before 2019 | pass | 0 early rows; opposite-sex years present [2019, 2020, 2021, 2022, 2023] |
| V5b | Raw Table 1 shows [z] (not applicable), not 0, for opposite-sex 2005-2018, and curated has no zero there | pass | 14 of 14 years are [z] |
| V5c | 2019 opposite-sex = 171 (E&W), 159 England, 12 Wales | pass | raw 2b!C65/D65/E65 = 171 / 159 / 12; Note 6 says there was 1 day (31 Dec 2019) |
| V5d | part_year label is on exactly the part-year rows and nowhere else | pass | found {('all', 2005, 'yes'): 1, ('all', 2019, 'opposite_sex'): 1, ('opposite_sex', 2019, 'yes'): 12, ('same_sex', 2005, 'yes'): 9}; expected {('same_sex', 2005, 'yes'): 9, ('all', 2005, 'yes'): 1, ('opposite_sex', 2019, 'yes'): 12, ('all', 2019, 'opposite_sex'): 1} (2005 same-sex: 3 places x 3 sexes; 2019 opposite-sex: 3 countries + 9 regions) |
| V5e | Every same-sex 2005 and opposite-sex 2019 row is labelled part_year=yes | pass | 0 unlabelled |
| V5f | Same-sex 2005 count (E&W) 1,857 = male 1,228 + female 629 | pass | raw 2a!C247/D247/E247 |
| V6a | Note 1: first opposite-sex partnership 31 December 2019; 2019 is a part-year | pass | Notes sheet, note 1: "the first day that couples could form an opposite-sex civil partnership in england and wales was 31 december 2019. figures for 2019 therefor…" |
| V6b | Note 2: first same-sex partnership 21 December 2005; 2005 is a part-year | pass | Notes sheet, note 2: "the first day that couples could form a same-sex civil partnership in england and wales was 21 december 2005. figures for 2005 therefore rep…" |
| V6c | Note 16: figures on geographic boundaries as at April 2023 | pass | Notes sheet, note 16: "figures are on geographic boundaries as at april 2023.…" |
| V6d | Note 20: minimum age 18 from 27 February 2023; 2023 includes 16-17 year olds before then | pass | Notes sheet, note 20: "the marriage and civil partnership (minimum age) act 2022 came into affect on 27 february 2023 and raised the minimum age of marriage or civ…" |
| V6e | Pandemic: 2020 and 2021 counts may be affected by restrictions | pass | found on the Cover Sheet: ['2020 and 2021', 'coronavirus'] |
| V6f | Same-sex marriage possible since 29 March 2014 | pass | found on the Cover Sheet: ['29 march 2014'] |
| V6g | Conversion of a civil partnership to marriage from 10 December 2014 | pass | found on the Cover Sheet: ['10 december 2014'] |
| V6h | Formed in England and Wales only; residents formed abroad excluded; non-residents formed here included | pass | found on the Cover Sheet: ['england and wales only', 'non-residents are included'] |
| V6i | Release date 18 November 2025 | pass | found on the Cover Sheet: ['18 november 2025'] |
| V6j | Series title equals the Cover Sheet title | pass | found on the Cover Sheet: ['civil partnership formations in england and wales: 2023 data tables'] |
| V6k | Source label for the 2014 dates | pass | Manifest cites '(ONS bulletin)' for 29 March / 10 December 2014, but both dates are on the workbook's Cover Sheet (Legislations section), not in a bulletin file we hold. The facts are right; the citation label should say 'ONS Cover Sheet'. |
| V6l | 2005 part-year wording ('21-31 December') | warn | Note 2 and Note 6 say routine formations began 21 December 2005 (11 days). The Cover Sheet adds that 18 partnerships (all in England and Wales) were formed earlier under special arrangements. The caveat says only '21-31 December' and does not say whether those 18 sit inside the 1,857. Not a number error; the caveat is slightly incomplete. |
| V6m | Note 20 is attached to which tables? | warn | [note 20] appears on sheets ['4a', '4b', '5a', '5b', '6a', '6b']; [note 16] on ['8a', '8b']. The 2023 under-18 point is a workbook note but is not tagged on the tables People ingested (1, 2a, 2b, 8a, 8b), so the caveat applies it by inference. Reasonable, but say so. |
| V6n | Note 16 is tagged on Tables 8a and 8b (regions), as the manifest says | pass | sheets ['8a', '8b'] |
| V6o | Manifest claim '171 formations' in 2019 and '[z] opposite-sex before 2019' hold | pass | see V5b/V5c |
| V6p | Manifest claim 'only symbol is [z]; no [x], [u] or blank in the cells used' | pass | used-cell symbols none; [z] appears only in Table 1's unused opposite-sex column (14 cells) and in district rows (not ingested) |
| V6q | Manifest definition vs actual coverage | warn | Definition says 'each calendar year, 2005-2023 ... and the nine English regions'. In fact regions start in 2008 (same-sex, Table 8a is 2008-2023) and in 2019 (opposite-sex); countries run 2005-2023 (same-sex) and 2019-2023 (opposite-sex). Coverage per series: all/country 2005-2023 (19 yrs); opposite_sex/country 2019-2023 (5 yrs); opposite_sex/region 2019-2023 (5 yrs); same_sex/country 2005-2023 (19 yrs); same_sex/region 2008-2023 (16 yrs). Wording should state the regional start year. |
| V7a | Unit on every row is 'civil partnerships formed' | pass | {'civil partnerships formed': 682}; manifest unit 'civil partnerships formed' |
| V7b | Unit/title/series do not call the count 'people' or 'partners' | pass | title 'Civil partnership formations (England and Wales)' |
| V7c | Definition says one count = one partnership (couple), not one person | pass | or both female), not men and women. One count is one partnership (couple), not one person. |
| V7d | 'people' appears in the caveats only to say what the count is NOT | pass | ['gistration; not the number of people currently in a civil par'] |
| V7e | Every row says kind=formations; sex=male/female is only used for same-sex couples | pass | sex=male/female appears only with partnership=same_sex; manifest transformations explains it means male couples / female couples |
| V7f | 'sex' column wording for downstream UI | warn | The notes key sex=male / sex=female on a partnership count means MALE COUPLES / FEMALE COUPLES (both partners male or both female), not 'men' or 'women' as people. The manifest says so; any chart label must say 'male couples' / 'female couples'. |
| V7g | Registry URL present in manifest | pass | https://app.notion.com/p/42a6547176858153894ee71816a1c4e9 |
| V7h | source_version on every row = manifest series_id; indicator_id constant | pass | source_version ['Civil partnership formations in England and Wales: 2023 data tables'] |

## Reconciliation counts
- Raw cells expected: 682 (Table 1: 19; Table 2a: 171; Table 2b: 15; Table 8a regions: 432; Table 8b regions: 45).
- **682 matches / 0 mismatches**; curated rows with no raw cell: 0.
- Coverage: all/country 2005-2023 (19 yrs); opposite_sex/country 2019-2023 (5 yrs); opposite_sex/region 2019-2023 (5 yrs); same_sex/country 2005-2023 (19 yrs); same_sex/region 2008-2023 (16 yrs).

## Registry status (not edited)
- Notion registry row `42a6547176858153894ee71816a1c4e9` is Scoping. Validation did not edit it. Orchestrator hand-off: move it Scoping → Ingesting, then → Validation, then Ready only after the cloud load.

## Cloud-load blockers
- None found.
- Not checked here: this script does not touch the cloud database. The series is not Ready for UI until it is loaded to Supabase and read back.

## Summary
- **47 pass / 4 warn / 0 fail**
- Blockers: none
- Ready: recommended with caveat (see warns) (Validation does not mark Ready; Orchestrator decides)
- Caveat: Data stop at 2023. Regions only from 2008 (same-sex) and 2019 (opposite-sex). Counts are partnerships formed, not people.

## Re-check after wording fix (2026-12-02, second pass)

People changed the manifest wording only. Curated `observations.csv` is unchanged (sha256 `1dff7ea5c1dada65dfabe869b4e4037ba2c3fe7ac992b9d0679f79fedd409dfe`). The raw workbook sha256 `782d9455735697d485c3cf51388ef9796fd41d22da70e1925a7b825b3ae8b615` matches `manifest.yaml` `raw_evidence` and the one row in `source_register.csv` (`raw_path` `raw/2026-12-02/cpformationsworkbook2023.xlsx`).

The script was re-run. Reconciliation is unchanged: **682 matches / 0 mismatches**, 0 fail. Result: **47 pass / 4 warn / 0 fail**. V6k is now a pass (the script looks for the old phrase "ONS bulletin", which is gone). The other four script warns (V6l, V6m, V6q, V7f) still print because those rules do not re-read the new sentences: V6l warns whenever the Cover Sheet mentions the 18; V6m warns whenever note 20 is absent from the ingested tables; V6q warns whenever the definition still contains the country span "2005–2023"; V7f is always a warn. Read against the new manifest, all five earlier warnings are closed.

| Item | Earlier warn | Second pass | Where it is now stated |
|----|--------------|-------------|------------------------|
| (a) 2014 dates labelled as the Cover Sheet | V6k | closed | Caveats: 29 March 2014 and 10 December 2014 "(ONS Cover Sheet, Legislations section)". Cover Sheet heading "Legislations for Civil Partnerships" contains both dates. |
| (b) 18 special-arrangement partnerships | V6l | closed | Caveats quote the Cover Sheet and say the workbook does not say whether the 18 are in the 2005 total. The quote matches the Cover Sheet exactly: "18 civil partnerships were formed under special arrangements before these dates, all were in England and Wales". That sentence is the only mention in the workbook; it does not say the 18 are inside or outside the 2005 total. |
| (c) Note 20 on the age tables only, and not used | V6m | closed | Caveats: attached only to age tables 4a, 4b, 5a, 5b, 6a, 6b, which are not ingested; not tagged on Tables 1, 2a, 2b, 8a or 8b; not used. This re-run still finds `[note 20]` on exactly those six sheets. |
| (d) Regional start years in the definition | V6q | closed | Definition: nine English regions 2008–2023 for same-sex (Table 8a) and 2019–2023 for opposite-sex (Table 8b). Country years are stated separately. |
| (e) `sex=male` and `sex=female` mean couples | V7f | closed | Definition: "sex=male and sex=female mean male couples and female couples (both partners male, or both female), not men and women." Transformations says the same. |

**Verdict: Ready recommendation confirmed.** All five wording warnings are closed. No reconciliation check failed. Validation does not mark Ready; Orchestrator decides, and the series is not Ready for UI until it is loaded to Supabase and read back.
