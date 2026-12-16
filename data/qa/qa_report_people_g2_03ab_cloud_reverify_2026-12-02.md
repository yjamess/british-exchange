# QA report — 2026-12-02

**Owner:** Validation (read-only)
**Package:** People PE-G2-03A/03B re-verification (releases 361 and 362) incl. live cloud compare
**Script:** `validation.qa_people_g2_03ab_cloud_reverify_2026_12_02`

## Scope
- People file: `families-and-households + census-household-composition`
- Existing scripts re-run: `qa_people_g2_03a_families_households_2026_12_01`, `qa_people_g2_03b_census_hh_comp_2026_12_01`

## Checks
| ID | Check | Result | Notes |
|----|-------|--------|-------|
| R1 | Re-run existing QA: 03A families-and-households script | pass | 8 pass / 0 warn / 0 fail |
| R2 | Re-run existing QA: 03B census-household-composition script | pass | 8 pass / 0 warn / 0 fail |
| C1a | families-and-households: cloud release id = 361, current, only release, date = manifest | pass | release ids for indicator [361]; is_current True; official_release_date cloud 2026-04-17 vs manifest 2026-04-17; source_version 'Families and households UK 2025 (LFS Q2, Apr 2026)' |
| C1b | families-and-households: cloud row count = curated = 680 | pass | cloud 680; curated CSV 680; expected 680 |
| C1c | families-and-households: every cloud row = curated CSV row (value, status, unit, label) | pass | 680 csv rows matched by (period, geography, notes): missing in cloud 0; extra in cloud 0; value/status mismatches 0 [] |
| C1d | families-and-households: 5 spot values cloud = csv = bulletin | pass | K02000001/all_households/2025: cloud 29,003,000.00 csv 29,003,000.00 bulletin 29,003,000.00; K02000001/one_person/2025: cloud 8,570,000.00 csv 8,570,000.00 bulletin 8,570,000.00; K02000001/one_family/2025: cloud 19,376,000.00 csv 19,376,000.00 bulletin 19,376,000.00; K02000001/all_families/2025: cloud 19,880,000.00 csv 19,880,000.00 bulletin 19,880,000.00; K02000001/average_household_size/2025: cloud 2.36 csv 2.36 bulletin 2.36 |
| C2a | census-household-composition: cloud release id = 362, current, only release, date = manifest | pass | release ids for indicator [362]; is_current True; official_release_date cloud 2022-11-02 vs manifest 2022-11-02; source_version 'Census 2021 TS003 (Nomis bulk)' |
| C2b | census-household-composition: cloud row count = curated = 2744 | pass | cloud 2744; curated CSV 2744; expected 2744 |
| C2c | census-household-composition: every cloud row = curated CSV row (value, status, unit, label) | pass | 2744 csv rows matched by (period, geography, notes): missing in cloud 0; extra in cloud 0; value/status mismatches 0 [] |
| C2d | census-household-composition: 5 spot values cloud = csv = bulletin | pass | K04000001/total/2021: cloud 24,783,199.00 csv 24,783,199.00 bulletin 24,783,199.00; K04000001/one_person/2021: cloud 7,481,788.00 csv 7,481,788.00 bulletin 7,481,788.00; K04000001/single_family/2021: cloud 15,613,018.00 csv 15,613,018.00 bulletin 15,613,018.00; K04000001/other_household/2021: cloud 1,688,393.00 csv 1,688,393.00 bulletin 1,688,393.00; E12000007/total/2021: cloud 3,423,890.00 csv 3,423,890.00 |
| P1 | families-and-households: manifest + raw unchanged since pinned (checksum, file times) | pass | manifest checksum = pinned a89eaa3d7f51…: True; raw file re-hash = pinned: True; manifest last modified 2026-12-01 18:06:25, curated CSV 2026-12-01 18:06:25, both before People's regeneration of the 7 new manifests (2026-12-02 17:23:55); manifest file SHA-256 now dbb7b63d718ea97c54dbabe44132a5bd041aef8512b9393e2862820c182669e7 (baseline for future diffs; a byte-for-byte comparison with the 2026-12-01 file is impossible — data/people is untracked in git and no earlier hash was recorded) |
| P2 | census-household-composition: manifest + raw unchanged since pinned (checksum, file times) | pass | manifest checksum = pinned 86f1a4097a2e…: True; raw file re-hash = pinned: True; manifest last modified 2026-12-01 19:53:44, curated CSV 2026-12-01 19:53:44, both before People's regeneration of the 7 new manifests (2026-12-02 17:23:55); manifest file SHA-256 now 5bc3a40233b743ef9c298eb66cafe6aeb0faee50b1538e757e06b762577b9e29 (baseline for future diffs; a byte-for-byte comparison with the 2026-12-01 file is impossible — data/people is untracked in git and no earlier hash was recorded) |
| C3 | The 7 new indicators are NOT in the cloud yet (nothing loaded outside the agreed process) | pass | cloud releases per new indicator: {'young-adults-living-with-parents': [], 'living-alone-by-age-sex': [], 'families-dependent-children': [], 'marital-status-living-arrangements': [], 'divorces-and-dissolutions': [], 'marriages-england-wales': [], 'census-household-size': []} |

## Summary
- **13 pass / 0 warn / 0 fail**
- Blockers: none
- Ready: recommended (Validation does not mark Ready; Orchestrator decides)
- Caveat: Cloud access is SELECT-only (session read_only); DATABASE_URL never printed. Releases of the seven new 03C–03I indicators are not in the cloud yet (outside this check).
