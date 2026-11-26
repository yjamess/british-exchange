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

export function latestRow(rows: Observation[]): Observation | null {
  const ok = usableObs(rows);
  return ok.length ? ok[ok.length - 1]! : null;
}

export function fmtPeople(v: number): string {
  return Math.round(v).toLocaleString("en-GB");
}

export function fmtPeopleCompact(v: number): string {
  if (Math.abs(v) >= 1e6) return `${(v / 1e6).toFixed(2).replace(/\.?0+$/, "")}m`;
  if (Math.abs(v) >= 1e3) return `${(v / 1e3).toFixed(0)}k`;
  return String(Math.round(v));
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

export type GrowingMeasure = "level" | "yoy" | "since-2011";

export function growingValue(
  pop: Record<string, number>,
  year: number,
  measure: GrowingMeasure,
): number | null {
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
): Area[] {
  return pack.places
    .filter((p) => isLocalAuthority(p.code, p.geography))
    .map((p) => ({
      code: p.code,
      name: p.label,
      level: "local" as const,
      values: [growingValue(p.population, year, measure)],
    }));
}

export function atlasRankRows(
  pack: PopulationAtlasPack,
  year: number,
  measure: GrowingMeasure,
): { id: string; label: string; v: number }[] {
  return pack.places
    .filter((p) => isLocalAuthority(p.code, p.geography))
    .map((p) => {
      const v = growingValue(p.population, year, measure);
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
