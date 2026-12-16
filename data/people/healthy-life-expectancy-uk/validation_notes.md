# Validation notes: healthy-life-expectancy-uk

Author: People agent, 2026-12-02. Builder's own checks, not the independent Validation QA.

## Source gate

- URL, release date, licence, pin hash: `manifest.yaml` `raw_evidence`.
- Sheet "1" only: 146,520 rows (period × area × sex × age band). The connector asserts this row count.
- Boundaries: as at August 2025 for every period (ONS note 2). City of London and Isles of Scilly excluded (note 6). Northern Ireland districts start 2014–16 (note 5).
- Denominators: ONS population estimates and deaths, plus Annual Population Survey self-reported health. Deaths of non-residents are excluded (note 3).
- Suppression markers: none occur in sheet 1. The connector would skip `[x]` and `[z]` and flag `[u]`.
- Status: none marked provisional.

## Reconciliation (10 checks plus structure checks, all passed)

Each stored HLE at birth is compared with the ONS bulletin headline for 2022–24:

| Area | Male | Female |
|---|---|---|
| UK | 60.7 | 60.9 |
| England | 60.9 | 61.3 |
| Scotland | 59.1 | – |
| Wales | – | 58.5 |
| South East | 63.0 | 64.3 |
| North East | 57.0 | 56.9 |

Structural check on every row: lower limit ≤ HLE ≤ upper limit (no failures).

The kickoff asked for "headline HLE and LE for two areas". The workbook has no LE column, so only the HLE half could be reproduced here. The LE half is covered in `life-expectancy-nations-ages` (UK, England, and so on) and was not combined with HLE.

## Found along the way

1. No life expectancy column. The ONS bulletin defines years in "poorer" health as LE − HLE at birth, and HLE is built on the abridged life table. Complete and abridged tables differ by about 0.1 year, so a derived subtraction needs the abridged local-areas LE, labelled as Exchange-derived.
2. File size is 15.6 MB raw and about 60 MB curated.

## Not verified

- Whether a bulletin figure exists for the "65 to 69" band for the same areas (not checked; only at-birth values reconciled).
