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
import type {
  PeopleDomainId,
  PopulationAtlasPack,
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

async function loadAtlas(): Promise<PopulationAtlasPack | null> {
  try {
    return await fetchPackJson<PopulationAtlasPack>("people.population");
  } catch (err) {
    console.error("people loadAtlas(people.population) failed", err);
    return null;
  }
}

export async function loadPopulation(): Promise<PopulationPack> {
  const [uk, nations, ageStructure, atlas, geometry] = await Promise.all([
    loadSeriesPack("uk-population-estimate"),
    loadSeriesPack("population-by-uk-nation"),
    loadSeriesPack("population-age-structure"),
    loadAtlas(),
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
  return { uk, nations, ageStructure, atlas, geometry };
}

export type PeopleData = {
  population: PopulationPack;
};

const EMPTY_POPULATION: PopulationPack = {
  uk: null,
  nations: null,
  ageStructure: null,
  atlas: null,
  geometry: null,
};

const EMPTY: PeopleData = {
  population: EMPTY_POPULATION,
};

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
      return false;
    });
  return { data, complete };
});

async function buildPeople(domain: PeopleDomainId): Promise<PeopleData> {
  const needed = new Set(packsFor(domain));
  if (needed.has("population")) return { ...EMPTY, population: await loadPopulation() };
  return EMPTY;
}

export function latestFinite(rows: Observation[]): Observation | null {
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i]!;
    if (row.value != null && Number.isFinite(row.value)) return row;
  }
  return null;
}
