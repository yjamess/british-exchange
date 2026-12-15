"use client";

/**
 * Britain in 100 people (economy-anatomy lab study 03, owner-approved 2026-11-28).
 * Every figure is one in a hundred people aged 16 to 64, posed by what they do (people glyph
 * plates — symbols, never a quantity by size). Shares are rounded to whole people by largest
 * remainder so the crowd adds to exactly 100. Figures are grouped by status in a fixed order;
 * the key underneath carries each count. Replaces the SquareStacks panel on The British workforce.
 */

import type { CSSProperties } from "react";
import { PEOPLE_GLYPH_PLATES, type PeopleGlyphId } from "../Plate";
import { useWidth } from "../useWidth";
import h from "./peopleHundred.module.css";

export type PeoplePart = { id: string; label: string; v: number };

/** Workforce part id → people glyph. */
const GLYPH: Record<string, PeopleGlyphId> = {
  employed: "work",
  unemployed: "unemployed",
  students: "student",
  "long-term-sick": "longsick",
  "family-home": "family",
  retired: "retired",
  other: "other",
  inactive: "other",
};
const ORDER = ["employed", "unemployed", "students", "long-term-sick", "family-home", "retired", "other", "inactive"];

/** Largest-remainder rounding to a whole. */
export function apportion(parts: PeoplePart[], whole: number): Record<string, number> {
  const sum = parts.reduce((t, p) => t + p.v, 0) || 1;
  const raw = parts.map((p) => ({ id: p.id, x: (p.v / sum) * whole }));
  const out: Record<string, number> = Object.fromEntries(raw.map((r) => [r.id, Math.floor(r.x)]));
  let left = whole - Object.values(out).reduce((t, v) => t + v, 0);
  for (const r of [...raw].sort((p, q) => (q.x % 1) - (p.x % 1))) {
    if (left <= 0) break;
    out[r.id]! += 1;
    left -= 1;
  }
  return out;
}

function Figure({ id, size }: { id: PeopleGlyphId; size: number }) {
  const src = PEOPLE_GLYPH_PLATES[id].src;
  const style: CSSProperties = { width: size, height: size, maskImage: `url(${src})`, WebkitMaskImage: `url(${src})` };
  return <i aria-hidden="true" className={h.glyph} style={style} />;
}

export function PeopleHundred({ parts, label }: { parts: PeoplePart[]; label: string }) {
  const [ref, width] = useWidth<HTMLDivElement>(1000);
  const sorted = [...parts].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
  const counts = apportion(sorted, 100);
  const perRow = width < 640 ? 10 : 20;
  const size = Math.max(22, Math.min(60, Math.floor(width / perRow) - 4));
  const people = sorted.flatMap((p) => Array.from({ length: counts[p.id] ?? 0 }, (_, k) => ({ key: `${p.id}${k}`, glyph: GLYPH[p.id] ?? "other" })));
  return (
    <figure className={h.figure} aria-label={`${label}: ${sorted.map((p) => `${counts[p.id]} ${p.label}`).join(", ")}`}>
      <div ref={ref} className={h.crowd} style={{ gridTemplateColumns: `repeat(${perRow}, ${size}px)` }}>
        {people.map((p) => (
          <Figure key={p.key} id={p.glyph} size={size} />
        ))}
      </div>
      <ol className={h.key}>
        {sorted.map((p) => (
          <li key={p.id}>
            <Figure id={GLYPH[p.id] ?? "other"} size={28} />
            <span className={h.count}>{counts[p.id]}</span>
            <span className={h.name}>{p.label}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}
