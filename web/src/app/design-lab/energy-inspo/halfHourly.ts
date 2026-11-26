/**
 * Helpers for the NESO half-hourly Storage pack (`energy.gb-half-hourly`).
 *
 * Plain language: the pack is one JSON object from the Exchange API with two
 * columnar series for calendar year 2024 — generation by fuel (UTC) and
 * National Demand (Europe/London settlement periods). These helpers fold that
 * grain into the three lab chart shapes without inventing numbers.
 */

export type GbHalfHourlyPack = {
  pack_id: string;
  pin_year: number;
  geography: string;
  unit: string;
  note: string;
  sources: {
    generation: { landing_url?: string; n: number };
    demand: { landing_url?: string; n: number };
  };
  generation: {
    n: number;
    datetime_utc: string[];
    generation_mw: (number | null)[];
    fuels_mw: {
      wind_metered: (number | null)[];
      wind_embedded: (number | null)[];
      [fuel: string]: (number | null)[];
    };
  };
  demand: {
    n: number;
    datetime_europe_london: string[];
    settlement_date: string[];
    settlement_period: number[];
    national_demand_mw: (number | null)[];
  };
};

/** ISO date of the Monday that starts the lab's chart-recorder week (GB demand). */
export const RECORDER_WEEK_START = "2024-01-08";

function windMw(pack: GbHalfHourlyPack, i: number): number {
  const metered = pack.generation.fuels_mw.wind_metered[i] ?? 0;
  const embedded = pack.generation.fuels_mw.wind_embedded[i] ?? 0;
  return metered + embedded;
}

/**
 * Fold half-hourly wind MW into a 52-week × 24-hour grid of mean MW.
 * Week 0 starts on the Monday on or before 1 Jan (ISO-style bucket by UTC date).
 */
export function windHourWeekGrid(pack: GbHalfHourlyPack): {
  cells: { w: number; h: number; mw: number; t: number }[];
  maxMw: number;
} {
  const sums = Array.from({ length: 52 }, () => Array.from({ length: 24 }, () => 0));
  const counts = Array.from({ length: 52 }, () => Array.from({ length: 24 }, () => 0));

  // Monday on or before 2024-01-01 (UTC) so week buckets stay stable.
  const yearStart = Date.UTC(pack.pin_year, 0, 1);
  const dow = new Date(yearStart).getUTCDay(); // 0=Sun … 1=Mon
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const gridOrigin = yearStart + mondayOffset * 86_400_000;

  for (let i = 0; i < pack.generation.n; i++) {
    const raw = pack.generation.datetime_utc[i];
    if (!raw) continue;
    const dt = new Date(`${raw}Z`);
    const week = Math.floor((dt.getTime() - gridOrigin) / (7 * 86_400_000));
    if (week < 0 || week > 51) continue;
    const hour = dt.getUTCHours();
    sums[week]![hour]! += windMw(pack, i);
    counts[week]![hour]! += 1;
  }

  let maxMw = 0;
  const means: number[][] = sums.map((row, w) =>
    row.map((sum, h) => {
      const n = counts[w]![h]!;
      const mean = n ? sum / n : 0;
      if (mean > maxMw) maxMw = mean;
      return mean;
    }),
  );

  const cells: { w: number; h: number; mw: number; t: number }[] = [];
  for (let w = 0; w < 52; w++) {
    for (let h = 0; h < 24; h++) {
      const mw = means[w]![h]!;
      const t = maxMw > 0 ? Math.min(6, Math.floor((mw / maxMw) * 7)) : 0;
      cells.push({ w, h, mw, t });
    }
  }
  return { cells, maxMw };
}

/** Seven days of National Demand MW starting at RECORDER_WEEK_START period 1. */
export function demandRecorderWeek(pack: GbHalfHourlyPack): {
  values: number[];
  min: number;
  max: number;
  label: string;
} {
  const start = pack.demand.settlement_date.findIndex(
    (d, i) => d === RECORDER_WEEK_START && pack.demand.settlement_period[i] === 1,
  );
  if (start < 0) {
    throw new Error(`Recorder week ${RECORDER_WEEK_START} not found in demand pack`);
  }
  // Prefer 7×48 = 336 half-hours; stop early if the calendar runs short.
  const values: number[] = [];
  for (let i = start; i < pack.demand.n && values.length < 336; i++) {
    const v = pack.demand.national_demand_mw[i];
    if (v == null) continue;
    values.push(v);
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  return {
    values,
    min,
    max,
    label: `National Demand · ${RECORDER_WEEK_START} week · GB`,
  };
}

/** All National Demand half-hours ranked busiest → quietest (load duration). */
export function demandDurationCurve(pack: GbHalfHourlyPack): {
  values: number[];
  peak: number;
  base: number;
  n: number;
} {
  const values = pack.demand.national_demand_mw
    .filter((v): v is number => v != null)
    .sort((a, b) => b - a);
  const n = values.length;
  // Base load ≈ level still needed for most of the year (90% along the curve).
  const baseIdx = Math.min(n - 1, Math.floor(n * 0.9));
  return {
    values,
    peak: values[0] ?? 0,
    base: values[baseIdx] ?? 0,
    n,
  };
}

export function fmtMw(v: number): string {
  return `${Math.round(v).toLocaleString("en-GB")} MW`;
}
