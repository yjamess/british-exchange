# QA report — People: marital status small cells — 2026-12-02

Validation agent. Read-only: no dataset, People code, web file or doc was changed. Script: `src/validation/qa_people_marital_small_cells_2026_12_02.py` (re-run with network access; it rewrites this file).

**Verdict on the claim: FALSE as worded.** Published small cells match ONS exactly (part A). The claim is about *withheld* cells. Its first half (each cell "a few thousand at most") holds: the largest single withheld cell that can be read exactly is 3,718 people. Its second half does not: the withheld cells of one status-year add up to as much as 6,717 people (exactly known) and move a share by 0.031 points, 3.1 times the 0.01 quoted (part B).

## 1. The claim, and where it is made

Found in two places (search of `data/people/marital-status-living-arrangements/`, `data/qa/`, `docs/`, `web/src/brand/people/`):

1. `web/src/brand/people/households-partnerships.tsx:234`, in the Marital status Notes (what the reader sees):
   > "Cells too small to publish (civil partnerships, and widowed people in their twenties and early thirties, in some years) are left out of that line's total; each is a few thousand people at most, which moves the shares by well under 0.01 points. Years where any other group is missing are left blank."
2. `web/src/brand/people/households-model.ts:920-924`, the comment on `categoryShares`:
   > "…in some years a band is too small to publish… Each withheld cell is a few thousand people at most, so the shares move by well under 0.01 points."

It was flagged, not tested, in `data/qa/audit_close_households_2026-12-02.md:99` (C-04) and `data/qa/audit_structural_households_2026-12-02.md:43`. Nothing in `data/people/marital-status-living-arrangements/` or `docs/` repeats it; the manifest only says "small groups fluctuate; read CV and CI".

**What the claim is about.** The words are "cells too small to publish": the `[u]` cells (ONS: "estimate based on a sample of less than 3"). The connector stores them as missing and the page leaves them out of the sums. The claim is *not* about small cells that ONS does publish. This task asked about published small cells, so part A tests that, and part B tests the sentence as written.

## 2. Inputs frozen

- Raw: `data/people/marital-status-living-arrangements/raw/2026-12-02/maritalstatuslivingarrangements2002to2025englandandwales.xlsx` (ONS release of 31 July 2026, the pinned release).
- SHA-256 `d7b21bf5c4bcac4fc1274edb7cfe9d8ee28a44717bcb5f1229558dbae911ef1e`; equals the manifest pin: **yes**.
- Served rows: `GET /indicators/marital-status-living-arrangements/observations` through the FastAPI TestClient, store=`postgres` (Supabase Postgres), 9,726 of 9,726 rows in 5 pages (`limit=2000`, `offset` stepped; the cap is 10,000 per request).
- Workbook cells read (Tables 1–7, every year): 11,946. By symbol: {'num': 9040, 'x': 1431, 'z': 789, 'u': 295, 'w': 391} (`num` = a published number, `w` = none estimated, stored 0; `x` not available and `z` not applicable, skipped; `u` withheld).

## 3. Checks

| ID | Check | Result | Notes |
|----|-------|--------|-------|
| C1 | Raw file sha256 equals manifest | pass | |
| C2 | Every workbook cell matches its served row (value; `[u]` served as missing; `[x]`/`[z]` absent; cv; ci95) | pass | 0 mismatches; 0 duplicate served keys; 0 served rows without a workbook cell |
| C3 | Published small cells: served count = ONS count | pass | 2,848 cells; largest count difference 0 |
| C4 | Published small cells: page share from served rows = from the ONS file | pass | 1,669 cells feed a page line; largest difference 0.0e+00 points |
| C5 | Every point of every page line, served vs ONS | pass | 813 points; largest difference 0.0e+00; 0 differ at one decimal; 0 in one set only |
| C6 | **Claim:** withheld cells move shares by well under 0.01 points | **FAIL** | exactly known worst case 0.0309 points; 14 of 56 exactly known (and 41 of 99 in all) status-years reach 0.01 or more |
| C7 | Small or unreliable cells are flagged on the page as the manifest says | warn | Data view and Notes mention quality class; the chart marks nothing (section 7) |

## 4. Part A: published small cells against ONS

Selection comes from the ONS workbook, not the API: a published count under 1,000 (the manifest stores `[w]` "none estimated" as 0, so these are included) **or** a CV class of c or d.

- **Cells checked: 2,848.** 391 are under 1,000 (all of them `[w]` zeros: the smallest published non-zero count in the file is above 1,000); 2,457 are class c or d.
- 1,669 of them feed a share the page draws (Marital status 25+ for all, male and female; Living arrangements for 30–44, 45–59, 60+). The rest are counts only: the 16–24 and 0–17 bands, the single-sex arrangement tables and Table 7 married people.
- **Largest absolute difference, count: 0 persons.**
- **Largest absolute difference, share: 0.0e+00 percentage points** (exactly zero).
- Whole page lines: 813 plotted points recomputed from the served rows and from the workbook; largest difference 0.0e+00 points; 0 points print differently at the page's one decimal (`toFixed(1)`).

**Five worst cells.** Every difference is zero, so "worst" is ranked by share difference, then count difference, then cells that feed a page line, then the widest 95% interval relative to the estimate. In this run all five are class d civil-partnership cells:

| # | Sex, status, age, year | ONS count | Served count | Count diff | Page share from ONS (%) | Page share served (%) | Diff (points) | CV | ±95% interval |
|---|------|-----|-----|----|-----|-----|------|----|------|
| 1 | all, civil_partnered, 70-74, 2006 | 1,318 | 1,318 | 0 | 0.0035 | 0.0035 | 0.0 | d | 1,962 |
| 2 | male, civil_partnered, 70-74, 2006 | 1,318 | 1,318 | 0 | 0.0073 | 0.0073 | 0.0 | d | 1,962 |
| 3 | female, civil_partnered, 45-49, 2019 | 1,825 | 1,825 | 0 | 0.0084 | 0.0084 | 0.0 | d | 2,686 |
| 4 | female, civil_partnered, 45-49, 2006 | 1,233 | 1,233 | 0 | 0.0064 | 0.0064 | 0.0 | d | 1,789 |
| 5 | male, civil_partnered, 30-34, 2019 | 3,086 | 3,086 | 0 | 0.0153 | 0.0153 | 0.0 | d | 4,466 |

`n/a` means the page draws no share from that cell (the year is blank for that sex, or the band is outside the page's age groups).

**Why this passes, and what it does not prove.** The served rows are the workbook's numbers copied over, so a zero difference is expected: it shows the cloud copy is faithful, not that the estimates are accurate. Rounding on the page does not matter for part A: shares are printed to one decimal and none of the 813 points changes when printed. The cells are *estimates from a survey*: the class d civil-partnership cells carry intervals wider than the estimate itself (for example 5,997 ± 9,153).

## 5. Part B: the claim itself (withheld `[u]` cells)

**Method.** For each status ONS publishes an `All Ages` row. Anything in it that is not in a published band is what ONS withheld, so `residual = All Ages − sum of the published bands` bounds the withheld people. I add the whole residual back to that status, recompute the page's five shares for that sex and year (same rules as `categoryShares`), and take the biggest change in any line.

**Control.** For 193 status-years with no `[u]` cell the bands add up to `All Ages` with residual 0 to 0: exactly. So the residual is not rounding noise; where a status-year has exactly one withheld cell and nothing withheld under 25, the residual *is* that cell.

- Status-years with a withheld cell in the 25+ bands, in a year the page draws: **99** (both sexes, men and women; civil partnerships and widowed only).
- Of these, **56** have nothing withheld under 25, so the residual is *exactly* the total of the withheld 25+ cells; 27 of those are a single cell. The other 43 also have an under-25 band withheld, so their residual is an upper bound.
- **Size of one cell** ("each is a few thousand at most"): the largest single withheld cell that can be read exactly is **3,718** (all civil_partnered aged 75-79, 2019). That part of the sentence holds.
- **Size of a status-year** (a year can lose several bands): exactly known totals reach **6,717** people; including upper bounds, 9,484.
- **Move in any share, exactly known cases: up to 0.0309 points** (female civil_partnered 2019); 14 of 56 reach 0.01 or more. Including upper bounds: up to 0.0440 points (4.4 times the 0.01 the Notes quote); at or above 0.01: **41 of 99**; at or above 0.005: 69; at or above 0.05: 0. Median 0.0070.
- Rounding on the page (one decimal): in 22 of 99 status-years, putting the withheld people back would change at least one printed percentage. So the omission can be seen on the chart labels, though never by more than one step of 0.1.

**Five worst.**

| # | Sex | Status | Year | Withheld bands (25+) | All Ages | Published bands | Residual (upper bound) | Largest share move (points) | Line that moves |
|---|-----|--------|------|------|-----|-----|-----|------|------|
| 1 | male | civil_partnered | 2013 | 70-74, 75-79, 80-84, 85+ (+ under 25) | 60,820 | 52,358 | 8,462 | +0.0440 | civil_partnered |
| 2 | female | widowed | 2022 | 30-34 (+ under 25) | 2,297,567 | 2,288,857 | 8,710 | +0.0351 | widowed |
| 3 | male | civil_partnered | 2011 | 70-74, 75-79, 80-84, 85+ (+ under 25) | 71,228 | 65,339 | 5,889 | +0.0311 | civil_partnered |
| 4 | female | civil_partnered | 2019 | 75-79, 80-84 | 38,012 | 31,295 | 6,717 | +0.0309 | civil_partnered |
| 5 | female | civil_partnered | 2017 | 65-69, 70-74, 75-79 (+ under 25) | 46,808 | 40,850 | 5,958 | +0.0279 | civil_partnered |

**Every status-year behind the count** (so it can be checked line by line):

| Sex | Status | Year | Withheld 25+ bands | Withheld under 25 | Residual | Largest move (points) | Printed % changes? |
|-----|--------|------|------|----|-----|------|----|
| all | civil_partnered | 2006 | 40-44, 65-69, 75-79 | — | 1,929 | +0.0052 | no |
| all | civil_partnered | 2007 | 70-74, 80-84, 85+ | — | 2,133 | +0.0057 | yes |
| all | civil_partnered | 2008 | 70-74, 80-84, 85+ | — | 1,985 | +0.0052 | no |
| all | civil_partnered | 2009 | 70-74, 80-84 | — | 1,516 | +0.0040 | yes |
| all | civil_partnered | 2010 | 75-79 | — | 1,101 | +0.0028 | no |
| all | civil_partnered | 2011 | 70-74, 75-79, 80-84, 85+ | 16-19 | 6,241 | +0.0160 | no |
| all | civil_partnered | 2012 | 70-74, 75-79, 85+ | — | 3,119 | +0.0079 | no |
| all | civil_partnered | 2013 | 75-79, 80-84, 85+ | 20-24 | 7,374 | +0.0186 | no |
| all | civil_partnered | 2014 | 75-79, 80-84 | — | 1,164 | +0.0029 | no |
| all | civil_partnered | 2015 | 75-79, 85+ | 20-24 | 1,944 | +0.0048 | no |
| all | civil_partnered | 2016 | 80-84 | — | 674 | +0.0016 | no |
| all | civil_partnered | 2017 | 75-79 | 20-24 | 4,977 | +0.0121 | no |
| all | civil_partnered | 2018 | 75-79 | 20-24 | 1,479 | +0.0036 | yes |
| all | civil_partnered | 2019 | 75-79 | — | 3,718 | +0.0089 | no |
| all | civil_partnered | 2021 | 80-84, 85+ | 20-24 | 5,687 | +0.0134 | yes |
| all | civil_partnered | 2022 | 80-84 | 16-19 | 5,448 | +0.0127 | yes |
| all | civil_partnered | 2024 | 85+ | — | 929 | +0.0021 | no |
| all | civil_partnered | 2025 | 80-84, 85+ | — | 2,656 | +0.0059 | no |
| all | widowed | 2002 | 25-29 | 20-24 | 1,244 | +0.0031 | no |
| all | widowed | 2003 | 25-29 | 20-24 | 1,225 | +0.0030 | no |
| all | widowed | 2005 | 25-29 | — | 1,037 | +0.0026 | no |
| all | widowed | 2010 | 25-29 | 16-19 | 2,629 | +0.0063 | no |
| all | widowed | 2011 | 25-29 | — | 1,586 | +0.0037 | no |
| all | widowed | 2012 | 25-29 | — | 459 | +0.0011 | no |
| all | widowed | 2017 | 25-29 | — | 638 | +0.0014 | no |
| all | widowed | 2018 | 25-29 | 20-24 | 1,572 | +0.0035 | yes |
| all | widowed | 2019 | 25-29 | 20-24 | 1,577 | +0.0035 | no |
| all | widowed | 2020 | 25-29, 30-34 | — | 3,051 | +0.0067 | no |
| all | widowed | 2021 | 25-29, 30-34 | 16-19 | 4,669 | +0.0102 | yes |
| all | widowed | 2022 | 30-34 | 16-19, 20-24 | 9,484 | +0.0205 | yes |
| all | widowed | 2023 | 30-34 | — | 1,663 | +0.0035 | no |
| all | widowed | 2024 | 25-29 | 20-24 | 2,565 | +0.0054 | no |
| female | civil_partnered | 2006 | 25-29, 35-39, 40-44, 50-54, 60-64, 75-79 | — | 4,222 | +0.0219 | no |
| female | civil_partnered | 2007 | 60-64, 65-69, 85+ | 20-24 | 2,635 | +0.0135 | no |
| female | civil_partnered | 2008 | 65-69 | 20-24 | 938 | +0.0048 | no |
| female | civil_partnered | 2009 | 65-69 | — | 850 | +0.0043 | no |
| female | civil_partnered | 2010 | 25-29, 75-79 | 20-24 | 2,240 | +0.0112 | no |
| female | civil_partnered | 2011 | 70-74 | 16-19 | 1,071 | +0.0053 | no |
| female | civil_partnered | 2012 | 70-74, 75-79, 85+ | 20-24 | 2,377 | +0.0117 | no |
| female | civil_partnered | 2013 | 65-69, 70-74 | — | 1,195 | +0.0058 | no |
| female | civil_partnered | 2014 | 65-69, 70-74 | 20-24 | 5,050 | +0.0244 | no |
| female | civil_partnered | 2015 | 70-74, 80-84 | — | 1,253 | +0.0060 | no |
| female | civil_partnered | 2016 | 60-64, 65-69, 70-74, 75-79 | — | 3,851 | +0.0182 | yes |
| female | civil_partnered | 2017 | 65-69, 70-74, 75-79 | 20-24 | 5,958 | +0.0279 | no |
| female | civil_partnered | 2018 | 70-74, 75-79 | 20-24 | 2,694 | +0.0125 | no |
| female | civil_partnered | 2019 | 75-79, 80-84 | — | 6,717 | +0.0309 | yes |
| female | civil_partnered | 2020 | 70-74 | 20-24 | 2,317 | +0.0106 | no |
| female | civil_partnered | 2021 | 75-79, 85+ | — | 1,069 | +0.0049 | no |
| female | civil_partnered | 2022 | 75-79, 80-84 | 16-19 | 4,496 | +0.0201 | no |
| female | civil_partnered | 2025 | 80-84 | — | 843 | +0.0036 | no |
| female | widowed | 2002 | 25-29 | 20-24 | 1,244 | +0.0056 | yes |
| female | widowed | 2003 | 25-29 | 20-24 | 1,225 | +0.0056 | no |
| female | widowed | 2005 | 25-29 | — | 494 | +0.0022 | no |
| female | widowed | 2010 | 25-29 | 16-19 | 1,993 | +0.0088 | yes |
| female | widowed | 2011 | 25-29 | 20-24 | 1,586 | +0.0070 | no |
| female | widowed | 2012 | 25-29 | — | 459 | +0.0020 | no |
| female | widowed | 2017 | 25-29, 30-34 | — | 1,787 | +0.0075 | no |
| female | widowed | 2018 | 30-34 | — | 1,292 | +0.0054 | no |
| female | widowed | 2019 | 25-29 | — | 577 | +0.0024 | no |
| female | widowed | 2020 | 30-34 | — | 771 | +0.0032 | no |
| female | widowed | 2021 | 25-29, 30-34 | 16-19 | 4,669 | +0.0190 | yes |
| female | widowed | 2022 | 30-34 | 20-24 | 8,710 | +0.0351 | no |
| female | widowed | 2023 | 30-34 | — | 1,663 | +0.0066 | no |
| female | widowed | 2024 | 25-29, 30-34 | — | 3,336 | +0.0131 | no |
| female | widowed | 2025 | 25-29, 30-34 | — | 2,637 | +0.0104 | no |
| male | civil_partnered | 2006 | 40-44, 60-64, 65-69 | — | 1,956 | +0.0109 | no |
| male | civil_partnered | 2007 | 65-69, 70-74, 80-84 | 20-24 | 3,752 | +0.0207 | no |
| male | civil_partnered | 2008 | 70-74, 80-84, 85+ | — | 1,985 | +0.0108 | yes |
| male | civil_partnered | 2009 | 70-74, 80-84 | — | 1,516 | +0.0082 | no |
| male | civil_partnered | 2010 | 75-79 | 20-24 | 1,293 | +0.0069 | no |
| male | civil_partnered | 2011 | 70-74, 75-79, 80-84, 85+ | 20-24 | 5,889 | +0.0311 | yes |
| male | civil_partnered | 2012 | 70-74, 75-79 | — | 1,266 | +0.0066 | no |
| male | civil_partnered | 2013 | 70-74, 75-79, 80-84, 85+ | 20-24 | 8,462 | +0.0440 | yes |
| male | civil_partnered | 2014 | 25-29, 75-79, 80-84 | 20-24 | 3,442 | +0.0177 | yes |
| male | civil_partnered | 2015 | 65-69, 75-79, 80-84, 85+ | 20-24 | 4,285 | +0.0219 | yes |
| male | civil_partnered | 2016 | 80-84 | — | 674 | +0.0034 | no |
| male | civil_partnered | 2017 | 25-29, 70-74, 75-79 | — | 5,009 | +0.0251 | yes |
| male | civil_partnered | 2018 | 35-39, 70-74 | — | 3,130 | +0.0156 | no |
| male | civil_partnered | 2019 | 25-29, 35-39, 80-84 | — | 4,520 | +0.0223 | yes |
| male | civil_partnered | 2020 | 25-29 | 20-24 | 4,244 | +0.0209 | no |
| male | civil_partnered | 2022 | 80-84 | 20-24 | 3,260 | +0.0157 | no |
| male | civil_partnered | 2025 | 75-79, 80-84, 85+ | — | 5,844 | +0.0272 | yes |
| male | widowed | 2004 | 25-29 | — | 600 | +0.0033 | no |
| male | widowed | 2005 | 25-29 | — | 543 | +0.0029 | no |
| male | widowed | 2006 | 30-34 | — | 456 | +0.0024 | no |
| male | widowed | 2008 | 30-34 | — | 1,330 | +0.0070 | no |
| male | widowed | 2010 | 30-34 | — | 1,790 | +0.0092 | no |
| male | widowed | 2011 | 30-34 | — | 1,192 | +0.0061 | no |
| male | widowed | 2012 | 30-34 | — | 664 | +0.0034 | no |
| male | widowed | 2013 | 30-34 | — | 1,397 | +0.0070 | no |
| male | widowed | 2014 | 25-29, 30-34 | — | 1,387 | +0.0069 | no |
| male | widowed | 2015 | 30-34 | — | 777 | +0.0038 | no |
| male | widowed | 2016 | 30-34 | 20-24 | 2,524 | +0.0123 | no |
| male | widowed | 2017 | 30-34, 35-39 | — | 2,900 | +0.0140 | no |
| male | widowed | 2018 | 25-29, 30-34, 35-39 | 20-24 | 3,670 | +0.0176 | no |
| male | widowed | 2019 | 30-34 | 20-24 | 2,149 | +0.0102 | no |
| male | widowed | 2020 | 25-29, 30-34, 35-39 | — | 4,365 | +0.0207 | no |
| male | widowed | 2022 | 35-39 | 16-19 | 1,738 | +0.0081 | no |
| male | widowed | 2025 | 25-29, 30-34 | — | 4,048 | +0.0183 | yes |

A further 7 status-years with a withheld 25+ band fall in years the page leaves blank (another group is missing), so they cannot move a plotted point.

Years the Marital status chart draws, from the workbook: all: 2002–2025 (24 years); male: 2002–2025 (21 years); female: 2002–2025 (24 years).

**Caveats on the bound.** (1) It is an upper bound where under-25 cells are also withheld (marked in the table); there the 25+ part is smaller. (2) It follows the page's own method (withheld cells counted as nothing). (3) ONS says the withheld cells rest on a sample of fewer than 3 people, so the implied figures are very uncertain; they show the order of magnitude, not a best estimate.

## 6. Verdict on "well under 0.01 points"

- **Published small cells (part A): holds, trivially.** Differences are exactly zero for counts and shares, because the served rows are the workbook's numbers. One-decimal display makes no difference. This says nothing about the cells ONS withheld.
- **The claim as written (part B): FALSE as worded.** One cell at a time the sentence is right (largest exact cell 3,718). But the page leaves out *all* the withheld cells of a status-year together, up to 6,717 people when known exactly. Shares move by up to 0.031 points (exact) or 0.044 (upper bound); 14 of 56 exactly known status-years and 41 of 99 in all move by 0.01 or more; the median is 0.0070. So "well under 0.01" is not a fair summary: 58 of 99 status-years are under 0.01, only 30 are under half of it, and the worst is 4.4 times it.
- **What is still safe to say:** the omission is under 0.05 points in every status-year, below the 0.1 the page prints, so it is unlikely to change what a reader concludes; it can change a printed digit in 22 of 99 status-years. The numbers in the sentence are wrong, not the direction of the argument.

## 7. Are small or unreliable cells flagged on the page?

Read from `web/src/brand/people/households-model.ts`, `households-partnerships.tsx` and `households-data.tsx`. I did not render the page.

| Where | What it does | Flag? |
|-------|--------------|-------|
| Marital status chart (`maritalStatusShares` → `fmtPct`) | Draws shares with no interval, band, dash or marker for class c or d. The civil-partnership line is built entirely from class c/d cells and the widowed line about a third (table below). | **No** |
| Marital status Notes (`households-partnerships.tsx:232-235`) | "…every figure has a 95% interval and quality class in the Data view." and the withheld-cell sentence under test. It does not say what a, b, c, d mean or that ONS calls class d "unreliable for practical purposes". | Partly (points to the Data view) |
| Data view, Legal marital status (`DATASETS`, `survey: true`; `datasetLines`) | Columns "95% interval" and "Quality class" (`cvClass`: a to d, else "—"). Withheld cells show "—" for value and class. The foot explains "a is the most precise, d the least". Only the newest 1,000 rows show until "show all" (`ROW_CAP`). | **Yes**, as a column, not as a marker |
| Manifest caveat | "Survey-based: small groups fluctuate; read CV and CI." | Matches the Data view; nothing stronger is promised |

Share of published 25+ cells (both sexes combined, all years) by class, so the reader can see how much of each line is uncertain:

| Status | a | b | c | d | c or d |
|--------|---|---|---|---|--------|
| never_married | 185 | 73 | 26 | 28 | 54 of 312 (17%) |
| married | 284 | 28 | 0 | 0 | 0 of 312 (0%) |
| civil_partnered | 0 | 0 | 7 | 197 | 204 of 204 (100%) |
| divorced | 156 | 69 | 68 | 19 | 87 of 312 (28%) |
| widowed | 95 | 92 | 47 | 59 | 106 of 293 (36%) |

**Result: warn.** The manifest asks readers to read CV and CI, and the Data view lets them. But the chart itself draws civil-partnership and widowed shares without any sign that most of the cells behind them are class c or d, and the Notes never explain the letters. The manifest promises no more than "read CV and CI", so I treat this as a P2 for the owner, not a defect against the manifest.

## 8. Summary

- Blockers: none for the data. The cloud rows equal the pinned ONS file cell for cell.
- Fix, owner People (Households): the sentence at `households-partnerships.tsx:234` and the comment at `households-model.ts:920-924` state a size that part B contradicts. Suggested wording from the evidence: each withheld cell is a few thousand people at most, but several can be withheld in one year; together they move a share by up to about 0.05 points (0.031 exactly known, 0.044 upper bound), which can change the printed one-decimal figure in some years. I made no edit.
- Optional, owner People: add a one-line note on what quality classes c and d mean, or mark class c/d in the chart foot.
- Not tested: the page was not rendered; the share rule is a Python copy of the TypeScript, and the two should be re-compared if `categoryShares` changes.

