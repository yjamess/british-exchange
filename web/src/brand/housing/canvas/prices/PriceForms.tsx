"use client";

/**
 * Prices › Property types: the matched dwelling plates standing at their average price on one
 * scale (owner-approved plate ladder). Prices › Transactions: monthly sales on the shared
 * ToneGrid (map tones and legend), with each year's total counted out in squares.
 */

import { useMemo } from "react";
import { DWELLING_PLATES } from "../../../Plate";
import { fmt, type Pt } from "../../../data";
import { ToneGrid } from "../../../instrument/ToneGrid";
import { useTweened } from "../../../instrument/motion";
import { equalBreaks } from "../../../map/model";
import type { ChartSeries } from "../../../instrument/TimeChart";
import s from "./priceForms.module.css";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const PLATE_FOR: Record<string, keyof typeof DWELLING_PLATES> = {
  detached: "detached",
  "semi-detached": "semi-detached",
  terraced: "terraced",
  flat: "purpose-built-flat",
};
const monthOf = (t: number) => Math.round((t - Math.floor(t)) * 12);
const whenOf = (t: number) => `${MONTHS[monthOf(t)]} ${Math.floor(t + 1e-6)}`;

/** Month of the latest observation across the series, for the panel title. */
export function plateLadderWhen(series: ChartSeries[]): string {
  const t = Math.max(...series.map((l) => l.points.at(-1)?.t ?? -Infinity));
  return Number.isFinite(t) ? whenOf(t) : "";
}

/* ——— Property types: plates at their price ——— */
export function PlateLadder({ series }: { series: ChartSeries[] }) {
  const latest = series
    .map((line) => ({ line, pt: line.points.at(-1) }))
    .filter((x): x is { line: ChartSeries; pt: Pt } => x.pt != null)
    .sort((a, b) => a.pt.v - b.pt.v);
  const max = Math.max(0, ...latest.map((x) => x.pt.v));
  const step = max > 400_000 ? 100_000 : 50_000;
  const top = Math.max(step, Math.ceil(max / step) * step);
  // Heights retime like the charts (RETIME_MS, easeInOut); reduced motion jumps.
  const target = useMemo(
    () => Object.fromEntries(latest.map((x) => [x.line.id, x.pt.v / top])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [latest.map((x) => `${x.line.id}:${x.pt.v}`).join("|"), top],
  );
  const share = useTweened(target);
  if (latest.length === 0) return null;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const when = whenOf(latest[0]!.pt.t);
  return (
    <figure className={s.ladder} aria-label={`Average price by property type, ${when}: ${latest.map((x) => `${x.line.label} ${fmt.gbp(x.pt.v)}`).join(", ")}`}>
      <div className={s.plot}>
        <div className={s.axis} aria-hidden="true">
          {ticks.map((v) => (
            <span key={v} style={{ bottom: `${(v / top) * 100}%` }}>{fmt.gbpCompact(v)}</span>
          ))}
        </div>
        <div className={s.rungs}>
          {ticks.map((v) => <i key={v} className={s.grid} style={{ bottom: `${(v / top) * 100}%` }} aria-hidden="true" />)}
          {latest.map(({ line, pt }, i) => {
            const plate = DWELLING_PLATES[PLATE_FOR[line.id] ?? "other"];
            return (
              <div key={line.id} className={s.rung}>
                <div className={s.lift} style={{ height: `${(share?.[line.id] ?? pt.v / top) * 100}%` }}>
                  <span className={`bo-fig ${s.price}`} data-side={i === latest.length - 1 ? "left" : undefined}>{fmt.gbp(pt.v)}</span>
                  <span
                    className={s.plate}
                    style={{ maskImage: `url(${plate.src})`, WebkitMaskImage: `url(${plate.src})` }}
                    aria-hidden="true"
                  />
                  <span className={s.mark} aria-hidden="true" />
                  <span className={s.stem} aria-hidden="true" />
                </div>
                <span className={s.name} aria-hidden="true">
                  {line.label}
                  <b className={`bo-fig ${s.namePrice}`}>{fmt.gbp(pt.v)}</b>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </figure>
  );
}

/* ——— Transactions: calendar of monthly sales ——— */

/** Nice square unit from the busiest year — about ten squares, never a fixed 50k. */
function salesSquareUnit(maxTotal: number): number {
  if (maxTotal <= 0) return 10_000;
  const raw = maxTotal / 10;
  const exp = Math.floor(Math.log10(raw));
  const mag = 10 ** exp;
  const n = raw / mag;
  const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return Math.max(1_000, Math.round(nice * mag));
}

function yearTotal(row: (Pt | undefined)[]) {
  return row.reduce((a, p) => a + (p?.v ?? 0), 0);
}

export function SalesCalendar({ points }: { points: Pt[] }) {
  const { years, byYear, thresholds, unit, maxSquares } = useMemo(() => {
    const byYear = new Map<number, (Pt | undefined)[]>();
    for (const p of points) {
      const y = Math.floor(p.t + 1e-6);
      const row = byYear.get(y) ?? new Array<Pt | undefined>(12).fill(undefined);
      row[monthOf(p.t)] = p;
      byYear.set(y, row);
    }
    const years = [...byYear.keys()].sort((a, b) => a - b);
    const totals = years.map((y) => yearTotal(byYear.get(y)!));
    const unit = salesSquareUnit(Math.max(0, ...totals));
    return {
      years,
      byYear,
      thresholds: equalBreaks(points.filter((p) => !p.provisional).map((p) => p.v)),
      unit,
      maxSquares: Math.max(1, ...totals.map((t) => Math.floor(t / unit))),
    };
  }, [points]);
  if (points.length === 0) return null;

  const monthReadout = (ri: number, ci: number, c: { v: number; provisional?: boolean } | null) => {
    const y = years[ri]!;
    const row = byYear.get(y)!;
    const total = yearTotal(row);
    const prev = byYear.get(y - 1)?.[ci];
    if (c == null) {
      return {
        head: `${MONTHS[ci]} ${y}`,
        rows: [{ label: "Sales in the month", value: "No figure" }],
      };
    }
    const yoy =
      prev && prev.v > 0 ? ((c.v / prev.v - 1) * 100) : null;
    return {
      head: `${MONTHS[ci]} ${y}${c.provisional ? " – provisional" : ""}`,
      rows: [
        { label: "Sales in the month", value: fmt.count(Math.round(c.v)) },
        {
          label: "Share of the year",
          value: total > 0 ? `${((c.v / total) * 100).toFixed(1)}%` : "—",
        },
        ...(yoy != null
          ? [{ label: `Vs ${MONTHS[ci]} ${y - 1}`, value: fmt.pctSigned(yoy) }]
          : []),
      ],
    };
  };

  const trailReadout = (ri: number) => {
    const y = years[ri]!;
    const row = byYear.get(y)!;
    const total = yearTotal(row);
    const complete = row.every((p) => p != null);
    const months = row.filter((p) => p != null).length;
    const prevTotal = byYear.has(y - 1) ? yearTotal(byYear.get(y - 1)!) : null;
    const yoy = prevTotal != null && prevTotal > 0 ? ((total / prevTotal - 1) * 100) : null;
    return {
      head: `${y}${complete ? "" : " – so far"}`,
      rows: [
        { label: "Sales in the year", value: fmt.count(Math.round(total)) },
        { label: "Months with a figure", value: `${months} of 12` },
        ...(yoy != null ? [{ label: `Vs ${y - 1}`, value: fmt.pctSigned(yoy) }] : []),
        { label: "Each square", value: fmt.countCompact(unit) },
      ],
    };
  };

  return (
    <ToneGrid
      label="Monthly house sales recorded in the UK House Price Index, by year and month"
      rowLabel="Year"
      rows={years.map((y) => ({ key: String(y), label: String(y) }))}
      cols={MONTHS.map((m) => ({ key: m, label: m, short: m.slice(0, 1) }))}
      cell={(ri, ci) => {
        const p = byYear.get(years[ri]!)![ci];
        return p ? { v: p.v, provisional: p.provisional } : null;
      }}
      thresholds={thresholds}
      format={(v) => fmt.countCompact(Math.round(v))}
      cellFormat={fmt.count}
      printValues={false}
      weight="stage"
      legendTitle="Sales in the month"
      describe={(ri, ci, c) =>
        `${MONTHS[ci]} ${years[ri]} – ${c ? `${fmt.count(c.v)} sales${c.provisional ? " – provisional" : ""}` : "no figure"}`
      }
      readout={monthReadout}
      trailReadout={trailReadout}
      trailing={{
        head: "Sales in the year",
        cell: (ri) => {
          const row = byYear.get(years[ri]!)!;
          const total = yearTotal(row);
          const complete = row.every((p) => p != null);
          const n = Math.floor(total / unit);
          return (
            <span className={s.trailBody} title={`${years[ri]} – ${fmt.count(total)} sales${complete ? "" : " so far"}`}>
              <span className={s.squares} style={{ ["--n" as string]: maxSquares }} aria-hidden="true">
                {Array.from({ length: n }, (_, k) => (
                  <i key={k} data-open={complete ? undefined : "true"} />
                ))}
              </span>
              <span className={s.totalFig}>
                {fmt.countCompact(total)}
                {complete ? "" : " so far"}
              </span>
            </span>
          );
        },
      }}
      keyExtra={[
        { mark: "provisional", label: "Provisional" },
        { mark: "missing", label: "No figure" },
        { mark: "square", label: `${fmt.countCompact(unit)} sales in the year` },
      ]}
    />
  );
}
