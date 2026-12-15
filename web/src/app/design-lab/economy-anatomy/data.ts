/**
 * Real figures for the Economy "Anatomy" lab — cloud only (Exchange API → Supabase), never laptop data/.
 * Each study gets a compact, already-shaped slice so the client bundle stays small.
 * Shaping reuses the live tab models where they exist, so the lab reads the same numbers as the Explorer.
 */

import { fetchObservations, fetchPackJson, type Observation } from "@/lib/api";
import type { PartnerCommodityPack, PartnersAnnualPack } from "@/brand/economy/types";
import { asheEditionLabel, asheLadderRanks, latestAshePeriod } from "@/brand/economy/wages-model";
import { INACTIVITY_REASONS, workforcePeriods } from "@/brand/economy/workforce-model";
import { spendPartsForBand, SPEND_GROUPS } from "@/brand/economy/household-living-model";
import { gapHeadline } from "@/brand/economy/tax-gap-model";
import { tesFinancialYears, tesFunctionRanks } from "@/brand/economy/spending-function-model";
import { ownershipPeriods, ownershipSlice } from "@/brand/economy/debt-instruments-model";
import { iso2ToA3 } from "@/brand/economy/investment-model";
import world from "@/brand/map/world-countries-display.json";

async function obs(id: string): Promise<Observation[]> {
  try {
    return (await fetchObservations(id, { limit: "10000" })).observations
      .filter((r) => r.value != null && Number.isFinite(r.value))
      .sort((a, b) => a.period_start.localeCompare(b.period_start));
  } catch {
    return [];
  }
}

function notes(n: string | undefined): Record<string, string> {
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

const ym = (p: string) => p.slice(0, 7);
const isFinal = (r: Observation) => r.observation_status === "final";

/* ——— types ——— */

export type MonthV = { m: string; v: number; provisional: boolean };
export type Part = { id: string; label: string; v: number };

export type AnatomyData = {
  realPay: MonthV[];
  ashe: { edition: string; sheets: Record<string, Part[]> } | null;
  /** One working-age slice per year (July, else latest month that year), thousands, 16–64. */
  workforce: { period: string; employed: number; unemployed: number; reasons: Record<string, number> }[];
  hours: {
    weekly: MonthV[];
    fullTime: MonthV[];
    partTime: MonthV[];
    involuntary: MonthV[];
  };
  /** LCF real £ a week by group over time (year to March 2025 prices). */
  spendHistory: { period: string; groups: Record<string, number>; total: number | null }[];
  /** LCF one year by income fifth: £ a week by group + total. */
  spendByFifth: { band: string; parts: Part[]; total: number | null }[];
  spendFifthPeriod: string;
  taxGap: {
    years: { year: string; theoretical: number; gap: number; pct: number; provisional: boolean }[];
    byTax: { id: string; label: string; gap: number; pct: number }[];
    /** Gap £bn by headline tax, every tax year (Table 1.2). */
    taxSeries: { id: string; label: string; points: { year: string; v: number; provisional: boolean }[] }[];
    behaviour: Part[];
    latest: string;
    provisional: boolean;
  } | null;
  /** TES by function, £bn 2025-26 prices, every FY (Table 4.3). */
  spending: { fy: string; ranks: Part[]; total: number; estimated: boolean }[];
  debt: {
    /** Public sector net debt £bn, March each year + latest month. */
    points: { m: string; bn: number; taxYearBn: number | null; pctGdp: number | null; provisional: boolean }[];
  };
  ownership: { period: string; provisional: boolean; total: number; sectors: Part[] }[];
  /** HMRC OTS partner × SITC section, latest full year, top partners per flow, £ million. */
  tradeMatrix: {
    year: string;
    sections: { id: string; label: string }[];
    flows: Record<"exports" | "imports", { code: string; label: string; total: number; cells: Record<string, number> }[]>;
  } | null;
  trade: {
    year: string;
    partners: { code: string; label: string; exports: number; imports: number; lat: number; lon: number }[];
  } | null;
};

/* ——— shaping ——— */

function months(rows: Observation[]): MonthV[] {
  return rows.map((r) => ({ m: ym(r.period_start), v: r.value as number, provisional: !isFinal(r) }));
}

function ashe(rows: Observation[]): AnatomyData["ashe"] {
  const p = latestAshePeriod(rows);
  if (!p) return null;
  const sheets: Record<string, Part[]> = {};
  for (const sheet of ["All", "Full-Time", "Part-Time"] as const) {
    sheets[sheet] = asheLadderRanks(rows, sheet, true, p).map((r) => ({ id: r.id, label: r.label, v: r.v }));
  }
  return { edition: asheEditionLabel(rows, p), sheets };
}

function workforce(
  e: Observation[],
  u: Observation[],
  i: Observation[],
  reasons: Record<string, Observation[]>,
): AnatomyData["workforce"] {
  const fin = (rows: Observation[]) => new Map(rows.filter(isFinal).map((r) => [r.period_start, r.value as number]));
  const E = fin(e);
  const U = fin(u);
  const R = Object.fromEntries(Object.entries(reasons).map(([k, rows]) => [k, fin(rows)]));
  const periods = workforcePeriods(e, u, i).filter((p) => Object.values(R).every((m) => m.has(p)));
  const byYear = new Map<string, string>();
  for (const p of periods) {
    const y = p.slice(0, 4);
    const cur = byYear.get(y);
    // July preferred (the Explorer's compare months), else the latest month of that year.
    if (!cur || p.slice(5, 7) === "07" || (cur.slice(5, 7) !== "07" && p > cur)) byYear.set(y, p);
  }
  return [...byYear.values()].sort().map((p) => ({
    period: ym(p),
    employed: E.get(p)!,
    unemployed: U.get(p)!,
    reasons: Object.fromEntries(Object.entries(R).map(([k, m]) => [k, m.get(p)!])),
  }));
}

function spendHistory(rows: Observation[]): AnatomyData["spendHistory"] {
  const by = new Map<string, { groups: Record<string, number>; total: number | null }>();
  for (const r of rows) {
    const n = notes(r.notes);
    if (n.measure !== "weekly_gbp_real" || n.year_variant === "census1991_weights") continue;
    const cell = by.get(r.period_start) ?? { groups: {}, total: null };
    if (n.classification === "total") cell.total = r.value as number;
    else if ((SPEND_GROUPS as readonly string[]).includes(n.classification ?? "")) cell.groups[n.classification!] ??= r.value as number;
    by.set(r.period_start, cell);
  }
  return [...by.entries()]
    .filter(([, c]) => Object.keys(c.groups).length >= 10)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([p, c]) => ({ period: ym(p), ...c }));
}

const TAX_TOTALS = ["total-vat", "total-excise-duty", "total-income-tax-nics-capital-gains-tax", "total-corporation-tax", "total-other-taxes"];

function taxGap(rows: Observation[]): AnatomyData["taxGap"] {
  const head = gapHeadline(rows);
  if (!head) return null;
  const years = new Map<string, { theoretical?: number; gap?: number; pct?: number; provisional: boolean }>();
  const byTaxBn = new Map<string, { label: string; gap: number }>();
  const byTaxPct = new Map<string, number>();
  const series = new Map<string, { label: string; points: { year: string; v: number; provisional: boolean }[] }>();
  const behaviour: Part[] = [];
  for (const r of rows) {
    const n = notes(r.notes);
    const y = n.tax_year;
    if (!y) continue;
    if (n.table === "1.2" && n.measure === "gap-gbp-bn") {
      const c = years.get(y) ?? { provisional: false };
      if (r.observation_status === "provisional") c.provisional = true;
      if (n.type === "total-tax-gap") c.gap = r.value as number;
      if (n.type === "total-theoretical-tax-liability") c.theoretical = r.value as number;
      if (n.type === "total-percentage-tax-gap") c.pct = r.value as number;
      years.set(y, c);
      if (n.type && TAX_TOTALS.includes(n.type) && n.type === n.component) {
        const sr = series.get(n.type) ?? { label: n.tax_label ?? n.type, points: [] };
        sr.points.push({ year: y, v: r.value as number, provisional: r.observation_status === "provisional" });
        series.set(n.type, sr);
      }
      if (y === head.taxYear && n.type?.startsWith("total-") && n.type === n.component && !["total-tax-gap", "total-theoretical-tax-liability", "total-percentage-tax-gap"].includes(n.type))
        byTaxBn.set(n.type, { label: n.tax_label ?? n.type_label ?? n.type, gap: r.value as number });
    }
    if (n.table === "1.1" && n.measure === "gap-percent" && y === head.taxYear && n.type?.startsWith("total-") && n.type === n.component)
      byTaxPct.set(n.type, r.value as number);
    if (n.table === "7.1" && y === head.taxYear && (n.measure ?? "").includes("gbp") && n.behaviour)
      behaviour.push({ id: n.behaviour, label: n.behaviour_label ?? n.behaviour, v: r.value as number });
  }
  return {
    years: [...years.entries()]
      .filter(([, c]) => c.gap != null && c.theoretical != null)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([year, c]) => ({ year, theoretical: c.theoretical!, gap: c.gap!, pct: c.pct ?? (c.gap! / c.theoretical!) * 100, provisional: c.provisional })),
    byTax: [...byTaxBn.entries()]
      .filter(([id]) => TAX_TOTALS.includes(id) && byTaxPct.has(id))
      .map(([id, t]) => ({ id, label: t.label, gap: t.gap, pct: byTaxPct.get(id)! }))
      .sort((a, b) => b.gap - a.gap),
    taxSeries: [...series.entries()].map(([id, sr]) => ({ id, label: sr.label, points: sr.points.sort((p, q) => p.year.localeCompare(q.year)) })),
    behaviour: behaviour.filter((b) => b.id !== "total").sort((a, b) => b.v - a.v),
    latest: head.taxYearLabel,
    provisional: head.provisional,
  };
}

function spending(rows: Observation[]): AnatomyData["spending"] {
  const finals = new Set(rows.filter(isFinal).map((r) => notes(r.notes).fy));
  return tesFinancialYears(rows).flatMap((fy) => {
    const r = tesFunctionRanks(rows, fy, "absolute", "billion");
    if (!r) return [];
    return [{ fy, ranks: r.ranks.map((x) => ({ id: x.id, label: x.label, v: x.v })), total: r.tesM, estimated: !finals.has(fy) }];
  });
}

function debt(net: Observation[], tax: Observation[], pct: Observation[]): AnatomyData["debt"] {
  const taxRows = tax.map((r) => ({ m: ym(r.period_start), v: r.value as number }));
  const tax12 = new Map<string, number>();
  for (let k = 11; k < taxRows.length; k++) {
    tax12.set(taxRows[k]!.m, taxRows.slice(k - 11, k + 1).reduce((a, r) => a + r.v, 0) / 1000);
  }
  const P = new Map(pct.map((r) => [ym(r.period_start), r.value as number]));
  const last = net.at(-1);
  const pick = net.filter((r) => r.period_start.slice(5, 7) === "03" || r === last);
  return {
    points: pick.map((r) => ({
      m: ym(r.period_start),
      bn: r.value as number,
      taxYearBn: tax12.get(ym(r.period_start)) ?? null,
      pctGdp: P.get(ym(r.period_start)) ?? null,
      provisional: !isFinal(r),
    })),
  };
}

function ownership(rows: Observation[]): AnatomyData["ownership"] {
  return ownershipPeriods(rows).map(({ period, provisional }) => {
    const s = ownershipSlice(rows, period);
    return {
      period: ym(period),
      provisional,
      total: s.total ?? s.sectors.reduce((a, x) => a + x.value, 0),
      sectors: s.sectors.map((x) => ({ id: x.id, label: x.label, v: x.value })),
    };
  });
}

/* Country centroids from the site's own world shapes (equirectangular, 960 × 480 → lon/lat). */
function centroids(): Map<string, { lat: number; lon: number; name: string }> {
  const out = new Map<string, { lat: number; lon: number; name: string }>();
  for (const sh of (world as { shapes: { id: string; name: string; path: string }[] }).shapes) {
    // Largest ring by bbox area stands for the country (drops far islands / territories).
    let best: { pts: [number, number][]; area: number } | null = null;
    for (const ring of sh.path.split(/(?=M)/)) {
      const pts = [...ring.matchAll(/(-?\d+(?:\.\d+)?)[ ,](-?\d+(?:\.\d+)?)/g)].map((m) => [Number(m[1]), Number(m[2])] as [number, number]);
      if (pts.length < 3) continue;
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      const area = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
      if (!best || area > best.area) best = { pts, area };
    }
    if (!best) continue;
    const x = best.pts.reduce((a, p) => a + p[0], 0) / best.pts.length;
    const y = best.pts.reduce((a, p) => a + p[1], 0) / best.pts.length;
    out.set(sh.id, { lon: (x / 960) * 360 - 180, lat: 90 - (y / 480) * 180, name: sh.name });
  }
  return out;
}

async function trade(): Promise<AnatomyData["trade"]> {
  const pack = await fetchPackJson<PartnersAnnualPack>("economy.goods-trade-partners-annual").catch(() => null);
  if (!pack) return null;
  const year = pack.years.filter((y) => !pack.coverage?.[y]?.partial).sort().at(-1);
  if (!year) return null;
  const by = pack.by_year[year];
  if (!by) return null;
  const cents = centroids();
  const map = new Map<string, { code: string; label: string; exports: number; imports: number }>();
  for (const r of by.exports) map.set(r.code, { code: r.code, label: r.label, exports: r.value ?? 0, imports: 0 });
  for (const r of by.imports) {
    const p = map.get(r.code) ?? { code: r.code, label: r.label, exports: 0, imports: 0 };
    p.imports = r.value ?? 0;
    map.set(r.code, p);
  }
  const partners = [...map.values()].flatMap((p) => {
    const a3 = iso2ToA3(p.code);
    const c = a3 ? cents.get(a3) : undefined;
    return c ? [{ ...p, lat: c.lat, lon: c.lon }] : [];
  });
  return { year, partners };
}

async function tradeMatrix(names: Map<string, string>): Promise<AnatomyData["tradeMatrix"]> {
  const pack = await fetchPackJson<PartnerCommodityPack>("economy.goods-trade-partner-commodity").catch(() => null);
  if (!pack) return null;
  const year = pack.years.filter((y) => !pack.coverage?.[y]?.partial).sort().at(-1);
  const by = year ? pack.by_year[year] : undefined;
  if (!year || !by) return null;
  const sections = Object.entries(pack.sitc1_labels)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, label]) => ({ id, label }));
  const flow = (rows: Record<string, { sitc1: string; label: string; value: number }[]>) =>
    Object.entries(rows)
      .filter(([code]) => /^[A-Z]{2}$/.test(code) && names.has(code))
      .map(([code, list]) => {
        const cells: Record<string, number> = {};
        for (const r of list) cells[r.sitc1] = (cells[r.sitc1] ?? 0) + r.value;
        return { code, label: names.get(code)!, total: Object.values(cells).reduce((t, v) => t + v, 0), cells };
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, 20);
  return { year, sections, flows: { exports: flow(by.exports), imports: flow(by.imports) } };
}

export async function loadAnatomy(): Promise<AnatomyData> {
  const reasonIds = INACTIVITY_REASONS.map((r) => r.id);
  const [
    real, asheRows, emp, unemp, inact, hours, ft, pt, invol, spendCat, spendInc, gap, tes, net, tax, pct, gilts, tr, ...reasonRows
  ] = await Promise.all([
    obs("real-earnings"),
    obs("ashe-national-earnings"),
    obs("employment-level"),
    obs("unemployment-level"),
    obs("economic-inactivity-level"),
    obs("average-actual-weekly-hours"),
    obs("employment-full-time"),
    obs("employment-part-time"),
    obs("involuntary-part-time"),
    obs("family-spending-by-category"),
    obs("family-spending-by-income"),
    obs("hmrc-tax-gap"),
    obs("tes-by-function-real"),
    obs("public-sector-net-debt"),
    obs("tax-receipts"),
    obs("public-sector-net-debt-percent-gdp"),
    obs("gilt-holdings-by-sector"),
    trade(),
    ...reasonIds.map((id) => obs(`inactivity-reason-${id}`)),
  ]);
  const names = new Map((tr?.partners ?? []).map((p) => [p.code, p.label]));
  const matrix = await tradeMatrix(names);
  const reasons = Object.fromEntries(reasonIds.map((id, k) => [id, reasonRows[k] as Observation[]]));
  const fifths = ["lowest", "2nd", "3rd", "4th", "highest", "all"].flatMap((band) => {
    const p = spendPartsForBand(spendInc, band);
    return p ? [{ band, parts: p.parts.map((x) => ({ id: x.id, label: x.label, v: x.v })), total: p.total, period: p.periodStart }] : [];
  });
  return {
    realPay: months(real),
    ashe: ashe(asheRows),
    workforce: workforce(emp, unemp, inact, reasons),
    hours: { weekly: months(hours), fullTime: months(ft), partTime: months(pt), involuntary: months(invol) },
    spendHistory: spendHistory(spendCat),
    spendByFifth: fifths.map(({ band, parts, total }) => ({ band, parts, total })),
    spendFifthPeriod: fifths[0]?.period ? ym(fifths[0].period) : "",
    taxGap: taxGap(gap),
    spending: spending(tes),
    debt: debt(net, tax, pct),
    ownership: ownership(gilts),
    trade: tr,
    tradeMatrix: matrix,
  };
}
