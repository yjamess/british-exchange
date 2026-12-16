/**
 * Real figures for the Migration visual lab — cloud only (Exchange API → Supabase), never laptop data/.
 * Each study gets a compact, already-shaped slice so the client bundle stays small.
 *
 * The API returns at most 10,000 rows per call and has no offset, so large series are read
 * by geography code or category. Lab only; a port moves the shaping into migration-model.ts.
 */

import { fetchObservations, fetchPackJson, type Observation } from "@/lib/api";
import { loadGeometry } from "@/brand/housing/atlas/server";
import type { MapShape } from "@/brand/housing/atlas/model";
import type { InternalLaOdPack } from "@/brand/people/types";
import places from "@/brand/map/places.json";
import laRegionJson from "./la-region.json";

/* ——— fetch helpers ——— */

/** Calls that failed after every retry — the page names them so a gap never reads as data. */
const FAILED: string[] = [];

async function obs(id: string, params: Record<string, string> = {}): Promise<Observation[]> {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      return (await fetchObservations(id, { limit: "10000", ...params })).observations.filter(
        (r) => r.value != null && Number.isFinite(r.value),
      );
    } catch (err) {
      if (attempt === 3) {
        console.error(`migration lab: ${id} ${JSON.stringify(params)} failed`, err);
        FAILED.push(`${id}${params.category ? ` (${params.category})` : ""}`);
      } else await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  return [];
}

/** Run promise factories a few at a time (the local API is one process). */
async function pooled<T>(jobs: (() => Promise<T>)[], size = 3): Promise<T[]> {
  const out: T[] = new Array(jobs.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, jobs.length) }, async () => {
      while (next < jobs.length) {
        const i = next++;
        out[i] = await jobs[i]!();
      }
    }),
  );
  return out;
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

/* ——— places ——— */

type PlaceRec = { name: string; level: string; label: [number, number] };
const PLACES = places as unknown as Record<string, PlaceRec>;
const LA_REGION = laRegionJson as Record<string, string>;

/**
 * Census 2021 uses pre-April-2023 districts. The 2023 reorganisation merged these into new unitary
 * authorities (Cumberland, Westmorland and Furness, North Yorkshire, Somerset); map each old district
 * to its region and to the new authority's label point for ordering.
 */
const CENSUS_2021_DISTRICTS: Record<string, { region: string; successor: string }> = {
  E07000026: { region: "E12000002", successor: "E06000063" }, // Allerdale → Cumberland
  E07000028: { region: "E12000002", successor: "E06000063" }, // Carlisle
  E07000029: { region: "E12000002", successor: "E06000063" }, // Copeland
  E07000027: { region: "E12000002", successor: "E06000064" }, // Barrow-in-Furness → Westmorland and Furness
  E07000030: { region: "E12000002", successor: "E06000064" }, // Eden
  E07000031: { region: "E12000002", successor: "E06000064" }, // South Lakeland
  E07000163: { region: "E12000003", successor: "E06000065" }, // Craven → North Yorkshire
  E07000164: { region: "E12000003", successor: "E06000065" }, // Hambleton
  E07000165: { region: "E12000003", successor: "E06000065" }, // Harrogate
  E07000166: { region: "E12000003", successor: "E06000065" }, // Richmondshire
  E07000167: { region: "E12000003", successor: "E06000065" }, // Ryedale
  E07000168: { region: "E12000003", successor: "E06000065" }, // Scarborough
  E07000169: { region: "E12000003", successor: "E06000065" }, // Selby
  E07000187: { region: "E12000009", successor: "E06000066" }, // Mendip → Somerset
  E07000188: { region: "E12000009", successor: "E06000066" }, // Sedgemoor
  E07000189: { region: "E12000009", successor: "E06000066" }, // South Somerset
  E07000246: { region: "E12000009", successor: "E06000066" }, // Somerset West and Taunton
};

/** England's regions, Wales, then the two cross-border origins/destinations in the region table. */
export const REGIONS: { code: string; name: string; short: string }[] = [
  { code: "E12000001", name: "North East", short: "NE" },
  { code: "E12000002", name: "North West", short: "NW" },
  { code: "E12000003", name: "Yorkshire and The Humber", short: "YH" },
  { code: "E12000004", name: "East Midlands", short: "EM" },
  { code: "E12000005", name: "West Midlands", short: "WM" },
  { code: "E12000006", name: "East of England", short: "EE" },
  { code: "E12000007", name: "London", short: "LDN" },
  { code: "E12000008", name: "South East", short: "SE" },
  { code: "E12000009", name: "South West", short: "SW" },
  { code: "W92000004", name: "Wales", short: "WAL" },
  { code: "S92000003", name: "Scotland", short: "SCO" },
  { code: "N92000002", name: "Northern Ireland", short: "NI" },
];
const EW_REGIONS = REGIONS.slice(0, 10).map((r) => r.code);

/* ——— types ——— */

export type Flows = { in: number; out: number; net: number };

export type LabData = {
  /** Lab chrome: the period each table covers. */
  internalPeriod: string;
  /** 01 — origin → destination → persons (12 × 12, diagonal empty). */
  regionOd: Record<string, Record<string, number>>;
  regionTotals: Record<string, Flows>;
  /** LA lookups (England and Wales, LAD23 as in the internal-migration tables). */
  laName: Record<string, string>;
  laRegion: Record<string, string>;
  /** LA label point (lon, lat) for rough geographic ordering inside a region block. */
  laPoint: Record<string, [number, number]>;
  laTotals: Record<string, Flows>;
  /** 02/03 — LA × LA flows: codes, then per destination a flat [originIndex, persons, …] list. */
  laOd: { codes: string[]; byDest: number[][]; nFlows: number } | null;
  geometry: MapShape[] | null;
  /** 13 — LA × five-year age band: people who moved in / out (T3, all sexes). */
  laAge: { ages: string[]; inflow: Record<string, (number | null)[]>; outflow: Record<string, (number | null)[]> };
  /** Region × five-year age band: inflow, outflow, net persons (T7, all sexes). */
  regionAge: {
    ages: string[];
    net: Record<string, (number | null)[]>;
    inflow: Record<string, (number | null)[]>;
    outflow: Record<string, (number | null)[]>;
  };
  /** 05 — each LA's most over-represented named birthplace (Census 2021, TS012). */
  birth: {
    code: string;
    region: string;
    total: number;
    country: string;
    iso3: string;
    n: number;
    /** LA share ÷ England-and-Wales share of the same birthplace. Exchange calculation. */
    ratio: number;
  }[];
  birthMinimum: number;
  /** Census 2021 authority names (2021 boundaries; some differ from LAD23). */
  birthName: Record<string, string>;
  /** Rough point for 2021-only districts: the LAD23 authority that replaced them. */
  birthPoint: Record<string, [number, number]>;
  /** 06 — arrival periods (TS015) for E&W, regions and LAs. */
  arrival: { kinds: { id: string; label: string }[]; places: Record<string, { total: number; ukBorn: number; values: number[] }> };
  /** 07 — passports held (TS005): E&W, regions, LAs. */
  passports: Record<string, Record<string, number>>;
  /** 08 — LTIM all nationalities, YE June each year + intervals where published. */
  ledger: {
    period: string;
    year: number;
    imm: number;
    emi: number;
    net: number;
    provisional: boolean;
    interval: { imm: [number, number]; emi: [number, number]; net: [number, number] } | null;
    /** Table 1 nationality groups (rounded separately; may not add to the all-nationalities total). */
    groups: { imm: Record<string, number>; emi: Record<string, number>; net: Record<string, number> } | null;
  }[];
  /** 09 — LTIM Table 7: group → flow → age band × period (all sexes). */
  ltimAge: {
    periods: { id: string; label: string; provisional: boolean }[];
    ages: { id: string; label: string }[];
    cells: Record<string, Record<string, (number | null)[][]>>;
    /** Per nationality group: is the period's figure provisional (the version used for that group)? */
    provisional: Record<string, boolean[]>;
  };
  /** 10 — three separate counts per nationality. */
  counts: {
    key: string;
    nationality: string;
    country: string;
    iso3: string;
    group: string;
    ltim: { flow: string; period: string; v: number; provisional: boolean }[];
    visas: { route: string; v: number }[];
    visaPeriod: string;
    visaSeries: { label: string; v: number }[];
    census: { n: number; share: number } | null;
  }[];
  censusTotalEw: number;
  /** 14 — Census 2021 TS012: named birthplaces (largest first) × E&W regions, usual residents. */
  birthRegion: {
    regions: string[];
    kinds: { kind: string; name: string; iso3: string; ew: number }[];
    /** values[kindIndex][regionIndex]; null when the region row is missing. */
    values: (number | null)[][];
    /** People born outside the UK per region (TS015 total − born in UK). */
    abroad: Record<string, number>;
  };
  /** 11 — Table 2.02 (survey, discontinued): two classifications. */
  /** API calls that failed after retries (lab chrome; empty when complete). */
  failed: string[];
  history: {
    series: "old" | "new";
    groups: { kind: string; label: string; level: number; parent: string }[];
    rows: Record<string, Record<string, { year: number; v: number; ci: number | null }[]>>;
    revisedNet: { year: number; v: number }[];
  }[];
};

/* ——— shaping ——— */

const AGE_LABEL = (a: string) => (a === "90_plus" ? "90+" : a.replace("_", "–"));
const ageOrder = (a: string) => Number(a.split("_")[0]);

function ltimYear(period: string): { year: number; provisional: boolean } | null {
  const m = /^YE (\w{3}) (\d{2})(.*)$/.exec(period);
  if (!m) return null;
  return { year: 2000 + Number(m[2]), provisional: /\bP\b/.test(m[3] ?? "") };
}

/**
 * Barnsley and Sheffield changed code with the 2023 boundary update. The internal-migration tables keep the
 * old codes; the map and place list use the new ones. Read the tables under the map's codes.
 */
const MAP_CODE: Record<string, string> = { E08000016: "E08000038", E08000019: "E08000039" };
const mapCode = (c: string) => MAP_CODE[c] ?? c;

async function loadInternal() {
  const [laIn, laOut, ew, od, ages, pack, geometry] = await Promise.all([
    obs("internal-migration-age-sex", { category: "inflow", demographic: "all" }),
    obs("internal-migration-age-sex", { category: "outflow", demographic: "all" }),
    obs("internal-migration-england-wales"),
    obs("internal-migration-region-od"),
    pooled(EW_REGIONS.map((code) => () => obs("internal-migration-age-sex", { geography_code: code }))),
    fetchPackJson<InternalLaOdPack>("people.internal-migration-la-od").catch(() => null),
    loadGeometry().catch(() => null),
  ]);
  const laTotals: Record<string, Flows> = {};
  const regionTotals: Record<string, Flows> = {};
  let period = "";
  for (const r of ew) {
    const n = notes(r.notes);
    const kind = n.kind as "inflow" | "outflow" | "net";
    const target = n.geo_level === "la" ? laTotals : regionTotals;
    const t = (target[mapCode(r.geography_code)] ??= { in: 0, out: 0, net: 0 });
    if (kind === "inflow") t.in = r.value!;
    if (kind === "outflow") t.out = r.value!;
    if (kind === "net") t.net = r.value!;
    period = r.period_end;
  }
  const regionOd: Record<string, Record<string, number>> = {};
  for (const r of od) {
    const n = notes(r.notes);
    (regionOd[n.origin_code!] ??= {})[n.destination_code!] = r.value!;
  }
  const ageIds = new Set<string>();
  const net: Record<string, (number | null)[]> = {};
  const inflow: Record<string, (number | null)[]> = {};
  const outflow: Record<string, (number | null)[]> = {};
  const byRegion = new Map<string, Map<string, number>>();
  ages.forEach((rows, i) => {
    const m = new Map<string, number>();
    for (const r of rows) {
      const n = notes(r.notes);
      if (n.geo_level !== "region" || n.sex !== "all") continue;
      ageIds.add(n.age!);
      m.set(`${n.kind}|${n.age}`, r.value!);
    }
    byRegion.set(EW_REGIONS[i]!, m);
  });
  const ageList = [...ageIds].sort((a, b) => ageOrder(a) - ageOrder(b));
  for (const [code, m] of byRegion) {
    net[code] = ageList.map((a) => m.get(`net|${a}`) ?? null);
    inflow[code] = ageList.map((a) => m.get(`inflow|${a}`) ?? null);
    outflow[code] = ageList.map((a) => m.get(`outflow|${a}`) ?? null);
  }

  const apiNames: Record<string, string> = {};
  const laAgeIds = new Set<string>();
  const laRaw = { inflow: new Map<string, Map<string, number>>(), outflow: new Map<string, Map<string, number>>() };
  for (const [kind, rows] of [["inflow", laIn], ["outflow", laOut]] as const) {
    for (const r of rows) {
      const n = notes(r.notes);
      if (n.geo_level !== "la" || n.sex !== "all") continue;
      laAgeIds.add(n.age!);
      if (r.geography_label) apiNames[mapCode(r.geography_code)] ??= r.geography_label;
      (laRaw[kind].get(mapCode(r.geography_code)) ?? laRaw[kind].set(mapCode(r.geography_code), new Map()).get(mapCode(r.geography_code))!).set(n.age!, r.value!);
    }
  }
  const laAgeList = [...laAgeIds].sort((a, b) => ageOrder(a) - ageOrder(b));
  const laAge: LabData["laAge"] = { ages: laAgeList.map(AGE_LABEL), inflow: {}, outflow: {} };
  for (const kind of ["inflow", "outflow"] as const) {
    for (const [code, m] of laRaw[kind]) laAge[kind][code] = laAgeList.map((a) => m.get(a) ?? null);
  }

  let laOd: LabData["laOd"] = null;
  if (pack) {
    const raw = Object.keys(pack.places).sort();
    const codes = raw.map(mapCode);
    const idx = new Map(raw.map((c, i) => [c, i]));
    const byDest = raw.map((dest) => {
      const flat: number[] = [];
      for (const [o, v] of pack.by_destination[dest] ?? []) {
        const i = idx.get(o);
        if (i !== undefined) flat.push(i, v);
      }
      return flat;
    });
    laOd = { codes, byDest, nFlows: pack.n_flows };
  }
  return {
    period,
    laTotals,
    regionTotals,
    regionOd,
    regionAge: { ages: ageList.map(AGE_LABEL), net, inflow, outflow },
    laAge,
    apiNames,
    laOd,
    geometry: geometry?.shapes ?? null,
  };
}

const ARRIVAL_KINDS: { id: string; label: string }[] = [
  { id: "before_1951", label: "Before 1951" },
  { id: "1951_1960", label: "1951–1960" },
  { id: "1961_1970", label: "1961–1970" },
  { id: "1971_1980", label: "1971–1980" },
  { id: "1981_1990", label: "1981–1990" },
  { id: "1991_2000", label: "1991–2000" },
  { id: "2001_2010", label: "2001–2010" },
  { id: "2011_2013", label: "2011–2013" },
  { id: "2014_2016", label: "2014–2016" },
  { id: "2017_2019", label: "2017–2019" },
  { id: "2020_2021", label: "2020–2021" },
];

async function loadCensus() {
  const [arrivalRows, passportRows, ewBirth] = await Promise.all([
    obs("census-year-of-arrival"),
    obs("census-passports-held"),
    obs("census-country-of-birth-detailed", { geography_code: "K04000001" }),
  ]);
  const arrivalRaw: Record<string, Record<string, number>> = {};
  for (const r of arrivalRows) (arrivalRaw[r.geography_code] ??= {})[notes(r.notes).kind!] = r.value!;
  const arrival: LabData["arrival"] = { kinds: ARRIVAL_KINDS, places: {} };
  for (const [code, k] of Object.entries(arrivalRaw)) {
    if (k.total == null) continue;
    arrival.places[code] = { total: k.total, ukBorn: k.born_in_uk ?? 0, values: ARRIVAL_KINDS.map((a) => k[a.id] ?? 0) };
  }
  const passports: LabData["passports"] = {};
  for (const r of passportRows) (passports[r.geography_code] ??= {})[notes(r.notes).kind!] = r.value!;

  // TS012: named-country leaves only, read one category at a time (28k rows in all).
  const named = ewBirth
    .map((r) => ({ r, n: notes(r.notes) }))
    .filter(({ n }) => n.named_country === "true" && n.is_leaf === "true");
  const ewTotal = arrivalRaw.K04000001?.total ?? 0;
  const ewByKind = new Map(named.map(({ r, n }) => [n.kind!, { v: r.value!, country: n.country ?? n.birthplace!, iso3: n.iso3 ?? "" }]));
  const perKind = await pooled(named.map(({ n }) => () => obs("census-country-of-birth-detailed", { category: n.kind! })));
  const best = new Map<string, LabData["birth"][number]>();
  const birthName: Record<string, string> = {};
  const MIN = 250;
  perKind.forEach((rows, i) => {
    const kind = named[i]!.n.kind!;
    const ew = ewByKind.get(kind)!;
    if (!ew.v || !ewTotal) return;
    const ewShare = ew.v / ewTotal;
    for (const r of rows) {
      if (notes(r.notes).geo_level !== "la") continue;
      if (r.geography_label) birthName[r.geography_code] = r.geography_label;
      const total = arrivalRaw[r.geography_code]?.total;
      if (!total || r.value! < MIN) continue;
      const ratio = r.value! / total / ewShare;
      const cur = best.get(r.geography_code);
      if (!cur || ratio > cur.ratio) {
        best.set(r.geography_code, {
          code: r.geography_code,
          region: LA_REGION[r.geography_code] ?? CENSUS_2021_DISTRICTS[r.geography_code]?.region ?? "",
          total,
          country: ew.country,
          iso3: ew.iso3,
          n: r.value!,
          ratio,
        });
      }
    }
  });
  // 14 — the same per-birthplace reads, kept at region level.
  const kinds = named.map(({ n }, i) => ({ i, kind: n.kind!, name: ewByKind.get(n.kind!)!.country, iso3: ewByKind.get(n.kind!)!.iso3, ew: ewByKind.get(n.kind!)!.v }));
  const top = kinds.sort((a, b) => b.ew - a.ew).slice(0, 40);
  const birthRegion: LabData["birthRegion"] = {
    regions: EW_REGIONS,
    kinds: top.map(({ kind, name, iso3, ew }) => ({ kind, name, iso3, ew })),
    values: top.map(({ i }) => {
      const byGeo = new Map(perKind[i]!.map((r) => [r.geography_code, r.value!]));
      return EW_REGIONS.map((code) => byGeo.get(code) ?? null);
    }),
    abroad: Object.fromEntries(
      EW_REGIONS.filter((c) => arrivalRaw[c]?.total != null).map((c) => [c, arrivalRaw[c]!.total! - (arrivalRaw[c]!.born_in_uk ?? 0)]),
    ),
  };
  const censusByIso = new Map([...ewByKind.values()].filter((v) => v.iso3).map((v) => [v.iso3, v.v]));
  const birthPoint: Record<string, [number, number]> = {};
  for (const [code, d] of Object.entries(CENSUS_2021_DISTRICTS)) {
    const p = PLACES[d.successor];
    // Spread the old districts around their successor's point so they keep a stable order.
    if (p) birthPoint[code] = [p.label[0] + (Number(code.slice(-3)) % 7) * 0.05, p.label[1] - (Number(code.slice(-3)) % 5) * 0.05];
  }
  return { birthRegion, arrival, passports, birth: [...best.values()], birthMinimum: MIN, birthName, birthPoint, censusByIso, ewTotal };
}

async function loadLtim() {
  const [imm, emi, net, iv, age, nat] = await Promise.all([
    obs("long-term-international-immigration"),
    obs("long-term-international-emigration"),
    obs("long-term-international-net-migration"),
    obs("ltim-migration-uncertainty"),
    obs("ltim-migration-by-age-sex"),
    obs("ltim-migration-by-nationality"),
  ]);
  // Ledger: all nationalities, year ending June only (non-overlapping years).
  const pick = (rows: Observation[], nationality = "all") => {
    const m = new Map<string, Observation>();
    for (const r of rows) {
      const n = notes(r.notes);
      if (n.nationality !== nationality || !/^YE Jun/.test(n.period ?? "")) continue;
      m.set(r.period_end.slice(0, 7), r);
    }
    return m;
  };
  const NAT = ["british", "eu_plus", "non_eu_plus"];
  const gI = NAT.map((g) => pick(imm, g));
  const gE = NAT.map((g) => pick(emi, g));
  const gN = NAT.map((g) => pick(net, g));
  const I = pick(imm);
  const E = pick(emi);
  const N = pick(net);
  const ivMap = new Map<string, Record<string, Record<string, number>>>();
  for (const r of iv) {
    const n = notes(r.notes);
    if (n.nationality !== "all") continue;
    const k = r.period_end.slice(0, 7);
    ((ivMap.get(k) ?? ivMap.set(k, {}).get(k)!)[n.flow!] ??= {})[n.bound!] = r.value!;
  }
  const ledger: LabData["ledger"] = [];
  for (const [k, ri] of [...I.entries()].sort()) {
    const re = E.get(k);
    const rn = N.get(k);
    if (!re || !rn) continue;
    const p = notes(ri.notes).period!;
    const y = ltimYear(p);
    const b = ivMap.get(k);
    const pair = (f: string): [number, number] | null =>
      b?.[f]?.lower != null && b[f]!.upper != null ? [b[f]!.lower!, b[f]!.upper!] : null;
    const ii = pair("immigration");
    const ee = pair("emigration");
    const nn = pair("net");
    ledger.push({
      period: p.replace(/ (P|R)( R)?$/, ""),
      year: y?.year ?? Number(k.slice(0, 4)),
      imm: ri.value!,
      emi: re.value!,
      net: rn.value!,
      provisional: ri.observation_status === "provisional" || Boolean(y?.provisional),
      interval: ii && ee && nn ? { imm: ii, emi: ee, net: nn } : null,
      groups: NAT.every((_, j) => gI[j]!.get(k) && gE[j]!.get(k) && gN[j]!.get(k))
        ? {
            imm: Object.fromEntries(NAT.map((g, j) => [g, gI[j]!.get(k)!.value!])),
            emi: Object.fromEntries(NAT.map((g, j) => [g, gE[j]!.get(k)!.value!])),
            net: Object.fromEntries(NAT.map((g, j) => [g, gN[j]!.get(k)!.value!])),
          }
        : null,
    });
  }

  // Table 7: keep the latest vintage of each period ("YE Dec 25 P R" over "YE Dec 25 P").
  const periodKey = (p: string) => p.replace(/ (P|R)( R)?$/, "").replace(/ P R$/, "");
  const vintage = new Map<string, string>();
  for (const r of age) {
    const p = notes(r.notes).period!;
    const k = periodKey(p);
    const cur = vintage.get(k);
    if (!cur || (p.endsWith("R") && !cur.endsWith("R"))) vintage.set(k, p);
  }
  const periodIds = [...vintage.keys()].sort((a, b) => {
    const pa = ltimYear(a)!;
    const pb = ltimYear(b)!;
    const ma = a.includes("Jun") ? 6 : 12;
    const mb = b.includes("Jun") ? 6 : 12;
    return pa.year * 12 + ma - (pb.year * 12 + mb);
  });
  const AGES = ["under_16", "16_24", "25_34", "35_44", "45_54", "55_64", "65_plus"];
  const AGE_NAMES: Record<string, string> = { under_16: "Under 16", "65_plus": "65+" };
  const cells: LabData["ltimAge"]["cells"] = {};
  // Vintage is chosen per cell: a revised row beats a provisional one for the same group, flow, age and period.
  const cellIsRevised = new Map<string, boolean>();
  const provisional: Record<string, boolean[]> = {};
  for (const r of age) {
    const n = notes(r.notes);
    if (n.sex !== "all" || !AGES.includes(n.age!)) continue;
    const k = periodKey(n.period!);
    const id = `${n.nationality_group}|${n.flow}|${n.age}|${k}`;
    const revised = /R$/.test(n.period!);
    if (cellIsRevised.has(id) && (cellIsRevised.get(id) || !revised)) continue;
    cellIsRevised.set(id, revised);
    ((provisional[n.nationality_group!] ??= periodIds.map(() => false)))[periodIds.indexOf(k)] = /\bP\b/.test(n.period!);
    const g = (cells[n.nationality_group!] ??= {});
    const grid = (g[n.flow!] ??= AGES.map(() => periodIds.map(() => null)));
    grid[AGES.indexOf(n.age!)]![periodIds.indexOf(k)] = r.value!;
  }
  const ltimAge: LabData["ltimAge"] = {
    periods: periodIds.map((id) => ({ id, label: id.replace("YE ", "").replace(" ", " ’"), provisional: /P/.test(vintage.get(id) ?? "") })),
    ages: AGES.map((id) => ({ id, label: AGE_NAMES[id] ?? id.replace("_", "–") })),
    cells,
    provisional,
  };

  // Top nationalities (Tables 3a–3f): all reasons only.
  type NatRow = { nationality: string; country: string; iso3: string; group: string; flow: string; period: string; v: number; provisional: boolean };
  const natRows: NatRow[] = [];
  for (const r of nat) {
    const n = notes(r.notes);
    if (n.reason !== "all") continue;
    natRows.push({
      nationality: n.nationality!,
      country: n.country ?? n.nationality!,
      iso3: n.iso3 ?? "",
      group: n.nationality_group!,
      flow: n.flow!,
      period: n.period!.replace(/ (P|R)( R)?$/, ""),
      v: r.value!,
      provisional: /\bP\b/.test(n.period!),
    });
  }
  return { ledger, ltimAge, natRows };
}

async function loadVisas() {
  const routes = ["work", "study", "family", "visitor", "other"];
  const [all, ...byRoute] = await Promise.all([
    obs("home-office-visas-by-nationality", { category: "all" }),
    ...routes.map((r) => obs("home-office-visas-by-nationality", { category: r })),
  ]);
  const ye = (rows: Observation[]) => rows.filter((r) => notes(r.notes).period_type === "year_ending");
  const latest = ye(all).reduce((m, r) => (r.period_end > m ? r.period_end : m), "");
  const latestLabel = ye(all).find((r) => r.period_end === latest);
  const series = new Map<string, { label: string; v: number; end: string }[]>();
  for (const r of ye(all)) {
    const n = notes(r.notes);
    if (!n.iso3) continue;
    (series.get(n.iso3) ?? series.set(n.iso3, []).get(n.iso3)!).push({ label: n.period_label!.replace("Year ending September ", ""), v: r.value!, end: r.period_end });
  }
  const route = new Map<string, { route: string; v: number }[]>();
  byRoute.forEach((rows, i) => {
    for (const r of ye(rows)) {
      if (r.period_end !== latest) continue;
      const iso = notes(r.notes).iso3;
      if (!iso) continue;
      (route.get(iso) ?? route.set(iso, []).get(iso)!).push({ route: routes[i]!, v: r.value! });
    }
  });
  return {
    period: latestLabel ? notes(latestLabel.notes).period_label! : "",
    series: new Map([...series].map(([k, v]) => [k, v.sort((a, b) => a.end.localeCompare(b.end)).map(({ label, v: x }) => ({ label, v: x }))])),
    route,
  };
}

async function loadHistory(): Promise<LabData["history"]> {
  const rows = await obs("ltim-historical-country-of-residence");
  const out: LabData["history"] = [];
  for (const s of ["old", "new"] as const) {
    const mine = rows.map((r) => ({ r, n: notes(r.notes) })).filter(({ n }) => n.series === `LTIM-2.02-${s}` && n.area === "uk");
    const groups = new Map<string, { kind: string; label: string; level: number; parent: string }>();
    const central = new Map<string, number>();
    const ci = new Map<string, number>();
    const revisedNet: { year: number; v: number }[] = [];
    for (const { r, n } of mine) {
      groups.set(n.kind!, { kind: n.kind!, label: n.label!, level: Number(n.level), parent: n.parent ?? "" });
      const year = Number(r.period_start.slice(0, 4));
      if (n.revision === "census_2011_revised") {
        if (n.kind === "all" && n.flow === "net" && n.bound === "central") revisedNet.push({ year, v: r.value! });
        continue;
      }
      const key = `${n.kind}|${n.flow}|${year}`;
      (n.bound === "central" ? central : ci).set(key, r.value!);
    }
    const series: Record<string, Record<string, { year: number; v: number; ci: number | null }[]>> = {};
    for (const [key, v] of central) {
      const [kind, flow, y] = key.split("|");
      ((series[kind!] ??= {})[flow!] ??= []).push({ year: Number(y), v, ci: ci.get(key) ?? null });
    }
    for (const f of Object.values(series)) for (const list of Object.values(f)) list.sort((a, b) => a.year - b.year);
    out.push({
      series: s,
      groups: [...groups.values()].sort((a, b) => a.level - b.level || a.label.localeCompare(b.label)),
      rows: series,
      revisedNet: revisedNet.sort((a, b) => a.year - b.year),
    });
  }
  return out;
}

export async function loadMigrationLab(): Promise<LabData> {
  FAILED.length = 0;
  const [internal, census, ltim, visas, history] = await Promise.all([
    loadInternal(),
    loadCensus(),
    loadLtim(),
    loadVisas(),
    loadHistory(),
  ]);

  const laName: Record<string, string> = {};
  const laPoint: Record<string, [number, number]> = {};
  for (const code of Object.keys(LA_REGION)) {
    const p = PLACES[code];
    if (!p) continue;
    laName[code] = p.name;
    laPoint[code] = p.label;
  }
  // Codes the map's place list lacks (e.g. Sheffield) keep the name the API publishes with them.
  for (const [code, label] of Object.entries(internal.apiNames)) laName[code] ??= label;

  // Three counts: every nationality in an immigration top ten, keyed by nationality + group.
  const keys = new Map<string, LabData["counts"][number]>();
  for (const r of ltim.natRows) {
    const key = `${r.group}:${r.iso3 || r.nationality}`;
    const c =
      keys.get(key) ??
      keys
        .set(key, {
          key,
          nationality: r.nationality,
          country: r.country,
          iso3: r.iso3,
          group: r.group,
          ltim: [],
          visas: visas.route.get(r.iso3) ?? [],
          visaPeriod: visas.period,
          visaSeries: visas.series.get(r.iso3) ?? [],
          census: (() => {
            const n = census.censusByIso.get(r.iso3);
            return n != null && census.ewTotal ? { n, share: (n / census.ewTotal) * 100 } : null;
          })(),
        })
        .get(key)!;
    c.ltim.push({ flow: r.flow, period: r.period, v: r.v, provisional: r.provisional });
  }
  const counts = [...keys.values()]
    .filter((c) => c.ltim.some((l) => l.flow === "immigration"))
    .sort((a, b) => a.nationality.localeCompare(b.nationality));

  return {
    internalPeriod: internal.period,
    regionOd: internal.regionOd,
    regionTotals: internal.regionTotals,
    laName,
    laRegion: LA_REGION,
    laPoint,
    laTotals: internal.laTotals,
    laOd: internal.laOd,
    geometry: internal.geometry,
    regionAge: internal.regionAge,
    laAge: internal.laAge,
    birth: census.birth,
    birthMinimum: census.birthMinimum,
    birthName: census.birthName,
    birthPoint: census.birthPoint,
    arrival: census.arrival,
    passports: census.passports,
    ledger: ltim.ledger,
    ltimAge: ltim.ltimAge,
    counts,
    censusTotalEw: census.ewTotal,
    birthRegion: census.birthRegion,
    failed: [...FAILED],
    history,
  };
}
