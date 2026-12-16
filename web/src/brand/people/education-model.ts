/**
 * People Domain 06 (Education & Skills) — Wave A helpers.
 *
 * Pure functions over published DfE England rows. Academic years are plotted at the
 * September start year (2025/26 → 2025) and labelled `2025/26`. Runtime imports are
 * types only so `scripts/education-model.test.mjs` can transpile this file alone.
 *
 * Honesty locks (handover §5): England ≠ UK; pupil ≠ enrolment; FSM universe ≠
 * headcount Total (no independents in FSM); absence = autumn + spring; no Progress 8;
 * provisional dotted; destinations = linked official cohort only.
 */

import type { Observation } from "@/lib/api";
import type { ChartSeries } from "../instrument/TimeChart";

// ---------------------------------------------------------------------------------------------
// Reading the rows
// ---------------------------------------------------------------------------------------------

/** One `key=value` from the semicolon-separated `notes` column ("" when the key is absent). */
export function noteField(notes: string | null | undefined, key: string): string {
  const match = new RegExp(`(?:^|;)\\s*${key}=([^;]*)`).exec(notes ?? "");
  return match ? match[1]!.trim() : "";
}

/** A row with a real number. Missing or cancelled assessments stay gaps, never zero. */
export function hasValue(row: Observation): row is Observation & { value: number } {
  return row.value != null && Number.isFinite(row.value);
}

/** Academic-year start (September calendar year). */
export function academicStart(row: Observation): number {
  return Number(row.period_start.slice(0, 4));
}

/** DfE academic-year label: 2025 → "2025/26". */
export function academicLabel(start: number): string {
  return `${start}/${String((start + 1) % 100).padStart(2, "0")}`;
}

export function academicPoints(rows: Observation[]): { t: number; v: number; provisional?: boolean }[] {
  return rows
    .filter(hasValue)
    .map((r) => ({
      t: academicStart(r),
      v: r.value,
      provisional: r.observation_status === "provisional",
    }))
    .sort((a, b) => a.t - b.t);
}

export function filterPhase(rows: Observation[], phase: string): Observation[] {
  return rows.filter((r) => noteField(r.notes, "phase") === phase);
}

export function filterSeries(rows: Observation[], series: string): Observation[] {
  return rows.filter((r) => noteField(r.notes, "series") === series);
}

export function latestValued(rows: Observation[]): Observation | null {
  const usable = rows.filter(hasValue);
  if (!usable.length) return null;
  return usable.reduce((best, row) => (row.period_end > best.period_end ? row : best));
}

export function spanLabel(rows: Observation[]): string {
  const years = [...new Set(rows.filter(hasValue).map(academicStart))].sort((a, b) => a - b);
  if (!years.length) return "";
  if (years.length === 1) return academicLabel(years[0]!);
  return `${academicLabel(years[0]!)} to ${academicLabel(years[years.length - 1]!)}`;
}

const round1 = (v: number) => Math.round(v * 10) / 10;

export const fmtPupils = (v: number) => Math.round(v).toLocaleString("en-GB");
export const fmtPupilsCompact = (v: number): string => {
  const abs = Math.abs(v);
  const sign = v < 0 ? "−" : "";
  if (abs >= 999_500) return `${sign}${(abs / 1_000_000).toFixed(2)}m`;
  if (abs >= 9_950) return `${sign}${(abs / 1_000).toFixed(0)}k`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  return `${sign}${Math.round(abs).toLocaleString("en-GB")}`;
};
export const fmtPct = (v: number) => `${v.toFixed(1)}%`;
export const fmtPct2 = (v: number) => `${v.toFixed(2)}%`;
export const fmtA8 = (v: number) => v.toFixed(1);
export const fmtAxisPct = (v: number) => String(round1(v));
export const fmtAxisCount = (v: number) => fmtPupilsCompact(v);

// ---------------------------------------------------------------------------------------------
// Indicator ids (cloud Ready, releases 425–432)
// ---------------------------------------------------------------------------------------------

export const PUPILS = "school-pupils-headcount-england";
export const FSM = "school-fsm-eligibility-england";
export const ABSENCE = "pupil-absence-overall-england";
export const PERSISTENT = "pupil-persistent-absence-england";
export const KS2 = "ks2-expected-standard-rwm-england";
export const GCSE = "gcse-grade-4-english-maths";
export const ATTAINMENT8 = "ks4-attainment-8-england";
export const DESTINATIONS = "ks4-sustained-destinations-england";

export const EDUCATION_INDICATORS = [
  PUPILS,
  FSM,
  ABSENCE,
  PERSISTENT,
  KS2,
  GCSE,
  ATTAINMENT8,
  DESTINATIONS,
] as const;

export type EducationIndicatorId = (typeof EDUCATION_INDICATORS)[number];

// ---------------------------------------------------------------------------------------------
// Menus
// ---------------------------------------------------------------------------------------------

export type PupilsMeasure = "headcount" | "fsm";
export const PUPILS_MEASURE_OPTIONS: { value: PupilsMeasure; label: string }[] = [
  { value: "headcount", label: "Pupil headcount" },
  { value: "fsm", label: "Free school meals" },
];

/** Headcount phases (Total includes independents). */
export const HEADCOUNT_PHASES = [
  { id: "Total", label: "Total" },
  { id: "State-funded primary", label: "Primary" },
  { id: "State-funded secondary", label: "Secondary" },
  { id: "State-funded special school", label: "Special" },
  { id: "State-funded nursery", label: "Nursery" },
  { id: "State-funded AP school", label: "Alternative provision" },
  { id: "Non-maintained special school", label: "Non-maintained special" },
  { id: "Independent school", label: "Independent" },
] as const;

/** FSM phases (no independent schools in the publisher's FSM universe). */
export const FSM_PHASES = [
  { id: "Total", label: "Total" },
  { id: "State-funded primary", label: "Primary" },
  { id: "State-funded secondary", label: "Secondary" },
  { id: "State-funded special school", label: "Special" },
  { id: "State-funded nursery", label: "Nursery" },
  { id: "State-funded AP school", label: "Alternative provision" },
  { id: "Non-maintained special school", label: "Non-maintained special" },
] as const;

export type AbsenceMeasure = "overall" | "persistent";
export const ABSENCE_MEASURE_OPTIONS: { value: AbsenceMeasure; label: string }[] = [
  { value: "overall", label: "Overall absence" },
  { value: "persistent", label: "Persistent absence" },
];

export const ABSENCE_PHASES = [
  { id: "Total", label: "Total" },
  { id: "State-funded primary", label: "Primary" },
  { id: "State-funded secondary", label: "Secondary" },
  { id: "Special", label: "Special" },
] as const;

export type AttainmentMeasure = "ks2" | "gcse" | "a8";
export const ATTAINMENT_MEASURE_OPTIONS: { value: AttainmentMeasure; label: string }[] = [
  { value: "ks2", label: "Key stage 2 reading, writing and maths" },
  { value: "gcse", label: "GCSE grade 4+ English and maths" },
  { value: "a8", label: "Attainment 8" },
];

export type DestinationShow = "overall" | "routes";
export const DESTINATION_SHOW_OPTIONS: { value: DestinationShow; label: string }[] = [
  { value: "overall", label: "Overall sustained" },
  { value: "routes", label: "By route" },
];

export const DESTINATION_SERIES = [
  {
    id: "sustained_education_employment_apprenticeships",
    label: "Overall sustained",
  },
  { id: "sustained_education", label: "Education" },
  { id: "sustained_employment", label: "Employment" },
  { id: "sustained_apprenticeship", label: "Apprenticeships" },
] as const;

// ---------------------------------------------------------------------------------------------
// Data tab catalogue
// ---------------------------------------------------------------------------------------------

export type EducationDatasetId =
  | "pupils"
  | "fsm"
  | "absence"
  | "persistent"
  | "ks2"
  | "gcse"
  | "a8"
  | "destinations";

export type EducationDataset = {
  id: EducationDatasetId;
  label: string;
  indicator: EducationIndicatorId;
  geography: string;
  basis: string;
  heads: string[];
};

export const EDUCATION_DATASETS: EducationDataset[] = [
  {
    id: "pupils",
    label: "School pupil headcount",
    indicator: PUPILS,
    geography: "England",
    basis: "pupils",
    heads: ["Academic year", "Phase", "Pupils", "Status"],
  },
  {
    id: "fsm",
    label: "Free school meal eligibility",
    indicator: FSM,
    geography: "England",
    basis: "% of pupils",
    heads: ["Academic year", "Phase", "Eligible %", "Status"],
  },
  {
    id: "absence",
    label: "Overall pupil absence",
    indicator: ABSENCE,
    geography: "England",
    basis: "% of sessions (autumn and spring)",
    heads: ["Academic year", "Phase", "Absence %", "Status"],
  },
  {
    id: "persistent",
    label: "Persistent pupil absence",
    indicator: PERSISTENT,
    geography: "England",
    basis: "% of enrolments (autumn and spring)",
    heads: ["Academic year", "Phase", "Persistent %", "Status"],
  },
  {
    id: "ks2",
    label: "Key stage 2 expected standard (RWM)",
    indicator: KS2,
    geography: "England",
    basis: "% of pupils",
    heads: ["Academic year", "Expected %", "Status"],
  },
  {
    id: "gcse",
    label: "GCSE grade 4+ English and maths",
    indicator: GCSE,
    geography: "England",
    basis: "% of pupils",
    heads: ["Academic year", "Grade 4+ %", "Status"],
  },
  {
    id: "a8",
    label: "Attainment 8",
    indicator: ATTAINMENT8,
    geography: "England",
    basis: "points",
    heads: ["Academic year", "Average points", "Status"],
  },
  {
    id: "destinations",
    label: "Key stage 4 sustained destinations",
    indicator: DESTINATIONS,
    geography: "England",
    basis: "% of pupils",
    heads: ["Leaver year", "Route", "Share %", "Status"],
  },
];

export function asEducationDataset(raw: string | null): EducationDatasetId {
  return EDUCATION_DATASETS.some((d) => d.id === raw) ? (raw as EducationDatasetId) : "pupils";
}

export function statusLabel(status: string): string {
  if (status === "provisional") return "Provisional";
  if (status === "missing") return "Not published";
  if (status === "final") return "Final";
  return status || "—";
}

export function datasetLines(
  set: EducationDataset,
  rows: Observation[],
): { key: string; cells: string[] }[] {
  const sorted = [...rows].sort(
    (a, b) =>
      b.period_end.localeCompare(a.period_end) ||
      noteField(a.notes, "phase").localeCompare(noteField(b.notes, "phase")) ||
      noteField(a.notes, "series").localeCompare(noteField(b.notes, "series")),
  );
  return sorted.map((r, i) => {
    const year = academicLabel(academicStart(r));
    const status = statusLabel(r.observation_status);
    const value =
      r.value == null || !Number.isFinite(r.value)
        ? "—"
        : set.id === "pupils"
          ? fmtPupils(r.value)
          : set.id === "a8"
            ? fmtA8(r.value)
            : fmtPct2(r.value);
    if (set.id === "pupils" || set.id === "fsm" || set.id === "absence" || set.id === "persistent") {
      const phase = noteField(r.notes, "phase") || "—";
      return { key: `${i}-${r.period_end}-${phase}`, cells: [year, phase, value, status] };
    }
    if (set.id === "destinations") {
      const route =
        DESTINATION_SERIES.find((s) => s.id === noteField(r.notes, "series"))?.label ??
        (noteField(r.notes, "destination") || "—");
      return { key: `${i}-${r.period_end}-${route}`, cells: [year, route, value, status] };
    }
    return { key: `${i}-${r.period_end}`, cells: [year, value, status] };
  });
}

// ---------------------------------------------------------------------------------------------
// Series builders
// ---------------------------------------------------------------------------------------------

export function phaseSeries(
  rows: Observation[],
  phases: readonly { id: string; label: string }[],
  only?: string,
): ChartSeries[] {
  const list = only ? phases.filter((p) => p.id === only) : [...phases];
  return list.map((p) => ({
    id: p.id,
    label: p.label,
    points: academicPoints(filterPhase(rows, p.id)),
  }));
}

/** Headcount chart: Total plus main state-funded phases (not every school type by default). */
export const HEADCOUNT_CHART_PHASES = HEADCOUNT_PHASES.filter((p) =>
  ["Total", "State-funded primary", "State-funded secondary", "State-funded special school", "Independent school"].includes(
    p.id,
  ),
);

export const FSM_CHART_PHASES = FSM_PHASES.filter((p) =>
  ["Total", "State-funded primary", "State-funded secondary", "State-funded special school"].includes(p.id),
);

export function attainmentSeries(rows: Observation[]): ChartSeries[] {
  return [
    {
      id: "england",
      label: "England",
      points: academicPoints(rows),
    },
  ];
}

export function destinationSeries(rows: Observation[], show: DestinationShow): ChartSeries[] {
  const wanted =
    show === "overall"
      ? DESTINATION_SERIES.filter((s) => s.id === "sustained_education_employment_apprenticeships")
      : DESTINATION_SERIES;
  return wanted.map((s) => ({
    id: s.id,
    label: s.label,
    points: academicPoints(filterSeries(rows, s.id)),
  }));
}

export function latestOf(series: ChartSeries | undefined): { t: number; v: number; provisional?: boolean } | null {
  const pts = series?.points ?? [];
  if (!pts.length) return null;
  return pts[pts.length - 1]!;
}
