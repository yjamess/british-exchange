# Kickoff — People – Migration by nationality (PE-G2-02O–R)

**Domain:** [02 · Migration & Mobility](https://app.notion.com/p/41c654717685819d9a5edefd4ff31f8d)
**Opened:** 2026-12-01 · **Owner:** People – **Paths:** `src/people/`, `data/people/`
**Design (UI, Orchestrator):** [design-people-migration-nationality.md](design-people-migration-nationality.md)
**Handover to write:** `docs/handover-people-02-nationality.md`
**Flow:** People → Validation → Orchestrator. Nothing is Ready for UI until it loads from Supabase with no local file (AGENTS.md › Cloud completeness).

---

## Corrections to the data brief (Orchestrator decisions)

1. **Census needs a new download, not "no new download".** Release 360 is `TS004`: 14 broad groups (UK, EU countries, Africa, Middle East and Asia, …). It has **no India, Poland or Pakistan rows**. Named countries are in **`TS012` — Country of birth (detailed)**, 84 categories, England and Wales, Nomis bulk `census2021-ts012.zip` ([Nomis](https://www.nomisweb.co.uk/datasets/c2021ts012)). Ingest it as a **new indicator** `census-country-of-birth-detailed` (country / region / LA levels as published). Do not overwrite release 360. TS012 names only about 30 countries; the rest sit in regional "Other …" groups. The crosswalk must record "not named in TS012" rather than guess a group.
2. **One indicator per unit.** `home-office-grants-by-nationality` would mix "grants" and "claims". Split: `home-office-visas-by-nationality` (unit: grants) now; `home-office-asylum-claims-by-nationality` (unit: claims) only if the owner wants it, as a separate indicator.
3. **Visas only first (owner confirmed).** Asylum claims by nationality is a later, separate indicator. Visas pair with LTIM arrivals and feed both the Visas and asylum › By nationality breakdown and the Three counts grants panel. When asylum lands, the UI adds one option to the same menu.
4. **Pre-compute periods.** Like the existing Home Office series, write `period_type=year_ending|calendar` rows so the UI never sums quarters.
5. **Survey intervals as bounds.** Table 2.02 gives ± intervals. Convert to `bound=lower|upper` rows (as `ltim-migration-uncertainty` does) so the chart band works. Record the derivation in the manifest. Never fabricate an interval where the table publishes none.

---

## Tasks

| Id | Indicator | Source | Rows (approx.) |
| --- | --- | --- | --- |
| **PE-G2-02O** | `ltim-migration-by-nationality` | Pinned `nov2026publicationspreadsheetfinal.xlsx`, sheets 3a–3f | a few hundred |
| **PE-G2-02P** | `home-office-visas-by-nationality` | Immigration system statistics YE Sep 2026, entry clearance visas granted by nationality × route × quarter (`Vis_D02`); pin exact file | top N + "all other", or full set — **People proposes, Orchestrator approves on row count** |
| **PE-G2-02Q** | `census-country-of-birth-detailed` + crosswalk | `TS012` (Nomis bulk) + the names from O and P | ~84 categories × places |
| **PE-G2-02R** | `ltim-historical-country-of-residence` | ONS LTIM Table 2.02 (discontinued after 2019) | by country group × flow × year |

Order: **O → P and Q (Q needs the names from O and P) → R.**

### Observation dims (UI contract, `notes` as `key=value;`)

| Indicator | Required keys |
| --- | --- |
| O | `nationality` (as published), `nationality_group=non_eu_plus\|eu_plus_visa\|eu_settled`, `iso3` (blank if none), `flow=immigration\|emigration`, `reason=all\|work\|study\|other` (only where the table publishes it; EU settled: `all` only), `rank_ye_jun_2026` (1–10), `source_table=3a…3f`, `period_type=year_ending` |
| P | `nationality`, `iso3`, `route`, `period_type=year_ending\|calendar`, `event=visa_grant` |
| Q | `kind=<country label as published>`, `iso3`, `geo_level`, `measure_type=stock`, `boundary_version=census2021` |
| R | `country_group`, `flow`, `bound=value\|lower\|upper`, `status=discontinued`, `method_break=2019` |

Keep every published period, including the latest provisional (`observation_status=provisional`, YE Jun 2026 P). Earlier years show the same ten nationalities, chosen by the YE Jun 2026 ranking; **do not re-rank per year.**

### Crosswalk (reference table, not an indicator)

CSV at `data/people/reference/nationality_crosswalk.csv`. Columns: `source` (`ltim`/`home_office`), `source_name` (as published, e.g. "Indian"), `country_name` (e.g. India), `iso3`, `census_ts012_label` (blank if not named), `same_name_different_measure` (always `true`), `note`. Only names present in **both** lists get a census row. It is a name match, **not a statistical link**. The Orchestrator adds the Postgres table (with RLS enabled, no public policies) once the CSV exists; do not create migrations.

---

## Must hold

- Net by nationality is not published: do not derive it. Immigration and emigration stay separate.
- The three groups (non-EU+, EU+ visa, EU settled) are separate tables with separate scales: do not merge them.
- Units: `people` (ONS), `grants` (Home Office), `residents` (Census). Never call visas "people".
- Table 2.02 is **not** joined to the admin-based LTIM. Check the archived file against the old bulletin and confirm the start year when pinning.
- Census coverage label stays "England and Wales 2021".
- Raw evidence with checksum + timestamps for every pin; reproducible connectors under `src/people/connectors/`; load via `DATABASE_URL`. `--via-rest` now needs `SUPABASE_SERVICE_ROLE_KEY` (RLS is on).

## Do not

Edit Economy / Housing / Energy trees; touch `web/` (Orchestrator); mark Ready; skip Validation; overwrite releases 359 or 360.

## Validation asks (each task)

Headlines vs the official release; the ten fixed at the YE Jun 2026 ranking and each ≤ its group total; no duplicate keys; units correct; every `iso3` valid; crosswalk matches spot-checked by hand (India/Indian, Poland/Polish, China/Chinese, plus one that should **not** match).

## Exit

People files the handover with source URLs, retrieval date, entrypoints, output paths, checksums → registry → Validation → Orchestrator unlocks the matching UI slice in the design doc.
