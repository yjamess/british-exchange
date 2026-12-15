"use client";

/**
 * International › the ledger — one column per year ending June. Immigration rises above the line
 * (solid ink), emigration hangs below it (paper), and the net squares, joined by a line, sit between.
 * `split` divides each column into British / EU+ / Non-EU+ in three ink tones (British nearest the line).
 * Hairlines = published 90% intervals; hatch = provisional. Play prints the record one year at a time
 * (local state, like Housing › Prices map), with the house timeline under the plot.
 * Owner pick from /design-lab/migration study 08 (2026-12-01). One custom instrument on the tab.
 */

import { useEffect, useId, useRef, useState } from "react";
import { ReadoutCard, type ReadoutRow } from "../instrument/ReadoutCard";
import { useWidth } from "../useWidth";
import tl from "../housing/canvas/pricesMap.module.css";
import { fmtPeople, fmtPeopleCompact, LEDGER_NATS, type LedgerNat, type LedgerYear } from "./migration-model";
import s from "./migrationLedger.module.css";

const NAT_TONE: Record<LedgerNat, string> = {
  british: "var(--bo-tone-6)",
  eu_plus: "var(--bo-tone-4)",
  non_eu_plus: "var(--bo-tone-2)",
};
const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${fmtPeople(Math.abs(v))}`;
const STEP_MS = 900;

export function MigrationLedger({ rows, split, label }: { rows: LedgerYear[]; split: boolean; label: string }) {
  const uid = useId().replace(/:/g, "");
  const [ref, w] = useWidth<HTMLDivElement>(900);
  const [sel, setSel] = useState(rows.length - 1);
  const [hover, setHover] = useState<number | null>(null);
  const [head, setHead] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const last = rows.length - 1;

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);
  useEffect(() => setSel(rows.length - 1), [rows.length]);

  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setHead(null);
  };
  const play = () => {
    if (timer.current) return stop();
    let i = 0;
    setHead(0);
    setSel(0);
    timer.current = setInterval(() => {
      i += 1;
      if (i > last) {
        stop();
        return;
      }
      setHead(i);
      setSel(i);
    }, STEP_MS);
  };
  const pickYear = (i: number) => {
    stop();
    setSel(Math.max(0, Math.min(last, i)));
  };

  const L = 8;
  const R = 8;
  const TOP = 22;
  const H = 170;
  const max = Math.max(1, ...rows.flatMap((r) => [r.imm, r.emi, r.interval?.imm[1] ?? 0, r.interval?.emi[1] ?? 0]));
  const sc = H / max;
  const y0 = TOP + H;
  const pitch = (w - L - R) / Math.max(1, rows.length);
  const bw = Math.min(44, pitch * 0.62);
  const total = TOP + H * 2 + 30;
  const cx = (i: number) => L + pitch * (i + 0.5);
  const shown = (i: number) => head == null || i <= head;
  const netY = (r: LedgerYear) => y0 - r.net * sc;
  const line = rows
    .map((r, i) => (shown(i) ? `${i === 0 || !shown(i - 1) ? "M" : "L"}${cx(i).toFixed(1)},${netY(r).toFixed(1)}` : ""))
    .join("");

  const focus = rows[hover ?? sel];
  const card: ReadoutRow[] = focus
    ? [
        { label: "Came", value: fmtPeople(focus.imm), pattern: "solid" },
        { label: "Left", value: fmtPeople(focus.emi), pattern: "paper" },
        { label: "Net", value: signed(focus.net) },
        ...(focus.interval ? [{ label: "Net – 90% interval", value: `${fmtPeopleCompact(focus.interval.net[0])} to ${fmtPeopleCompact(focus.interval.net[1])}` }] : []),
        ...(split && focus.groups
          ? LEDGER_NATS.map((n) => ({ label: `${n.label} net`, value: signed(focus.groups![n.id].net), tone: NAT_TONE[n.id] }))
          : []),
      ]
    : [];

  return (
    <figure className={s.root} aria-label={label}>
      <div ref={ref} className={s.plot} onPointerLeave={() => setHover(null)}>
        <svg width={w} height={total} role="img" aria-label={label}>
          <defs>
            <pattern id={`${uid}-hatch`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="4" height="4" fill="var(--bo-paper)" />
              <rect width="1.2" height="4" fill="var(--bo-ink)" />
            </pattern>
            <pattern id={`${uid}-over`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="1.4" height="4" fill="var(--bo-paper)" />
            </pattern>
          </defs>
          {rows.map((r, i) => {
            const x = cx(i) - bw / 2;
            const hi = r.imm * sc;
            const ho = r.emi * sc;
            const on = (hover ?? sel) === i;
            const bands = split && r.groups;
            return (
              <g key={r.period}>
                <rect
                  className={s.hit}
                  data-on={on || undefined}
                  x={cx(i) - pitch / 2}
                  y={0}
                  width={pitch}
                  height={total}
                  onPointerEnter={() => setHover(i)}
                  onClick={() => pickYear(i)}
                />
                {shown(i) ? (
                  <g className={s.marks} key={`${split}-${head != null}`}>
                    {bands ? (
                      (() => {
                        let up = y0;
                        let down = y0;
                        return LEDGER_NATS.map((n, gi) => {
                          const a = r.groups![n.id].imm * sc;
                          const b = r.groups![n.id].emi * sc;
                          up -= a;
                          const yDown = down;
                          down += b;
                          return (
                            <g key={n.id}>
                              <rect className={`${s.grow} ${s.up}`} x={x} y={up} width={bw} height={a} fill={NAT_TONE[n.id]} stroke="var(--bo-paper)" strokeWidth={0.75} style={{ animationDelay: `${gi * 60}ms` }} />
                              <rect className={`${s.grow} ${s.down}`} x={x} y={yDown} width={bw} height={b} fill={NAT_TONE[n.id]} stroke="var(--bo-paper)" strokeWidth={0.75} style={{ animationDelay: `${gi * 60 + 120}ms` }} />
                            </g>
                          );
                        });
                      })()
                    ) : (
                      <>
                        <rect className={`${s.came} ${s.grow} ${s.up}`} style={{ animationDelay: head == null ? `${i * 40}ms` : "0ms", ...(r.provisional ? { fill: `url(#${uid}-hatch)` } : {}) }} x={x} y={y0 - hi} width={bw} height={hi} />
                        <rect className={`${s.left} ${s.grow} ${s.down}`} style={{ animationDelay: head == null ? `${i * 40 + 200}ms` : "120ms", ...(r.provisional ? { fill: `url(#${uid}-hatch)` } : {}) }} x={x} y={y0} width={bw} height={ho} />
                      </>
                    )}
                    {bands && r.provisional ? (
                      <>
                        <rect x={x} y={y0 - hi} width={bw} height={hi} fill={`url(#${uid}-over)`} />
                        <rect x={x} y={y0} width={bw} height={ho} fill={`url(#${uid}-over)`} />
                      </>
                    ) : null}
                    {r.interval ? (
                      <>
                        <line className={s.whisker} x1={cx(i) + bw / 2 + 3} x2={cx(i) + bw / 2 + 3} y1={y0 - r.interval.imm[1] * sc} y2={y0 - r.interval.imm[0] * sc} />
                        <line className={s.whisker} x1={cx(i) + bw / 2 + 3} x2={cx(i) + bw / 2 + 3} y1={y0 + r.interval.emi[0] * sc} y2={y0 + r.interval.emi[1] * sc} />
                      </>
                    ) : null}
                    <text className={s.fig} x={cx(i)} y={y0 - hi - 6} textAnchor="middle">{fmtPeopleCompact(r.imm)}</text>
                    <text className={s.fig} x={cx(i)} y={y0 + ho + 14} textAnchor="middle">{fmtPeopleCompact(r.emi)}</text>
                  </g>
                ) : null}
                <text className={s.year} x={cx(i)} y={total - 4} textAnchor="middle" data-on={on || undefined}>
                  {String(r.year).slice(2)}
                </text>
              </g>
            );
          })}
          <path className={s.netLine} d={line} />
          {rows.map((r, i) => (shown(i) ? <rect key={`n-${r.period}`} className={s.net} x={cx(i) - 5} y={netY(r) - 5} width={10} height={10} /> : null))}
          <line className={s.axis} x1={L} x2={w - R} y1={y0 + 0.5} y2={y0 + 0.5} />
          <text className={s.year} x={L} y={12} textAnchor="start">CAME ↑</text>
          <text className={s.year} x={L} y={total - 18} textAnchor="start">LEFT ↓</text>
        </svg>
        {focus && (hover != null || head != null) ? (
          <ReadoutCard head={`Year ending June ${focus.year}${focus.provisional ? " – provisional" : ""}`} rows={card} style={{ top: 8, right: 8 }} />
        ) : null}
      </div>

      <div className={tl.timeline} role="group" aria-label="Year">
        <div className={tl.timelineControls}>
          <button type="button" aria-label={head != null ? "Stop" : "Play through the years"} onClick={play}>
            {head != null ? "Ⅱ" : "▷"}
          </button>
          <button type="button" disabled={sel <= 0} onClick={() => pickYear(sel - 1)} aria-label="Previous year">←</button>
          <output>{rows[sel]?.year ?? ""}</output>
          <button type="button" disabled={sel >= last} onClick={() => pickYear(sel + 1)} aria-label="Next year">→</button>
        </div>
        <input
          type="range"
          min={0}
          max={Math.max(0, last)}
          value={sel}
          aria-label="Year"
          aria-valuetext={String(rows[sel]?.year ?? "")}
          onChange={(e) => pickYear(Number(e.target.value))}
        />
        <div className={tl.timeEnds}>
          <span>{rows[0]?.year}</span>
          <span>{rows[last]?.year}</span>
        </div>
      </div>

      <ul className={s.key}>
        {split ? (
          LEDGER_NATS.map((n) => (
            <li key={n.id}>
              <i style={{ background: NAT_TONE[n.id] }} />
              {n.label}
            </li>
          ))
        ) : (
          <>
            <li><i data-print="solid" />Came</li>
            <li><i data-print="paper" />Left</li>
          </>
        )}
        <li><i data-print="net" />Net</li>
        <li><i data-print="hatch" />Provisional</li>
        <li><i data-print="interval" />90% interval</li>
      </ul>
    </figure>
  );
}
