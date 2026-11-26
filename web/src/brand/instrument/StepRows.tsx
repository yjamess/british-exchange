"use client";

import i from "./instrument.module.css";
import s from "./stepRows.module.css";

/**
 * Step rows — a flow read top to bottom on one scale, in the RankBars row grammar.
 * A total row is a solid bar from zero. A step row is a hatched bar hanging from the running total:
 * a positive step is taken off (the bar ends where the previous total stood), a negative step adds.
 * The running total is never forced to meet the next published total; any gap is the caller's to show.
 * For balances whose parts are published (an energy balance, a budget, a bill broken into costs).
 */
export type StepRow = {
  id: string;
  label: string;
  /** Total rows: the level. Step rows: the amount taken off (negative = added). */
  v: number;
  kind: "total" | "step";
};

export function StepRows({ rows, format, label, keyLabels }: {
  rows: StepRow[];
  format: (v: number) => string;
  label: string;
  /** Words for the two marks in the key under the rows. */
  keyLabels: { total: string; step: string };
}) {
  let run = 0;
  const placed = rows.map((r) => {
    if (r.kind === "total") {
      run = r.v;
      return { ...r, lo: Math.min(0, r.v), hi: Math.max(0, r.v) };
    }
    const before = run;
    run = before - r.v;
    return { ...r, lo: Math.min(before, run), hi: Math.max(before, run) };
  });
  const span = Math.max(...placed.map((p) => p.hi), 1e-9);
  return (
    <figure className={i.rank} aria-label={label}>
      {placed.map((p) => (
        <div key={p.id} className={i.rankRow}>
          <span>{p.label}</span>
          <span className={i.rankTrack}>
            <i
              className={p.kind === "step" ? s.step : undefined}
              style={{ left: `${(p.lo / span) * 100}%`, width: `${((p.hi - p.lo) / span) * 100}%` }}
            />
          </span>
          <b className="bo-fig">{p.kind === "step" ? `${p.v > 0 ? "−" : "+"}${format(Math.abs(p.v))}` : format(p.v)}</b>
        </div>
      ))}
      <figcaption className={s.key}>
        <span><i aria-hidden="true" />{keyLabels.total}</span>
        <span><i aria-hidden="true" data-step="" />{keyLabels.step}</span>
      </figcaption>
    </figure>
  );
}
