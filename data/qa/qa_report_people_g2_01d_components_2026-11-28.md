# QA report — population-components-of-change — 2026-11-28

**Owner:** Validation (read-only)
**Package:** `data/people/population-components-of-change/`
**Script:** `validation.qa_people_g2_01d_components_2026_11_28`

## Checks

| ID | Result | Notes |
| --- | --- | --- |
| C1 | **pass** | manifest present |
| C2 | **pass** | raw/2026-11-28/myebtablesuk20112025.xlsx |
| C3 | **pass** | checksum |
| C4 | **pass** | people |
| C5 | **pass** | population-components-of-change |
| C6 | **pass** | rows=812 |
| C7 | **pass** | missing dims sample=none |
| C8 | **pass** | opening+components=69,483,939 closing=69,483,939 delta=+0 |
| C9 | **pass** | England: opening+components=58,834,812 closing=58,834,812 delta=+0 |
| C10 | **pass** | births=652441.0 vs bulletin 652400 |
| C11 | **pass** | deaths=647532.0 vs bulletin 647500 |
| C12 | **pass** | natural_change=4909.0 vs bulletin 4900 |
| C13 | **pass** | international_net=222861.0 vs bulletin 222900 |
| C14 | **pass** | Δ=227,665 vs bulletin 227,700 |
| C15 | **warn** | MYEB5 closing=69,483,939 vs rounded 69,483,900 (Δ=+39) |
| C16 | **pass** | geos=['E92000001', 'K02000001', 'N92000002', 'S92000003', 'W92000004'] |
| C17 | **pass** | UK internal in/out should be omitted (NO DATA), not zero |

## Summary

- **16 pass / 1 warn / 0 fail**
- MYEB5 UK mid-2025 reconciles exactly (opening + published components = closing).
- Bulletin rounded flows match within ±100; closing vs UKPOP rounded = known +39.
- Ready for registry → Ready after Orchestrator cloud load.
