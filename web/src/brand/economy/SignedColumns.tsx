"use client";

/**
 * Signed columns — the labelled-column bar form (solid ink, value printed at the end, period labels
 * under the axis) for figures that can fall below zero: surpluses and deficits, investment and
 * disinvestment. Columns rise from a zero rule above it and hang below it; the zero rule is ink.
 *
 * One series: positive = solid ink, negative = open (paper with an ink edge), so the sign reads
 * from the print as well as the direction. Two series side by side (e.g. goods and services): each
 * keeps its own print (solid / hatch) and the period's net is a short ink rule across the pair with
 * its value. Provisional periods carry a dotted edge. Inspection: ReadoutCard.
 * Refinements R8 (Trade balance) and R9 (Foreign investment), 2026-11-28.
 */

import { useId, useState } from "react";
import { ReadoutCard, type ReadoutRow } from "../instrument/ReadoutCard";
import { useWidth } from "../useWidth";
import k from "./signedColumns.module.css";

export type SignedSeries = { id: string; label: string; print: "solid" | "hatch" };
export type SignedPeriod = {
  id: string;
  label: string;
  head: string;
  values: Record<string, number | null>;
  /** Net across the series (drawn as a rule when there are two series). */
  net?: number | null;
  provisional?: boolean;
};

export function SignedColumns({
  series,
  periods,
  format,
  label,
  netLabel = "Net",
  height = 260,
  posLabel = "Above zero",
  negLabel = "Below zero",
}: {
  series: SignedSeries[];
  periods: SignedPeriod[];
  format: (v: number) => string;
  label: string;
  netLabel?: string;
  height?: number;
  /** Key words for one-series charts, e.g. "Revised up" / "Revised down". */
  posLabel?: string;
  negLabel?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const [hi, setHi] = useState<string | null>(null);
  const [ref, width] = useWidth<HTMLDivElement>(900);
  const n = Math.max(1, periods.length);
  const multi = series.length > 1;
  const pitch = Math.max(multi ? 18 : 10, width / n);
  const gap = Math.max(1, Math.min(8, pitch * 0.2));
  const colW = (pitch - gap) / series.length;
  const all = periods.flatMap((p) => [...series.map((s) => p.values[s.id] ?? 0), p.net ?? 0]);
  const hiV = Math.max(0, ...all);
  const loV = Math.min(0, ...all);
  const span = hiV - loV || 1;
  const top = 18;
  const bottomPad = 18;
  const plotH = height;
  const y = (v: number) => top + ((hiV - v) / span) * plotH;
  const zeroY = y(0);
  const W = pitch * n;
  const H = top + plotH + bottomPad + 22;
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(width / 60))));
  const showValues = pitch >= (multi ? 56 : 38);
  const on = periods.find((p) => p.id === hi);
  const onI = on ? periods.indexOf(on) : -1;
  const rows: ReadoutRow[] = on
    ? [
        ...series.map((s) => ({
          label: s.label,
          value: on.values[s.id] != null ? format(on.values[s.id]!) : "—",
          pattern: s.print === "hatch" ? ("hatch" as const) : ("solid" as const),
        })),
        ...(multi && on.net != null ? [{ label: netLabel, value: format(on.net) }] : []),
        ...(on.provisional ? [{ label: "Status", value: "Provisional" }] : []),
      ]
    : [];
  return (
    <div ref={ref} className={k.wrap} onPointerLeave={() => setHi(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={label} className={k.svg}>
        <defs>
          <pattern id={`${uid}-h`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="4" height="4" className={k.paper} />
            <line x1="0" y1="0" x2="0" y2="4" className={k.hatchLine} />
          </pattern>
        </defs>
        {periods.map((p, i) => {
          const x0 = i * pitch + gap / 2;
          return (
            <g
              key={p.id}
              className={k.col}
              data-on={hi === p.id || undefined}
              tabIndex={0}
              aria-label={`${p.head}: ${series.map((s) => `${s.label} ${p.values[s.id] != null ? format(p.values[s.id]!) : "—"}`).join(", ")}`}
              onPointerEnter={() => setHi(p.id)}
              onFocus={() => setHi(p.id)}
              onBlur={() => setHi(null)}
            >
              <rect x={i * pitch} y={0} width={pitch} height={H} className={k.hit} />
              {series.map((s, si) => {
                const v = p.values[s.id];
                if (v == null) return null;
                const x = x0 + si * colW;
                const y1 = Math.min(y(v), zeroY);
                const h = Math.max(0.5, Math.abs(y(v) - zeroY));
                const neg = v < 0;
                const cls = multi ? (s.print === "hatch" ? k.hatch : k.solid) : neg ? k.open : k.solid;
                return (
                  <g key={s.id}>
                    <rect
                      x={x}
                      y={y1}
                      width={Math.max(1, colW - (multi ? 1 : 0))}
                      height={h}
                      className={cls}
                      fill={multi && s.print === "hatch" ? `url(#${uid}-h)` : undefined}
                      data-prov={p.provisional || undefined}
                    />
                    {!multi && (showValues || hi === p.id || i === n - 1) ? (
                      <text x={x + colW / 2} y={neg ? y(v) + 12 : y(v) - 5} textAnchor="middle" className={k.fig}>
                        {format(v)}
                      </text>
                    ) : null}
                  </g>
                );
              })}
              {multi && p.net != null ? (
                <g>
                  <line x1={x0 - 2} x2={x0 + pitch - gap + 2} y1={y(p.net)} y2={y(p.net)} className={k.net} />
                  {showValues || hi === p.id || i === n - 1 ? (
                    <text x={x0 + (pitch - gap) / 2} y={p.net < 0 ? Math.max(y(p.net), zeroY) + 12 : Math.min(y(p.net), zeroY) - 5} textAnchor="middle" className={k.figNet}>
                      {format(p.net)}
                    </text>
                  ) : null}
                </g>
              ) : null}
              {i % labelEvery === 0 || i === n - 1 ? (
                <text
                  x={i === n - 1 && n > 1 ? x0 + pitch - gap : x0 + (pitch - gap) / 2}
                  y={top + plotH + bottomPad + 14}
                  textAnchor={i === n - 1 && n > 1 ? "end" : "middle"}
                  className={k.lab}
                >
                  {p.label}
                </text>
              ) : null}
            </g>
          );
        })}
        <line x1={0} x2={W} y1={zeroY} y2={zeroY} className={k.zero} />
      </svg>
      {on ? (
        <ReadoutCard head={on.head} rows={rows} style={{ position: "absolute", top: 0, left: `min(${((onI + 1) / n) * 100}%, calc(100% - 15rem))` }} />
      ) : null}
      <ul className={k.key}>
        {multi ? (
          <>
            {series.map((s) => (
              <li key={s.id}>
                <i data-print={s.print} />
                {s.label}
              </li>
            ))}
            <li>
              <i data-print="rule" />
              {netLabel}
            </li>
          </>
        ) : (
          <>
            <li>
              <i data-print="solid" />
              {posLabel}
            </li>
            <li>
              <i data-print="open" />
              {negLabel}
            </li>
          </>
        )}
        {periods.some((p) => p.provisional) ? (
          <li>
            <i data-print="dotted" />
            Provisional
          </li>
        ) : null}
      </ul>
    </div>
  );
}
