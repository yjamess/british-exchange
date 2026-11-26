import type { IndicatorMeta, Observation } from "@/lib/api";
import type { Geometry } from "../housing/atlas/model";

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

export type PopulationPack = {
  uk: SeriesPack | null;
  nations: SeriesPack | null;
  ageStructure: SeriesPack | null;
  atlas: PopulationAtlasPack | null;
  /** LAD boundaries for AreaMap — loaded on the server with the domain pack. */
  geometry: Geometry | null;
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

/** Domains with a drawn canvas and cloud-loaded Ready series. */
export const PEOPLE_READY_DOMAINS: ReadonlySet<PeopleDomainId> = new Set<PeopleDomainId>(["population"]);

export const PEOPLE_STAGE_EMPTY = {
  preparation: {
    label: "In preparation",
    hint: "This domain is still being drawn. Ready series will appear here once they pass validation.",
  },
} as const;
