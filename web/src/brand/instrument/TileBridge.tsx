"use client";

/**
 * TileBridge — something added up or taken away, counted in squares on one spine.
 * Rows read top to bottom in the RankBars row grammar (name – track – figure). A total row is a
 * run of solid squares from zero. A step row carries on from the running total: squares that
 * add are hatched, squares that take away are open (paper with an ink edge), the account
 * grammar of the economy-counted lab tile 07. Every square is the same amount and sits on one
 * shared grid, so rows line up; a fraction of a square is drawn cropped, so ends are exact.
 * A dashed hairline carries the running total from one row to the next (dashed = reference).
 * The final total is drawn at its published value — the instrument never forces a sum.
 *
 * Motion: rows are set one after another on the shared draw-on clock, each run filling from
 * where the last stopped. Server render, print and reduced motion show the finished bridge.
 * Inspection: hover or focus a row → ink outline + ReadoutCard; focus is a Signal ring.
 */

import { useId, useMemo, useRef, useState } from "react";
import { ReadoutCard, type ReadoutRow } from "./ReadoutCard";
import { setOf, useDrawOn } from "./motion";
import { useWidth } from "../useWidth";
import s from "./tileBridge.module.css";

export type BridgeRow = {
  id: string;
  label: string;
  /** Total rows: the level. Step rows: the signed amount added (negative = taken away). */
  v: number;
  kind: "total" | "step";
  /** Readout rows (exact values); falls back to the figure. */
  readout?: ReadoutRow[];
};

const GAP = 2;
const MIN_SQ = 6;
const MAX_SQ = 16;
const ROW_H = 30;

export function TileBridge({
  rows,
  per,
  unit,
  label,
  head,
  format,
}: {
  rows: BridgeRow[];
  /** Value of one square, in the rows' unit. */
  per: number;
  /** What one square is, e.g. "£5bn". */
  unit: string;
  label: string;
  /** Readout heading, e.g. the period. */
  head: string;
  /** Figure printed at the row end (signed for steps by the caller's format). */
  format: (v: number, kind: BridgeRow["kind"]) => string;
}) {
  const [trackRef, width] = useWidth<HTMLDivElement>(640);
  const plotRef = useRef<HTMLDivElement>(null);
  const k = useDrawOn(plotRef, { ms: 2000 });
  const [hi, setHi] = useState<number | null>(null);
  // Card sits under the hovered row, over the names, so it never covers a run of squares.
  const [cardTop, setCardTop] = useState(0);
  const pick = (i: number, el: HTMLElement) => {
    setHi(i);
    setCardTop(el.offsetTop + el.offsetHeight + 4);
  };
  const uid = useId().replace(/:/g, "");
  const hatchId = `tb-hatch-${uid}`;

  // Each row as an interval [from, to] in squares on the shared spine.
  const laid = useMemo(() => {
    let run = 0;
    return rows.map((r) => {
      if (r.kind === "total") {
        run = r.v / per;
        return { r, from: 0, to: run, before: run };
      }
      const before = run;
      run += r.v / per;
      return { r, from: before, to: run, before };
    });
  }, [rows, per]);

  const lo = Math.min(0, ...laid.flatMap((l) => [l.from, l.to]));
  const hiU = Math.max(0, ...laid.flatMap((l) => [l.from, l.to]));
  const span = Math.max(1, Math.ceil(hiU - 1e-9) - Math.floor(lo + 1e-9));
  const sq = Math.max(MIN_SQ, Math.min(MAX_SQ, Math.floor(width / span) - GAP));
  const step = sq + GAP;
  const x0 = -Math.floor(lo + 1e-9) * step;
  const trackW = span * step;
  const n = laid.length;

  const on = hi != null ? laid[hi] : undefined;
  const readoutFor = (r: BridgeRow, runningAfter: number): ReadoutRow[] =>
    r.readout ??
    (r.kind === "total"
      ? [{ label: "Total", value: format(r.v, "total"), pattern: "solid" }]
      : [
          { label: r.v >= 0 ? "Adds" : "Takes away", value: format(r.v, "step"), pattern: r.v >= 0 ? "hatch" : "paper" },
          { label: "Running total", value: format(runningAfter, "total") },
        ]);

  return (
    <figure className={s.root}>
      <div ref={plotRef} className={s.plot} onPointerLeave={() => setHi(null)}>
        <ol className={s.rows} aria-label={label}>
          {laid.map((l, i) => {
            const show = setOf(k, i, n);
            const a = Math.min(l.from, l.to);
            const b = Math.max(l.from, l.to);
            // Fill from where the run starts: left to right when adding, right to left when taking away.
            const shownTo = l.to >= l.from ? a + (b - a) * show : b;
            const shownFrom = l.to >= l.from ? a : b - (b - a) * show;
            const print = l.r.kind === "total" ? "solid" : l.r.v >= 0 ? "hatch" : "paper";
            const cells = [];
            for (let u = Math.floor(shownFrom + 1e-9); u < Math.ceil(shownTo - 1e-9); u++) {
              const c0 = Math.max(u, shownFrom);
              const c1 = Math.min(u + 1, shownTo);
              if (c1 - c0 <= 1e-6) continue;
              const x = x0 + u * step + (c0 - u) * sq;
              cells.push(
                <rect
                  key={u}
                  x={x}
                  y={(ROW_H - sq) / 2}
                  width={(c1 - c0) * sq}
                  height={sq}
                  className={s[print]}
                  style={print === "hatch" ? { fill: `url(#${hatchId})` } : undefined}
                />,
              );
            }
            const next = laid[i + 1];
            const carryX = x0 + Math.floor(l.to) * step + (l.to - Math.floor(l.to)) * sq;
            const active = hi === i;
            const rd = readoutFor(l.r, l.to * per);
            return (
              <li
                key={l.r.id}
                className={s.row}
                data-kind={l.r.kind}
                data-on={active || undefined}
                tabIndex={0}
                aria-label={rd.map((x) => `${String(x.label)} ${String(x.value)}`).join(", ")}
                onPointerEnter={(e) => pick(i, e.currentTarget)}
                onFocus={(e) => pick(i, e.currentTarget)}
                onBlur={() => setHi((h) => (h === i ? null : h))}
              >
                <span className={s.name}>{l.r.label}</span>
                <span className={s.track} ref={i === 0 ? trackRef : undefined}>
                  <svg width={trackW} height={ROW_H} viewBox={`0 0 ${trackW} ${ROW_H}`} className={s.svg} aria-hidden="true">
                    {i === 0 ? (
                      <defs>
                        <pattern id={hatchId} width="3.5" height="3.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                          <rect width="3.5" height="3.5" fill="var(--bo-paper)" />
                          <line x1="0" y1="0" x2="0" y2="3.5" stroke="var(--bo-ink)" strokeWidth="1.3" />
                        </pattern>
                      </defs>
                    ) : null}
                    {lo < 0 ? <line x1={x0 - GAP / 2} x2={x0 - GAP / 2} y1={0} y2={ROW_H} className={s.zero} /> : null}
                    {cells}
                    {next && show >= 1 ? (
                      <line x1={carryX} x2={carryX} y1={(ROW_H + sq) / 2} y2={ROW_H + 8} className={s.carry} />
                    ) : null}
                    {active ? (
                      <rect
                        x={x0 + Math.floor(a + 1e-9) * step - 3}
                        y={(ROW_H - sq) / 2 - 3}
                        width={Math.max(sq, (Math.ceil(b - 1e-9) - Math.floor(a + 1e-9)) * step - GAP) + 6}
                        height={sq + 6}
                        className={s.outline}
                      />
                    ) : null}
                  </svg>
                </span>
                <span className={`bo-fig ${s.fig}`}>{format(l.r.v, l.r.kind)}</span>
              </li>
            );
          })}
        </ol>
        {on ? (
          <ReadoutCard
            head={`${on.r.label} – ${head}`}
            rows={readoutFor(on.r, on.to * per)}
            style={{ top: cardTop, left: 0 }}
          />
        ) : null}
      </div>
      <ul className={s.key} aria-label="Key">
        <li>
          <i data-print="solid" aria-hidden="true" />
          Total
        </li>
        <li>
          <i data-print="hatch" aria-hidden="true" />
          Adds
        </li>
        <li>
          <i data-print="paper" aria-hidden="true" />
          Takes away
        </li>
        <li className={s.unit}>One square = {unit}</li>
      </ul>
    </figure>
  );
}
