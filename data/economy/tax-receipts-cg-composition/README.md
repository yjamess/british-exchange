# tax-receipts-cg-composition

**Owner:** Economy agent  
**Status:** Validation-ready (Economy self-QA) — **not** Registry Ready  
**indicator_id:** `tax-receipts-cg-composition`  
**Identity:** `NMBY + NMCU + LIQR = MF6P`

## Series

| CDID | Role | Source | Curated? |
|------|------|--------|----------|
| NMBY | Total CG taxes on production | PUSF `/data` JSON | yes |
| NMCU | Total CG taxes on income and wealth | PUSF `/data` JSON | yes |
| LIQR | Other CG taxes | PUSF `/data` JSON | yes |
| MF6P | Total CG taxes (parent) | PUSF + Ready composition | evidence / identity only |

## Reproduce

```bash
uv run python -m economy.connectors.tax_receipts_cg_composition
```

## Identity spot (self-QA)

| Period | NMBY | NMCU | LIQR | Sum | MF6P | Diff |
|--------|------|------|------|-----|------|------|
| 2026-08-01 | 31,247 | 33,611 | 2,348 | 67,206 | 67,206 | 0.0 |
| 2026-09-01 | 31,728 | 32,725 | 2,742 | 67,195 | 67,195 | 0.0 |
| 2026-10-01 | 32,440 | 34,394 | 2,558 | 69,392 | 69,392 | 0.0 |

Identity check pass=True; ok_months=355; failed=0.

## Accounting

- Accruals / NAB (Appendix D) — **not** HMRC cash.
- Sibling of Ready `tax-receipts-composition` — does **not** rewrite AHHY four heads.
- Latest month provisional only (PSF revises).
- Deeper leaves (LIBR / NZGF / CPRN) **not** in this pin.

Docs: `docs/handover-economy-06-anatomy-cg-drill.md`
