/**
 * Real figures for the Economy "Leads" lab — cloud only (Exchange API), never laptop data/.
 *
 * Trade:  HMRC OTS goods by partner, annual (pack economy.goods-trade-partners-annual), £ million.
 * Wages:  ONS AWE regular pay KAI7, £ a week, cash, SA (nominal-earnings); ONS CPIH index (cpih-index).
 * Debt:   ONS PSF public sector net debt HF6W, £ billion (public-sector-net-debt);
 *         central government net interest payable NMFX, £ million (public-sector-debt-interest);
 *         public sector taxes and NICs AHHY, £ million (tax-receipts).
 */

import { fetchObservations, fetchPackJson, type Observation } from "@/lib/api";
import type { PartnersAnnualPack } from "@/brand/economy/types";

const valued = (rows: Observation[]) => rows.filter((r) => r.value != null && r.observation_status !== "missing");

async function obs(id: string): Promise<Observation[]> {
  try {
    return valued((await fetchObservations(id, { limit: "10000" })).observations).sort((a, b) =>
      a.period_start.localeCompare(b.period_start),
    );
  } catch {
    return [];
  }
}

export type Partner = { code: string; label: string; exports: number | null; imports: number | null };
export type TradeYear = { year: string; partial: boolean; partners: Partner[] };

export type MonthPoint = { m: string; v: number; provisional: boolean };

export type LeadsData = {
  trade: TradeYear | null;
  pay: MonthPoint[];
  prices: MonthPoint[];
  debt: { m: string; bn: number; provisional: boolean } | null;
  /** Last twelve complete months, £ million. */
  interest12: { from: string; to: string; interest: number; tax: number } | null;
};

function tradeYear(pack: PartnersAnnualPack | null): TradeYear | null {
  if (!pack) return null;
  const full = pack.years.filter((y) => !pack.coverage?.[y]?.partial).sort();
  const year = full.at(-1) ?? pack.years.slice().sort().at(-1);
  if (!year) return null;
  const by = pack.by_year[year];
  if (!by) return null;
  const map = new Map<string, Partner>();
  for (const r of by.exports) map.set(r.code, { code: r.code, label: r.label, exports: r.value, imports: null });
  for (const r of by.imports) {
    const p = map.get(r.code) ?? { code: r.code, label: r.label, exports: null, imports: null };
    p.imports = r.value;
    map.set(r.code, p);
  }
  return { year, partial: Boolean(pack.coverage?.[year]?.partial), partners: [...map.values()] };
}

const months = (rows: Observation[]): MonthPoint[] =>
  rows.map((r) => ({ m: r.period_start.slice(0, 7), v: r.value as number, provisional: r.observation_status !== "final" }));

function last12(interest: Observation[], tax: Observation[]): LeadsData["interest12"] {
  const t = new Map(tax.map((r) => [r.period_start, r.value as number]));
  const both = interest.filter((r) => t.has(r.period_start));
  if (both.length < 12) return null;
  const win = both.slice(-12);
  return {
    from: win[0]!.period_start.slice(0, 7),
    to: win[11]!.period_start.slice(0, 7),
    interest: win.reduce((a, r) => a + (r.value as number), 0),
    tax: win.reduce((a, r) => a + t.get(r.period_start)!, 0),
  };
}

export async function loadLeads(): Promise<LeadsData> {
  const [pack, pay, prices, debt, interest, tax] = await Promise.all([
    fetchPackJson<PartnersAnnualPack>("economy.goods-trade-partners-annual").catch(() => null),
    obs("nominal-earnings"),
    obs("cpih-index"),
    obs("public-sector-net-debt"),
    obs("public-sector-debt-interest"),
    obs("tax-receipts"),
  ]);
  const d = debt.at(-1);
  return {
    trade: tradeYear(pack),
    pay: months(pay),
    prices: months(prices),
    debt: d ? { m: d.period_start.slice(0, 7), bn: d.value as number, provisional: d.observation_status !== "final" } : null,
    interest12: last12(interest, tax),
  };
}
