# Health glossary seed (People Domain 04) – 2 December 2026

Owner: Health orchestrator. Task: GLOSS-04-PEOPLE-HEALTH (`docs/work-plan.md`).
Status: **draft, not yet in the registry.** These rows are added to `data/glossary/terms.yaml` only when the Wave A series are cloud Ready and a Health view uses them. Until then they live here, so the contested `terms.yaml` (Households also edits it) is not touched.

## Scope

Wave A only: life expectancy, healthy life expectancy, deaths registered in England and Wales, and healthy life expectancy by deprivation. Later waves add their own seed sections (cause of death, suicide, GP-register prevalence, Census disability, behaviours).

## Rules applied

- One sentence, 240 characters or fewer, written for a reader with no statistics background. Detail goes in `note`.
- No cause stated: a definition says what is counted, never why a gap exists.
- Sector `people-society`; group `health`. Reuse rather than duplicate: `ons`, `provisional`, `median`, `confidence-interval` (95% interval), `census-2021` already exist and are not repeated.
- `source_url` only where the page was opened and returned HTTP 200 on 2026-12-02; otherwise left empty and flagged below.
- Acronyms get a row; the definition is never written into JSX.
- Slugs are unique across the whole file: checked against `terms.yaml` on 2026-12-02 (216 rows).

## Rows (paste into `terms.yaml` under `terms:` at the point Wave A is Ready)

```yaml
  - slug: period-life-expectancy
    short: "Period life expectancy"
    full_name: "Period life expectancy"
    definition: "The average years a person of a given age would live if today's death rates stayed the same for life. It is not a forecast of how long people alive now will actually live."
    note: "Different from cohort life expectancy, which follows a real birth year and uses projected future death rates. Never place the two on one line."
    sector: people-society
    group: health
    seen_on: "Life and health"
    related_indicator_ids: [life-expectancy-nations-ages, life-expectancy-at-birth]
    source_url: "https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/lifeexpectancies/datasets/periodexpectationoflifeexbysingleyearofage/current"

  - slug: healthy-life-expectancy
    short: "Healthy life expectancy"
    full_name: "Healthy life expectancy (HLE)"
    definition: "The average years a person would live in good health if current death rates and self-reported health stayed the same. It rests on survey answers, so it is an estimate."
    note: "ONS label: Official statistics in development. The method changed in December 2024, so earlier releases and the Northern Ireland Department of Health series are not comparable."
    sector: people-society
    group: health
    seen_on: "Life and health"
    related_indicator_ids: [healthy-life-expectancy-uk, hle-by-deprivation-ew]
    source_url: "https://www.ons.gov.uk/peoplepopulationandcommunity/healthandsocialcare/healthandlifeexpectancies/datasets/healthstatelifeexpectancyallagesuk/current"

  - slug: years-in-poor-health
    short: "Years in poor health"
    full_name: "Years in poor health (derived)"
    definition: "Life expectancy minus healthy life expectancy, for the same group and period. Exchange works it out; ONS does not publish it."
    note: "No interval is shown: subtracting two intervals would give a false range."
    sector: people-society
    group: health
    seen_on: "Life and health"
    related_indicator_ids: [life-expectancy-nations-ages, healthy-life-expectancy-uk]
    source_url: ""

  - slug: deprivation-decile
    short: "Deprivation decile"
    full_name: "Deprivation decile"
    definition: "One of ten equal groups of small areas ranked by deprivation, decile 1 being the most deprived tenth. Wales uses quintiles, which are five groups."
    note: "It ranks areas, not people: a person in a deprived area may not be deprived themselves."
    sector: people-society
    group: health
    seen_on: "Gaps"
    related_indicator_ids: [hle-by-deprivation-ew]
    source_url: ""

  - slug: imd
    short: "IMD"
    full_name: "Index of Multiple Deprivation"
    definition: "England's official ranking of small areas by relative deprivation, combining income, work, health, education, crime, housing and living environment. It ranks areas; it measures no one person."
    note: "Published for 2010, 2015, 2019 and 2025. The ONS series mixes vintages across periods, so the index year behind each period is stated."
    sector: people-society
    group: health
    seen_on: "Gaps"
    related_indicator_ids: [hle-by-deprivation-ew]
    source_url: ""

  - slug: wimd
    short: "WIMD"
    full_name: "Welsh Index of Multiple Deprivation"
    definition: "Wales's own ranking of small areas by relative deprivation. It is built differently from England's IMD, so England's deciles and Wales's quintiles cannot be compared."
    sector: people-society
    group: health
    seen_on: "Gaps"
    related_indicator_ids: [hle-by-deprivation-ew]
    source_url: ""

  - slug: slope-index-of-inequality
    short: "SII"
    full_name: "Slope index of inequality"
    definition: "The gap in years between the most and least deprived areas, estimated from a line fitted across every deprivation group rather than only the two ends."
    note: "Published with a 95% interval. Exchange shows the published figure and does not recalculate it."
    sector: people-society
    group: health
    seen_on: "Gaps"
    related_indicator_ids: [hle-by-deprivation-ew]
    source_url: ""

  - slug: age-standardised-rate
    short: "Age-standardised rate"
    full_name: "Age-standardised mortality rate"
    definition: "A death rate adjusted to one fixed age profile, so places and years with different ages can be compared fairly. It is not the share of people who die."
    sector: people-society
    group: health
    seen_on: "Deaths"
    related_indicator_ids: [deaths-registered-ew]
    source_url: ""

  - slug: esp-2013
    short: "ESP 2013"
    full_name: "European Standard Population 2013"
    definition: "The fixed age profile used to standardise death rates here. Rates standardised to a different standard population cannot be compared with these."
    sector: people-society
    group: health
    seen_on: "Deaths"
    related_indicator_ids: [deaths-registered-ew]
    source_url: ""

  - slug: deaths-registered
    short: "Deaths registered"
    full_name: "Deaths registered (by registration date)"
    definition: "Deaths counted in the year they were registered, not the year they happened. The two can differ, most around the turn of the year and after delays such as inquests."
    note: "England and Wales combined include deaths of non-residents; England and Wales separately do not, so the parts do not add up to the total."
    sector: people-society
    group: health
    seen_on: "Deaths"
    related_indicator_ids: [deaths-registered-ew]
    source_url: "https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/deaths/datasets/deathsregisteredinenglandandwalesseriesdrreferencetables"

  - slug: icd-10
    short: "ICD-10"
    full_name: "International Classification of Diseases, 10th revision"
    definition: "The World Health Organisation's code list for recording causes of death. A change in how coders apply it can move counts between causes without any change in deaths."
    sector: people-society
    group: health
    seen_on: "Deaths"
    related_indicator_ids: [deaths-registered-ew]
    source_url: ""

  - slug: official-statistics-in-development
    short: "In development"
    full_name: "Official statistics in development"
    definition: "A label for new or changing official statistics still being tested with users. They may be revised or stopped, so read them with care."
    sector: people-society
    group: health
    seen_on: "Life and health, Gaps"
    related_indicator_ids: [healthy-life-expectancy-uk, hle-by-deprivation-ew]
    source_url: ""
```

## Proposed Notes-foot lists (provisional until the explorer tabs are fixed)

Three per view at most, each a term the Notes actually use. Add to `PEOPLE_TERMS.health` in `web/src/brand/people/terms.ts` (new key; do not reorder other domains).

| View | Terms |
| --- | --- |
| Life and health | `period-life-expectancy`, `healthy-life-expectancy`, `years-in-poor-health` |
| Deaths | `deaths-registered`, `age-standardised-rate`, `icd-10` |
| Gaps | `deprivation-decile`, `slope-index-of-inequality`, `imd` |
| Data | `confidence-interval`, `official-statistics-in-development`, `provisional` |

`wimd`, `esp-2013`, and the rest still appear in the Reference band Definitions through the Reference builder; they need no slot in a Notes list.

## Open points

- **Source URLs left empty** (IMD, WIMD, SII, age standardisation, ESP 2013, ICD-10, derived rows): the publisher pages were not opened this session. Verify and fill at load time. Do not invent them.
- **Wording to confirm against ONS methodology** before publishing: the SII sentence and the HLE "good health" wording. Both are plain-language paraphrases. Validation or the People agent checks them against the Wave A workbook notes.
- `confidence-interval` is defined for survey estimates (People 02). It fits HLE intervals, but Life and health may need its note extended; a note edit touches an existing row, so ask the Households orchestrator first.
- Later seeds: cause-of-death groups, suicide (responsible wording), QOF, DFLE, avoidable and preventable mortality, Census `TS037` / `TS038`, and the Scotland and Northern Ireland registrars (NRS, NISRA).

## Validate before publishing

```
uv run python -m britain_exchange.glossary --check
uv run pytest tests/test_glossary.py
```
