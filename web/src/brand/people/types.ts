import type { IndicatorMeta, Observation } from "@/lib/api";
import type { Geometry } from "../housing/atlas/model";
import type { Place } from "../map/places";

/** One Ready series pack from the Exchange API (no laptop CSV fallback). */
export type SeriesPack = {
  meta: IndicatorMeta;
  observations: Observation[];
  sourceVersion: string;
};

/** Storage pack `people.population` — LA mid-year totals by calendar year. */
export type PopulationAtlasPack = {
  indicator_id: string;
  unit: string;
  years: number[];
  places: {
    code: string;
    label: string;
    geography: string;
    population: Record<string, number>;
  }[];
  note: string;
};

/**
 * Storage pack `people.population-figures` — evenly spread spots inside each LA
 * (lon/lat). A year with n figures draws the first n spots, so figures never move.
 */
export type PopulationFiguresPack = {
  layer_id: string;
  per_figure: number;
  years: number[];
  boundaries: { publisher: string; release: string; checksum: string };
  method: string;
  no_data: string[];
  areas: Record<string, [number, number][]>;
};

export type PopulationPack = {
  uk: SeriesPack | null;
  nations: SeriesPack | null;
  ageStructure: SeriesPack | null;
  /** Official MYEB5 components — unlocks The Population Equation. */
  components: SeriesPack | null;
  /** Derived young/old/total dependency — Generations ageing panel. */
  dependency: SeriesPack | null;
  /** Period TFR (England & Wales) — Generations fertility panel. */
  fertility: SeriesPack | null;
  /** NPP 2024-based UK scenarios — Possible Futures. */
  projections: SeriesPack | null;
  /** NPP 2024-based Z3–Z6 nation scenarios — Futures Place control. */
  nationProjections: SeriesPack | null;
  /** ONS MYE5 people per sq km — Where Britain Is Growing density measure. */
  density: SeriesPack | null;
  /** ONS historical MYE totals 1838/1851–2025 — Changing Population long-run span. */
  longRun: SeriesPack | null;
  atlas: PopulationAtlasPack | null;
  /** Fixed figure spots per LA — Changing Population figures map. */
  figures: PopulationFiguresPack | null;
  /** LAD boundaries for AreaMap — loaded on the server with the domain pack. */
  geometry: Geometry | null;
};

/** Storage pack — IM2025-T2 LA×LA flows keyed by destination. */
export type InternalLaOdPack = {
  pack_id: string;
  period_end: string;
  boundary_version: string;
  n_flows: number;
  n_destinations: number;
  places: Record<string, string>;
  /** destination → [[origin_code, value], ...] largest first */
  by_destination: Record<string, [string, number][]>;
};

/**
 * Storage pack — IM2025 detailed LA×LA flows by sex and five-year age band (YE Jun 2025).
 * Large (~14 MB), so the browser fetches it on demand (see `useInternalAgeSexPack`), not with the page.
 * Each flow is `[origin, destination, sex, age_band, persons]` with indexes into the lists below.
 */
export type InternalLaOdAgeSexPack = {
  pack_id: string;
  n_flows: number;
  /** Place codes; a flow's origin and destination index into this list. */
  place_codes: string[];
  /** code → place name */
  places: Record<string, string>;
  /** "F" and "M" (no combined sex in the source; "All people" adds them). */
  sexes: string[];
  /** Five-year bands, "0_4" … "90_plus" (same ids as Journeys ages). */
  age_bands: string[];
  flows: [number, number, number, number, number][];
};

/** Residents › Birthplace that stands out — computed on the server from TS012 + TS015 (Census 2021, E&W). */
export type BirthStandoutPack = {
  /** Fewest residents a birthplace needs in an authority to count. */
  minimum: number;
  places: {
    code: string;
    name: string;
    /** Region code (E12…, or W92000004 for Wales); empty when unknown. */
    region: string;
    /** Label point (lon, lat) for rough north-to-south ordering. */
    point: [number, number] | null;
    total: number;
    country: string;
    iso3: string;
    n: number;
    /** Local share ÷ England-and-Wales share of the same birthplace. */
    ratio: number;
  }[];
  /** Authorities left off: no named birthplace reaches the minimum, or no region known. */
  notShown: string[];
};

/** Residents › Birthplace by place: the largest named countries of birth (TS012, Census 2021): six for England and Wales, three per region. */
export type BirthPlaceTop = {
  code: string;
  name: string;
  /** All usual residents in the place (TS012 total). */
  total: number;
  /** Usual residents born outside the UK: total − UK-born (TS012). Shares are of this number. */
  nonUkBorn: number;
  top: { country: string; iso3: string; n: number; share: number }[];
};

export type BirthRegionPack = Record<string, BirthPlaceTop>;

/** Born abroad › Where they live: named countries of birth × regions and Wales (Census 2021, TS012). */
export type BirthLinksPack = {
  /** E12… regions and W92000004, in the published order. */
  regions: string[];
  /** Named countries of birth, largest first; `n` is usual residents in England and Wales. */
  countries: { country: string; iso3: string; n: number }[];
  /** values[country][region]: usual residents born there living in the region; null if not published. */
  values: (number | null)[][];
  /** Usual residents born outside the UK per region (total − UK-born). */
  nonUkBorn: Record<string, number>;
};

/** Nationalities › Three counts — visas by nationality + census births by country (null = read failed). */
export type NationalityCountsPack = {
  visas: {
    /** e.g. "Year ending September 2026". */
    period: string;
    /** ISO3 → year-ending-September grants, all routes, oldest first. */
    series: Record<string, { label: string; v: number }[]>;
    /** ISO3 → latest year's grants by route. */
    routes: Record<string, { route: string; v: number }[]>;
  } | null;
  census: { byIso: Record<string, { country: string; n: number }> } | null;
};

/** Migration › Data — TS012 by place (hierarchy as published). */
export type BirthDetailedPack = {
  places: {
    code: string;
    name: string;
    /** All usual residents (TS012 total); null if not published. */
    total: number | null;
    rows: { kind: string; birthplace: string; parent: string; level: number; leaf: boolean; named: boolean; n: number }[];
  }[];
};

/** One row of the nationality name matching table. */
export type NameMatch = {
  /** "ltim" (ONS nationality) or "home_office" (visa nationality). */
  source: string;
  name: string;
  country: string;
  iso3: string;
  /** Census TS012 label, or null when the census does not name the country. */
  census: string | null;
  note: string;
};

/** Domain 02 — LTIM flows + internal migration E&W + HO admin (cloud Ready). */
export type MigrationPack = {
  immigration: SeriesPack | null;
  emigration: SeriesPack | null;
  net: SeriesPack | null;
  /** LTIM Table 2 revision-based intervals (YE Jun 2022+). */
  uncertainty: SeriesPack | null;
  /** LTIM Tables 4a/4b reason (EU+ visa / non-EU+ only). */
  reason: SeriesPack | null;
  /** LTIM Tables 7a–7d age and sex. */
  ageSex: SeriesPack | null;
  /** LTIM Tables 3a–3f top ten nationalities (per group and flow). */
  nationality: SeriesPack | null;
  /** ONS internal migration YE Jun 2025 (LAD23) — Journeys. */
  internal: SeriesPack | null;
  /** Internal migration by age/sex (T3/T7). */
  internalAgeSex: SeriesPack | null;
  /** Region origin–destination matrix (T6). */
  internalOd: SeriesPack | null;
  /** LA×LA origin–destination Storage pack (IM2025-T2). */
  internalLaOd: InternalLaOdPack | null;
  /** LA boundaries (names + bounds; paths stream from shared tiles) — Within Britain maps. */
  geometry: Geometry | null;
  /** Residents › Birthplace that stands out (null until every read succeeds). */
  birthStandout: BirthStandoutPack | null;
  /** Residents › Birthplace by place: England and Wales top six, each region top three (null until every read succeeds). */
  birthRegions: BirthRegionPack | null;
  birthLinks: BirthLinksPack | null;
  nationalityCounts: NationalityCountsPack | null;
  /** Earlier records — LTIM Table 2.02 (survey, discontinued after 2019), two classifications. */
  historical: SeriesPack | null;
  /** Data view: Census 2021 detailed country of birth for E&W, England, Wales and regions. */
  birthDetailed: BirthDetailedPack | null;
  /** Data view: nationality / Home Office names matched to census country of birth (label match only). */
  nameMatches: NameMatch[] | null;
  /** All usual residents of England and Wales on Census Day 2021 (TS015), for shares. */
  censusTotalEw: number | null;
  /** Home Office immigration system headlines (visas / asylum / settlement). */
  homeOffice: SeriesPack | null;
  /** Census 2021 country of birth (E&W) — resident stocks. */
  censusBirth: SeriesPack | null;
  /** Census 2021 country of birth (NI, MS-A16) — resident stocks. */
  censusBirthNi: SeriesPack | null;
  /** Census 2021 passports held (E&W) — resident stocks. */
  censusPassports: SeriesPack | null;
  /** Census 2021 year of arrival (E&W) — resident stocks. */
  censusArrival: SeriesPack | null;
  /**
   * People 01 Follow — MYEB5 components (international in/out/net).
   * Not a Domain 02 ingest; used on Ledger › Mid-year change only.
   */
  components: SeriesPack | null;
};

export type PeopleDomainId =
  | "population"
  | "migration"
  | "households"
  | "health"
  | "nhs"
  | "education"
  | "inequality"
  | "communities"
  | "wellbeing"
  | "life-stages";

/** Rail order 01–10 (People G1 taxonomy). */
export const PEOPLE_DOMAIN_IDS: PeopleDomainId[] = [
  "population",
  "migration",
  "households",
  "health",
  "nhs",
  "education",
  "inequality",
  "communities",
  "wellbeing",
  "life-stages",
];

/** Domain 03 — LFS families & households + census composition (cloud Ready). */
export type HouseholdsPack = {
  families: SeriesPack | null;
  composition: SeriesPack | null;
  /** Census 2021 council boundaries (331 shapes) for the Map — loaded with the domain pack. */
  geometry: Geometry | null;
  /** Bounds and label points for those 331 councils (the 2021 places file). Null when geometry is null. */
  places: Record<string, Place> | null;
};

/** Domain 04 — life expectancy packs that arrive with the page. Deaths and deprivation load in the browser per tab. */
export type HealthPack = {
  /** UK period life expectancy at birth. */
  lifeAtBirth: SeriesPack | null;
  /** UK and nations, at birth and at 65. */
  nations: SeriesPack | null;
  /** Healthy life expectancy, UK and nations, at birth and at 65. */
  hle: SeriesPack | null;
  /** LAD boundaries for AreaMap — loaded with the domain pack. */
  geometry: Geometry | null;
};

/** Domain 06 — Education Wave A England series that arrive with the page (small national extracts). */
export type EducationPack = {
  pupils: SeriesPack | null;
  fsm: SeriesPack | null;
  absence: SeriesPack | null;
  persistentAbsence: SeriesPack | null;
  ks2: SeriesPack | null;
  gcse: SeriesPack | null;
  attainment8: SeriesPack | null;
  destinations: SeriesPack | null;
};

/** Domains with a drawn canvas and cloud-loaded Ready series. */
export const PEOPLE_READY_DOMAINS: ReadonlySet<PeopleDomainId> = new Set<PeopleDomainId>([
  "population",
  "migration",
  "households",
  "health",
  "education",
]);

export const PEOPLE_STAGE_EMPTY = {
  preparation: {
    label: "In preparation",
    hint: "This domain is still being drawn. Ready series will appear here once they pass validation.",
  },
} as const;
