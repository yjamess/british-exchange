# QA report — tax-receipts-composition — 2026-11-28

## Scope
- Economy package: `data/economy/tax-receipts-composition/`
- Connector: `economy.connectors.tax_receipts_composition`
- Identity: `MF6P + AIIH + NMHM + AHGR = AHHY`
- AHHY total: Ready `data/economy/tax-receipts/` (read-only)

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| C1 | Raw evidence pinned | pass | 5 files |
| C2 | AHGR not invented residual | pass | workbook Time Series; PUSF 404 probed |
| C3 | AHHY not forked | pass | cross-check Ready tax-receipts only |
| C4 | Identity ≥3 months | pass | ok=346 fail=0 |
| C5 | Provisional latest only | pass | statuses={'missing': 51, 'final': 1458, 'provisional': 4} |
| C6 | No HMRC cash / no JW2O total | pass | NAB heads only |

## Row counts

| Series | Rows |
|--------|------|
| MF6P | 355 |
| AIIH | 406 |
| NMHM | 406 |
| AHGR | 346 |
| **Total curated** | **1513** |

## Identity spot (≥3 months)

| Period | MF6P | AIIH | NMHM | AHGR | Sum | AHHY | Diff |
|--------|------|------|------|------|-----|------|------|
| 2026-05-01 | 66,086 | 16,744 | 4,450 | -141 | 87,139 | 87,139 | 0.0 |
| 2026-06-01 | 69,969 | 18,011 | 4,449 | -140 | 92,289 | 92,289 | 0.0 |
| 2026-07-01 | 83,090 | 16,663 | 4,494 | -65 | 104,182 | 104,182 | 0.0 |
| 2026-08-01 | 67,206 | 17,545 | 4,494 | -65 | 89,180 | 89,180 | 0.0 |
| 2026-09-01 | 67,195 | 17,407 | 4,494 | -63 | 89,033 | 89,033 | 0.0 |
| 2026-10-01 | 69,392 | 18,035 | 4,494 | -67 | 91,854 | 91,854 | 0.0 |

## Summary
- Overall: **pass** (Economy self-QA)
- AHGR source: Appendix D Time Series column AHGR (PUSF /timeseries/ahgr/pusf/data returned 404 at pin time)
- Blockers for Ready: independent Validation `EC-VAL-06B`
