/**
 * Terms listed under “Terms” in each People stage's Notes (Energy pattern).
 * Slugs are rows in data/glossary/terms.yaml. Pass via FigureRecord `terms={peopleTerms(…)}`
 * — never as a stage-body acronym strip. Three per view where the notes name only three;
 * the visa and asylum notes name four, so they list four.
 *
 * Keys are the Notes (foot) a view shows, not the tab, because one tab can swap its notes
 * (for example Population › Map has a density variant). `tests/test_glossary.py` checks that
 * every slug here resolves and that every `peopleTerms("…", "…")` call has a key.
 */
export const PEOPLE_TERMS: Record<string, Record<string, string[]>> = {
  population: {
    changing: ["mid-year-estimate", "usual-resident", "provisional"],
    shape: ["mid-year-estimate", "usual-resident", "provisional"],
    equation: ["components-of-change", "natural-change", "net-migration"],
    generations: ["total-fertility-rate", "replacement-level", "age-dependency-ratio"],
    growing: ["mid-year-estimate", "usual-resident", "provisional"],
    density: ["population-density", "mid-year-estimate", "usual-resident"],
    futures: ["population-projection", "principal-projection", "projection-variant"],
    data: ["mid-year-estimate", "usual-resident", "provisional"],
  },
  migration: {
    ledger: ["ltim", "net-migration", "provisional"],
    nationalities: ["nationality", "eu-plus", "eu-settled-status"],
    history: ["ips", "confidence-interval", "net-migration"],
    routes: ["visa-grant", "asylum-claim", "grant-rate", "settlement"],
    "visas-nationality": ["visa-grant", "nationality", "provisional"],
    "asylum-nationality": ["asylum-claim", "nationality", "provisional"],
    residents: ["usual-resident", "country-of-birth", "census-2021"],
  },
  // Households: only slugs that are `shared` or `people-society` in terms.yaml (tests/test_glossary.py).
  // Three per view where the copy allows, four where the title and Notes name four (the test allows
  // four); each is a term the title or Notes of that stage actually use. Where one tab swaps its
  // notes (a measure or dataset), each swap has its own list.
  households: {
    anatomy: ["lfs", "household", "family", "coefficient-of-variation"],
    map: ["household", "census-2021"],
    "map-lone-parent": ["household", "lone-parent-family", "census-2021"],
    // Map › with dependent children (extended composition release).
    "map-children": ["household", "dependent-children", "census-2021"],
    // Households for one region or nation (regional LFS tables).
    "anatomy-place": ["lfs", "household", "family", "coefficient-of-variation"],
    "anatomy-guide": ["household", "family", "dependent-children", "census-2021"],
    "families-type": ["lfs", "family", "coefficient-of-variation"],
    families: ["lfs", "family", "dependent-children", "coefficient-of-variation"],
    // One list per Partnerships measure: each names only the terms that measure's title and notes use.
    marriages: ["civil-partnership"],
    "marriage-rate": ["marriage-rate", "civil-partnership"],
    "marriage-age": ["median", "civil-partnership"],
    "civil-partnerships": ["civil-partnership"],
    divorces: ["no-fault-divorce", "civil-partnership"],
    "divorce-rate": ["divorce-rate", "no-fault-divorce", "civil-partnership"],
    marital: ["civil-partnership", "living-arrangement", "coefficient-of-variation"],
    married: ["civil-partnership", "confidence-interval", "coefficient-of-variation"],
    "living-parents": ["lfs", "confidence-interval"],
    "living-parents-age": ["lfs", "coefficient-of-variation"],
    "living-alone": ["lfs", "confidence-interval", "coefficient-of-variation"],
    "living-couples": ["living-arrangement", "cohabiting-couple", "lfs"],
    data: ["lfs", "confidence-interval", "coefficient-of-variation"],
    "data-census": ["census-2021", "household"],
    "data-civil-partnerships": ["civil-partnership"],
    "data-marriages": ["civil-partnership"],
    "data-divorces": ["civil-partnership", "no-fault-divorce"],
  },
  moving: {
    journeys: ["internal-migration", "net-migration"],
    "age-flows": ["internal-migration", "net-migration"],
  },
  // Health: slugs from data/glossary/terms.yaml (docs/glossary-seed-health.md). Four at most per list;
  // each names only the terms that stage's title and Notes use. Keys are the Notes a stage shows
  // (HealthCanvas builds them from the view and its menus), so one tab can swap its list.
  health: {
    life: ["period-life-expectancy"],
    healthy: ["healthy-life-expectancy", "official-statistics-in-development", "confidence-interval"],
    poor: ["years-in-poor-health", "period-life-expectancy", "healthy-life-expectancy"],
    rate: ["age-standardised-rate", "esp-2013", "deaths-registered", "confidence-interval"],
    count: ["deaths-registered"],
    age: ["deaths-registered", "confidence-interval"],
    map: ["age-standardised-rate", "esp-2013", "deaths-registered", "confidence-interval"],
    "map-life": ["period-life-expectancy", "confidence-interval"],
    causes: ["age-standardised-rate", "esp-2013", "deaths-registered", "icd-10"],
    gaps: ["imd", "healthy-life-expectancy", "confidence-interval", "official-statistics-in-development"],
    "gaps-wales": ["wimd", "healthy-life-expectancy", "confidence-interval", "official-statistics-in-development"],
    "gaps-life": ["imd", "period-life-expectancy", "confidence-interval"],
    "gaps-life-wales": ["wimd", "period-life-expectancy", "confidence-interval"],
    "data-life": ["period-life-expectancy"],
    "data-hle": ["healthy-life-expectancy", "official-statistics-in-development", "confidence-interval"],
    "data-deaths-rate": ["deaths-registered", "age-standardised-rate", "esp-2013", "confidence-interval"],
    "data-deaths-count": ["deaths-registered"],
    "data-deaths-age": ["deaths-registered", "confidence-interval"],
    "data-deaths-cause": ["deaths-registered", "age-standardised-rate", "esp-2013", "icd-10"],
    "data-gaps": ["imd", "deprivation-decile", "slope-index-of-inequality", "confidence-interval"],
    "data-gaps-wales": ["wimd", "slope-index-of-inequality", "confidence-interval", "official-statistics-in-development"],
    "data-life-local": ["period-life-expectancy", "confidence-interval"],
    "data-deaths-scotland": ["age-standardised-rate", "esp-2013", "deaths-registered", "confidence-interval"],
    "data-deaths-ni": ["age-standardised-rate", "esp-2013", "deaths-registered"],
    "data-avoidable": ["avoidable-mortality", "imd", "slope-index-of-inequality", "age-standardised-rate"],
    "data-sii-england": ["slope-index-of-inequality", "imd", "period-life-expectancy", "confidence-interval"],
    "data-census-health": ["census-general-health", "esp-2013"],
    "data-census-disability": ["disability-equality-act", "esp-2013"],
    "data-qof": ["qof-recorded-prevalence"],
    "data-frs-disability": ["frs-disability", "disability-equality-act"],
    "data-suicides": ["ons-suicide", "age-standardised-rate", "esp-2013", "deaths-registered"],
    "data-apms": ["apms-cmhc"],
    illness: ["qof-recorded-prevalence"],
    disability: ["frs-disability", "disability-equality-act"],
    "disability-census": ["disability-equality-act", "esp-2013"],
    mental: ["ons-suicide", "age-standardised-rate", "esp-2013", "deaths-registered"],
    "mental-cmhc": ["apms-cmhc"],
    "mental-qof": ["qof-recorded-prevalence"],
    avoidable: ["avoidable-mortality", "imd", "slope-index-of-inequality", "age-standardised-rate"],
    "avoidable-wales": ["avoidable-mortality", "wimd", "slope-index-of-inequality", "age-standardised-rate"],
    "gaps-avoidable": ["avoidable-mortality", "imd", "slope-index-of-inequality", "age-standardised-rate"],
    "gaps-avoidable-wales": ["avoidable-mortality", "wimd", "slope-index-of-inequality", "age-standardised-rate"],
  },
  // Education (Domain 06 Wave A). Slugs from data/glossary/terms.yaml; three or four per Notes list.
  education: {
    pupils: ["provisional"],
    fsm: ["fsm", "provisional"],
    attendance: ["provisional"],
    persistent: ["persistent-absence", "provisional"],
    "attainment-ks2": ["key-stage-2", "provisional"],
    "attainment-gcse": ["key-stage-4", "provisional"],
    "attainment-a8": ["attainment-8", "key-stage-4", "provisional"],
    destinations: ["sustained-destination", "key-stage-4", "provisional"],
    "data-pupils": ["provisional"],
    "data-fsm": ["fsm"],
    "data-absence": ["provisional"],
    "data-persistent": ["persistent-absence"],
    "data-ks2": ["key-stage-2"],
    "data-gcse": ["key-stage-4", "provisional"],
    "data-a8": ["attainment-8", "key-stage-4", "provisional"],
    "data-destinations": ["sustained-destination", "key-stage-4", "provisional"],
  },
};

export function peopleTerms(domain: string, view: string): string[] {
  return PEOPLE_TERMS[domain]?.[view] ?? [];
}
