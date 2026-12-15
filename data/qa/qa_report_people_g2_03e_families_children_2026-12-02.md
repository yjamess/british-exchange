# QA report — 2026-12-02

**Owner:** Validation (read-only)
**Package:** People PE-G2-03E Families with dependent children (UK LFS, Families and households 2025 Tables 3 and 4)
**Script:** `validation.qa_people_g2_03e_families_children_2026_12_02`

## Scope
- People file: `families-dependent-children`
- Raw: `data/people/families-dependent-children/raw/2026-12-01/familiesandhouseholdsuk2025.xlsx`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Raw checksum vs manifest | pass | computed a89eaa3d7f519bfa… manifest a89eaa3d7f519bfa… |
| V2 | Row count | pass | 1060 rows (expected 1060) — 2 tables (3 = families, 4 = children) × 18 rows (6 family types; the 4 of them married/cohabiting opp-sex/lone parent/All each have a total + one/two/three_plus = 4 rows, civil partner and same-sex have a total only: 4×4+2 = 18) × 30 years (1996–2025) = 1,080 raw cells, minus 20 [z] (civil-partner families 1996–2005, both tables) that People no longer stores = 1,060 rows (the 10 [u] cells stay as missing rows) |
| V3 | Notes keys parse (key=value; …) | pass | unparsed=0; rows missing required keys none |
| V4 | measure_type = survey on every row | pass | {'survey': 1060} |
| V5 | geo_level coverage as expected | pass | {'country': 1060} (expected {'country': 1060}) |
| V6 | No duplicate observation keys | pass | 0 duplicates |
| V7 | status ↔ value consistent (final has value; missing has none) | pass | 0 inconsistent rows; statuses {'final': 1050, 'missing': 10} |
| M0 | Manifest hygiene: every raw checksum re-computes; registry row URL present and well-formed; text fields filled | pass | 1 raw file(s) re-hashed; registry URL https://app.notion.com/p/42a6547176858189af06ebbe5777fe5e; problems none |
| V8 | Every curated value / CV / ci95 = raw cell (×1000); every raw symbol → missing row (full reconciliation) | pass | 1080 raw cells − 20 skipped [z]/[x] = 1060 expected vs 1060 curated rows; extra/unexpected curated keys 0; mismatches 0 []; raw symbol cells 30 |
| V9 | Periods: calendar years 1996–2025 | pass | 1996–2025 (30 years); bad dates 0 |
| V10 | No silent zeros where the source has a symbol ([u]/[z]) | pass | raw symbol cells by type {'u': 10, 'z': 20}; zero-valued curated rows: 0; the [u] cells are value-less status=missing rows with gap=u; [z] cells are not stored (V10b) |
| V10b | [z] (not applicable) cells are NOT stored (fix FR-03E-1a) | pass | 20 raw [z] cells (civil-partner families, 1996–2005, both tables; ONS note 4: civil partnerships began Dec 2005); stored rows for them: 0; curated rows now 1060 = 1,080 − 20 |
| V10c | CV note holds only a CV class (a–d) or is empty, never a raw symbol (fix FR-03E-1b) | pass | rows with symbol text in cv: 0; rows with no cv: 10 (all status=missing [u] rows: True); the symbol is kept only in gap= |
| V11 | 2025 spots: families 8,512k; dependent children 14,783k; lone-parent families 1,946k | pass | families 8,512,000; children 14,783,000; lone-parent families 1,946,000 (22.9% of families); lone-parent children 3,183,000 |
| V12 | one + two + three_plus ≈ all, per family type, both units, every year | pass | 240 cells; worst gap +1,000 at families_with_children/married_couple/1999; /gap/>2,000: 0; 2025 All: families 8,512,000 vs 8,512,000, children 14,783,000 vs 14,783,000 |
| V13 | Family types (married + civil partner + cohab opp-sex + same-sex + lone parent) ≈ All families | pass | worst gap -2,000 at families_with_children/2021; years with /gap/>3,000: 0; 2025 families 8,512,000 vs 8,512,000 |
| V14 | Units never mixed: families_with_children ↔ 'families', dependent_children ↔ 'children' | pass | {('families_with_children', 'families'): 530, ('dependent_children', 'children'): 530} |
| V15 | One-child families (Table 3) = one-child children (Table 4) — identity check across units | pass | 120 cells; 8 differ by ≤2,000 (ONS rounds the two tables independently; People matches both raw tables, V8): [('married_couple', 2014, 1000.0), ('lone_parent', 2004, -1000.0), ('all', 1999, 1000.0), ('all', 2001, 1000.0), ('all', 2002, 1000.0), ('all', 2003, 1000.0), ('all', 2005, 2000.0), ('all', 2014, 1000.0)]; differences >2,000: 0 |
| V16 | Plausibility: children ≥ 1×one + 2×two + 3×three_plus families (lower bound) | pass | violations 0 []; 2025 children per family 1.737 (14,783k / 8,512k) |
| V17 | Dimension coverage; unreliable groups flagged | pass | family types ['all', 'civil_partner_couple', 'cohabiting_opposite_sex', 'cohabiting_same_sex', 'lone_parent', 'married_couple']; civil-partner / same-sex rows CV mix {'c': 7, 'd': 83, None: 10} (UI must show CV c/d as unreliable); value rows without a CV class: 0 |
| M1 | Manifest: civil-partner [z] cells (before 2005) really are 'not applicable' in the source | pass | ONS Notes: same-sex civil partnerships introduced in the UK in December 2005; raw [z] years = 1996–2005 exactly |
| M2 | Manifest: adult children living at home are 'non-dependent' (definition is ONS's) | pass | ONS Notes 8–9 confirm the dependent / non-dependent split (dependent = under 16, or 16–18 in full-time education) |
| M3 | Manifest: same-sex cohabiting and civil partner rows are 'often CV class d (unreliable)' | pass | 83 of 90 value rows (92%) are CV d; the other types: 0 CV d rows |
| M4 | Manifest: 'Same pinned workbook as families-and-households (SHA-256 identical)' | pass | families-dependent-children and living-alone-by-age-sex both pin a89eaa3d7f519bfa…, and the file on disk hashes to it |

## Summary
- **24 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended (Validation does not mark Ready; Orchestrator decides)
- Caveat: Families ≠ households; dependent children only; survey estimate — same-sex cohabiting and civil partner rows are CV class c/d.
