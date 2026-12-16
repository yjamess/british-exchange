/**
 * Real figures for the Population Equation motion lab — cloud only (Exchange API → Supabase).
 * ONS MYEB5 components of change (UK + four nations, years to mid-2012 … mid-2025) and the
 * fixed figure spots from `people.population-figures` (lon/lat, projected here to the
 * uk-nations-display frame so figures stand on the same outline the lab draws).
 */

import { fetchObservations, fetchPackJson, type Observation } from "@/lib/api";
import type { PopulationFiguresPack } from "@/brand/people/types";

export type Flows = {
  year: number;
  opening: number;
  closing: number;
  births: number;
  deaths: number;
  intIn: number;
  intOut: number;
  /** Moves between the four nations (zero-ish for the UK). */
  ukIn: number;
  ukOut: number;
  other: number;
};

export type PlaceId = "K02000001" | "E92000001" | "W92000004" | "S92000003" | "N92000002";
export const PLACES: { id: PlaceId; label: string; prefix: string }[] = [
  { id: "K02000001", label: "United Kingdom", prefix: "" },
  { id: "E92000001", label: "England", prefix: "E" },
  { id: "W92000004", label: "Wales", prefix: "W" },
  { id: "S92000003", label: "Scotland", prefix: "S" },
  { id: "N92000002", label: "Northern Ireland", prefix: "N" },
];

export type EquationData = {
  flows: Partial<Record<PlaceId, Flows[]>>;
  /** Spots in display px (uk-nations-display frame), tagged by nation letter. */
  spots: { x: number; y: number; n: string }[];
  perFigure: number;
  source: string;
};

function kindOf(n: string | undefined): string {
  return /kind=([a-z_]+)/.exec(n ?? "")?.[1] ?? "";
}

/** Same affine as regions.connectors.housing_boundaries.write_display_geometry for the UK nations. */
const K = Math.cos((55 * Math.PI) / 180);
const MIN_X = -4.961433784518083;
const MIN_Y = -60.8608667553459;
const SCALE = 76.51304364484399;
const X0 = 151.49468795386895;
export const project = (lon: number, lat: number) => ({ x: X0 + (lon * K - MIN_X) * SCALE, y: 20 + (-lat - MIN_Y) * SCALE });

export async function loadEquation(): Promise<EquationData> {
  let rows: Observation[] = [];
  try {
    rows = (await fetchObservations("population-components-of-change", { limit: "10000" })).observations;
  } catch {
    rows = [];
  }
  const by = new Map<string, Partial<Flows>>();
  for (const r of rows) {
    if (r.value == null || !Number.isFinite(r.value)) continue;
    const year = Number(r.period_end.slice(0, 4));
    const key = `${r.geography_code}|${year}`;
    const f = by.get(key) ?? { year };
    const v = r.value;
    switch (kindOf(r.notes)) {
      case "population_opening": f.opening = v; break;
      case "population_closing": f.closing = v; break;
      case "births": f.births = v; break;
      case "deaths": f.deaths = v; break;
      case "international_in": f.intIn = v; break;
      case "international_out": f.intOut = v; break;
      case "internal_in": f.ukIn = v; break;
      case "internal_out": f.ukOut = v; break;
      case "other_change": f.other = v; break;
    }
    by.set(key, f);
  }
  const flows: EquationData["flows"] = {};
  for (const p of PLACES) {
    const list: Flows[] = [];
    for (const [key, f] of by) {
      if (!key.startsWith(`${p.id}|`)) continue;
      if (f.opening == null || f.closing == null || f.births == null || f.deaths == null) continue;
      list.push({
        year: f.year!,
        opening: f.opening,
        closing: f.closing,
        births: f.births,
        deaths: f.deaths,
        intIn: f.intIn ?? 0,
        intOut: f.intOut ?? 0,
        ukIn: f.ukIn ?? 0,
        ukOut: f.ukOut ?? 0,
        other: f.other ?? 0,
      });
    }
    if (list.length) flows[p.id] = list.sort((a, b) => a.year - b.year);
  }

  let spots: EquationData["spots"] = [];
  let perFigure = 10_000;
  try {
    const pack = await fetchPackJson<PopulationFiguresPack>("people.population-figures");
    perFigure = pack.per_figure;
    spots = Object.entries(pack.areas).flatMap(([code, list]) =>
      list.map(([lon, lat]) => ({ ...project(lon, lat), n: code[0]! })),
    );
  } catch {
    spots = [];
  }
  return {
    flows,
    spots,
    perFigure,
    source:
      "ONS – Mid-year population estimates, components of change (MYEB5) – UK and nations – years to mid-2012 … mid-2025 – release 1 Oct 2026 – population-components-of-change",
  };
}
