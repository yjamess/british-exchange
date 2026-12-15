"use client";

/**
 * Study 14 — Born there, living here (Census 2021, TS012). Lab only.
 *
 * Two ledgers: the forty largest named birthplaces (left) and the ten regions of England and
 * Wales (right). Threads are drawn only for the picked birthplace or region; "All threads" shows
 * the whole web in a pale tone for comparison with the reference. Threads are residents on Census
 * Day, not moves: nothing here says when or how anyone arrived. Square markers, no circles.
 */

import { useMemo, useState } from "react";
import { band } from "@/brand/map/model";
import { Missing, Study } from "../economy-anatomy/parts";
import { REGIONS, type LabData } from "./data";
import { k, pct, people } from "./parts";
import m from "./migration.module.css";

type Pick = { side: "kind"; i: number } | { side: "region"; i: number };

const W = 960;
const ROW = 19;
const TOP = 12;
const LX = 236; // left marker x (labels end before it)
const RX = 700; // right marker x
const MAXSQ = 13;
/** Stepped thread weights by residents (six breaks → seven weights). */
const WEIGHT_T = [1000, 5000, 15000, 40000, 100000, 200000];
const WEIGHTS = [0.4, 0.6, 0.85, 1.15, 1.5, 1.9, 2.4];

/** Millions read as 3.6m, not 3576k. */
const km = (v: number) => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)}m` : k(v));

const regionName = (code: string) => REGIONS.find((r) => r.code === code)?.name ?? code;

export function BornLiving({ data }: { data: LabData }) {
  const br = data.birthRegion;
  const [pick, setPick] = useState<Pick>({ side: "kind", i: 0 });
  const [all, setAll] = useState(false);

  const h = TOP * 2 + br.kinds.length * ROW;
  const ly = (i: number) => TOP + i * ROW + ROW / 2;
  const rGap = (h - TOP * 2) / br.regions.length;
  const ry = (j: number) => TOP + j * rGap + rGap / 2;
  const maxKind = Math.max(1, ...br.kinds.map((x) => x.ew));
  const maxRegion = Math.max(1, ...br.regions.map((c) => br.abroad[c] ?? 0));
  const sq = (v: number, max: number) => Math.max(2, Math.sqrt(v / max) * MAXSQ);

  const path = (i: number, j: number) => {
    const x0 = LX + MAXSQ / 2 + 4;
    const x1 = RX - MAXSQ / 2 - 4;
    const mid = (x0 + x1) / 2;
    return `M${x0},${ly(i)} C${mid},${ly(i)} ${mid},${ry(j)} ${x1},${ry(j)}`;
  };

  const lit = useMemo(() => {
    const out: { i: number; j: number; v: number }[] = [];
    br.kinds.forEach((_, i) =>
      br.regions.forEach((_, j) => {
        const v = br.values[i]?.[j];
        if (v == null || v <= 0) return;
        if ((pick.side === "kind" && pick.i === i) || (pick.side === "region" && pick.i === j)) out.push({ i, j, v });
      }),
    );
    return out.sort((a, b) => a.v - b.v);
  }, [br, pick]);

  if (!br.kinds.length) {
    return (
      <Study n="14" tab="Born abroad" title="Born there, living here" register="dense" from="ONS – Census 2021 (TS012)">
        <Missing what="Country of birth by region" />
      </Study>
    );
  }

  const litValue = (side: "kind" | "region", idx: number) =>
    lit.find((t) => (side === "kind" ? t.i === idx : t.j === idx))?.v ?? null;

  const lead = (() => {
    if (pick.side === "kind") {
      const kd = br.kinds[pick.i]!;
      const best = [...lit].sort((a, b) => b.v - a.v)[0];
      return (
        <>
          <b>{people(kd.ew)}</b> people born in {kd.name} lived in England and Wales on Census Day 2021.
          {best ? (
            <>
              {" "}The most, <b>{people(best.v)}</b> ({pct((best.v / kd.ew) * 100)}), lived in {regionName(br.regions[best.j]!)}.
            </>
          ) : null}
        </>
      );
    }
    const code = br.regions[pick.i]!;
    const best = [...lit].sort((a, b) => b.v - a.v)[0];
    return (
      <>
        <b>{people(br.abroad[code] ?? 0)}</b> people living in {regionName(code)} were born outside the UK.
        {best ? (
          <>
            {" "}The largest group, <b>{people(best.v)}</b>, were born in {br.kinds[best.i]!.name}.
          </>
        ) : null}
      </>
    );
  })();

  const key = (e: React.KeyboardEvent, p: Pick) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setPick(p);
    }
  };

  const from = (
    <>
      ONS – Census 2021, country of birth, detailed (TS012) and year of arrival (TS015) – usual residents on Census Day, 21 March 2021 –
      England and Wales only (Scotland and Northern Ireland ran separate censuses with different birthplace lists). Left: the {br.kinds.length} countries the census
      names individually, largest first. Right: people born outside the UK in each region. A thread is people born in that country who
      lived in that region – where people live, not a yearly move. Weights are stepped at {WEIGHT_T.map(k).join(" / ")}. Study: the
      peoplemovin two-column form in one ink, threads only on a pick; &ldquo;All threads&rdquo; shows the full web for comparison.
    </>
  );

  return (
    <Study n="14" tab="Born abroad" title="Born there, living here" register="dense" from={from}>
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
                return <path key={`${i}-${j}`} d={path(i, j)} strokeWidth={WEIGHTS[band(v, WEIGHT_T) ?? 0]! * 0.5} />;
              }),
            )}
          </g>
        ) : null}
        <g className={m.bl_lit}>
          {lit.map((t) => (
            <path key={`${t.i}-${t.j}`} d={path(t.i, t.j)} strokeWidth={WEIGHTS[band(t.v, WEIGHT_T) ?? 0]} />
          ))}
        </g>

        {br.kinds.map((kd, i) => {
          const on = pick.side === "kind" && pick.i === i;
          const v = pick.side === "region" ? litValue("kind", i) : null;
          const dim = pick.side === "kind" ? !on : v == null;
          const s = sq(kd.ew, maxKind);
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
              <rect x={0} y={ly(i) - ROW / 2} width={LX + MAXSQ} height={ROW} className={m.bl_hit} />
              <text x={LX - MAXSQ / 2 - 8} y={ly(i)} textAnchor="end" className={m.bl_name}>
                {kd.name}
              </text>
              <text x={LX - MAXSQ / 2 - 8 - 150} y={ly(i)} textAnchor="end" className={m.bl_fig}>
                {v != null ? k(v) : k(kd.ew)}
              </text>
              <rect x={LX - s / 2} y={ly(i) - s / 2} width={s} height={s} className={m.bl_sq} />
            </g>
          );
        })}

        {br.regions.map((code, j) => {
          const on = pick.side === "region" && pick.i === j;
          const v = pick.side === "kind" ? litValue("region", j) : null;
          const total = br.abroad[code] ?? 0;
          const s = sq(total, maxRegion);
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
              <rect x={RX - MAXSQ} y={ry(j) - rGap / 2} width={W - RX + MAXSQ} height={rGap} className={m.bl_hit} />
              <rect x={RX - s / 2} y={ry(j) - s / 2} width={s} height={s} className={m.bl_sq} />
              <text x={RX + MAXSQ / 2 + 10} y={ry(j) - 3} className={m.bl_name}>
                {regionName(code)}
              </text>
              <text x={RX + MAXSQ / 2 + 10} y={ry(j) + 12} className={m.bl_fig}>
                {v != null ? `${people(v)} of ${km(total)} born abroad` : `${km(total)} born abroad`}
              </text>
            </g>
          );
        })}
      </svg>
    </Study>
  );
}
