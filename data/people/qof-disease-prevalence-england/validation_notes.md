# Validation notes: qof-disease-prevalence-england

Built 2026-12-15 by Health orchestrator (People role). History extended the same day.

## Checks at ingest
- Seven national/regional pin checksums matched the published files.
- Connector main() reconciled England hypertension 15.8% and depression 14.9% (1 dp) for 2025–26.
- Curated CSV: 2,836 observations; reporting years **2018–19 to 2025–26**.
- Overlapping prior-year columns: later publication kept.

## Honesty
See manifest caveats. Cloud release 422 still holds the two-year cut until Validation re-checks this history and the owner approves a reload.
