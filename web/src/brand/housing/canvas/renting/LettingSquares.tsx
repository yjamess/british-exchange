"use client";

/**
 * Renting › Social rent: each year's new lettings counted out in squares (one square = a fixed
 * number of lettings), stacked from the baseline in the order of the breakdown. One ink:
 * solid / hatch / open. Draws on with the shared clock (columns set one after another);
 * inspection uses ReadoutCard; the chosen year is an ink rule under its column.
 *
 * Affordable rent uses hatch (not stipple): at the square sizes this chart draws, a stipple
 * pattern collapses to empty paper frames and reads as “missing”, not as a second print.
 */

import { useId, useMemo, useRef, useState } from "react";
import { fmt } from "../../../data";
import { ReadoutCard, type ReadoutRow } from "../../../instrument/ReadoutCard";
import { setOf, useDrawOn } from "../../../instrument/motion";
import { useWidth } from "../../../useWidth";
import s from "./lettingSquares.module.css";

export type SquarePrint = "solid" | "hatch" | "paper";
export type SquarePart = { id: string; label: string; print: SquarePrint };
export type SquareYear = { t: number; total: number; v: Record<string, number> };

const ACROSS = 4;
const GAP = 2;
const AXIS = 28;
/** Below this, a hatch print collapses into the stroke — same rule as map field marks. */
const MIN_SQ = 6;

export function LettingSquares({
  years,
  parts,
  per,
  label,
  period,
}: {
  years: SquareYear[];
  /** Bottom-up order; each part rounds to whole squares on its own. */
  parts: SquarePart[];
  per: number;
  label: string;
  period: (t: number) => string;
}) {
  const [wrapRef, width] = useWidth<HTMLDivElement>(720);
  const plotRef = useRef<SVGSVGElement>(null);
  const k = useDrawOn(plotRef);
  const [hi, setHi] = useState<number | null>(null);
  const uid = useId().replace(/:/g, "");
  const hatchId = `ls-hatch-${uid}`;

  const cols = useMemo(
    () => years.map((y) => parts.flatMap((p) => Array<SquarePrint>(Math.round((y.v[p.id] ?? 0) / per)).fill(p.print))),
    [years, parts, per],
  );
  const step = width / Math.max(1, years.length);
  const sq = Math.max(MIN_SQ, Math.min(14, Math.floor((step * 0.78 - (ACROSS - 1) * GAP) / ACROSS)));
  const colW = ACROSS * sq + (ACROSS - 1) * GAP;
  const tallest = Math.max(1, ...cols.map((c) => Math.ceil(c.length / ACROSS)));
  const H = tallest * (sq + GAP);
  const labelEvery = years.length > 12 ? 3 : 1;

  const y = hi != null ? years[hi] : undefined;
  const rows: ReadoutRow[] = y
    ? [
        ...[...parts].reverse().map((p) => ({ id: p.id, label: p.label, value: fmt.count(y.v[p.id] ?? 0), pattern: p.print })),
        { id: "total", label: "All new lettings", value: fmt.count(y.total) },
      ]
    : [];
  // Card sits beside the column, on whichever side has room.
  const cardStyle =
    hi == null
      ? undefined
      : hi < years.length / 2
        ? { top: 0, left: (hi + 1) * step }
        : { top: 0, right: width - hi * step };

  return (
    <figure className={s.root}>
      <div ref={wrapRef} className={s.plot} onPointerLeave={() => setHi(null)}>
        <svg
          ref={plotRef}
          width={width}
          height={H + AXIS}
          viewBox={`0 0 ${width} ${H + AXIS}`}
          className={s.svg}
          role="img"
          aria-label={label}
        >
          <defs>
            <pattern
              id={hatchId}
              width="3.5"
              height="3.5"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="3.5" height="3.5" fill="var(--bo-paper)" />
              <line x1="0" y1="0" x2="0" y2="3.5" stroke="var(--bo-ink)" strokeWidth="1.3" />
            </pattern>
          </defs>
          {cols.map((cells, ci) => {
            const shown = Math.round(cells.length * setOf(k, ci, cols.length));
            const x0 = ci * step + (step - colW) / 2;
            const on = ci === hi;
            return (
              <g
                key={years[ci]!.t}
                className={s.col}
                tabIndex={0}
                role="button"
                aria-label={`${period(years[ci]!.t)}: ${fmt.count(years[ci]!.total)} new lettings`}
                onPointerEnter={() => setHi(ci)}
                onFocus={() => setHi(ci)}
                onBlur={() => setHi((h) => (h === ci ? null : h))}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                    e.preventDefault();
                    const next = Math.max(0, Math.min(cols.length - 1, ci + (e.key === "ArrowRight" ? 1 : -1)));
                    ((e.currentTarget.parentNode as SVGElement).children[next + 1] as SVGGElement | undefined)?.focus();
                  }
                }}
              >
                <rect x={ci * step} y={0} width={step} height={H + AXIS} className={s.hit} />
                {cells.slice(0, shown).map((print, i) => (
                  <rect
                    key={i}
                    x={x0 + (i % ACROSS) * (sq + GAP)}
                    y={H - (Math.floor(i / ACROSS) + 1) * (sq + GAP) + GAP}
                    width={sq}
                    height={sq}
                    className={s[print]}
                    style={print === "hatch" ? { fill: `url(#${hatchId})` } : undefined}
                  />
                ))}
                {on && <line x1={x0} x2={x0 + colW} y1={H + 4} y2={H + 4} className={s.rule} />}
                {(ci % labelEvery === 0 || ci === cols.length - 1) && (
                  <text x={x0 + colW / 2} y={H + AXIS - 6} className={on ? s.tickOn : s.tick}>
                    {period(years[ci]!.t)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        {y && <ReadoutCard head={period(y.t)} rows={rows} style={cardStyle} />}
      </div>
      <ul className={s.key} aria-label="Key">
        {parts.map((p) => (
          <li key={p.id}>
            <i data-print={p.print} aria-hidden="true" />
            {p.label}
          </li>
        ))}
        <li className={s.unit}>One square = {fmt.count(per)} new lettings</li>
      </ul>
    </figure>
  );
}
