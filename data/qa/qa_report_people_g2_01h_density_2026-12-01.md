# QA report — population-density — 2026-12-01

**Owner:** Validation (read-only)
**Package:** `data/people/population-density/`
**Script:** `validation.qa_people_g2_01h_density_2026_12_01`

## Scope
- People MYE5 density pin (PE-G2-01H Gate 1 → Validation)
- Independent re-read of raw MYE5 vs curated spots; no silent edits

## Checks
| ID | Result | Notes |
|----|--------|-------|
| D1 | pass | raw/2026-12-01/mye25tablesuk.xlsx |
| D2 | pass | checksum matches manifest |
| D3 | pass | people |
| D4 | pass | MYE5 |
| D5 | pass | people per sq km |
| D6 | pass | rows=6060 |
| D7 | pass | got 6060 |
| D8 | pass | geos=404 |
| D9 | pass | 2011–2025 (15 years) |
| D10 | pass | LAD25 present=none |
| D11 | pass | Barnsley/Sheffield predecessor codes present |
| D12 | pass | bad dims count=0 |
| D13 | pass | spot mismatches=none |
| D14 | pass | dens vs pop/area within ±1: ok |
| D15 | warn | UK MYE5 pop mid-2025=69,483,939 (+39 vs rounded UKPOP 69,483,900) — same known MYE rounding as components/age; density uses this table |
| D16 | pass | implausible dens>50k=0 |
| D17 | pass | bad codes=none |

## Summary
- **16 pass / 1 warn / 0 fail**
- Blockers: none
- Recommended next: Orchestrator cloud load + Growing/Data UI after owner Gate 2 OK
