"use client";

import { useRef } from "react";
import { setOf, useDrawOn } from "./motion";
import { useWidth } from "../useWidth";
import s from "./stageColumns.module.css";

/**
 * Stage columns — a process read left to right: one column of squares per stage, in order, on one
 * fixed scale (each square the same amount), stacked from a shared baseline. A fraction of a square
 * is drawn cropped, so a small last stage still shows. Columns are never added together on screen.
 * Selection (optional) is the house mark: the chosen stage's label prints in a solid ink block.
 */
export type StageColumn = { id: string; label: string; v: number; active?: boolean };

const GAP = 2;

function niceUnit(max: number, target = 110) {
  const raw = max / target;
  const mag = 10 ** Math.floor(Math.log10(raw || 1));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag;
}

export function StageColumns({ stages, format, label, per, onSelect, sequence = true, motionKey }: {
  stages: StageColumn[];
  format: (v: number) => string;
  label: string;
  /** Value of one square; chosen as a round number from the largest stage when omitted. */
  per?: number;
  onSelect?: (id: string) => void;
  /** Stages follow one another (numbered with arrows). Off for parallel outcomes, e.g. refused / withdrawn. */
  sequence?: boolean;
  /** Change it (e.g. a filter state) to refill the columns stage by stage; first view always draws on. */
  motionKey?: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>(900);
  const plotRef = useRef<HTMLElement>(null);
  const k = useDrawOn(plotRef, { replayKey: motionKey ?? stages.map((x) => `${x.id}:${x.v}`).join("|") });
  const unit = per ?? niceUnit(Math.max(...stages.map((x) => x.v), 1));
  const n = Math.max(1, stages.length);
  const colGap = 16;
  const colW = (width - colGap * (n - 1)) / n;
  const sq = width < 600 ? 6 : 8;
  const across = Math.max(3, Math.min(12, Math.floor((colW + GAP) / (sq + GAP))));
  const runW = across * (sq + GAP) - GAP;

  return (
    <figure ref={plotRef} className={s.figure} aria-label={label}>
      <div ref={ref} className={s.columns} style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, columnGap: colGap }}>
        {stages.map((st, j) => {
          const count = Math.max(0, st.v / unit) * setOf(k, j, n);
          const whole = Math.floor(count + 1e-9);
          const part = count - whole;
          return (
            <div key={st.id} className={s.column}>
              <div className={s.squares} style={{ width: runW, gap: GAP }} aria-hidden="true">
                {Array.from({ length: whole }, (_, k) => <i key={k} style={{ width: sq, height: sq }} />)}
                {part >= 0.05 && <i style={{ width: Math.max(1, sq * part), height: sq }} />}
              </div>
            </div>
          );
        })}
      </div>
      <div className={s.labels} style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, columnGap: colGap }}>
        {stages.map((st, k) => {
          const body = (
            <>
              {sequence && <span className={s.step}>{String(k + 1).padStart(2, "0")}{k < n - 1 ? " →" : ""}</span>}
              <span className={s.name}>{st.label}</span>
              <b className="bo-fig">{format(st.v)}</b>
            </>
          );
          return onSelect ? (
            <button key={st.id} type="button" className={s.label} data-active={st.active || undefined} aria-pressed={st.active === true} onClick={() => onSelect(st.id)}>
              {body}
            </button>
          ) : (
            <div key={st.id} className={s.label}>{body}</div>
          );
        })}
      </div>
      <figcaption className={s.key}><i aria-hidden="true" />Each square – {format(unit)}</figcaption>
    </figure>
  );
}
