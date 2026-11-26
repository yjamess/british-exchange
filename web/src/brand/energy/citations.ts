/**
 * Human-readable source lines for Energy explorers.
 *
 * Match Housing Notes feet: `Publisher – series – geography – period`.
 * This file holds **publisher – series** only (one en dash after the
 * publisher, or publishers listed first for multi-source feet). Geography and
 * period come from view evidence via `energySource` / `formatSource`.
 *
 * Prefer plain publication names over bare acronyms (ET, DUKES, QEP, BRES…).
 * Table numbers stay inside the series name the way Housing keeps
 * “Live Table 213” — not as a separate – segment.
 * Pins, indicator ids and file names belong on Data — never on this row.
 */

/** Drop Exchange pin codes (REPD_Q2_2026, DUKES_5.11_2025, …) from user-facing copy. */
export function stripPinCode(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/\b[A-Z]{2,}(?:[_-][A-Z0-9.]+){1,}\b/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s[·–]\s[·–]/g, " – ")
    .replace(/^[\s·–]+|[\s·–]+$/g, "")
    .trim();
}

export const ENERGY_SOURCE = {
  generationLongRun: "DESNZ – Electricity generation since 1920",
  generationEt51: "DESNZ – Energy Trends – electricity generation",
  generationCapacity: "DESNZ – Digest of UK Energy Statistics – generating capacity",
  generationYearMix: "NESO – Great Britain generation mix",
  generationAtlas: "DESNZ – Renewable Energy Planning Database and Digest of UK Energy Statistics power stations",
  generationOpenings: "DESNZ – List of Electricity Generators",

  consumptionFinal: "DESNZ – Energy Consumption in the UK table C1",
  consumptionEndUse: "DESNZ – Energy Consumption in the UK table U3",
  consumptionGeography: "DESNZ – Subnational final energy consumption",
  consumptionCrossEndUse: "DESNZ – Energy Consumption in the UK table U1",
  consumptionUseful: "DESNZ – Energy Consumption in the UK useful energy tables W1–W3 and assumed efficiencies",

  pricesDomesticElectricity: "DESNZ – Quarterly Energy Prices domestic electricity bills",
  pricesDomesticGas: "DESNZ – Quarterly Energy Prices domestic gas bills",
  pricesBillLayersElectricity:
    "DESNZ – Ofgem – ONS – Quarterly Energy Prices electricity unit and standing charges, price cap cost shares and CPIH",
  pricesBillLayersGas:
    "DESNZ – Ofgem – ONS – Quarterly Energy Prices gas unit and standing charges, price cap cost shares and CPIH",
  pricesIndustrial: "DESNZ – Quarterly Energy Prices industrial electricity prices",
  pricesEconomies: "DESNZ – Quarterly Energy Prices domestic bills and industrial prices",
  pricesOfgemCap: "Ofgem – Default tariff cap Annex 9 Great Britain average",
  pricesOfgemRegional: "Ofgem – Default tariff cap Annex 9 regions",
  pricesReal: "DESNZ – ONS – Quarterly Energy Prices and CPIH",
  pricesShock: "DESNZ – Quarterly Energy Prices domestic bills and industrial electricity",
  pricesRegions: "DESNZ – Quarterly Energy Prices unit rates and standing charges by region",
  pricesAfford: "DESNZ – ONS – Domestic bills and average weekly earnings",
  pricesWholesale: "DESNZ – Quarterly Energy Prices fuels purchased by major power producers",
  pricesEconomy7: "DESNZ – Quarterly Energy Prices Economy 7 electricity bills",

  fossilsCrude: "DESNZ – Indigenous crude oil production",
  fossilsGas: "DESNZ – Energy Trends domestic gas production",
  fossilsPrimary: "DESNZ – Energy Trends table 1.1",
  fossilsFuels: "DESNZ – Crude oil, gas, coal and primary energy production",
  fossilsNorthSea: "NSTA – UK Continental Shelf fields and field production",
  fossilsGap: "DESNZ – Primary production and energy imports",
  fossilsReserves: "NSTA – Historic oil and gas reserves and contingent resources",

  importsDependency:
    "DESNZ Energy Trends dependency ratios and trade – DESNZ Digest of UK Energy Statistics gas storage – NESO Interconnector Register capacity",
  importsTrade: "DESNZ – Energy Trends table 1.3 imports and exports",
  importsConnectors: "DESNZ – NESO – Energy Trends table 5.6 flows and Interconnector Register capacity",
  importsLifelinesOil: "DESNZ – Digest of UK Energy Statistics table 3.7 oil by country",
  importsLifelinesGas: "DESNZ – Digest of UK Energy Statistics table 4.5a gas by partner",
  importsLifelinesLng: "DESNZ – Digest of UK Energy Statistics table 4.6 liquefied natural gas by terminal",
  importsLifelines: "DESNZ – Digest oil, gas and liquefied natural gas trade tables",
  importsResilience: "DESNZ – Energy Trends table 1.3 dependency ratios",
  importsResilienceStorage:
    "DESNZ – Energy Trends table 1.3 ratios and Digest table 4.4a gas storage",
  importsShock: "DESNZ Energy Trends – National Grid – Statnett – IFA operator – Reuters",

  renewablesLoadFactors: "DESNZ – Digest of UK Energy Statistics table 6.3",
  renewablesPlantLoadFactors: "DESNZ – Digest of UK Energy Statistics table 5.10",
  renewablesPipeline: "DESNZ – Renewable Energy Planning Database – renewables and storage projects not yet operating",
  renewablesField: "DESNZ – Capacity, generation and load factors",
  renewablesFieldNuclear:
    "DESNZ – Digest of UK Energy Statistics capacity and plant load factors, and Energy Trends generation",

  networksBorder: "DESNZ – Energy Trends table 5.6 interconnector flows",
  networksNight: "NESO – Great Britain generation mix",
  networksQueue: "NESO – Transmission Entry Capacity register",
  networksCapacity: "NESO – Interconnector Register firm capacity",
  networksGrid: "SSEN Distribution – Substations and overhead lines",

  manufacturingIop: "ONS – Index of Production manufacturing",
  manufacturingIopBranches: "ONS – Index of Production manufacturing branches",
  manufacturingLandscape: "ONS – Index of Production, workforce jobs and share of GVA",
  manufacturingBres: "ONS – Business Register and Employment Survey manufacturing jobs by region",
  manufacturingBresDivision:
    "ONS – Business Register and Employment Survey manufacturing jobs by division and region",

  jobsProductivity: "ONS – Labour productivity manufacturing",
  jobsLandscape: "ONS – Workforce jobs, Index of Production and productivity",
  jobsAtlas: "ONS – Business Register and Employment Survey manufacturing jobs by region",
  jobsPay: "ONS – Annual Survey of Hours and Earnings manufacturing median pay",
  jobsData:
    "ONS – Workforce jobs, Index of Production, labour productivity, Annual Survey of Hours and Earnings and Business Register and Employment Survey",

  policy: "UK legislation – DESNZ and GOV.UK",
  policyPledges: "GOV.UK and party manifestos – DESNZ Digest of UK Energy Statistics",
} as const;
