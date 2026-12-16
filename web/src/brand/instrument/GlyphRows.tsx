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
export type GlyphKey = {
  id: string;
  label: string;
  src: string;
  /**
   * Cell width ÷ height. Default 1 (square), matching Energy and Employment counting plates.
   * Wide household-group plates are 480×320 → pass `480 / 320` so the group is not squashed into a square.
   */
  aspect?: number;
  /**
   * How the mask fills the cell. Default `contain` (whole plate visible). `cover` crops empty
   * margins so a multi-figure household plate still reads at counting size.
   */
  fit?: "contain" | "cover";
};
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

function Mark({
  src,
  size,
  part = 1,
  aspect = 1,
  fit = "contain",
}: {
  src: string;
  size: number;
  part?: number;
  aspect?: number;
  fit?: "contain" | "cover";
}) {
  const w = size * aspect;
  return (
    <i aria-hidden="true" className={s.cell} style={{ width: w * part, height: size }}>
      <i
        className={s.glyph}
        data-fit={fit === "cover" ? "cover" : undefined}
        style={{ width: w, height: size, maskImage: `url(${src})`, WebkitMaskImage: `url(${src})` }}
      />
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
        const mark = (key: string, p = 1) => (
          <Mark key={key} src={g.src} size={size} part={p} aspect={g.aspect} fit={g.fit} />
        );
        const marks = Array.from({ length: whole }, (_, k) => mark(`${g.id}${k}`));
        if (part >= 0.05) marks.push(mark(`${g.id}p`, part));
        return marks;
      })}
    </>
  );
}

/**
 * One glyph counted out on its own (same marks and cut-glyph rule as a GlyphRows row), for a
 * specimen tile that carries its own caption. Decorative to assistive tech: the tile names the count.
 */
export function GlyphRun({ glyph, count, size = 34 }: { glyph: GlyphKey; count: number; size?: number }) {
  return (
    <span className={s.run} aria-hidden="true">
      <Run glyphs={[glyph]} counts={{ [glyph.id]: count }} size={size} />
    </span>
  );
}

export function GlyphRows({ label, rows, glyphs, unit, size = 34, labels = "period", selected, onSelect, focusId }: {
  label: string;
  rows: GlyphRow[];
  glyphs: GlyphKey[];
  /** Key line for one glyph, e.g. "Each machine – 1 GW". */
  unit: string;
  size?: number;
  /** `period` prints row labels as figures (years); `name` as row names (technologies, places). */
  labels?: "period" | "name";
  /** Row held selected (ink label, ink rule), e.g. the condition a linked panel shows. */
  selected?: string | null;
  /** When set, each row is a toggle (click, Enter or Space), as RankBars rows with `onSelect`. */
  onSelect?: (key: string) => void;
  /** Row to keep. Every other row slides shut (same rule as RankBars / ChangeRows). Ignored when
   *  no row has this key. Prefer this over an inline readout when a click opens another panel. */
  focusId?: string | null;
}) {
  const [on, setOn] = useState<string | null>(null);
  const used = glyphs.filter((g) => rows.some((r) => (r.counts[g.id] ?? 0) > 0));
  const active = rows.find((r) => r.key === on);
  const hasValue = rows.some((r) => r.value);
  const focused = focusId != null && rows.some((r) => r.key === focusId);
  // Linked selection drives other panels — no hover readout under the list.
  const showReadout = !onSelect && active?.detail;
  return (
    <figure className={s.figure} aria-label={label}>
      <div className={s.rows}>
        {rows.map((r) => (
          <div key={r.key} className={s.item} data-folded={focused && r.key !== focusId ? "true" : undefined}>
            <div className={s.clip}>
              <div
                className={s.row}
                data-labels={labels}
                data-value={hasValue || undefined}
                data-on={!onSelect && on === r.key ? "" : undefined}
                data-selected={selected === r.key || undefined}
                data-select={onSelect ? "" : undefined}
                role={onSelect ? "button" : undefined}
                aria-pressed={onSelect ? selected === r.key : undefined}
                onClick={onSelect ? () => onSelect(r.key) : undefined}
                onKeyDown={
                  onSelect
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelect(r.key);
                        }
                      }
                    : undefined
                }
                tabIndex={(!onSelect && r.detail) || onSelect ? 0 : undefined}
                onPointerEnter={!onSelect ? () => setOn(r.key) : undefined}
                onPointerLeave={!onSelect ? () => setOn(null) : undefined}
                onFocus={!onSelect ? () => setOn(r.key) : undefined}
                onBlur={!onSelect ? () => setOn(null) : undefined}
                aria-label={`${r.label}: ${r.value ?? glyphs.filter((g) => r.counts[g.id]).map((g) => `${r.counts[g.id]} ${g.label}`).join(", ")}`}
              >
                <span className={s.label}>{r.label}</span>
                <span className={s.run}>
                  <Run glyphs={glyphs} counts={r.counts} size={size} />
                </span>
                {hasValue && <b className={`bo-fig ${s.value}`}>{r.value ?? ""}</b>}
              </div>
            </div>
          </div>
        ))}
        {showReadout ? <ReadoutCard placement="inline" head={active!.label} rows={active!.detail!} /> : null}
      </div>
      <figcaption className={s.key}>
        <span className={s.unit}>{unit}</span>
        {used.map((g) => (
          <span key={g.id} className={s.keyItem}>
            <Mark src={g.src} size={Math.round(size * 1.1)} aspect={g.aspect} fit={g.fit} />
            {g.label}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
