"use client";

/**
 * SquareStacks — part to whole in one hundred squares. The whole prints first as a 10 × 10
 * waffle in reading order, then each part lifts out and restacks into its own column,
 * ranked, with its share of 100 and its published total underneath.
 * One ink: parts alternate solid / hatch / paper / stipple (the ReadoutCard patterns).
 * Runs on the shared draw-on clock; server render, print and reduced motion show the
 * finished columns. Inspection uses ReadoutCard; focus is a Signal ring.
 * Owner-approved from /design-lab/economy-counted tiles 02, 03 and 08 (2026-11-26).
 */

import { useId, useMemo, useRef, useState } from "react";
import { ReadoutCard, type ReadoutRow } from "./ReadoutCard";
import { easeInOut, useDrawOn } from "./motion";
import { useWidth } from "../useWidth";
import s from "./squareStacks.module.css";

export type StackPrint = "solid" | "hatch" | "paper" | "stipple";
export type StackPart = {
  id: string;
  label: string;
  /** Published value of the part (sets the squares; the instrument shares out 100). */
  v: number;
  /** Published total under the column, e.g. "£386.5bn". */
  value: string;
  /** Readout rows for this part (exact values only). */
  readout: ReadoutRow[];
};

const PRINTS: StackPrint[] = ["solid", "hatch", "paper", "stipple"];
const GAP = 2;
const MAX_ROWS = 25;
/** Clock shares: waffle prints in, holds with its labels so they can be read, then restacks. */
const PRINT_END = 0.22;
const MOVE_START = 0.55;
const DRAW_MS = 4600;
/** Waffle labels: leader run, label column, row pitch (px). */
const LEAD = 34;
const ROW_PITCH = 17;

/** Whole squares that add to exactly `total` (largest remainder). */
export function shareOut(values: number[], total = 100): number[] {
  const sum = values.reduce((a, b) => a + Math.max(0, b), 0);
  if (!sum) return values.map(() => 0);
  const raw = values.map((v) => (Math.max(0, v) / sum) * total);
  const out = raw.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  raw
    .map((r, i) => [r - Math.floor(r), i] as const)
    .sort((a, b) => b[0] - a[0])
    .forEach(([, i]) => {
      if (left > 0) {
        out[i]!++;
        left--;
      }
    });
  return out;
}

export function SquareStacks({
  parts,
  label,
  head,
  unit,
  replayKey,
}: {
  /** Parts in rank order, largest first. */
  parts: StackPart[];
  label: string;
  /** Readout heading, e.g. the period. */
  head: string;
  /** What one square is, e.g. "£1 of every £100". */
  unit: string;
  replayKey?: string;
}) {
  const [wrapRef, width] = useWidth<HTMLDivElement>(960);
  const plotRef = useRef<HTMLDivElement>(null);
  const k = useDrawOn(plotRef, { ms: DRAW_MS, replayKey });
  const [hi, setHi] = useState<number | null>(null);
  const uid = useId().replace(/:/g, "");

  const counts = useMemo(() => shareOut(parts.map((p) => p.v)), [parts]);
  const narrow = width < 600;
  const n = Math.max(1, parts.length);
  const colW = width / n;
  // Columns too narrow for a name (many parts) number their labels and list the names below,
  // as on phones, instead of breaking words mid-way.
  const listed = narrow || colW < 96;
  const most = Math.max(1, ...counts);
  const across = Math.min(8, Math.max(2, Math.ceil(most / MAX_ROWS)));
  const sq = Math.max(5, Math.min(14, Math.floor((colW - (narrow ? 4 : 14)) / across) - GAP));
  const P = sq + GAP;
  const rows = Math.max(10, Math.ceil(most / across));
  // Tall enough for every waffle label on its leader, so none climbs over the stage title.
  const named = counts.filter((c) => c > 0).length;
  const H = Math.max(rows * P, named * ROW_PITCH + 14);

  // The waffle and its label column sit centred together in the stage.
  const labelW = narrow ? 150 : 280;
  const wx0 = Math.max(0, (width - (10 * P + LEAD + labelW)) / 2);
  const wTop = H - 10 * P;

  // Every square knows its waffle seat and its column seat.
  const cells = useMemo(() => {
    const out: { part: number; print: StackPrint; wx: number; wy: number; sx: number; sy: number }[] = [];
    let j = 0;
    counts.forEach((c, i) => {
      for (let m = 0; m < c; m++, j++) {
        out.push({
          part: i,
          print: PRINTS[i % PRINTS.length]!,
          wx: wx0 + (j % 10) * P,
          wy: H - 10 * P + Math.floor(j / 10) * P,
          sx: i * colW + (m % across) * P,
          sy: H - (Math.floor(m / across) + 1) * P,
        });
      }
    });
    return out;
  }, [counts, P, H, colW, across, wx0]);

  // Waffle labels (as the lab): figure and name on a leader from each block, spaced so none collide.
  const marks = useMemo(() => {
    let at = 0;
    const out = counts.flatMap((c, i) => {
      if (c <= 0) return [];
      const a = at;
      at += c;
      const mid = (Math.floor(a / 10) + Math.floor((at - 1) / 10) + 1) / 2;
      return [{ i, last: at, anchor: wTop + mid * P - GAP / 2, y: 0 }];
    });
    out.forEach((m, j) => (m.y = Math.max(m.anchor, j ? out[j - 1]!.y + ROW_PITCH : 10)));
    for (let j = out.length - 1; j >= 0; j--) {
      out[j]!.y = Math.min(out[j]!.y, j === out.length - 1 ? H - 4 : out[j + 1]!.y - ROW_PITCH);
    }
    return out;
  }, [counts, wTop, P, H]);

  const done = k >= 1;
  const printed = Math.min(1, k / PRINT_END);
  const move = Math.max(0, (k - MOVE_START) / (1 - MOVE_START));
  const on = hi != null ? parts[hi] : undefined;
  const box = (i: number) => {
    const c = counts[i] ?? 0;
    const h = Math.ceil(c / across) * P;
    return { x: i * colW - 3, y: H - h - 3, w: Math.min(c, across) * P - GAP + 6, h: h - GAP + 6 };
  };

  return (
    <figure className={s.root} aria-label={label}>
      <div ref={wrapRef} className={s.wrap}>
        <div ref={plotRef} className={s.plot} onPointerLeave={() => setHi(null)}>
          <svg width={width} height={H} viewBox={`0 0 ${width} ${H}`} className={s.svg} aria-hidden="true">
            <defs>
              <pattern id={`${uid}-hatch`} width="3.5" height="3.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="3.5" height="3.5" fill="var(--bo-paper)" />
                <line x1="0" y1="0" x2="0" y2="3.5" stroke="var(--bo-ink)" strokeWidth="1.3" />
              </pattern>
              <pattern id={`${uid}-stipple`} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="3" height="3" fill="var(--bo-paper)" />
                <rect x="0.6" y="0.6" width="1.5" height="1.5" fill="var(--bo-ink)" />
              </pattern>
            </defs>
            {cells.map((c, j) => {
              if (!done && j / cells.length >= printed) return null;
              // Squares leave the waffle in reading order, each easing to its column seat.
              const t = done ? 1 : easeInOut(Math.min(1, Math.max(0, (move - (j / cells.length) * 0.5) / 0.5)));
              return (
                <rect
                  key={j}
                  x={c.wx + (c.sx - c.wx) * t}
                  y={c.wy + (c.sy - c.wy) * t}
                  width={sq}
                  height={sq}
                  className={s[c.print]}
                  style={c.print === "hatch" || c.print === "stipple" ? { fill: `url(#${uid}-${c.print})` } : undefined}
                />
              );
            })}
            {!done && k < MOVE_START &&
              marks.map((m) => {
                if (m.last > printed * cells.length + 1e-6) return null;
                const gx = wx0 + 10 * P - GAP;
                const lx = gx + LEAD;
                return (
                  <g key={parts[m.i]!.id}>
                    <polyline
                      points={`${gx + 4},${m.anchor} ${gx + 14},${m.anchor} ${lx - 8},${m.y - 4} ${lx - 3},${m.y - 4}`}
                      className={s.leader}
                    />
                    <text x={lx} y={m.y} className={s.wFig}>{counts[m.i]}</text>
                    <text x={lx + 30} y={m.y - 0.5} className={s.wName}>{parts[m.i]!.label}</text>
                  </g>
                );
              })}
            {done && hi != null && (counts[hi] ?? 0) > 0 && (() => {
              const b = box(hi);
              return <rect x={b.x} y={b.y} width={b.w} height={b.h} className={s.outline} />;
            })()}
            {done &&
              parts.map((p, i) => (
                <rect
                  key={p.id}
                  x={i * colW}
                  y={0}
                  width={colW}
                  height={H}
                  className={s.hit}
                  onPointerEnter={() => setHi(i)}
                />
              ))}
          </svg>
          {on && done && (
            <ReadoutCard
              head={`${on.label} – ${head}`}
              rows={on.readout}
              style={hi! < n / 2 ? { top: 0, right: 0 } : { top: 0, left: 0 }}
            />
          )}
        </div>
        <ol className={s.labels} style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }} data-done={done || k >= MOVE_START || undefined}>
          {parts.map((p, i) => (
            <li
              key={p.id}
              tabIndex={0}
              data-on={hi === i || undefined}
              aria-label={`${p.label}: ${counts[i]} of 100 – ${p.value}`}
              onPointerEnter={() => setHi(i)}
              onFocus={() => setHi(i)}
              onBlur={() => setHi((h) => (h === i ? null : h))}
            >
              <b className={s.fig}>{counts[i]}</b>
              {listed ? <span className={s.no}>{i + 1}</span> : <span className={s.name}>{p.label}</span>}
              {!listed && <span className={s.value}>{p.value}</span>}
            </li>
          ))}
        </ol>
      </div>
      {listed && (
        <ol className={s.list} data-wide={!narrow || undefined}>
          {parts.map((p, i) => (
            <li key={p.id}>
              <span className={s.no}>{i + 1}</span>
              <span className={s.name}>{p.label}</span>
              <span className={s.value}>{counts[i]} – {p.value}</span>
            </li>
          ))}
        </ol>
      )}
      <p className={s.unit}>One square = {unit}</p>
    </figure>
  );
}
