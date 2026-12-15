# QA report — 2026-12-01

**Owner:** Validation (read-only)
**Package:** People PE-G2-02R LTIM Table 2.02, country of last or next residence (1991-2019, discontinued)
**Script:** `validation.qa_people_g2_02r_ltim_historical_2026_12_01`

## Scope
- People file: `ltim-historical-country-of-residence` (two series: `LTIM-2.02-new`, `LTIM-2.02-old`)
- Raw: `data/people/ltim-historical-country-of-residence/raw/2026-12-01/2.02ltimcountryoflastornextresidence2004to2019.xls` and `data/people/ltim-historical-country-of-residence/raw/2026-12-01/2.02ltimcountryoflastornextresidence1991to2015.xls`
- Method: independent re-read by header text; cross-checks against the Notes-sheet revision table, the 2016 edition's Table 2.02b, the old/new overlap and the 2018 bulletin

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| V1 | Both raw workbooks match their pinned checksums | pass | 0ad65efb37d4…, 6d39a103741f… |
| V2 | Two series, nothing else | pass | 9,775 rows: {'LTIM-2.02-new': 3620, 'LTIM-2.02-old': 6155} |
| V3 | No duplicate observation identity | pass | 0 duplicates |
| V4 | Every column found by header text (19 new groups, 21 old groups) | pass | new 19, old 21 |
| V5 | Same cells in the file and in the raw workbooks | pass | 0 missing, 0 extra of 9,775 |
| V6 | Every curated value equals its raw cell (thousands x 1,000; emigration positive) | pass | 0 differ of 9,775 |
| V7 | z (not applicable) and : (not available) are absent, never zero | pass | 192 'z' and 19 ':' cells skipped; other markers none |
| V8 | Inflow minus outflow equals published net (original figure where census-revised) | pass | 0 fail; revised minus (in-out) shows the 2011 Census effect |
| V9 | Groups add up to their parent within rounding (old EU: children never exceed it) | pass | 1,020 sums, 0 fail |
| V10 | Revised and original UK net match the Notes-sheet revision table, both editions | pass | 11 + 11 years compared; 0 differ |
| V11 | 2004-2015 new-grouping cells: 2016 edition vs 2020 edition (ONS revisions between editions) | pass | 19 groups; 0 of 2,708 shared cells differ (largest 0k); informational, the 2020 edition is the one stored |
| V12 | Old and new series agree on All countries in 2004-2015 | pass | 0 differ; groups are not compared because the classifications differ |
| V13 | UK net migration is positive in every year 1994-2019 (ONS bulletin 2018) | pass | 1991-1993: 1991 +44k, 1992 -13k, 1993 -1k |
| V14 | Unit persons; final; UK or England and Wales; flows positive; ci95 non-negative | pass |  |
| V15 | Each row's kind belongs to its own grouping's classification | pass |  |
| V16 | Every series fits one API request (limit 10,000); whole indicator also fits | pass | largest series 6,155; total 9,775 |
| V17 | Information: survey series vs administrative series at year ending December (not a pass/fail) | pass | 8 overlapping years shown below; they differ by method, so are never joined |

## Survey vs administrative series (information only)
UK, year ending December, All countries. Survey = this indicator (new series, census-revised net where applicable). Administrative = LTIM Table 1 (indicators `long-term-international-*`).

| Year | Immigration | Emigration | Net |
|------|-------------|------------|-----|
| 2012 | 498k vs 643k | 321k vs 448k | 177k vs 195k |
| 2013 | 526k vs 713k | 317k vs 469k | 209k vs 244k |
| 2014 | 632k vs 778k | 319k vs 494k | 313k vs 284k |
| 2015 | 631k vs 797k | 299k vs 494k | 332k vs 303k |
| 2016 | 589k vs 772k | 340k vs 523k | 249k vs 249k |
| 2017 | 644k vs 752k | 360k vs 544k | 285k vs 208k |
| 2018 | 604k vs 825k | 344k vs 549k | 260k vs 276k |
| 2019 | 681k vs 788k | 368k vs 605k | 313k vs 184k |

## 2011 Census effect on UK net migration
Revised net minus (inflow minus outflow), thousands, by year: 2004:+23k, 2005:+61k, 2006:+67k, 2007:+40k, 2008:+66k, 2009:+30k, 2010:+4k, 2011:-10k (new series; the old series adds 2001-2003).

## Summary
- **17 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended
- Finding: the table is two classifications, not one 1991-2019 series. 1991-2003 exists only under the old groups; the new groups start in 2004. Never merge or compare groups across them.
- Finding: groups sum to the original net, not the census-revised net, for 2001-2011. Both are stored and labelled.
- Caveats: country of last or next residence is not nationality or birth country; EU membership changes over time; rounded to thousands; discontinued; never joined to the administrative LTIM.
