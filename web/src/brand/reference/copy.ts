/**
 * Hand-written ReferenceBand copy, per sector route and domain id.
 *
 * - `know`: plain sentences a reader needs before trusting the domain's figures. Public
 *   copy: no jargon, no method essays, no causes. Each sentence must be true of the
 *   published series (check the manifest and the publisher's notes).
 * - `terms`: glossary slugs (data/glossary/terms.yaml). Never definitions.
 * - `sourcesNote`: one sentence on anything the Exchange derived from the sources.
 *
 * Sources and the citation are filled from the catalogue automatically (build.ts).
 * Sector agents add their domains here; the band shows only what exists.
 */

export type ReferenceCopy = { know?: string[]; terms?: string[]; sourcesNote?: string };

export const REFERENCE_COPY: Record<string, Record<string, ReferenceCopy>> = {
  economy: {},
  energy: {},
  housing: {},
  people: {
    households: {
      know: [
        "Households, families with children, young adults living with their parents and people living alone are Labour Force Survey estimates for the United Kingdom. The survey asks a sample of people, so these are estimates with a margin of error, not a count of everyone.",
        "Household size, household type and households with dependent children by council come from the 2021 Census, which counted England and Wales on one day, 21 March 2021. Census figures are not survey estimates and the two are not joined into one line.",
        "Legal marital status, couples and living arrangements, marriages, civil partnerships and divorces are all for England and Wales, not the United Kingdom. Marital status and couples are survey-based estimates. Marriages and civil partnerships are registrations, and divorces are court records: they count legal events, not households, and are not divided by each other.",
        "Marriages and civil partnerships end in 2023, the latest year published, so their lines stop earlier than the others.",
        "Household figures for a region, or for England, Wales or Scotland, come from the same survey and rest on smaller samples, so they are less precise than the United Kingdom ones. That table has no United Kingdom total and no Northern Ireland.",
        "Scotland and Northern Ireland ran their own censuses: Northern Ireland on 21 March 2021 and Scotland on 20 March 2022. Only household size is defined the same way in all three, so only that is compared, and the census days differ.",
        "A household is one person or a group living together at the same address. It is not the same as a family or a dwelling.",
      ],
      terms: [
        "household",
        "family",
        "dependent-children",
        "lone-parent-family",
        "living-arrangement",
        "civil-partnership",
        "no-fault-divorce",
        "lfs",
        "census-2021",
        "confidence-interval",
        "coefficient-of-variation",
      ],
      sourcesNote:
        "Shares, ratios and averages on these pages, such as each family type as a share of all families, children per family and each council's share of households, are worked out by British Exchange from the published counts. Scotland's household total on the nations map is the sum of its output areas.",
    },
    health: {
      // Every view's own notes lead "What to know"; nothing here is true of all of them.
      know: [],
      terms: [
        "period-life-expectancy",
        "healthy-life-expectancy",
        "years-in-poor-health",
        "age-standardised-rate",
        "esp-2013",
        "deaths-registered",
        "icd-10",
        "deprivation-decile",
        "imd",
        "wimd",
        "slope-index-of-inequality",
        "avoidable-mortality",
        "census-general-health",
        "disability-equality-act",
        "qof-recorded-prevalence",
        "frs-disability",
        "ons-suicide",
        "apms-cmhc",
        "official-statistics-in-development",
        "confidence-interval",
        "ons",
      ],
      sourcesNote:
        "Years in poor health is derived by British Exchange: life expectancy from the ONS national life tables minus healthy life expectancy from the ONS healthy life expectancy release, matched on place, sex, age and three-year window. The ONS does not publish it.",
    },
  },
};
