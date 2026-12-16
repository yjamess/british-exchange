/**
 * People Domain 04 (Health) — everything the Health stages work out from the published rows.
 *
 * Plain language: the canvas and the stage files only draw. Choosing which rows belong on a line,
 * splitting a deprivation line where the index changed, joining life expectancy to healthy life
 * expectancy, and naming Cornwall and the Isles of Scilly all happen here, in functions that take
 * rows and return numbers. Runtime imports are avoided on purpose (types only), so
 * `scripts/health-model.test.mjs` can run this file on its own.
 *
 * The display rules this file enforces are in docs/handover-people-04-health.md,
 * "Explorer display rules for Wave A":
 *   1. a deprivation line is split wherever the index changes and never joined across the break;
 *   2. Cornwall and the Isles of Scilly are one area, "Cornwall and Isles of Scilly";
 *   3. UK life expectancy at birth comes from `life-expectancy-at-birth`;
 *   4. no national death totals (registration counts are shown for regions only);
 *   5. years in poor health is derived (life expectancy minus healthy life expectancy), no interval.
 */

import type { Observation } from "@/lib/api";
import type { ChartRule, ChartSeries } from "../instrument/TimeChart";
import type { Area, MapShape } from "../housing/atlas/model";

// ---------------------------------------------------------------------------------------------
// Reading the rows
// ---------------------------------------------------------------------------------------------

/** One `key=value` from the semicolon-separated `notes` column ("" when the key is absent). */
export function noteField(notes: string | null | undefined, key: string): string {
  const match = new RegExp(`(?:^|;)\\s*${key}=([^;]*)`).exec(notes ?? "");
  return match ? match[1]!.trim() : "";
}

/** A row with a real number in it. A missing or suppressed value is a gap, never a zero. */
export function hasValue(row: Observation): row is Observation & { value: number } {
  return row.value != null && Number.isFinite(row.value);
}

/** The year a period ends: the x position of a three-year window or a single year. */
export function endYear(row: Observation): number {
  return Number(row.period_end.slice(0, 4));
}

/** "2022–24" for a three-year window, "2025" for a single year. */
export function periodText(row: Observation): string {
  const from = Number(row.period_start.slice(0, 4));
  const to = endYear(row);
  return to - from >= 1 ? `${from}–${String(to).slice(-2)}` : String(to);
}

/** A financial or reporting year that ends in year `t` (2025 → "2024–25"): FRS survey years, QOF years. */
export function fyLabel(t: number): string {
  return `${t - 1}–${String(t).slice(-2)}`;
}

/** "2015–16 to 2024–25" for a run of financial or reporting years ending in these years. */
export function fySpan(years: number[]): string {
  if (!years.length) return "";
  const lo = Math.min(...years);
  const hi = Math.max(...years);
  return lo === hi ? fyLabel(hi) : `${fyLabel(lo)} to ${fyLabel(hi)}`;
}

/** Axis label for a three-year window that ends in year `t` (2024 → "2022–24"). */
export function windowLabel(t: number): string {
  return `${t - 2}–${String(t).slice(-2)}`;
}

/** The 95% limits the publisher gave, when it gave them. */
export function limitsOf(row: Observation): [number, number] | null {
  const lo = Number(noteField(row.notes, "ci95_lower"));
  const hi = Number(noteField(row.notes, "ci95_upper"));
  return noteField(row.notes, "ci95_lower") !== "" && Number.isFinite(lo) && Number.isFinite(hi) ? [lo, hi] : null;
}

const round1 = (v: number) => Math.round(v * 10) / 10;

export const fmtYears = (v: number) => `${v.toFixed(1)} years`;
/** Axis number: one decimal only when it is needed, so ticks never repeat. */
export const fmtAxis = (v: number) => String(round1(v));
export const fmtRate = (v: number) => `${Math.round(v).toLocaleString("en-GB")} per 100,000`;
export const fmtPlain = (v: number) => Math.round(v).toLocaleString("en-GB");
/** Rates per 1,000 as published: one decimal (Under 1: 4.2). */
export const fmtPer1000 = (v: number) => `${v.toFixed(1)} per 1,000`;
export const fmtCount = (v: number) => Math.round(v).toLocaleString("en-GB");

// ---------------------------------------------------------------------------------------------
// Menus
// ---------------------------------------------------------------------------------------------

export type LifeSex = "female" | "male";
export type DeathSex = "all" | "female" | "male";
export type LifeAge = "0" | "65";

export const LIFE_SEX_OPTIONS: { value: LifeSex; label: string }[] = [
  { value: "female", label: "Females" },
  { value: "male", label: "Males" },
];
/** Life and Gaps default: both sexes on the chart. */
export const DEFAULT_LIFE_SEXES: LifeSex[] = ["female", "male"];
export const DEATH_SEX_OPTIONS: { value: DeathSex; label: string }[] = [
  { value: "all", label: "All people" },
  { value: "female", label: "Females" },
  { value: "male", label: "Males" },
];
export const LIFE_AGE_OPTIONS: { value: LifeAge; label: string }[] = [
  { value: "0", label: "At birth" },
  { value: "65", label: "At age 65" },
];

export const sexLabel = (sex: string) => (sex === "male" ? "males" : sex === "female" ? "females" : "all people");
export const ageLabel = (age: LifeAge) => (age === "0" ? "at birth" : "at age 65");

/**
 * Life / Gaps URL `sex=female,male` (comma list). Unknown tokens ignored; empty → both.
 * Order is always females then males so the legend stays stable.
 */
export function parseSexes(raw: string | null | undefined): LifeSex[] {
  if (!raw) return [...DEFAULT_LIFE_SEXES];
  const seen = new Set<LifeSex>();
  for (const part of raw.split(",")) {
    const p = part.trim();
    if (p === "female" || p === "male") seen.add(p);
  }
  const ordered = LIFE_SEX_OPTIONS.map((o) => o.value).filter((s) => seen.has(s));
  return ordered.length ? ordered : [...DEFAULT_LIFE_SEXES];
}

/** Stable comma list for the URL (female before male). */
export function formatSexesParam(sexes: readonly LifeSex[]): string {
  return LIFE_SEX_OPTIONS.map((o) => o.value)
    .filter((s) => sexes.includes(s))
    .join(",");
}

/** At least one sex; empty choice falls back to both. */
export function normalizeSexes(next: readonly LifeSex[]): LifeSex[] {
  const ordered = LIFE_SEX_OPTIONS.map((o) => o.value).filter((s) => next.includes(s));
  return ordered.length ? ordered : [...DEFAULT_LIFE_SEXES];
}

/** Notes / titles: "females", "males", or "females and males". */
export function formatSexesLabel(sexes: readonly LifeSex[]): string {
  const ordered = LIFE_SEX_OPTIONS.map((o) => o.value).filter((s) => sexes.includes(s));
  if (ordered.length === 1) return sexLabel(ordered[0]!);
  return "females and males";
}

/** Closed multi-menu summary (Housing Places pattern). */
export function sexesSummary(labels: string[]): string {
  if (labels.length === 0) return "—";
  if (labels.length === 1) return labels[0]!;
  return "Females and males";
}

/**
 * Tag place series with a sex so both can sit on one chart: id `place:sex`,
 * label `England – Females`.
 */
export function withSexLabel(series: ChartSeries[], sex: LifeSex): ChartSeries[] {
  const who = sex === "female" ? "Females" : "Males";
  return series.map((s) => ({ ...s, id: `${s.id}:${sex}`, label: `${s.label} – ${who}` }));
}

/**
 * Dual-sex charts: females and males must not share a colour.
 * Females use ink / cool tones; males use warm tones (tangerine, rose, gold…).
 * Place order within each sex picks the next swatch in that family.
 */
const FEMALE_SERIES_TONES = [
  "var(--bo-ink)",
  "var(--bo-chart-3)",
  "var(--bo-chart-5)",
  "var(--bo-chart-7)",
  "var(--bo-chart-10)",
  "var(--bo-chart-11)",
] as const;
const MALE_SERIES_TONES = [
  "var(--bo-chart-2)",
  "var(--bo-chart-4)",
  "var(--bo-chart-6)",
  "var(--bo-chart-8)",
  "var(--bo-chart-9)",
  "var(--bo-chart-12)",
] as const;

/** One tone per series id ending `:female` / `:male` (or plain when only one sex). */
export function sexSeriesTones(series: { id: string }[]): string[] {
  let fi = 0;
  let mi = 0;
  return series.map((s) => {
    const male = s.id.endsWith(":male") || s.id.startsWith("male|") || /(^|\|)male(\||$)/.test(s.id);
    const female =
      s.id.endsWith(":female") || s.id.startsWith("female|") || /(^|\|)female(\||$)/.test(s.id);
    if (male && !female) {
      const tone = MALE_SERIES_TONES[mi % MALE_SERIES_TONES.length]!;
      mi += 1;
      return tone;
    }
    const tone = FEMALE_SERIES_TONES[fi % FEMALE_SERIES_TONES.length]!;
    fi += 1;
    return tone;
  });
}

/** Gaps most/least pair: ink+teal for females, tangerine+rose for males. */
export const GAP_SEX_TONES: Record<LifeSex, readonly [string, string]> = {
  female: ["var(--bo-ink)", "var(--bo-chart-3)"],
  male: ["var(--bo-chart-2)", "var(--bo-chart-4)"],
};

/** Life and health: the United Kingdom alone (default) or the UK beside the four nations. */
export type LifePlaces = "uk" | "nations";
export const LIFE_PLACES_OPTIONS: { value: LifePlaces; label: string }[] = [
  { value: "uk", label: "United Kingdom" },
  { value: "nations", label: "UK and nations" },
];
export const lifePlacesLabel = (p: LifePlaces) => (p === "uk" ? "United Kingdom" : "United Kingdom and nations");

export type LifeMeasure = "life" | "healthy" | "poor";
export const LIFE_MEASURE_OPTIONS: { value: LifeMeasure; label: string }[] = [
  { value: "life", label: "Life expectancy" },
  { value: "healthy", label: "Healthy life expectancy" },
  { value: "poor", label: "Years in poor health (derived)" },
];

export type DeathMeasure = "rate" | "age" | "causes";
export const DEATH_MEASURE_OPTIONS: { value: DeathMeasure; label: string }[] = [
  { value: "rate", label: "Death rate, age-standardised" },
  { value: "age", label: "Death rate by age group" },
  { value: "causes", label: "Leading causes of death" },
];

export const SCOTLAND_DEATHS = "deaths-scotland";
export const NI_DEATHS = "deaths-northern-ireland";
export const LOCAL_LE = "life-expectancy-local-areas";
export const SCOTLAND_CODE = "S92000003";
export const NI_CODE = "N92000002";
/** ASDR series name as NRS stores it in notes / dim_series. */
export const SCOTLAND_ASDR = "age-standardised death rate";
/** Local-area life expectancy levels that paint on LA / council / LGD boundaries (never counties). */
export const LOCAL_LE_LEVELS = new Set([
  "local_authority",
  "unitary_authority",
  "council_area",
  "local_government_district",
]);

export type MapMeasure = "deaths" | "life";
export const MAP_MEASURE_OPTIONS: { value: MapMeasure; label: string }[] = [
  { value: "deaths", label: "Death rate, age-standardised" },
  { value: "life", label: "Life expectancy at birth" },
];

/** Three-year window start for a local-LE end year (2024 → 2022-01-01). */
export function localLePeriodStart(endYear: number): string {
  return `${endYear - 2}-01-01`;
}

/** Published local-LE end years (three-year windows), newest first — used when the slice has no rows yet. */
export const LOCAL_LE_END_YEARS: number[] = Array.from({ length: 2024 - 2003 + 1 }, (_, i) => 2024 - i);

export type DeathPlaces = "nations" | "regions";
export const DEATH_PLACE_OPTIONS: { value: DeathPlaces; label: string }[] = [
  { value: "nations", label: "UK nations" },
  { value: "regions", label: "English regions" },
];

// ---------------------------------------------------------------------------------------------
// Life and health
// ---------------------------------------------------------------------------------------------

/** UK first, then the four nations. England is not the UK; the four are never added up. */
export const LIFE_PLACES: { code: string; label: string }[] = [
  { code: "K02000001", label: "United Kingdom" },
  { code: "E92000001", label: "England" },
  { code: "W92000004", label: "Wales" },
  { code: "S92000003", label: "Scotland" },
  { code: "N92000002", label: "Northern Ireland" },
];
const UK = "K02000001";

function sortedPoints(map: Map<number, number>, flags?: Map<number, boolean>): ChartSeries["points"] {
  return [...map.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([t, v]) => ({ t, v, ...(flags?.get(t) ? { provisional: true } : {}) }));
}

/**
 * Period life expectancy by place, for one sex and age.
 * UK at birth is read from `life-expectancy-at-birth` (the only UK age-0 source). The nations at
 * birth, and every place at 65 (UK included), come from `life-expectancy-nations-ages`.
 */
export function lifeSeries(
  atBirth: Observation[],
  nations: Observation[],
  sex: LifeSex,
  age: LifeAge,
): ChartSeries[] {
  return LIFE_PLACES.map((place) => {
    const fromAtBirth = age === "0" && place.code === UK;
    const rows = (fromAtBirth ? atBirth : nations).filter(
      (r) =>
        r.geography_code === place.code &&
        noteField(r.notes, "sex") === sex &&
        noteField(r.notes, "age") === age &&
        hasValue(r),
    );
    const byYear = new Map<number, number>();
    const flags = new Map<number, boolean>();
    for (const r of rows) {
      byYear.set(endYear(r), r.value!);
      flags.set(endYear(r), r.observation_status === "provisional");
    }
    return { id: place.code, label: place.label, points: sortedPoints(byYear, flags) };
  }).filter((s) => s.points.length > 0);
}

/** Healthy life expectancy by place (country rows only: UK and the four nations). */
export function hleSeries(rows: Observation[], sex: LifeSex, age: LifeAge): ChartSeries[] {
  const band = age === "0" ? "<1" : "65 to 69";
  return LIFE_PLACES.map((place) => {
    const byYear = new Map<number, number>();
    const flags = new Map<number, boolean>();
    for (const r of rows) {
      if (
        r.geography_code !== place.code ||
        noteField(r.notes, "geo_level") !== "country" ||
        noteField(r.notes, "sex") !== sex ||
        noteField(r.notes, "band") !== band ||
        !hasValue(r)
      ) {
        continue;
      }
      byYear.set(endYear(r), r.value);
      flags.set(endYear(r), r.observation_status === "provisional");
    }
    return { id: place.code, label: place.label, points: sortedPoints(byYear, flags) };
  }).filter((s) => s.points.length > 0);
}

/** The published 95% limits behind each healthy life expectancy point, keyed `placeCode|endYear`. */
export function hleLimits(rows: Observation[], sex: LifeSex, age: LifeAge): Map<string, [number, number]> {
  const band = age === "0" ? "<1" : "65 to 69";
  const out = new Map<string, [number, number]>();
  for (const r of rows) {
    if (
      noteField(r.notes, "geo_level") !== "country" ||
      noteField(r.notes, "sex") !== sex ||
      noteField(r.notes, "band") !== band
    ) {
      continue;
    }
    const lim = limitsOf(r);
    if (lim) out.set(`${r.geography_code}|${endYear(r)}`, lim);
  }
  return out;
}

/**
 * Years in poor health = life expectancy minus healthy life expectancy, same place, sex, age and
 * three-year window. British Exchange works this out; ONS does not publish it and no interval is
 * given (subtracting two intervals would invent a range).
 */
export function poorHealthSeries(life: ChartSeries[], healthy: ChartSeries[]): ChartSeries[] {
  const out: ChartSeries[] = [];
  for (const le of life) {
    const hle = healthy.find((h) => h.id === le.id);
    if (!hle) continue;
    const hleByT = new Map(hle.points.map((p) => [p.t, p]));
    const points = le.points.flatMap((p) => {
      const h = hleByT.get(p.t);
      return h ? [{ t: p.t, v: round1(p.v - h.v), ...(p.provisional || h.provisional ? { provisional: true } : {}) }] : [];
    });
    if (points.length) out.push({ id: le.id, label: le.label, points });
  }
  return out;
}

export const latestOf = (series: ChartSeries | undefined) => series?.points.at(-1) ?? null;

/** "2011–13 to 2022–24", from the first and last window of the drawn series. */
export function spanOfWindows(series: ChartSeries[]): string {
  const ts = series.flatMap((s) => s.points.map((p) => p.t));
  if (!ts.length) return "";
  return `${windowLabel(Math.min(...ts))} to ${windowLabel(Math.max(...ts))}`;
}

// ---------------------------------------------------------------------------------------------
// Deaths
// ---------------------------------------------------------------------------------------------

export const ASMR = "age-standardised mortality rate";
export const COUNTS = "deaths registered";
export const AGE_SPECIFIC = "age-specific mortality rate";

/** The three England and Wales rows of the long run (1994 onwards), labels as published. */
export const DEATH_NATIONS: { code: string; label: string }[] = [
  { code: "K04000001", label: "England and Wales" },
  { code: "E92000001", label: "England" },
  { code: "W92000004", label: "Wales" },
];

export const REGIONS: { code: string; label: string }[] = [
  { code: "E12000001", label: "North East" },
  { code: "E12000002", label: "North West" },
  { code: "E12000003", label: "Yorkshire and The Humber" },
  { code: "E12000004", label: "East Midlands" },
  { code: "E12000005", label: "West Midlands" },
  { code: "E12000006", label: "East of England" },
  { code: "E12000007", label: "London" },
  { code: "E12000008", label: "South East" },
  { code: "E12000009", label: "South West" },
];

/** The single-year age groups of Table 10, oldest last, as the publisher names them. */
export const AGE_BANDS: { value: string; label: string }[] = [
  "Under 1",
  "1 to 4",
  "5 to 9",
  "10 to 14",
  "15 to 19",
  "20 to 24",
  "25 to 29",
  "30 to 34",
  "35 to 39",
  "40 to 44",
  "45 to 49",
  "50 to 54",
  "55 to 59",
  "60 to 64",
  "65 to 69",
  "70 to 74",
  "75 to 79",
  "80 to 84",
  "85 to 89",
  "90 and over",
].map((band) => ({ value: band, label: band === "Under 1" ? "Under 1 year" : band === "90 and over" ? "90 years and over" : `${band} years` }));

function lines(
  rows: Observation[],
  places: { code: string; label: string }[],
  keep: (row: Observation) => boolean,
): ChartSeries[] {
  return places
    .map((place) => {
      const byYear = new Map<number, number>();
      for (const r of rows) if (r.geography_code === place.code && hasValue(r) && keep(r)) byYear.set(endYear(r), r.value);
      return { id: place.code, label: place.label, points: sortedPoints(byYear) };
    })
    .filter((s) => s.points.length > 0);
}

/**
 * Age-standardised death rates (ESP2013), registrations. Countries come from Table 1 (1994
 * onwards); regions from Table 2 (2016 onwards). The two never share a chart.
 */
export function rateSeries(rows: Observation[], sex: DeathSex, places: DeathPlaces): ChartSeries[] {
  const base = (r: Observation) => noteField(r.notes, "series") === ASMR && noteField(r.notes, "sex") === sex;
  return places === "nations"
    ? lines(rows, DEATH_NATIONS, (r) => base(r) && noteField(r.notes, "table") === "Table_1")
    : lines(rows, REGIONS, (r) => base(r) && noteField(r.notes, "geo_level") === "region");
}

/**
 * Scotland country ASDR (ESP2013), all ages, all causes — never summed with E&W or NI.
 * Uses the NRS series name; empty when the sex or rows are missing.
 */
export function scotlandRateSeries(rows: Observation[], sex: DeathSex): ChartSeries[] {
  return lines(rows, [{ code: SCOTLAND_CODE, label: "Scotland" }], (r) => {
    return (
      noteField(r.notes, "series") === SCOTLAND_ASDR &&
      noteField(r.notes, "sex") === sex &&
      noteField(r.notes, "geo_level") === "country" &&
      noteField(r.notes, "age_scope") === "all ages" &&
      (noteField(r.notes, "cause") === "All causes" || noteField(r.notes, "cause") === "")
    );
  });
}

/** Northern Ireland country ESP2013 ASDR — never summed with other nations. */
export function niRateSeries(rows: Observation[], sex: DeathSex): ChartSeries[] {
  return lines(rows, [{ code: NI_CODE, label: "Northern Ireland" }], (r) => {
    return (
      noteField(r.notes, "series") === ASMR &&
      noteField(r.notes, "sex") === sex &&
      noteField(r.notes, "geo_level") === "country" &&
      (noteField(r.notes, "age_group") === "all ages" || noteField(r.notes, "age_group") === "")
    );
  });
}

/** Registered deaths by English region (counts). National totals are not stored or shown here. */
export function countSeries(rows: Observation[], sex: DeathSex): ChartSeries[] {
  return lines(
    rows,
    REGIONS,
    (r) => noteField(r.notes, "series") === COUNTS && noteField(r.notes, "sex") === sex && noteField(r.notes, "geo_level") === "region",
  );
}

/** Age-specific death rates for England and Wales combined, one age group, by sex. */
/** How the age-by-year grid reads: the published rate, or each age group against its own first year (derived). */
export type AgeReading = "rate" | "change";
export const AGE_READING_OPTIONS: { value: AgeReading; label: string }[] = [
  { value: "rate", label: "Rate" },
  { value: "change", label: "Against the first year" },
];

/** Age-specific death rates per 1,000 for one sex, every published band × year (the age grid). */
export function ageRateGrid(rows: Observation[], sex: DeathSex): { bands: string[]; years: number[]; rate: Record<string, Record<number, number>> } {
  const rate: Record<string, Record<number, number>> = {};
  const years = new Set<number>();
  for (const r of rows) {
    if (noteField(r.notes, "series") !== AGE_SPECIFIC || noteField(r.notes, "sex") !== sex || !hasValue(r)) continue;
    const band = noteField(r.notes, "band");
    (rate[band] ??= {})[endYear(r)] = r.value;
    years.add(endYear(r));
  }
  return { bands: AGE_BANDS.map((b) => b.value).filter((b) => rate[b]), years: [...years].sort((a, b) => a - b), rate };
}

export function ageRateSeries(rows: Observation[], band: string): ChartSeries[] {
  return (["female", "male", "all"] as const)
    .map((sex) => {
      const byYear = new Map<number, number>();
      for (const r of rows) {
        if (
          noteField(r.notes, "series") === AGE_SPECIFIC &&
          noteField(r.notes, "band") === band &&
          noteField(r.notes, "sex") === sex &&
          hasValue(r)
        ) {
          byYear.set(endYear(r), r.value);
        }
      }
      return { id: sex, label: sex === "all" ? "All people" : sex === "female" ? "Females" : "Males", points: sortedPoints(byYear) };
    })
    .filter((s) => s.points.length > 0);
}

/** Published 95% limits for the death-rate lines, keyed `placeCode|endYear` (or `sex|endYear` for age groups). */
export function deathLimits(
  rows: Observation[],
  keep: (row: Observation) => boolean,
  keyOf: (row: Observation) => string,
): Map<string, [number, number]> {
  const out = new Map<string, [number, number]>();
  for (const r of rows) {
    if (!keep(r)) continue;
    const lim = limitsOf(r);
    if (lim) out.set(`${keyOf(r)}|${endYear(r)}`, lim);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Leading causes of death (deaths-by-cause-ew, Nomis NM_161_1, ICD-10 underlying cause)
// ---------------------------------------------------------------------------------------------

export const CAUSE_INDICATOR = "deaths-by-cause-ew";
/** The row that stands for every death at all ages, from the same series (same registration basis). */
export const CAUSE_ALL = "all";
/** The publisher's title for LC41 is the only wording used: it is not the ONS definition of suicide. */
export const CAUSE_LC41 = "LC41";
/** No rate is drawn or listed when fewer than this many deaths stand behind it (the ONS reliability rule). */
export const CAUSE_MIN_DEATHS = 20;
/** The label that stands where a rate is withheld; the count is shown instead. */
export const RATE_WITHHELD = "Rate withheld: fewer than 20 deaths (publisher flag)";
export const CAUSE_SUPPORT = "Samaritans: 116 123, free to call at any time.";

export type CauseUnit = "rate" | "count";
export const CAUSE_UNIT_OPTIONS: { value: CauseUnit; label: string }[] = [
  { value: "rate", label: "Age-standardised rate" },
  { value: "count", label: "Deaths registered" },
];
export type CauseNation = "england" | "wales";
export const CAUSE_NATIONS: { value: CauseNation; code: string; label: string }[] = [
  { value: "england", code: "E92000001", label: "England" },
  { value: "wales", code: "W92000004", label: "Wales" },
];
export const CAUSE_NATION_OPTIONS = CAUSE_NATIONS.map((n) => ({ value: n.value, label: n.label }));

/** One cause as the series publishes it. */
export type CauseInfo = { code: string; label: string; icd10: string };

/**
 * Nomis keeps every cancer in one leading cause (LC02, ICD-10 C00–C97), while the ONS bulletin ranks
 * cancers by type. The published title stays; the screen adds that it is every type together.
 */
export const CAUSE_TOP = 10;
const causeTitle = (code: string, published: string) =>
  code === "LC02" ? `${published} – all types combined` : published;

const isLeading = (r: Observation) => /^LC\d{2}$/.test(noteField(r.notes, "cause_code")) && noteField(r.notes, "cause_level") === "leading_cause";

/** A cause row for one nation (never the England and Wales combined code, which the view does not read). */
const ofNation = (r: Observation) => CAUSE_NATIONS.some((n) => n.code === r.geography_code);

const deathKey = (r: Observation) =>
  `${r.geography_code}|${noteField(r.notes, "sex")}|${noteField(r.notes, "cause_code")}|${endYear(r)}`;

/** Deaths registered for every cause, place, sex and year: the count that stays visible when a rate is withheld. */
function deathCounts(rows: Observation[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of rows) {
    if (noteField(r.notes, "series") === COUNTS && hasValue(r)) out.set(deathKey(r), r.value);
  }
  return out;
}

/**
 * True when a published rate must not be drawn or listed. One rule for every cause (LC41 included):
 * the publisher's own unreliable marker, `flag_u` in the row's notes (the API serves it there, set only on
 * rate rows), or fewer than 20 deaths behind it. Nothing is inferred from the rate itself.
 */
export function rateWithheld(r: Observation, deaths: Map<string, number>): boolean {
  if (noteField(r.notes, "series") !== ASMR) return false;
  if (noteField(r.notes, "flag_u")) return true;
  const n = deaths.get(deathKey(r));
  return n != null && n < CAUSE_MIN_DEATHS;
}

/** The value to draw, or null: a gap, or a rate that is withheld (its count is shown elsewhere). */
function drawnValue(r: Observation, deaths: Map<string, number>): number | null {
  return hasValue(r) && !rateWithheld(r, deaths) ? r.value : null;
}

const causeSeriesName = (unit: CauseUnit) => (unit === "rate" ? ASMR : COUNTS);

/** The registration years the cause table covers, oldest first. */
export function causeYears(rows: Observation[]): number[] {
  const years = new Set<number>();
  for (const r of rows) if (isLeading(r) && ofNation(r) && hasValue(r)) years.add(endYear(r));
  return [...years].sort((a, b) => a - b);
}

/** A cause's published title and ICD-10 range, by LC code ("all" for all causes, all ages). */
export function causeInfo(rows: Observation[], code: string): CauseInfo | null {
  const hit = rows.find((r) => noteField(r.notes, "cause_code") === code);
  return hit ? { code, label: causeTitle(code, noteField(hit.notes, "cause")), icd10: noteField(hit.notes, "icd10") } : null;
}

/** A cause whose rate is withheld in one place and year; the count is what the reader sees. */
export type WithheldCause = { id: string; label: string; place: string; year: number; deaths: number | null };

const placeLabel = (code: string) => CAUSE_NATIONS.find((n) => n.code === code)?.label ?? code;

/**
 * The leading causes for one nation, sex and year as a plain list, largest first, plus the causes whose
 * rate is withheld (count only). Nothing is added up: the list does not cover every death and its groups overlap.
 */
export function causeBars(rows: Observation[], nation: CauseNation, sex: DeathSex, unit: CauseUnit, year: number) {
  const code = CAUSE_NATIONS.find((n) => n.value === nation)!.code;
  const deaths = deathCounts(rows);
  const bars: { id: string; label: string; v: number }[] = [];
  const withheld: WithheldCause[] = [];
  for (const r of rows) {
    if (
      !isLeading(r) ||
      r.geography_code !== code ||
      noteField(r.notes, "series") !== causeSeriesName(unit) ||
      noteField(r.notes, "sex") !== sex ||
      endYear(r) !== year ||
      !hasValue(r)
    ) {
      continue;
    }
    const id = noteField(r.notes, "cause_code");
    const label = causeTitle(id, noteField(r.notes, "cause"));
    if (rateWithheld(r, deaths)) withheld.push({ id, label, place: placeLabel(code), year, deaths: deaths.get(deathKey(r)) ?? null });
    else bars.push({ id, label, v: r.value });
  }
  return { bars: bars.sort((a, b) => b.v - a.v), withheld: withheld.sort((a, b) => (b.deaths ?? 0) - (a.deaths ?? 0)) };
}

/** One place, cause, sex and year in the chosen unit: the value, or "withheld" with the count that stays visible. */
export type CauseCell = { value: number | null; withheld: boolean; deaths: number | null };

export function causeCell(rows: Observation[], code: string, cause: string, sex: DeathSex, unit: CauseUnit, year: number): CauseCell {
  const deaths = deathCounts(rows);
  const hit = rows.find(
    (r) =>
      noteField(r.notes, "cause_code") === cause &&
      r.geography_code === code &&
      noteField(r.notes, "series") === causeSeriesName(unit) &&
      noteField(r.notes, "sex") === sex &&
      endYear(r) === year &&
      hasValue(r),
  );
  if (!hit) return { value: null, withheld: false, deaths: null };
  const held = rateWithheld(hit, deaths);
  return { value: held ? null : hit.value, withheld: held, deaths: deaths.get(deathKey(hit)) ?? null };
}

/** The all-causes (all ages) value for one nation and year, for context. Same series, same basis. */
export function causeAllValue(rows: Observation[], nation: CauseNation, sex: DeathSex, unit: CauseUnit, year: number): CauseCell {
  return causeCell(rows, CAUSE_NATIONS.find((n) => n.value === nation)!.code, CAUSE_ALL, sex, unit, year);
}

/** The years (by place) in which one cause's rate is withheld, with the count behind each. Empty for counts. */
export function causeWithheldYears(rows: Observation[], cause: string, sex: DeathSex): WithheldCause[] {
  const deaths = deathCounts(rows);
  const out: WithheldCause[] = [];
  for (const r of rows) {
    if (
      noteField(r.notes, "cause_code") === cause &&
      ofNation(r) &&
      noteField(r.notes, "sex") === sex &&
      hasValue(r) &&
      rateWithheld(r, deaths)
    ) {
      out.push({ id: cause, label: noteField(r.notes, "cause"), place: placeLabel(r.geography_code), year: endYear(r), deaths: deaths.get(deathKey(r)) ?? null });
    }
  }
  return out.sort((a, b) => a.year - b.year || a.place.localeCompare(b.place));
}

/** One cause over time: England and Wales as two separate lines, never added together. Withheld rates are gaps. */
export function causeLines(rows: Observation[], cause: string, sex: DeathSex, unit: CauseUnit): ChartSeries[] {
  const deaths = deathCounts(rows);
  return CAUSE_NATIONS.map((n) => {
    const byYear = new Map<number, number>();
    const provisional = new Map<number, boolean>();
    for (const r of rows) {
      if (
        noteField(r.notes, "cause_code") === cause &&
        r.geography_code === n.code &&
        noteField(r.notes, "series") === causeSeriesName(unit) &&
        noteField(r.notes, "sex") === sex
      ) {
        const v = drawnValue(r, deaths);
        if (v == null) continue;
        byYear.set(endYear(r), v);
        if (r.observation_status === "provisional") provisional.set(endYear(r), true);
      }
    }
    return { id: n.code, label: n.label, points: sortedPoints(byYear, provisional) };
  }).filter((x) => x.points.length > 0);
}

/**
 * The publisher's status of the figures the view draws, read from `observation_status` in the data
 * (so it changes when a provisional year is loaded): "final" for every year, or each status with its years.
 */
export function causeStatusNote(rows: Observation[]): string {
  const byStatus = new Map<string, number[]>();
  for (const r of rows) {
    if (!isLeading(r) || !ofNation(r) || !hasValue(r)) continue;
    const list = byStatus.get(r.observation_status || "unstated") ?? [];
    list.push(endYear(r));
    byStatus.set(r.observation_status || "unstated", list);
  }
  const span = (years: number[]) => `${Math.min(...years)} to ${Math.max(...years)}`;
  if (byStatus.size === 0) return "";
  if (byStatus.size === 1) {
    const [[status, years]] = [...byStatus.entries()] as [string, number[]][];
    return `Every year shown (${span(years)}) has the publisher's status "${status}" in the data.`;
  }
  return `The publisher's status in the data: ${[...byStatus.entries()].map(([status, years]) => `${status} for ${span(years)}`).join("; ")}. Provisional years are drawn dotted.`;
}

/** "December 2025 boundaries" from the map's own boundary source ("December 2025 boundaries; source updated …"). */
export function boundaryLabel(release: string | null | undefined): string {
  return (release ?? "").split(";")[0]!.trim() || "local authority boundaries";
}

// ---------------------------------------------------------------------------------------------
// Map: age-standardised rate by local authority
// ---------------------------------------------------------------------------------------------

/** The source publishes one value for the two areas, under this exact code string. */
export const CORNWALL_COMBINED = "E06000052, E06000053";
export const CORNWALL_COMBINED_NAME = "Cornwall and Isles of Scilly";
/** The two boundary shapes that make up the combined area on the map. */
export const CORNWALL_PARTS = ["E06000052", "E06000053"];

export type AreaRate = {
  /** Code as published ("E06000052, E06000053" for the combined area). */
  code: string;
  name: string;
  value: number;
  limits: [number, number] | null;
  /** The publisher's reliability flag ("u" = low reliability), "" when none. */
  flag: string;
};

/** Local-authority rates for one year and sex. Areas with no value stay out, so the map shows them as missing. */
export function areaRates(rows: Observation[], sex: DeathSex, year: number): AreaRate[] {
  const out: AreaRate[] = [];
  for (const r of rows) {
    if (
      noteField(r.notes, "series") !== ASMR ||
      noteField(r.notes, "geo_level") !== "local_authority" ||
      noteField(r.notes, "sex") !== sex ||
      endYear(r) !== year ||
      !hasValue(r)
    ) {
      continue;
    }
    out.push({
      code: r.geography_code,
      name: r.geography_code === CORNWALL_COMBINED ? CORNWALL_COMBINED_NAME : r.geography_label,
      value: r.value,
      limits: limitsOf(r),
      flag: noteField(r.notes, "flag_u"),
    });
  }
  return out;
}

/**
 * Period life expectancy at birth for local areas (UK), one sex and end year.
 * Counties are excluded (they overlap districts). City of London / Isles of Scilly stay absent if unpublished.
 */
export function localLeRates(rows: Observation[], sex: LifeSex, year: number): AreaRate[] {
  const out: AreaRate[] = [];
  for (const r of rows) {
    if (
      noteField(r.notes, "age_from") !== "0" ||
      noteField(r.notes, "sex") !== sex ||
      !LOCAL_LE_LEVELS.has(noteField(r.notes, "geo_level")) ||
      endYear(r) !== year ||
      !hasValue(r)
    ) {
      continue;
    }
    out.push({
      code: r.geography_code,
      name: r.geography_label,
      value: r.value,
      limits: limitsOf(r),
      flag: "",
    });
  }
  return out;
}

/** The years the local-authority table covers, newest first. */
export function areaYears(rows: Observation[]): number[] {
  const years = new Set<number>();
  for (const r of rows) if (noteField(r.notes, "geo_level") === "local_authority" && hasValue(r)) years.add(endYear(r));
  return [...years].sort((a, b) => b - a);
}

/** End years present in a local-LE slice (birth, local levels), newest first. */
export function localLeYears(rows: Observation[]): number[] {
  const years = new Set<number>();
  for (const r of rows) {
    if (
      noteField(r.notes, "age_from") === "0" &&
      LOCAL_LE_LEVELS.has(noteField(r.notes, "geo_level")) &&
      hasValue(r)
    ) {
      years.add(endYear(r));
    }
  }
  return [...years].sort((a, b) => b - a);
}

/** Map areas: the combined Cornwall value is painted on both of its boundary shapes, nowhere else. */
export function mapAreas(rates: AreaRate[]): Area[] {
  return rates.flatMap((rate) =>
    (rate.code === CORNWALL_COMBINED ? CORNWALL_PARTS : [rate.code]).map((code) => ({
      code,
      name: rate.name,
      level: "local" as const,
      values: [rate.value],
    })),
  );
}

/** Shapes the map may draw: England and Wales only; Cornwall's two shapes carry the combined name. */
export function mapShapes(shapes: MapShape[]): MapShape[] {
  return shapes
    .filter((s) => s.code.startsWith("E") || s.code.startsWith("W"))
    .map((s) => (CORNWALL_PARTS.includes(s.code) ? { ...s, name: CORNWALL_COMBINED_NAME } : s));
}

/** Local life-expectancy map: England, Wales, Scotland and NI local areas (never counties). */
export function mapShapesUk(shapes: MapShape[]): MapShape[] {
  return shapes.filter((s) => /^[EWSN]/.test(s.code));
}

/** A clicked shape → the published code (both Cornwall shapes mean the combined area). */
export const publishedCode = (shapeCode: string) => (CORNWALL_PARTS.includes(shapeCode) ? CORNWALL_COMBINED : shapeCode);

export type RankRow = { id: string; label: string; v: number };

/** Highest first. Ties keep the order they arrived in. */
export function ranked(rates: AreaRate[]): RankRow[] {
  return rates.map((r) => ({ id: r.code, label: r.name, v: r.value })).sort((a, b) => b.v - a.v);
}

// ---------------------------------------------------------------------------------------------
// Gaps: healthy life expectancy by deprivation (England IMD deciles, Wales WIMD quintiles)
// ---------------------------------------------------------------------------------------------

export type GapPlace = "england" | "wales";
/** Life / healthy life on the deprivation workbook; avoidable has its own tab. */
export type GapLifeMeasure = "healthy" | "life";
/** @deprecated Prefer GapLifeMeasure; avoidable is no longer a Gaps measure. */
export type GapMeasure = GapLifeMeasure;

export const GAP_PLACE_OPTIONS: { value: GapPlace; label: string }[] = [
  { value: "england", label: "England" },
  { value: "wales", label: "Wales" },
];
/** Ages for avoidable mortality are fixed at 0–74 in the published tables. */
export const GAP_AVOIDABLE_AGE_OPTIONS: { value: LifeAge; label: string }[] = [
  { value: "0", label: "Ages 0–74" },
];

export const AVOIDABLE_INDICATOR = "avoidable-mortality-by-deprivation-ew";
export const CENSUS_GENERAL_HEALTH = "census-general-health-ew";
export const CENSUS_DISABILITY = "census-disability-ew";
export const QOF_PREVALENCE = "qof-disease-prevalence-england";
export const FRS_DISABILITY = "disability-prevalence-uk";
export const SUICIDES_EW = "suicides-uk";
export const APMS_CMHC = "apms-common-mental-disorders-england";

/** Disability tab surfaces. */
export type DisabilityMeasure = "prevalence" | "age" | "region" | "impairment" | "census";
export const DISABILITY_MEASURE_OPTIONS: { value: DisabilityMeasure; label: string }[] = [
  { value: "prevalence", label: "Prevalence over time" },
  { value: "age", label: "By age group" },
  { value: "region", label: "By nation and region" },
  { value: "impairment", label: "Impairment types" },
  { value: "census", label: "Census, England and Wales" },
];

/** Mental health tab surfaces. */
export type MentalMeasure = "suicide_rate" | "suicide_count" | "cmhc" | "qof";
export const MENTAL_MEASURE_OPTIONS: { value: MentalMeasure; label: string }[] = [
  { value: "suicide_rate", label: "Suicide rate" },
  { value: "suicide_count", label: "Suicides registered" },
  { value: "cmhc", label: "Common mental conditions" },
  { value: "qof", label: "GP registers" },
];

export const QOF_MENTAL_OPTIONS: { value: string; label: string }[] = [
  { value: "DEP", label: "Depression" },
  { value: "MH", label: "Mental health (severe)" },
  { value: "DEM", label: "Dementia" },
];
/** Rate unit as the avoidable-mortality connector stores it. */
export const AVOIDABLE_RATE_UNIT = "per 100,000 (ESP2013)";
export const AVOIDABLE_SII_UNIT = "per 100,000 (ESP2013, slope index of inequality)";

/** QOF clinical register codes as published (England + NHS regions). */
export const QOF_CONDITION_OPTIONS: { value: string; label: string }[] = [
  { value: "HYP", label: "Hypertension" },
  { value: "DEP", label: "Depression" },
  { value: "OB", label: "Obesity" },
  { value: "DM", label: "Diabetes mellitus" },
  { value: "AST", label: "Asthma" },
  { value: "CHD", label: "Coronary heart disease" },
  { value: "CKD", label: "Chronic kidney disease" },
  { value: "COPD", label: "Chronic obstructive pulmonary disease" },
  { value: "AF", label: "Atrial fibrillation" },
  { value: "CAN", label: "Cancer" },
  { value: "DEM", label: "Dementia" },
  { value: "HF", label: "Heart failure" },
  { value: "HF_LVSD", label: "Heart failure (LVSD)" },
  { value: "STIA", label: "Stroke and transient ischaemic attack" },
  { value: "EP", label: "Epilepsy" },
  { value: "LD", label: "Learning disability" },
  { value: "MH", label: "Mental health (severe)" },
  { value: "NDH", label: "Non-diabetic hyperglycaemia" },
  { value: "OST", label: "Osteoporosis" },
  { value: "PAD", label: "Peripheral arterial disease" },
  { value: "PC", label: "Palliative care" },
  { value: "RA", label: "Rheumatoid arthritis" },
];

export const qofConditionLabel = (code: string) =>
  QOF_CONDITION_OPTIONS.find((o) => o.value === code)?.label ?? code;

/** England QOF recorded prevalence % for one condition over reporting years. */
export function qofEnglandSeries(rows: Observation[], groupCode: string): ChartSeries[] {
  const points = rows
    .filter(
      (r): r is Observation & { value: number } =>
        r.geography_code === "E92000001" &&
        noteField(r.notes, "measure") === "prevalence" &&
        noteField(r.notes, "group_code") === groupCode &&
        hasValue(r),
    )
    .map((r) => ({ t: endYear(r), v: r.value }))
    .sort((a, b) => a.t - b.t);
  return points.length ? [{ id: "england", label: "England", points }] : [];
}

/** NHS region prevalence % for one condition in the latest reporting year (highest first). */
/** England prevalence rows for every condition (QOF register), keyed by the published reporting year. */
function qofEngland(rows: Observation[]) {
  return rows.filter(
    (r): r is Observation & { value: number } =>
      r.geography_code === "E92000001" && noteField(r.notes, "measure") === "prevalence" && hasValue(r),
  );
}
/** The published reporting year, with the house en dash ("2025-26" → "2025–26"). */
const qofYear = (r: Observation) => (noteField(r.notes, "reporting_year") || fyLabel(endYear(r))).replace("-", "–");

/** Newest England figure for every condition, with the patient age group the register counts. Largest first. */
export function qofLatestAll(rows: Observation[]): { id: string; label: string; v: number; group: string; year: string }[] {
  const england = qofEngland(rows);
  return QOF_CONDITION_OPTIONS.flatMap((c) => {
    const mine = england.filter((r) => noteField(r.notes, "group_code") === c.value);
    if (!mine.length) return [];
    const last = mine.reduce((a, b) => (endYear(b) > endYear(a) ? b : a));
    return [{ id: c.value, label: c.label, v: last.value, group: noteField(last.notes, "age_denominator") || "all ages", year: qofYear(last) }];
  }).sort((a, b) => b.v - a.v);
}

/** England prevalence for every condition and reporting year (the condition grid). */
export function qofYearGrid(rows: Observation[]): { years: string[]; rows: { id: string; label: string; byYear: Record<string, number> }[] } {
  const england = qofEngland(rows);
  const years = [...new Set(england.map(qofYear))].sort();
  const out = QOF_CONDITION_OPTIONS.flatMap((c) => {
    const byYear: Record<string, number> = {};
    for (const r of england) if (noteField(r.notes, "group_code") === c.value) byYear[qofYear(r)] = r.value;
    return Object.keys(byYear).length ? [{ id: c.value, label: c.label, byYear }] : [];
  });
  const last = years.at(-1) ?? "";
  return { years, rows: out.sort((a, b) => (b.byYear[last] ?? 0) - (a.byYear[last] ?? 0)) };
}

export function qofRegionRanks(
  rows: Observation[],
  groupCode: string,
): { year: number; rows: { id: string; label: string; v: number }[] } | null {
  const prev = rows.filter(
    (r) =>
      noteField(r.notes, "measure") === "prevalence" &&
      noteField(r.notes, "group_code") === groupCode &&
      noteField(r.notes, "geo_level") === "nhs_region" &&
      hasValue(r),
  );
  if (!prev.length) return null;
  const year = Math.max(...prev.map(endYear));
  const ranked = prev
    .filter((r) => endYear(r) === year)
    .map((r) => ({
      id: r.geography_code,
      label: titleCaseWords(r.geography_label),
      v: r.value as number,
    }))
    .sort((a, b) => b.v - a.v || a.label.localeCompare(b.label));
  return { year, rows: ranked };
}

function titleCaseWords(raw: string): string {
  return raw
    .toLowerCase()
    .split(" ")
    .map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : w))
    .join(" ");
}

/** FRS UK disability prevalence % by sex over financial years. */
export function frsPrevalenceSeries(rows: Observation[], sex: DeathSex | "all"): ChartSeries[] {
  const want = sex;
  const points = rows
    .filter(
      (r): r is Observation & { value: number } =>
        r.geography_code === "K02000001" &&
        noteField(r.notes, "series") === "disability prevalence by sex" &&
        noteField(r.notes, "sex") === want &&
        hasValue(r),
    )
    .map((r) => ({ t: endYear(r), v: r.value }))
    .sort((a, b) => a.t - b.t);
  const label = want === "all" ? "All people" : want === "female" ? "Females" : "Males";
  return points.length ? [{ id: want, label, points }] : [];
}

/** Suicide ASMR places as published (E&W workbook — not the UK). */
export const SUICIDE_PLACE_OPTIONS: { value: string; label: string }[] = [
  { value: "E92000001", label: "England" },
  { value: "W92000004", label: "Wales" },
  { value: "K04000001", label: "England, Wales and Non-residents" },
  { value: "E12000001", label: "North East" },
  { value: "E12000002", label: "North West" },
  { value: "E12000003", label: "Yorkshire and The Humber" },
  { value: "E12000004", label: "East Midlands" },
  { value: "E12000005", label: "West Midlands" },
  { value: "E12000006", label: "East of England" },
  { value: "E12000007", label: "London" },
  { value: "E12000008", label: "South East" },
  { value: "E12000009", label: "South West" },
];

export function suicideRateSeries(rows: Observation[], geographyCode: string, sex: DeathSex): ChartSeries[] {
  const points = rows
    .filter(
      (r): r is Observation & { value: number } =>
        r.geography_code === geographyCode &&
        noteField(r.notes, "series") === "age-standardised suicide rate" &&
        noteField(r.notes, "sex") === sex &&
        hasValue(r),
    )
    .map((r) => ({ t: endYear(r), v: r.value }))
    .sort((a, b) => a.t - b.t);
  const place = SUICIDE_PLACE_OPTIONS.find((o) => o.value === geographyCode)?.label ?? geographyCode;
  return points.length ? [{ id: `${geographyCode}|${sex}`, label: place, points }] : [];
}

export function suicideLimits(
  rows: Observation[],
  geographyCode: string,
  sex: DeathSex,
): Map<number, [number, number]> {
  const out = new Map<number, [number, number]>();
  for (const r of rows) {
    if (
      r.geography_code !== geographyCode ||
      noteField(r.notes, "series") !== "age-standardised suicide rate" ||
      noteField(r.notes, "sex") !== sex
    ) {
      continue;
    }
    const lim = limitsOf(r);
    if (lim) out.set(endYear(r), lim);
  }
  return out;
}

export function suicideCountSeries(rows: Observation[], geographyCode: string, sex: DeathSex): ChartSeries[] {
  const points = rows
    .filter(
      (r): r is Observation & { value: number } =>
        r.geography_code === geographyCode &&
        noteField(r.notes, "series") === "suicides registered" &&
        noteField(r.notes, "sex") === sex &&
        hasValue(r),
    )
    .map((r) => ({ t: endYear(r), v: r.value }))
    .sort((a, b) => a.t - b.t);
  const place = SUICIDE_PLACE_OPTIONS.find((o) => o.value === geographyCode)?.label ?? geographyCode;
  return points.length ? [{ id: `${geographyCode}|${sex}|count`, label: place, points }] : [];
}

/** FRS prevalence % by age band over financial years (UK). */
export function frsAgeSeries(rows: Observation[]): ChartSeries[] {
  const bands = [
    { id: "all", label: "All people" },
    { id: "working_age", label: "Working-age adults" },
    { id: "state_pension_age", label: "State Pension age" },
    { id: "children", label: "Children" },
  ];
  return bands.flatMap((b) => {
    const points = rows
      .filter(
        (r): r is Observation & { value: number } =>
          noteField(r.notes, "series") === "disability prevalence by age group" &&
          noteField(r.notes, "band") === b.id &&
          hasValue(r),
      )
      .map((r) => ({ t: endYear(r), v: r.value }))
      .sort((a, b) => a.t - b.t);
    return points.length ? [{ id: b.id, label: b.label, points }] : [];
  });
}

export function frsRegionRanks(rows: Observation[]): { year: number; rows: { id: string; label: string; v: number }[] } | null {
  const prev = rows.filter(
    (r) => noteField(r.notes, "series") === "disability prevalence by region" && hasValue(r),
  );
  if (!prev.length) return null;
  const year = Math.max(...prev.map(endYear));
  return {
    year,
    rows: prev
      .filter((r) => endYear(r) === year)
      .map((r) => ({ id: r.geography_code, label: r.geography_label, v: r.value as number }))
      .sort((a, b) => b.v - a.v || a.label.localeCompare(b.label)),
  };
}

export function frsImpairmentRanks(
  rows: Observation[],
): { year: number; rows: { id: string; label: string; v: number }[] } | null {
  const seriesOf = (r: Observation) =>
    noteField(r.notes, "series") || r.dimensions?.series || "";
  const prev = rows.filter(
    (r) => seriesOf(r) === "impairment type share among disabled people" && hasValue(r),
  );
  if (!prev.length) return null;
  const year = Math.max(...prev.map(endYear));
  return {
    year,
    rows: prev
      .filter((r) => endYear(r) === year)
      .map((r) => ({
        id: noteField(r.notes, "impairment"),
        label: noteField(r.notes, "impairment_label") || noteField(r.notes, "impairment"),
        v: r.value as number,
      }))
      .sort((a, b) => b.v - a.v || a.label.localeCompare(b.label)),
  };
}

/** Census ASP disability severity for England (or Wales) — age-standardised %. */
export function censusDisabilityAspRanks(
  rows: Observation[],
  geographyCode: string,
): { rows: { id: string; label: string; v: number }[] } | null {
  const kinds: { id: string; label: string }[] = [
    { id: "limited_a_lot", label: "Limited a lot" },
    { id: "limited_a_little", label: "Limited a little" },
    { id: "not_disabled", label: "Not disabled" },
  ];
  const ranked = kinds.flatMap((k) => {
    const hit = rows.find(
      (r) =>
        r.geography_code === geographyCode &&
        noteField(r.notes, "series") === "TS038ASP" &&
        noteField(r.notes, "kind") === k.id &&
        hasValue(r),
    );
    return hit ? [{ id: k.id, label: k.label, v: hit.value as number }] : [];
  });
  return ranked.length ? { rows: ranked } : null;
}

/** Plain names where the published label is an acronym. */
const CMHC_LABELS: Record<string, string> = {
  any_cmhc: "Any common mental condition",
  cmhc_nos: "Mixed anxiety and depression",
};

export function apmsCmhcRanks(
  rows: Observation[],
  sex: DeathSex,
): { rows: { id: string; label: string; v: number }[] } | null {
  const order = ["any_cmhc", "cmhc_nos", "gad", "depression", "phobias", "ocd", "panic"];
  const picked = rows.filter(
    (r) =>
      noteField(r.notes, "series") === "cmhc past week" &&
      noteField(r.notes, "sex") === sex &&
      noteField(r.notes, "band") === "all" &&
      hasValue(r),
  );
  if (!picked.length) return null;
  const byCode = new Map(picked.map((r) => [noteField(r.notes, "condition"), r]));
  const ranked = order.flatMap((code) => {
    const r = byCode.get(code);
    if (!r) return [];
    return [
      {
        id: code,
        label: CMHC_LABELS[code] ?? (noteField(r.notes, "condition_label") || code),
        v: r.value as number,
      },
    ];
  });
  return ranked.length ? { rows: ranked } : null;
}

/** England and Wales are two separate series with different indices and group counts. */
export const GAP_PLACES: Record<
  GapPlace,
  { code: string; label: string; groups: number; groupWord: string; groupNote: string; indexName: string }
> = {
  england: {
    code: "E92000001",
    label: "England",
    groups: 10,
    groupWord: "tenth",
    groupNote: "imd_decile",
    indexName: "Index of Multiple Deprivation",
  },
  wales: {
    code: "W92000004",
    label: "Wales",
    groups: 5,
    groupWord: "fifth",
    groupNote: "wimd_quintile",
    indexName: "Welsh Index of Multiple Deprivation",
  },
};

const DEP_SERIES: Record<GapLifeMeasure, { values: string; sii: string; range: string }> = {
  healthy: {
    values: "healthy life expectancy by deprivation",
    sii: "slope index of inequality, healthy life expectancy",
    range: "range, healthy life expectancy",
  },
  life: {
    values: "life expectancy by deprivation",
    sii: "slope index of inequality, life expectancy",
    range: "range, life expectancy",
  },
};

export const depBand = (age: LifeAge) => (age === "0" ? "<1" : "65 to 69");

/** One drawn stretch of a deprivation line: every period that used the same index. */
export type Segment = {
  /** The index named in the rows, for example "IMD 2019". */
  index: string;
  points: ChartSeries["points"];
  /** Published 95% limits keyed by end year. */
  limits: Map<number, [number, number]>;
};

export type DepQuery = {
  place: GapPlace;
  measure: GapLifeMeasure;
  sex: LifeSex;
  age: LifeAge;
};

/** Avoidable Gaps draws IMD/WIMD tenths for both nations (never quintiles beside tenths). */
export const AVOIDABLE_GROUPS = 10;
export const avoidableGroupNote = (place: GapPlace) => (place === "england" ? "imd_decile" : "wimd_decile");

export type AvoidableQuery = { place: GapPlace; sex: LifeSex };

function avoidableRateRows(rows: Observation[], q: AvoidableQuery): Observation[] {
  const key = avoidableGroupNote(q.place);
  return rows.filter(
    (r) =>
      r.geography_code === GAP_PLACES[q.place].code &&
      r.unit === AVOIDABLE_RATE_UNIT &&
      noteField(r.notes, "series") === "avoidable mortality" &&
      noteField(r.notes, "group_kind") === "decile" &&
      noteField(r.notes, "sex") === q.sex &&
      noteField(r.notes, key) !== "" &&
      hasValue(r),
  );
}

function avoidableSiiRows(rows: Observation[], q: AvoidableQuery): Observation[] {
  return rows.filter(
    (r) =>
      r.geography_code === GAP_PLACES[q.place].code &&
      (r.unit === AVOIDABLE_SII_UNIT || r.unit.startsWith("per 100,000")) &&
      noteField(r.notes, "series") === "slope index of inequality" &&
      noteField(r.notes, "measure") === "avoidable mortality" &&
      noteField(r.notes, "sex") === q.sex &&
      hasValue(r),
  );
}

/** One deprivation tenth of avoidable mortality rates over time, split where the index changes. */
export function avoidableGroupSegments(rows: Observation[], q: AvoidableQuery, group: number): Segment[] {
  const key = avoidableGroupNote(q.place);
  return segmentsOf(avoidableRateRows(rows, q).filter((r) => Number(noteField(r.notes, key)) === group));
}

/** Published avoidable-mortality slope index (rate units), split by index vintage. */
export function avoidableSiiSegments(rows: Observation[], q: AvoidableQuery): Segment[] {
  return segmentsOf(avoidableSiiRows(rows, q));
}

export function avoidableIndexVintages(rows: Observation[], q: AvoidableQuery): { index: string; last: number; first: number }[] {
  return segmentsOf(avoidableRateRows(rows, q)).map((seg) => ({
    index: seg.index,
    first: seg.points[0]!.t,
    last: seg.points.at(-1)!.t,
  }));
}

export function avoidableGroupValues(
  rows: Observation[],
  q: AvoidableQuery,
  index: string,
  t: number,
): { group: number; value: number; limits: [number, number] | null }[] {
  const key = avoidableGroupNote(q.place);
  return avoidableRateRows(rows, q)
    .filter((r) => noteField(r.notes, "deprivation_index") === index && endYear(r) === t)
    .map((r) => ({ group: Number(noteField(r.notes, key)), value: r.value!, limits: limitsOf(r) }))
    .filter((g) => Number.isFinite(g.group))
    .sort((a, b) => a.group - b.group);
}

/** "Most deprived tenth" … for avoidable Gaps (always tenths, even in Wales). */
export function avoidableGroupName(group: number): string {
  if (group === 1) return "Most deprived tenth";
  if (group === AVOIDABLE_GROUPS) return "Least deprived tenth";
  const th = group === 2 ? "2nd" : group === 3 ? "3rd" : `${group}th`;
  return `${th} tenth`;
}

/**
 * The latest year's avoidable rate in each tenth, split into its two published parts. ONS assigns
 * each cause (or a 50/50 share of it) to preventable or treatable, so the two rates add up to the
 * avoidable rate; `preventable` is null where it is not published, and the bar is then drawn whole.
 */
export function avoidableSplit(
  rows: Observation[],
  q: AvoidableQuery,
  index: string,
  t: number,
): { group: number; avoidable: number; preventable: number | null }[] {
  const key = avoidableGroupNote(q.place);
  const prevent = new Map<number, number>();
  for (const r of rows) {
    if (
      r.geography_code === GAP_PLACES[q.place].code &&
      r.unit === AVOIDABLE_RATE_UNIT &&
      noteField(r.notes, "series") === "preventable mortality" &&
      noteField(r.notes, "group_kind") === "decile" &&
      noteField(r.notes, "sex") === q.sex &&
      noteField(r.notes, "deprivation_index") === index &&
      endYear(r) === t &&
      hasValue(r)
    ) {
      const g = Number(noteField(r.notes, key));
      if (Number.isFinite(g) && g > 0) prevent.set(g, r.value!);
    }
  }
  return avoidableGroupValues(rows, q, index, t).map((g) => ({
    group: g.group,
    avoidable: g.value,
    preventable: prevent.get(g.group) ?? null,
  }));
}

/**
 * Avoidable deaths counted each year: the ten tenths' published counts added within a year (counts
 * add up; rates do not), and the most deprived tenth's count. Totals do not depend on how areas are
 * ranked, so they run across index changes. Only years with all ten tenths published are kept.
 */
export function avoidableCounts(rows: Observation[], q: AvoidableQuery): { year: number; total: number; most: number }[] {
  const key = avoidableGroupNote(q.place);
  const byYear = new Map<number, Map<number, number>>();
  for (const r of rows) {
    if (
      r.geography_code !== GAP_PLACES[q.place].code ||
      r.unit !== "deaths" ||
      noteField(r.notes, "series") !== "avoidable mortality" ||
      noteField(r.notes, "group_kind") !== "decile" ||
      noteField(r.notes, "sex") !== q.sex ||
      !hasValue(r)
    )
      continue;
    const g = Number(noteField(r.notes, key));
    if (!Number.isFinite(g) || g < 1 || g > AVOIDABLE_GROUPS) continue;
    const y = endYear(r);
    const groups = byYear.get(y) ?? new Map<number, number>();
    groups.set(g, r.value!);
    byYear.set(y, groups);
  }
  return [...byYear.entries()]
    .filter(([, groups]) => groups.size === AVOIDABLE_GROUPS)
    .map(([year, groups]) => ({
      year,
      total: [...groups.values()].reduce((a, b) => a + b, 0),
      most: groups.get(1)!,
    }))
    .sort((a, b) => a.year - b.year);
}

/** Plain names for the ONS avoidable-mortality cause groups. */
const AVOIDABLE_CAUSE_NAMES: Record<string, string> = {
  Neoplasms: "Cancer",
  "Diseases of the circulatory system": "Heart disease and stroke",
  "Diseases of the respiratory system": "Lung diseases",
  "Alcohol-related and drug-related": "Alcohol and drugs",
  Injuries: "Injuries",
  "Infectious diseases": "Infections",
  Other: "Other causes",
  "Provisional assignment of new diseases": "New diseases (provisional)",
};

/**
 * Avoidable deaths by cause in the most and least deprived group, latest year. England publishes
 * causes by tenth, Wales by fifth: the group word comes from the rows, never assumed.
 */
export function avoidableCauses(
  rows: Observation[],
  q: AvoidableQuery,
): { year: number; groupWord: "tenth" | "fifth"; rows: { id: string; label: string; least: number; most: number }[] } | null {
  const prefix = q.place === "england" ? "imd" : "wimd";
  const cause = rows.filter(
    (r) =>
      r.geography_code === GAP_PLACES[q.place].code &&
      r.unit === AVOIDABLE_RATE_UNIT &&
      noteField(r.notes, "series") === "avoidable mortality by cause" &&
      noteField(r.notes, "sex") === q.sex &&
      hasValue(r),
  );
  if (!cause.length) return null;
  const year = Math.max(...cause.map(endYear));
  const latest = cause.filter((r) => endYear(r) === year);
  const kind = latest.some((r) => noteField(r.notes, "group_kind") === "decile") ? "decile" : "quintile";
  const key = `${prefix}_${kind}`;
  const last = kind === "decile" ? 10 : 5;
  const by = new Map<string, { least?: number; most?: number }>();
  for (const r of latest) {
    if (noteField(r.notes, "group_kind") !== kind) continue;
    const g = Number(noteField(r.notes, key));
    if (g !== 1 && g !== last) continue;
    const name = noteField(r.notes, "cause");
    const e = by.get(name) ?? {};
    if (g === 1) e.most = r.value!;
    else e.least = r.value!;
    by.set(name, e);
  }
  const out = [...by.entries()]
    .filter((e): e is [string, { least: number; most: number }] => e[1].least != null && e[1].most != null)
    .map(([name, e]) => ({ id: name, label: AVOIDABLE_CAUSE_NAMES[name] ?? name, least: e.least, most: e.most }))
    .sort((a, b) => b.most - b.least - (a.most - a.least));
  return out.length ? { year, groupWord: kind === "decile" ? "tenth" : "fifth", rows: out } : null;
}

/** Axis ticks for rate charts (no unit suffix). */
export const fmtRateAxis = (v: number) => String(Math.round(v));

function depRows(rows: Observation[], q: DepQuery, series: string): Observation[] {
  return rows.filter(
    (r) =>
      r.geography_code === GAP_PLACES[q.place].code &&
      noteField(r.notes, "series") === series &&
      noteField(r.notes, "sex") === q.sex &&
      noteField(r.notes, "band") === depBand(q.age) &&
      hasValue(r),
  );
}

/** Group rows by the index they used; oldest index first. A line is never joined across two indices. */
function segmentsOf(rows: Observation[]): Segment[] {
  const byIndex = new Map<string, Segment>();
  for (const r of [...rows].sort((a, b) => a.period_end.localeCompare(b.period_end))) {
    const index = noteField(r.notes, "deprivation_index") || "Index not stated";
    const seg: Segment = byIndex.get(index) ?? { index, points: [], limits: new Map() };
    seg.points.push({ t: endYear(r), v: r.value!, ...(r.observation_status === "provisional" ? { provisional: true } : {}) });
    const lim = limitsOf(r);
    if (lim) seg.limits.set(endYear(r), lim);
    byIndex.set(index, seg);
  }
  return [...byIndex.values()].sort((a, b) => a.points[0]!.t - b.points[0]!.t);
}

/** The line for one deprivation group (1 = most deprived), split by index. */
export function groupSegments(rows: Observation[], q: DepQuery, group: number): Segment[] {
  const key = GAP_PLACES[q.place].groupNote;
  return segmentsOf(depRows(rows, q, DEP_SERIES[q.measure].values).filter((r) => Number(noteField(r.notes, key)) === group));
}

/** The publisher's range (most against least deprived group) over time, split by index. */
export function rangeSegments(rows: Observation[], q: DepQuery): Segment[] {
  return segmentsOf(depRows(rows, q, DEP_SERIES[q.measure].range));
}

/** The published slope index of inequality (with its limits), split by index. */
export function siiSegments(rows: Observation[], q: DepQuery): Segment[] {
  return segmentsOf(depRows(rows, q, DEP_SERIES[q.measure].sii));
}

/** The index names behind a set of rows, oldest first, each with the last window it covers. */
export function indexVintages(rows: Observation[], q: DepQuery): { index: string; last: number; first: number }[] {
  return segmentsOf(depRows(rows, q, DEP_SERIES[q.measure].values)).map((seg) => ({
    index: seg.index,
    first: seg.points[0]!.t,
    last: seg.points.at(-1)!.t,
  }));
}

/** Every group's value for one window (ordered most deprived first), with limits. */
export function groupValues(
  rows: Observation[],
  q: DepQuery,
  index: string,
  t: number,
): { group: number; value: number; limits: [number, number] | null }[] {
  const key = GAP_PLACES[q.place].groupNote;
  return depRows(rows, q, DEP_SERIES[q.measure].values)
    .filter((r) => noteField(r.notes, "deprivation_index") === index && endYear(r) === t)
    .map((r) => ({ group: Number(noteField(r.notes, key)), value: r.value!, limits: limitsOf(r) }))
    .filter((g) => Number.isFinite(g.group))
    .sort((a, b) => a.group - b.group);
}

/** The publisher's own range (extremes) for one window, so the page quotes a published figure, not a subtraction. */
export function publishedRange(rows: Observation[], q: DepQuery, index: string, t: number): number | null {
  const hit = depRows(rows, q, DEP_SERIES[q.measure].range).find(
    (r) => noteField(r.notes, "deprivation_index") === index && endYear(r) === t,
  );
  return hit?.value ?? null;
}

/**
 * Labelled breaks for the chart: one vertical rule halfway between the last window of one index
 * and the first window of the next, named "Index change: IMD 2019 to IMD 2025".
 */
export function breakRules(segments: { index: string; points: { t: number }[] }[]): ChartRule[] {
  const ordered = [...segments].filter((s) => s.points.length > 0).sort((a, b) => a.points[0]!.t - b.points[0]!.t);
  const seen = new Set<string>();
  const rules: ChartRule[] = [];
  for (let i = 1; i < ordered.length; i++) {
    const before = ordered[i - 1]!;
    const after = ordered[i]!;
    const key = `${before.index}>${after.index}`;
    if (seen.has(key) || before.index === after.index) continue;
    seen.add(key);
    rules.push({
      id: key,
      t: (before.points.at(-1)!.t + after.points[0]!.t) / 2,
      label: `Index change: ${before.index} to ${after.index}`,
      active: true,
    });
  }
  return rules;
}

/** Name for a deprivation group: "Most deprived tenth", "3rd tenth", "Least deprived fifth". */
export function groupName(place: GapPlace, group: number): string {
  const { groups, groupWord } = GAP_PLACES[place];
  if (group === 1) return `Most deprived ${groupWord}`;
  if (group === groups) return `Least deprived ${groupWord}`;
  const th = group === 2 ? "2nd" : group === 3 ? "3rd" : `${group}th`;
  return `${th} ${groupWord}`;
}

// ---------------------------------------------------------------------------------------------
// Data tab
// ---------------------------------------------------------------------------------------------

export type HealthDatasetId =
  | "life_uk"
  | "life_nations"
  | "hle"
  | "life_local"
  | "deaths_rate"
  | "deaths_count"
  | "deaths_age"
  | "deaths_cause"
  | "deaths_scotland"
  | "deaths_ni"
  | "avoidable"
  | "census_health"
  | "census_disability"
  | "qof"
  | "frs_disability"
  | "suicides"
  | "apms_cmhc";

export type HealthDataset = {
  id: HealthDatasetId;
  label: string;
  indicator: string;
  geography: string;
  basis: string;
  /** API requests (each under the 10,000-row cap) that together read the whole dataset. "" = the pack already holds it. */
  source: "pack" | "slice";
  parts: Record<string, string>[];
  heads: string[];
};

const THREE_SEXES = ["all", "female", "male"];

export const HEALTH_DATASETS: HealthDataset[] = [
  {
    id: "life_uk",
    label: "Life expectancy at birth, United Kingdom",
    indicator: "life-expectancy-at-birth",
    geography: "United Kingdom",
    basis: "Period life tables",
    source: "pack",
    parts: [],
    heads: ["Period", "Place", "Sex", "Age", "Years"],
  },
  {
    id: "life_nations",
    label: "Life expectancy by nation, at birth and at 65",
    indicator: "life-expectancy-nations-ages",
    geography: "England, Wales, Scotland and Northern Ireland",
    basis: "Period life tables",
    source: "pack",
    parts: [],
    heads: ["Period", "Place", "Sex", "Age", "Years"],
  },
  {
    id: "hle",
    label: "Healthy life expectancy, United Kingdom and nations",
    indicator: "healthy-life-expectancy-uk",
    geography: "United Kingdom and nations",
    basis: "Survey-based, official statistics in development",
    source: "pack",
    parts: [],
    heads: ["Period", "Place", "Sex", "Age", "Years", "95% lower", "95% upper"],
  },
  {
    id: "life_local",
    label: "Life expectancy for local areas of the UK",
    indicator: LOCAL_LE,
    geography: "UK local areas (abridged)",
    basis: "Period life tables, three-year windows",
    source: "slice",
    // One sex × one window stays under the 10,000-row cap (~9,440 rows).
    parts: [
      { demographic: "female", period_start: "2022-01-01" },
      { demographic: "male", period_start: "2022-01-01" },
    ],
    heads: ["Period", "Place", "Sex", "Age from", "Level", "Years", "95% lower", "95% upper"],
  },
  {
    id: "deaths_rate",
    label: "Deaths registered, age-standardised rates",
    indicator: "deaths-registered-ew",
    geography: "England and Wales, regions and local authorities",
    basis: "Registrations, age-standardised",
    source: "slice",
    parts: THREE_SEXES.map((demographic) => ({ series: ASMR, demographic })),
    heads: ["Year", "Area", "Sex", "Per 100,000", "95% lower", "95% upper", "Flag"],
  },
  {
    id: "deaths_count",
    label: "Deaths registered, counts by area",
    indicator: "deaths-registered-ew",
    geography: "Regions and local authorities",
    basis: "Registrations",
    source: "slice",
    parts: THREE_SEXES.map((demographic) => ({ series: COUNTS, demographic })),
    heads: ["Year", "Area", "Sex", "Deaths registered"],
  },
  {
    id: "deaths_age",
    label: "Deaths registered, rates by age group",
    indicator: "deaths-registered-ew",
    geography: "England and Wales",
    basis: "Registrations, rate per 1,000",
    source: "slice",
    parts: [{ series: AGE_SPECIFIC }],
    heads: ["Year", "Area", "Sex", "Age group", "Per 1,000", "95% lower", "95% upper"],
  },
  {
    id: "deaths_cause",
    label: "Deaths by cause, England and Wales",
    indicator: CAUSE_INDICATOR,
    geography: "England, Wales and England and Wales (counts only)",
    basis: "Registrations, underlying cause",
    source: "slice",
    // One request per place keeps each under the 10,000-row cap (England and Wales 7,293 rows each, combined 3,666).
    parts: [{ geography_code: "E92000001" }, { geography_code: "W92000004" }, { geography_code: "K04000001" }],
    heads: ["Year", "Area", "Sex", "Cause", "ICD-10", "Measure", "Value", "Flag"],
  },
  {
    id: "deaths_scotland",
    label: "Deaths, Scotland (age-standardised)",
    indicator: SCOTLAND_DEATHS,
    geography: "Scotland, NHS boards and council areas",
    basis: "Registrations, age-standardised",
    source: "slice",
    parts: THREE_SEXES.map((demographic) => ({ series: SCOTLAND_ASDR, demographic })),
    heads: ["Year", "Area", "Sex", "Age scope", "Cause", "Per 100,000"],
  },
  {
    id: "deaths_ni",
    label: "Deaths, Northern Ireland",
    indicator: NI_DEATHS,
    geography: "Northern Ireland and local government districts",
    basis: "Registrations; age-standardised rates where published",
    source: "slice",
    parts: THREE_SEXES.map((demographic) => ({ demographic })),
    heads: ["Year", "Area", "Sex", "Measure", "Value"],
  },
  {
    id: "avoidable",
    label: "Avoidable mortality by deprivation, England and Wales",
    indicator: AVOIDABLE_INDICATOR,
    geography: "England and Wales (separate)",
    basis: "Registrations, ages 0–74, age-standardised",
    source: "slice",
    // One geography × series stays under the 10,000-row API cap (England by-cause is ~7,040).
    parts: ["E92000001", "W92000004"].flatMap((geography_code) =>
      [
        "avoidable mortality",
        "preventable mortality",
        "treatable mortality",
        "avoidable mortality by cause",
        "slope index of inequality",
      ].map((series) => ({ geography_code, series })),
    ),
    heads: ["Year", "Place", "Measure", "Group", "Sex", "Unit", "Value", "95% lower", "95% upper", "Flag"],
  },
  {
    id: "census_health",
    label: "Census 2021 general health, England and Wales",
    indicator: CENSUS_GENERAL_HEALTH,
    geography: "England and Wales (countries, regions, counties, local authorities)",
    basis: "Usual residents on Census Day; counts and age-standardised percent",
    source: "slice",
    parts: [{ series: "TS037" }, { series: "TS037ASP" }],
    heads: ["Census day", "Place", "Level", "Category", "Measure", "Value"],
  },
  {
    id: "census_disability",
    label: "Census 2021 disability, England and Wales",
    indicator: CENSUS_DISABILITY,
    geography: "England and Wales (countries, regions, counties, local authorities)",
    basis: "Equality Act two-stage; counts and age-standardised percent",
    source: "slice",
    parts: [{ series: "TS038" }, { series: "TS038ASP" }],
    heads: ["Census day", "Place", "Level", "Category", "Role", "Measure", "Value"],
  },
  {
    id: "qof",
    label: "GP-recorded disease prevalence, England",
    indicator: QOF_PREVALENCE,
    geography: "England and NHS commissioning regions",
    basis: "GP clinical registers; recorded prevalence, not true prevalence",
    source: "slice",
    parts: [{ series: "qof recorded prevalence" }],
    heads: ["Year", "Place", "Condition", "Measure", "Value", "Age denominator"],
  },
  {
    id: "frs_disability",
    label: "Disability prevalence (Family Resources Survey), UK",
    indicator: FRS_DISABILITY,
    geography: "United Kingdom, nations and English regions as published",
    basis: "Equality Act survey definition; not age-standardised",
    source: "slice",
    parts: [{}],
    heads: ["Year", "Place", "Series", "Sex", "Band / type", "Value", "Unit"],
  },
  {
    id: "suicides",
    label: "Suicides registered, England and Wales",
    indicator: SUICIDES_EW,
    geography: "England and Wales (not the UK)",
    basis: "ONS suicide definition; registrations",
    source: "slice",
    parts: [{ series: "age-standardised suicide rate" }, { series: "suicides registered" }],
    heads: ["Year", "Place", "Sex", "Measure", "Value", "95% lower", "95% upper"],
  },
  {
    id: "apms_cmhc",
    label: "Common mental health conditions, England",
    indicator: APMS_CMHC,
    geography: "England",
    basis: "Past-week survey assessment; adults",
    source: "slice",
    parts: [{}],
    heads: ["Year", "Place", "Condition", "Sex", "Age band", "Percent"],
  },
];

export function asDataset(raw: string | null): HealthDatasetId {
  return HEALTH_DATASETS.some((d) => d.id === raw) ? (raw as HealthDatasetId) : "life_uk";
}

export type TableLine = { key: string; cells: string[] };

const dash = "—";
const num = (v: number | null | undefined, digits = 1) => (v == null ? dash : v.toFixed(digits));
const sexWord = (s: string) => (s === "all" ? "All people" : s === "female" ? "Females" : s === "male" ? "Males" : s || dash);
const ageWord = (age: string) => (age === "0" || age === "<1" ? "At birth" : age === "65" || age === "65 to 69" ? "At 65" : age || dash);

/** Rows as published, newest first. A missing value prints a dash, never zero. */
/** Published snake_case codes as plain words: "limited_a_lot" → "Limited a lot". */
function codeWord(code: string): string {
  if (!code) return dash;
  const w = code.replace(/_/g, " ").replace("long term", "long-term");
  return w.charAt(0).toUpperCase() + w.slice(1);
}

const LEVEL_WORDS: Record<string, string> = {
  country: "Nation",
  region: "Region",
  utla: "County or unitary authority",
  la: "Local authority",
  parent: "Total",
  category: "Category",
  total: "Total",
};
const levelWord = (code: string) => (code ? (LEVEL_WORDS[code] ?? codeWord(code)) : dash);

export function datasetLines(set: HealthDataset, rows: Observation[]): TableLine[] {
  const sorted = [...rows].sort(
    (a, b) =>
      b.period_end.localeCompare(a.period_end) ||
      a.geography_label.localeCompare(b.geography_label) ||
      a.notes.localeCompare(b.notes),
  );
  return sorted.map((r, i) => {
    const key = `${set.id}-${i}`;
    const lim = limitsOf(r);
    const v = hasValue(r) ? r.value : null;
    switch (set.id) {
      case "life_uk":
      case "life_nations":
        return {
          key,
          cells: [periodText(r), r.geography_label, sexWord(noteField(r.notes, "sex")), ageWord(noteField(r.notes, "age")), num(v, 2)],
        };
      case "hle":
        return {
          key,
          cells: [
            periodText(r),
            r.geography_label,
            sexWord(noteField(r.notes, "sex")),
            ageWord(noteField(r.notes, "band")),
            num(v),
            num(lim?.[0]),
            num(lim?.[1]),
          ],
        };
      case "deaths_rate":
        return {
          key,
          cells: [
            periodText(r),
            r.geography_code === CORNWALL_COMBINED ? CORNWALL_COMBINED_NAME : r.geography_label,
            sexWord(noteField(r.notes, "sex")),
            v == null ? dash : fmtPlain(v),
            lim ? fmtPlain(lim[0]) : dash,
            lim ? fmtPlain(lim[1]) : dash,
            noteField(r.notes, "flag_u") ? "Low reliability" : "",
          ],
        };
      case "deaths_count":
        return {
          key,
          cells: [
            periodText(r),
            r.geography_code === CORNWALL_COMBINED ? CORNWALL_COMBINED_NAME : r.geography_label,
            sexWord(noteField(r.notes, "sex")),
            v == null ? dash : fmtCount(v),
          ],
        };
      case "deaths_age":
        return {
          key,
          cells: [
            periodText(r),
            r.geography_label,
            sexWord(noteField(r.notes, "sex")),
            noteField(r.notes, "band") || dash,
            num(v, 2),
            num(lim?.[0], 2),
            num(lim?.[1], 2),
          ],
        };
      case "deaths_cause": {
        const isRate = noteField(r.notes, "series") === ASMR;
        const code = noteField(r.notes, "cause_code");
        return {
          key,
          cells: [
            periodText(r),
            r.geography_code === CORNWALL_COMBINED ? CORNWALL_COMBINED_NAME : r.geography_code === "K04000001" ? "England and Wales (includes non-residents)" : r.geography_label,
            sexWord(noteField(r.notes, "sex")),
            `${noteField(r.notes, "cause") || dash}${code ? ` (${code})` : ""}`,
            noteField(r.notes, "icd10") || dash,
            isRate ? "Rate per 100,000" : "Deaths registered",
            v == null ? dash : isRate ? num(v, 2) : fmtCount(v),
            noteField(r.notes, "flag_u") ? "Low reliability" : "",
          ],
        };
      }
      case "life_local":
        return {
          key,
          cells: [
            periodText(r),
            r.geography_label,
            sexWord(noteField(r.notes, "sex")),
            noteField(r.notes, "age_from") || dash,
            levelWord(noteField(r.notes, "geo_level")),
            num(v, 2),
            num(lim?.[0], 2),
            num(lim?.[1], 2),
          ],
        };
      case "deaths_scotland":
        return {
          key,
          cells: [
            periodText(r),
            r.geography_label,
            sexWord(noteField(r.notes, "sex")),
            noteField(r.notes, "age_scope") || dash,
            noteField(r.notes, "cause") || dash,
            v == null ? dash : noteField(r.notes, "series") === SCOTLAND_ASDR ? num(v, 1) : fmtCount(v),
          ],
        };
      case "deaths_ni": {
        const series = noteField(r.notes, "series");
        const isRate = series.includes("rate") || series.includes("mortality rate");
        return {
          key,
          cells: [
            periodText(r),
            r.geography_label,
            sexWord(noteField(r.notes, "sex")),
            series || dash,
            v == null ? dash : isRate ? num(v, 1) : fmtCount(v),
          ],
        };
      }
      case "avoidable": {
        const series = noteField(r.notes, "series");
        const groupKind = noteField(r.notes, "group_kind");
        const groupKey =
          noteField(r.notes, "imd_decile") ||
          noteField(r.notes, "wimd_decile") ||
          noteField(r.notes, "imd_quintile") ||
          noteField(r.notes, "wimd_quintile");
        const cause = noteField(r.notes, "cause");
        const measureWord = (m: string) => (m ? `${m.charAt(0).toUpperCase()}${m.slice(1).replace("mortality", "deaths")}` : dash);
        const measure =
          series === "slope index of inequality"
            ? `Slope index – ${measureWord(noteField(r.notes, "measure") || "avoidable mortality").toLowerCase()}`
            : cause
              ? `Avoidable deaths – ${AVOIDABLE_CAUSE_NAMES[cause] ?? cause}`
              : measureWord(series);
        const group =
          series === "slope index of inequality"
            ? "Across tenths"
            : groupKey
              ? `${groupKind === "decile" ? "Tenth" : groupKind === "quintile" ? "Fifth" : "Group"} ${groupKey}${groupKey === "1" ? " (most deprived)" : ""}`
              : dash;
        const flag = noteField(r.notes, "reliability") || noteField(r.notes, "flag_u");
        return {
          key,
          cells: [
            periodText(r),
            r.geography_label,
            measure,
            group,
            sexWord(noteField(r.notes, "sex")),
            r.unit ? r.unit.replace(/\s*\(ESP ?2013\)/i, ", age-standardised") : dash,
            v == null ? dash : r.unit.startsWith("deaths") ? fmtCount(v) : num(v, 1),
            num(lim?.[0], 1),
            num(lim?.[1], 1),
            flag ? "Low reliability" : "",
          ],
        };
      }
      case "census_health":
      case "census_disability": {
        const series = noteField(r.notes, "series");
        const isAsp = series.endsWith("ASP");
        return {
          key,
          cells: [
            noteField(r.notes, "census_day") === "2021-03-21" ? "21 March 2021" : noteField(r.notes, "census_day") || periodText(r),
            r.geography_label,
            levelWord(noteField(r.notes, "geo_level")),
            codeWord(noteField(r.notes, "kind")),
            ...(set.id === "census_disability" ? [levelWord(noteField(r.notes, "role"))] : []),
            isAsp ? "Age-standardised %" : "Usual residents",
            v == null ? dash : isAsp ? num(v, 1) : fmtCount(v),
          ],
        };
      }
      case "qof": {
        const isPrev = noteField(r.notes, "measure") === "prevalence";
        return {
          key,
          cells: [
            noteField(r.notes, "reporting_year") || periodText(r),
            r.geography_label,
            noteField(r.notes, "condition") || dash,
            isPrev ? "Recorded prevalence %" : "Patients on register",
            v == null ? dash : isPrev ? num(v, 2) : fmtCount(v),
            noteField(r.notes, "age_denominator") || dash,
          ],
        };
      }
      case "frs_disability": {
        const isPct = (r.unit || "").startsWith("percent");
        const bandOrType =
          noteField(r.notes, "impairment_label") ||
          noteField(r.notes, "band_label") ||
          noteField(r.notes, "band") ||
          dash;
        return {
          key,
          cells: [
            periodText(r),
            r.geography_label,
            noteField(r.notes, "series") || dash,
            sexWord(noteField(r.notes, "sex")),
            bandOrType,
            v == null ? dash : isPct ? num(v, 1) : num(v, 1),
            r.unit || dash,
          ],
        };
      }
      case "suicides": {
        const isRate = noteField(r.notes, "series") === "age-standardised suicide rate";
        return {
          key,
          cells: [
            periodText(r),
            r.geography_label,
            sexWord(noteField(r.notes, "sex")),
            isRate ? "Age-standardised rate per 100,000" : "Deaths registered",
            v == null ? dash : isRate ? num(v, 1) : fmtCount(v),
            lim ? num(lim[0], 1) : dash,
            lim ? num(lim[1], 1) : dash,
          ],
        };
      }
      case "apms_cmhc":
        return {
          key,
          cells: [
            periodText(r),
            r.geography_label,
            noteField(r.notes, "condition_label") || noteField(r.notes, "condition") || dash,
            sexWord(noteField(r.notes, "sex")),
            noteField(r.notes, "band_label") || noteField(r.notes, "band") || dash,
            v == null ? dash : num(v, 1),
          ],
        };
      default:
        return {
          key,
          cells: [periodText(r), r.geography_label, v == null ? dash : String(v)],
        };
    }
  });
}
