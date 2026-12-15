/**
 * Real figures for the Households visual lab — cloud only (Exchange API → Supabase), never laptop data/.
 * Each study gets a compact, already-shaped slice. Part-to-whole studies check their parts against the
 * published total here, so a square on screen never stands for a gap in the data.
 * Lab only; a port moves the shaping into households-model.ts.
 */

import { fetchObservations, type Observation as ApiObservation } from "@/lib/api";

/** An observation with a published value (nulls are dropped at fetch). */
type Observation = Omit<ApiObservation, "value"> & { value: number };

const FAILED: string[] = [];

async function obs(id: string, params: Record<string, string> = {}): Promise<Observation[]> {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      return (await fetchObservations(id, { limit: "10000", ...params })).observations.filter(
        (r): r is Observation => r.value != null && Number.isFinite(r.value),
      );
    } catch (err) {
      if (attempt === 3) {
        console.error(`households lab: ${id} failed`, err);
        FAILED.push(id);
      } else await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  return [];
}

function notes(n: string | undefined | null): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (n ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) {
      const k = part.slice(0, i).trim();
      if (!(k in out)) out[k] = part.slice(i + 1).trim();
    }
  }
  return out;
}

const yearOf = (r: Observation) => r.period_start.slice(0, 4);
const near = (a: number, b: number, tol = 0.01) => Math.abs(a - b) <= Math.max(1, Math.abs(b) * tol);

/* ——— 01 · household size: households and the people in them ——— */

export const SIZES = ["one", "two", "three", "four", "five", "six_plus"] as const;
export type SizeYear = {
  year: string;
  households: number[]; // by size, persons per household 1…6+
  total: number;
  average: number;
  /** People living in households of each size. 1–5 = size × count; 6+ = average × total minus the rest (derived). */
  people: number[];
};

function shapeSize(rows: Observation[]): SizeYear[] {
  const by = new Map<string, number>();
  for (const r of rows) by.set(`${notes(r.notes).kind}|${yearOf(r)}`, r.value);
  const years = [...new Set(rows.map(yearOf))].sort();
  const out: SizeYear[] = [];
  for (const y of years) {
    const hh = SIZES.map((s) => by.get(`size_${s}|${y}`));
    const total = by.get(`all_households_size_table|${y}`);
    const average = by.get(`average_household_size|${y}`);
    if (hh.some((v) => v == null) || total == null || average == null) continue;
    const h = hh as number[];
    if (!near(h.reduce((t, v) => t + v, 0), total)) continue; // parts must make the whole
    const people = h.slice(0, 5).map((v, i) => v * (i + 1));
    people.push(Math.max(h[5]! * 6, average * total - people.reduce((t, v) => t + v, 0)));
    out.push({ year: y, households: h, total, average, people });
  }
  return out;
}

/* ——— 02 · living arrangements by age (the section) ——— */

export const ARRANGEMENTS = [
  "couple_married",
  "couple_cohabiting_never_married",
  "couple_cohabiting_previously_married",
  "not_in_couple_previously_married",
  "not_in_couple_never_married",
] as const;
export const SECTION_AGES = ["16-29", "30-34", "35-39", "40-44", "45-49", "50-54", "55-59", "60-64", "65-69", "70+"] as const;
export type SectionYear = {
  year: string;
  /** age → arrangement → persons. In 2025 the youngest floor is 18–29 (ONS changed the band). */
  floors: Record<string, Record<string, number>>;
  youngest: string;
};

function shapeSection(rows: Observation[]): SectionYear[] {
  const by = new Map<string, number>();
  for (const r of rows) {
    const n = notes(r.notes);
    if (n.kind !== "living_arrangement" || n.sex !== "all" || n.gap) continue;
    by.set(`${yearOf(r)}|${n.age}|${n.arrangement}`, r.value);
  }
  const years = [...new Set(rows.map(yearOf))].sort();
  const out: SectionYear[] = [];
  for (const y of years) {
    const floors: Record<string, Record<string, number>> = {};
    let youngest = "16-29";
    let ok = true;
    for (const age of SECTION_AGES) {
      const src = age === "16-29" && !by.has(`${y}|16-29|couple_married`) ? "18-29" : age;
      if (age === "16-29") youngest = src;
      const floor: Record<string, number> = {};
      for (const a of ARRANGEMENTS) floor[a] = by.get(`${y}|${src}|${a}`) ?? 0;
      if (!Object.values(floor).some((v) => v > 0)) ok = false;
      floors[age] = floor;
    }
    if (ok) out.push({ year: y, floors, youngest });
  }
  return out;
}

/* ——— 03 · living with parents, single year of age × year ——— */

export type ParentsGrid = {
  ages: string[];
  years: string[];
  /** sex → [age][year] → { share %, persons, population } */
  cells: Record<string, ({ share: number; persons: number; population: number } | null)[][]>;
};

function shapeParents(rows: Observation[]): ParentsGrid {
  const by = new Map<string, number>();
  for (const r of rows) {
    const n = notes(r.notes);
    if (n.age_kind !== "single_year") continue;
    by.set(`${n.sex}|${n.age}|${n.kind}|${yearOf(r)}`, r.value);
  }
  const ages = Array.from({ length: 20 }, (_, i) => String(15 + i));
  const years = [...new Set(rows.map(yearOf))].sort();
  const cells: ParentsGrid["cells"] = {};
  for (const sex of ["all", "female", "male"]) {
    cells[sex] = ages.map((a) =>
      years.map((y) => {
        const persons = by.get(`${sex}|${a}|living_with_parents|${y}`);
        const population = by.get(`${sex}|${a}|population|${y}`);
        if (persons == null || !population) return null;
        return { share: (persons / population) * 100, persons, population };
      }),
    );
  }
  return { ages, years, cells };
}

/* ——— 04 · dependent children by family ——— */

export const CHILD_FAMILY = ["married_couple", "civil_partner_couple", "cohabiting_opposite_sex", "cohabiting_same_sex", "lone_parent"] as const;
export const CHILD_COUNT = ["one", "two", "three_plus"] as const;
export type ChildrenYear = {
  year: string;
  total: number;
  family: Record<string, number>;
  count: Record<string, number>;
  families: number;
};

function shapeChildren(rows: Observation[]): ChildrenYear[] {
  const by = new Map<string, number>();
  for (const r of rows) {
    const n = notes(r.notes);
    if (n.gap) continue;
    by.set(`${n.kind}|${n.family_type}|${n.children}|${yearOf(r)}`, r.value);
  }
  const years = [...new Set(rows.map(yearOf))].sort();
  const out: ChildrenYear[] = [];
  for (const y of years) {
    const total = by.get(`dependent_children|all|all|${y}`);
    const families = by.get(`families_with_children|all|all|${y}`);
    if (total == null || families == null) continue;
    const family = Object.fromEntries(CHILD_FAMILY.map((f) => [f, by.get(`dependent_children|${f}|all|${y}`) ?? 0]));
    const count = Object.fromEntries(CHILD_COUNT.map((c) => [c, by.get(`dependent_children|all|${c}|${y}`) ?? 0]));
    // Both splits must make the published total (within the LFS's own rounding), or the year is left out.
    const fs = Object.values(family).reduce((t, v) => t + v, 0);
    const cs = Object.values(count).reduce((t, v) => t + v, 0);
    if (!near(fs, total) || !near(cs, total)) continue;
    out.push({ year: y, total, family, count, families });
  }
  return out;
}

/* ——— 05 · marriages and divorces, the long record ——— */

export type VowYear = { v: number; count?: number; note?: string };
export type Vows = {
  marriageMen: Record<string, VowYear>;
  marriageWomen: Record<string, VowYear>;
  divorce: Record<string, VowYear>;
};

function shapeVows(mar: Observation[], div: Observation[]): Vows {
  const counts = new Map<string, number>();
  for (const r of mar) {
    const n = notes(r.notes);
    if (n.kind === "marriages" && n.couple_type === "opposite_sex" && r.period_start.slice(5, 10) === "01-01") counts.set(yearOf(r), r.value);
  }
  const men: Record<string, VowYear> = {};
  const women: Record<string, VowYear> = {};
  for (const r of mar) {
    const n = notes(r.notes);
    if (n.kind !== "marriage_rate" || n.partnership !== "opposite_sex" || n.measure !== "per_1000_unmarried" || n.marriage_order !== "all") continue;
    const y = yearOf(r);
    const target = n.sex === "male" ? men : n.sex === "female" ? women : null;
    if (target) target[y] = { v: r.value, count: counts.get(y) };
  }
  const divCount = new Map<string, number>();
  for (const r of div) {
    const n = notes(r.notes);
    if (n.kind === "divorces" && n.partnership === "all" && n.sex === "all") divCount.set(yearOf(r), r.value);
  }
  const divorce: Record<string, VowYear> = {};
  for (const r of div) {
    const n = notes(r.notes);
    if (n.kind !== "rate_divorce" || n.partnership !== "all" || n.sex !== "all" || n.gap) continue;
    const y = yearOf(r);
    divorce[y] = { v: r.value, count: divCount.get(y), note: y >= "2025" ? "aged 18 and over from 2025" : undefined };
  }
  return { marriageMen: men, marriageWomen: women, divorce };
}

/* ——— 06 · household size by region (census) ——— */

export const CENSUS_SIZES = ["1", "2", "3", "4", "5", "6", "7", "8_plus"] as const;
export type RegionSize = { code: string; name: string; census: string; total: number; sizes: number[] };

function shapeRegions(ew: Observation[], scot: Observation[]): RegionSize[] {
  const keep = new Map<string, RegionSize>();
  for (const r of ew) {
    const n = notes(r.notes);
    if (n.geo_level !== "region" && n.geo_level !== "country") continue;
    const rec = keep.get(r.geography_code) ?? { code: r.geography_code, name: r.geography_label, census: "2021", total: 0, sizes: CENSUS_SIZES.map(() => 0) };
    if (n.kind === "total") rec.total = r.value;
    else {
      const i = CENSUS_SIZES.indexOf(n.kind.replace("size_", "") as (typeof CENSUS_SIZES)[number]);
      if (i >= 0) rec.sizes[i] = r.value;
    }
    keep.set(r.geography_code, rec);
  }
  const s: RegionSize = { code: "S92000003", name: "Scotland", census: "2022", total: 0, sizes: CENSUS_SIZES.map(() => 0) };
  for (const r of scot) {
    const n = notes(r.notes);
    if (n.kind === "total") s.total = r.value;
    else if (n.kind.startsWith("size_")) {
      const i = CENSUS_SIZES.indexOf(n.kind.replace("size_", "") as (typeof CENSUS_SIZES)[number]);
      if (i >= 0) s.sizes[i] = r.value;
    }
  }
  if (s.total) keep.set(s.code, s);
  return [...keep.values()].filter((r) => r.total > 0 && near(r.sizes.reduce((t, v) => t + v, 0), r.total));
}

/* ——— 07 · living alone by age and sex ——— */

export const ALONE_AGES = ["16-24", "25-44", "45-64", "65-74", "75+"] as const;
export type Alone = { years: string[]; cells: Record<string, Record<string, Record<string, number>>> }; // sex → age → year

function shapeAlone(rows: Observation[]): Alone {
  const cells: Alone["cells"] = { female: {}, male: {}, all: {} };
  for (const r of rows) {
    const n = notes(r.notes);
    if (!(n.sex in cells)) continue;
    (cells[n.sex]![n.age] ??= {})[yearOf(r)] = r.value;
  }
  return { years: [...new Set(rows.map(yearOf))].sort(), cells };
}

/* ——— round 2 · average household size by region (LFS regional tables, published) ——— */

export type RegionAverage = { code: string; name: string; year: string; average: number; quality?: string };

function shapeAverages(rows: Observation[]): RegionAverage[] {
  const latest = new Map<string, RegionAverage>();
  for (const r of rows) {
    const n = notes(r.notes);
    if (n.kind !== "average_household_size" || n.gap) continue;
    const y = yearOf(r);
    const prev = latest.get(r.geography_code);
    if (!prev || y > prev.year) latest.set(r.geography_code, { code: r.geography_code, name: r.geography_label, year: y, average: r.value, quality: n.cv });
  }
  // England is the sum of its regions; the tiles show the regions and the other nations.
  return [...latest.values()].filter((r) => r.code !== "E92000001").sort((a, b) => b.average - a.average);
}

/* ——— round 2 · families with dependent children by number of children (UK, latest year) ——— */

export const COUNT_FAMILIES = ["married_couple", "cohabiting_opposite_sex", "lone_parent"] as const;
export type FamilyCounts = { year: string; cells: Record<string, Record<string, number>> }; // family → children → families

function shapeFamilyCounts(rows: Observation[]): FamilyCounts | null {
  const by = new Map<string, number>();
  for (const r of rows) {
    const n = notes(r.notes);
    if (n.kind !== "families_with_children" || n.gap) continue;
    by.set(`${n.family_type}|${n.children}|${yearOf(r)}`, r.value);
  }
  const years = [...new Set(rows.map(yearOf))].sort().reverse();
  for (const y of years) {
    const cells: FamilyCounts["cells"] = {};
    let ok = true;
    for (const f of COUNT_FAMILIES) {
      cells[f] = {};
      for (const c of CHILD_COUNT) {
        const v = by.get(`${f}|${c}|${y}`);
        if (v == null) ok = false;
        else cells[f]![c] = v;
      }
    }
    if (ok) return { year: y, cells };
  }
  return null;
}

/* ——— round 2 · field guide: every household in England and Wales by type (Census 2021 TS003) ——— */

/** One specimen = one or more published TS003 cells. The specimens split the published total exactly. */
export const GUIDE_TYPES = [
  { id: "one", label: "One person", cells: [["one_person_under_66", "Aged under 66"], ["one_person_66_plus", "Aged 66 and over"]] },
  { id: "couple", label: "Couple, no children", cells: [["married_no_children", "Married or civil partners"], ["cohabiting_no_children", "Cohabiting"]] },
  { id: "children", label: "Couple with dependent children", cells: [["married_dependent_children", "Married or civil partners"], ["cohabiting_dependent_children", "Cohabiting"]] },
  { id: "lone", label: "Lone parent with dependent children", cells: [["lone_parent_dependent_children", "Lone parent"]] },
  {
    id: "grown",
    label: "Family with grown-up children only",
    cells: [["married_non_dependent_children", "Married or civil partners"], ["cohabiting_non_dependent_children", "Cohabiting"], ["lone_parent_non_dependent_children", "Lone parent"]],
  },
  { id: "older", label: "Family all aged 66 and over", cells: [["single_family_66_plus", "One family, all 66 and over"]] },
  { id: "generations", label: "Other household with dependent children", cells: [["other_household_dependent_children", "With dependent children"]] },
  { id: "sharers", label: "Students, or all aged 66 and over, sharing", cells: [["other_household_students_or_66_plus", "All students or all 66 and over"]] },
  { id: "related", label: "Other related adults", cells: [["other_related_household", "Related, not one family"]] },
] as const;
export type GuideSpecimen = { id: string; label: string; v: number; parts: { label: string; v: number }[] };
export type Guide = { total: number; specimens: GuideSpecimen[] };

function shapeGuide(ext: Observation[], main: Observation[]): Guide | null {
  const by = new Map<string, number>();
  for (const r of [...ext, ...main]) {
    const n = notes(r.notes);
    if (n.geo_level === "country" && r.geography_code === "K04000001" && n.kind && !n.derived) by.set(n.kind, r.value);
  }
  const total = by.get("total");
  if (total == null) return null;
  const specimens: GuideSpecimen[] = [];
  for (const t of GUIDE_TYPES) {
    const parts = t.cells.map(([kind, label]) => ({ label, v: by.get(kind) }));
    if (parts.some((p) => p.v == null)) return null; // a missing cell would leave a hole in the whole
    const ps = parts as { label: string; v: number }[];
    specimens.push({ id: t.id, label: t.label, v: ps.reduce((a, p) => a + p.v, 0), parts: ps });
  }
  // The nine specimens must make the published total, or the guide is not shown.
  return near(specimens.reduce((a, x) => a + x.v, 0), total, 0.0001) ? { total, specimens } : null;
}

/* ——— load ——— */

export async function loadHouseholdsLab() {
  FAILED.length = 0;
  const [fh, msla, ya, fdc, mar, div, size, scot, alone] = await Promise.all([
    obs("families-and-households"),
    obs("marital-status-living-arrangements"),
    obs("young-adults-living-with-parents"),
    obs("families-dependent-children"),
    obs("marriages-england-wales"),
    obs("divorces-and-dissolutions"),
    obs("census-household-size"),
    obs("scotland-census-households"),
    obs("living-alone-by-age-sex"),
  ]);
  const [regional, compExt, compMain] = await Promise.all([
    obs("lfs-regional-households-and-families"),
    obs("census-household-composition-extended", { series: "TS003", geography_code: "K04000001" }),
    obs("census-household-composition", { geography_code: "K04000001" }),
  ]);
  return {
    failed: [...FAILED],
    size: shapeSize(fh),
    section: shapeSection(msla),
    parents: shapeParents(ya),
    children: shapeChildren(fdc),
    vows: shapeVows(mar, div),
    regions: shapeRegions(size, scot),
    alone: shapeAlone(alone),
    averages: shapeAverages(regional),
    familyCounts: shapeFamilyCounts(fdc),
    guide: shapeGuide(compExt, compMain),
  };
}

export type LabData = Awaited<ReturnType<typeof loadHouseholdsLab>>;
