/**
 * People Domain 03 — Households & Family Life helpers (pure functions, no React).
 * Kinds and other facts live in notes (`kind=…; sex=…`). Keep survey estimates (LFS), administrative
 * events (marriages, divorces) and census stocks apart: they are different units and never summed.
 */

import type { Observation } from "@/lib/api";
import { toT, type Pt } from "../data";
import { fmt } from "../data";
import type { ChartSeries } from "../instrument/TimeChart";

export function noteField(notes: string, key: string): string {
  const prefix = `${key}=`;
  for (const part of notes.split(";")) {
    const chunk = part.trim();
    if (chunk.toLowerCase().startsWith(prefix)) {
      return chunk.slice(prefix.length).trim();
    }
  }
  return "";
}

export function usableObs(rows: Observation[]): Observation[] {
  return rows.filter((r) => r.value != null && Number.isFinite(r.value));
}

export function filterKind(rows: Observation[], kind: string): Observation[] {
  return rows.filter((r) => noteField(r.notes, "kind") === kind);
}

/** Calendar-year series: plot at period_end year. */
export function yearPoints(rows: Observation[]): Pt[] {
  return usableObs(rows)
    .map((r) => ({
      t: toT(r.period_end),
      v: r.value as number,
      provisional: r.observation_status === "provisional",
    }))
    .sort((a, b) => a.t - b.t);
}

export function latestRow(rows: Observation[]): Observation | null {
  const usable = usableObs(rows);
  if (!usable.length) return null;
  return usable.reduce((best, row) => (row.period_end > best.period_end ? row : best));
}

export function fmtPeople(v: number): string {
  return fmt.count(v);
}

/**
 * A short count for strips, labels and chart axes: 812, 7.5k, 38k, 2.05m.
 *
 * Under 10,000 the thousands keep one decimal, because a whole thousand is too coarse there
 * (7,547 civil partnerships printed as "8k"). A trailing ".0" is dropped so axis ticks stay tidy
 * (2,000 is "2k", not "2.0k"). From 10,000 a whole thousand is precise enough.
 */
export function fmtPeopleCompact(v: number): string {
  const abs = Math.abs(v);
  const sign = v < 0 ? "−" : "";
  // 999,500 and over would round to "1000k", so it is written in millions instead.
  if (abs >= 999_500) return `${sign}${(abs / 1_000_000).toFixed(2)}m`;
  if (abs >= 9_950) return `${sign}${(abs / 1_000).toFixed(0)}k`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  return `${sign}${Math.round(abs).toLocaleString("en-GB")}`;
}

export function fmtShare(part: number, total: number): string {
  if (!total) return "—";
  return `${((100 * part) / total).toFixed(1)}%`;
}

export type AnatomyKind = "household_type" | "family_type" | "household_size";

export const ANATOMY_OPTIONS: { value: AnatomyKind; label: string }[] = [
  { value: "household_type", label: "Household type" },
  { value: "family_type", label: "Family type" },
  { value: "household_size", label: "Household size" },
];

export const HOUSEHOLD_TYPE_KINDS = [
  { id: "one_person", label: "One person" },
  { id: "one_family", label: "One family" },
  { id: "unrelated_adults", label: "Unrelated adults" },
  { id: "multi_family", label: "Multi-family" },
] as const;

export const FAMILY_TYPE_KINDS = [
  { id: "married_couple", label: "Married couple" },
  { id: "cohabiting_opposite_sex", label: "Cohabiting (opposite-sex)" },
  { id: "lone_parent_family", label: "Lone parent" },
  { id: "civil_partner_couple", label: "Civil partner" },
] as const;

export const SIZE_KINDS = [
  { id: "size_one", label: "1 person" },
  { id: "size_two", label: "2 people" },
  { id: "size_three", label: "3 people" },
  { id: "size_four", label: "4 people" },
  { id: "size_five", label: "5 people" },
  { id: "size_six_plus", label: "6 or more" },
] as const;

/**
 * Census map measures — shares so LA choropleths are comparable.
 * Slim menu: composition (who lives together), one size band, one children total.
 * Family-type splits of households with children belong on Families, not here.
 */
export type MapMeasure =
  | "one_person_share"
  | "single_family_share"
  | "lone_parent_share"
  | "four_plus_share"
  | "children_share";

export const MAP_MEASURE_OPTIONS: { value: MapMeasure; label: string }[] = [
  { value: "one_person_share", label: "One-person share" },
  { value: "single_family_share", label: "Single-family share" },
  { value: "lone_parent_share", label: "Lone-parent share" },
  { value: "four_plus_share", label: "Four or more people share" },
  { value: "children_share", label: "With dependent children share" },
];

/** Household-size measure comes from household size (TS017); the first three from composition (TS003). */
export function isSizeMeasure(id: MapMeasure): boolean {
  return id === "four_plus_share";
}

/**
 * "With dependent children" comes from the extended composition release (also TS003).
 * Numerator `kind` here; denominator is the same release's `total`.
 */
const EXT_PART_KIND = {
  children_share: "with_dependent_children",
} as const;

export type ExtMeasure = keyof typeof EXT_PART_KIND;

export function isExtMeasure(id: MapMeasure): id is ExtMeasure {
  return id in EXT_PART_KIND;
}

/** The `kind` to request for an extended-composition measure (the numerator). */
export function extPartKind(id: ExtMeasure): string {
  return EXT_PART_KIND[id];
}

/** TS003 `kind` for each composition measure (size and extended measures are handled by their own functions). */
const MAP_KIND: Partial<Record<MapMeasure, string>> = {
  one_person_share: "one_person",
  single_family_share: "single_family",
  lone_parent_share: "lone_parent",
};

/** TS017 household-size bands for four or more. Eight or more is open-ended, so no mean is derived. */
const SIZE_PART_KINDS: Record<"four_plus_share", string[]> = {
  four_plus_share: ["size_4", "size_5", "size_6", "size_7", "size_8_plus"],
};

export function mapMeasureLabel(id: MapMeasure): string {
  return MAP_MEASURE_OPTIONS.find((o) => o.value === id)?.label ?? id;
}

/**
 * AreaMap / MapLegend measure id — must match `breaks()` and `formatValue()` in the housing atlas model.
 * `hh-four-plus-share` bands are cut from the 2021 local-authority spread (about 5.5–36%).
 */
export function mapBreakMeasure(id: MapMeasure): string {
  if (id === "one_person_share") return "hh-one-person-share";
  if (id === "single_family_share") return "hh-single-family-share";
  if (id === "four_plus_share") return "hh-four-plus-share";
  if (id === "children_share") return "hh-dependent-children-share";
  return "hh-lone-parent-share";
}

/** LA share (%) of households for AreaMap values[0]. */
export function compositionShareAreas(
  rows: Observation[],
  measure: MapMeasure,
): { code: string; name: string; level: "local"; values: (number | null)[] }[] {
  const partKind = MAP_KIND[measure] ?? "";
  const totals = new Map<string, { name: string; total: number }>();
  const parts = new Map<string, number>();
  for (const r of usableObs(rows)) {
    if (noteField(r.notes, "geo_level") !== "la") continue;
    const kind = noteField(r.notes, "kind");
    if (kind === "total" && r.value != null) {
      totals.set(r.geography_code, { name: r.geography_label, total: r.value });
    }
    if (kind === partKind && r.value != null) {
      parts.set(r.geography_code, r.value);
    }
  }
  return [...totals.entries()]
    .map(([code, { name, total }]) => {
      const part = parts.get(code);
      const share = part != null && total > 0 ? (100 * part) / total : null;
      return { code, name, level: "local" as const, values: [share] };
    })
    .filter((a) => a.values[0] != null);
}

/** Highest LA shares for RankBars (descending). */
export function compositionRankRows(
  areas: ReturnType<typeof compositionShareAreas>,
): { id: string; label: string; v: number }[] {
  return areas
    .filter((a) => a.values[0] != null)
    .map((a) => ({ id: a.code, label: a.name, v: a.values[0] as number }))
    .sort((a, b) => b.v - a.v);
}

/** England and Wales (K04000001) stock for a kind, Census Day. */
export function englandWalesKind(rows: Observation[], kind: string): Observation | null {
  const hit = usableObs(rows).find(
    (r) =>
      r.geography_code === "K04000001" &&
      noteField(r.notes, "kind") === kind &&
      noteField(r.notes, "geo_level") === "country",
  );
  return hit ?? null;
}

/** LA share (%) of households with four or more / five or more people, from TS017 household size. */
export function sizeShareAreas(
  rows: Observation[],
  measure: MapMeasure,
): ReturnType<typeof compositionShareAreas> {
  if (measure !== "four_plus_share") return [];
  const partKinds = SIZE_PART_KINDS[measure];
  const totals = new Map<string, { name: string; total: number }>();
  const parts = new Map<string, Map<string, number>>();
  for (const r of usableObs(rows)) {
    if (noteField(r.notes, "geo_level") !== "la") continue;
    const kind = noteField(r.notes, "kind");
    if (kind === "total") totals.set(r.geography_code, { name: r.geography_label, total: r.value as number });
    if (partKinds.includes(kind)) {
      const own = parts.get(r.geography_code) ?? new Map<string, number>();
      own.set(kind, r.value as number);
      parts.set(r.geography_code, own);
    }
  }
  return [...totals.entries()]
    .map(([code, { name, total }]) => {
      const own = parts.get(code);
      // A share is only drawn when every size band for the place is present.
      const complete = own != null && partKinds.every((k) => own.has(k));
      const sum = complete ? [...own.values()].reduce((a, b) => a + b, 0) : 0;
      const share = complete && total > 0 ? (100 * sum) / total : null;
      return { code, name, level: "local" as const, values: [share] };
    })
    .filter((a) => a.values[0] != null);
}

/** England and Wales total and four-or-more share for the Map figure strip (TS017). */
export function englandWalesSizeShare(rows: Observation[], measure: MapMeasure): number | null {
  if (measure !== "four_plus_share") return null;
  const total = englandWalesKind(rows, "total")?.value;
  if (total == null || total <= 0) return null;
  let sum = 0;
  for (const kind of SIZE_PART_KINDS[measure]) {
    const v = englandWalesKind(rows, kind)?.value;
    if (v == null) return null;
    sum += v;
  }
  return (100 * sum) / total;
}

/**
 * LA share (%) of households in a "with dependent children" group, from the extended composition
 * release. The denominator is that release's own TS003 total, so one indicator is never divided by another.
 */
export function extShareAreas(
  totalRows: Observation[],
  partRows: Observation[],
): ReturnType<typeof compositionShareAreas> {
  const laOnly = (rows: Observation[]) =>
    usableObs(rows).filter((r) => noteField(r.notes, "series") === "TS003" && noteField(r.notes, "geo_level") === "la");
  const totals = new Map(laOnly(totalRows).map((r) => [r.geography_code, { name: r.geography_label, total: r.value as number }]));
  const parts = new Map(laOnly(partRows).map((r) => [r.geography_code, r.value as number]));
  return [...totals.entries()]
    .map(([code, { name, total }]) => {
      const part = parts.get(code);
      const share = part != null && total > 0 ? (100 * part) / total : null;
      return { code, name, level: "local" as const, values: [share] };
    })
    .filter((a) => a.values[0] != null);
}

/** England and Wales share (%) for an extended-composition measure, for the Map figure strip. */
export function englandWalesExtShare(totalRows: Observation[], partRows: Observation[]): number | null {
  const country = (rows: Observation[]) =>
    usableObs(rows).find(
      (r) =>
        r.geography_code === ENGLAND_WALES &&
        noteField(r.notes, "series") === "TS003" &&
        noteField(r.notes, "geo_level") === "country",
    )?.value ?? null;
  const total = country(totalRows);
  const part = country(partRows);
  return total != null && total > 0 && part != null ? (100 * part) / total : null;
}

/**
 * Households with dependent children, by number of children, for one council (Census 2021 table 1b,
 * counts rounded by ONS to the nearest 5). A cell ONS withheld has no value, so it stays missing.
 */
export function dependentChildrenByCount(rows: Observation[], code: string): { id: string; label: string; value: number | null }[] {
  const own = pick(
    rows.filter((r) => r.geography_code === code),
    { kind: "households_by_dependent_children", household_type: "all" },
  );
  return [
    { id: "one", label: "Households with one dependent child" },
    { id: "two", label: "Households with two dependent children" },
    { id: "three_plus", label: "Households with three or more dependent children" },
  ].map((c) => ({ ...c, value: usableObs(pick(own, { dependent_children: c.id }))[0]?.value ?? null }));
}

/* ---------------- Nation codes (Data tab country filters; not a Map choropleth) ---------------- */

/** The four nations, by their ONS country codes. */
export const NATION = { england: "E92000001", wales: "W92000004", scotland: "S92000003", northernIreland: "N92000002" } as const;

/**
 * "Elsewhere in Northern Ireland" (N11999999) is a catch-all row in the settlement table for everyone
 * outside a named town. It is not a place, so it is never ranked, mapped or added up.
 */
export const NI_NOT_A_PLACE = "N11999999";

/* ------------------------------------------------------------------ */
/* Small shared helpers for the newer Households indicators            */
/* ------------------------------------------------------------------ */

/** Rows whose notes match every key in `want` (e.g. `{ kind: "divorces", sex: "all" }`). */
export function pick(rows: Observation[], want: Record<string, string>): Observation[] {
  const keys = Object.keys(want);
  return rows.filter((r) => keys.every((k) => noteField(r.notes, k) === want[k]));
}

export function yearOf(row: Observation): number {
  return Number(row.period_end.slice(0, 4));
}

/** A whole calendar year, 1 January to 31 December. Registration years that end 30 June are not. */
export function isCalendarYear(row: Observation): boolean {
  return row.period_start.slice(5, 10) === "01-01" && row.period_end.slice(5, 10) === "12-31";
}

/** One point per year, drawn at 31 December of that year (matches `yearPoints`). */
function yearEnd(year: number): number {
  return toT(`${year}-12-31`);
}

export function fmtPct(v: number): string {
  return `${v.toFixed(1)}%`;
}

export function fmtOne(v: number): string {
  return v.toFixed(1);
}

/** Usable rows keyed by year. If a year has two rows the later period_end wins. */
function byYear(rows: Observation[]): Map<number, Observation> {
  const out = new Map<number, Observation>();
  for (const r of usableObs(rows)) out.set(yearOf(r), r);
  return out;
}

/** Number from a note such as `ci95=145000`; null when absent or not a number (e.g. `[x]`). */
export function noteNumber(notes: string, key: string): number | null {
  const raw = noteField(notes, key);
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

/** Survey reliability class a (best) to d, as published. Anything else reads as "not published". */
export function cvClass(row: Observation): string {
  const cv = noteField(row.notes, "cv") || noteField(row.notes, "reliability");
  return /^[a-d]$/.test(cv) ? cv : "";
}

/** `num / den` per year as a share (×100) or a plain ratio (scale 1). A missing year stays missing. */
export function ratioPoints(num: Observation[], den: Observation[], scale = 100): Pt[] {
  const denByYear = byYear(den);
  const points: Pt[] = [];
  for (const [year, n] of byYear(num)) {
    const d = denByYear.get(year);
    if (d?.value == null || d.value <= 0 || n.value == null) continue;
    points.push({ t: yearEnd(year), v: (scale * n.value) / d.value });
  }
  return points.sort((a, b) => a.t - b.t);
}

/**
 * 95% interval for a survey share. The published interval is on the count; dividing it by the
 * population gives the interval on the share. The population is treated as fixed (the LFS is
 * weighted to population totals), so this is the sampling error of the count only.
 */
export function shareBand(num: Observation[], den: Observation[]): { lo: Pt[]; hi: Pt[] } {
  const denByYear = byYear(den);
  const lo: Pt[] = [];
  const hi: Pt[] = [];
  for (const [year, n] of byYear(num)) {
    const d = denByYear.get(year);
    const half = noteNumber(n.notes, "ci95");
    if (d?.value == null || d.value <= 0 || n.value == null || half == null) continue;
    lo.push({ t: yearEnd(year), v: (100 * Math.max(0, n.value - half)) / d.value });
    hi.push({ t: yearEnd(year), v: (100 * (n.value + half)) / d.value });
  }
  return { lo, hi };
}

/** "1996 to 2025": first and last year with a point in any of the series ("" when there are none). */
export function spanLabel(series: ChartSeries[]): string {
  const ts = series.flatMap((sr) => sr.points.map((p) => Math.floor(p.t + 1e-6)));
  if (!ts.length) return "";
  const first = Math.min(...ts);
  const last = Math.max(...ts);
  return first === last ? String(first) : `${first} to ${last}`;
}

/** The last year with a point in any of the series, or null when there are none. */
export function lastYear(series: ChartSeries[]): number | null {
  const ts = series.flatMap((sr) => sr.points.map((p) => Math.floor(p.t + 1e-6)));
  return ts.length ? Math.max(...ts) : null;
}

/** Distinct years with a usable value, newest first (for a Year menu). */
export function yearsDesc(rows: Observation[]): number[] {
  return [...new Set(usableObs(rows).map(yearOf))].sort((a, b) => b - a);
}

/* ---------------- Households by place (regional LFS) ---------------- */

/** The Place menu on Households. "uk" is the page's own UK series; the rest come from the regional LFS tables. */
export const PLACE_UK = "uk";

export const PLACE_OPTIONS: { value: string; label: string }[] = [
  { value: PLACE_UK, label: "United Kingdom" },
  { value: "E12000001", label: "North East" },
  { value: "E12000002", label: "North West" },
  { value: "E12000003", label: "Yorkshire and The Humber" },
  { value: "E12000004", label: "East Midlands" },
  { value: "E12000005", label: "West Midlands" },
  { value: "E12000006", label: "East of England" },
  { value: "E12000007", label: "London" },
  { value: "E12000008", label: "South East" },
  { value: "E12000009", label: "South West" },
  { value: "E92000001", label: "England" },
  { value: "W92000004", label: "Wales" },
  { value: "S92000003", label: "Scotland" },
];

export function placeName(code: string): string {
  return PLACE_OPTIONS.find((o) => o.value === code)?.label ?? "United Kingdom";
}

/** Household size, one place: one line per size band (counts of households). */
export function regionalSizeSeries(rows: Observation[], code: string): ChartSeries[] {
  const own = rows.filter((r) => r.geography_code === code);
  return SIZE_KINDS.map((k) => ({
    id: k.id,
    label: k.label,
    // Stored as one, two, three, four, five, six_plus. Six and seven_plus are parts of six_plus, so they are not drawn.
    points: yearPoints(pick(own, { kind: "households_by_size", household_size: k.id.replace("size_", "") })),
  }));
}

/** The same four family types as the UK chart, one place. The regional tables call a lone-parent family `lone_parent`. */
export function regionalFamilySeries(rows: Observation[], code: string): ChartSeries[] {
  const own = rows.filter((r) => r.geography_code === code);
  return FAMILY_TYPE_KINDS.map((k) => ({
    id: k.id,
    label: k.label,
    points: yearPoints(
      pick(own, { kind: "families", family_type: k.id === "lone_parent_family" ? "lone_parent" : k.id, children: "all" }),
    ),
  }));
}

/** Latest households, one-person households (same year) and average size for one place. */
export function regionalHeadline(
  rows: Observation[],
  code: string,
): { total: Observation | null; one: Observation | null; average: Observation | null } {
  const own = rows.filter((r) => r.geography_code === code);
  const total = latestRow(pick(own, { kind: "households_by_size", household_size: "all" }));
  const one =
    usableObs(pick(own, { kind: "households_by_size", household_size: "one" })).find(
      (r) => total != null && r.period_end === total.period_end,
    ) ?? null;
  return { total, one, average: latestRow(pick(own, { kind: "average_household_size" })) };
}

/* ---------------- Families (UK LFS) ---------------- */

export type FamilyMeasure = "type_share" | "with_children" | "children" | "per_family" | "child_count";

export const FAMILY_MEASURE_OPTIONS: { value: FamilyMeasure; label: string }[] = [
  { value: "type_share", label: "Family type" },
  { value: "with_children", label: "Families with children" },
  { value: "children", label: "Children in families" },
  { value: "per_family", label: "Children per family" },
  { value: "child_count", label: "Number of children" },
];

/** Family types that carry a split by number of children (civil-partner and same-sex rows do not). */
export const FAMILY_CHILD_TYPES = [
  { id: "married_couple", label: "Married couple" },
  { id: "cohabiting_opposite_sex", label: "Cohabiting couple" },
  { id: "lone_parent", label: "Lone parent" },
] as const;

export const FAMILY_SPLIT_OPTIONS: { value: string; label: string }[] = [
  { value: "all", label: "All families" },
  ...FAMILY_CHILD_TYPES.map((f) => ({ value: f.id as string, label: f.label as string })),
];

/** Every family type in the LFS all-families table; together they add to all families. */
const FAMILY_SHARE_KINDS = [
  { id: "married_couple", label: "Married couple" },
  { id: "cohabiting_opposite_sex", label: "Cohabiting couple" },
  { id: "lone_parent_family", label: "Lone parent" },
  { id: "civil_partner_couple", label: "Civil partner couple" },
  { id: "cohabiting_same_sex", label: "Cohabiting same-sex couple" },
] as const;

/** Each family type as a share (%) of all UK families, from the existing LFS pack. */
export function familyTypeShares(lfsRows: Observation[]): ChartSeries[] {
  const all = filterKind(lfsRows, "all_families");
  return FAMILY_SHARE_KINDS.map((k) => ({
    id: k.id,
    label: k.label,
    points: ratioPoints(filterKind(lfsRows, k.id), all),
  }));
}

/** Families with dependent children, or the children themselves, by family type (counts). */
export function familyChildSeries(
  rows: Observation[],
  kind: "families_with_children" | "dependent_children",
): ChartSeries[] {
  return [{ id: "all", label: "All families" }, ...FAMILY_CHILD_TYPES].map((f) => ({
    id: f.id,
    label: f.label,
    points: yearPoints(pick(rows, { kind, family_type: f.id, children: "all" })),
  }));
}

/** Dependent children ÷ families with dependent children. Different units, so a ratio, never a sum. */
export function childrenPerFamily(rows: Observation[]): ChartSeries[] {
  return [{ id: "all", label: "All families" }, ...FAMILY_CHILD_TYPES].map((f) => ({
    id: f.id,
    label: f.label,
    points: ratioPoints(
      pick(rows, { kind: "dependent_children", family_type: f.id, children: "all" }),
      pick(rows, { kind: "families_with_children", family_type: f.id, children: "all" }),
      1,
    ),
  }));
}

/** Share (%) of families with one, two, or three or more dependent children, for one family type. */
export function childCountShares(rows: Observation[], familyType: string): ChartSeries[] {
  const kind = "families_with_children";
  const total = pick(rows, { kind, family_type: familyType, children: "all" });
  return [
    { id: "one", label: "One child" },
    { id: "two", label: "Two children" },
    { id: "three_plus", label: "Three or more" },
  ].map((c) => ({
    id: c.id,
    label: c.label,
    points: ratioPoints(pick(rows, { kind, family_type: familyType, children: c.id }), total),
  }));
}

/**
 * Latest year with a usable value for a family kind: value, year, and the row for its interval.
 * `familyType` is the Family type menu ("all", or one of `FAMILY_CHILD_TYPES`), so the headline
 * figures read the same rows as the chart.
 */
export function latestFamilyRow(
  rows: Observation[],
  kind: "families_with_children" | "dependent_children",
  familyType = "all",
): Observation | null {
  return latestRow(pick(rows, { kind, family_type: familyType, children: "all" }));
}

/* ---------------- Partnerships (England & Wales) ---------------- */

export type PartnershipMeasure =
  | "marriages"
  | "marriage_rate"
  | "marriage_age"
  | "civil_partnerships"
  | "divorces"
  | "divorce_rate"
  | "marital_status"
  | "married_people";

export const PARTNERSHIP_OPTIONS: { value: PartnershipMeasure; label: string }[] = [
  { value: "marriages", label: "Marriages" },
  { value: "marriage_rate", label: "Marriage rate" },
  { value: "marriage_age", label: "Age at marriage" },
  { value: "civil_partnerships", label: "Civil partnerships formed" },
  { value: "divorces", label: "Divorces" },
  { value: "divorce_rate", label: "Divorce rate" },
  { value: "marital_status", label: "Marital status" },
  { value: "married_people", label: "Married people" },
];

/** Second menu on Partnerships: what it is depends on the measure (undefined = no second menu). */
export const PARTNERSHIP_SPLITS: Partial<
  Record<PartnershipMeasure, { label: string; options: { value: string; label: string }[] }>
> = {
  marriages: {
    label: "Couples",
    options: [
      { value: "all", label: "All couples" },
      { value: "opposite_sex", label: "Opposite-sex" },
      { value: "same_sex", label: "Same-sex" },
    ],
  },
  marriage_rate: {
    label: "Rate per 1,000",
    options: [
      { value: "unmarried", label: "Unmarried men and women" },
      { value: "population", label: "People of all ages" },
      { value: "first", label: "Never-married people (first marriages)" },
      { value: "remarriage", label: "Widowed or divorced people (remarriages)" },
    ],
  },
  marriage_age: {
    label: "Previous status",
    options: [
      { value: "all", label: "All marriages" },
      { value: "never_married", label: "Never married" },
      { value: "divorced", label: "Divorced" },
      { value: "widowed", label: "Widowed" },
    ],
  },
  civil_partnerships: {
    label: "Couples",
    options: [
      { value: "all", label: "All couples" },
      { value: "same_sex", label: "Same-sex" },
      { value: "opposite_sex", label: "Opposite-sex" },
    ],
  },
  marital_status: {
    label: "Sex",
    options: [
      { value: "all", label: "Both sexes" },
      { value: "male", label: "Men" },
      { value: "female", label: "Women" },
    ],
  },
  married_people: {
    label: "Sex",
    options: [
      { value: "all", label: "Both sexes" },
      { value: "male", label: "Men" },
      { value: "female", label: "Women" },
    ],
  },
};

export function partnershipSplitDefault(measure: PartnershipMeasure): string {
  return PARTNERSHIP_SPLITS[measure]?.options[0]?.value ?? "";
}

/** Count of marriages registered in England and Wales, calendar years only (see `isCalendarYear`). */
export function marriageSeries(rows: Observation[], couples: string): ChartSeries[] {
  const line = (id: string, label: string, couple: string): ChartSeries => ({
    id,
    label,
    points: yearPoints(pick(rows, { kind: "marriages", couple_type: couple }).filter(isCalendarYear)),
  });
  if (couples === "same_sex") {
    return [
      line("same_sex_female", "Between women", "same_sex_female"),
      line("same_sex_male", "Between men", "same_sex_male"),
    ];
  }
  if (couples === "opposite_sex") return [line("opposite_sex", "Opposite-sex couples", "opposite_sex")];
  return [line("all", "All couples", "all")];
}

/** Marriage rates per 1,000, opposite-sex couples (same-sex rates are in the Data table). */
export function marriageRateSeries(rows: Observation[], basis: string): ChartSeries[] {
  const rate = (measure: string, sex: string, id: string, label: string, order = "") => ({
    id,
    label,
    points: yearPoints(
      pick(rows, {
        kind: "marriage_rate",
        partnership: "opposite_sex",
        measure,
        sex,
        ...(order ? { marriage_order: order } : {}),
      }).filter(isCalendarYear),
    ),
  });
  if (basis === "population") return [rate("persons_per_1000_population", "all", "all", "All people")];
  if (basis === "first")
    return [
      rate("per_1000_never_married", "male", "male", "Men", "first"),
      rate("per_1000_never_married", "female", "female", "Women", "first"),
    ];
  if (basis === "remarriage")
    return [
      rate("per_1000_widowed_or_divorced", "male", "male", "Men", "remarriage"),
      rate("per_1000_widowed_or_divorced", "female", "female", "Women", "remarriage"),
    ];
  return [
    rate("per_1000_unmarried", "male", "male", "Men"),
    rate("per_1000_unmarried", "female", "female", "Women"),
  ];
}

/** Median age at marriage (years), opposite-sex couples, for one previous status. */
export function marriageAgeSeries(rows: Observation[], previous: string): ChartSeries[] {
  const line = (sex: string, label: string): ChartSeries => ({
    id: sex,
    label,
    points: yearPoints(
      pick(rows, { kind: "median_age_at_marriage", partnership: "opposite_sex", sex, previous_status: previous }).filter(
        isCalendarYear,
      ),
    ),
  });
  return [line("male", "Men"), line("female", "Women")];
}

/** Code of England and Wales as a whole. The civil partnership rows also hold England, Wales and the nine regions. */
export const ENGLAND_WALES = "K04000001";

/**
 * Civil partnerships formed in England and Wales each calendar year (one count is one couple).
 * Rows the publisher marks as a part year (`part_year`) are left out, so the line shows a gap there
 * rather than a small number that looks like a collapse: same-sex partnerships began on
 * 21 December 2005 and opposite-sex ones on 31 December 2019.
 */
export function civilPartnershipSeries(rows: Observation[], couples: string): ChartSeries[] {
  const wholeYears = rows.filter((r) => r.geography_code === ENGLAND_WALES && noteField(r.notes, "part_year") === "");
  const line = (id: string, label: string, want: Record<string, string>): ChartSeries => ({
    id,
    label,
    points: yearPoints(pick(wholeYears, { kind: "formations", ...want })),
  });
  if (couples === "same_sex") {
    return [
      line("same_sex_female", "Between women", { partnership: "same_sex", sex: "female" }),
      line("same_sex_male", "Between men", { partnership: "same_sex", sex: "male" }),
    ];
  }
  if (couples === "opposite_sex") return [line("opposite_sex", "Opposite-sex couples", { partnership: "opposite_sex", sex: "all" })];
  return [line("all", "All couples", { partnership: "all", sex: "all" })];
}

/** Divorces granted in England and Wales (legal events), all couples. */
export function divorceSeries(rows: Observation[]): ChartSeries[] {
  return [
    {
      id: "divorces",
      label: "Divorces",
      points: yearPoints(pick(rows, { kind: "divorces", partnership: "all", sex: "all" })),
    },
  ];
}

/** Published divorce rate per 1,000 married or civil-partnered people. Never divorces ÷ marriages. */
export function divorceRateSeries(rows: Observation[]): ChartSeries[] {
  const line = (sex: string, label: string): ChartSeries => ({
    id: sex,
    label,
    points: yearPoints(pick(rows, { kind: "rate_divorce", partnership: "all", sex })),
  });
  return [line("all", "All"), line("male", "Men"), line("female", "Women")];
}

/** Latest median age at marriage (all marriages, opposite-sex): men and women. */
export function latestMarriageAge(rows: Observation[]): { year: number; men: number; women: number } | null {
  const get = (sex: string) =>
    latestRow(
      pick(rows, { kind: "median_age_at_marriage", partnership: "opposite_sex", sex, previous_status: "all" }).filter(
        isCalendarYear,
      ),
    );
  const men = get("male");
  const women = get("female");
  if (men?.value == null || women?.value == null) return null;
  return { year: yearOf(men), men: men.value, women: women.value };
}

/* ---------------- Marital status and living arrangements (England & Wales, survey) ---------------- */

/**
 * Age bands that are the same in every year 2002–2025. The bands for children and young adults
 * changed in 2025 (0–15 became 0–17, 16–19 and 20–24 became 18–24, and so on), so a trend only
 * uses the bands that did not move. Legal marital status: aged 25 and over. Living arrangements:
 * aged 30 and over (that table's first unbroken band is 30–34).
 */
export const MARITAL_ADULT_BANDS = [
  "25-29", "30-34", "35-39", "40-44", "45-49", "50-54", "55-59", "60-64",
  "65-69", "70-74", "75-79", "80-84", "85+",
] as const;

export const ARRANGEMENT_AGE_GROUPS: { id: string; label: string; bands: string[] }[] = [
  { id: "30_plus", label: "Aged 30 and over", bands: ["30-34", "35-39", "40-44", "45-49", "50-54", "55-59", "60-64", "65-69", "70+"] },
  { id: "30_44", label: "Aged 30 to 44", bands: ["30-34", "35-39", "40-44"] },
  { id: "45_59", label: "Aged 45 to 59", bands: ["45-49", "50-54", "55-59"] },
  { id: "60_plus", label: "Aged 60 and over", bands: ["60-64", "65-69", "70+"] },
];

/** Statuses with small cells that the ONS withholds in some years (see `categoryShares`). */
const SMALL_STATUSES = ["civil_partnered", "widowed"];

const MARITAL_STATUSES = [
  { id: "never_married", label: "Never married" },
  { id: "married", label: "Married" },
  { id: "civil_partnered", label: "In a civil partnership" },
  { id: "divorced", label: "Divorced or dissolved" },
  { id: "widowed", label: "Widowed" },
];

const ARRANGEMENTS = [
  { id: "couple_married", label: "Couple, married or civil partner" },
  { id: "couple_cohabiting_never_married", label: "Cohabiting, never married" },
  { id: "couple_cohabiting_previously_married", label: "Cohabiting, after divorce or widowhood" },
  { id: "not_in_couple_never_married", label: "Not in a couple, never married" },
  { id: "not_in_couple_previously_married", label: "Not in a couple, divorced or widowed" },
];

/**
 * Sum of the listed age bands for each year. A year with any band missing is left out, never
 * part-summed — except when `skipSmall` is set (see `categoryShares`).
 */
function sumBands(rows: Observation[], bands: readonly string[], skipSmall = false): Map<number, number> {
  const perYear = new Map<number, Map<string, number>>();
  for (const r of usableObs(rows)) {
    const band = noteField(r.notes, "age");
    if (!bands.includes(band)) continue;
    const own = perYear.get(yearOf(r)) ?? new Map<string, number>();
    own.set(band, r.value as number);
    perYear.set(yearOf(r), own);
  }
  const out = new Map<number, number>();
  for (const [year, own] of perYear) {
    if (skipSmall || bands.every((b) => own.has(b))) out.set(year, [...own.values()].reduce((a, b) => a + b, 0));
  }
  return out;
}

/**
 * Each category as a share (%) of all categories, within the same age bands.
 *
 * `smallIds` names categories whose smallest cells the ONS withholds (civil partnerships, and
 * widowed people in their twenties and early thirties: in some years a band is too small to
 * publish; civil partnerships also only exist from 2006). Their published bands are added and the
 * withheld ones count as nothing. Each withheld cell is a few thousand people at most, but several
 * can be withheld in one year, and together they move a share by up to 0.044 points (Validation,
 * `data/qa/qa_report_people_marital_small_cells_2026-12-02.md`: 0.031 where the missing people can
 * be counted exactly, 0.044 as an upper bound; 41 of 99 status-years move 0.01 or more). No year
 * reaches 0.05, so a printed one-decimal percentage never moves by more than one step (0.1), but
 * it can move in some years (22 of the 99). Every other category must be complete, or the year is
 * left out.
 */
function categoryShares(
  rows: Observation[],
  where: Record<string, string>,
  field: string,
  categories: { id: string; label: string }[],
  bands: readonly string[],
  smallIds: string[] = [],
): ChartSeries[] {
  const sums = categories.map((c) => ({
    c,
    sum: sumBands(pick(rows, { ...where, [field]: c.id }), bands, smallIds.includes(c.id)),
  }));
  const full = sums.filter((s) => !smallIds.includes(s.c.id));
  const years = [...full[0]!.sum.keys()]
    .filter((y) => full.every((s) => s.sum.has(y)))
    .sort((a, b) => a - b);
  const totalFor = (y: number) => sums.reduce((acc, s) => acc + (s.sum.get(y) ?? 0), 0);
  return sums.map(({ c, sum }) => ({
    id: c.id,
    label: c.label,
    // A small category has no point in a year where it has no published cell at all.
    points: years
      .filter((y) => sum.has(y))
      .map((y) => ({ t: yearEnd(y), v: (100 * (sum.get(y) as number)) / totalFor(y) })),
  }));
}

/** Legal marital status of people aged 25 and over, England and Wales. */
export function maritalStatusShares(rows: Observation[], sex: string): ChartSeries[] {
  return categoryShares(rows, { kind: "marital_status", sex }, "status", MARITAL_STATUSES, MARITAL_ADULT_BANDS, SMALL_STATUSES);
}

/** Living arrangement of people in an age group, England and Wales (both sexes). */
export function arrangementShares(rows: Observation[], groupId: string): ChartSeries[] {
  const group = ARRANGEMENT_AGE_GROUPS.find((g) => g.id === groupId) ?? ARRANGEMENT_AGE_GROUPS[0]!;
  return categoryShares(rows, { kind: "living_arrangement", sex: "all" }, "arrangement", ARRANGEMENTS, group.bands);
}

/**
 * Married people (all ages, 2015 onwards), England and Wales: the rows for one kind of marriage.
 * These are PERSONS in a marriage, counted from the same survey as the legal-status table, so they
 * are not marriages registered in a year (a different unit) and not shares of adults aged 25 and over
 * (a different base). A year with no usable value stays a gap.
 */
export function marriedPeopleRows(
  rows: Observation[],
  partnership: "opposite_sex" | "same_sex",
  sex: string,
): Observation[] {
  return pick(rows, { kind: "married_partnership", partnership, sex, age: "all" });
}

/**
 * 95% interval around a count: the published half-width (`ci95`) either side of the estimate.
 * A year with no published interval is left out, so the band breaks there instead of being invented.
 */
export function countBand(rows: Observation[]): { lo: Pt[]; hi: Pt[] } {
  const lo: Pt[] = [];
  const hi: Pt[] = [];
  for (const r of usableObs(rows).slice().sort((a, b) => a.period_end.localeCompare(b.period_end))) {
    const half = noteNumber(r.notes, "ci95");
    if (half == null) continue;
    lo.push({ t: yearEnd(yearOf(r)), v: Math.max(0, (r.value as number) - half) });
    hi.push({ t: yearEnd(yearOf(r)), v: (r.value as number) + half });
  }
  return { lo, hi };
}

/**
 * 2025 headline for adults (18 and over): the share living with a legal partner, cohabiting
 * never married, cohabiting after divorce or widowhood. The 2025 release moved to a 0–17 band, so
 * adults = all ages minus the 0–17 children, who are all "not in a couple, never married".
 */
export function adultPartnerHeadline(rows: Observation[]): {
  year: number;
  married: number;
  cohabitingNever: number;
  cohabitingPrevious: number;
} | null {
  const base = pick(rows, { kind: "living_arrangement", sex: "all" });
  const children = usableObs(
    pick(base, { arrangement: "not_in_couple_never_married", age: "0-17" }),
  )[0];
  if (!children) return null;
  const year = yearOf(children);
  const all = (arrangement: string) =>
    usableObs(pick(base, { arrangement, age: "all" })).find((r) => yearOf(r) === year)?.value ?? null;
  const values = ARRANGEMENTS.map((a) => all(a.id));
  if (values.some((v) => v == null)) return null;
  const adults = (values as number[]).reduce((a, b) => a + b, 0) - (children.value as number);
  if (adults <= 0) return null;
  const share = (id: string) => (100 * (all(id) as number)) / adults;
  return {
    year,
    married: share("couple_married"),
    cohabitingNever: share("couple_cohabiting_never_married"),
    cohabitingPrevious: share("couple_cohabiting_previously_married"),
  };
}

/* ---------------- Living arrangements (UK LFS) ---------------- */

export type LivingMeasure = "with_parents" | "parents_by_age" | "alone" | "couples";

export const LIVING_OPTIONS: { value: LivingMeasure; label: string }[] = [
  { value: "with_parents", label: "Living with parents" },
  { value: "parents_by_age", label: "Living with parents, by age" },
  { value: "alone", label: "Living alone" },
  { value: "couples", label: "Couples and partners" },
];

export const SEX_OPTIONS: { value: string; label: string }[] = [
  { value: "all", label: "Both sexes" },
  { value: "male", label: "Men" },
  { value: "female", label: "Women" },
];

/** Living with parents over time can also set men and women side by side. */
export const PARENT_SEX_OPTIONS: { value: string; label: string }[] = [
  ...SEX_OPTIONS,
  { value: "split", label: "Men and women" },
];

export const AGE_GROUP_OPTIONS = ARRANGEMENT_AGE_GROUPS.map((g) => ({ value: g.id, label: g.label }));

/** Share (%) of people in an age group (20–34, 15–34) living with parents: persons living with parents ÷ population. */
export function youngAdultsShare(rows: Observation[], sex: string, age: string): Pt[] {
  return ratioPoints(
    pick(rows, { kind: "living_with_parents", sex, age }),
    pick(rows, { kind: "population", sex, age }),
  );
}

export function youngAdultsBand(rows: Observation[], sex: string, age: string): { lo: Pt[]; hi: Pt[] } {
  return shareBand(
    pick(rows, { kind: "living_with_parents", sex, age }),
    pick(rows, { kind: "population", sex, age }),
  );
}

export type AgeShare = {
  age: number;
  share: number;
  count: number;
  population: number;
  /** 95% interval half-width on the count, persons. */
  ci: number | null;
  cv: string;
};

/** Living with parents at each single age 15–34 in one year. Single ages are noisy: carry the interval and CV. */
export function youngAgeProfile(rows: Observation[], sex: string, year: number): AgeShare[] {
  const inYear = (kind: string) =>
    usableObs(pick(rows, { kind, sex, age_kind: "single_year" })).filter((r) => yearOf(r) === year);
  const pop = new Map(inYear("population").map((r) => [noteField(r.notes, "age"), r.value as number]));
  const out: AgeShare[] = [];
  for (const r of inYear("living_with_parents")) {
    const population = pop.get(noteField(r.notes, "age"));
    if (population == null || population <= 0) continue;
    out.push({
      age: Number(noteField(r.notes, "age")),
      share: (100 * (r.value as number)) / population,
      count: r.value as number,
      population,
      ci: noteNumber(r.notes, "ci95"),
      cv: cvClass(r),
    });
  }
  return out.sort((a, b) => a.age - b.age);
}

/** Age bands that do not overlap. The published 65+ is the sum of 65–74 and 75+, so it is left out here. */
export const LIVING_ALONE_BANDS = [
  { id: "16-24", label: "16 to 24" },
  { id: "25-44", label: "25 to 44" },
  { id: "45-64", label: "45 to 64" },
  { id: "65-74", label: "65 to 74" },
  { id: "75+", label: "75 and over" },
] as const;

/** People aged 16 and over living alone by age (persons, not households). */
export function livingAloneSeries(rows: Observation[], sex: string): ChartSeries[] {
  return LIVING_ALONE_BANDS.map((b) => ({
    id: b.id,
    label: b.label,
    points: yearPoints(pick(rows, { kind: "living_alone", sex, age: b.id })),
  }));
}

export function latestLivingAlone(rows: Observation[]): Observation | null {
  return latestRow(pick(rows, { kind: "living_alone", sex: "all", age: "16+" }));
}

/** Published years for the living-alone 16+ total (newest first). */
export function aloneYears(rows: Observation[]): number[] {
  return yearsDesc(pick(rows, { kind: "living_alone", sex: "all", age: "16+" }));
}

/** One published living-alone count for a sex, age band and calendar year, or null. */
export function aloneCount(rows: Observation[], sex: string, age: string, year: number): number | null {
  const row = pick(rows, { kind: "living_alone", sex, age }).find((r) => yearOf(r) === year);
  return row?.value ?? null;
}

/* ---------------- Data tab: one observation table per dataset ---------------- */

export type DatasetId =
  | "households"
  | "household_size"
  | "families_children"
  | "young_adults"
  | "living_alone"
  | "marriages"
  | "divorces"
  | "marital_status"
  | "married_people"
  | "living_arrangements"
  | "civil_partnerships"
  | "lfs_regional"
  | "census_composition"
  | "dependent_children"
  | "scotland_census"
  | "ni_census";

export type Dataset = {
  id: DatasetId;
  label: string;
  /** Indicator id; "" for the households dataset that arrives with the page. */
  indicator: string;
  /** API filters, so a request stays under the 10,000-row cap. */
  params: Record<string, string>;
  geography: string;
  basis: string;
  /** Notes keys joined into the Breakdown column. */
  breakdown: string[];
  /** Survey estimates carry an interval and a CV class. */
  survey: boolean;
  /** Include the place column (census stocks). */
  place?: boolean;
};

export const DATASETS: Dataset[] = [
  { id: "households", label: "Households and families", indicator: "", params: {}, geography: "United Kingdom", basis: "LFS estimate", breakdown: [], survey: false },
  { id: "household_size", label: "Household size (Census 2021)", indicator: "census-household-size", params: {}, geography: "England and Wales, countries and regions", basis: "Census Day stock", breakdown: [], survey: false, place: true },
  { id: "families_children", label: "Families with children", indicator: "families-dependent-children", params: {}, geography: "United Kingdom", basis: "LFS estimate", breakdown: ["family_type", "children"], survey: true },
  { id: "young_adults", label: "Young adults with parents", indicator: "young-adults-living-with-parents", params: {}, geography: "United Kingdom", basis: "LFS estimate", breakdown: ["sex", "age"], survey: true },
  { id: "living_alone", label: "Living alone", indicator: "living-alone-by-age-sex", params: {}, geography: "United Kingdom", basis: "LFS estimate", breakdown: ["sex", "age"], survey: true },
  { id: "marriages", label: "Marriages", indicator: "marriages-england-wales", params: {}, geography: "England and Wales", basis: "registrations, rates and ages", breakdown: ["couple_type", "partnership", "measure", "sex", "marriage_order", "previous_status"], survey: false },
  { id: "divorces", label: "Divorces and dissolutions", indicator: "divorces-and-dissolutions", params: {}, geography: "England and Wales", basis: "court records", breakdown: ["partnership", "sex"], survey: false },
  { id: "marital_status", label: "Legal marital status", indicator: "marital-status-living-arrangements", params: { category: "marital_status" }, geography: "England and Wales", basis: "LFS and population estimates", breakdown: ["status", "sex", "age"], survey: true },
  { id: "married_people", label: "Married people", indicator: "marital-status-living-arrangements", params: { category: "married_partnership" }, geography: "England and Wales", basis: "LFS and population estimates", breakdown: ["partnership", "sex", "age"], survey: true },
  { id: "living_arrangements", label: "Living arrangements", indicator: "marital-status-living-arrangements", params: { category: "living_arrangement" }, geography: "England and Wales", basis: "LFS and population estimates", breakdown: ["arrangement", "sex", "age"], survey: true },
  // The six indicators added after the first ten. Each request stays under the API's 10,000-row page:
  // the extended composition release holds 14,413 rows, so only its TS003 table is asked for; Northern
  // Ireland holds 65,391 rows down to wards, so only the country rows are asked for (as the Map does).
  { id: "civil_partnerships", label: "Civil partnerships formed", indicator: "civil-partnership-formations", params: {}, geography: "England and Wales, countries and regions", basis: "civil registration", breakdown: ["partnership", "sex"], survey: false, place: true },
  { id: "lfs_regional", label: "Households and families by region", indicator: "lfs-regional-households-and-families", params: {}, geography: "English regions, England, Wales and Scotland", basis: "LFS estimate", breakdown: ["family_type", "children", "household_size"], survey: true, place: true },
  { id: "census_composition", label: "Household composition by family type (Census 2021)", indicator: "census-household-composition-extended", params: { series: "TS003" }, geography: "England and Wales, countries and regions", basis: "Census Day stock", breakdown: [], survey: false, place: true },
  { id: "dependent_children", label: "Households with dependent children (Census 2021)", indicator: "households-with-dependent-children-census-2021", params: {}, geography: "England and Wales, local authorities", basis: "Census Day stock, rounded to 5", breakdown: ["household_type", "dependent_children"], survey: false, place: true },
  { id: "scotland_census", label: "Households by size and type, Scotland (Census 2022)", indicator: "scotland-census-households", params: {}, geography: "Scotland", basis: "Census Day stock", breakdown: [], survey: false },
  { id: "ni_census", label: "Households by size and type, Northern Ireland (Census 2021)", indicator: "ni-census-households", params: { geography_code: NATION.northernIreland }, geography: "Northern Ireland", basis: "Census Day stock", breakdown: [], survey: false },
];

export function asDataset(raw: string | null): DatasetId {
  return DATASETS.some((d) => d.id === raw) ? (raw as DatasetId) : "households";
}

export type DataLine = { key: string; cells: string[] };

function words(text: string): string {
  return text.replace(/_/g, " ");
}

/**
 * Plain names for the `kind` values that would read as codes on screen ("cp dissolutions",
 * "rate all", "married partnership"). Any other kind is shown as its own words, underscores removed.
 */
const KIND_NAME: Record<string, string> = {
  // Families and households (LFS) kinds that the chart legends do not name.
  all_households: "all households",
  all_households_size_table: "all households (size table)",
  all_families: "all families",
  average_household_size: "average household size",
  couple_household: "couple households",
  lone_parent_household: "lone-parent households",
  lone_father_family: "lone-father families",
  lone_mother_family: "lone-mother families",
  cohabiting_same_sex: "cohabiting couples (same-sex)",
  married_partnership: "married people",
  dissolutions_all: "divorces and civil partnership dissolutions",
  cp_dissolutions: "civil partnership dissolutions",
  rate_all: "rate, divorces and dissolutions",
  rate_divorce: "divorce rate",
  rate_cp_dissolution: "civil partnership dissolution rate",
  median_duration_all: "median duration, divorces and dissolutions",
  median_duration_divorce: "median duration, divorces",
  median_duration_cp_dissolution: "median duration, civil partnership dissolutions",
};

export function kindName(kind: string): string {
  return KIND_NAME[kind] ?? words(kind);
}

/** The Period cell: a year, or the exact dates when the period is not a calendar year (marriages before 1841). */
function periodText(r: Observation): string {
  if (isCalendarYear(r)) return String(yearOf(r));
  if (r.period_start === r.period_end) return r.period_end;
  return `${r.period_start} to ${r.period_end}`;
}

/** A value is a count when its unit is not a rate or an age. Counts print whole; rates and ages to one decimal. */
export function fmtDataValue(r: Observation): string {
  if (r.value == null) return "—";
  return /per |years/.test(r.unit) ? r.value.toFixed(1) : fmtPeople(r.value);
}

/** Newest first, then by kind and breakdown, so the latest estimates sit at the top. */
export function datasetLines(set: Dataset, rows: Observation[]): DataLine[] {
  const kept = set.place ? rows.filter((r) => noteField(r.notes, "geo_level") !== "la") : rows;
  return kept
    .map((r, i) => {
      const breakdown = set.breakdown
        .map((k) => noteField(r.notes, k))
        .filter((v) => v && v !== "all")
        .map(words)
        .join(" – ");
      const half = noteNumber(r.notes, "ci95");
      const cells = [
        periodText(r),
        ...(set.place ? [r.geography_label] : []),
        kindName(noteField(r.notes, "kind")),
        breakdown || "—",
        fmtDataValue(r),
        r.unit,
        ...(set.survey
          ? [half != null ? `± ${fmtPeople(half)}` : "—", cvClass(r) || "—"]
          : []),
      ];
      return { r, key: `${i}-${r.geography_code}-${r.period_end}`, cells };
    })
    .sort(
      (a, b) =>
        b.r.period_end.localeCompare(a.r.period_end) ||
        a.cells.slice(1, 4).join("|").localeCompare(b.cells.slice(1, 4).join("|")),
    )
    .map(({ key, cells }) => ({ key, cells }));
}

export function datasetHeads(set: Dataset): string[] {
  return [
    "Period",
    ...(set.place ? ["Place"] : []),
    "Measure",
    "Breakdown",
    "Value",
    "Unit",
    ...(set.survey ? ["95% interval", "Quality class"] : []),
  ];
}


/* ——— Households › Household type › Graphic: the field guide (Census 2021 TS003, England and Wales) ——— */

/**
 * One specimen = one or more published TS003 cells (some summed, e.g. married + cohabiting). The nine
 * specimens split the published total exactly. `plate` is the household-group plate drawn for the type.
 */
export const HOUSEHOLD_GUIDE_TYPES = [
  { id: "one", label: "One person", plate: "one", cells: [["one_person_under_66", "Aged under 66"], ["one_person_66_plus", "Aged 66 and over"]] },
  { id: "children", label: "Couple with dependent children", plate: "children", cells: [["married_dependent_children", "Married or civil partners"], ["cohabiting_dependent_children", "Cohabiting"]] },
  { id: "couple", label: "Couple, no children", plate: "couple", cells: [["married_no_children", "Married or civil partners"], ["cohabiting_no_children", "Cohabiting"]] },
  {
    id: "grown",
    label: "Family with grown-up children only",
    plate: "grown",
    cells: [["married_non_dependent_children", "Married or civil partners"], ["cohabiting_non_dependent_children", "Cohabiting"], ["lone_parent_non_dependent_children", "Lone parent"]],
  },
  { id: "older", label: "Family all aged 66 and over", plate: "older", cells: [["single_family_66_plus", "One family, all aged 66 and over"]] },
  { id: "lone", label: "Lone parent with dependent children", plate: "lone", cells: [["lone_parent_dependent_children", "Lone parent"]] },
  { id: "sharers", label: "Students, or all aged 66 and over, sharing", plate: "sharers", cells: [["other_household_students_or_66_plus", "All students or all aged 66 and over"]] },
  { id: "generations", label: "Other household with dependent children", plate: "generations", cells: [["other_household_dependent_children", "With dependent children"]] },
  { id: "related", label: "Other related adults", plate: "related", cells: [["other_related_household", "Related, not one family"]] },
] as const;

export type HouseholdGuideSpecimen = { id: string; label: string; plate: string; v: number; parts: { label: string; v: number }[] };

/** England and Wales TS003 cells from the extended release plus one_person_66_plus from the main release. */
export function householdGuide(ext: Observation[], main: Observation[]): { total: number; specimens: HouseholdGuideSpecimen[] } | null {
  const by = new Map<string, number>();
  for (const r of usableObs([...ext, ...main])) {
    if (r.geography_code !== "K04000001" || noteField(r.notes, "geo_level") !== "country" || noteField(r.notes, "derived")) continue;
    const kind = noteField(r.notes, "kind");
    if (kind && r.value != null) by.set(kind, r.value);
  }
  const total = by.get("total");
  if (total == null) return null;
  const specimens: HouseholdGuideSpecimen[] = [];
  for (const t of HOUSEHOLD_GUIDE_TYPES) {
    const parts = t.cells.map(([kind, label]) => ({ label, v: by.get(kind) }));
    if (parts.some((p) => p.v == null)) return null; // a missing cell would leave a hole in the whole
    const ps = parts as { label: string; v: number }[];
    specimens.push({ id: t.id, label: t.label, plate: t.plate, v: ps.reduce((a, p) => a + p.v, 0), parts: ps });
  }
  const sum = specimens.reduce((a, x) => a + x.v, 0);
  return Math.abs(sum - total) <= 1 ? { total, specimens } : null;
}
