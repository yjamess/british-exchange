# Validation notes: census-general-health-ew

Author: People agent, 2026-12-15. Builder's own checks, not the independent Validation QA.

## Source gate

- Reused the Nomis zips already at `/tmp/wavec/census/` (not re-downloaded). The connector hashed them on 2026-12-15T18:17:56Z and will refuse a different file.
- Official issue date in the zip metadata: 2023-01-19. Licence: Open Government Licence. Census Day: 21 March 2021.
- Nomis metadata says ONS version 1. There is no version 4. Latest ONS lower-tier files are TS037 version 3 and TS037ASP version 2.
- Checked 2026-12-15 against those ONS files (`static.ons.gov.uk/datasets/TS037-2021-3.csv` and `TS037ASP-2021-2.csv`): 1,655 category cells in each, 0 differences. "Does not apply" is 0 in every lower-tier authority and is not a Nomis column, so it is not stored.
- Counts and age-standardised percentages are separate series. No crude percentage is derived.

## Reconciliation to the bulletin (19 Jan 2023)

The bulletin's percentages are age-standardised. The people counts beside them are TS037, which the bulletin rounds. All of these match.

| Place | Category | Bulletin | Stored count | Stored ASP |
|---|---|---|---|---|
| England and Wales | Very good | 47.5% (28.8 million) | 28,827,308 | 47.5 |
| England and Wales | Good | 34.1% (20.0 million) | 20,046,220 | 34.1 |
| England and Wales | Fair | 13.1% (7.6 million) | 7,597,001 | 13.1 |
| England and Wales | Bad | 4.2% (2.4 million) | 2,412,358 | 4.2 |
| England and Wales | Very bad | 1.2% (715,000) | 714,655 | 1.2 |
| England | Very good | 47.5% (27.4 million) | 27,390,829 | 47.5 |
| England | Good | 34.2% (19.0 million) | 19,040,735 | 34.2 |
| England | Fair | 13.0% (7.1 million) | 7,147,346 | 13.0 |
| England | Bad | 4.1% (2.2 million) | 2,248,255 | 4.1 |
| England | Very bad | 1.2% (663,000) | 662,881 | 1.2 |
| Wales | Very good | 46.6% (1.4 million) | 1,436,479 | 46.6 |
| Wales | Good | 32.5% (1.0 million) | 1,005,485 | 32.5 |
| Wales | Fair | 14.1% (450,000) | 449,655 | 14.1 |
| Wales | Bad | 5.1% (164,000) | 164,102 | 5.1 |
| Wales | Very bad | 1.6% (52,000) | 51,774 | 1.6 |

England and Wales total usual residents: 59,597,542. England 56,490,046. Wales 3,107,495.

Hartlepool (`E06000001`), checked against the ONS version 3 lower-tier file: very good health 39,817 people and 42.8% age-standardised.

Inside every stored place, the five categories add up to that place's total (the connector refuses to write the file if they do not). 4,037 rows. A second run did not change the curated file or the manifest.

## Found along the way

1. The nine English regions sum to 56,490,047 usual residents, which is 1 more than England (56,490,046). The "good health" category carries that 1. Other categories match. England plus Wales is 59,597,541, which is 1 fewer than England and Wales. This is disclosure control. Do not add places.
2. England's crude "very good" share is 27,390,829 / 56,490,046 = 48.5%. The age-standardised figure is 47.5%. The bulletin uses 47.5%.
3. Output areas, LSOAs and MSOAs are in the count zip (about 8 MB of output-area CSV) and are not curated. The age-standardised zip does not publish them. Upper-tier rows that repeat a lower-tier code are identical and are stored once; the 24 English counties (`E10`) are stored from the upper-tier file.

## Not a blocker

Ready for Validation. Not Ready, and not loaded to the cloud.
