"use client";

import { useId, useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useWidth } from "../useWidth";
import { ReadoutCard } from "./ReadoutCard";
import i from "./instrument.module.css";

/**
 * Duration curve — every period of a series ranked from highest to lowest (the engineering
 * "load duration curve"). The x axis is share of periods, not time; the area under the line is
 * screened in dots (tints are dots, never opacity). Reading at x: the level that was reached or
 * exceeded for that share of the periods.
 */
export type DurationCurveProps = {
  label: string;
  /** Values sorted highest → lowest. May be a thinned sample of the full ranking (keep first and last). */
  values: number[];
  /** How many periods the full ranking holds (e.g. 17,568 half-hours). */
  periods: number;
  /** Plural name of a period, for the axis and readout ("half-hours"). */
  periodWord: string;
  format: (v: number) => string;
  axisFormat?: (v: number) => string;
  /** Name of the measure in the readout card. */
  readoutLabel: string;
  height?: number;
};

function niceTicks(max: number, count = 4) {
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw || 1));
  const n = raw / mag;
  const step = (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * mag;
  const out: number[] = [];
  for (let v = 0; v <= max + step / 2; v += step) out.push(v);
  return out;
}

const pct = (f: number) => `${Math.round(f * 100)}%`;

export function DurationCurve({ label, values, periods, periodWord, format, axisFormat = format, readoutLabel, height = 300 }: DurationCurveProps) {
  const id = useId().replace(/:/g, "");
  const [ref, width] = useWidth<HTMLDivElement>(720);
  const [at, setAt] = useState<number | null>(null); // share of periods 0..1
  const m = { l: width < 560 ? 48 : 64, r: 12, t: 14, b: 34 };
  const pw = width - m.l - m.r, ph = height - m.t - m.b;
  const ticks = useMemo(() => niceTicks(values[0] ?? 1), [values]);
  const top = ticks.at(-1) ?? 1;
  const n = values.length;
  const x = (f: number) => m.l + f * pw;
  const y = (v: number) => m.t + ph - (v / top) * ph;
  const valueAt = (f: number) => values[Math.min(n - 1, Math.max(0, Math.round(f * (n - 1))))]!;

  const line = useMemo(() => values.map((v, k) => `${k ? "L" : "M"}${x(k / (n - 1)).toFixed(1)} ${y(v).toFixed(1)}`).join(""), [values, width, top]); // eslint-disable-line react-hooks/exhaustive-deps
  const area = `${line}L${x(1).toFixed(1)} ${y(0)}L${x(0)} ${y(0)}Z`;

  const pick = (clientX: number, el: Element) => {
    const r = el.getBoundingClientRect();
    const f = (clientX - r.left - m.l) / pw;
    setAt(f >= 0 && f <= 1 ? f : null);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    setAt((f) => Math.max(0, Math.min(1, (f ?? 0) + (e.key === "ArrowLeft" ? -0.01 : 0.01))));
  };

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
        <svg width={width} height={height} aria-hidden="true">
          <defs>
            <pattern id={`${id}-screen`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect x="1.4" y="1.4" width="1.2" height="1.2" fill="var(--bo-ink)" />
            </pattern>
          </defs>
          {ticks.map((t) => (
            <g key={t}>
              <line className={t === 0 ? i.axis : i.grid} x1={m.l} x2={width - m.r} y1={y(t)} y2={y(t)} />
              <text className={i.tick} x={m.l - 8} y={y(t) + 3} textAnchor="end">{axisFormat(t)}</text>
            </g>
          ))}
          <path d={area} fill={`url(#${id}-screen)`} />
          <path d={line} fill="none" stroke="var(--bo-ink)" strokeWidth={2} strokeLinejoin="round" />
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <text key={f} className={i.tick} x={x(f)} y={height - 14} textAnchor={f === 0 ? "start" : f === 1 ? "end" : "middle"}>
              {f === 0 ? `Highest ${periodWord.replace(/s$/, "")}` : f === 1 ? "Lowest" : pct(f)}
            </text>
          ))}
          <text className={i.tick} x={x(0.5)} y={height - 2} textAnchor="middle">{`Share of ${periods.toLocaleString("en-GB")} ${periodWord}`}</text>
          {at != null && <line className={i.cursor} x1={x(at)} x2={x(at)} y1={m.t} y2={y(0)} />}
        </svg>
        {at != null && (
          <ReadoutCard
            head={`${pct(at)} of ${periodWord}`}
            rows={[{ label: `${readoutLabel} at or above`, value: format(valueAt(at)) }]}
            style={{ left: Math.min(x(at) + 12, width - 220), top: m.t + 8 }}
          />
        )}
      </div>
    </figure>
  );
}
