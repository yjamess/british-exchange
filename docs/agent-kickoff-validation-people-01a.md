# Kickoff — Validation – People PE-G2-01A

**Work plan:** PE-G2-01A  
**Opened:** 2026-11-18 – **Closed:** 2026-11-18 — **PASS** (29/0/0)  
**Owner:** Validation – **Paths:** `src/validation/`, `data/qa/` (read-only on People data)  
**Report:** `data/qa/qa_report_validation_people_g2_01a_2026-11-18.md`  
**Re-run:** `uv run python -m validation.qa_people_g2_01a_2026_11_18`

## Packages

1. `data/people/uk-population-estimate/`
2. `data/people/population-by-uk-nation/`
3. `data/people/subnational-population-estimate/` (notes/vintage tags; same MYE2/MYEB pins)

People self-check: `data/qa/qa_report_people_g2_01a_population_2026-11-18.md`

## Do

- Recompute sample values from raw vs curated
- Confirm G1 notes dims and LAD25 gap honesty
- Confirm Regions no longer owns nation population ingest
- File `data/qa/` report; do not rewrite People curated files

## Do not

- Mark Ready in Notion without Orchestrator
- Edit `src/people/` to “fix” numbers
- Approve LAD25 joins for Barnsley/Sheffield
