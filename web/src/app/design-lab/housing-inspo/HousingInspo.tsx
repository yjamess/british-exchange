"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import s from "./inspo.module.css";
import { Round2 } from "./Round2";
import { Round3, type WeekCostRow } from "./Round3";
import type { Pt } from "@/brand/data";
import type { HousingV1 } from "@/brand/housing/load";

/* Housing · Renting & Prices — inspiration board. MOCK DATA throughout: shapes only, not figures.
   Small vignettes of chart forms from The Pudding, RAWGraphs and the FT Visual Vocabulary,
   drawn in the Exchange's one ink. Lab only. */

let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const r1 = (n: number) => Math.round(n * 10) / 10;

const REGIONS = ["London", "South East", "East", "South West", "West Midlands", "East Midlands", "North West", "Yorkshire", "North East", "Wales", "Scotland", "N. Ireland"];

function Tile({ n, title, forWhat, from, wide, children }: { n: string; title: string; forWhat: string; from: string; wide?: boolean; children: ReactNode }) {
  return (
    <article className={s.tile} data-wide={wide || undefined}>
      <header>
        <span className={s.n}>{n}</span>
        <span className={s.for}>{forWhat}</span>
      </header>
      <h2>{title}</h2>
      <div className={s.art}>{children}</div>
      <p className={s.from}>{from}</p>
    </article>
  );
}

/* 01 · Beeswarm: every local authority as a dot, years re-sort the swarm */
function Swarm() {
  const [y, setY] = useState<0 | 1>(1);
  const data = useMemo(() => {
    seed = 3;
    return Array.from({ length: 160 }, (_, i) => {
      const a = 520 + Math.pow(rnd(), 2.2) * 900;
      const b = a * (1.25 + rnd() * 0.45) + (i < 12 ? 400 : 0);
      return { i, v: [a, b] as const, you: i === 37 };
    });
  }, []);
  const W = 560, H = 170, x = (v: number) => 20 + ((v - 450) / (2900 - 450)) * (W - 40);
  const layout = (k: 0 | 1) => {
    const placed: { x: number; y: number }[] = [];
    const out = new Map<number, { x: number; y: number }>();
    [...data].sort((a, b) => a.v[k] - b.v[k]).forEach((d) => {
      const X = x(d.v[k]);
      let Y = 0, step = 0;
      while (placed.some((p) => Math.hypot(p.x - X, p.y - Y) < 6.4)) { step++; Y = (step % 2 ? 1 : -1) * Math.ceil(step / 2) * 3.4; }
      placed.push({ x: X, y: Y });
      out.set(d.i, { x: r1(X), y: r1(Y) });
    });
    return out;
  };
  const L = useMemo(() => [layout(0), layout(1)], []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Tile n="01" title="Where your rent sits among 360 places" forWhat="Renting" from="Beeswarm, after The Pudding's salary pieces and RAWGraphs. Each dot a local authority; switching year makes the whole swarm walk right." wide>
      <div className={s.toggle}>
        <button aria-pressed={y === 0} onClick={() => setY(0)}>2015</button>
        <button aria-pressed={y === 1} onClick={() => setY(1)}>2025</button>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className={s.svg}>
        <line x1={20} x2={W - 20} y1={H - 22} y2={H - 22} className={s.axis} />
        {[500, 1000, 1500, 2000, 2500].map((v) => <text key={v} x={x(v)} y={H - 6} textAnchor="middle">£{v.toLocaleString("en-GB")}</text>)}
        {data.map((d) => {
          const p = L[y]!.get(d.i)!;
          return <circle key={d.i} r={d.you ? 4.4 : 2.9} cx={0} cy={0} style={{ transform: `translate(${p.x}px, ${(H - 22) / 2 + p.y}px)` }} className={d.you ? s.you : s.dot} />;
        })}
        {(() => { const p = L[y]!.get(37)!; return <text x={p.x + 8} y={(H - 22) / 2 + p.y - 8} className={s.callout}>your area</text>; })()}
      </svg>
    </Tile>
  );
}

/* 02 · Annotated story line: the chart speaks in sentences at the moments that matter */
function Annotated() {
  const pts = useMemo(() => { seed = 5; let v = 620; return Array.from({ length: 40 }, (_, i) => { v *= 1 + 0.012 + (i > 22 && i < 25 ? -0.02 : 0) + (i > 28 ? 0.02 : 0) + (rnd() - 0.5) * 0.008; return v; }); }, []);
  const W = 560, H = 200, x = (i: number) => r1(20 + (i / 39) * (W - 40)), y = (v: number) => r1(H - 24 - ((v - 600) / (1500 - 600)) * (H - 50));
  return (
    <Tile n="02" title="Rent, told in its own words" forWhat="Renting" from="Annotated line, The Pudding's house style: few gridlines, the text sits on the chart at the turning points." wide>
      <svg viewBox={`0 0 ${W} ${H}`} className={s.svg}>
        <polyline points={pts.map((v, i) => `${r1(x(i))},${r1(y(v))}`).join(" ")} className={s.line} />
        <circle cx={x(39)} cy={y(pts[39]!)} r={4} className={s.ring} />
        <path d={`M${x(23)},${y(pts[23]!) + 6} q 10 30 40 34`} className={s.leader} />
        <text x={x(23) + 44} y={y(pts[23]!) + 44} className={s.note}>Rents stall for the first time</text>
        <path d={`M${x(33)},${y(pts[33]!) - 6} q -10 -26 -60 -30`} className={s.leader} />
        <text x={x(33) - 66} y={y(pts[33]!) - 40} textAnchor="end" className={s.note}>then the fastest climb on record</text>
        <text x={x(39) - 6} y={y(pts[39]!) - 12} textAnchor="end" className={s.big}>£1,406</text>
      </svg>
    </Tile>
  );
}

/* 03 · Dumbbells: then → now for every region, sorted by the jump */
function Dumbbell() {
  const rows = useMemo(() => { seed = 9; return REGIONS.map((r, i) => { const a = 560 + (11 - i) * 60 + rnd() * 50; return { r, a, b: a * (1.28 + rnd() * 0.3) }; }).sort((p, q) => q.b / q.a - p.b / p.a); }, []);
  const x = (v: number) => r1(110 + ((v - 500) / (2100 - 500)) * 300);
  return (
    <Tile n="03" title="Ten years in one stroke per region" forWhat="Renting · Prices" from="Dumbbell / slope rows, FT Visual Vocabulary (change). Open ring = 2015, ink dot = 2025, figure = the change.">
      <svg viewBox="0 0 470 250" className={s.svg}>
        {rows.map((d, i) => {
          const Y = 14 + i * 19.5;
          return (
            <g key={d.r}>
              <text x={104} y={Y + 4} textAnchor="end">{d.r}</text>
              <line x1={x(d.a)} x2={x(d.b)} y1={Y} y2={Y} className={s.stem} />
              <circle cx={x(d.a)} cy={Y} r={3.6} className={s.ring} />
              <circle cx={x(d.b)} cy={Y} r={3.6} className={s.dot} />
              <text x={x(d.b) + 9} y={Y + 4} className={s.fig}>+{Math.round((d.b / d.a - 1) * 100)}%</text>
            </g>
          );
        })}
      </svg>
    </Tile>
  );
}

/* 04 · Bump chart: regions swapping rank over the years */
function Bump() {
  const years = 8;
  const ranks = useMemo(() => {
    seed = 21;
    const order = REGIONS.slice(0, 8).map((_, i) => i);
    const out: number[][] = [order.slice()];
    for (let t = 1; t < years; t++) {
      const o = out[t - 1]!.slice();
      const j = Math.floor(rnd() * 6) + 1;
      [o[j], o[j + 1]] = [o[j + 1]!, o[j]!];
      if (rnd() > 0.5) { const k = Math.floor(rnd() * 6) + 1; [o[k], o[k + 1]] = [o[k + 1]!, o[k]!]; }
      out.push(o);
    }
    return out;
  }, []);
  const x = (t: number) => 20 + t * 50, y = (r: number) => 16 + r * 26;
  return (
    <Tile n="04" title="Who rose fastest, as a race" forWhat="Prices" from="Bump chart, RAWGraphs. Rank by yearly price growth; one line drawn heavy so the reader follows a single place.">
      <svg viewBox="0 0 470 230" className={s.svg}>
        {REGIONS.slice(0, 8).map((name, ri) => {
          const path = ranks.map((o, t) => `${t ? "L" : "M"}${x(t)},${y(o.indexOf(ri))}`).join("");
          const hot = ri === 6;
          return (
            <g key={name}>
              <path d={path} className={hot ? s.bumpHot : s.bump} />
              {ranks.map((o, t) => <circle key={t} cx={x(t)} cy={y(o.indexOf(ri))} r={hot ? 4 : 2.6} className={hot ? s.dot : s.ringSmall} />)}
              <text x={x(years - 1) + 10} y={y(ranks[years - 1]!.indexOf(ri)) + 4} className={hot ? s.hotLabel : undefined}>{name}</text>
            </g>
          );
        })}
      </svg>
    </Tile>
  );
}

/* 05 · Calendar grid: sales by month, years down the page */
function Calendar() {
  const grid = useMemo(() => {
    seed = 8;
    return Array.from({ length: 21 }, (_, yi) => Array.from({ length: 12 }, (_, m) => {
      const y = 2005 + yi;
      let v = 0.55 + Math.sin(((m - 3) / 12) * Math.PI * 2) * 0.12 + (rnd() - 0.5) * 0.08;
      if (y >= 2008 && y <= 2012) v -= 0.25;
      if (y === 2020 && m < 6 && m > 2) v -= 0.35;
      if (y === 2021 && (m === 5 || m === 8)) v += 0.4;
      return Math.max(0, Math.min(1, v));
    }));
  }, []);
  const tone = (v: number) => `var(--bo-tone-${Math.min(6, Math.floor(v * 7))})`;
  return (
    <Tile n="05" title="Every month of sales at a glance" forWhat="Prices · Transactions" from="Calendar heatmap, FT Visual Vocabulary. Stepped tones of one ink; the crash and the stamp-duty rush read as shapes.">
      <svg viewBox="0 0 470 250" className={s.svg}>
        {"JFMAMJJASOND".split("").map((m, i) => <text key={i} x={60 + i * 30 + 13} y={10} textAnchor="middle">{m}</text>)}
        {grid.map((row, yi) => (
          <g key={yi}>
            {yi % 5 === 0 && <text x={52} y={20 + yi * 11 + 8} textAnchor="end">{2005 + yi}</text>}
            {row.map((v, m) => <rect key={m} x={60 + m * 30} y={16 + yi * 11} width={28} height={10} fill={tone(v)} />)}
          </g>
        ))}
      </svg>
    </Tile>
  );
}

/* 06 · Waffles: of every £100 of pay, how much goes on rent */
function Waffles() {
  const shares = [["London", 42], ["South East", 33], ["North West", 27], ["North East", 22]] as const;
  return (
    <Tile n="06" title="Of every £100 earned, the rent" forWhat="Renting · Affordability" from="Waffle small multiples, part-to-whole in the FT Visual Vocabulary. Squares filled in pen; one hundred pounds each.">
      <div className={s.waffles}>
        {shares.map(([name, v]) => (
          <figure key={name}>
            <svg viewBox="0 0 104 104">
              {Array.from({ length: 100 }, (_, i) => <rect key={i} x={2 + (i % 10) * 10} y={2 + Math.floor(i / 10) * 10} width={8} height={8} className={i < v ? s.sq : s.sqOpen} />)}
            </svg>
            <figcaption><b className="bo-fig">£{v}</b>{name}</figcaption>
          </figure>
        ))}
      </div>
    </Tile>
  );
}

/* 07 · Connected scatter: rent against pay, year by year */
function Connected() {
  const pts = useMemo(() => { seed = 13; let p = 380, r = 620; return Array.from({ length: 12 }, (_, i) => { p *= 1.02 + (rnd() - 0.5) * 0.02; r *= 1.03 + (i > 8 ? 0.04 : 0) + (rnd() - 0.5) * 0.02; return { p, r, y: 2014 + i }; }); }, []);
  const x = (p: number) => r1(40 + ((p - 360) / (560 - 360)) * 380), y = (r: number) => r1(210 - ((r - 580) / (1400 - 580)) * 190);
  return (
    <Tile n="07" title="Rent chasing pay" forWhat="Renting · Affordability" from="Connected scatterplot, after Hannah Fairfield's NYT work and The Pudding. Each step is a year; the path bends when rent outruns pay.">
      <svg viewBox="0 0 470 240" className={s.svg}>
        {[1.6, 2, 2.4].map((k) => <line key={k} x1={x(360)} y1={y(360 * k)} x2={x(560)} y2={y(560 * k)} className={s.guide} />)}
        <text x={x(560) - 4} y={y(560 * 2.4) + 14} textAnchor="end" className={s.dim}>rent = 2.4 weeks of pay</text>
        <path d={pts.map((d, i) => `${i ? "L" : "M"}${r1(x(d.p))},${r1(y(d.r))}`).join("")} className={s.line} />
        {pts.map((d, i) => (
          <g key={d.y}>
            <circle cx={x(d.p)} cy={y(d.r)} r={i === pts.length - 1 ? 4.5 : 3} className={i === pts.length - 1 ? s.dot : s.ring} />
            {(i === 0 || i === pts.length - 1 || i === 6) && <text x={x(d.p) + 8} y={y(d.r) + 4}>{d.y}</text>}
          </g>
        ))}
        <text x={x(560)} y={232} textAnchor="end" className={s.dim}>weekly pay →</text>
        <text x={x(360)} y={14} className={s.dim}>↑ monthly rent</text>
      </svg>
    </Tile>
  );
}

/* 08 · Engraved ridgeline: the spread of prices, one ridge per region */
function Ridges() {
  const W = 470;
  const ridges = useMemo(() => { seed = 17; return REGIONS.slice(0, 9).map((_, i) => { const mu = 0.25 + (8 - i) * 0.05 + rnd() * 0.04, sd = 0.07 + rnd() * 0.04; return Array.from({ length: 80 }, (_, k) => { const t = k / 79; return Math.exp(-((t - mu) ** 2) / (2 * sd * sd)) + 0.4 * Math.exp(-((t - mu - 0.18) ** 2) / (2 * sd * sd * 2)); }); }); }, []);
  return (
    <Tile n="08" title="What a home costs, felt as terrain" forWhat="Prices · Map" from="Ridgeline (joy plot), engraved: our regional plate made live. Each ridge is the spread of sale prices in one region, drawn in pen hatching, not 3D.">
      <svg viewBox={`0 0 ${W} 250`} className={s.svg}>
        {ridges.map((rd, i) => {
          const base = 50 + i * 22;
          const d = rd.map((v, k) => `${k ? "L" : "M"}${r1(90 + (k / 79) * (W - 110))},${r1(base - v * 44)}`).join("");
          return (
            <g key={i}>
              <path d={`${d}L${W - 20},${base}L90,${base}Z`} className={s.ridgeFill} />
              <path d={d} className={s.ridge} />
              <text x={84} y={base} textAnchor="end">{REGIONS[i]}</text>
            </g>
          );
        })}
        <text x={90} y={248}>£100k</text><text x={W - 20} y={248} textAnchor="end">£1m+</text>
      </svg>
    </Tile>
  );
}

/* 09 · Tile map with sparklines: the country as a grid of small charts */
function TileMap() {
  const cells: [string, number, number][] = [["Scotland", 2, 0], ["N. Ireland", 0, 1], ["North East", 3, 1], ["North West", 2, 2], ["Yorkshire", 3, 2], ["Wales", 1, 3], ["West Midlands", 2, 3], ["East Midlands", 3, 3], ["East", 4, 3], ["South West", 1, 4], ["South East", 3, 4], ["London", 4, 4]];
  const sparks = useMemo(() => { seed = 29; return cells.map(() => { let v = 1; return Array.from({ length: 20 }, () => (v *= 1.02 + (rnd() - 0.45) * 0.04)); }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Tile n="09" title="Britain as a grid of small charts" forWhat="Renting · Prices" from="Tile-grid small multiples, an FT and Guardian staple. Geography kept, every region on the same scale.">
      <svg viewBox="0 0 470 270" className={s.svg}>
        {cells.map(([name, c, r], i) => {
          const X = 20 + c * 88, Y = 6 + r * 52, sp = sparks[i]!;
          return (
            <g key={name}>
              <rect x={X} y={Y} width={84} height={48} className={s.cell} />
              <text x={X + 4} y={Y + 11} className={s.cellLabel}>{name}</text>
              <polyline points={sp.map((v, k) => `${r1(X + 4 + k * 4)},${r1(Y + 44 - (v - 1) * 34)}`).join(" ")} className={s.lineThin} />
            </g>
          );
        })}
      </svg>
    </Tile>
  );
}

/* 10 · Plate ladder: the dwelling specimens standing at their price */
function PlateLadder() {
  const types = [["d-flat", "Flat", 0.27], ["d-terraced", "Terraced", 0.33], ["d-semi-detached", "Semi", 0.4], ["d-detached", "Detached", 0.62]] as const;
  return (
    <Tile n="10" title="Each kind of home, standing at its price" forWhat="Prices · Property types" from="Pictorial dot plot: our matched dwelling plates, lifted to the height of their average price on one scale. Isotype thinking, Exchange plates." wide>
      <div className={s.ladder}>
        <div className={s.scale}>{["£600k", "£450k", "£300k", "£150k"].map((t) => <span key={t}>{t}</span>)}</div>
        {types.map(([plate, label, v]) => (
          <figure key={plate} className={s.rung}>
            <div className={s.lift} style={{ height: `${v * 100}%` }}>
              <span aria-hidden="true" className={s.plateImg} style={{ maskImage: `url(/brand/plates/${plate}.png)`, WebkitMaskImage: `url(/brand/plates/${plate}.png)` }} />
              <span className={s.stem2} />
            </div>
            <figcaption>{label}</figcaption>
          </figure>
        ))}
      </div>
    </Tile>
  );
}

export function HousingInspo({ lettings, waiting, cost }: { lettings: HousingV1["insecurity"]["lettingsBreakdown"]; waiting: Pt[]; cost: { fy: number | null; rows: WeekCostRow[] } }) {
  return (
    <main className={s.page}>
      <nav><Link href="/design-lab">← Design lab</Link><span>Visual lab · internal · mock data</span></nav>
      <header className={s.header}>
        <p className={s.eyebrow}>Housing · Renting and Prices · Inspiration board</p>
        <h1>Further than a line</h1>
        <p>Ten small sketches of forms Renting and Prices could borrow, from The Pudding, RAWGraphs and the FT&apos;s visual vocabulary, redrawn in the Exchange&apos;s one ink. The numbers are invented; only the shapes matter here.</p>
      </header>
      <Round3 lettings={lettings} waiting={waiting} cost={cost} />
      <Round2 />
      <p className={s.eyebrow}>Round 1 · first sketches</p>
      <div className={s.grid}>
        <Swarm />
        <Annotated />
        <Dumbbell />
        <Bump />
        <Calendar />
        <Waffles />
        <Connected />
        <Ridges />
        <TileMap />
        <PlateLadder />
      </div>
    </main>
  );
}
