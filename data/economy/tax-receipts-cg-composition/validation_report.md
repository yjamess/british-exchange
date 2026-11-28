# QA report — tax-receipts-cg-composition — 2026-11-28

## Scope
- Economy package: `data/economy/tax-receipts-cg-composition/`
- Connector: `economy.connectors.tax_receipts_cg_composition`
- Identity: `NMBY + NMCU + LIQR = MF6P`
- MF6P total: Ready `tax-receipts-composition` (read-only) + pinned PUSF JSON

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| C1 | Raw evidence pinned | pass | 5 files |
| C2 | Ready four-head package untouched | pass | read-only MF6P cross-check |
| C3 | Identity ≥3 months vs pinned MF6P | pass | ok=355 fail=0 |
| C4 | Pinned MF6P matches Ready composition | pass | mismatches=0 |
| C5 | Provisional latest only | pass | statuses={'missing': 51, 'final': 1062, 'provisional': 3} |
| C6 | No HMRC cash under AHHY/MF6P | pass | NAB leaves only |
| C7 | No deeper incomplete residual | pass | LIBR/NZGF/CPRN deferred |

## Row counts

| Series | Rows |
|--------|------|
| NMBY | 406 |
| NMCU | 355 |
| LIQR | 355 |
| **Total curated** | **1116** |

## Identity spot (≥3 months)

| Period | NMBY | NMCU | LIQR | Sum | MF6P | Diff |
|--------|------|------|------|-----|------|------|
| 2026-05-01 | 31,181 | 32,343 | 2,562 | 66,086 | 66,086 | 0.0 |
| 2026-06-01 | 31,717 | 35,593 | 2,659 | 69,969 | 69,969 | 0.0 |
| 2026-07-01 | 32,035 | 48,446 | 2,609 | 83,090 | 83,090 | 0.0 |
| 2026-08-01 | 31,247 | 33,611 | 2,348 | 67,206 | 67,206 | 0.0 |
| 2026-09-01 | 31,728 | 32,725 | 2,742 | 67,195 | 67,195 | 0.0 |
| 2026-10-01 | 32,440 | 34,394 | 2,558 | 69,392 | 69,392 | 0.0 |

## Summary
- Overall: **pass** (Economy self-QA)
- MF6P ready source: data/economy/tax-receipts-composition/curated/observations.csv (series=MF6P; read-only)
- Blockers for Ready: independent Validation `EC-VAL-06B-DRILL`
