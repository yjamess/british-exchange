"use client";

/**
 * BlockSquares — quantities counted out in squares at one fixed scale, one captioned block
 * per quantity (e.g. a stock and a flow). Blocks sit one under another and are never added.
 * One ink: solid / hatch / open, as Renting › Social rent squares.
 * Captions are HTML (Geist Mono labels); the SVG is only the square grid so type and
 * columns share the stage edge with TimeChart / RankBars. Draws on row by row; inspection
 * uses ReadoutCard; the chosen block gets an ink outline, focus a Signal ring.
 */

import { useId, useMemo, useRef, useState } from "react";
import { ReadoutCard, type ReadoutRow } from "./ReadoutCard";
import { setOf, useDrawOn } from "./motion";
import { useWidth } from "../useWidth";
import s from "./blockSquares.module.css";

export type SquarePrint = "solid" | "hatch" | "paper";
export type SquareBlock = {
  id: string;
  /** Caption above the block, e.g. "Loan book – owed at the end of Q2 2026". */
  caption: string;
  /** Readout heading for this block; falls back to the instrument `head`. */
  head?: string;
  parts: { id: string; label: string; v: number; print: SquarePrint }[];
  /** Readout rows (exact values); the instrument does not invent totals. */
  readout: ReadoutRow[];
};

const GAP = 2;
/** Below this, hatch collapses into the stroke — same rule as LettingSquares / map marks. */
const MIN_SQ = 6;

export function BlockSquares({
  blocks,
  per,
  unit,
  label,
  head,
  selected,
  onSelect,
  keyItems,
}: {
  blocks: SquareBlock[];
  /** Value of one square, in the parts' unit. */
  per: number;
  unit: string;
  label: string;
  head: string;
  /** Block id held selected (ink outline), e.g. from an outer menu. */
  selected?: string | null;
  /** Click / Enter on a block. */
  onSelect?: (id: string) => void;
  /** Key entries when the parts' own labels would repeat (one per print). */
  keyItems?: { print: SquarePrint; label: string }[];
}) {
  const [wrapRef, width] = useWidth<HTMLDivElement>(960);
  const plotRef = useRef<HTMLDivElement>(null);
  const k = useDrawOn(plotRef);
  const [hi, setHi] = useState<number | null>(null);
  const uid = useId().replace(/:/g, "");

  // Shared column grid for every block so short and long rows share one left edge.
  const sq = Math.max(MIN_SQ, width < 600 ? 6 : 8);
  const across = Math.max(10, Math.floor((width + GAP) / (sq + GAP)));
  const trackW = across * (sq + GAP) - GAP;

  const laid = useMemo(() => {
    let rowBase = 0;
    return blocks.map((b) => {
      const cells = b.parts.flatMap((p) =>
        Array<SquarePrint>(Math.max(0, Math.round(p.v / per))).fill(p.print),
      );
      const rows = Math.max(1, Math.ceil(Math.max(cells.length, 1) / across));
      const base = rowBase;
      rowBase += rows;
      return { b, cells, rows, base, h: rows * (sq + GAP) - GAP };
    });
  }, [blocks, per, across, sq]);

  const allRows = laid.reduce((a, l) => a + l.rows, 0);
  const on = hi != null ? laid[hi] : undefined;

  return (
    <figure className={s.root} aria-label={label}>
      <div ref={wrapRef} className={s.stack}>
        <div ref={plotRef} className={s.plots} onPointerLeave={() => setHi(null)}>
          {laid.map((l, bi) => {
            const active = hi === bi || selected === l.b.id;
            const hatchId = `bs-hatch-${uid}-${l.b.id}`;
            return (
              <div
                key={l.b.id}
                className={s.block}
                data-on={active ? "true" : undefined}
                tabIndex={0}
                role={onSelect ? "button" : undefined}
                aria-pressed={onSelect && selected === l.b.id ? true : undefined}
                aria-label={l.b.readout.map((r) => `${String(r.label)} ${String(r.value)}`).join(", ")}
                onPointerEnter={() => setHi(bi)}
                onFocus={() => setHi(bi)}
                onBlur={() => setHi((h) => (h === bi ? null : h))}
                onClick={onSelect ? () => onSelect(l.b.id) : undefined}
                onKeyDown={
                  onSelect
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelect(l.b.id);
                        }
                      }
                    : undefined
                }
              >
                <p className={s.caption}>{l.b.caption}</p>
                <div className={s.plot}>
                  <svg
                    width={trackW}
                    height={l.h}
                    viewBox={`0 0 ${trackW} ${l.h}`}
                    className={s.svg}
                    aria-hidden="true"
                  >
                    <defs>
                      <pattern
                        id={hatchId}
                        width="3.5"
                        height="3.5"
                        patternUnits="userSpaceOnUse"
                        patternTransform="rotate(45)"
                      >
                        <rect width="3.5" height="3.5" fill="var(--bo-paper)" />
                        <line x1="0" y1="0" x2="0" y2="3.5" stroke="var(--bo-ink)" strokeWidth="1.3" />
                      </pattern>
                    </defs>
                    {l.cells.map((print, i) => {
                      const r = Math.floor(i / across);
                      if (setOf(k, l.base + r, allRows) <= 0) return null;
                      return (
                        <rect
                          key={i}
                          x={(i % across) * (sq + GAP)}
                          y={r * (sq + GAP)}
                          width={sq}
                          height={sq}
                          className={s[print]}
                          style={print === "hatch" ? { fill: `url(#${hatchId})` } : undefined}
                        />
                      );
                    })}
                    {active && (
                      <rect
                        x={-2.5}
                        y={-2.5}
                        width={trackW + 5}
                        height={l.h + 5}
                        className={s.outline}
                      />
                    )}
                  </svg>
                  {on?.b.id === l.b.id && (
                    <ReadoutCard
                      head={l.b.head ?? head}
                      rows={l.b.readout}
                      style={{ top: 0, right: 0 }}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <ul className={s.key} aria-label="Key">
        {(keyItems ??
          // Deduplicate by print+label when several blocks share the same prints.
          [...new Map(blocks.flatMap((b) => b.parts).map((p) => [`${p.print}:${p.label}`, p])).values()]).map(
          (p) => (
            <li key={`${p.print}-${p.label}`}>
              <i data-print={p.print} aria-hidden="true" />
              {p.label}
            </li>
          ),
        )}
        <li className={s.unit}>One square = {unit}</li>
      </ul>
    </figure>
  );
}
