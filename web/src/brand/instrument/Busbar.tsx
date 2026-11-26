"use client";

import i from "./instrument.module.css";
import s from "./busbar.module.css";

/**
 * Busbar — a single-line view in the RankBars row grammar. One vertical bus runs through every row;
 * each row is a feeder drawn from the bus, its length the value on one shared scale, ending in a square
 * terminal. For things connected to one system: interconnectors to the grid, lines to a substation,
 * generators to a node. A row may carry a second line (where it connects).
 */
export type BusbarRow = { id: string; label: string; sub?: string; v: number };

export function Busbar({ rows, bus, format, label }: {
  rows: BusbarRow[];
  /** Name printed at the head of the bus, e.g. "GB transmission system". */
  bus: string;
  format: (v: number) => string;
  label: string;
}) {
  const span = Math.max(...rows.map((r) => r.v), 1e-9);
  return (
    <figure className={`${i.rank} ${s.busbar}`} aria-label={label}>
      <div className={`${i.rankRow} ${s.head}`} aria-hidden="true">
        <span />
        <span className={s.busName}>{bus}</span>
        <span />
      </div>
      {rows.map((r) => (
        <div key={r.id} className={i.rankRow}>
          <span className={s.name}>
            {r.label}
            {r.sub && <small>{r.sub}</small>}
          </span>
          <span className={s.track}>
            <i className={s.feeder} style={{ width: `calc(${(r.v / span).toFixed(4)} * (100% - 18px))` }} />
          </span>
          <b className="bo-fig">{format(r.v)}</b>
        </div>
      ))}
    </figure>
  );
}
