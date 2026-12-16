# QA report — PE-G2-02T Home Office asylum claims by nationality (YE Sep 2026)

Indicator: `home-office-asylum-claims-by-nationality` · raw: `data/people/home-office-asylum-claims-by-nationality/raw/2026-12-02/asylum-claims-datasets-sep-2026.xlsx`

**Result:** 8 pass / 0 warn / 0 fail

| Check | Item | Result | Detail |
| --- | --- | --- | --- |
| V1 | Pinned workbook checksum | pass | 0e691e88958be1b4… |
| V2 | Quarter totals = published pivot (8 quarters) | pass | all 8 match |
| V3 | YE Sep 2026 = headline 73,589 | pass | sum of four quarters 73,589 vs headline 73,589 |
| V5 | No zero/negative values; no duplicate nationality x period | pass | rows=3,976 duplicates=0 non-positive=0 |
| V4 | Curated = independent recomputation (every nationality x period) | pass | expected=3,976 curated=3,976 differ=0 extra=0 |
| V6 | Calendar 2025 = sum of quarters (curated periods) | pass | every nationality |
| V7 | Calendar 2025 total = published 2025 quarters | pass | curated 101,911 vs pivot 101,911 |
| V8 | Every nationality mapped to a country code, or a named non-country | pass | 204 nationalities; unmapped: none |
