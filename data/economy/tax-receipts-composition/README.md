# tax-receipts-composition

**Owner:** Economy agent  
**Status:** Validation-ready (Economy self-QA) — **not** Registry Ready  
**indicator_id:** `tax-receipts-composition`  
**Identity:** `MF6P + AIIH + NMHM + AHGR = AHHY`

## Series

| CDID | Role | Source |
|------|------|--------|
| MF6P | Total CG taxes | PUSF `/data` JSON |
| AIIH | Social contributions (NICs) | PUSF `/data` JSON |
| NMHM | Council tax | PUSF `/data` JSON |
| AHGR | Other LG taxes | Appendix D Time Series (PUSF `/data` **404**) |
| AHHY | Total (chart) | Ready `tax-receipts` — **not** forked here |

## Reproduce

```bash
uv run python -m economy.connectors.tax_receipts_composition
```

## Identity spot (self-QA)

| Period | MF6P | AIIH | NMHM | AHGR | Sum | AHHY | Diff |
|--------|------|------|------|------|-----|------|------|
| 2026-08-01 | 67,206 | 17,545 | 4,494 | -65 | 89,180 | 89,180 | 0.0 |
| 2026-09-01 | 67,195 | 17,407 | 4,494 | -63 | 89,033 | 89,033 | 0.0 |
| 2026-10-01 | 69,392 | 18,035 | 4,494 | -67 | 91,854 | 91,854 | 0.0 |

Identity check pass=True; ok_months=346; failed=0.

## Accounting

- Accruals / NAB (Appendix D) — **not** HMRC cash.
- Do **not** use JW2O as Anatomy total.
- Latest month provisional only (PSF revises).

Docs: `docs/handover-economy-06-anatomy-pin.md`
