"use client";

/**
 * TileBridge — something added up or taken away on one spine.
 * Rows read top to bottom in the RankBars row grammar (name – track – figure). A total row is a
 * solid bar from zero. A step row carries on from the running total: hatch when it adds, open
 * paper with an ink edge when it takes away. A dashed hairline carries the running total from
 * one row to the next (dashed = reference). The final total is drawn at its published value —
 * the instrument never forces a sum.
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

const BAR_H = 14;
const ROW_H = 30;
const PAD = 2;

export function TileBridge({
  rows,
  label,
  head,
  format,
}: {
  rows: BridgeRow[];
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
  // Card sits under the hovered row, over the names, so it never covers a run.
  const [cardTop, setCardTop] = useState(0);
  const pick = (i: number, el: HTMLElement) => {
    setHi(i);
    setCardTop(el.offsetTop + el.offsetHeight + 4);
  };
  const uid = useId().replace(/:/g, "");
  const hatchId = `tb-hatch-${uid}`;

  // Each row as an interval [from, to] in the rows' unit on the shared spine.
  const laid = useMemo(() => {
    let run = 0;
    return rows.map((r) => {
      if (r.kind === "total") {
        run = r.v;
        return { r, from: 0, to: run };
      }
      const from = run;
      run += r.v;
      return { r, from, to: run };
    });
  }, [rows]);

  const lo = Math.min(0, ...laid.flatMap((l) => [l.from, l.to]));
  const hiU = Math.max(0, ...laid.flatMap((l) => [l.from, l.to]));
  const span = Math.max(1e-9, hiU - lo);
  const trackW = Math.max(1, width);
  const xOf = (v: number) => PAD + ((v - lo) / span) * (trackW - PAD * 2);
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
            const x1 = xOf(shownFrom);
            const x2 = xOf(shownTo);
            const print = l.r.kind === "total" ? "solid" : l.r.v >= 0 ? "hatch" : "paper";
            const next = laid[i + 1];
            const carryX = xOf(l.to);
            const active = hi === i;
            const rd = readoutFor(l.r, l.to);
            const barY = (ROW_H - BAR_H) / 2;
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
                    {lo < 0 ? <line x1={xOf(0)} x2={xOf(0)} y1={0} y2={ROW_H} className={s.zero} /> : null}
                    {x2 - x1 > 0.5 ? (
                      <rect
                        x={x1}
                        y={barY}
                        width={x2 - x1}
                        height={BAR_H}
                        className={s[print]}
                        style={print === "hatch" ? { fill: `url(#${hatchId})` } : undefined}
                      />
                    ) : null}
                    {next && show >= 1 ? (
                      <line x1={carryX} x2={carryX} y1={barY + BAR_H} y2={ROW_H + 8} className={s.carry} />
                    ) : null}
                    {active ? (
                      <rect
                        x={xOf(a) - 3}
                        y={barY - 3}
                        width={Math.max(BAR_H, xOf(b) - xOf(a)) + 6}
                        height={BAR_H + 6}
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
            rows={readoutFor(on.r, on.to)}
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
      </ul>
    </figure>
  );
}
