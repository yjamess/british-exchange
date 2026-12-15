# Independent QA — People Domain 06 Education Wave A (PE-G2-06A-QA)

**Date:** 2026-12-15  
**Role:** Validation (read-only)  
**Branch audited:** `cursor/education-wave-a-ingest-dda0`  
**Inputs:** eight `data/people/<id>/` pins; [handover-people-06-education.md](../../docs/handover-people-06-education.md) statistical contract; ingest review headlines in `docs/work-plan.md`; live DfE EES HTML + `api.education.gov.uk/statistics/v1`.  
**Not done:** cloud load; Notion Ready flips; edits to People curated data or connectors.

Validation did not import `people.connectors.*` for numerical checks. Raw pins were hashed with `hashlib.sha256`, curated CSVs were reconciled cell-by-cell from those pins, and sample headlines were checked against live release pages and (where practical) live API CSV bytes.

---

## Scope

| # | Indicator | Curated rows | Raw pin |
| ---: | --- | ---: | --- |
| 1 | `school-pupils-headcount-england` | 88 | `raw/2026-12-15/school_pupils_headcount_national.csv` |
| 2 | `school-fsm-eligibility-england` | 77 | `raw/2026-12-15/pupil_fsm_eligibility_v1.0.csv` |
| 3 | `pupil-absence-overall-england` | 40 | `raw/2026-12-15/absence_autumn_spring_geographic.csv` (shared) |
| 4 | `pupil-persistent-absence-england` | 40 | same absence file |
| 5 | `ks2-expected-standard-rwm-england` | 8 | `raw/2026-12-15/ks2_rwm_combinations_v3.0.csv` |
| 6 | `gcse-grade-4-english-maths` (re-pin) | 8 | `raw/2026-12-15/ks4_national_characteristics_v2.0.1.csv` (shared) |
| 7 | `ks4-attainment-8-england` | 8 | same KS4 file |
| 8 | `ks4-sustained-destinations-england` | 60 | `raw/2026-12-15/ks4_destinations_national.csv` (API query extract) |

---

## Summary table

| Indicator | Recommendation | Blockers |
| --- | --- | --- |
| `school-pupils-headcount-england` | **Ready with caveats** | None for data; cloud load still required before production Ready |
| `school-fsm-eligibility-england` | **Ready with caveats** | None for data; honesty note vs headcount Total (independents) |
| `pupil-absence-overall-england` | **Ready with caveats** | None for data; autumn+spring only (not full year) |
| `pupil-persistent-absence-england` | **Ready with caveats** | Same coverage caveat as overall absence |
| `ks2-expected-standard-rwm-england` | **Ready with caveats** | None for data; file value 63.47 vs release headline 63% |
| `gcse-grade-4-english-maths` | **Ready with caveats** | None for data; 2025/26 provisional; exam-disruption years noted |
| `ks4-attainment-8-england` | **Ready with caveats** | None for data; 2025/26 provisional; Progress 8 correctly omitted |
| `ks4-sustained-destinations-england` | **Not Ready** | Latest cohort (`2023/24` leavers) is **Provisional** in the publisher CSV but curated as `final` |

**Counts across the checks table below:** **pass 28 · warn 5 · fail 1** (plus headline/method rows folded into those).

---

## Checks

| ID | Check | Result | Notes |
| --- | --- | --- | --- |
| C1 | Raw SHA-256 vs every manifest `raw_evidence` entry | **pass** | All eight pins match. Shared absence file `41ac4dc6…af9680`; shared KS4 file `50c883f7…afa6b2`; KS2 `af0d8b9d…bc74f49`; FSM `db5a3ec5…114af36`; pupils `95f2e418…1af3fbc`; destinations extract `1ac2731e…010630e4a`. |
| C2 | Live API CSV byte identity (where full CSV is the pin) | **pass** | Live KS4 v2.0.1, KS2 combinations v3.0, FSM v1.0, and absence catalogue CSV each byte-match the pin. Destinations pin is a national **query extract** (not the ~746 MB full CSV) — value-checked instead (C16). |
| C3 | England only (`E92000001`); no UK sum | **pass** | Every curated geography is `E92000001` / England. No GB/UK codes; phase rates not summed into a fake national total beyond publisher Total rows. |
| C4 | Academic-year periods (`YYYY-09-01` → next `08-31`) | **pass** | All curated rows use academic-year bounds. Destinations `period_*` = KS4 leaver year; `followed_in` note = activity year. |
| C5 | Units labelled and not mixed | **pass** | Pupils = `pupils`; FSM / destinations = `% of pupils`; overall absence = `% of sessions`; persistent = `% of enrolments`; KS2 / GCSE = `% of pupils…`; Attainment 8 = `Attainment 8 points`. |
| C6 | Duplicate observation keys | **pass** | Zero duplicates on `(period_start, geography_code, notes)` for all eight series. Row counts match ingest claim 88 / 77 / 40 / 40 / 8 / 8 / 8 / 60. |
| C7 | Headline — pupils Total 2025/26 = 8,920,227 | **pass** | Curated Total `8920227.0`; phase sum = Total; live EES page: “Count of pupils of all ages **8,920,227**”. |
| C8 | Headline — FSM All pupils Total = 26.5% | **pass** | Curated / raw `26.4952322806823` → rounds to **26.5**; live page “**26.5%** of pupils are eligible…”. Independent schools absent from FSM phases (correct). |
| C9 | Headcount Total vs FSM denominator honesty | **warn** | 2025/26 pupils Total − FSM implied denominator = **560,255** = Independent school headcount exactly. Manifests already caveat this. UI must not chart Total headcount beside FSM % without the note. |
| C10 | Absence = autumn+spring, not silent full-year | **pass** | Raw `time_identifier` = `Autumn and spring term` only; every curated note has `coverage=autumn_and_spring`; manifests point at the 15 Oct 2026 autumn-and-spring release; full-year API file not spliced. Live page: overall **6.60%**, persistent **17.50%** “in autumn and spring 2025/26”. Curated Total `6.59777` / `17.49826`. |
| C11 | Absence `frequency: annual` field vs term coverage | **warn** | Manifest `frequency` says `annual` while the pin is two-term. Definition, caveats, `update_cadence`, and notes are clear. Prefer `frequency` wording that does not read as full academic year when the explorer shell is built. |
| C12 | 2019/20 absence gap stored as missing | **pass** | Four missing rows (Total + three phases) for `2019-09-01`; raw file has no `201920` period. |
| C13 | KS2 uses revised combinations; not provisional headlines | **pass** | Pin versions are only `Final` / `Revised` (no Provisional). 2025/26 = `63.47` / `edition=Revised` / `observation_status=final`. Live headlines API file still has Provisional `pt_rwm_exp=63.3` and was **not** used. Live revised page headline **63%**; table shows **63.470%**. |
| C14 | GCSE / Attainment 8 status mapping + headlines | **pass** | 2025/26 Provisional → `provisional` (`64.8`, `46.2`); Revised/Final history → `final`. Live KS4 CSV byte-identical; sample row engmath_94 **64.8**, Attainment 8 **46.2**, Progress 8 **z**. Live page confirms Attainment 8 **46.2** and provisional release; Progress 8 “not possible” for 2024/25–2025/26. Grade 4+ is in the characteristics file (not the HTML headline strip, which leads on grade 5+). |
| C15 | Progress 8 not present | **pass** | No Progress 8 indicator directory; no progress fields in any curated CSV; KS4 connector documents columns not read. |
| C16 | Destinations national linked measure + cohort year | **pass** (numbers) / see **C17** | Pin and curated: state-funded mainstream; four headline destinations; 2023/24 leavers followed in 2024/25; combined rate **91.3%** (`cohort_count=614917`, `sustained_pupil_count=561649`). Live EES page matches. Live full CSV Total/Total row matches the same figures. Components 86.2 + 3.0 + 2.1 = 91.3. |
| C17 | Destinations `observation_status` vs publisher edition | **fail** | Live full CSV marks **202324** mainstream totals as **`Provisional`**; earlier years **`Revised`**. Connector hardcodes `observation_status="final"` and `edition=final` for every row (`ks4_sustained_destinations_england.py`). Query extract pin has no `version` column, so the wrong status is baked into curated. Same contract that GCSE re-pin fixed. |
| C18 | Exam-disruption / cancelled-assessment honesty | **pass** | GCSE/A8 2019/20–2020/21 carry `award=centre_or_teacher_assessed` with status final (Revised editions). KS2 2019/20–2020/21 stored missing with `gap=ks2_assessments_cancelled`. |
| C19 | Manifest caveats vs statistical contract | **warn** | Wave A caveats cover England≠UK, units, provisional KS4, autumn+spring absence, destinations linked cohort, Progress 8 omission, FSM≠headcount universe. Destinations status (C17) is the outstanding contract breach. |
| C20 | Cloud / Ready claim | **warn** | Status notes correctly say not Ready / not cloud-loaded. Validation does not promote Ready. |

---

## Headline verification (ingest claims)

| Claim | Result | Evidence |
| --- | --- | --- |
| pupils 8,920,227 | match | curated + EES page |
| FSM 26.5% | match | curated rounds to 26.5; EES page |
| autumn+spring absence 6.60%; persistent 17.50% | match | curated 6.59777 / 17.49826; EES page |
| KS2 revised RWM 63.47 (headline ~63%) | match | curated 63.47 final; page 63% / table 63.470% |
| GCSE grade 4+ 64.8 provisional | match | curated + live API CSV |
| Attainment 8 46.2 provisional | match | curated + live API CSV + EES page |
| KS4 sustained destination 91.3% (2023/24 mainstream) | match (value) | curated + pin + live CSV + EES page; **status wrong** (C17) |

---

## Summary

Seven of eight Wave A indicators pass numerical and geography/unit checks against pinned raw files and live DfE sources. GCSE status mapping is corrected on re-pin. KS2 correctly prefers the 10 Dec 2026 revised file over the provisional headlines series. Absence is explicitly autumn+spring. Progress 8 is absent. The single **blocker** is destinations edition status: provisional 2023/24 leavers are stored as final.

---

## Blockers

1. **`ks4-sustained-destinations-england` status mapping (C17)** — People must map publisher `Provisional` → `observation_status=provisional` (and keep `Revised`/`Final` → `final`), then rebuild curated + manifest notes/edition tags. Include `version` in the query extract or join it from the full CSV so the pin is auditable.

---

## Recommended fixes (People)

1. **Destinations (required before Ready):** Fix `parse_destinations` / fetch path so edition drives status; re-emit curated; update caveats to say latest cohort is provisional. Do not mark Ready until re-QA of C17.
2. **Absence frequency label (optional polish):** Change manifest `frequency` from bare `annual` to wording that reflects autumn-and-spring coverage (notes already correct).
3. **Explorer honesty (G3, not ingest):** When Pupils + FSM share a view, surface the independent-schools universe difference already in the manifests.
4. **Orchestrator:** Cloud load only after destinations fix + owner yes; do not treat this QA as cloud-complete.

---

## Per-indicator Ready recommendation

| Indicator | Ready? |
| --- | --- |
| `school-pupils-headcount-england` | Ready with caveats (after cloud load) |
| `school-fsm-eligibility-england` | Ready with caveats (after cloud load) |
| `pupil-absence-overall-england` | Ready with caveats (autumn+spring; after cloud load) |
| `pupil-persistent-absence-england` | Ready with caveats (autumn+spring; after cloud load) |
| `ks2-expected-standard-rwm-england` | Ready with caveats (after cloud load) |
| `gcse-grade-4-english-maths` | Ready with caveats (provisional 2025/26; after cloud load) |
| `ks4-attainment-8-england` | Ready with caveats (provisional 2025/26; after cloud load) |
| `ks4-sustained-destinations-england` | **Not Ready** until C17 fixed and spot-rechecked |
