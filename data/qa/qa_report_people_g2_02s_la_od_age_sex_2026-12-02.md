# QA report — PE-G2-02S detailed LA×LA by sex and age (2026-12-02)

Pack: `people.internal-migration-la-od-age-sex` · raw: `data/people/internal-migration-la-od-age-sex/raw/2026-12-02/detailedestimates2025on2023las.xlsx`

**Result:** 7 pass / 1 warn / 0 fail

| Check | Item | Result | Detail |
| --- | --- | --- | --- |
| V1 | Pinned workbook checksum | pass | 4376539cf159d354… |
| V2 | Pack counts | pass | places=320 flows=791074 sexes=['F', 'M'] bands=19 |
| V3 | Total persons vs raw workbook | pass | pack=4,052,242.86 raw=4,052,250.00 diff=-7.14 (tolerance ±3,955) |
| V4 | Pairs agree with all-age T2 (sex and age summed) | pass | pairs compared=102,080; worst diff 0.54 (rounding); pairs over 0.5 = 317; outside ±1 = 0 |
| V4b | Scotland ↔ Northern Ireland pairs (scope) | warn | N92000002→S92000003 T2=1,880 (absent from detail); S92000003→N92000002 T2=1,495 (absent from detail) |
| V5 | Spot Manchester → Birmingham (all ages) | pass | got 934.28, expected 934 |
| V6 | No within-LA flows | pass | within-LA flows=0 |
| V7 | Both sexes present, similar totals | pass | F=2,114,805 M=1,937,438 ratio F/M=1.092 |
