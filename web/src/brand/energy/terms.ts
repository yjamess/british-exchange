/**
 * Terms listed under “Terms” / Definitions for each Energy stage (Housing pattern).
 * Slugs are rows in data/glossary/terms.yaml. Pass via FigureRecord `terms={energyTerms(…)}`
 * — never as a stage-body acronym strip. Plain full names show in list titles when short is a code.
 */
export const ENERGY_TERMS: Record<string, Record<string, string[]>> = {
  generation: {
    current: ["twh"],
    compare: ["twh", "percentage-point"],
    capacity: ["installed-capacity", "gw", "pumped-storage"],
    atlas: ["installed-capacity", "mw", "pumped-storage"],
    year: ["twh", "mw"],
    data: ["twh"],
  },
  consumption: {
    metabolism: ["final-consumption", "mtoe", "primary-energy"],
    appetite: ["primary-energy", "final-consumption", "mtoe"],
    "end-use": ["final-consumption", "mtoe"],
    geography: ["energy-intensity", "mtoe", "final-consumption"],
    useful: ["useful-energy", "final-consumption", "mtoe", "ktoe"],
    data: ["primary-energy", "final-consumption", "mtoe"],
  },
  prices: {
    bill: ["kwh", "unit-rate", "standing-charge"],
    regions: ["energy-price-cap", "unit-rate", "standing-charge"],
    afford: ["kwh", "economy-7", "gross-pay"],
    shock: ["kwh", "nominal"],
    wholesale: ["kwh", "nominal"],
    data: ["kwh", "unit-rate", "standing-charge"],
  },
  fossil: {
    northsea: ["ukcs", "bcm", "ngl"],
    extraction: ["bcm", "ngl", "mtoe"],
    gap: ["primary-energy", "mtoe"],
    reserves: ["proven-reserves", "probable-reserves", "bcm"],
    data: ["ukcs", "bcm", "proven-reserves"],
  },
  imports: {
    lifelines: ["lng", "gwh", "net-imports"],
    resilience: ["import-dependency", "net-imports", "primary-energy"],
    shock: ["gwh", "lng", "net-imports"],
    connectors: ["interconnector", "mw", "twh"],
    trade: ["net-imports", "ktoe", "primary-energy"],
    data: ["lng", "net-imports", "import-dependency"],
  },
  "low-carbon": {
    guide: ["installed-capacity", "load-factor", "twh"],
    capacity: ["installed-capacity", "gw", "twh"],
    pipeline: ["repd", "planning-pipeline", "mw"],
    buildout: ["installed-capacity", "gw"],
    data: ["repd", "installed-capacity", "load-factor"],
  },
  networks: {
    queue: ["tec", "connection-queue", "mw"],
    grid: ["dno", "mw"],
    data: ["tec", "connection-queue", "dno"],
  },
  manufacturing: {
    anatomy: ["sic", "iop", "gva"],
    "output-jobs": ["iop", "workforce-jobs", "gva"],
    places: ["bres"],
    data: ["sic", "iop", "bres"],
  },
  "industrial-work": {
    landscape: ["workforce-jobs", "iop", "productivity"],
    productivity: ["productivity", "workforce-jobs", "seasonally-adjusted"],
    pay: ["ashe", "median", "gross-pay"],
    data: ["workforce-jobs", "ashe", "productivity"],
  },
  policy: {
    ledger: [],
    promise: ["net-zero", "installed-capacity"],
  },
};

export function energyTerms(domain: string, view: string): string[] {
  return ENERGY_TERMS[domain]?.[view] ?? [];
}
