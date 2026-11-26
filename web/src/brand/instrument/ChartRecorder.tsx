"use client";

import { useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useWidth } from "../useWidth";
import { ReadoutCard } from "./ReadoutCard";
import i from "./instrument.module.css";
import s from "./chartRecorder.module.css";

/**
 * Chart recorder — one continuous pen trace of a fine-grained series (half-hourly, hourly)
 * on recorder paper: minor hairlines, a heavier rule at each day and every fifth value line,
 * sprocket holes along both edges, the day printed on the paper.
 * It changes the ground, not the line: the trace is the same solid observed line as TimeChart.
 * Gaps (null) break the pen; they are never bridged.
 */
export type ChartRecorderProps = {
  /** Accessible name. */
  label: string;
  /** Values in time order; null = not observed (the pen lifts). */
  values: (number | null)[];
  /** Readings per day (48 for half-hours, 24 for hours). */
  perDay: number;
  /** One label per day, printed at the top of each day's column (e.g. "Mon 8 Jan"). */
  days: string[];
  /** Period label for one reading (index → "Mon 8 Jan, 17:30"). */
  periodLabel: (index: number) => string;
  format: (v: number) => string;
  axisFormat?: (v: number) => string;
  /** Name of the reading in the readout card. */
  readoutLabel: string;
  height?: number;
};

function niceStep(span: number, count: number) {
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * mag;
}

export function ChartRecorder({ label, values, perDay, days, periodLabel, format, axisFormat = format, readoutLabel, height = 320 }: ChartRecorderProps) {
  const [ref, width] = useWidth<HTMLDivElement>(720);
  const [at, setAt] = useState<number | null>(null);
  const m = { l: width < 560 ? 48 : 64, r: 12, t: 34, b: 30 };
  const W = width, H = height;
  const pw = W - m.l - m.r, ph = H - m.t - m.b;

  const { lo, hi, ticks } = useMemo(() => {
    const vs = values.filter((v): v is number => v != null);
    const min = vs.length ? Math.min(...vs) : 0, max = vs.length ? Math.max(...vs) : 1;
    const step = niceStep(max - min || 1, 4);
    const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
    const ticks: number[] = [];
    for (let v = lo; v <= hi + step / 2; v += step) ticks.push(v);
    return { lo, hi, ticks };
  }, [values]);

  const n = values.length;
  const x = (k: number) => m.l + (k / Math.max(1, n - 1)) * pw;
  const y = (v: number) => m.t + ph - ((v - lo) / (hi - lo || 1)) * ph;

  const path = useMemo(() => {
    let d = "", pen = false;
    values.forEach((v, k) => {
      if (v == null) { pen = false; return; }
      d += `${pen ? "L" : "M"}${x(k).toFixed(1)} ${y(v).toFixed(1)}`;
      pen = true;
    });
    return d;
  }, [values, width, lo, hi]); // eslint-disable-line react-hooks/exhaustive-deps

  // Paper: a minor line every 2 hours, a major rule each day; minor value lines at a fifth of a tick.
  const hourStep = perDay / 12;
  const verticals = Array.from({ length: Math.floor((n - 1) / hourStep) + 1 }, (_, k) => k * hourStep);
  const minor = ticks.length > 1 ? (ticks[1]! - ticks[0]!) / 5 : 0;
  const horizontals: { v: number; major: boolean }[] = [];
  if (minor > 0) for (let v = lo, k = 0; v <= hi + minor / 2; v += minor, k++) horizontals.push({ v, major: k % 5 === 0 });
  const holes = Math.floor(W / 18);

  const pick = (clientX: number, el: Element) => {
    const r = el.getBoundingClientRect();
    const k = Math.round(((clientX - r.left - m.l) / pw) * (n - 1));
    setAt(k >= 0 && k < n ? k : null);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    setAt((k) => Math.max(0, Math.min(n - 1, (k ?? n - 1) + (e.key === "ArrowLeft" ? -1 : 1))));
  };
  const v = at != null ? values[at] : null;

  return (
    <figure className={i.figure}>
      <div
        ref={ref}
        className={i.plot}
        tabIndex={0}
        role="img"
        aria-label={label}
        onPointerMove={(e: PointerEvent<HTMLDivElement>) => pick(e.clientX, e.currentTarget)}
        onPointerLeave={() => setAt(null)}
        onKeyDown={onKey}
        onBlur={() => setAt(null)}
      >
        <svg width={W} height={H} aria-hidden="true">
          {Array.from({ length: holes }, (_, k) => (
            <g key={`h${k}`}>
              <rect className={s.hole} x={m.l + 4 + k * 18} y={6} width={6} height={6} />
              <rect className={s.hole} x={m.l + 4 + k * 18} y={H - 12} width={6} height={6} />
            </g>
          )).filter((_, k) => m.l + 4 + k * 18 < W - m.r - 6)}
          {horizontals.map((h, k) => <line key={`y${k}`} className={h.major ? s.major : s.minor} x1={m.l} x2={W - m.r} y1={y(h.v)} y2={y(h.v)} />)}
          {verticals.map((k) => <line key={`x${k}`} className={k % perDay === 0 ? s.major : s.minor} x1={x(k)} x2={x(k)} y1={m.t} y2={m.t + ph} />)}
          <rect className={s.edge} x={m.l} y={m.t} width={pw} height={ph} />
          {days.map((d, k) => <text key={d + k} className={s.day} x={x(k * perDay) + 4} y={m.t - 8}>{d}</text>)}
          {ticks.map((t) => <text key={t} className={i.tick} x={m.l - 8} y={y(t) + 3} textAnchor="end">{axisFormat(t)}</text>)}
          <path className={s.trace} d={path} />
          {at != null && v != null && <line className={i.cursor} x1={x(at)} x2={x(at)} y1={m.t} y2={m.t + ph} />}
        </svg>
        {at != null && (
          <ReadoutCard
            head={periodLabel(at)}
            rows={[{ label: readoutLabel, value: v != null ? format(v) : "Not recorded" }]}
            style={{ left: Math.min(x(at) + 12, W - 220), top: m.t + 8 }}
          />
        )}
      </div>
    </figure>
  );
}
