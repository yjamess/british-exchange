"use client";

/**
 * Within Britain › Between places — one place at a time (lab study 12, owner pick 2026-12-01; replaces
 * the region matrix). A tile picker is the place-shaped selector (tiles print the picked place's net
 * with each tile, never a tone). Each other place gets one row: people who came from it on the left of
 * the centre rule (solid ink), people who went to it on the right (paper), net at the end.
 * Rows run from the biggest gain to the biggest loss. Bars ease to new widths (reduced-motion safe).
 */

import { fmtPeople } from "./migration-model";
import s from "./twoWayLedger.module.css";

export type LedgerTile = { code: string; short: string; name: string; col: number; row: number };

const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${fmtPeople(Math.abs(v))}`;
const signedShort = (v: number) => {
  const a = Math.abs(v);
  const t = a < 1000 ? String(Math.round(a)) : `${a >= 10000 ? Math.round(a / 1000) : (a / 1000).toFixed(1)}k`;
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${t}`;
};

export function TwoWayLedger({
  tiles,
  place,
  onPlace,
  flow,
  rowHead,
  label,
}: {
  tiles: LedgerTile[];
  place: string;
  onPlace: (code: string) => void;
  /** People who moved from `origin` to `destination` (0 when none published). */
  flow: (origin: string, destination: string) => number;
  rowHead: string;
  label: string;
}) {
  const name = tiles.find((t) => t.code === place)?.name ?? place;
  const partners = tiles
    .filter((t) => t.code !== place)
    .map((t) => {
      const came = flow(t.code, place);
      const went = flow(place, t.code);
      return { ...t, came, went, net: came - went };
    })
    .sort((a, b) => b.net - a.net);
  const max = Math.max(1, ...partners.flatMap((p) => [p.came, p.went]));
  const cols = Math.max(...tiles.map((t) => t.col)) + 1;
  const big = tiles.length <= 16;

  return (
    <div className={s.root}>
      <div className={s.pickerWrap}>
        <div
          className={s.picker}
          role="radiogroup"
          aria-label={`Pick a place – ${rowHead.toLowerCase()}`}
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, ${big ? 4 : 3}rem))` }}
        >
          {tiles.map((t) => {
            const on = t.code === place;
            const p = on ? null : partners.find((x) => x.code === t.code);
            return (
              <button
                key={t.code}
                type="button"
                role="radio"
                aria-checked={on}
                className={s.tile}
                style={{ gridColumn: t.col + 1, gridRow: t.row + 1 }}
                title={p ? `${t.name}: ${name} net ${signed(p.net)}` : t.name}
                onClick={() => onPlace(t.code)}
              >
                <span className={s.tileShort}>{t.short}</span>
                {p && (p.came || p.went) ? <span className={s.tileFig}>{signedShort(p.net)}</span> : null}
              </button>
            );
          })}
        </div>
      </div>
      <div className={s.table} role="table" aria-label={label}>
        <div className={s.head} role="row">
          <span role="columnheader">{rowHead}</span>
          <span role="columnheader">← Came from</span>
          <span role="columnheader">Went to →</span>
          <span role="columnheader">Net</span>
        </div>
        {partners.map((p) => (
          <div key={p.code} className={s.row} role="row">
            <span className={s.name} role="cell">{p.name}</span>
            <span className={s.left} role="cell">
              <span>{fmtPeople(p.came)}</span>
              <i style={{ width: `${(p.came / max) * 100}%` }} />
            </span>
            <span className={s.right} role="cell">
              <i style={{ width: `${(p.went / max) * 100}%` }} />
              <span>{fmtPeople(p.went)}</span>
            </span>
            <span className={s.net} role="cell">{signed(p.net)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
