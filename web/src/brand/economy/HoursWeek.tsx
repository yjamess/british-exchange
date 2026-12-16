"use client";

/**
 * The working week as time (economy-anatomy lab study 05, owner-approved 2026-11-28).
 * Above: the week's 168 hours as squares, the latest average actual weekly hours counted out in
 * solid ink, the hours worked in the first published month but not now in pen hatch — a count,
 * not a timetable. Below: every month of average hours as a calendar in seven stepped tones
 * (shared ToneGrid; months outside the series are blank paper, the provisional month hatched).
 */

import { useId, useMemo } from "react";
import type { Observation } from "@/lib/api";
import { ToneGrid } from "../instrument/ToneGrid";
import { explorerClasses as t } from "../template";
import { useWidth } from "../useWidth";
import w from "./hoursWeek.module.css";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

type M = { m: string; v: number; provisional: boolean };

function monthsOf(rows: Observation[]): M[] {
  return rows
    .filter((r) => r.value != null && Number.isFinite(r.value))
    .sort((a, b) => a.period_start.localeCompare(b.period_start))
    .map((r) => ({ m: r.period_start.slice(0, 7), v: r.value as number, provisional: r.observation_status !== "final" }));
}

/** Rows are three-month averages stored at the middle month: "2026-07" → "Jun–Aug 2026". */
function windowName(ym: string): string {
  const y = Number(ym.slice(0, 4));
  const mid = Number(ym.slice(5, 7)) - 1;
  const at = (k: number) => ({ y: y + Math.floor(k / 12), m: MONTHS[((k % 12) + 12) % 12]!.slice(0, 3) });
  const a = at(mid - 1);
  const b = at(mid + 1);
  return a.y === b.y ? `${a.m}–${b.m} ${b.y}` : `${a.m} ${a.y}–${b.m} ${b.y}`;
}

/** The 168 squares of a week; `hours` solid, the part of `compare` above it hatched. */
export function WeekSquares({ hours, compare, label }: { hours: number; compare: number | null; label: string }) {
  const uid = useId().replace(/:/g, "");
  const [ref, width] = useWidth<HTMLDivElement>(640);
  const cols = 24;
  const rows = 7;
  const gap = 2;
  /* Fill the explorer stage — no pixel cap (old max 26 left a dead strip on the right). */
  const sq = Math.max(6, Math.floor((Math.max(width, 1) - (cols - 1) * gap) / cols));
  const pitch = sq + gap;
  const vbW = cols * pitch - gap;
  const vbH = rows * pitch - gap;
  return (
    <div ref={ref} className={w.week}>
      <svg viewBox={`0 0 ${vbW} ${vbH}`} width="100%" role="img" aria-label={label}>
        <defs>
          <pattern id={`${uid}-h`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="4" height="4" className={w.paper} />
            <line x1="0" y1="0" x2="0" y2="4" className={w.hatch} />
          </pattern>
        </defs>
        {Array.from({ length: cols * rows }, (_, i) => {
          const fill = Math.max(0, Math.min(1, hours - i));
          const was = compare != null ? Math.max(0, Math.min(1, compare - i)) : 0;
          const x = (i % cols) * pitch;
          const y = Math.floor(i / cols) * pitch;
          return (
            <g key={i}>
              <rect x={x + 0.5} y={y + 0.5} width={sq - 1} height={sq - 1} className={w.hour} />
              {was > fill ? (
                <rect x={x + fill * sq} y={y} width={(was - fill) * sq} height={sq} fill={`url(#${uid}-h)`} />
              ) : null}
              {fill > 0 ? <rect x={x} y={y} width={fill * sq} height={sq} className={w.solid} /> : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** Two titled panels for the Explorer stack (`panelClass` = the stack's panel class). */
export function HoursWeek({ rows, panelClass }: { rows: Observation[]; panelClass: string }) {
  const months = useMemo(() => monthsOf(rows), [rows]);
  const map = useMemo(() => new Map(months.map((r) => [r.m, r])), [months]);
  const first = months[0];
  const last = months.at(-1);
  if (!first || !last) return null;
  const y0 = Number(first.m.slice(0, 4));
  const y1 = Number(last.m.slice(0, 4));
  const years = Array.from({ length: y1 - y0 + 1 }, (_, k) => String(y0 + k));
  const key = (r: number, c: number) => `${years[r]}-${String(c + 1).padStart(2, "0")}`;
  return (
    <>
      <section className={panelClass}>
        <h3 className={t.stageTitle}>
          The week&apos;s 168 hours – average hours worked – {windowName(last.m)}
          {last.provisional ? " – provisional" : ""} against {windowName(first.m)} – one square an hour
        </h3>
        <WeekSquares
          hours={last.v}
          compare={first.v > last.v ? first.v : null}
          label={`${last.v.toFixed(1)} of the week's 168 hours worked on average in ${windowName(last.m)}; ${first.v.toFixed(1)} in ${windowName(first.m)}`}
        />
        <ul className={w.key}>
          <li><i data-print="solid" /> Hours worked – {last.m.slice(0, 4)}</li>
          {first.v > last.v ? <li><i data-print="hatch" /> Worked in {first.m.slice(0, 4)}, not now</li> : null}
          <li><i data-print="paper" /> Rest of the week</li>
        </ul>
      </section>
      <section className={panelClass}>
        <h3 className={t.stageTitle}>
          Average actual weekly hours – every month – {first.m.slice(0, 4)}–{last.m.slice(0, 4)} – hours
        </h3>
        <ToneGrid
          label="Average actual weekly hours, every month"
          rowLabel="Year"
          rows={years.map((y) => ({ key: y, label: y }))}
          cols={MONTHS.map((m, k) => ({ key: String(k + 1).padStart(2, "0"), label: m, short: m.slice(0, 1) }))}
          cell={(r, c) => {
            const v = map.get(key(r, c));
            return v ? { v: v.v, provisional: v.provisional } : null;
          }}
          outside={(r, c) => key(r, c) < first.m || key(r, c) > last.m}
          thresholds={[30, 31, 31.5, 32, 32.5, 33]}
          format={(v) => `${v}`}
          printValues={false}
          weight="compact"
          legendTitle="Average actual weekly hours"
          describe={(r, c, cell) => `${MONTHS[c]} ${years[r]}: ${cell ? `${cell.v.toFixed(1)} hours` : "no figure"}`}
          keyExtra={[{ mark: "provisional", label: "Provisional" }]}
          readout={(r, c, cell) =>
            cell ? { head: `${MONTHS[c]} ${years[r]}${cell.provisional ? " – provisional" : ""}`, rows: [{ label: "Average week", value: `${cell.v.toFixed(1)} hours` }] } : null
          }
        />
      </section>
    </>
  );
}
