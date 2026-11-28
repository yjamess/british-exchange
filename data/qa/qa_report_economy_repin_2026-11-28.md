# QA report — Economy re-pin wave — 2026-11-28

## Scope

- **LMS** (17 Nov 2026): employment / unemployment / inactivity rates & levels, plus related LMS family re-fetched the same day
- **PSF** (20 Nov 2026 = October bulletin): PSND, PSND%, PSNB, debt interest, TME, tax receipts + composition + CG cash bridge
- **PRDY** (17 Nov 2026): `labour-productivity` (LZVB), `labour-productivity-hours` (LZVA)
- **Debt anatomy**: DMO Quarterly Review Apr–Jun 2026 — portfolio composition + gilt holdings by sector
- Validation does **not** rewrite Economy curated data. Cloud load not checked in this pass.

## Checks

| ID | Check | Result | Notes |
|----|-------|--------|-------|
| L1 | employment-rate curated present | **pass** | data/economy/employment-rate/curated/observations.csv |
| L2 | employment-rate Jul–Sep mid (2026-08-01) | **pass** | curated=75.4 bulletin=75.4 |
| L3 | employment-rate release date | **pass** | manifest=2026-11-17 |
| L4 | employment-rate raw dated folder | **pass** | /Users/yettyjames/Workspace/machine/british-exchange/data/economy/employment-rate/raw/2026-11-28 |
| L1 | economic-inactivity-rate curated present | **pass** | data/economy/economic-inactivity-rate/curated/observations.csv |
| L2 | economic-inactivity-rate Jul–Sep mid (2026-08-01) | **pass** | curated=20.8 bulletin=20.8 |
| L3 | economic-inactivity-rate release date | **pass** | manifest=2026-11-17 |
| L4 | economic-inactivity-rate raw dated folder | **pass** | /Users/yettyjames/Workspace/machine/british-exchange/data/economy/economic-inactivity-rate/raw/2026-11-28 |
| L1 | economic-inactivity-level curated present | **pass** | data/economy/economic-inactivity-level/curated/observations.csv |
| L2 | economic-inactivity-level Jul–Sep mid (2026-08-01) | **pass** | curated=9069.0 bulletin=9069.0 |
| L3 | economic-inactivity-level release date | **pass** | manifest=2026-11-17 |
| L4 | economic-inactivity-level raw dated folder | **pass** | /Users/yettyjames/Workspace/machine/british-exchange/data/economy/economic-inactivity-level/raw/2026-11-28 |
| L5 | employment-rate provisional = latest only | **pass** | provisional periods=['2026-08-01'] |
| P1 | public-sector-net-borrowing curated present | **pass** | data/economy/public-sector-net-borrowing/curated/observations.csv |
| P2 | public-sector-net-borrowing 2026-10-01 | **pass** | curated=17036.0 bulletin≈17036.0 |
| P3 | public-sector-net-borrowing release date | **pass** | manifest=2026-11-20 |
| P1 | public-sector-net-debt curated present | **pass** | data/economy/public-sector-net-debt/curated/observations.csv |
| P2 | public-sector-net-debt 2026-10-01 | **pass** | curated=3058.3 bulletin≈3058.3 |
| P3 | public-sector-net-debt release date | **pass** | manifest=2026-11-20 |
| P1 | public-sector-net-debt-percent-gdp curated present | **pass** | data/economy/public-sector-net-debt-percent-gdp/curated/observations.csv |
| P2 | public-sector-net-debt-percent-gdp 2026-10-01 | **pass** | curated=95.8 bulletin≈95.8 |
| P3 | public-sector-net-debt-percent-gdp release date | **pass** | manifest=2026-11-20 |
| P1 | tax-receipts curated present | **pass** | data/economy/tax-receipts/curated/observations.csv |
| P2 | tax-receipts 2026-10-01 | **pass** | curated=91854.0 bulletin≈91854.0 |
| P3 | tax-receipts release date | **pass** | manifest=2026-11-20 |
| P1 | total-managed-expenditure curated present | **pass** | data/economy/total-managed-expenditure/curated/observations.csv |
| P2 | total-managed-expenditure 2026-10-01 | **pass** | curated=120191.0 bulletin≈120191.0 |
| P3 | total-managed-expenditure release date | **pass** | manifest=2026-11-20 |
| P1 | public-sector-debt-interest curated present | **pass** | data/economy/public-sector-debt-interest/curated/observations.csv |
| P2 | public-sector-debt-interest 2026-10-01 | **pass** | curated=11150.0 bulletin≈11150.0 |
| P3 | public-sector-debt-interest release date | **pass** | manifest=2026-11-20 |
| P4 | tax composition identity | **pass** | anatomy_identity_check.json |
| P4 | CG composition identity | **pass** | cg_identity_check.json |
| P4 | CG cash bridge identity | **pass** | rec3_identity_check.json |
| R1 | labour-productivity curated present | **pass** | data/economy/labour-productivity/curated/observations.csv |
| R2 | labour-productivity has 2026 Q3 | **pass** | latest=2026-07-01 |
| R3 | labour-productivity release date | **pass** | manifest=2026-11-17 |
| R4 | labour-productivity provisional = latest | **pass** | provisional=['2026-07-01'] |
| R1 | labour-productivity-hours curated present | **pass** | data/economy/labour-productivity-hours/curated/observations.csv |
| R2 | labour-productivity-hours has 2026 Q3 | **pass** | latest=2026-07-01 |
| R3 | labour-productivity-hours release date | **pass** | manifest=2026-11-17 |
| R4 | labour-productivity-hours provisional = latest | **pass** | provisional=['2026-07-01'] |
| R5 | LZVB YoY vs bulletin +2.5% | **pass** | index YoY=2.44% |
| R6 | PRDY base year is 2024=100 | **pass** | unit='Index 2024=100, SA (output per hour, whole economy)'; raw_title='UK Whole Economy: Output per hour worked SA: Index 2024 = 100' |
| D1 | QR PDF pinned | **pass** | dmo_quarterly_review_2026_q2.pdf |
| D2 | SHA256SUMS present | **pass** | data/economy/dmo-debt-portfolio-composition/raw/SHA256SUMS |
| D3 | QR checksum | **pass** | disk=cb5359b3b24e… expected=cb5359b3b24e… |
| D4 | holdings include 2026 Q1 | **pass** | periods=['2025-04-01', '2025-07-01', '2025-10-01', '2026-01-01'] |
| D5 | portfolio Jun 2026 uplifted-nominal gross total curated | **pass** | curated=2994.45 |
| D6 | PDF contains £2,994.45bn | **pass** | page 1 text |
| D7 | market-value net omitted | **pass** | rows=0 (Apr–Jun 2026 QR Net column reprints uplifted-nominal) |
| D8 | holdings Q1 2026 total present | **pass** | total≈2198691.0 |

## Summary

- Totals: **52 pass** / **0 warn** / **0 fail**
- **Blockers:** none
- **Label follow-ups (same day):** NMFX title → Central government debt interest; GVA section R `entrainment` → `entertainment` (official SIC names in connector); PRDY unit/UI → 2024=100. Cloud: debt-interest **333**, LZVB **331**, LZVA **332**, gva-by-industry-section **230**.
- **Recommended next (Orchestrator):** owner spot-check Debt / Growth / Output by industry against cloud; schedule Validation again after 22 Dec PSF (November bulletin).
- **Economy follow-ups still open:** EMP16 underemployment still on older release date; restore market-value net when DMO reprints a coherent Net column.
