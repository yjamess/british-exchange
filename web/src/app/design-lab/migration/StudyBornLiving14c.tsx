"use client";

/**
 * Study 14c — Born there, living here, with place icons (owner asked 2026-12-09). Lab only.
 *
 * 14b with the square markers replaced by place outlines: each country of birth by its world-map
 * outline, each region (and Wales) by its boundary. Icons are a fixed size: they name the place,
 * they are not sized by value. Every icon starts as an outline; the picked one fills solid, and on
 * the far side each icon fills from the bottom to the share of that birthplace's people who live there
 * (the same share the lead prints), with a smooth rise. Threads keep 14b's comb and draw-on.
 */

import { useId, useMemo, useState } from "react";
import { band } from "@/brand/map/model";
import { WORLD_COUNTRY_SHAPES } from "@/brand/map/WorldChoropleth";
import { REGION_SHAPES, UK_NATION_SHAPES } from "@/brand/map/RegionMap";
import { Missing, Study } from "../economy-anatomy/parts";
import { REGIONS, type LabData } from "./data";
import { k, pct, people } from "./parts";
import m from "./migration.module.css";

type Pick = { side: "kind" | "region"; i: number };
type Shape = { path: string; bounds: [number, number, number, number] };

const W = 960;
const ROW = 22;
const TOP = 14;
const LX = 236; // left icon centre x
const RX = 700; // right icon centre x
const ICON_L = 18;
const ICON_R = 40;
const WEIGHT_T = [1000, 5000, 15000, 40000, 100000, 200000];
const WEIGHTS = [0.4, 0.6, 0.85, 1.15, 1.5, 1.9, 2.4];

/**
 * Icon crop: keep the main landmass and pieces near it (Corsica, New Zealand's two islands), drop
 * far-flung parts (French Guiana, Alaska, Hawaii) that would shrink the icon to dots.
 */
function mainland(shape: Shape): Shape {
  const parts = shape.path.split(/(?=M)/).filter(Boolean).map((d) => {
    const n = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let q = 0; q + 1 < n.length; q += 2) {
      x0 = Math.min(x0, n[q]!); x1 = Math.max(x1, n[q]!); y0 = Math.min(y0, n[q + 1]!); y1 = Math.max(y1, n[q + 1]!);
    }
    return { d, b: [x0, y0, x1, y1] as [number, number, number, number], area: (x1 - x0) * (y1 - y0) };
  });
  if (parts.length < 2) return shape;
  const big = parts.reduce((a, b) => (b.area > a.area ? b : a));
  const reach = Math.max(big.b[2] - big.b[0], big.b[3] - big.b[1]) * 0.6;
  const near = parts.filter(
    (p) => p.b[0] < big.b[2] + reach && p.b[2] > big.b[0] - reach && p.b[1] < big.b[3] + reach && p.b[3] > big.b[1] - reach,
  );
  const bounds: [number, number, number, number] = [
    Math.min(...near.map((p) => p.b[0])), Math.min(...near.map((p) => p.b[1])),
    Math.max(...near.map((p) => p.b[2])), Math.max(...near.map((p) => p.b[3])),
  ];
  return { path: near.map((p) => p.d).join(""), bounds };
}

const COUNTRY = new Map<string, Shape>(WORLD_COUNTRY_SHAPES.map((s) => [s.id, mainland(s)]));
const REGION = new Map<string, Shape>([...REGION_SHAPES, ...UK_NATION_SHAPES].map((s) => [s.code, s]));

const km = (v: number) => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)}m` : k(v));
const regionName = (code: string) => REGIONS.find((r) => r.code === code)?.name ?? code;

/**
 * A place outline in a fixed box. `fill` is 0–1: the ink rises from the bottom of the shape's
 * bounds to that height. Places too small for the world map (Singapore, Hong Kong) use a square.
 */
function PlaceIcon({
  id,
  shape,
  cx,
  cy,
  box,
  fill,
  label,
}: {
  id: string;
  shape: Shape | undefined;
  cx: number;
  cy: number;
  box: number;
  fill: number;
  label: string;
}) {
  const [x0, y0, x1, y1] = shape?.bounds ?? [0, 0, 10, 10];
  const pad = Math.max(x1 - x0, y1 - y0) * 0.04;
  const vb = `${x0 - pad} ${y0 - pad} ${x1 - x0 + pad * 2} ${y1 - y0 + pad * 2}`;
  const d = shape?.path ?? "M2,2 H8 V8 H2 Z";
  return (
    <svg x={cx - box / 2} y={cy - box / 2} width={box} height={box} viewBox={shape ? vb : "0 0 10 10"} overflow="visible" aria-label={label} role="img">
      <defs>
        <clipPath id={id}>
          <path d={d} />
        </clipPath>
      </defs>
      <path d={d} className={m.blc_base} vectorEffect="non-scaling-stroke" />
      {/* Clip on the group, scale the rect inside it, so the clip itself never scales. */}
      <g clipPath={`url(#${id})`}>
        <rect
          x={shape ? x0 - pad : 0}
          y={shape ? y0 - pad : 0}
          width={shape ? x1 - x0 + pad * 2 : 10}
          height={shape ? y1 - y0 + pad * 2 : 10}
          className={m.blc_fill}
          style={{ transform: `scaleY(${Math.max(0, Math.min(1, fill))})` }}
        />
      </g>
      <path d={d} className={m.blc_line} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function BornLivingC({ data }: { data: LabData }) {
  const br = data.birthRegion;
  const uid = useId().replace(/:/g, "");
  const [pick, setPick] = useState<Pick>({ side: "kind", i: 0 });
  const [all, setAll] = useState(false);

  const h = TOP * 2 + br.kinds.length * ROW;
  const ly = (i: number) => TOP + i * ROW + ROW / 2;
  const rGap = (h - TOP * 2) / br.regions.length;
  const ry = (j: number) => TOP + j * rGap + rGap / 2;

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

  const slot = useMemo(() => {
    const ordered = [...lit].sort((a, b) => (pick.side === "kind" ? a.j - b.j : a.i - b.i));
    const n = ordered.length;
    const span = pick.side === "kind" ? ICON_L - 4 : ICON_R - 12;
    const map = new Map<string, number>();
    ordered.forEach((t, r) => map.set(`${t.i}-${t.j}`, n > 1 ? -span / 2 + (span * r) / (n - 1) : 0));
    return map;
  }, [lit, pick]);

  const x0 = LX + ICON_L / 2 + 4;
  const x1 = RX - ICON_R / 2 - 4;
  const path = (i: number, j: number) => {
    const comb = slot.get(`${i}-${j}`) ?? 0;
    const y0 = ly(i) + (pick.side === "kind" ? comb : 0);
    const y1 = ry(j) + (pick.side === "region" ? comb : 0);
    const dx = x1 - x0;
    const [c1, c2] = pick.side === "kind" ? [0.62, 0.5] : [0.5, 0.38];
    return `M${x0},${y0} C${x0 + dx * c1},${y0} ${x0 + dx * c2},${y1} ${x1},${y1}`;
  };
  const webPath = (i: number, j: number) => {
    const mid = (x0 + x1) / 2;
    return `M${x0},${ly(i)} C${mid},${ly(i)} ${mid},${ry(j)} ${x1},${ry(j)}`;
  };

  if (!br.kinds.length) {
    return (
      <Study n="14c" tab="Born abroad" title="Born there, living here – place icons" register="dense" from="ONS – Census 2021 (TS012)">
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

  const from = (
    <>
      Same source and reading as 14 (ONS – Census 2021, TS012 and TS015, usual residents on Census Day, England and Wales). Markers are
      place outlines at one size – Natural Earth 110m countries (Singapore and Hong Kong are too small for it and show a square) and ONS
      region and nation boundaries. The picked place fills solid; each place on the other side fills from the bottom to the share of that
      birthplace&rsquo;s people living there. Threads as 14b.
    </>
  );

  return (
    <Study n="14c" tab="Born abroad" title="Born there, living here – place icons" register="dense" from={from}>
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
          const fill = on ? 1 : v != null ? v / kd.ew : 0;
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
              <rect x={0} y={ly(i) - ROW / 2} width={LX + ICON_L} height={ROW} className={m.bl_hit} />
              <text x={LX - ICON_L / 2 - 10} y={ly(i)} textAnchor="end" className={m.bl_name}>
                {kd.name}
              </text>
              <text x={LX - ICON_L / 2 - 160} y={ly(i)} textAnchor="end" className={m.bl_fig}>
                {v != null ? `${k(v)} · ${pct((v / kd.ew) * 100, 0)}` : k(kd.ew)}
              </text>
              <PlaceIcon id={`${uid}k${i}`} shape={COUNTRY.get(kd.iso3)} cx={LX} cy={ly(i)} box={ICON_L} fill={fill} label={`Outline of ${kd.name}`} />
            </g>
          );
        })}

        {br.regions.map((code, j) => {
          const on = pick.side === "region" && pick.i === j;
          const v = pick.side === "kind" ? litValue("region", j) : null;
          const total = br.abroad[code] ?? 0;
          const share = v != null ? v / br.kinds[pick.i]!.ew : null;
          const fill = on ? 1 : (share ?? 0);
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
              <rect x={RX - ICON_R / 2 - 4} y={ry(j) - rGap / 2} width={W - RX + ICON_R} height={rGap} className={m.bl_hit} />
              <PlaceIcon id={`${uid}r${j}`} shape={REGION.get(code)} cx={RX} cy={ry(j)} box={ICON_R} fill={fill} label={`Outline of ${regionName(code)}`} />
              <text x={RX + ICON_R / 2 + 14} y={ry(j) - 7} className={m.bl_name}>
                {regionName(code)}
              </text>
              <text x={RX + ICON_R / 2 + 14} y={ry(j) + 9} className={m.bl_fig}>
                {v != null && share != null ? `${people(v)} · ${pct(share * 100, 0)}` : `${km(total)} born abroad`}
              </text>
            </g>
          );
        })}
      </svg>
    </Study>
  );
}
