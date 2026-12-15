# Independent QA re-check — People Domain 06 Education Wave A (C17 only)

**Date:** 2026-12-15  
**Role:** Validation (read-only)  
**Branch audited:** `cursor/destinations-provisional-status-8d52`  
**Prior report:** [people-06-education-wave-a.md](people-06-education-wave-a.md) (C17 **fail**)  
**Fix claimed:** People PE-G2-06A-FIX — Provisional→`provisional`; `version` on pin; curated rebuilt; SHA `d63b9f56…250e1b8a`  
**Scope:** `ks4-sustained-destinations-england` only (+ optional absence `frequency` polish, warn/pass).  
**Not done:** re-audit of the other seven Wave A indicators; cloud load; Notion Ready flips; edits to People data or connectors.

Validation hashed the destinations pin with `hashlib.sha256`, reconciled curated rows to the pin, and checked observation_status / edition mapping. No connector import; no People data edits.

---

## Summary

| Check | Result |
| --- | --- |
| C17 (destinations edition → status) | **pass** (was fail) |
| Destinations Ready recommendation | **Ready with caveats** (after cloud load) |
| Optional absence frequency polish (prior C11) | **pass** |
| Remaining blockers for production Ready | Cloud load + owner yes only (C17 cleared) |

---

## Checks

| ID | Check | Result | Notes |
| --- | --- | --- | --- |
| R1 | Manifest `raw_evidence` SHA-256 matches pin file | **pass** | Pin `raw/2026-12-15/ks4_destinations_national.csv` = `d63b9f56dc1cd8a949d87fc1b9657dbbab56269fcb676447b59d7e3b250e1b8a` — byte-identical to manifest. Matches People claim `d63b9f56…250e1b8a`. |
| R2 | Pin carries publisher `version` | **pass** | Extract columns include `version`. Counts: Provisional **4**, Revised **56** (one edition per destination × year). |
| R3 | 2023/24 mainstream — all four series `observation_status=provisional` and `edition=Provisional` | **pass** | Period `2023-09-01`→`2024-08-31` (KS4 leavers 2023/24, followed 2024/25). Four series: overall / education / apprenticeship / employment. Each has `observation_status=provisional`, `notes` `edition=Provisional`, and `source_version` `edition=Provisional`. Pin versions for `2023/2024` are all `Provisional`. |
| R4 | Earlier Revised cohorts remain `final` | **pass** | 56 non-2023/24 rows: all `observation_status=final`, `edition=Revised` in notes; pin versions Revised. No Provisional bleed into history. |
| R5 | Headline overall sustained destination still **91.3%** | **pass** | Overall series value `91.3`; `cohort_count=614917`, `sustained_pupil_count=561649`. Components 86.2 + 3.0 + 2.1 = 91.3. Pin matches (apprenticeship pin cell `3` ≡ curated `3.0`). |
| R6 | Curated row count still **60** | **pass** | 15 academic years × 4 destination series. Pin also 60 rows. |
| R7 | England / unit honesty (spot) | **pass** | All `E92000001` / England; unit `% of pupils`; state-funded mainstream in notes. |
| R8 | Absence manifests `frequency` mentions autumn and spring (optional polish) | **pass** | Both `pupil-absence-overall-england` and `pupil-persistent-absence-england`: `frequency: annual (autumn and spring terms)`. Prior C11 warn cleared as polish. |

---

## C17 verdict

**Previously fail** — connector hardcoded `final` / `edition=final` while the publisher marked 2023/24 as Provisional.

**Now pass** — publisher `version` is on the national extract; curated maps Provisional→`provisional` and Revised→`final` with matching `edition=` tags in `notes` / `source_version`. Manifest caveats and revision notes state the latest cohort is Provisional.

---

## Ready recommendation

| Indicator | Ready? |
| --- | --- |
| `ks4-sustained-destinations-england` | **Ready with caveats** — pending Orchestrator cloud load and owner yes. Caveats unchanged in substance: England / state-funded mainstream / linked cohort / period = leaver year; latest cohort Provisional (now correctly stored). |

The other seven Wave A indicators are **not** re-audited here; their prior recommendations in [people-06-education-wave-a.md](people-06-education-wave-a.md) still stand.

---

## Blockers

1. **Cloud load** — series not loaded to Supabase; production Ready still waits on Orchestrator + owner yes.  
2. **C17 data blocker** — **cleared**. No further People ingest fix required for destinations status mapping.

---

## Recommended next (Orchestrator)

1. Treat destinations C17 as closed.  
2. Cloud-load all eight Wave A Education indicators after owner yes.  
3. Do not flip Notion Ready until cloud serve is verified (no local-file fallback).
