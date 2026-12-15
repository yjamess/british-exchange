"use client";

/**
 * Study 14b — Born there, living here, refined (owner asked 2026-12-09). Lab only.
 *
 * Same data and reading as 14, three changes:
 *  1. Comb start: on the picked side, threads leave from their own slot along the square's edge,
 *     ordered by the far end, so they never cross where they leave; they hold as a bundle and
 *     fan late.
 *  2. Draw-on: threads grow left to right on each pick, largest first (off for reduced motion).
 *  3. Nested squares: on the far side each square is an outline of its total, with a solid inner
 *     square for the part from the pick, on the same area scale, so the share is drawn, not just printed.
 */

import { useMemo, useState } from "react";
import { band } from "@/brand/map/model";
import { Missing, Study } from "../economy-anatomy/parts";
import { REGIONS, type LabData } from "./data";
import { k, pct, people } from "./parts";
import m from "./migration.module.css";

type Pick = { side: "kind" | "region"; i: number };

const W = 960;
const ROW = 19;
const TOP = 14;
const LX = 236; // left square centre x
const RX = 700; // right square centre x
const SQ_L = 15; // largest left square
const SQ_R = 34; // largest right square (rows are ~100px apart)
const WEIGHT_T = [1000, 5000, 15000, 40000, 100000, 200000];
const WEIGHTS = [0.4, 0.6, 0.85, 1.15, 1.5, 1.9, 2.4];

const km = (v: number) => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)}m` : k(v));
const regionName = (code: string) => REGIONS.find((r) => r.code === code)?.name ?? code;

export function BornLivingB({ data }: { data: LabData }) {
  const br = data.birthRegion;
  const [pick, setPick] = useState<Pick>({ side: "kind", i: 0 });
  const [all, setAll] = useState(false);

  const h = TOP * 2 + br.kinds.length * ROW;
  const ly = (i: number) => TOP + i * ROW + ROW / 2;
  const rGap = (h - TOP * 2) / br.regions.length;
  const ry = (j: number) => TOP + j * rGap + rGap / 2;
  const maxKind = Math.max(1, ...br.kinds.map((x) => x.ew));
  const maxRegion = Math.max(1, ...br.regions.map((c) => br.abroad[c] ?? 0));
  /** Side of a square whose area is v on a scale where `max` fills `full`. */
  const side = (v: number, max: number, full: number) => Math.max(1.5, Math.sqrt(Math.max(0, v) / max) * full);
  const sideL = (i: number) => Math.max(3, side(br.kinds[i]!.ew, maxKind, SQ_L));
  const sideR = (j: number) => Math.max(4, side(br.abroad[br.regions[j]!] ?? 0, maxRegion, SQ_R));

  const lit = useMemo(() => {
    const out: { i: number; j: number; v: number }[] = [];
    br.kinds.forEach((_, i) =>
      br.regions.forEach((_, j) => {
        const v = br.values[i]?.[j];
        if (v == null || v <= 0) return;
        if ((pick.side === "kind" && pick.i === i) || (pick.side === "region" && pick.i === j)) out.push({ i, j, v });
      }),
    );
    return out;
  }, [br, pick]);

  /** Comb slots on the picked square: ordered by the far end's row, spread over its edge. */
  const slot = useMemo(() => {
    const ordered = [...lit].sort((a, b) => (pick.side === "kind" ? a.j - b.j : a.i - b.i));
    const n = ordered.length;
    const span = pick.side === "kind" ? Math.max(sideL(pick.i) - 2, 8) : Math.max(sideR(pick.i) - 4, 12);
    const map = new Map<string, number>();
    ordered.forEach((t, r) => map.set(`${t.i}-${t.j}`, n > 1 ? -span / 2 + (span * r) / (n - 1) : 0));
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lit, pick]);

  const path = (i: number, j: number) => {
    const comb = slot.get(`${i}-${j}`) ?? 0;
    const y0 = ly(i) + (pick.side === "kind" ? comb : 0);
    const y1 = ry(j) + (pick.side === "region" ? comb : 0);
    const x0 = LX + sideL(i) / 2 + 2;
    const x1 = RX - sideR(j) / 2 - 2;
    const dx = x1 - x0;
    // Hold as a bundle near the picked end, fan late toward the far end.
    const [c1, c2] = pick.side === "kind" ? [0.62, 0.5] : [0.5, 0.38];
    return `M${x0},${y0} C${x0 + dx * c1},${y0} ${x0 + dx * c2},${y1} ${x1},${y1}`;
  };
  /** Plain path for the background web (no comb). */
  const webPath = (i: number, j: number) => {
    const x0 = LX + sideL(i) / 2 + 2;
    const x1 = RX - sideR(j) / 2 - 2;
    const mid = (x0 + x1) / 2;
    return `M${x0},${ly(i)} C${mid},${ly(i)} ${mid},${ry(j)} ${x1},${ry(j)}`;
  };

  if (!br.kinds.length) {
    return (
      <Study n="14b" tab="Born abroad" title="Born there, living here – refined" register="dense" from="ONS – Census 2021 (TS012)">
        <Missing what="Country of birth by region" />
      </Study>
    );
  }

  const litValue = (sideKey: "kind" | "region", idx: number) =>
    lit.find((t) => (sideKey === "kind" ? t.i === idx : t.j === idx))?.v ?? null;
  const rank = [...lit].sort((a, b) => b.v - a.v).map((t) => `${t.i}-${t.j}`);
  const best = lit.length ? [...lit].sort((a, b) => b.v - a.v)[0]! : null;

  const lead =
    pick.side === "kind" ? (
      <>
        <b>{people(br.kinds[pick.i]!.ew)}</b> people born in {br.kinds[pick.i]!.name} lived in England and Wales on Census Day 2021.
        {best ? (
          <>
            {" "}The most, <b>{people(best.v)}</b> ({pct((best.v / br.kinds[pick.i]!.ew) * 100)}), lived in {regionName(br.regions[best.j]!)}.
          </>
        ) : null}
      </>
    ) : (
      <>
        <b>{people(br.abroad[br.regions[pick.i]!] ?? 0)}</b> people living in {regionName(br.regions[pick.i]!)} were born outside the UK.
        {best ? (
          <>
            {" "}The largest group, <b>{people(best.v)}</b>, were born in {br.kinds[best.i]!.name}.
          </>
        ) : null}
      </>
    );

  const key = (e: React.KeyboardEvent, p: Pick) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setPick(p);
    }
  };

  /** Outline of the total with a solid inner square for the picked part, same area scale. */
  const nested = (cx: number, cy: number, total: number, part: number | null, max: number, full: number, min: number) => {
    const o = Math.max(min, side(total, max, full));
    if (part == null) return <rect x={cx - o / 2} y={cy - o / 2} width={o} height={o} className={m.bl_sq} />;
    const inner = Math.min(o, side(part, max, full));
    return (
      <>
        <rect x={cx - o / 2 + 0.5} y={cy - o / 2 + 0.5} width={o - 1} height={o - 1} className={m.blb_outline} />
        <rect x={cx - o / 2} y={cy + o / 2 - inner} width={inner} height={inner} className={m.bl_sq} />
      </>
    );
  };

  const from = (
    <>
      Same source and reading as 14 (ONS – Census 2021, TS012 and TS015, usual residents on Census Day, England and Wales). Changes:
      threads leave the picked square in order, so they never cross where they start; they draw on, largest first; and on the far side
      each square is an outline of its total with a solid square for the part from the pick, on the same area scale.
    </>
  );

  return (
    <Study n="14b" tab="Born abroad" title="Born there, living here – refined" register="dense" from={from}>
      <div className={m.controls}>
        <p className={m.bl_lead}>{lead}</p>
        <label className={m.bl_toggle}>
          <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> All threads
        </label>
      </div>
      <div className={m.bl_heads}>
        <span>Born in</span>
        <span>Lives in</span>
      </div>
      <svg className={m.bl} viewBox={`0 0 ${W} ${h}`} role="group" aria-label="Country of birth to region of residence, Census 2021">
        {all ? (
          <g className={m.bl_web}>
            {br.kinds.map((_, i) =>
              br.regions.map((_, j) => {
                const v = br.values[i]?.[j];
                if (v == null || v < WEIGHT_T[0]!) return null;
                return <path key={`${i}-${j}`} d={webPath(i, j)} strokeWidth={WEIGHTS[band(v, WEIGHT_T) ?? 0]! * 0.5} />;
              }),
            )}
          </g>
        ) : null}
        <g className={m.bl_lit} key={`${pick.side}-${pick.i}`}>
          {lit.map((t) => {
            const id = `${t.i}-${t.j}`;
            return (
              <path
                key={id}
                d={path(t.i, t.j)}
                pathLength={1}
                className={m.blb_draw}
                style={{ animationDelay: `${Math.min(rank.indexOf(id), 20) * 28}ms` }}
                strokeWidth={WEIGHTS[band(t.v, WEIGHT_T) ?? 0]}
              />
            );
          })}
        </g>

        {br.kinds.map((kd, i) => {
          const on = pick.side === "kind" && pick.i === i;
          const v = pick.side === "region" ? litValue("kind", i) : null;
          const dim = pick.side === "kind" ? !on : v == null;
          return (
            <g
              key={kd.kind}
              className={m.bl_row}
              data-on={on || undefined}
              data-dim={dim || undefined}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={`${kd.name}: ${people(kd.ew)}`}
              onClick={() => setPick({ side: "kind", i })}
              onKeyDown={(e) => key(e, { side: "kind", i })}
            >
              <rect x={0} y={ly(i) - ROW / 2} width={LX + SQ_L} height={ROW} className={m.bl_hit} />
              <text x={LX - SQ_L / 2 - 8} y={ly(i)} textAnchor="end" className={m.bl_name}>
                {kd.name}
              </text>
              <text x={LX - SQ_L / 2 - 158} y={ly(i)} textAnchor="end" className={m.bl_fig}>
                {v != null ? k(v) : k(kd.ew)}
              </text>
              {nested(LX, ly(i), kd.ew, pick.side === "region" ? v : null, maxKind, SQ_L, 3)}
            </g>
          );
        })}

        {br.regions.map((code, j) => {
          const on = pick.side === "region" && pick.i === j;
          const v = pick.side === "kind" ? litValue("region", j) : null;
          const total = br.abroad[code] ?? 0;
          return (
            <g
              key={code}
              className={m.bl_row}
              data-on={on || undefined}
              data-dim={pick.side === "region" && !on ? true : undefined}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={`${regionName(code)}: ${people(total)} born outside the UK`}
              onClick={() => setPick({ side: "region", i: j })}
              onKeyDown={(e) => key(e, { side: "region", i: j })}
            >
              <rect x={RX - SQ_R / 2 - 4} y={ry(j) - rGap / 2} width={W - RX + SQ_R} height={rGap} className={m.bl_hit} />
              {nested(RX, ry(j), total, pick.side === "kind" ? v : null, maxRegion, SQ_R, 4)}
              <text x={RX + SQ_R / 2 + 12} y={ry(j) - 7} className={m.bl_name}>
                {regionName(code)}
              </text>
              <text x={RX + SQ_R / 2 + 12} y={ry(j) + 9} className={m.bl_fig}>
                {v != null ? `${people(v)} of ${km(total)} born abroad` : `${km(total)} born abroad`}
              </text>
            </g>
          );
        })}
      </svg>
    </Study>
  );
}
