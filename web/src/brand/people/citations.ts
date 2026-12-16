/**
 * Compact People chart feet — publisher – series only (Economy / Housing pattern).
 * Geography, dates and method sit in figure labels and Notes.
 */

export function peopleSource(publisherSeries: string): string {
  return publisherSeries.trim();
}

export const PEOPLE_SOURCE = {
  ukPopulation: "ONS – UK mid-year population estimates",
  nations: "ONS – Mid-year population estimates by UK nation",
  ageStructure: "ONS – Mid-year population estimates by age and sex (MYEB1)",
  components: "ONS – Mid-year population components of change (MYEB5)",
  dependency: "British Exchange – Age-dependency ratios (derived from ONS MYEB1 bands)",
  fertility: "ONS – Total fertility rate (birth registrations, England and Wales)",
  projections: "ONS – National population projections 2024-based (Z1 UK)",
  nationProjections: "ONS – National population projections 2024-based (Z3–Z6 nations)",
  density: "ONS – Population density (MYE5, people per sq km)",
  longRun: "ONS – UK population estimates 1838 to 2025 (historical mid-year)",
  subnational: "ONS – Mid-year population estimates by local authority (MYE / MYEB)",
  ltim: "ONS – Long-term international migration (provisional LTIM)",
  ltimUncertainty:
    "ONS – LTIM Table 2 revision-based uncertainty intervals",
  ltimReason: "ONS – LTIM Tables 4a/4b migration by reason",
  ltimAgeSex: "ONS – LTIM Tables 7a–7d migration by age and sex",
  ltimNationality: "ONS – LTIM Tables 3a–3f top ten nationalities",
  internalMigration:
    "ONS – Internal migration England and Wales (YE June 2025, LAD23)",
  internalAgeSex:
    "ONS – Internal migration by age and sex (IM2025-T3/T7, LAD23)",
  internalOd: "ONS – Internal migration region origin–destination (IM2025-T6)",
  internalLaOd: "ONS – Internal migration LA origin–destination (IM2025-T2)",
  internalLaOdAgeSex:
    "ONS – Internal migration LA origin–destination by sex and age (IM2025 detailed, 2023 LAs)",
  homeOffice:
    "Home Office – Immigration system statistics (YE September 2026)",
  homeOfficeVisasNationality:
    "Home Office – Entry clearance visa outcomes by nationality (Vis_D02, YE September 2026)",
  censusBirth: "ONS – Census 2021 country of birth (England and Wales, TS004)",
  censusBirthNi: "NISRA – Census 2021 country of birth (Northern Ireland, MS-A16)",
  ltimHistorical: "ONS – Long-term international migration, country of last or next residence (Table 2.02, discontinued)",
  visasNationality: "Home Office – Entry clearance visas granted by nationality (Vis_D02)",
  asylumNationality: "Home Office – Asylum claims by nationality (Data_Asy_D01, YE September 2026)",
  censusBirthDetailed: "ONS – Census 2021 country of birth, detailed (England and Wales, TS012)",
  censusPassports: "ONS – Census 2021 passports held (England and Wales, TS005)",
  censusArrival: "ONS – Census 2021 year of arrival (England and Wales, TS015)",
  familiesHouseholds: "ONS – Families and households (UK LFS)",
  censusHouseholdComposition:
    "ONS – Census 2021 household composition (England and Wales, TS003)",
  // Households — the seven newer indicators. Each line: publisher – series (release; indicator id).
  censusHouseholdSize:
    "ONS – Census 2021 household size (England and Wales, TS017; first results 2 November 2022; census-household-size)",
  youngAdults:
    "ONS – Young adults living with their parents (UK LFS, 2025 edition; released 17 April 2026; young-adults-living-with-parents)",
  livingAlone:
    "ONS – Families and households in the UK, Table 6: people living alone by age and sex (UK LFS, 2025; released 17 April 2026; living-alone-by-age-sex)",
  familiesChildren:
    "ONS – Families and households in the UK, Tables 3 and 4: families with dependent children (UK LFS, 2025; released 17 April 2026; families-dependent-children)",
  maritalLiving:
    "ONS – Population estimates by marital status and living arrangements (England and Wales, 2002 to 2025; released 31 July 2026; marital-status-living-arrangements)",
  divorces:
    "ONS – Divorces and dissolutions in England and Wales: 2024 and 2025 (released 23 September 2026; divorces-and-dissolutions)",
  marriages:
    "ONS – Marriages in England and Wales: 2023 (released 18 November 2025; marriages-england-wales)",
  // Households — the six indicators added in the S-03 pass.
  civilPartnerships:
    "ONS – Civil partnership formations in England and Wales: 2023 data tables (released 18 November 2025; civil-partnership-formations)",
  lfsRegional:
    "ONS – Households and families by region: household size and family type, regions of England and GB countries (UK LFS, 2025; released 17 April 2026; lfs-regional-households-and-families)",
  censusCompositionExtended:
    "ONS – Census 2021 household composition by family type and children (England and Wales, TS003; released 13 December 2022; census-household-composition-extended)",
  censusDependentChildren:
    "ONS – Households containing dependent children, Census 2021 (local authorities, table 1b; released 5 March 2024; households-with-dependent-children-census-2021)",
  scotlandCensusHouseholds:
    "National Records of Scotland – Scotland's Census 2022 household size (UV406; released 21 May 2024; scotland-census-households)",
  niCensusHouseholds:
    "NISRA – Census 2021 household size (Northern Ireland, MS-E02; released 22 September 2022; ni-census-households)",
  // Health (Domain 04). Each line: publisher – series (edition; release; indicator id).
  healthLifeAtBirth:
    "ONS – National life tables, United Kingdom: period life expectancy at birth (2023 to 2025 edition; released 10 December 2026; life-expectancy-at-birth)",
  healthLifeNations:
    "ONS – Period expectation of life by single year of age, UK and constituent countries (1980–82 to 2023–25; released 10 December 2026; life-expectancy-nations-ages)",
  healthHle:
    "ONS – Healthy life expectancy, UK (2011–13 to 2022–24; released 19 February 2026; official statistics in development; healthy-life-expectancy-uk)",
  healthPoor:
    "British Exchange – Years in poor health (derived: ONS life expectancy minus ONS healthy life expectancy, same place, sex, age and period; no interval)",
  healthDeaths:
    "ONS – Deaths registered in England and Wales, Series DR 2025 (Tables 1, 2 and 10; released 25 September 2026; deaths-registered-ew)",
  healthDeathsByCause:
    "ONS – Deaths by cause, England and Wales (Nomis NM_161_1: ONS leading causes, ICD-10 underlying cause, 2013 to 2025; all years final; 2025 equals Series DR 2025; deaths-by-cause-ew)",
  healthDeathsScotland:
    "NRS – Age-standardised death rates calculated using the European Standard Population, 2025 edition (released 3 November 2026; deaths-scotland)",
  healthDeathsNi:
    "NISRA – Registrar General Annual Report 2025, Deaths tables (released 19 November 2026; deaths-northern-ireland)",
  healthLocalLe:
    "ONS – Life expectancy for local areas of the UK, between 2001 to 2003 and 2022 to 2024 (released 10 December 2025; abridged tables; life-expectancy-local-areas)",
  healthDeprivation:
    "ONS – Healthy life expectancy by national area deprivation, England and Wales (2013–15 to 2022–24; released 15 April 2026; official statistics in development; hle-by-deprivation-ew)",
  healthAvoidable:
    "ONS – Socioeconomic inequalities in avoidable mortality in England and Wales (2001 to 2025; released 2 November 2026; avoidable-mortality-by-deprivation-ew)",
  healthInequalitiesSii:
    "OHID – Fingertips slope index of inequality in life expectancy and healthy life expectancy, England (92901, 93190, 90825, 92031; retrieved 15 December 2026; health-inequalities-sii-rii-england)",
  healthCensusGeneral:
    "ONS – Census 2021 general health, England and Wales (TS037 counts and TS037ASP age-standardised percent; issued 19 January 2023; census-general-health-ew)",
  healthCensusDisability:
    "ONS – Census 2021 disability, England and Wales (TS038 counts and TS038ASP age-standardised percent; Equality Act two-stage; issued 19 January 2023; census-disability-ew)",
  healthQof:
    "NHS England – Quality and Outcomes Framework 2025-26 disease prevalence, England and NHS commissioning regions (nat/reg v2; released 27 August 2026; qof-disease-prevalence-england)",
  healthFrsDisability:
    "DWP – Family Resources Survey 2024 to 2025, disability chapter (tables 4.1, 4.2a, 4.2b, 4.4, 4.5a, 4.5b, 4.6; released 26 March 2026; disability-prevalence-uk)",
  healthSuicides:
    "ONS – Suicides in England and Wales, 1981 to 2025 registrations (Table 1 counts and age-standardised rates; released 13 October 2026; suicides-uk)",
  healthApms:
    "NHS England – Adult Psychiatric Morbidity Survey 2023/4 common mental health conditions (Table 1.3 past-week CIS-R; released 27 November 2025; apms-common-mental-disorders-england)",
  healthBoundaries:
    "ONS – Local authority districts, December 2025 boundaries (ultra-generalised, UK; source updated 29 April 2026; regions.gb-boundaries-source)",
  // Education (Domain 06 Wave A). Each line: publisher – series (edition; release; indicator id).
  educationPupils:
    "DfE – School pupils and their characteristics, pupil headcount (2025/26; released 4 June 2026; school-pupils-headcount-england)",
  educationFsm:
    "DfE – School pupils and their characteristics, free school meal eligibility (2025/26; released 4 June 2026; school-fsm-eligibility-england)",
  educationAbsence:
    "DfE – Pupil absence in schools in England, overall absence rate, autumn and spring (2025/26; released 15 October 2026; pupil-absence-overall-england)",
  educationPersistent:
    "DfE – Pupil absence in schools in England, persistent absence, autumn and spring (2025/26; released 15 October 2026; pupil-persistent-absence-england)",
  educationKs2:
    "DfE – Key stage 2 attainment, expected standard in reading, writing and maths (2025/26 revised; released 10 December 2026; ks2-expected-standard-rwm-england)",
  educationGcse:
    "DfE – Key stage 4 performance, grade 4 or above in English and maths (2025/26 provisional; released 15 October 2026; gcse-grade-4-english-maths)",
  educationA8:
    "DfE – Key stage 4 performance, Attainment 8 (2025/26 provisional; released 15 October 2026; ks4-attainment-8-england)",
  educationDestinations:
    "DfE – Key stage 4 destination measures, sustained destinations (2024/25 release; 2023/24 leavers provisional; released 15 October 2026; ks4-sustained-destinations-england)",
} as const;
