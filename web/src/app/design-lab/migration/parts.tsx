"use client";

/**
 * Shared pieces for the Migration lab: origin–destination matrix, tile map, signed grid,
 * place select, formatters. Lab only — a port promotes what the owner picks into brand/instrument.
 * One ink: stepped solid tones (identity › maps and two-way grids); never opacity.
 */

import { useState, type ReactNode } from "react";
import { band, toneColor, TONE_DARK_FROM, TONE_STEPS } from "@/brand/map/model";
import { ReadoutCard, type ReadoutRow } from "@/brand/instrument/ReadoutCard";
import m from "./migration.module.css";

/* ——— formatters ——— */

export const people = (v: number) => Math.round(v).toLocaleString("en-GB");
export const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(Math.round(v)).toLocaleString("en-GB")}`;
/** Compact thousands for cells: 88,491 → 88k; 4,300 → 4.3k; under 1,000 prints whole (640). */
export const k = (v: number) => {
  const a = Math.abs(v);
  if (a < 1000) return Math.round(a).toLocaleString("en-GB");
  return `${a >= 10000 ? Math.round(a / 1000) : (a / 1000).toFixed(1)}k`;
};
export const signedK = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${k(v)}`;
export const pct = (v: number, dp = 1) => `${v.toFixed(dp)}%`;

/* ——— tiles ——— */

export type Tile = { code: string; short: string; name: string; col: number; row: number };

/* ——— signed grid: gains in ink tones, losses in Tangerine tones (identity › Grids › Signed grids) ——— */

/** Loss ramp: Tangerine mixed toward paper at the same steps as the ink tones. */
export const lossTone = (b: number) =>
  `color-mix(in srgb, var(--bo-chart-2) ${Math.round((TONE_STEPS[Math.max(0, Math.min(6, b))] ?? 1) * 100)}%, var(--bo-paper))`;

export function SignedGrid({
  label,
  rows,
  cols,
  value,
  thresholds,
  format,
  describe,
  unsigned = false,
  provisional,
}: {
  label: string;
  rows: { key: string; label: string }[];
  cols: { key: string; label: string }[];
  value: (r: number, c: number) => number | null;
  /** Six ascending breaks on the magnitude. */
  thresholds: number[];
  format: (v: number) => string;
  describe: (r: number, c: number, v: number | null) => { head: ReactNode; rows: ReadoutRow[] };
  /** Plain stepped tones (no losses to show). */
  unsigned?: boolean;
  provisional?: (c: number) => boolean;
}) {
  const [hover, setHover] = useState<{ r: number; c: number } | null>(null);
  const card = hover ? describe(hover.r, hover.c, value(hover.r, hover.c)) : null;
  return (
    <div>
      <div
        className={m.sgrid}
        role="table"
        aria-label={label}
        style={{ gridTemplateColumns: `minmax(4.5rem, auto) repeat(${cols.length}, minmax(0, 1fr))` }}
        onMouseLeave={() => setHover(null)}
      >
        <span />
        {cols.map((c, ci) => (
          <span key={c.key} className={m.sgHead} data-provisional={provisional?.(ci) || undefined}>
            {c.label}
          </span>
        ))}
        {rows.map((r, ri) => (
          <SignedRow key={r.key} r={r} ri={ri} cols={cols} value={value} thresholds={thresholds} format={format} unsigned={unsigned} setHover={setHover} />
        ))}
      </div>
      <SignedKey thresholds={thresholds} format={format} unsigned={unsigned} />
      <div className={m.readoutSlot} aria-live="polite">
        {card ? <ReadoutCard placement="inline" head={card.head} rows={card.rows} /> : null}
      </div>
    </div>
  );
}

function SignedRow({
  r,
  ri,
  cols,
  value,
  thresholds,
  format,
  unsigned,
  setHover,
}: {
  r: { key: string; label: string };
  ri: number;
  cols: { key: string; label: string }[];
  value: (r: number, c: number) => number | null;
  thresholds: number[];
  format: (v: number) => string;
  unsigned: boolean;
  setHover: (h: { r: number; c: number }) => void;
}) {
  return (
    <>
      <span className={m.sgRow}>{r.label}</span>
      {cols.map((c, ci) => {
        const v = value(ri, ci);
        if (v == null) return <span key={c.key} className={m.sgNone} onMouseEnter={() => setHover({ r: ri, c: ci })} />;
        const b = band(Math.abs(v), thresholds) ?? 0;
        const loss = !unsigned && v < 0;
        return (
          <span
            key={c.key}
            role="cell"
            className={m.sgCell}
            data-dark={b >= TONE_DARK_FROM ? "" : undefined}
            data-loss={loss || undefined}
            style={{ background: v === 0 ? "var(--bo-paper)" : loss ? lossTone(b) : toneColor(b) }}
            onMouseEnter={() => setHover({ r: ri, c: ci })}
            aria-label={`${r.label}, ${c.label}: ${format(v)}`}
          >
            {format(v)}
          </span>
        );
      })}
    </>
  );
}

function SignedKey({ thresholds, format, unsigned }: { thresholds: number[]; format: (v: number) => string; unsigned: boolean }) {
  const edges = [0, ...thresholds];
  return (
    <ul className={m.sKey}>
      {!unsigned ? <li className={m.sKeyHead}>Gain</li> : null}
      {edges.map((e, i) => (
        <li key={`g${i}`}>
          <i style={{ background: toneColor(i) }} />
          {i === 0 ? `under ${format(thresholds[0]!).replace(/^\+/, "")}` : `${format(e).replace(/^\+/, "")}+`}
        </li>
      ))}
      {!unsigned ? (
        <>
          <li className={m.sKeyHead}>Loss</li>
          {edges.map((_, i) => (
            <li key={`l${i}`}>
              <i style={{ background: lossTone(i) }} />
              {i === 0 ? `under ${format(thresholds[0]!).replace(/^\+/, "")}` : `${format(edges[i]!).replace(/^\+/, "")}+`}
            </li>
          ))}
        </>
      ) : null}
    </ul>
  );
}

/* ——— place select (lab stand-in for the Explorer's outer MenuControl) ——— */

export function PlaceSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string; group?: string }[];
  onChange: (v: string) => void;
}) {
  const groups = [...new Set(options.map((o) => o.group ?? ""))];
  return (
    <label className={m.select}>
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {groups.map((g) =>
          g ? (
            <optgroup key={g} label={g}>
              {options.filter((o) => o.group === g).map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </optgroup>
          ) : (
            options.filter((o) => !o.group).map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))
          ),
        )}
      </select>
    </label>
  );
}

/** A tone key for matrices and tile maps (stepped solid tones). */
export function ToneKey({ thresholds, format, title }: { thresholds: number[]; format: (v: number) => string; title: string }) {
  return (
    <ul className={m.sKey}>
      <li className={m.sKeyHead}>{title}</li>
      {[0, ...thresholds].map((e, i) => (
        <li key={i}>
          <i style={{ background: toneColor(i) }} />
          {i === 0 ? `under ${format(thresholds[0]!)}` : `${format(e)}+`}
        </li>
      ))}
    </ul>
  );
}

/* ——— tile picker: a place-shaped selector; tiles print a figure, never a tone ——— */

export function TilePicker({
  label,
  tiles,
  selected,
  onSelect,
  figure,
  size = 56,
}: {
  label: string;
  tiles: Tile[];
  selected: string;
  onSelect: (code: string) => void;
  /** Printed under the tile's short name (e.g. net with the selected place). */
  figure?: (code: string) => string | null;
  size?: number;
}) {
  const cols = Math.max(...tiles.map((t) => t.col)) + 1;
  return (
    <div className={m.tiles} role="radiogroup" aria-label={label} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, ${size}px))` }}>
      {tiles.map((t) => {
        const sel = selected === t.code;
        const f = sel ? null : (figure?.(t.code) ?? null);
        return (
          <button
            key={t.code}
            type="button"
            role="radio"
            aria-checked={sel}
            className={m.pick}
            style={{ gridColumn: t.col + 1, gridRow: t.row + 1 }}
            title={t.name}
            onClick={() => onSelect(t.code)}
          >
            <span className={m.tileShort}>{t.short}</span>
            {f ? <span className={m.pickFig}>{f}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
