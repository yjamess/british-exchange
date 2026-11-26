"use client";

import { useState } from "react";
import { ReadoutCard, type ReadoutRow } from "./ReadoutCard";
import s from "./glyphRows.module.css";

/**
 * Glyph rows (Isotype) — one row per period or category; each glyph is a fixed quantity, repeated,
 * never stretched, so a row is read by counting. Glyphs are plate masks printed in the one ink
 * (ENERGY_GLYPH_PLATES and any future set). A fractional count ends in a cropped glyph, so small
 * values still show; the exact value can sit at the row end and in the readout.
 */
export type GlyphKey = { id: string; label: string; src: string };
export type GlyphRow = {
  key: string;
  label: string;
  /** Glyphs per key id (may be fractional), drawn in key order. */
  counts: Record<string, number>;
  /** Exact value printed at the end of the row. */
  value?: string;
  /** Exact figures for the readout. */
  detail?: ReadoutRow[];
};

function Mark({ src, size, part = 1 }: { src: string; size: number; part?: number }) {
  return (
    <i aria-hidden="true" className={s.cell} style={{ width: size * part, height: size }}>
      <i className={s.glyph} style={{ width: size, height: size, maskImage: `url(${src})`, WebkitMaskImage: `url(${src})` }} />
    </i>
  );
}

function Run({ glyphs, counts, size }: { glyphs: GlyphKey[]; counts: Record<string, number>; size: number }) {
  return (
    <>
      {glyphs.flatMap((g) => {
        const n = Math.max(0, counts[g.id] ?? 0);
        const whole = Math.floor(n + 1e-9);
        const part = n - whole;
        const marks = Array.from({ length: whole }, (_, k) => <Mark key={`${g.id}${k}`} src={g.src} size={size} />);
        if (part >= 0.05) marks.push(<Mark key={`${g.id}p`} src={g.src} size={size} part={part} />);
        return marks;
      })}
    </>
  );
}

export function GlyphRows({ label, rows, glyphs, unit, size = 34, labels = "period" }: {
  label: string;
  rows: GlyphRow[];
  glyphs: GlyphKey[];
  /** Key line for one glyph, e.g. "Each machine – 1 GW". */
  unit: string;
  size?: number;
  /** `period` prints row labels as figures (years); `name` as row names (technologies, places). */
  labels?: "period" | "name";
}) {
  const [on, setOn] = useState<string | null>(null);
  const used = glyphs.filter((g) => rows.some((r) => (r.counts[g.id] ?? 0) > 0));
  const active = rows.find((r) => r.key === on);
  const hasValue = rows.some((r) => r.value);
  return (
    <figure className={s.figure} aria-label={label}>
      <div className={s.rows}>
        {rows.map((r) => (
          <div
            key={r.key}
            className={s.row}
            data-labels={labels}
            data-value={hasValue || undefined}
            data-on={on === r.key || undefined}
            tabIndex={r.detail ? 0 : undefined}
            onPointerEnter={() => setOn(r.key)}
            onPointerLeave={() => setOn(null)}
            onFocus={() => setOn(r.key)}
            onBlur={() => setOn(null)}
            aria-label={`${r.label}: ${r.value ?? glyphs.filter((g) => r.counts[g.id]).map((g) => `${r.counts[g.id]} ${g.label}`).join(", ")}`}
          >
            <span className={s.label}>{r.label}</span>
            <span className={s.run}>
              <Run glyphs={glyphs} counts={r.counts} size={size} />
            </span>
            {hasValue && <b className={`bo-fig ${s.value}`}>{r.value ?? ""}</b>}
          </div>
        ))}
        {active?.detail && <ReadoutCard placement="inline" head={active.label} rows={active.detail} />}
      </div>
      <figcaption className={s.key}>
        <span className={s.unit}>{unit}</span>
        {used.map((g) => (
          <span key={g.id} className={s.keyItem}><Mark src={g.src} size={Math.round(size * 1.1)} />{g.label}</span>
        ))}
      </figcaption>
    </figure>
  );
}
