# Hand-off — PE-G2-02Q Census 2021 country of birth (detailed) + name crosswalk

| Item | Value |
|------|-------|
| Indicator | `census-country-of-birth-detailed` |
| Source | ONS Census 2021, table `TS012` (country of birth, 60 categories), Nomis bulk download |
| URL | https://www.nomisweb.co.uk/output/census/2021/census2021-ts012.zip |
| Released | 2022-12-13 · retrieved 2026-12-01 |
| SHA-256 | `8ab153570ede88607c4c34f2834f57b3ed23737a07cddb670c8575575649296d` |
| Entrypoint | `uv run python -m people.connectors.census_country_of_birth_detailed` |
| Output | `data/people/census-country-of-birth-detailed/` (`manifest.yaml`, `curated/observations.csv`, `raw/`) |
| Crosswalk | `data/people/reference/nationality_crosswalk.csv` (244 rows) |
| Rows | 28,469 · 83 value columns × 343 places (England and Wales, 9 English regions, 331 lower-tier local authorities) |
| Unit | persons (usual residents), stock on Census Day 2021-03-21 |
| QA | `data/qa/qa_report_people_g2_02q_census_birthplace_detailed_2026-12-01.md` — 17 pass / 0 warn / 0 fail |
| Cloud | Postgres release **373** |

## Notes dims
`series=TS012; kind=<unique slug>; birthplace; level; parent; is_leaf=true|false; named_country=true (34 countries only); country; iso3; geo_level; boundary_version=census2021; measure_type=stock; census_day=2021-03-21`

Each `kind` is one API slice: `?category=<kind>` (largest slice is far under the 10,000 limit).

## Findings the UI must respect
- **Parents and children overlap.** The ONS hierarchy is kept (Africa contains North Africa, which contains…). Add only rows with `is_leaf=true`; a parent already contains its children. Parent = sum of children is checked in every place.
- **Country of birth is not nationality.** And it covers England and Wales 2021 only, not the UK.
- **Only 34 countries are named.** The rest sit inside "Other …" groups. Do not imply a missing country has zero people.
- **TS004 and TS012 are different classifications** (12 vs 60 categories) and are perturbed separately. Totals agree to within 13 people per area; Africa differs by 2,383 nationally because TS004 carves out a "British Overseas" group (21,092). Never mix them in one comparison.
- **"Other Europe" appears twice** in the source, so its slug carries the parent name.
- **HKG and SGP have a valid ISO3 but no shape on the 110m map**: listed and ranked, not drawn.
- **Disclosure control:** ONS perturbs each census table independently, so small differences between tables are expected.

## Crosswalk (`nationality_crosswalk.csv`)
Columns: `source, source_name, country_name, iso3, census_ts012_label, same_name_different_measure, note`.
- It is a **name match only**. It records that the LTIM nationality "Indian", the Home Office nationality "India" and the census country of birth "India" share a name. It does **not** say they measure the same thing (`same_name_different_measure` is set).
- Only 17 of 25 LTIM names and 34 of 219 Home Office names match a TS012 country; the rest are left blank, not guessed.
- **In the cloud (2026-12-01, Orchestrator):** table `nationality_crosswalk` (migration 012, RLS on, no policies), loaded with `uv run python -m britain_exchange.nationality_crosswalk` (validates this CSV first), served at `GET /reference/nationality-crosswalk[?source=ltim|home_office]`. The CSV stays the pin: edit it, re-run the loader. Rows with no country (stateless, unspecified) have `iso3` NULL, not an empty string.

## Not done
- Nothing for the crosswalk. Names in the CSV are still a name match only (see above).

## Registry
[Notion row](https://app.notion.com/42965471768581cbb2b9e4432961d92e) — Ready, 2026-12-01; linked in the manifest.
