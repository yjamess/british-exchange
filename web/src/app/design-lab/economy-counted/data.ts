/**
 * Real figures for the Economy "Counted" board — cloud only (Exchange API), never laptop data/.
 *
 * Spending: HMT PSS Table 5.4 (tes-by-function), current + capital per COFOG function, £ million;
 *           Table 4.2 long run (tes-by-function-long-run), nominal £ billion, for share stacks.
 * Debt:     ONS gilt holdings by sector at market value (gilt-holdings-by-sector), £ million.
 * Workforce: ONS LMS 16–64 levels LF2G / LF2I / LF2M and inactivity reasons LF63…LFL8, thousands.
 */

import { fetchObservations, type Observation } from "@/lib/api";

const note = (o: Observation, k: string) =>
  new RegExp(`(?:^|;)\\s*${k}=([^;]+)`).exec(o.notes ?? "")?.[1]?.trim();
const valued = (rows: Observation[]) => rows.filter((r) => r.value != null && r.observation_status !== "missing");

async function obs(id: string): Promise<Observation[]> {
  try {
    return valued((await fetchObservations(id, { limit: "10000" })).observations);
  } catch {
    return [];
  }
}

/* ——— Spending ——— */

const FN_LABEL: Record<string, string> = {
  "cofog-01-general-public-services": "General public services",
  "cofog-02-defence": "Defence",
  "cofog-03-public-order-and-safety": "Public order and safety",
  "cofog-04-economic-affairs": "Economic affairs",
  "cofog-05-environment-protection": "Environment",
  "cofog-06-housing-and-community-amenities": "Housing and communities",
  "cofog-07-health": "Health",
  "cofog-08-recreation-culture-and-religion": "Recreation and culture",
  "cofog-09-education": "Education",
  "cofog-10-social-protection": "Social protection",
};
export const FN_IDS = Object.keys(FN_LABEL);
export const fnLabel = (id: string) => FN_LABEL[id] ?? id;

export type SpendFn = { id: string; label: string; current: number; capital: number };
/** One financial year, £ billion. */
export type SpendYear = { fy: string; tes: number; fns: SpendFn[] };
export type ShareYear = { fy: string; tes: number; fns: { id: string; v: number }[]; estimated: boolean };

function latestSpend(rows: Observation[]): SpendYear | null {
  const finals = rows.filter((r) => r.observation_status === "final").map((r) => note(r, "fy")).filter(Boolean) as string[];
  const fy = [...new Set(finals)].sort().at(-1);
  if (!fy) return null;
  const at = rows.filter((r) => note(r, "fy") === fy);
  const pick = (series: string, cls: string) =>
    (at.find((r) => note(r, "series") === series && note(r, "classification") === cls)?.value ?? 0) / 1000;
  const fns = FN_IDS.map((id) => ({ id, label: fnLabel(id), current: pick(id, "current"), capital: pick(id, "capital") }))
    .sort((a, b) => b.current + b.capital - (a.current + a.capital));
  return { fy, tes: pick("tes-total", "total"), fns };
}

function shareYears(rows: Observation[], every = 5): ShareYear[] {
  const fys = [...new Set(rows.map((r) => note(r, "fy")).filter(Boolean) as string[])].sort();
  const lastFinal = [...new Set(rows.filter((r) => r.observation_status === "final").map((r) => note(r, "fy")))].sort().at(-1);
  const last = fys.indexOf(lastFinal ?? fys.at(-1)!);
  const picks = fys.filter((_, i) => i <= last && (last - i) % every === 0);
  return picks.map((fy) => {
    const at = rows.filter((r) => note(r, "fy") === fy);
    const v = (s: string) => at.find((r) => note(r, "series") === s)?.value ?? 0;
    return {
      fy,
      tes: v("tes-total"),
      fns: FN_IDS.map((id) => ({ id, v: v(id) })),
      estimated: at.some((r) => r.observation_status !== "final"),
    };
  });
}

/* ——— Debt ——— */

const HOLDER_LABEL: Record<string, string> = {
  overseas: "Overseas investors",
  "insurance-pension-funds": "Insurers and pension funds",
  "bank-of-england-apf": "Bank of England",
  "other-financial-pnfc": "Other financial firms and companies",
  "monetary-financial-institutions": "Banks and building societies",
  "households-npish": "Households and charities",
  "local-authorities-public-corporations": "Councils and public corporations",
};

export type Holder = { id: string; label: string; now: number; then: number };
/** £ billion at market value. */
export type GiltPack = { from: string; to: string; provisional: boolean; total: number; totalThen: number; holders: Holder[] };

function gilts(rows: Observation[]): GiltPack | null {
  const periods = [...new Set(rows.map((r) => r.period_start))].sort();
  const from = periods[0];
  const to = periods.at(-1);
  if (!from || !to) return null;
  const at = (p: string, s: string) =>
    (rows.find((r) => r.period_start === p && note(r, "series") === s)?.value ?? 0) / 1000;
  const holders = Object.keys(HOLDER_LABEL)
    .map((id) => ({ id, label: HOLDER_LABEL[id]!, now: at(to, id), then: at(from, id) }))
    .sort((a, b) => b.now - a.now);
  return {
    from,
    to,
    provisional: rows.some((r) => r.period_start === to && r.observation_status !== "final"),
    total: at(to, "total"),
    totalThen: at(from, "total"),
    holders,
  };
}

/* ——— Workforce ——— */

export const REASONS = [
  { id: "long-term-sick", label: "Long-term sick" },
  { id: "students", label: "Studying" },
  { id: "family-home", label: "Looking after family or home" },
  { id: "retired", label: "Retired" },
  { id: "other", label: "Other reasons" },
] as const;
export type ReasonId = (typeof REASONS)[number]["id"];

/** Thousands of people aged 16 to 64, one LMS period. */
export type WorkYear = {
  period: string;
  employed: number;
  unemployed: number;
  inactive: number;
  reasons: Record<ReasonId, number> | null;
};

function byPeriod(rows: Observation[]): Map<string, number> {
  return new Map(rows.filter((r) => r.observation_status === "final").map((r) => [r.period_start, r.value as number]));
}

function workYears(
  e: Observation[], u: Observation[], i: Observation[],
  rs: Record<"students" | "family-home" | "temp-sick" | "long-term-sick" | "retired" | "other" | "discouraged", Observation[]>,
): WorkYear[] {
  const E = byPeriod(e), U = byPeriod(u), I = byPeriod(i);
  const R = Object.fromEntries(Object.entries(rs).map(([k, v]) => [k, byPeriod(v)])) as Record<keyof typeof rs, Map<string, number>>;
  const shared = [...E.keys()].filter((p) => U.has(p) && I.has(p)).sort();
  const lastMonth = shared.at(-1)?.slice(5, 7);
  // One reading a year, in the same month as the latest release, so every row is like for like.
  return shared
    .filter((p) => p.slice(5, 7) === lastMonth)
    .map((p) => {
      const has = (Object.keys(R) as (keyof typeof R)[]).every((k) => R[k].has(p));
      const g = (k: keyof typeof R) => R[k].get(p)!;
      return {
        period: p,
        employed: E.get(p)!,
        unemployed: U.get(p)!,
        inactive: I.get(p)!,
        // Temporarily sick and discouraged (under one in a hundred together) fold into Other reasons.
        reasons: has
          ? {
              "long-term-sick": g("long-term-sick"),
              students: g("students"),
              "family-home": g("family-home"),
              retired: g("retired"),
              other: g("other") + g("temp-sick") + g("discouraged"),
            }
          : null,
      };
    });
}

export type CountedData = {
  spend: SpendYear | null;
  shares: ShareYear[];
  gilts: GiltPack | null;
  work: WorkYear[];
};

export async function loadCounted(): Promise<CountedData> {
  const [tes, tesLong, gh, e, u, i, st, fh, ts, ls, re, ot, di] = await Promise.all([
    obs("tes-by-function"),
    obs("tes-by-function-long-run"),
    obs("gilt-holdings-by-sector"),
    obs("employment-level"),
    obs("unemployment-level"),
    obs("economic-inactivity-level"),
    obs("inactivity-reason-students"),
    obs("inactivity-reason-family-home"),
    obs("inactivity-reason-temp-sick"),
    obs("inactivity-reason-long-term-sick"),
    obs("inactivity-reason-retired"),
    obs("inactivity-reason-other"),
    obs("inactivity-reason-discouraged"),
  ]);
  return {
    spend: latestSpend(tes),
    shares: shareYears(tesLong),
    gilts: gilts(gh),
    work: workYears(e, u, i, {
      students: st, "family-home": fh, "temp-sick": ts, "long-term-sick": ls, retired: re, other: ot, discouraged: di,
    }),
  };
}
