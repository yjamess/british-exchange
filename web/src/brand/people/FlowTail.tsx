"use client";

/**
 * Every place, largest first — a long tail of thin columns under a flow map (lab study 03).
 * The ten largest print in solid ink, the rest in a lighter ink step; hover reads a place out.
 * Exact values sit in the RankBars panel below and on the Data view.
 */

import { useState } from "react";
import { ReadoutCard } from "../instrument/ReadoutCard";
import { useWidth } from "../useWidth";
import { fmtPeople } from "./migration-model";
import s from "./flowTail.module.css";

export function FlowTail({ rows, label, valueLabel }: { rows: { id: string; label: string; v: number }[]; label: string; valueLabel: string }) {
  const [ref, w] = useWidth<HTMLDivElement>(800);
  const [hover, setHover] = useState<number | null>(null);
  const H = 120;
  const max = rows[0]?.v || 1;
  const pitch = w / Math.max(1, rows.length);
  const bar = Math.max(0.6, pitch - (pitch > 3 ? 1 : 0));
  const on = hover == null ? null : rows[hover];
  return (
    <div ref={ref} className={s.root} onPointerLeave={() => setHover(null)}>
      <svg width={w} height={H + 16} role="img" aria-label={label}>
        {rows.map((r, i) => {
          const h = Math.max(1, (r.v / max) * H);
          return (
            <g key={r.id} onPointerEnter={() => setHover(i)}>
              <rect className={s.hit} x={i * pitch} y={0} width={pitch} height={H} />
              <rect className={i < 10 ? s.top : s.rest} data-on={hover === i || undefined} x={i * pitch} y={H - h} width={bar} height={h} />
            </g>
          );
        })}
        <line className={s.axis} x1={0} x2={w} y1={H + 0.5} y2={H + 0.5} />
        <text className={s.tick} x={0} y={H + 12}>{fmtPeople(max)}</text>
        <text className={s.tick} x={w} y={H + 12} textAnchor="end">{rows.length} places</text>
      </svg>
      {on ? <ReadoutCard head={on.label} rows={[{ label: valueLabel, value: fmtPeople(on.v) }]} style={{ top: 0, right: 0 }} /> : null}
    </div>
  );
}
