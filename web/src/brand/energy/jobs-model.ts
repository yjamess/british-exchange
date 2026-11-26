/**
 * Domain 09 — Jobs & Productivity helpers (client-safe).
 * Labour Landscape (national) + Employment Atlas (BRES) + Productivity Machine.
 * Reuses Manufacturing Ready series — jobs ≠ volume index ≠ productivity.
 */

import type { Observation } from "@/lib/api";
import type { ManufacturingPack, SeriesPack } from "./manufacturing-model";

export {
  ASHE_EARNINGS_ID,
  BRES_BY_DIVISION_REGION_ID,
  BRES_EMPLOYEE_JOBS_ID,
  EMPLOYMENT_ID,
  OUTPUT_INDEX_ID,
  OUTPUT_PER_HOUR_ID,
  OUTPUT_PER_JOB_ID,
  PRODUCTIVITY_HOURS_ID,
  bresChangeRanks,
  bresDivisionRowsForBranch,
  bresRankForYear,
  bresRegionCount,
  bresSicCodesForBranch,
  bresUkSum,
  bresYearsOf,
  completeMonthlyYears,
  completeQuarterlyYears,
  employmentSeries,
  employmentYearMean,
  fmtBresThousands,
  fmtIndex,
  fmtJobsThousands,
  listIopBranches,
  outputIndexSeries,
  outputIndexYearMean,
  outputPerJobSeries,
  outputPerJobYearMean,
  pctChange,
  productivityHoursSeries,
  productivityHoursYearMean,
  productivitySeries,
  productivityYearMean,
  yearsOf,
  type IopBranch,
  type IopLevel,
  IOP_LEVELS,
} from "./manufacturing-model";

export type JobsPack = {
  employment: SeriesPack | null;
  output: SeriesPack | null;
  productivity: SeriesPack | null;
  outputPerJob: SeriesPack | null;
  productivityHours: SeriesPack | null;
  asheEarnings: SeriesPack | null;
  bresByRegion: SeriesPack | null;
  bresByDivisionRegion: SeriesPack | null;
  iopByDivision: SeriesPack | null;
};

export const PRODUCTIVITY_MEASURES = ["hour", "job"] as const;
export type ProductivityMeasure = (typeof PRODUCTIVITY_MEASURES)[number];

export const PAY_MEASURES = ["weekly_gross", "hourly_ex_ot"] as const;
export type PayMeasure = (typeof PAY_MEASURES)[number];

export const PAY_SHEETS = ["Full-Time", "All"] as const;
export type PaySheet = (typeof PAY_SHEETS)[number];

export function jobsPackFromManufacturing(m: ManufacturingPack): JobsPack {
  return {
    employment: m.employment,
    output: m.output,
    productivity: m.productivity,
    outputPerJob: m.outputPerJob,
    productivityHours: m.productivityHours,
    asheEarnings: m.asheEarnings,
    bresByRegion: m.bresByRegion,
    bresByDivisionRegion: m.bresByDivisionRegion,
    iopByDivision: m.iopByDivision,
  };
}

export function fmtPctChange(v: number): string {
  const sign = v > 0 ? "+" : v < 0 ? "−" : "";
  return `${sign}${Math.abs(v).toLocaleString("en-GB", { maximumFractionDigits: 1 })}%`;
}

export function fmtGbp(v: number, measure: PayMeasure): string {
  if (measure === "hourly_ex_ot") {
    return `£${v.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `£${v.toLocaleString("en-GB", { maximumFractionDigits: 0 })}`;
}

function noteMap(notes: string | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (notes ?? "").split("; ")) {
    if (!part.includes("=")) continue;
    const i = part.indexOf("=");
    out[part.slice(0, i)] = part.slice(i + 1);
  }
  return out;
}

export type AshePayRow = {
  sic: string;
  label: string;
  classification: "section" | "division";
  median: number;
  annualPctChange: number | null;
};

/** ASHE manufacturing rows for one measure × employee sheet. */
export function ashePayRows(
  rows: Observation[],
  measure: PayMeasure,
  sheet: PaySheet,
): AshePayRow[] {
  const out: AshePayRow[] = [];
  for (const row of rows) {
    if (row.value == null || !Number.isFinite(Number(row.value))) continue;
    const notes = noteMap(row.notes);
    if (notes.measure !== measure || notes.sheet !== sheet) continue;
    const sic = (notes.sic || "").trim();
    if (!sic) continue;
    const classification = notes.classification === "section" ? "section" : "division";
    const changeRaw = notes.annual_pct_change;
    const annualPctChange =
      changeRaw && Number.isFinite(Number(changeRaw)) ? Number(changeRaw) : null;
    out.push({
      sic,
      label: (notes.label || sic).trim(),
      classification,
      median: Number(row.value),
      annualPctChange,
    });
  }
  return out;
}

export function asheSectionMedian(rows: AshePayRow[]): number | null {
  return rows.find((r) => r.classification === "section")?.median ?? null;
}

export function asheSectionChange(rows: AshePayRow[]): number | null {
  return rows.find((r) => r.classification === "section")?.annualPctChange ?? null;
}

/** "repair and installation…" → "Repair and installation…". */
const sentenceLabel = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

/** Plain sentence-case industry name: "MANUFACTURING" → "All manufacturing"; drops "Manufacture of". */
export function asheLabel(r: Pick<AshePayRow, "label" | "classification">): string {
  if (r.classification === "section") return "All manufacturing";
  return sentenceLabel(r.label.replace(/^Manufacture of /i, ""));
}

/** Latest ASHE pay year, from the observations' `period_start`. */
export function asheYear(rows: Observation[]): number | null {
  const ys = rows
    .map((r) => Number(r.period_start.slice(0, 4)))
    .filter((y) => Number.isFinite(y));
  return ys.length ? Math.max(...ys) : null;
}

/**
 * Index base year: read from the unit ("Index 2023=100"); when the unit only says
 * "base year = 100", the complete final year whose mean rounds to 100.0.
 */
export function indexBaseYear(rows: Observation[], perYear: number): number | null {
  const m = rows.find((r) => r.unit)?.unit.match(/(\d{4})\s*=\s*100/);
  if (m) return Number(m[1]);
  const by = new Map<number, number[]>();
  for (const r of rows) {
    if (r.observation_status !== "final" || r.value == null || !Number.isFinite(Number(r.value))) continue;
    const y = Number(r.period_start.slice(0, 4));
    by.set(y, [...(by.get(y) ?? []), Number(r.value)]);
  }
  const hits = [...by.entries()]
    .filter(([, vs]) => vs.length >= perYear)
    .filter(([, vs]) => Math.round((vs.reduce((a, b) => a + b, 0) / vs.length) * 10) === 1000)
    .map(([y]) => y);
  return hits.length ? Math.max(...hits) : null;
}

export type YearMeanRow = { year: number; v: number | null; provisional: boolean };

/**
 * Year means for a table: from the first year with a final value to the last year with a
 * full set of published periods. Years that include provisional periods are marked.
 */
export function yearMeanRows(rows: Observation[], perYear: number): YearMeanRow[] {
  const valued = rows.filter((r) => r.value != null && Number.isFinite(Number(r.value)));
  const firstFinal = valued
    .filter((r) => r.observation_status === "final")
    .reduce<number | null>((m, r) => {
      const y = Number(r.period_start.slice(0, 4));
      return m == null || y < m ? y : m;
    }, null);
  if (firstFinal == null) return [];
  const by = new Map<number, Observation[]>();
  for (const r of valued) {
    const y = Number(r.period_start.slice(0, 4));
    if (y >= firstFinal) by.set(y, [...(by.get(y) ?? []), r]);
  }
  const complete = [...by.entries()].filter(([, rs]) => rs.length >= perYear).map(([y]) => y);
  if (!complete.length) return [];
  const last = Math.max(...complete);
  const out: YearMeanRow[] = [];
  for (let y = firstFinal; y <= last; y++) {
    const rs = by.get(y) ?? [];
    out.push({
      year: y,
      v: rs.length >= perYear ? rs.reduce((s, r) => s + Number(r.value), 0) / rs.length : null,
      provisional: rs.some((r) => r.observation_status !== "final"),
    });
  }
  return out;
}

/** Division ranks by median pay (section C excluded from the bars). */
export function asheDivisionRanks(rows: AshePayRow[]): { id: string; label: string; v: number }[] {
  return rows
    .filter((r) => r.classification === "division")
    .map((r) => ({
      id: r.sic,
      label: asheLabel(r),
      v: r.median,
    }))
    .sort((a, b) => b.v - a.v);
}

/**
 * Division ranks by the annual % change in the median exactly as ONS publishes it.
 * The prior-year pound figure is deliberately not derived here: ASHE publishes the
 * percentage, not last year's median, and a back-calculated £ would read as an ONS value.
 */
export function asheDivisionChangeRanks(
  rows: AshePayRow[],
): { id: string; label: string; v: number }[] {
  return rows
    .filter((r) => r.classification === "division" && r.annualPctChange != null)
    .map((r) => ({
      id: r.sic,
      label: asheLabel(r),
      v: r.annualPctChange!,
    }))
    .sort((a, b) => b.v - a.v);
}
