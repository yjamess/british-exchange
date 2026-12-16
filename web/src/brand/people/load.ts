/**
 * People data loaders — cloud only (Exchange API → Supabase Postgres / Storage).
 * Never fall back to laptop `data/people/**` for Ready series.
 */

import {
  fetchIndicator,
  fetchObservations,
  fetchPackJson,
  type IndicatorMeta,
  type Observation,
} from "@/lib/api";
import { createDomainCache } from "@/lib/domain-cache";
import { loadGeometry } from "@/brand/housing/atlas/server";
import { packsFor } from "./domain-sources";
import { loadCensusBoundaries } from "./households-boundaries";
import { loadBirthRegions, loadBirthStandout } from "./birth-standout";
import { loadNationalityCounts } from "./nationality-counts";
import { loadBirthDetailed, loadNameMatches } from "./data-tables";
import { LIFE_PLACES } from "./health-model";
import type {
  EducationPack,
  HealthPack,
  HouseholdsPack,
  InternalLaOdPack,
  MigrationPack,
  PeopleDomainId,
  PopulationAtlasPack,
  PopulationFiguresPack,
  PopulationPack,
  SeriesPack,
} from "./types";

const FALLBACK: IndicatorMeta = {
  indicator_id: "",
  title: "",
  sector: "people-society",
  publisher: "ONS",
  source_url: "",
  series_id: "",
  geography: "United Kingdom",
  frequency: "annual",
  unit: "",
  definition: "",
  licence: "Open Government Licence v3.0",
  caveats: "",
  revision_notes: "",
  notion_registry_url: "",
};

async function loadSeriesPack(
  id: string,
  params: Record<string, string> = {},
): Promise<SeriesPack | null> {
  const attempt = async (): Promise<SeriesPack> => {
    const [meta, obs] = await Promise.all([
      fetchIndicator(id),
      fetchObservations(id, { limit: "10000", ...params }),
    ]);
    const sourceVersion = obs.observations.find((r) => r.source_version)?.source_version ?? "";
    return { meta, observations: obs.observations, sourceVersion };
  };
  try {
    return await attempt();
  } catch (first) {
    try {
      return await attempt();
    } catch (err) {
      console.error(`people loadSeriesPack(${id}) failed after retry`, err ?? first);
      void FALLBACK;
      return null;
    }
  }
}

/** One series read in parts (each request under the API's 10,000-row cap), merged into one pack. */
async function loadSeriesParts(id: string, parts: Record<string, string>[]): Promise<SeriesPack | null> {
  const packs = await Promise.all(parts.map((params) => loadSeriesPack(id, params)));
  if (packs.some((p) => p == null)) {
    console.error(`people loadSeriesParts(${id}): a part failed; series withheld rather than shown incomplete`);
    return null;
  }
  const first = packs[0]!;
  return { meta: first.meta, observations: packs.flatMap((p) => p!.observations), sourceVersion: first.sourceVersion };
}

async function loadAtlas(): Promise<PopulationAtlasPack | null> {
  try {
    return await fetchPackJson<PopulationAtlasPack>("people.population");
  } catch (err) {
    console.error("people loadAtlas(people.population) failed", err);
    return null;
  }
}

async function loadFigures(): Promise<PopulationFiguresPack | null> {
  try {
    return await fetchPackJson<PopulationFiguresPack>("people.population-figures");
  } catch (err) {
    console.error("people loadFigures(people.population-figures) failed", err);
    return null;
  }
}

export async function loadPopulation(): Promise<PopulationPack> {
  const [
    uk,
    nations,
    ageStructure,
    components,
    dependency,
    fertility,
    projections,
    nationProjections,
    density,
    longRun,
    atlas,
    figures,
    geometry,
  ] = await Promise.all([
    loadSeriesPack("uk-population-estimate"),
    loadSeriesPack("population-by-uk-nation"),
    loadSeriesPack("population-age-structure"),
    loadSeriesPack("population-components-of-change"),
    loadSeriesPack("population-dependency-ratio"),
    loadSeriesPack("total-fertility-rate-england-wales"),
    loadSeriesPack("national-population-projections"),
    loadSeriesPack("population-projections-by-uk-nation"),
    loadSeriesPack("population-density"),
    loadSeriesPack("population-estimate-long-run"),
    loadAtlas(),
    loadFigures(),
    loadGeometry()
      .then((g) => ({
        // AreaMap only needs codes + names for tile filters; drop SVG paths from the wire.
        shapes: g.shapes.map((sh) => ({
          code: sh.code,
          name: sh.name,
          path: "",
          bounds: sh.bounds,
        })),
        source: g.source,
      }))
      .catch((err: unknown) => {
        console.error("people loadGeometry failed", err);
        return null;
      }),
  ]);
  return {
    uk,
    nations,
    ageStructure,
    components,
    dependency,
    fertility,
    projections,
    nationProjections,
    density,
    longRun,
    atlas,
    figures,
    geometry,
  };
}

export type PeopleData = {
  population: PopulationPack;
  migration: MigrationPack;
  households: HouseholdsPack;
  health: HealthPack;
  education: EducationPack;
};

const EMPTY_POPULATION: PopulationPack = {
  uk: null,
  nations: null,
  ageStructure: null,
  components: null,
  dependency: null,
  fertility: null,
  projections: null,
  nationProjections: null,
  density: null,
  longRun: null,
  atlas: null,
  figures: null,
  geometry: null,
};

const EMPTY_MIGRATION: MigrationPack = {
  immigration: null,
  emigration: null,
  net: null,
  uncertainty: null,
  reason: null,
  ageSex: null,
  nationality: null,
  internal: null,
  internalAgeSex: null,
  internalOd: null,
  internalLaOd: null,
  homeOffice: null,
  censusBirth: null,
  censusBirthNi: null,
  censusPassports: null,
  censusArrival: null,
  components: null,
  geometry: null,
  birthStandout: null,
  birthRegions: null,
  birthLinks: null,
  nationalityCounts: null,
  censusTotalEw: null,
  historical: null,
  birthDetailed: null,
  nameMatches: null,
};

const EMPTY_HOUSEHOLDS: HouseholdsPack = {
  families: null,
  composition: null,
  geometry: null,
  places: null,
};

const EMPTY_HEALTH: HealthPack = {
  lifeAtBirth: null,
  nations: null,
  hle: null,
  geometry: null,
};

const EMPTY_EDUCATION: EducationPack = {
  pupils: null,
  fsm: null,
  absence: null,
  persistentAbsence: null,
  ks2: null,
  gcse: null,
  attainment8: null,
  destinations: null,
};

const EMPTY: PeopleData = {
  population: EMPTY_POPULATION,
  migration: EMPTY_MIGRATION,
  households: EMPTY_HOUSEHOLDS,
  health: EMPTY_HEALTH,
  education: EMPTY_EDUCATION,
};

export async function loadMigration(): Promise<MigrationPack> {
  const [
    immigration,
    emigration,
    net,
    uncertainty,
    reason,
    ageSex,
    nationality,
    homeOffice,
    ewArrival,
    components,
  ] = await Promise.all([
    loadSeriesPack("long-term-international-immigration"),
    loadSeriesPack("long-term-international-emigration"),
    loadSeriesPack("long-term-international-net-migration"),
    loadSeriesPack("ltim-migration-uncertainty"),
    loadSeriesPack("ltim-migration-by-reason"),
    loadSeriesPack("ltim-migration-by-age-sex"),
    loadSeriesPack("ltim-migration-by-nationality"),
    loadSeriesPack("home-office-immigration-system"),
    // Only the England and Wales total (TS015), for the share line in Nationalities' three counts.
    loadSeriesPack("census-year-of-arrival", { geography_code: "K04000001" }),
    loadSeriesPack("population-components-of-change"),
  ]);
  const ewTotal =
    (ewArrival?.observations ?? []).find(
      (r) => r.value != null && /(^|;)\s*kind=total(;|$)/.test(r.notes ?? ""),
    )?.value ?? null;
  const [historical, nameMatches] = await Promise.all([
    // The indicator holds two geographies, the UK and England and Wales (about 7.3 MB together).
    // Earlier records only ever reads the UK rows (`area=uk`), so ask for those and halve the
    // download. It also keeps the request well under the API's 10,000-row cap (9,775 in all).
    loadSeriesPack("ltim-historical-country-of-residence", { geography_code: "K02000001" }),
    loadNameMatches(),
  ]);
  const nationalityCounts = await loadNationalityCounts().catch((err: unknown) => {
    console.error("people loadNationalityCounts failed", err);
    return null;
  });
  return {
    historical,
    // Census resident stocks come from loadBornAbroad, merged in buildPeople.
    birthDetailed: null,
    nameMatches,
    nationalityCounts,
    censusTotalEw: ewTotal,
    birthStandout: null,
    birthRegions: null,
    birthLinks: null,
    geometry: null,
    immigration,
    emigration,
    net,
    uncertainty,
    reason,
    ageSex,
    nationality,
    // Internal moves come from loadMoving, merged in buildPeople.
    internal: null,
    internalAgeSex: null,
    internalOd: null,
    internalLaOd: null,
    homeOffice,
    censusBirth: null,
    censusBirthNi: null,
    censusPassports: null,
    censusArrival: null,
    components,
  };
}

/**
 * Migration › Born abroad: Census 2021 resident stocks — country of birth (England and Wales,
 * Northern Ireland), passports, year of arrival, the detailed table — and LA geometry for the
 * birthplace map, in the Migration pack shape (merged into the Migration pack by buildPeople).
 */
export async function loadBornAbroad(): Promise<MigrationPack> {
  const [censusBirth, censusBirthNi, censusPassports, censusArrival, geometry] = await Promise.all([
    loadSeriesPack("census-country-of-birth"),
    loadSeriesPack("ni-census-country-of-birth"),
    loadSeriesPack("census-passports-held"),
    loadSeriesPack("census-year-of-arrival"),
    loadGeometry()
      .then((g) => ({
        shapes: g.shapes.map((sh) => ({ code: sh.code, name: sh.name, path: "", bounds: sh.bounds })),
        source: g.source,
      }))
      .catch((err: unknown) => {
        console.error("people loadBornAbroad geometry failed", err);
        return null;
      }),
  ]);
  // Stands-out birthplace needs TS015 totals first; it reads TS012 one country at a time (cached with the domain).
  const totals = new Map<string, number>();
  for (const r of censusArrival?.observations ?? []) {
    if (r.value != null && /(^|;)\s*kind=total(;|$)/.test(r.notes ?? "")) totals.set(r.geography_code, r.value);
  }
  const [birthDetailed, birthStandout, birthRegions] = await Promise.all([
    loadBirthDetailed().catch((err: unknown) => {
      console.error("people loadBirthDetailed failed", err);
      return null;
    }),
    totals.size
      ? loadBirthStandout(totals).catch((err: unknown) => {
          console.error("people loadBirthStandout failed", err);
          return null;
        })
      : Promise.resolve(null),
    loadBirthRegions().catch((err: unknown) => {
      console.error("people loadBirthRegions failed", err);
      return null;
    }),
  ]);
  return {
    ...EMPTY_MIGRATION,
    censusBirth,
    censusBirthNi,
    censusPassports,
    censusArrival,
    geometry,
    birthDetailed,
    birthStandout,
    birthRegions: birthRegions?.regions ?? null,
    birthLinks: birthRegions?.links ?? null,
    censusTotalEw: totals.get("K04000001") ?? null,
  };
}

export async function loadHouseholds(): Promise<HouseholdsPack> {
  // The Census counted the 331 councils of 2021, so the Map draws the 2021 boundaries, not the shared 2025 set.
  const [families, composition, boundaries] = await Promise.all([
    loadSeriesPack("families-and-households"),
    loadSeriesPack("census-household-composition"),
    loadCensusBoundaries().catch((err: unknown) => {
      console.error("people loadHouseholds 2021 boundaries failed", err);
      return null;
    }),
  ]);
  return {
    families,
    composition,
    geometry: boundaries?.geometry ?? null,
    places: boundaries?.places ?? null,
  };
}

/**
 * Health: the life-expectancy series that arrive with the page, and LA geometry for the Map.
 * The deaths and deprivation series are large, so those tabs read their own rows in the browser.
 */
export async function loadHealth(): Promise<HealthPack> {
  const [lifeAtBirth, nations, hle, geometry] = await Promise.all([
    loadSeriesPack("life-expectancy-at-birth"),
    // Each part is one age, so every request stays under the API's 10,000-row cap.
    loadSeriesParts(
      "life-expectancy-nations-ages",
      ["0", "65"].map((category) => ({ category })),
    ),
    // At birth and at 65 for the UK and each nation: one request per place and age band.
    loadSeriesParts(
      "healthy-life-expectancy-uk",
      LIFE_PLACES.flatMap((place) =>
        ["<1", "65 to 69"].map((category) => ({ geography_code: place.code, category })),
      ),
    ),
    loadGeometry()
      .then((g) => ({
        shapes: g.shapes.map((sh) => ({ code: sh.code, name: sh.name, path: "", bounds: sh.bounds })),
        source: g.source,
      }))
      .catch((err: unknown) => {
        console.error("people loadHealth geometry failed", err);
        return null;
      }),
  ]);
  return { lifeAtBirth, nations, hle, geometry };
}

/**
 * Education Wave A: eight England national series (under 400 rows together). Loaded with the
 * page; tabs can also refetch via `useEducationRows` if a pack field is empty.
 */
export async function loadEducation(): Promise<EducationPack> {
  const [pupils, fsm, absence, persistentAbsence, ks2, gcse, attainment8, destinations] =
    await Promise.all([
      loadSeriesPack("school-pupils-headcount-england"),
      loadSeriesPack("school-fsm-eligibility-england"),
      loadSeriesPack("pupil-absence-overall-england"),
      loadSeriesPack("pupil-persistent-absence-england"),
      loadSeriesPack("ks2-expected-standard-rwm-england"),
      loadSeriesPack("gcse-grade-4-english-maths"),
      loadSeriesPack("ks4-attainment-8-england"),
      loadSeriesPack("ks4-sustained-destinations-england"),
    ]);
  return { pupils, fsm, absence, persistentAbsence, ks2, gcse, attainment8, destinations };
}

/**
 * Migration › Within Britain: internal-migration series and LA geometry, in the Migration pack
 * shape (merged into the Migration pack by buildPeople).
 */
export async function loadMoving(): Promise<MigrationPack> {
  const [internal, internalAgeSex, internalOd, internalLaOd, geometry] = await Promise.all([
    loadSeriesPack("internal-migration-england-wales"),
    // 56k rows: the API returns at most 10,000 per call, so read it by flow and sex (each under the cap).
    loadSeriesParts(
      "internal-migration-age-sex",
      ["inflow", "outflow", "net"].flatMap((category) =>
        ["all", "male", "female"].map((demographic) => ({ category, demographic })),
      ),
    ),
    loadSeriesPack("internal-migration-region-od"),
    fetchPackJson<InternalLaOdPack>("people.internal-migration-la-od").catch((err: unknown) => {
      console.error("people loadMoving la-od pack failed", err);
      return null;
    }),
    loadGeometry()
      .then((g) => ({
        shapes: g.shapes.map((sh) => ({ code: sh.code, name: sh.name, path: "", bounds: sh.bounds })),
        source: g.source,
      }))
      .catch((err: unknown) => {
        console.error("people loadMoving geometry failed", err);
        return null;
      }),
  ]);
  return { ...EMPTY_MIGRATION, internal, internalAgeSex, internalOd, internalLaOd, geometry };
}

/** Hydrate only the selected domain's packs. */
export function loadPeople(domain: PeopleDomainId): Promise<PeopleData> {
  return peopleDomainCache.get(domain);
}

export const peopleDomainCache = createDomainCache<PeopleDomainId, PeopleData>(async (domain) => {
  const data = await buildPeople(domain);
  const needed = packsFor(domain);
  const complete =
    needed.length === 0 ||
    needed.every((key) => {
      if (key === "population") {
        const p = data.population;
        return Boolean(p.uk || p.nations || p.ageStructure || p.atlas);
      }
      if (key === "migration") {
        const m = data.migration;
        return Boolean(
          m.immigration ||
            m.emigration ||
            m.net ||
            m.uncertainty ||
            m.reason ||
            m.ageSex ||
            m.homeOffice ||
            m.internal ||
            m.internalLaOd ||
            m.censusBirth ||
            m.censusArrival ||
            m.components,
        );
      }
      if (key === "households") {
        return Boolean(data.households.families || data.households.composition);
      }
      if (key === "health") {
        return Boolean(data.health.lifeAtBirth || data.health.nations || data.health.hle);
      }
      if (key === "education") {
        const e = data.education;
        return Boolean(
          e.pupils ||
            e.fsm ||
            e.absence ||
            e.persistentAbsence ||
            e.ks2 ||
            e.gcse ||
            e.attainment8 ||
            e.destinations,
        );
      }
      return false;
    });
  return { data, complete };
});

async function buildPeople(domain: PeopleDomainId): Promise<PeopleData> {
  const needed = new Set(packsFor(domain));
  if (needed.has("population")) return { ...EMPTY, population: await loadPopulation() };
  if (needed.has("migration")) {
    // Migration and mobility reads three groups in parallel: international flows and the Home Office
    // (loadMigration), internal moves for Within Britain (loadMoving) and Census stocks for Born
    // abroad (loadBornAbroad). Both of the last two carry the same LA geometry.
    const [m, moving, born] = await Promise.all([loadMigration(), loadMoving(), loadBornAbroad()]);
    return {
      ...EMPTY,
      migration: {
        ...m,
        internal: moving.internal,
        internalAgeSex: moving.internalAgeSex,
        internalOd: moving.internalOd,
        internalLaOd: moving.internalLaOd,
        geometry: moving.geometry ?? born.geometry,
        censusBirth: born.censusBirth,
        censusBirthNi: born.censusBirthNi,
        censusPassports: born.censusPassports,
        censusArrival: born.censusArrival,
        birthDetailed: born.birthDetailed,
        birthStandout: born.birthStandout,
        birthRegions: born.birthRegions,
        birthLinks: born.birthLinks,
        censusTotalEw: born.censusTotalEw ?? m.censusTotalEw,
      },
    };
  }
  if (needed.has("households")) return { ...EMPTY, households: await loadHouseholds() };
  if (needed.has("health")) return { ...EMPTY, health: await loadHealth() };
  if (needed.has("education")) return { ...EMPTY, education: await loadEducation() };
  return EMPTY;
}

export function latestFinite(rows: Observation[]): Observation | null {
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i]!;
    if (row.value != null && Number.isFinite(row.value)) return row;
  }
  return null;
}
