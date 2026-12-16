"use client";

/**
 * Labelled columns — the owner's preferred bar form (2026-11-28, from study 08's share strip):
 * solid ink columns on a baseline, the value printed above each column in condensed figures,
 * period labels under the axis, provisional periods in 45° pen hatch (column grammar).
 * When columns get too narrow for every value, only the selected / latest values print and the
 * rest show in the ReadoutCard on hover. Shared instrument (economy-anatomy lab, owner-approved 2026-11-28).
 */

import { useId, useState } from "react";
import { ReadoutCard } from "./ReadoutCard";
import { useWidth } from "@/brand/useWidth";
import k from "./labelledColumns.module.css";
import st from "./stepRows.module.css";

export type Column = {
  id: string;
  /** Axis label (short, e.g. "2005" or "Q3 25"). */
  label: string;
  v: number;
  provisional?: boolean;
  /** Readout heading (long period name). */
  head?: string;
  /**
   * A published part of the column, drawn solid from the baseline; the rest of the column is
   * hatched above it (the StepRows solid/hatch pair). Needs `partKey` to name the two marks.
   */
  part?: number;
};

export function LabelledColumns({
  columns,
  format,
  label,
  height = 160,
  selected,
  onSelect,
  readoutLabel,
  minPitch = 12,
  partKey,
  partMark = true,
  readoutAlways = false,
}: {
  columns: Column[];
  /** Value printed above a column and in the readout. */
  format: (v: number) => string;
  label: string;
  height?: number;
  selected?: string | null;
  onSelect?: (id: string) => void;
  readoutLabel: string;
  minPitch?: number;
  /** Words for the solid part and the hatched rest, printed as a key under the columns. */
  partKey?: { part: string; rest: string };
  /** Draw the solid/hatch split when `part` is set (default on). Off = solid columns, part only for readout. */
  partMark?: boolean;
  /** Show the readout on hover even when every value already prints above the columns. */
  readoutAlways?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const [hi, setHi] = useState<string | null>(null);
  const [ref, width] = useWidth<HTMLDivElement>(900);
  const n = Math.max(columns.length, 1);
  const pitch = Math.max(minPitch, width / n);
  const gap = Math.max(1, Math.min(6, pitch * 0.18));
  const colW = pitch - gap;
  const max = Math.max(...columns.map((c) => c.v), 0) || 1;
  const top = 18; // room for the value above the tallest column
  const plotH = height;
  const base = top + plotH;
  const sy = (v: number) => (Math.max(0, v) / max) * plotH;
  const W = pitch * n;
  // Print every value when there is room for it; otherwise selected + last only.
  const allValues = pitch >= 34;
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(width / 64))));
  const on = columns.find((c) => c.id === hi);
  const onIndex = on ? columns.indexOf(on) : -1;
  return (
    <div ref={ref} className={k.wrap} onPointerLeave={() => setHi(null)}>
      <svg viewBox={`0 0 ${W} ${base + 22}`} width="100%" role="img" aria-label={label} className={k.svg}>
        <defs>
          <pattern id={`${uid}-h`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="4" height="4" className={k.paper} />
            <line x1="0" y1="0" x2="0" y2="4" className={k.hatch} />
          </pattern>
        </defs>
        <line x1={0} x2={W} y1={base} y2={base} className={k.axis} />
        {columns.map((c, i) => {
          const h = sy(c.v);
          const x = i * pitch + gap / 2;
          const isSel = selected === c.id;
          const isLast = i === n - 1;
          const showValue = allValues || isSel || isLast || hi === c.id;
          return (
            <g
              key={c.id}
              className={k.col}
              data-sel={isSel || undefined}
              data-on={hi === c.id || undefined}
              tabIndex={0}
              role={onSelect ? "button" : undefined}
              aria-label={`${c.head ?? c.label}: ${format(c.v)}${c.provisional ? ", provisional" : ""}`}
              onPointerEnter={() => setHi(c.id)}
              onFocus={() => setHi(c.id)}
              onBlur={() => setHi(null)}
              onClick={onSelect ? () => onSelect(c.id) : undefined}
              onKeyDown={onSelect ? (e) => (e.key === "Enter" || e.key === " ") && onSelect(c.id) : undefined}
            >
              <rect x={i * pitch} y={0} width={pitch} height={base + 22} className={k.hit} />
              {c.part != null && partMark && !c.provisional ? (
                <>
                  <rect x={x} y={base - h} width={colW} height={h} fill={`url(#${uid}-h)`} className={k.prov} />
                  <rect x={x} y={base - sy(Math.min(c.part, c.v))} width={colW} height={sy(Math.min(c.part, c.v))} className={k.solid} />
                </>
              ) : (
                <rect
                  x={x}
                  y={base - h}
                  width={colW}
                  height={h}
                  fill={c.provisional ? `url(#${uid}-h)` : undefined}
                  className={c.provisional ? k.prov : k.solid}
                />
              )}
              {showValue ? (
                <text x={x + colW / 2} y={base - h - 5} textAnchor="middle" className={isSel ? k.figOn : k.fig}>
                  {format(c.v)}
                </text>
              ) : null}
              {i % labelEvery === 0 || isLast || isSel ? (() => {
                // Centre under the column when the label fits; only pull to the plot edge when
                // a middle anchor would clip (dense year strips). Wide category columns stay centred.
                const tw = c.label.length * 6.6 + 8;
                const fits = tw <= pitch - 4;
                const atStart = !fits && i === 0 && n > 1;
                const atEnd = !fits && isLast && n > 1;
                const anchor = atStart ? "start" : atEnd ? "end" : "middle";
                const lx = atStart ? x : atEnd ? x + colW : x + colW / 2;
                const bx = atStart ? lx - 4 : atEnd ? lx - tw + 4 : lx - tw / 2;
                return (
                  <g>
                    {isSel ? <rect x={bx} y={base + 4} width={tw} height={15} className={k.solid} /> : null}
                    <text x={lx} y={base + 15} textAnchor={anchor} className={isSel ? k.labOn : k.lab}>
                      {c.label}
                    </text>
                  </g>
                );
              })() : null}
            </g>
          );
        })}
      </svg>
      {partKey && partMark ? (
        <p className={st.key}>
          <span>
            <i aria-hidden="true" />
            {partKey.part}
          </span>
          <span>
            <i aria-hidden="true" data-step="" />
            {partKey.rest}
          </span>
        </p>
      ) : null}
      {on && (readoutAlways || !allValues || (partKey && on.part != null)) ? (
        <ReadoutCard
          head={on.head ?? on.label}
          rows={[
            { label: readoutLabel, value: `${format(on.v)}${on.provisional ? " – provisional" : ""}` },
            ...(partKey && on.part != null
              ? [
                  { label: partKey.part, value: format(on.part) },
                  { label: partKey.rest, value: format(Math.max(0, on.v - on.part)) },
                ]
              : []),
          ]}
          style={{ position: "absolute", top: 0, left: `min(${((onIndex + 1) / n) * 100}%, calc(100% - 14rem))` }}
        />
      ) : null}
    </div>
  );
}
