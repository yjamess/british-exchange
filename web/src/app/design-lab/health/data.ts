/**
 * Real figures for the Health visual lab — cloud only (Exchange API → Supabase), never laptop data/.
 * Shaping reuses the Explorer's own model (health-model.ts), so a study reads the same numbers the
 * live tabs draw. Lab only.
 */

import { fetchObservations, type Observation } from "@/lib/api";
import {
  AGE_BANDS,
  AGE_SPECIFIC,
  AVOIDABLE_GROUPS,
  AVOIDABLE_INDICATOR,
  FRS_DISABILITY,
  GAP_PLACES,
  SUICIDES_EW,
  avoidableGroupSegments,
  avoidableGroupValues,
  avoidableIndexVintages,
  frsPrevalenceSeries,
  groupValues,
  indexVintages,
  publishedRange,
  suicideRateSeries,
  CAUSE_INDICATOR,
  CAUSE_NATIONS,
  LIFE_PLACES,
  QOF_CONDITION_OPTIONS,
  QOF_PREVALENCE,
  causeBars,
  causeYears,
  hleSeries,
  lifeSeries,
  noteField,
  poorHealthSeries,
  qofEnglandSeries,
  windowLabel,
  type CauseNation,
  type DeathSex,
  type LifeAge,
  type LifeSex,
} from "@/brand/people/health-model";

const FAILED: string[] = [];

async function rows(id: string, params: Record<string, string> = {}): Promise<Observation[]> {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      return (await fetchObservations(id, { limit: "10000", ...params })).observations;
    } catch (err) {
      if (attempt === 3) {
        console.error(`health lab: ${id} failed`, err);
        FAILED.push(id);
      } else await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  return [];
}

const SEXES: LifeSex[] = ["female", "male"];
const AGES: LifeAge[] = ["0", "65"];

/* ——— 01 · a life in years: life expectancy split into healthy and poor-health years ——— */

export type LifeYears = {
  place: string;
  code: string;
  sex: LifeSex;
  age: LifeAge;
  /** Newest window both series share. */
  window: string;
  life: number;
  healthy: number;
  poor: number;
};

/* ——— 02 · then and now: life expectancy, first window against the newest ——— */

export type LifeChange = { place: string; code: string; sex: LifeSex; age: LifeAge; from: number; to: number; fromLabel: string; toLabel: string };

/* ——— 03 · death rate by age group and year ——— */

export type AgeGrid = {
  bands: string[];
  years: number[];
  /** sex → band → year → rate per 1,000 */
  rate: Record<DeathSex, Record<string, Record<number, number>>>;
};

/* ——— 04 · causes then and now ——— */

export type CauseChange = {
  nation: CauseNation;
  sex: DeathSex;
  fromYear: number;
  toYear: number;
  rows: { id: string; label: string; from: number; to: number }[];
};

/* ——— 05 · long-term conditions out of 100 patients ——— */

export type Condition = { id: string; label: string; v: number; group: string; year: string };

/* ——— 06 · conditions by year (England) ——— */

export type ConditionYears = { years: string[]; rows: { id: string; label: string; byYear: Record<string, number> }[] };

/* ——— 07 · one condition across NHS regions, painted on ONS region shapes ——— */

export type ConditionRegions = Record<string, { year: string; regions: { nhs: string; label: string; v: number; ons: string[] }[] }>;

/* ——— 08 · disability prevalence, year by year ——— */

export type DisabilityYears = Record<"all" | "female" | "male", { id: string; label: string; v: number }[]>;

/* ——— 09 / A / B · healthy life expectancy (and life expectancy) by deprivation tenth, England ——— */

export type DepTenths = {
  /** `${measure}|${sex}|${age}` → tenths 1 (most deprived) … 10, newest window. */
  by: Record<string, { window: string; index: string; groups: { group: number; v: number }[]; range: number | null }>;
};

/* ——— 10 · avoidable deaths by deprivation tenth ——— */

export type AvoidableTenths = Record<
  LifeSex,
  { year: number; index: string; groups: { group: number; v: number }[]; grid: { years: number[]; byGroup: Record<number, Record<number, number>> } } | null
>;

/* ——— 11 · suicide rate, England and Wales, and English regions ——— */

export type SuicideData = {
  /** place → sex → year columns */
  lines: Record<string, Record<DeathSex, { id: string; label: string; v: number }[]>>;
  regions: Record<DeathSex, { year: number; rows: { code: string; v: number }[] }>;
};

export type LabData = {
  life: LifeYears[];
  change: LifeChange[];
  ages: AgeGrid;
  causes: CauseChange[];
  conditions: Condition[];
  conditionYears: ConditionYears;
  conditionRegions: ConditionRegions;
  disability: DisabilityYears;
  dep: DepTenths;
  avoidable: AvoidableTenths;
  suicide: SuicideData;
  failed: string[];
};

/** NHS England regions → the ONS region shapes they cover (two NHS regions span two ONS regions). */
const NHS_TO_ONS: [RegExp, string[]][] = [
  [/london/i, ["E12000007"]],
  [/south east/i, ["E12000008"]],
  [/south west/i, ["E12000009"]],
  [/east of england/i, ["E12000006"]],
  [/midlands/i, ["E12000004", "E12000005"]],
  [/north east/i, ["E12000001", "E12000003"]],
  [/north west/i, ["E12000002"]],
];

const finYear = (r: Observation) => noteField(r.notes, "reporting_year") || r.period_end.slice(0, 4);

export async function loadHealthLab(): Promise<LabData> {
  FAILED.length = 0;
  const [atBirth, nations0, nations65, hle, ageRows, causeRows, qof] = await Promise.all([
    rows("life-expectancy-at-birth"),
    rows("life-expectancy-nations-ages", { category: "0" }),
    rows("life-expectancy-nations-ages", { category: "65" }),
    Promise.all(
      LIFE_PLACES.flatMap((p) => ["<1", "65 to 69"].map((category) => rows("healthy-life-expectancy-uk", { geography_code: p.code, category }))),
    ).then((parts) => parts.flat()),
    rows("deaths-registered-ew", { series: AGE_SPECIFIC }),
    Promise.all(
      CAUSE_NATIONS.flatMap((n) => (["all", "female", "male"] as const).map((demographic) => rows(CAUSE_INDICATOR, { geography_code: n.code, demographic }))),
    ).then((parts) => parts.flat()),
    rows(QOF_PREVALENCE, { series: "qof recorded prevalence" }),
  ]);
  const [frs, depE, avoidE, suicides] = await Promise.all([
    rows(FRS_DISABILITY, { series: "disability prevalence by sex" }),
    rows("hle-by-deprivation-ew", { geography_code: GAP_PLACES.england.code }),
    rows(AVOIDABLE_INDICATOR, { geography_code: GAP_PLACES.england.code, series: "avoidable mortality" }),
    rows(SUICIDES_EW, { series: "age-standardised suicide rate" }),
  ]);
  const nations = [...nations0, ...nations65];

  // 01 + 02
  const life: LifeYears[] = [];
  const change: LifeChange[] = [];
  for (const age of AGES) {
    for (const sex of SEXES) {
      const le = lifeSeries(atBirth, nations, sex, age);
      const healthy = hleSeries(hle, sex, age);
      const poor = poorHealthSeries(le, healthy);
      for (const s of le) {
        const first = s.points[0];
        const last = s.points.at(-1);
        if (first && last && first.t !== last.t) {
          change.push({ place: s.label, code: s.id, sex, age, from: first.v, to: last.v, fromLabel: windowLabel(first.t), toLabel: windowLabel(last.t) });
        }
        const h = healthy.find((x) => x.id === s.id);
        const p = poor.find((x) => x.id === s.id);
        if (!h || !p) continue;
        const hBy = new Map(h.points.map((q) => [q.t, q.v]));
        const pBy = new Map(p.points.map((q) => [q.t, q.v]));
        const shared = [...s.points].reverse().find((q) => hBy.has(q.t) && pBy.has(q.t));
        if (!shared) continue;
        life.push({
          place: s.label,
          code: s.id,
          sex,
          age,
          window: windowLabel(shared.t),
          life: shared.v,
          healthy: hBy.get(shared.t)!,
          poor: pBy.get(shared.t)!,
        });
      }
    }
  }

  // 03
  const bands = AGE_BANDS.map((b) => b.value);
  const rate = { all: {}, female: {}, male: {} } as AgeGrid["rate"];
  const yearSet = new Set<number>();
  for (const r of ageRows) {
    if (r.value == null || noteField(r.notes, "series") !== AGE_SPECIFIC) continue;
    const sex = noteField(r.notes, "sex") as DeathSex;
    const band = noteField(r.notes, "band");
    if (!(sex in rate) || !bands.includes(band)) continue;
    const y = Number(r.period_end.slice(0, 4));
    yearSet.add(y);
    ((rate[sex][band] ??= {}) as Record<number, number>)[y] = r.value;
  }
  const ages: AgeGrid = { bands: bands.filter((b) => Object.values(rate).some((m) => m[b])), years: [...yearSet].sort((a, b) => a - b), rate };

  // 04 — each cause against itself, ten years apart (or the earliest year published)
  const years = causeYears(causeRows);
  const toYear = years.at(-1);
  const fromYear = toYear != null ? (years.find((y) => y >= toYear - 10) ?? years[0]) : undefined;
  const causes: CauseChange[] = [];
  if (toYear != null && fromYear != null && fromYear !== toYear) {
    for (const n of CAUSE_NATIONS) {
      for (const sex of ["all", "female", "male"] as DeathSex[]) {
        const a = causeBars(causeRows, n.value, sex, "rate", fromYear).bars;
        const b = causeBars(causeRows, n.value, sex, "rate", toYear).bars;
        const aBy = new Map(a.map((x) => [x.id, x.v]));
        causes.push({
          nation: n.value,
          sex,
          fromYear,
          toYear,
          rows: b.filter((x) => aBy.has(x.id)).map((x) => ({ id: x.id, label: x.label, from: aBy.get(x.id)!, to: x.v })),
        });
      }
    }
  }

  // 05 — newest year per condition, with the patient group the rate is out of
  const conditions: Condition[] = [];
  for (const c of QOF_CONDITION_OPTIONS) {
    const series = qofEnglandSeries(qof, c.value)[0];
    const last = series?.points.at(-1);
    if (!last) continue;
    const row = qof.find(
      (r) => noteField(r.notes, "group_code") === c.value && noteField(r.notes, "measure") === "prevalence" && Number(r.period_end.slice(0, 4)) === last.t,
    );
    conditions.push({
      id: c.value,
      label: c.label,
      v: last.v,
      group: noteField(row?.notes, "age_denominator") || "all ages",
      year: noteField(row?.notes, "reporting_year") || String(last.t),
    });
  }
  conditions.sort((a, b) => b.v - a.v);

  // 06
  const yearSetQ = new Set<string>();
  const cRows: ConditionYears["rows"] = [];
  for (const c of QOF_CONDITION_OPTIONS) {
    const byYear: Record<string, number> = {};
    for (const r of qof) {
      if (r.geography_code !== "E92000001" || r.value == null) continue;
      if (noteField(r.notes, "group_code") !== c.value || noteField(r.notes, "measure") !== "prevalence") continue;
      const y = finYear(r);
      byYear[y] = r.value;
      yearSetQ.add(y);
    }
    if (Object.keys(byYear).length) cRows.push({ id: c.value, label: c.label, byYear });
  }
  const qYears = [...yearSetQ].sort();
  const lastQ = qYears.at(-1) ?? "";
  cRows.sort((a, b) => (b.byYear[lastQ] ?? 0) - (a.byYear[lastQ] ?? 0));
  const conditionYears: ConditionYears = { years: qYears, rows: cRows };

  // 07
  const conditionRegions: ConditionRegions = {};
  for (const c of QOF_CONDITION_OPTIONS) {
    const reg = qof.filter(
      (r) => r.value != null && noteField(r.notes, "geo_level") === "nhs_region" && noteField(r.notes, "group_code") === c.value && noteField(r.notes, "measure") === "prevalence",
    );
    if (!reg.length) continue;
    const year = reg.map(finYear).sort().at(-1)!;
    conditionRegions[c.value] = {
      year,
      regions: reg
        .filter((r) => finYear(r) === year)
        .map((r) => ({ nhs: r.geography_code, label: r.geography_label, v: r.value!, ons: NHS_TO_ONS.find(([re]) => re.test(r.geography_label))?.[1] ?? [] })),
    };
  }

  // 08
  const frsCol = (sex: "all" | "female" | "male") => {
    const series = frsPrevalenceSeries(frs, sex)[0];
    const label = new Map<number, string>();
    for (const r of frs) {
      const t = Number(r.period_end.slice(0, 4));
      const a = r.period_start.slice(0, 4);
      label.set(t, a === String(t) ? String(t) : `${a}/${String(t).slice(2)}`);
    }
    return (series?.points ?? []).map((p) => ({ id: String(p.t), label: label.get(p.t) ?? String(p.t), v: p.v }));
  };
  const disability: DisabilityYears = { all: frsCol("all"), female: frsCol("female"), male: frsCol("male") };

  // 09 / A / B
  const dep: DepTenths = { by: {} };
  for (const measure of ["healthy", "life"] as const) {
    for (const sex of SEXES) {
      for (const age of AGES) {
        const q = { place: "england" as const, measure, sex, age };
        const latest = indexVintages(depE, q).at(-1);
        if (!latest) continue;
        const groups = groupValues(depE, q, latest.index, latest.last).map((g) => ({ group: g.group, v: g.value }));
        if (!groups.length) continue;
        dep.by[`${measure}|${sex}|${age}`] = {
          window: windowLabel(latest.last),
          index: latest.index,
          groups,
          range: publishedRange(depE, q, latest.index, latest.last),
        };
      }
    }
  }

  // 10
  const avoidable = { female: null, male: null } as AvoidableTenths;
  for (const sex of SEXES) {
    const q = { place: "england" as const, sex };
    const latest = avoidableIndexVintages(avoidE, q).at(-1);
    if (!latest) continue;
    const groups = avoidableGroupValues(avoidE, q, latest.index, latest.last).map((g) => ({ group: g.group, v: g.value }));
    const byGroup: Record<number, Record<number, number>> = {};
    const ys = new Set<number>();
    for (let g = 1; g <= AVOIDABLE_GROUPS; g++) {
      byGroup[g] = {};
      for (const seg of avoidableGroupSegments(avoidE, q, g)) for (const p of seg.points) {
        byGroup[g]![p.t] = p.v;
        ys.add(p.t);
      }
    }
    avoidable[sex] = { year: latest.last, index: latest.index, groups, grid: { years: [...ys].sort((a, b) => a - b), byGroup } };
  }

  // 11
  const suicide: SuicideData = { lines: {}, regions: { all: { year: 0, rows: [] }, female: { year: 0, rows: [] }, male: { year: 0, rows: [] } } };
  for (const code of ["E92000001", "W92000004"]) {
    suicide.lines[code] = { all: [], female: [], male: [] };
    for (const sex of ["all", "female", "male"] as DeathSex[]) {
      const pts = suicideRateSeries(suicides, code, sex)[0]?.points ?? [];
      suicide.lines[code]![sex] = pts.map((p) => ({ id: String(p.t), label: String(p.t), v: p.v }));
    }
  }
  for (const sex of ["all", "female", "male"] as DeathSex[]) {
    const regs = Array.from({ length: 9 }, (_, i) => `E1200000${i + 1}`);
    const series = regs.map((code) => ({ code, pts: suicideRateSeries(suicides, code, sex)[0]?.points ?? [] }));
    const year = Math.max(0, ...series.flatMap((x) => x.pts.map((p) => p.t)));
    suicide.regions[sex] = { year, rows: series.flatMap((x) => (x.pts.find((p) => p.t === year) ? [{ code: x.code, v: x.pts.find((p) => p.t === year)!.v }] : [])) };
  }

  return {
    life,
    change,
    ages,
    causes,
    conditions,
    conditionYears,
    conditionRegions,
    disability,
    dep,
    avoidable,
    suicide,
    failed: [...FAILED],
  };
}
