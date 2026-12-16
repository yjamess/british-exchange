# Validation notes: census-disability-ew

Author: People agent, 2026-12-15. Builder's own checks, not the independent Validation QA.

## Source gate

- Reused the Nomis zips already at `/tmp/wavec/census/` (not re-downloaded). The connector hashed them on 2026-12-15T18:17:56Z and will refuse a different file.
- Official issue date in the zip metadata: 2023-01-19. Licence: Open Government Licence. Census Day: 21 March 2021.
- Nomis metadata says ONS version 1. There is no version 4. Latest ONS lower-tier files are TS038 version 3 and TS038ASP version 2.
- Checked 2026-12-15 against those ONS files (`static.ons.gov.uk/datasets/TS038-2021-3.csv` and `TS038ASP-2021-2.csv`): 1,324 leaf counts and 993 age-standardised cells, 0 differences. "Does not apply" is 0 everywhere and is not stored.
- The ONS long file hyphenates "long-term". The Nomis header writes "long term". The counts match. Stored labels follow Nomis.
- Every row is marked `wording=equality_act_two_stage`. Scotland and Northern Ireland are not in the file (the connector rejects an `S` or `N` code, and a UK code).

## Reconciliation to the bulletin (19 Jan 2023)

The bulletin's percentages are age-standardised. They are not a column in TS038ASP. At these three places they equal limited-a-lot plus limited-a-little, to one decimal place. The people counts are TS038 `kind=disabled`.

| Place | Bulletin | Stored count (`disabled`) | ASP limited a lot | ASP limited a little | Sum |
|---|---|---|---|---|---|
| England | 17.7%, 9.8 million | 9,774,510 | 7.5 | 10.2 | 17.7 |
| Wales | 21.1%, 670,000 | 670,266 | 10.0 | 11.1 | 21.1 |
| England and Wales | 17.8%, 10.4 million | 10,444,776 | 7.6 | 10.2 | 17.8 |

Usual residents: England 56,490,048. Wales 3,107,494. England and Wales 59,597,542.

The published parts add up inside every stored place (the connector checks this before it writes):

- limited a lot + limited a little = disabled
- condition not limiting + no long-term condition = not disabled
- disabled + not disabled = total

England example: 4,140,357 + 5,634,153 = 9,774,510.

Hartlepool (`E06000001`), checked against the ONS version 3 file: limited a lot 10,510 people and 11.3% age-standardised.

3,670 rows. A second run did not change the curated file or the manifest.

## Found along the way

1. England's crude disabled share is 9,774,510 / 56,490,048 = 17.3%, not the bulletin's 17.7%. The 17.7% is age-standardised. TS038ASP does not publish that sum as its own category, so it is not stored.
2. Do not use the general-health total as the denominator. TS037 England is 56,490,046 (2 fewer) and Wales is 3,107,495 (1 more). England and Wales is 59,597,542 in both tables. Disclosure control, not a join key.
3. The nine English regions do not sum to England (total differs by 2; disabled differs by 1). Use each place's own figure.
4. `role=parent` (`disabled`, `not_disabled`) already includes its categories. Adding them again double-counts.
5. 2011 asked a different, single-stage question. The bulletin discusses 2011. Those numbers are not in these zips and are not stored.
6. Output areas, LSOAs and MSOAs stay in the count zip. Counties (`E10`) are stored. An upper-tier authority that is also a lower-tier authority is stored once.

## Not a blocker

Ready for Validation. Not Ready, and not loaded to the cloud. Do not mix with Scotland Census 2022 or Northern Ireland Census 2021.
