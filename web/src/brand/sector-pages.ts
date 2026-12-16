import type { PlateName, RefIconPlateName } from "./Plate";

/**
 * Sector pages served by the shared template (`SectorTemplate`, route `app/[sector]`).
 * Each sector is configuration only: the loud name, couplet, hero plate, and its research
 * domains with the catalogue series each will draw on. Housing has its own page (it is the
 * reference build); every other sector starts here and adds stages as series are drawn.
 *
 * Domains without a drawn rail plate show a numbered proof tile (see Explorer). Each sector's
 * hero is its own plate (observatory-imprint/scripts/sector-plates.py); Energy keeps the cooling towers.
 */

export type SectorDomainConfig = {
  id: string;
  title: string;
  short?: string;
  /** Caslon question for the domain head. */
  question: string;
  /** Catalogue indicator ids this domain will draw on (`/data#id`). */
  series: string[];
  /** Rail plate: a screened photo reference (REF_ICON_PLATES). Unset shows a numbered proof tile. */
  plate?: RefIconPlateName;
};

export type SectorConfig = {
  /** Route slug: /{slug}. */
  slug: string;
  /** Catalogue sector id (manifest `sector`), also the `/data#…` anchor. */
  sectorId: string;
  /** The one loud line. */
  name: string;
  label: string;
  /** Two-line couplet: the page description (and the hero's words if SectorPage brings them back). */
  headline: [string, string];
  plate: { name: PlateName; position?: string };
  indexLabel: string;
  domains: SectorDomainConfig[];
};

export const SECTOR_PAGES: Record<string, SectorConfig> = {
  economy: {
    slug: "economy",
    sectorId: "economy-public-finance",
    name: "Economy",
    label: "Economy & Public Finance",
    headline: ["What the country makes.", "What the state spends."],
    plate: { name: "containerPort", position: "50% 16%" },
    indexLabel: "Economy index",
    // Ten research domains (01–10). All Ready canvases — rail status from ECONOMY_READY_DOMAINS.
    domains: [
      {
        id: "inflation",
        title: "Inflation and prices",
        short: "Inflation",
        question: "How fast are prices rising, and what does money buy?",
        series: ["cpi-inflation", "cpih-inflation", "cpi-index", "cpih-index"],
        plate: "economyInflation",
      },
      {
        id: "wages",
        title: "Wages and earnings",
        short: "Wages",
        question: "Are pay cheques keeping up with prices?",
        series: [
          "nominal-earnings",
          "real-earnings",
          "ashe-national-earnings",
          "ashe-regional-earnings",
          "ashe-industry-earnings",
          "ashe-region-industry-earnings",
        ],
        plate: "economyWages",
      },
      {
        id: "employment",
        title: "Employment and the labour market",
        short: "Jobs",
        question: "Who is in work in Britain, who is inactive, and how has the labour market changed?",
        series: [
          "employment-rate",
          "economic-inactivity-rate",
          "unemployment-rate",
          "employment-level",
          "unemployment-level",
          "economic-inactivity-level",
          "inactivity-reason-students",
          "inactivity-reason-family-home",
          "inactivity-reason-temp-sick",
          "inactivity-reason-long-term-sick",
          "inactivity-reason-retired",
          "inactivity-reason-other",
          "inactivity-reason-discouraged",
          "average-actual-weekly-hours",
          "employment-full-time",
          "employment-part-time",
          "underemployment",
          "involuntary-part-time",
          "employment-by-occupation",
          "uk-vacancies",
          "workforce-jobs",
          "workforce-jobs-by-industry",
          "employment-rate-by-region",
          "unemployment-rate-by-region",
          "economic-inactivity-rate-by-region",
        ],
        plate: "economyEmployment",
      },
      {
        id: "household",
        title: "Household finances",
        short: "Households",
        question:
          "How much financial freedom do British households actually have after the costs of everyday life?",
        series: [
          "real-household-disposable-income",
          "real-household-disposable-income-per-head",
          "household-saving-ratio",
          "family-spending-by-category",
          "family-spending-by-income",
          "household-financial-wealth",
          "consumer-credit-outstanding",
        ],
        plate: "economyHousehold",
      },
      {
        id: "growth",
        title: "Growth and productivity",
        short: "Growth",
        question: "How much does Britain produce, and is it growing?",
        series: [
          "real-gdp",
          "real-gdp-per-head",
          "labour-productivity",
          "labour-productivity-hours",
          "gva-by-industry-section",
        ],
        plate: "economyGrowth",
      },
      {
        id: "tax",
        title: "Taxation and revenue",
        short: "Tax",
        question: "How does Britain raise public money, who contributes, and how has the tax system changed?",
        series: ["tax-receipts"],
        plate: "economyTax",
      },
      {
        id: "spending",
        title: "Public spending",
        short: "Spending",
        question: "What does the state spend, and where does it go?",
        series: ["total-managed-expenditure"],
        plate: "economySpending",
      },
      {
        id: "debt",
        title: "Public debt and finances",
        short: "Debt",
        question:
          "What does the state owe, what does it borrow, and what does debt interest cost?",
        series: [
          "public-sector-net-debt",
          "public-sector-net-borrowing",
          "public-sector-debt-interest",
          "public-sector-net-debt-percent-gdp",
        ],
        plate: "economyDebt",
      },
      {
        id: "investment",
        title: "Trade and investment",
        short: "Trade",
        question:
          "How does Britain trade goods, services and capital with the world, and how much do its businesses invest at home?",
        series: [
          "uk-trade-mret",
          "uk-trade-ex-precious-metals",
          "goods-trade-by-partner",
          "goods-trade-by-commodity",
          "goods-trade-partner-commodity",
          "goods-trade-by-uk-region",
          "services-trade-by-category",
          "services-trade-by-partner",
          "business-investment",
          "business-investment-by-asset",
          "business-investment-by-industry",
          "uk-fdi",
          "uk-business-enterprises",
          "business-demography",
          "company-insolvencies",
        ],
        plate: "economyInvestment",
      },
      {
        id: "policy",
        title: "Economic policy",
        short: "Policy",
        question: "Which budgets, rates and rules shaped the economy, and what can the evidence show?",
        series: [],
        plate: "economyPolicy",
      },
    ],
  },

  energy: {
    slug: "energy",
    sectorId: "energy-industry",
    name: "Energy",
    label: "Energy & Industry",
    headline: ["The power we use.", "The things we make."],
    plate: { name: "coolingTowers", position: "50% 55%" },
    indexLabel: "Energy index",
    domains: [
      {
        id: "generation",
        title: "Electricity generation",
        short: "Generation",
        question: "Where does Britain's electricity come from, and how has the mix changed?",
        series: [
          "electricity-generation-by-source",
          "electricity-capacity-by-technology",
          "gb-generation-mix-half-hourly",
          "renewable-energy-planning-operational",
        ],
        plate: "energyGeneration",
      },
      {
        id: "consumption",
        title: "Energy consumption",
        short: "Use",
        question: "Who uses Britain's energy, for what purposes, where does it go, and how has this changed over time?",
        series: [
          "final-energy-consumption-by-sector",
          "primary-energy-flow-allocation",
          "domestic-end-use",
          "cross-sector-end-use",
          "subnational-final-consumption",
          "industrial-energy-consumption",
        ],
        plate: "energyConsumption",
      },
      {
        id: "prices",
        title: "Energy prices and costs",
        short: "Prices",
        question:
          "What does energy really cost British households and industries, how has that changed, and what is being compared?",
        series: [
          "domestic-electricity-bills",
          "domestic-electricity-unit-standing",
          "domestic-gas-bills",
          "domestic-gas-unit-standing",
          "industrial-electricity-prices",
          "ofgem-default-tariff-cap",
          "cpih-index",
          "domestic-economy7-electricity-bills",
          "ofgem-default-tariff-cap-regional",
          "major-power-producer-fuel-prices",
        ],
        plate: "energyPrices",
      },
      {
        id: "fossil",
        title: "Oil, gas and fossil fuels",
        short: "Oil & gas",
        question: "Where did Britain's fossil fuels come from, what was extracted, and how did domestic production change?",
        series: [
          "crude-oil-production",
          "primary-energy-production",
          "domestic-gas-production",
          "historical-coal-production",
          "nsta-ukcs-fields",
          "nsta-field-production",
          "uk-oil-gas-reserves",
        ],
        plate: "energyFossil",
      },
      {
        id: "imports",
        title: "Energy imports and security",
        short: "Imports",
        question: "Where does Britain's imported energy enter the system, how has reliance changed, and what does resilience actually mean?",
        series: [
          "oil-imports-by-country",
          "gas-trade-by-partner",
          "lng-imports-by-terminal",
          "energy-import-dependency",
          "fossil-fuel-dependency",
          "low-carbon-energy-share",
          "natural-gas-storage",
          "energy-imports-and-exports",
          "electricity-interconnector-flows",
          "electricity-interconnector-capacity",
        ],
        plate: "energyImports",
      },
      {
        id: "low-carbon",
        title: "Renewables and nuclear",
        short: "Low carbon",
        question:
          "How much low-carbon electricity is installed, generated and planned, and where is the new energy landscape taking shape?",
        series: [
          "renewable-electricity-load-factors",
          "electricity-capacity-by-technology",
          "electricity-generation-by-source",
          "renewable-energy-planning-operational",
        ],
        plate: "energyLowCarbon",
      },
      {
        id: "networks",
        title: "Power Networks",
        short: "Networks",
        question:
          "How does power move across Britain, where are the constraints and how is the network being changed?",
        series: [
          "electricity-interconnector-flows",
          "electricity-interconnector-capacity",
          "transmission-entry-capacity-register",
          "ssen-distribution-network-atlas",
          "gb-generation-mix-half-hourly",
        ],
        plate: "energyNetworks",
      },
      {
        id: "manufacturing",
        title: "Manufacturing and output",
        short: "Output",
        question:
          "What does Britain manufacture today, how has the composition of output changed, and where does production take place?",
        series: [
          "manufacturing-output-index",
          "manufacturing-share-of-gva",
          "manufacturing-employment",
          "manufacturing-output-per-hour",
          "manufacturing-iop-by-division",
        ],
        plate: "energyManufacturing",
      },
      {
        id: "industrial-work",
        title: "Jobs & Productivity",
        short: "Jobs",
        question:
          "Where did industrial employment change, how did output per worker or hour change, and who experienced those changes?",
        series: [
          "manufacturing-employment",
          "manufacturing-output-index",
          "manufacturing-output-per-hour",
          "manufacturing-output-per-job",
          "manufacturing-productivity-hours",
          "ashe-manufacturing-earnings",
          "bres-manufacturing-employee-jobs-by-region",
          "bres-manufacturing-jobs-by-division-region",
        ],
        plate: "energyWork",
      },
      {
        id: "policy",
        title: "Industrial policy",
        short: "Policy",
        question:
          "Which public decisions, incentives, institutions and investments shaped Britain's energy and industrial trajectory, and what can the evidence actually establish?",
        series: [
          "electricity-generation-by-source",
          "manufacturing-output-index",
          "manufacturing-employment",
          "manufacturing-output-per-hour",
          "electricity-interconnector-flows",
        ],
        plate: "energyPolicy",
      },
    ],
  },

  people: {
    slug: "people",
    sectorId: "people-society",
    name: "People",
    label: "People & Society",
    headline: ["Who we are.", "How we live, learn and age."],
    plate: { name: "crowd", position: "50% 70%" },
    indexLabel: "People index",
    // Ten research domains (01–10), locked in docs/people-g1-taxonomy-ownership.md.
    domains: [
      {
        id: "population",
        title: "Population and demography",
        short: "Population",
        question: "How many people live in the UK, and why is that changing?",
        series: [
          "uk-population-estimate",
          "population-by-uk-nation",
          "subnational-population-estimate",
          "population-age-structure",
        ],
        plate: "peoplePopulation",
      },
      {
        id: "migration",
        title: "Migration and mobility",
        short: "Migration",
        question: "Who moves to, from and within Britain?",
        series: ["long-term-international-net-migration"],
        plate: "peopleMigration",
      },
      {
        id: "households",
        title: "Households and family life",
        short: "Households",
        question: "How are households and families changing?",
        series: [
          "families-and-households",
          "census-household-composition",
          "census-household-size",
          "families-dependent-children",
          "young-adults-living-with-parents",
          "living-alone-by-age-sex",
          "marital-status-living-arrangements",
          "marriages-england-wales",
          "divorces-and-dissolutions",
          "civil-partnership-formations",
          "lfs-regional-households-and-families",
          "census-household-composition-extended",
          "households-with-dependent-children-census-2021",
          "scotland-census-households",
          "ni-census-households",
        ],
        plate: "peopleHouseholds",
      },
      {
        id: "health",
        title: "Health and health outcomes",
        short: "Health",
        question: "How healthy is Britain, and where do differences arise?",
        series: [
          "life-expectancy-at-birth",
          "life-expectancy-nations-ages",
          "healthy-life-expectancy-uk",
          "life-expectancy-local-areas",
          "deaths-registered-ew",
          "deaths-scotland",
          "deaths-northern-ireland",
          "hle-by-deprivation-ew",
          "deaths-by-cause-ew",
          "avoidable-mortality-by-deprivation-ew",
          "health-inequalities-sii-rii-england",
          "census-general-health-ew",
          "census-disability-ew",
          "qof-disease-prevalence-england",
          "disability-prevalence-uk",
          "suicides-uk",
          "apms-common-mental-disorders-england",
        ],
        plate: "peopleHealth",
      },
      {
        id: "nhs",
        title: "Healthcare and the NHS",
        short: "NHS",
        question: "What care can residents access, and how is the system performing?",
        series: ["nhs-elective-waiting-list"],
        plate: "peopleNhs",
      },
      {
        id: "education",
        title: "Education and skills",
        short: "Education",
        question: "What is Britain learning, and how widely are opportunities shared?",
        series: [
          "school-pupils-headcount-england",
          "school-fsm-eligibility-england",
          "pupil-absence-overall-england",
          "pupil-persistent-absence-england",
          "ks2-expected-standard-rwm-england",
          "gcse-grade-4-english-maths",
          "ks4-attainment-8-england",
          "ks4-sustained-destinations-england",
        ],
        plate: "peopleEducation",
      },
      {
        id: "inequality",
        title: "Inequality and social mobility",
        short: "Inequality",
        question: "How unequal are circumstances and opportunities?",
        series: [],
        plate: "peopleInequality",
      },
      {
        id: "communities",
        title: "Identity, culture and communities",
        short: "Communities",
        question: "How is Britain's social and cultural composition changing?",
        series: [],
        plate: "peopleCommunities",
      },
      {
        id: "wellbeing",
        title: "Wellbeing and quality of life",
        short: "Wellbeing",
        question: "How do people experience life in Britain?",
        series: [],
        plate: "peopleWellbeing",
      },
      {
        id: "life-stages",
        title: "Social change and life stages",
        short: "Life stages",
        question: "How has growing up and growing older in Britain changed?",
        series: [],
        plate: "peopleLifeStages",
      },
    ],
  },

  government: {
    slug: "government",
    sectorId: "government-politics",
    name: "Government",
    label: "Government & Politics",
    headline: ["The laws we pass.", "The votes we cast."],
    plate: { name: "pollingStation", position: "50% 46%" },
    indexLabel: "Government index",
    domains: [
      {
        id: "elections",
        title: "Elections",
        question: "How many people vote, and how has that changed?",
        series: ["general-election-turnout"],
      },
      {
        id: "legislation",
        title: "Legislation",
        question: "How much law does Parliament make each year?",
        series: ["acts-of-parliament-passed"],
      },
      {
        id: "spending",
        title: "Departmental spending",
        short: "Spending",
        question: "How is public money divided between departments?",
        series: ["departmental-expenditure-limits"],
      },
      {
        id: "state",
        title: "The shape of the state",
        short: "The state",
        question: "How many public bodies sit at arm's length from ministers?",
        series: ["arms-length-bodies-count"],
      },
    ],
  },

  infrastructure: {
    slug: "infrastructure",
    sectorId: "infrastructure",
    name: "Infrastructure",
    label: "Infrastructure",
    headline: ["The networks we share.", "How well they hold."],
    plate: { name: "viaduct", position: "50% 38%" },
    indexLabel: "Infrastructure index",
    domains: [
      {
        id: "rail",
        title: "Rail",
        question: "Do Britain's trains run on time?",
        series: ["rail-punctuality"],
      },
      {
        id: "roads",
        title: "Roads",
        question: "How much do we drive, and how has that changed?",
        series: ["road-vehicle-miles"],
      },
      {
        id: "water",
        title: "Water",
        question: "How reliable is the water supply?",
        series: ["water-supply-interruptions"],
      },
      {
        id: "digital",
        title: "Digital",
        question: "How many homes can get full-fibre broadband?",
        series: ["full-fibre-broadband-coverage"],
      },
    ],
  },

  regions: {
    slug: "regions",
    sectorId: "regions-places",
    name: "Regions",
    label: "Regions & Places",
    headline: ["Four nations, twelve regions.", "One country, unevenly shared."],
    plate: { name: "ukRelief", position: "50% 52%" },
    indexLabel: "Regions index",
    domains: [
      {
        id: "population",
        title: "Population",
        question: "How are people spread across the four nations?",
        series: ["population-by-uk-nation"],
      },
      {
        id: "output",
        title: "Output",
        question: "Where in Britain is output produced?",
        series: ["gva-by-uk-nation-and-region"],
      },
      {
        id: "work",
        title: "Work",
        question: "Where are people in work?",
        series: ["employment-rate-by-region"],
      },
      {
        id: "homes",
        title: "Homes",
        question: "How far apart are house prices across the regions?",
        series: ["house-prices-by-region"],
      },
    ],
  },

  history: {
    slug: "history",
    sectorId: "history-change",
    name: "History",
    label: "History & Change",
    headline: ["How far we have come.", "Measured in centuries."],
    plate: { name: "pithead", position: "50% 22%" },
    indexLabel: "History index",
    domains: [
      {
        id: "output",
        title: "Long-run output",
        short: "Output",
        question: "How has Britain's economy grown over the centuries?",
        series: ["bank-of-england-millennium-gdp"],
      },
      {
        id: "work",
        title: "Work",
        question: "How have unemployment and factory work risen and fallen since the 1850s?",
        series: ["uk-unemployment-rate-long-run", "long-run-manufacturing-employment"],
      },
      {
        id: "industry",
        title: "Coal and industry",
        short: "Coal",
        question: "How did coal rise, and how did it fall?",
        series: ["historical-coal-production"],
      },
    ],
  },
};
