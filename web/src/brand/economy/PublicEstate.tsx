"use client";

/**
 * The public estate — spending by function of government as a squarified treemap
 * (Bruls, Huizing & van Wijk 2000). Each function's ground is its share of the year's spending;
 * every tile carries a halftone specimen plate (illustrative, never a quantity) and a paper tab with a
 * short public name and the figure (plus the share when there is room). Narrow tiles stack the tab.
 *
 * Owner-approved from the economy-anatomy lab, study 09 (2026-11-28). The one custom instrument on
 * Spending › Where spending goes. Tiles keep a fixed order (largest first in the chosen year) and
 * tween when the year or measure changes; reduced motion jumps. Hover / focus → ink tab + ReadoutCard.
 */

import type { CSSProperties } from "react";
import { useState } from "react";
import { SPENDING_PLATES, WORK_PLATES } from "../Plate";
import { ReadoutCard, type ReadoutRow } from "../instrument/ReadoutCard";
import { useWidth } from "../useWidth";
import e from "./publicEstate.module.css";

type Rect = { x: number; y: number; w: number; h: number };

/** Squarified layout over values already sorted high → low. */
export function squarify(values: number[], box: Rect): Rect[] {
  const total = values.reduce((t, v) => t + Math.max(0, v), 0);
  if (!total) return values.map(() => ({ x: box.x, y: box.y, w: 0, h: 0 }));
  const scale = (box.w * box.h) / total;
  const areas = values.map((v) => Math.max(0, v) * scale);
  const out: Rect[] = [];
  let free = { ...box };
  let i = 0;
  const worst = (row: number[], side: number) => {
    const sum = row.reduce((t, v) => t + v, 0);
    const mx = Math.max(...row);
    const mn = Math.max(1e-9, Math.min(...row));
    return Math.max((side * side * mx) / (sum * sum), (sum * sum) / (side * side * mn));
  };
  while (i < areas.length) {
    const side = Math.min(free.w, free.h);
    const row = [areas[i]!];
    let j = i + 1;
    while (j < areas.length && worst([...row, areas[j]!], side) <= worst(row, side)) {
      row.push(areas[j]!);
      j++;
    }
    const sum = row.reduce((t, v) => t + v, 0);
    if (free.w >= free.h) {
      const w = sum / free.h;
      let y = free.y;
      for (const ar of row) {
        const h = ar / w;
        out.push({ x: free.x, y, w, h });
        y += h;
      }
      free = { x: free.x + w, y: free.y, w: free.w - w, h: free.h };
    } else {
      const h = sum / free.w;
      let x = free.x;
      for (const ar of row) {
        const w = ar / h;
        out.push({ x, y: free.y, w, h });
        x += w;
      }
      free = { x: free.x, y: free.y + h, w: free.w, h: free.h - h };
    }
    i = j;
  }
  return out;
}

/** COFOG division (01–10) from a Treasury (`cofog-07-…`) or ONS (`esa-gf07-…`) series id. */
function division(id: string): string | null {
  return id.match(/(?:cofog-|gf)(\d{2})/)?.[1] ?? null;
}

/** One matched set (finance-holders.py, no registration crosses); work plates only until each is drawn. */
const SP = SPENDING_PLATES as Record<string, { src: string } | undefined>;
const PLATE_BY_DIVISION: Record<string, string> = {
  "01": SP.general?.src ?? WORK_PLATES.N.src,
  "02": SP.defence?.src ?? WORK_PLATES.O.src,
  "03": SP.order?.src ?? WORK_PLATES.L.src,
  "04": SP.economic?.src ?? WORK_PLATES.H.src,
  "05": SP.environment?.src ?? WORK_PLATES.E.src,
  "06": SP.housing?.src ?? "/brand/plates/d-terraced.png",
  "07": SP.health?.src ?? WORK_PLATES.Q.src,
  "08": SP.recreation?.src ?? WORK_PLATES.R.src,
  "09": SP.education?.src ?? WORK_PLATES.P.src,
  "10": SPENDING_PLATES.social.src,
};

/** Short public names for the tabs; the full function name stays in the readout and accessible label. */
const SHORT_BY_DIVISION: Record<string, string> = {
  "01": "Running government",
  "02": "Defence",
  "03": "Police and courts",
  "04": "Economy and transport",
  "05": "Environment",
  "06": "Housing",
  "07": "Health",
  "08": "Recreation and culture",
  "09": "Education",
  "10": "Social protection",
};

export type EstatePart = { id: string; label: string; v: number; value: string; readout: ReadoutRow[] };

export function PublicEstate({ parts, label, head }: { parts: EstatePart[]; label: string; head: string }) {
  const [hi, setHi] = useState<string | null>(null);
  const [ref, width] = useWidth<HTMLDivElement>(1100);
  const total = parts.reduce((t, p) => t + Math.max(0, p.v), 0) || 1;
  const sorted = [...parts].sort((a, b) => b.v - a.v);
  const H = Math.max(360, Math.round(Math.min(width, 1320) * 0.62));
  const rects = squarify(
    sorted.map((p) => p.v),
    { x: 0, y: 0, w: width, h: H },
  );
  const onI = hi ? sorted.findIndex((p) => p.id === hi) : -1;
  const on = onI >= 0 ? sorted[onI] : null;
  const onRect = onI >= 0 ? rects[onI] : null;
  return (
    <div ref={ref} className={e.estate} style={{ height: H }} role="group" aria-label={label} onPointerLeave={() => setHi(null)}>
      {sorted.map((p, i) => {
        const r = rects[i]!;
        const div = division(p.id);
        const plate = div ? PLATE_BY_DIVISION[div] : undefined;
        const share = (Math.max(0, p.v) / total) * 100;
        // Every tile carries its plate and its tab. Short or small tiles get a one-line tab; a very
        // narrow tile sets its tab vertically. The plate fills whatever the tab leaves.
        const upright = r.w < 80 && r.h > r.w * 1.4;
        const row = !upright && r.h < 84;
        const compact = !upright && !row && (r.h < 150 || r.w < 170);
        const tabH = compact ? (r.w < 120 ? 64 : 46) : 62;
        const plateBox: CSSProperties = upright
          ? { left: 4, right: 4, bottom: 4, height: Math.max(0, Math.min(r.w - 8, r.h * 0.35)) }
          : row
            ? { right: 6, top: 6, bottom: 6, width: Math.max(0, Math.min(r.h - 12, r.w * 0.35)) }
            : { left: 8, right: 8, top: tabH + 8, bottom: 6 };
        const short = (div && SHORT_BY_DIVISION[div]) || p.label;
        return (
          <div
            key={p.id}
            className={e.tile}
            data-on={hi === p.id || undefined}
            tabIndex={0}
            aria-label={`${p.label}: ${p.value} – ${share.toFixed(1)}% – ${head}`}
            onPointerEnter={() => setHi(p.id)}
            onFocus={() => setHi(p.id)}
            onBlur={() => setHi(null)}
            style={{ transform: `translate(${r.x}px, ${r.y}px)`, width: r.w, height: r.h } as CSSProperties}
          >
            {plate ? (
              <i className={e.plate} style={{ ...plateBox, maskImage: `url(${plate})`, WebkitMaskImage: `url(${plate})` }} aria-hidden="true" />
            ) : null}
            <span className={e.tab} data-layout={upright ? "upright" : row ? "row" : compact ? "compact" : undefined}>
              {/* The two smallest layouts can't hold a whole name: plate + figure, name in the readout. */}
              {upright || row ? null : <span className={e.name}>{short}</span>}
              <span className={e.fig}>{p.value}</span>
              {upright || compact || row ? null : <span className={e.share}>{share.toFixed(0)}%</span>}
            </span>
          </div>
        );
      })}
      {on && onRect ? (
        <ReadoutCard
          head={`${on.label} – ${head}`}
          rows={[...on.readout, { label: "Share of the functions shown", value: `${((Math.max(0, on.v) / total) * 100).toFixed(1)}%` }]}
          style={{ left: Math.max(0, Math.min(onRect.x + 8, width - 240)), top: Math.min(onRect.y + onRect.h - 4, H - 90) }}
        />
      ) : null}
    </div>
  );
}
