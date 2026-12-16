# Kickoff — People – Domain 03 Households & Family Life (research audit)

**Sector:** [People & Society](https://app.notion.com/p/40d654717685819e8d4ff7a613402ee3)  
**Domain brief:** [03 · Households & Family Life](https://app.notion.com/p/41c65471768581788408d50cf4aebd20)  
**Work plan:** PE-G1-03  
**Opened:** 2026-12-01  
**Owner:** People – **Paths:** `src/people/`, `data/people/`  
**Must follow:** [people-g1-taxonomy-ownership.md](people-g1-taxonomy-ownership.md)  
**Handover (this task):** `docs/handover-people-03-households.md`

**No Ready from research alone. Claude creative redesign HOLD.** Functional Explorer shell after G2 cloud pins + Validation, copying Population / Migration stage grammar.

---

## Domain question

How are the ways people live together changing?

### Four candidate experiences (Notion — functional first)

| Experience | Job |
| --- | --- |
| The Household Atlas | Where and how household types vary by place (census stocks) |
| Anatomy of a Household | Size, one-person, multi-family composition (survey + census) |
| Family Formation | Marriage / civil partnership / divorce / births as formation events |
| Living Together and Apart | Young adults with parents; lone parents; living alone by age |

---

## Goal

1. Independently verifiable **source inventory** for Domain 03 (ONS Families and households LFS, Census household composition / size, marriages–divorces–births, devolved equivalents): URL, release id/date, licence, geography, frequency, units, survey uncertainty, UK-nation limitations.
2. Inspect Registry and existing connectors first — **Follow** People 01 denominators / TFR; **do not fork** Housing tenure/stock or Economy household finances; Housing already owns `concealed-households` (Follow only).
3. Map each candidate to a **registry row** (Scoping/Sourcing — not Ready from research).
4. Lock interpretation: household ≠ family ≠ person ≠ dwelling; LFS survey ≠ census stock; NI often missing from LFS families series.
5. Sample QA plan against bulletin headlines; functional chart baselines (questions first).
6. Handover: `docs/handover-people-03-households.md`. Update Notion Domain 03 when research closes.

---

## Ingest priority (research order)

1. ONS Families and households UK **2025** main workbook (released 17 Apr 2026) — households, family types, living alone, size
2. Young adults living with parents (same release family)
3. Census 2021 TS003 household composition (E&W Nomis bulk) — Atlas geography
4. Census TS017 household size (already probed) — size distribution stocks
5. Divorces and dissolutions E&W 2024–2025 (released 23 Sep 2026)
6. Marriages and civil partnerships E&W — next publish Dec 2026–Jan 2027 (**blocked until released**)
7. Births / TFR — Follow People 01 `total-fertility-rate-england-wales` where periods align
8. Concealed families — Follow Housing `concealed-households` (do not re-ingest)

---

## Do not

- Edit Economy / Housing / Energy trees or Regions geometry packs.
- Mark Ready or skip Validation.
- Build Claude creative redesign (HOLD); functional shell only after G2.
- Equate household counts with dwelling stock or tenure; stitch LFS + census into one false continuous series.
- Invent joint household × income × tenure profiles without published cross-tabs.
- Re-ingest concealed families or TFR owned elsewhere.

---

## Exit

Orchestrator reviews handover → opens PE-G2-03* ingest for first-priority pins → Validation after raw+curated+checksums → owner visual review before any Claude presentation brief.
