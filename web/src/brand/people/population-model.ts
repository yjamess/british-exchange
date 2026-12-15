/**
 * Domain 01 Population helpers — filter Ready observations into chart points.
 * Prefer typed dimensions (demographic / category) over parsing notes.
 * Official docs: Observation dimensions come from structured notes
 * (docs/connector-contract.md).
 */

import type { Observation } from "@/lib/api";
import { finalPts, toT, type Pt } from "../data";
import type { Area } from "../housing/atlas/model";
import type { PopulationAtlasPack, SeriesPack } from "./types";

export const AGE_BANDS = ["0-15", "16-64", "65+"] as const;
export type AgeBand = (typeof AGE_BANDS)[number];

export const BAND_LABELS: Record<AgeBand, string> = {
  "0-15": "0 to 15",
  "16-64": "16 to 64",
  "65+": "65 and over",
};

export const NATION_CODES = [
  { code: "K02000001", label: "United Kingdom" },
  { code: "E92000001", label: "England" },
  { code: "W92000004", label: "Wales" },
  { code: "S92000003", label: "Scotland" },
  { code: "N92000002", label: "Northern Ireland" },
] as const;

/** Drop missing / non-finite — People charts never invent zeros. */
export function usableObs(rows: Observation[]): Observation[] {
  return rows.filter((r) => r.value != null && Number.isFinite(r.value));
}

export function dimOf(r: Observation): { demographic: string; category: string } {
  return {
    demographic: r.dimensions?.demographic ?? "",
    category: r.dimensions?.category ?? "",
  };
}

/** Mid-year ISO → fractional year for TimeChart (June ≈ 0.4167). */
export function annualPoints(rows: Observation[]): Pt[] {
  return finalPts(
    usableObs(rows).map((r) => ({
      t: toT(r.period_start),
      v: r.value as number,
      provisional: r.observation_status === "provisional",
    })),
  );
}

export function filterGeo(rows: Observation[], code: string): Observation[] {
  return rows.filter((r) => r.geography_code === code);
}

export function filterSex(rows: Observation[], sex: string): Observation[] {
  return rows.filter((r) => dimOf(r).demographic === sex);
}

export function filterBand(rows: Observation[], band: AgeBand): Observation[] {
  return rows.filter((r) => dimOf(r).category === band);
}

/** MYEB5 component kinds (API category from notes kind=). */
export const COMPONENT_KINDS = [
  "population_opening",
  "births",
  "deaths",
  "natural_change",
  "internal_net",
  "international_in",
  "international_out",
  "international_net",
  "other_change",
  "population_closing",
] as const;

export type ComponentKind = (typeof COMPONENT_KINDS)[number];

export const COMPONENT_LABELS: Record<ComponentKind, string> = {
  population_opening: "Opening population",
  births: "Births",
  deaths: "Deaths",
  natural_change: "Natural change",
  internal_net: "Net internal migration",
  international_in: "International immigration",
  international_out: "International emigration",
  international_net: "Net international migration",
  other_change: "Other change",
  population_closing: "Closing population",
};

/** Flow kinds shown as signed contribution bars for one mid-year. */
export const EQUATION_FLOW_KINDS: ComponentKind[] = [
  "natural_change",
  "international_net",
  "internal_net",
  "other_change",
];

export function filterKind(rows: Observation[], kind: ComponentKind): Observation[] {
  return rows.filter((r) => dimOf(r).category === kind);
}

/** NPP scenario codes (API category from notes kind=). */
export const PROJECTION_SCENARIOS = [
  "principal",
  "high_fertility",
  "low_fertility",
  "high_migration",
  "low_migration",
  "high_population",
  "low_population",
] as const;

export type ProjectionScenario = (typeof PROJECTION_SCENARIOS)[number];

export const PROJECTION_LABELS: Record<ProjectionScenario, string> = {
  principal: "Principal",
  high_fertility: "High fertility",
  low_fertility: "Low fertility",
  high_migration: "High migration",
  low_migration: "Low migration",
  high_population: "High population",
  low_population: "Low population",
};

export type ProjectionBundle = "principal" | "fertility" | "migration" | "population" | "all";

export const PROJECTION_BUNDLES: Record<ProjectionBundle, ProjectionScenario[]> = {
  principal: ["principal"],
  fertility: ["principal", "high_fertility", "low_fertility"],
  migration: ["principal", "high_migration", "low_migration"],
  population: ["principal", "high_population", "low_population"],
  all: [...PROJECTION_SCENARIOS],
};

export function filterScenario(rows: Observation[], scenario: ProjectionScenario): Observation[] {
  return rows.filter((r) => dimOf(r).category === scenario);
}

/** Keep projection points through an inclusive calendar year. */
export function pointsThroughYear(points: Pt[], throughYear: number): Pt[] {
  return points.filter((p) => Math.floor(p.t) <= throughYear);
}

export function componentValue(
  rows: Observation[],
  year: number,
  kind: ComponentKind,
): number | null {
  const row = usableObs(filterKind(rows, kind)).find(
    (r) => Number(r.period_start.slice(0, 4)) === year,
  );
  return row?.value ?? null;
}

export function latestRow(rows: Observation[]): Observation | null {
  const ok = usableObs(rows);
  return ok.length ? ok[ok.length - 1]! : null;
}

/** Whole people with thousands separators and a true minus "−" for negatives. */
export function fmtPeople(v: number): string {
  const n = Math.round(v);
  return `${n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("en-GB")}`;
}

/** Signed flow: "+4,909" / "−16,156" / "0". */
export function fmtPeopleSigned(v: number): string {
  const n = Math.round(v);
  return `${n > 0 ? "+" : ""}${fmtPeople(n)}`;
}

export function fmtPeopleCompact(v: number): string {
  const sign = v < 0 ? "−" : "";
  const a = Math.abs(v);
  if (a >= 1e6) return `${sign}${(a / 1e6).toFixed(2).replace(/\.?0+$/, "")}m`;
  if (a >= 1e3) return `${sign}${(a / 1e3).toFixed(0)}k`;
  return `${sign}${Math.round(a)}`;
}

/**
 * Audit rule (2026-12-01): mid-2025 is provisional across the population series. Charts drop
 * provisional points (`annualPoints`), so anything that prints a provisional year says so.
 */
export const prov = (provisional: boolean | undefined) => (provisional ? " – provisional" : "");

/** Is any usable observation for `year` (period_start year) provisional? */
export function isProvisionalYear(rows: Observation[], year: number): boolean {
  return usableObs(rows).some(
    (r) => Number(r.period_start.slice(0, 4)) === year && r.observation_status === "provisional",
  );
}

/** Annual points *including* provisional ones (flagged) — for figure strips, never for charts. */
export function annualPointsAll(rows: Observation[]): Pt[] {
  return usableObs(rows)
    .map((r) => ({ t: toT(r.period_start), v: r.value as number, provisional: r.observation_status === "provisional" }))
    .sort((a, b) => a.t - b.t);
}

export function fmtDensity(v: number): string {
  return `${Math.round(v).toLocaleString("en-GB")} per sq km`;
}

export function fmtChangePct(v: number): string {
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  return `${sign}${Math.abs(v).toFixed(1)}%`;
}

/** Year-on-year % from annual points (latest vs prior). */
export function yoyPct(points: Pt[]): number | null {
  if (points.length < 2) return null;
  const latest = points[points.length - 1]!;
  const prior = points[points.length - 2]!;
  if (!prior.v) return null;
  return ((latest.v - prior.v) / prior.v) * 100;
}

/** % change from first point to latest. */
export function sinceStartPct(points: Pt[]): number | null {
  if (points.length < 2) return null;
  const first = points[0]!;
  const latest = points[points.length - 1]!;
  if (!first.v) return null;
  return ((latest.v - first.v) / first.v) * 100;
}

export function periodYears(points: Pt[]): number[] {
  return [...new Set(points.map((p) => Math.floor(p.t)))].sort((a, b) => a - b);
}

/** Local-authority rows only — nations, regions and counties stay off the LAD atlas. */
export function isLocalAuthority(code: string, geography: string): boolean {
  // ONS LAD / UA / district / borough / council area / LGD codes (not E100 counties).
  if (/^[EWSN]0[6-9]\d{6}$/.test(code)) return true;
  // Scottish council areas are S12 (not S0x) — without this all 32 drop off the Growing map.
  if (/^S12\d{6}$/.test(code)) return true;
  const g = geography.toLowerCase();
  if (
    g.includes("country") ||
    g.includes("region") ||
    g.includes("county") ||
    g.includes("united kingdom")
  ) {
    return false;
  }
  return false;
}

export type GrowingMeasure = "level" | "yoy" | "since-2011" | "density";

/** code → year → people per sq km (from Ready population-density). */
export type DensityByPlace = Record<string, Record<string, number>>;

export function densityByPlace(rows: Observation[]): DensityByPlace {
  const out: DensityByPlace = {};
  for (const r of rows) {
    if (r.value == null || !Number.isFinite(r.value)) continue;
    const year = r.period_start.slice(0, 4);
    const bag = out[r.geography_code] ?? (out[r.geography_code] = {});
    bag[year] = r.value;
  }
  return out;
}

export function densityYears(byPlace: DensityByPlace): number[] {
  const years = new Set<number>();
  for (const bag of Object.values(byPlace)) {
    for (const y of Object.keys(bag)) years.add(Number(y));
  }
  return [...years].sort((a, b) => a - b);
}

export function growingValue(
  pop: Record<string, number>,
  year: number,
  measure: GrowingMeasure,
  dens?: Record<string, number> | null,
): number | null {
  if (measure === "density") {
    const d = dens?.[String(year)];
    return d != null && Number.isFinite(d) ? d : null;
  }
  const cur = pop[String(year)];
  if (cur == null || !Number.isFinite(cur)) return null;
  if (measure === "level") return cur;
  if (measure === "yoy") {
    const prev = pop[String(year - 1)];
    if (prev == null || !prev) return null;
    return ((cur - prev) / prev) * 100;
  }
  const base = pop["2011"];
  if (base == null || !base) return null;
  return ((cur - base) / base) * 100;
}

/** Build Housing-style Area rows for AreaMap (single index = selected year reading). */
export function atlasAreas(
  pack: PopulationAtlasPack,
  year: number,
  measure: GrowingMeasure,
  densByPlace?: DensityByPlace,
): Area[] {
  return pack.places
    .filter((p) => isLocalAuthority(p.code, p.geography))
    .map((p) => ({
      code: p.code,
      name: p.label,
      level: "local" as const,
      values: [growingValue(p.population, year, measure, densByPlace?.[p.code])],
    }));
}

export function atlasRankRows(
  pack: PopulationAtlasPack,
  year: number,
  measure: GrowingMeasure,
  densByPlace?: DensityByPlace,
): { id: string; label: string; v: number }[] {
  return pack.places
    .filter((p) => isLocalAuthority(p.code, p.geography))
    .map((p) => {
      const v = growingValue(p.population, year, measure, densByPlace?.[p.code]);
      return { id: p.code, label: p.label, v: v ?? 0, missing: v == null };
    })
    .filter((r) => !r.missing)
    .sort((a, b) => b.v - a.v);
}

export function packSourceVersion(...packs: Array<SeriesPack | null>): string {
  for (const p of packs) {
    if (p?.sourceVersion) return p.sourceVersion;
  }
  return "";
}
