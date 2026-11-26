/* Placeholder data for the "Beneath the explorer" lab. Shapes only — not published figures. */

import type { Pt } from "@/brand/data";

export type PlaceId = "uk" | "nw" | "man";
export const PLACES: { value: PlaceId; label: string; level: "uk" | "region" | "place" }[] = [
  { value: "uk", label: "United Kingdom", level: "uk" },
  { value: "nw", label: "North West", level: "region" },
  { value: "man", label: "Manchester", level: "place" },
];
export const placeLabel = (p: PlaceId) => PLACES.find((x) => x.value === p)!.label;

export type PeriodId = "2000" | "2010" | "2020";
export const PERIODS: { value: PeriodId; label: string; t0: number }[] = [
  { value: "2000", label: "2000–2025", t0: 2000 },
  { value: "2010", label: "2010–2025", t0: 2010 },
  { value: "2020", label: "2020–2025", t0: 2020 },
];
export const T1 = 2025;

/** Deterministic smooth walk. */
function walk(seed: number, start: number, drift: number, wobble: number, from = 1997): Pt[] {
  let v = start;
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5;
  const out: Pt[] = [];
  for (let t = from; t <= T1; t++) {
    v = v * (1 + drift + rnd() * wobble);
    out.push({ t, v: Math.round(v * 100) / 100 });
  }
  return out;
}
const scale = (pts: Pt[], k: number): Pt[] => pts.map((p) => ({ t: p.t, v: Math.round(p.v * k * 100) / 100 }));
export const within = (pts: Pt[], t0: number): Pt[] => pts.filter((p) => p.t >= t0 && p.t <= T1);

const PLACE_K: Record<PlaceId, number> = { uk: 1, nw: 0.93, man: 0.97 };

/* Primary explorer: median weekly pay, nominal and real. */
const PAY = walk(11, 330, 0.028, 0.02);
const REAL = PAY.map((p, i) => ({ t: p.t, v: Math.round((p.v / Math.pow(1.026, i)) * 1.9 * 100) / 100 }));
export const payFor = (p: PlaceId) => ({ nominal: scale(PAY, PLACE_K[p]), real: scale(REAL, PLACE_K[p]) });

/* Evidence */
export type Coverage = "place" | "region" | "uk";
export type EvidenceShape = "line" | "pair" | "bands";
export type Evidence = {
  id: string;
  sector: string;
  domain: string;
  question: string;
  relation: string;
  /** One plain sentence: what the chart shows. */
  about: string;
  unit: string;
  shape: EvidenceShape;
  /** Finest published level. */
  coverage: Coverage;
  format: (v: number) => string;
  series: (p: PlaceId) => { label: string; pts: Pt[] }[];
  /** For `bands`: one period's breakdown. */
  bands?: (p: PlaceId) => { label: string; v: number }[];
};

const RENT = walk(23, 2.1, 0.012, 0.03);
const PRICES = walk(5, 72, 0.027, 0.015);
const EMP = walk(41, 72.5, 0.0015, 0.012);
const RATE = walk(77, 5.1, -0.03, 0.22);
const BILL = walk(91, 3.1, 0.02, 0.11);

export const EVIDENCE: Evidence[] = [
  {
    id: "rent",
    sector: "Housing & Land",
    domain: "Renting",
    question: "Can pay keep up with rent?",
    relation: "Rent as a multiple of monthly pay",
    about: "A year's private rent, counted in months of typical pay.",
    unit: "months of pay per year of rent",
    shape: "line",
    coverage: "place",
    format: (v) => `${v.toFixed(1)}×`,
    series: (p) => [{ label: "Rent to pay", pts: scale(RENT, p === "man" ? 1.12 : p === "nw" ? 0.9 : 1) }],
  },
  {
    id: "prices",
    sector: "Economy & Public Finance",
    domain: "Inflation",
    question: "What does a week's pay buy?",
    relation: "Pay against prices",
    about: "Prices and pay from the same starting point, so you can see which rose faster.",
    unit: "index, 2015 = 100",
    shape: "pair",
    coverage: "uk",
    format: (v) => v.toFixed(0),
    series: () => [
      { label: "Prices", pts: PRICES },
      { label: "Pay", pts: scale(PAY, 100 / 560) },
    ],
  },
  {
    id: "workforce",
    sector: "People & Society",
    domain: "Population",
    question: "Who is of working age here?",
    relation: "Population by life stage",
    about: "Residents split into children, working age and 65 and over.",
    unit: "share of residents, mid-2025",
    shape: "bands",
    coverage: "place",
    format: (v) => `${v.toFixed(0)}%`,
    series: () => [],
    bands: (p) =>
      p === "man"
        ? [{ label: "Aged 0–15", v: 19 }, { label: "Aged 16–64", v: 71 }, { label: "65 and over", v: 10 }]
        : p === "nw"
          ? [{ label: "Aged 0–15", v: 18 }, { label: "Aged 16–64", v: 62 }, { label: "65 and over", v: 20 }]
          : [{ label: "Aged 0–15", v: 18 }, { label: "Aged 16–64", v: 63 }, { label: "65 and over", v: 19 }],
  },
  {
    id: "jobs",
    sector: "Economy & Public Finance",
    domain: "Employment",
    question: "How many people are in work?",
    relation: "Employment rate",
    about: "Share of people aged 16 to 64 who are in paid work.",
    unit: "% of people aged 16–64",
    shape: "line",
    coverage: "region",
    format: (v) => `${v.toFixed(1)}%`,
    series: (p) => [{ label: "Employment rate", pts: scale(EMP, p === "uk" ? 1 : 0.97) }],
  },
  {
    id: "borrowing",
    sector: "Economy & Public Finance",
    domain: "Household finances",
    question: "What does borrowing cost?",
    relation: "Mortgage rate",
    about: "Average interest rate on a new two-year fixed mortgage.",
    unit: "% a year, two-year fixed",
    shape: "line",
    coverage: "uk",
    format: (v) => `${v.toFixed(2)}%`,
    series: () => [{ label: "Two-year fixed", pts: RATE }],
  },
  {
    id: "energy",
    sector: "Energy & Industry",
    domain: "Prices",
    question: "How much of pay goes on energy?",
    relation: "Household energy bill as a share of pay",
    about: "A typical household energy bill as a share of a year's median pay.",
    unit: "% of median annual pay",
    shape: "line",
    coverage: "uk",
    format: (v) => `${v.toFixed(1)}%`,
    series: () => [{ label: "Bill to pay", pts: BILL }],
  },
];

/** What the evidence can honestly show for the chosen place. */
export function resolveCoverage(e: Evidence, p: PlaceId): { shown: PlaceId; state: "exact" | "nearest" | "national" } {
  const level = PLACES.find((x) => x.value === p)!.level;
  if (level === "uk") return { shown: "uk", state: "exact" };
  if (e.coverage === "place") return { shown: p, state: "exact" };
  if (e.coverage === "region") return level === "region" ? { shown: p, state: "exact" } : { shown: "nw", state: "nearest" };
  return { shown: "uk", state: "national" };
}
