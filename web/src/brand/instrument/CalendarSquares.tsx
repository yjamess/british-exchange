"use client";

/**
 * CalendarSquares — a calendar of amounts falling due: one column per period, the amount
 * counted out upwards in squares at one fixed scale (e.g. £10bn a square). Parts stack in
 * order and are told apart by print (solid / hatch / paper), never colour. A square is cut
 * at the exact value, so a column's last square may be part-height: the column reads true
 * without rounding. A period with nothing due keeps its slot on the axis.
 *
 * Motion: on the shared draw-on clock the columns count up from the baseline one after
 * another, left to right. Server render, print and reduced motion show the finished grid.
 * Inspection: pointer, touch or arrow keys move along the periods; the period gets an ink
 * outline and a ReadoutCard with exact values. Focus is a Signal ring.
 * Owner-approved form: Economy › Debt › Repayment calendar (2026-11-26, from the
 * housing-inspo calendar grid).
 */

import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ReadoutCard, type ReadoutRow } from "./ReadoutCard";
import { setOf, useDrawOn } from "./motion";
import { useWidth } from "../useWidth";
import s from "./calendarSquares.module.css";

export type CalendarPrint = "solid" | "hatch" | "paper";

export type CalendarColumn = {
  id: string;
  /** Axis label, e.g. "2030–31". Printed every `tickEvery` columns. */
  label: string;
  /** Readout heading, e.g. "Financial year 2030–31". */
  head: string;
  /** Parts in stacking order, bottom first. Values in the instrument unit. */
  parts: { id: string; v: number; print: CalendarPrint }[];
  /** Exact values for the readout; the instrument does not invent totals. */
  readout: ReadoutRow[];
};

const GAP = 2;
const MIN_SQ = 4;
const MAX_SQ = 20;
const AXIS_H = 22;

export function CalendarSquares({
  columns,
  per,
  unit,
  label,
  keyItems,
  tickEvery = 5,
  replayKey,
}: {
  columns: CalendarColumn[];
  /** Value of one square, in the parts' unit. */
  per: number;
  /** What one square is, e.g. "£10bn due". */
  unit: string;
  label: string;
  keyItems: { print: CalendarPrint; label: string }[];
  tickEvery?: number;
  replayKey?: string;
}) {
  const [wrapRef, width] = useWidth<HTMLDivElement>(960);
  const plotRef = useRef<HTMLDivElement>(null);
  const k = useDrawOn(plotRef, { ms: 2200, replayKey });
  const [hi, setHi] = useState<number | null>(null);
  const uid = useId().replace(/:/g, "");
  const hatchId = `cs-hatch-${uid}`;

  const n = columns.length;
  const pitch = n ? width / n : width;
  const sq = Math.max(MIN_SQ, Math.min(MAX_SQ, Math.floor(pitch - GAP)));
  const step = sq + GAP;

  const laid = useMemo(
    () =>
      columns.map((c) => {
        let at = 0;
        const parts = c.parts.map((p) => {
          const u = Math.max(0, p.v) / per;
          const seg = { ...p, from: at, to: at + u };
          at += u;
          return seg;
        });
        return { c, parts, units: at };
      }),
    [columns, per],
  );
  const maxUnits = Math.max(1, ...laid.map((l) => l.units));
  const rows = Math.ceil(maxUnits - 1e-9);
  const plotH = rows * step;
  const H = plotH + AXIS_H;

  const move = (e: KeyboardEvent) => {
    if (!n) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const d = e.key === "ArrowRight" ? 1 : -1;
      setHi((h) => Math.min(n - 1, Math.max(0, (h ?? (d > 0 ? -1 : n)) + d)));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setHi(e.key === "Home" ? 0 : n - 1);
    }
  };

  const colAt = (clientX: number) => {
    const el = plotRef.current;
    if (!el || !n) return null;
    const x = clientX - el.getBoundingClientRect().left;
    return Math.min(n - 1, Math.max(0, Math.floor(x / pitch)));
  };

  const on = hi != null ? laid[hi] : undefined;
  const cardRight = hi != null && hi * pitch > width / 2;

  return (
    <figure className={s.root}>
      <div ref={wrapRef} className={s.wrap}>
        <div
          ref={plotRef}
          className={s.plot}
          tabIndex={0}
          role="group"
          aria-label={`${label}. Arrow keys move between periods.`}
          onPointerMove={(e) => setHi(colAt(e.clientX))}
          onPointerDown={(e) => setHi(colAt(e.clientX))}
          onPointerLeave={() => setHi(null)}
          onFocus={() => setHi((h) => h ?? 0)}
          onBlur={() => setHi(null)}
          onKeyDown={move}
        >
          <svg width={width} height={H} viewBox={`0 0 ${width} ${H}`} className={s.svg} aria-hidden="true">
            <defs>
              <pattern id={hatchId} width="3.5" height="3.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="3.5" height="3.5" fill="var(--bo-paper)" />
                <line x1="0" y1="0" x2="0" y2="3.5" stroke="var(--bo-ink)" strokeWidth="1.3" />
              </pattern>
            </defs>
            <line x1={0} x2={width} y1={plotH + 0.5} y2={plotH + 0.5} className={s.base} />
            {laid.map((l, ci) => {
              const x = ci * pitch + (pitch - sq) / 2;
              const shown = l.units * setOf(k, ci, n);
              const cells = [];
              for (let i = 0; i < Math.ceil(l.units - 1e-9); i++) {
                for (const p of l.parts) {
                  const lo = Math.max(i, p.from);
                  const hi_ = Math.min(i + 1, p.to, shown);
                  if (hi_ - lo <= 1e-6) continue;
                  // Slot i sits i steps above the baseline; within it, fill from the bottom.
                  const slotBottom = plotH - i * step;
                  const y0 = slotBottom - (lo - i) * sq;
                  const y1 = slotBottom - (hi_ - i) * sq;
                  cells.push(
                    <rect
                      key={`${i}-${p.id}`}
                      x={x}
                      y={y1}
                      width={sq}
                      height={y0 - y1}
                      className={s[p.print]}
                      style={p.print === "hatch" ? { fill: `url(#${hatchId})` } : undefined}
                    />,
                  );
                }
              }
              const tick = ci % tickEvery === 0;
              return (
                <g key={l.c.id}>
                  {cells}
                  {tick ? (
                    <>
                      <line x1={ci * pitch + pitch / 2} x2={ci * pitch + pitch / 2} y1={plotH} y2={plotH + 4} className={s.base} />
                      <text x={ci * pitch + pitch / 2} y={plotH + 16} className={s.tick} textAnchor={ci === 0 ? "start" : "middle"}>
                        {l.c.label}
                      </text>
                    </>
                  ) : null}
                </g>
              );
            })}
            {on && hi != null ? (
              <rect
                x={hi * pitch + (pitch - sq) / 2 - 2.5}
                y={plotH - Math.max(1, Math.ceil(on.units - 1e-9)) * step - 0.5}
                width={sq + 5}
                height={Math.max(1, Math.ceil(on.units - 1e-9)) * step + 3}
                className={s.outline}
              />
            ) : null}
          </svg>
          {on ? (
            <ReadoutCard
              head={on.c.head}
              rows={on.c.readout}
              style={cardRight ? { top: 0, left: 0 } : { top: 0, right: 0 }}
            />
          ) : null}
        </div>
      </div>
      <ul className={s.key} aria-label="Key">
        {keyItems.map((p) => (
          <li key={`${p.print}-${p.label}`}>
            <i data-print={p.print} aria-hidden="true" />
            {p.label}
          </li>
        ))}
        <li className={s.unit}>One square = {unit}</li>
      </ul>
      <table className={s.vh} aria-label={label}>
        <tbody>
          {columns.map((c) => (
            <tr key={c.id}>
              <th scope="row">{c.head}</th>
              {c.readout.map((r, i) => (
                <td key={i}>
                  {r.label}: {r.value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
