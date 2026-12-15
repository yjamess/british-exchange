"use client";

/**
 * Pay spread — the pay curve (economy-anatomy lab study 02, owner-approved 2026-11-28).
 * One line per kind of job (all / full-time / part-time) across the published ASHE percentiles,
 * each percentile at its true position on the axis (25th and 75th are published too). Lines
 * follow the series order (Electric, Tangerine, Teal); names and the median sit in SeriesLegend
 * under the plot. Inspection: pointer or arrow keys move between percentiles; the readout is the
 * shared ReadoutCard. Exact values live on the Data view (Pay ladder tables).
 */

import { useState } from "react";
import { ReadoutCard } from "../instrument/ReadoutCard";
import { SeriesLegend } from "../instrument/SeriesLegend";
import { useWidth } from "../useWidth";
import type { AsheLadderPoint } from "./wages-model";
import { fmtGbpWeek } from "./wages-model";
import p from "./payCurve.module.css";

const PCT_X: Record<string, number> = { p10: 10, p20: 20, p25: 25, p30: 30, p40: 40, median: 50, p60: 60, p70: 70, p75: 75, p80: 80, p90: 90 };
const PCT_SHORT: Record<string, string> = { p10: "10th", p20: "20th", p25: "25th", p30: "30th", p40: "40th", median: "50th", p60: "60th", p70: "70th", p75: "75th", p80: "80th", p90: "90th" };
const ORDER = Object.keys(PCT_X);

export type PayCurveLine = { id: string; label: string; tone: string; points: AsheLadderPoint[] };

export function PayCurve({ lines, period, label }: { lines: PayCurveLine[]; period: string; label: string }) {
  const [ref, width] = useWidth<HTMLDivElement>(900);
  const [hi, setHi] = useState<string | null>(null);
  const val = (line: PayCurveLine, id: string) => line.points.find((q) => q.id === id)?.v;
  const ids = ORDER.filter((id) => lines.some((l) => val(l, id) != null));
  if (!ids.length) return null;
  const max = Math.max(...lines.flatMap((l) => ids.map((id) => val(l, id) ?? 0)));
  const step = max > 1200 ? 250 : 100;
  const yMax = Math.ceil(max / step) * step;
  const H = 340;
  const M = { l: 56, r: 12, t: 12, b: 30 };
  const W = Math.max(320, width);
  const x = (pc: number) => M.l + ((pc - 10) / 80) * (W - M.l - M.r);
  const y = (v: number) => M.t + (1 - v / yMax) * (H - M.t - M.b);
  const ticks = Array.from({ length: Math.floor(yMax / step) + 1 }, (_, k) => k * step);
  const move = (dir: 1 | -1) => {
    const i = hi ? ids.indexOf(hi) : -1;
    setHi(ids[Math.max(0, Math.min(ids.length - 1, i + dir))] ?? null);
  };
  return (
    <div className={p.wrap}>
      <div
        ref={ref}
        className={p.plot}
        tabIndex={0}
        role="img"
        aria-label={label}
        onPointerLeave={() => setHi(null)}
        onBlur={() => setHi(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") move(1);
          if (e.key === "ArrowLeft") move(-1);
        }}
      >
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" aria-hidden="true">
          {ticks.map((v) => (
            <g key={v}>
              <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} className={v === 0 ? p.zero : p.grid} />
              <text x={M.l - 8} y={y(v) + 4} textAnchor="end" className={p.tick}>
                {fmtGbpWeek(v)}
              </text>
            </g>
          ))}
          {ids.map((id) => (
            <text key={id} x={x(PCT_X[id]!)} y={H - 8} textAnchor="middle" className={hi === id ? p.tickOn : p.tick}>
              {PCT_SHORT[id]}
            </text>
          ))}
          {hi ? <line x1={x(PCT_X[hi]!)} x2={x(PCT_X[hi]!)} y1={M.t} y2={H - M.b} className={p.guide} /> : null}
          {lines.map((l) => (
            <polyline
              key={l.id}
              className={p.line}
              style={{ stroke: l.tone }}
              points={ids.flatMap((id) => {
                const v = val(l, id);
                return v == null ? [] : [`${x(PCT_X[id]!)},${y(v)}`];
              }).join(" ")}
            />
          ))}
          {ids.map((id, i) => {
            const left = i === 0 ? M.l : (x(PCT_X[ids[i - 1]!]!) + x(PCT_X[id]!)) / 2;
            const right = i === ids.length - 1 ? W - M.r : (x(PCT_X[id]!) + x(PCT_X[ids[i + 1]!]!)) / 2;
            return <rect key={id} x={left} y={M.t} width={right - left} height={H - M.t - M.b} className={p.hit} onPointerEnter={() => setHi(id)} />;
          })}
        </svg>
        {hi ? (
          <ReadoutCard
            head={`${PCT_SHORT[hi]} percentile – ${period}`}
            rows={lines.map((l) => ({ label: l.label, value: val(l, hi) != null ? `${fmtGbpWeek(val(l, hi)!)} a week` : "—", tone: l.tone }))}
            style={{ position: "absolute", top: 0, left: `min(calc(${(x(PCT_X[hi]!) / W) * 100}% + 12px), calc(100% - 15rem))` }}
          />
        ) : null}
      </div>
      <SeriesLegend
        items={lines.map((l) => ({ id: l.id, label: l.label, tone: l.tone, value: val(l, "median") != null ? `Median ${fmtGbpWeek(val(l, "median")!)}` : undefined }))}
      />
    </div>
  );
}
