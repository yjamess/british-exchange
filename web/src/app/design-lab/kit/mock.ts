/**
 * Tiny fake series for the Design Lab kit gallery.
 * Numbers are invented so the instruments draw; they are not published statistics.
 */

import type { ChartSeries } from "@/brand/instrument/TimeChart";
import type { LedgerEvent } from "@/brand/policy";
import { REGION_SHAPES, type RegionDatum } from "@/brand/map";
import { ENERGY_GLYPH_PLATES } from "@/brand";

const years = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Smooth-ish mock path with an optional provisional tail. */
function line(
  id: string,
  label: string,
  from: number,
  to: number,
  start: number,
  drift: number,
  noise = 0.04,
  provisionalFrom?: number,
): ChartSeries {
  return {
    id,
    label,
    points: years(from, to).map((t, i) => {
      const wiggle = Math.sin(i * 0.7) * start * noise;
      return {
        t,
        v: Math.max(0, start + drift * i + wiggle),
        provisional: provisionalFrom != null && t >= provisionalFrom,
      };
    }),
  };
}

export const MOCK_LINE = [
  line("a", "Series A", 2014, 2025, 42, 1.4, 0.05, 2025),
  line("b", "Series B", 2014, 2025, 28, 0.9, 0.06),
];

export const MOCK_BARS = [
  line("completions", "Completions", 2016, 2025, 120, 4, 0.08, 2025),
];

/** Stack shares that sum to 1 each year. */
export function mockStackShares(): ChartSeries[] {
  const ids = ["coal", "gas", "renewables", "other"] as const;
  const labels = ["Coal", "Gas", "Renewables", "Other"] as const;
  const raw = ids.map((_id, i) =>
    years(2015, 2024).map((t, j) => {
      const base = [0.35 - j * 0.03, 0.38, 0.12 + j * 0.025, 0.1][i]!;
      return { t, v: Math.max(0.02, base + Math.sin(j + i) * 0.01) };
    }),
  );
  return ids.map((id, i) => ({
    id,
    label: labels[i]!,
    points: years(2015, 2024).map((t, j) => {
      const sum = raw.reduce((a, row) => a + row[j]!.v, 0);
      return { t, v: raw[i]![j]!.v / sum };
    }),
  }));
}

export const MOCK_RANKS = [
  { id: "london", label: "London", v: 520 },
  { id: "se", label: "South East", v: 410 },
  { id: "ee", label: "East of England", v: 340 },
  { id: "sw", label: "South West", v: 310 },
  { id: "wm", label: "West Midlands", v: 280 },
  { id: "em", label: "East Midlands", v: 265 },
  { id: "nw", label: "North West", v: 250 },
  { id: "yh", label: "Yorkshire & the Humber", v: 230 },
  { id: "ne", label: "North East", v: 190 },
];

export const MOCK_CHANGE = MOCK_RANKS.map((r, i) => ({
  id: r.id,
  label: r.label,
  from: r.v * (0.72 + (i % 3) * 0.04),
  to: r.v,
}));

export const MOCK_LABELLED = years(2016, 2025).map((t, i) => ({
  id: String(t),
  label: String(t),
  v: 18 + i * 1.6 + Math.sin(i) * 2,
  provisional: t === 2025,
  head: `Calendar year ${t}`,
}));

export const MOCK_TONE_ROWS = [
  { key: "ne", label: "North East" },
  { key: "nw", label: "North West" },
  { key: "yh", label: "Yorkshire" },
  { key: "em", label: "East Midlands" },
  { key: "wm", label: "West Midlands" },
];
export const MOCK_TONE_COLS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"].map((m, i) => ({
  key: String(i),
  label: m,
  short: m[0]!,
}));
export const MOCK_TONE_THRESHOLDS = [1, 2, 3, 4, 5, 6];
export function mockToneCell(row: number, col: number) {
  const v = ((row + 1) * 1.1 + col * 0.7) % 7;
  return { v, provisional: row === 0 && col > 4 };
}

export const MOCK_BLOCKS = [
  {
    id: "stock",
    caption: "Stock – end of period",
    parts: [
      { id: "a", label: "Part A", v: 48, print: "solid" as const },
      { id: "b", label: "Part B", v: 22, print: "hatch" as const },
    ],
    readout: [
      { label: "Part A", value: "48" },
      { label: "Part B", value: "22" },
    ],
  },
  {
    id: "flow",
    caption: "Flow – this period",
    parts: [
      { id: "in", label: "In", v: 12, print: "solid" as const },
      { id: "out", label: "Out", v: 8, print: "paper" as const },
    ],
    readout: [
      { label: "In", value: "12" },
      { label: "Out", value: "8" },
    ],
  },
];

export const MOCK_BRIDGE = [
  { id: "open", label: "Opening", v: 100, kind: "total" as const },
  { id: "add", label: "Additions", v: 24, kind: "step" as const },
  { id: "take", label: "Taken away", v: -18, kind: "step" as const },
  { id: "close", label: "Closing", v: 106, kind: "total" as const },
];

export const MOCK_STACKS = [
  {
    id: "wages",
    label: "Wages",
    v: 48,
    value: "£48bn",
    readout: [{ label: "Wages", value: "£48bn" }],
  },
  {
    id: "profits",
    label: "Profits",
    v: 27,
    value: "£27bn",
    readout: [{ label: "Profits", value: "£27bn" }],
  },
  {
    id: "mixed",
    label: "Mixed",
    v: 15,
    value: "£15bn",
    readout: [{ label: "Mixed", value: "£15bn" }],
  },
  {
    id: "other",
    label: "Other",
    v: 10,
    value: "£10bn",
    readout: [{ label: "Other", value: "£10bn" }],
  },
];

export const MOCK_STEPS = [
  { id: "supply", label: "Total supply", v: 200, kind: "total" as const },
  { id: "exports", label: "Exports", v: 40, kind: "step" as const },
  { id: "stock", label: "Stock change", v: -12, kind: "step" as const },
  { id: "use", label: "Final use", v: 172, kind: "total" as const },
];

export const MOCK_BUSBAR = [
  { id: "fr", label: "France", sub: "HVDC", v: 2.0 },
  { id: "nl", label: "Netherlands", sub: "HVDC", v: 1.1 },
  { id: "be", label: "Belgium", sub: "HVDC", v: 1.0 },
  { id: "no", label: "Norway", sub: "HVDC", v: 1.4 },
];

export const MOCK_STAGES = [
  { id: "apps", label: "Applications", v: 420 },
  { id: "granted", label: "Granted", v: 280 },
  { id: "starts", label: "Starts", v: 190 },
  { id: "done", label: "Completed", v: 150 },
];

export const MOCK_CALENDAR = years(2026, 2035).map((t, i) => ({
  id: String(t),
  label: String(t).slice(2),
  head: `Financial year ${t}–${String(t + 1).slice(2)}`,
  parts: [
    { id: "gilt", v: 8 + (i % 4) * 3, print: "solid" as const },
    { id: "bill", v: 2 + (i % 3), print: "hatch" as const },
  ],
  readout: [
    { label: "Gilts", value: `£${8 + (i % 4) * 3}bn` },
    { label: "Bills", value: `£${2 + (i % 3)}bn` },
  ],
}));

export const MOCK_GLYPHS = [
  { id: "wind", label: "Wind", src: ENERGY_GLYPH_PLATES.wind.src },
  { id: "solar", label: "Solar", src: ENERGY_GLYPH_PLATES.solar.src },
  { id: "gas", label: "Gas", src: ENERGY_GLYPH_PLATES.gas.src },
];

export const MOCK_GLYPH_ROWS = [
  {
    key: "2015",
    label: "2015",
    counts: { wind: 2, solar: 1, gas: 6 },
    value: "9 units",
    detail: [
      { label: "Wind", value: "2" },
      { label: "Solar", value: "1" },
      { label: "Gas", value: "6" },
    ],
  },
  {
    key: "2024",
    label: "2024",
    counts: { wind: 5.5, solar: 3, gas: 3 },
    value: "11.5 units",
    detail: [
      { label: "Wind", value: "5.5" },
      { label: "Solar", value: "3" },
      { label: "Gas", value: "3" },
    ],
  },
];

/** Half-hourly-ish recorder sample: 2 days × 48. */
export const MOCK_RECORDER = (() => {
  const values: (number | null)[] = [];
  for (let d = 0; d < 2; d++) {
    for (let h = 0; h < 48; h++) {
      const hour = h / 2;
      const base = 28 + Math.sin(((hour - 6) / 24) * Math.PI * 2) * 8;
      values.push(h === 20 && d === 1 ? null : base + Math.sin(h * 0.4 + d) * 1.2);
    }
  }
  return {
    values,
    perDay: 48,
    days: ["Mon 1 Jan", "Tue 2 Jan"],
    periodLabel: (i: number) => {
      const day = Math.floor(i / 48);
      const slot = i % 48;
      const h = Math.floor(slot / 2);
      const m = slot % 2 === 0 ? "00" : "30";
      return `${day === 0 ? "Mon" : "Tue"} ${h}:${m}`;
    },
  };
})();

export const MOCK_DURATION = (() => {
  const values = Array.from({ length: 96 }, (_, i) => 45 - i * 0.35 + Math.sin(i) * 1.5).sort(
    (a, b) => b - a,
  );
  return { values, periods: 96, periodWord: "half-hours" };
})();

export const MOCK_LEGEND = [
  { id: "a", label: "Series A", tone: "var(--bo-chart-1)", value: "58.2" },
  { id: "b", label: "Series B", tone: "var(--bo-chart-2)", value: "41.0" },
  { id: "gap", label: "Years not published", tone: "var(--bo-ink)", mark: "dashed" as const },
];

export const MOCK_RAIL = [
  { id: "e1", t: 2016, label: "2016", title: "Sample Act 2016" },
  { id: "e2", t: 2019, label: "2019", title: "Sample Order 2019" },
  { id: "e3", t: 2022, label: "2022", title: "Sample Programme 2022" },
];

export const MOCK_REGIONS: RegionDatum[] = REGION_SHAPES.map((sh, i) => ({
  code: sh.code,
  value: 180 + i * 35 + (i % 3) * 20,
  display: `£${(180 + i * 35).toLocaleString("en-GB")}k`,
}));

export const MOCK_WORLD = [
  { id: "FRA", value: 42, display: "42" },
  { id: "DEU", value: 38, display: "38" },
  { id: "USA", value: 55, display: "55" },
  { id: "IRL", value: 28, display: "28" },
  { id: "NLD", value: 31, display: "31" },
  { id: "ESP", value: 22, display: "22" },
  { id: "ITA", value: 26, display: "26" },
  { id: "CHN", value: 48, display: "48" },
  { id: "IND", value: 35, display: "35" },
  { id: "AUS", value: 19, display: "19" },
];

export const MOCK_LEDGER: LedgerEvent[] = [
  {
    id: "sample-act",
    year: "2016",
    title: "Sample Act 2016",
    typeLabel: "Act",
    summary: "Mock catalogue entry for the kit gallery. Not a real statute.",
    extent: "England and Wales (lab fixture).",
    citation: "Lab c. 1",
    markLabel: "Royal Assent",
    markValue: "1 January 2016",
    status: "In force (mock)",
    applies: "England – Wales",
    commencement: "Wholly in force at Royal Assent (fixture).",
    sources: [{ label: "Fixture source", href: "/design-lab/kit" }],
    context: [
      {
        id: "ctx",
        title: "Related series (mock)",
        href: "/design-lab/kit#charts",
        note: "Context link only — not an effect.",
      },
    ],
  },
  {
    id: "sample-order",
    year: "2019",
    title: "Sample Order 2019",
    typeLabel: "Order",
    summary: "Second mock slab so the ledger can open and close.",
    extent: "United Kingdom (lab fixture).",
    citation: "Lab SI 2019/1",
    markLabel: "Made",
    markValue: "12 March 2019",
    status: "In force (mock)",
    applies: "United Kingdom",
    commencement: "Coming into force 1 April 2019 (fixture).",
    sources: [{ label: "Fixture source", href: "/design-lab/kit" }],
    context: [],
  },
];

export const fmtNum = (v: number) =>
  v.toLocaleString("en-GB", { maximumFractionDigits: 1 });
export const fmtGbp = (v: number) => `£${fmtNum(v)}`;
export const fmtPct = (v: number) => `${Math.round(v * 100)}%`;
export const fmtGw = (v: number) => `${fmtNum(v)} GW`;