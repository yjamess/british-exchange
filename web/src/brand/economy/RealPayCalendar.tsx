"use client";

/**
 * Value of work — the lost years (economy-anatomy lab study 01, owner-approved 2026-11-28).
 * Every month of real weekly pay in one calendar (shared ToneGrid): the tone is how far pay stood
 * below its highest month so far, so years with no real growth read as one dark block.
 * Paper = a new high. Months outside the published series are plain paper (`outside`); the
 * provisional month carries the column pen hatch. The running high is derived from the series.
 */

import { useMemo } from "react";
import type { Observation } from "@/lib/api";
import { ToneGrid } from "../instrument/ToneGrid";
import { fmtGbpWeek } from "./wages-model";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

type Below = { v: number; high: number; below: number; provisional: boolean };

/** Each month against the highest month up to and including it (all valued rows, provisional kept). */
export function belowRunningHigh(rows: Observation[]): Map<string, Below> {
  const out = new Map<string, Below>();
  let high = -Infinity;
  const ok = rows
    .filter((r) => r.value != null && Number.isFinite(r.value))
    .sort((a, b) => a.period_start.localeCompare(b.period_start));
  for (const r of ok) {
    const v = r.value as number;
    high = Math.max(high, v);
    out.set(r.period_start.slice(0, 7), { v, high, below: (1 - v / high) * 100, provisional: r.observation_status !== "final" });
  }
  return out;
}

export function RealPayCalendar({ rows }: { rows: Observation[] }) {
  const map = useMemo(() => belowRunningHigh(rows), [rows]);
  const keys = [...map.keys()];
  const first = keys[0];
  const last = keys.at(-1);
  if (!first || !last) return null;
  const y0 = Number(first.slice(0, 4));
  const y1 = Number(last.slice(0, 4));
  const years = Array.from({ length: y1 - y0 + 1 }, (_, k) => String(y0 + k));
  const key = (r: number, c: number) => `${years[r]}-${String(c + 1).padStart(2, "0")}`;
  return (
    <ToneGrid
      label="Real weekly pay below its highest earlier month, every month"
      rowLabel="Year"
      rows={years.map((y) => ({ key: y, label: y }))}
      cols={MONTHS.map((m, k) => ({ key: String(k + 1).padStart(2, "0"), label: m, short: m.slice(0, 1) }))}
      cell={(r, c) => {
        const b = map.get(key(r, c));
        return b ? { v: b.below, provisional: b.provisional } : null;
      }}
      outside={(r, c) => key(r, c) < first || key(r, c) > last}
      thresholds={[0.25, 1, 2, 3.5, 5, 7]}
      format={(v) => `${v}%`}
      printValues={false}
      weight="compact"
      legendTitle="Below the highest month so far – %"
      describe={(r, c, cell) => `${MONTHS[c]} ${years[r]}: ${cell ? `${cell.v.toFixed(1)}% below the highest month so far` : "no figure"}`}
      keyExtra={[{ mark: "provisional", label: "Provisional" }]}
      readout={(r, c, cell) => {
        const b = map.get(key(r, c));
        if (!b || !cell) return null;
        return {
          head: `${MONTHS[c]} ${years[r]}${b.provisional ? " – provisional" : ""}`,
          rows: [
            { label: "Real pay", value: `${fmtGbpWeek(b.v)} a week` },
            { label: "Highest so far", value: `${fmtGbpWeek(b.high)} a week` },
            { label: "Below it", value: `${b.below.toFixed(1)}%` },
          ],
        };
      }}
    />
  );
}
