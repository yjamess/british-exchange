# Kickoff — Validation – People PE-G2-02A LTIM ledger

**Work plan:** PE-G2-02A  
**Opened:** 2026-12-01  
**Owner:** Validation – **Paths:** `src/validation/`, `data/qa/`  
**Do not edit:** `src/people/` curated values (escalate fixes to People)

**Blocked until** People hands off raw + curated + checksums for:

- `long-term-international-immigration`
- `long-term-international-emigration`
- `long-term-international-net-migration`

Handover research: [handover-people-02-migration.md](handover-people-02-migration.md)

---

## Goal

Independent numerical and methodological QA vs ONS LTIM provisional YE June 2026 (Nov 2026 publication).

## Required checks

| ID | Check |
| --- | --- |
| V1 | Raw checksum matches manifest `raw_evidence` |
| V2 | YE Jun 26 All nationalities (rounded): immigration **738000**, emigration **661000**, net **77000** |
| V3 | P/R flags → observation_status / notes consistent |
| V4 | Geography only UK `K02000001` for these pins |
| V5 | No Home Office / census rows in LTIM indicator ids |
| V6 | Document rounded imm − emi vs rounded net mismatch (expected) |
| V7 | Related indicator ids cross-linked; source_version = Nov 2026 YE Jun 2026 |
| V8 | Period bounds: YE periods map to correct ISO start/end |

## Output

`data/qa/qa_report_people_g2_02a_ltim_YYYY-MM-DD.md` — Pass / Warn / Fail table.  
Optional script: `src/validation/qa_people_g2_02a_ltim_2026_12_01.py`

## Exit

Orchestrator reviews → Ready + `load_ready --via-rest` only on pass (warns OK if documented).
