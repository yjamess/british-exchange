"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import s from "../housing-inspo/inspo.module.css";
import e from "./energyInspo.module.css";
import type { DecadeRow } from "./machines";
import {
  demandDurationCurve,
  demandRecorderWeek,
  fmtMw,
  windHourWeekGrid,
  type GbHalfHourlyPack,
} from "./halfHourly";

/* Energy & Industry — inspiration board.
   Forms 02–04 use Ready NESO 2024 half-hourly pack via the API.
   Other tiles remain shape sketches (mock figures) until their series are Ready. */

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const W = 560;

function Tile({ n, title, forWhat, from, wide, children }: { n: string; title: string; forWhat: string; from: ReactNode; wide?: boolean; children: ReactNode }) {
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

function Hatch({ id }: { id: string }) {
  return (
    <defs>
      <pattern id={id} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="5" stroke="var(--bo-ink)" strokeWidth="1.2" />
      </pattern>
      <pattern id={`${id}-dots`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect x="1.3" y="1.3" width="1.4" height="1.4" fill="var(--bo-ink)" />
      </pattern>
    </defs>
  );
}

/* 01 · Waterfall: the energy balance as subtractions */
function Waterfall() {
  const steps = [
    { label: "Primary", v: 167, total: true },
    { label: "Conversion", v: -24 },
    { label: "Industry", v: -8.5 },
    { label: "Wires", v: -2.8 },
    { label: "Feedstock", v: -4.2 },
    { label: "Delivered", v: 127.7, total: true },
    { label: "Lost", v: -53 },
    { label: "Useful", v: 74.9, total: true },
  ];
  const H = 230, top = 20, base = 190, y = (v: number) => base - (v / 170) * (base - top);
  const bw = (W - 20) / steps.length;
  let run = 0;
  return (
    <Tile n="01" title="Where the energy goes" forWhat="Consumption › Metabolism + Useful" from={<>After the FT Visual Vocabulary’s <i>flow</i> family (waterfall). The whole balance reads as one row of subtractions: totals solid, what is taken away hatched. Quieter than a Sankey and it keeps a real axis.</>}>
      <svg className={s.svg} viewBox={`0 0 ${W} ${H}`}>
        <Hatch id="wf" />
        <line x1={0} x2={W} y1={base} y2={base} className={s.axisInk} />
        {steps.map((st, i) => {
          const x = 10 + i * bw;
          const from = st.total ? 0 : run;
          const to = st.total ? st.v : run + st.v;
          if (st.total) run = st.v; else run = to;
          const y0 = y(Math.max(from, to)), y1 = y(Math.min(from, to));
          return (
            <g key={st.label}>
              <rect x={x + 6} y={y0} width={bw - 12} height={y1 - y0} fill={st.total ? "var(--bo-ink)" : "url(#wf)"} stroke="var(--bo-ink)" strokeWidth={st.total ? 0 : 0.8} />
              {i < steps.length - 1 && <line x1={x + bw - 6} x2={x + bw + 6} y1={y(to)} y2={y(to)} className={s.guide} />}
              <text x={x + bw / 2} y={y0 - 5} textAnchor="middle" className={s.fig}>{Math.abs(st.v)}</text>
              <text x={x + bw / 2} y={base + 14} textAnchor="middle">{st.label}</text>
            </g>
          );
        })}
      </svg>
    </Tile>
  );
}

function PackWaiting({ n, title, forWhat, message }: { n: string; title: string; forWhat: string; message: string }) {
  return (
    <Tile n={n} title={title} forWhat={forWhat} from={<>Waiting on the NESO half-hourly pack from the Exchange API.</>}>
      <p className={s.from}>{message}</p>
    </Tile>
  );
}

/* 02 · Hour × week grid — real GB wind MW (metered + embedded), 2024 */
function HourGrid({ pack }: { pack: GbHalfHourlyPack | null }) {
  const grid = useMemo(() => (pack ? windHourWeekGrid(pack) : null), [pack]);
  const cw = (W - 40) / 52, ch = 7;
  if (!grid) {
    return <PackWaiting n="02" title="A year of wind, hour by week" forWhat="Generation › Monthly" message="Pack not loaded." />;
  }
  return (
    <Tile
      n="02"
      title="A year of wind, hour by week"
      forWhat="Generation › Monthly"
      from={
        <>
          NESO Historic GB Generation Mix 2024 — metered + embedded wind, mean MW by UTC hour and week.
          Stepped tones as on our two-way grids. Peak cell ≈ {fmtMw(grid.maxMw)}. GB only.
        </>
      }
    >
      <svg className={s.svg} viewBox={`0 0 ${W} ${24 * ch + 34}`}>
        {grid.cells.map((c) => (
          <rect key={`${c.w}-${c.h}`} x={40 + c.w * cw} y={c.h * ch} width={cw - 0.8} height={ch - 0.8} fill={`var(--bo-tone-${c.t})`} />
        ))}
        {[0, 6, 12, 18].map((h) => (
          <text key={h} x={34} y={h * ch + 6} textAnchor="end">
            {String(h).padStart(2, "0")}:00
          </text>
        ))}
        {["Jan", "Apr", "Jul", "Oct"].map((m, i) => (
          <text key={m} x={40 + i * 13 * cw} y={24 * ch + 14}>
            {m}
          </text>
        ))}
        <g transform={`translate(${W - 200} ${24 * ch + 20})`}>
          {[0, 1, 2, 3, 4, 5, 6].map((t) => (
            <rect key={t} x={t * 16} y={0} width={15} height={8} fill={`var(--bo-tone-${t})`} stroke="var(--bo-ink-20)" strokeWidth={0.5} />
          ))}
          <text x={118} y={8}>more wind</text>
        </g>
      </svg>
    </Tile>
  );
}

/* 03 · Strip-chart recorder — one week of National Demand */
function Recorder({ pack }: { pack: GbHalfHourlyPack | null }) {
  const week = useMemo(() => {
    if (!pack) return null;
    try {
      return demandRecorderWeek(pack);
    } catch {
      return null;
    }
  }, [pack]);
  const H = 200, top = 22, bot = 178;
  if (!week || week.values.length < 2) {
    return <PackWaiting n="03" title="A week on the chart recorder" forWhat="Any half-hourly series" message="Pack not loaded, or recorder week missing." />;
  }
  const span = Math.max(1, week.max - week.min);
  const x = (i: number) => 14 + (i / (week.values.length - 1)) * (W - 28);
  const y = (mw: number) => bot - ((mw - week.min) / span) * (bot - top);
  return (
    <Tile
      n="03"
      title="A week on the chart recorder"
      forWhat="Any half-hourly series"
      from={
        <>
          NESO Historic Demand Data — Great Britain National Demand for the week starting 8 Jan 2024
          ({week.values.length} half-hours). Range {fmtMw(week.min)}–{fmtMw(week.max)}. Graph-paper ground; one pen trace.
        </>
      }
    >
      <svg className={s.svg} viewBox={`0 0 ${W} ${H}`}>
        {Array.from({ length: 57 }, (_, k) => (
          <line key={`v${k}`} x1={14 + k * ((W - 28) / 56)} x2={14 + k * ((W - 28) / 56)} y1={top} y2={bot} stroke={k % 8 === 0 ? "var(--bo-ink-40)" : "var(--bo-ink-10)"} />
        ))}
        {Array.from({ length: 21 }, (_, k) => (
          <line key={`h${k}`} x1={14} x2={W - 14} y1={top + k * ((bot - top) / 20)} y2={top + k * ((bot - top) / 20)} stroke={k % 5 === 0 ? "var(--bo-ink-40)" : "var(--bo-ink-10)"} />
        ))}
        {Array.from({ length: 40 }, (_, k) => (
          <g key={`s${k}`}>
            <rect x={6 + k * 14} y={6} width={5} height={5} className={e.sprocket} />
            <rect x={6 + k * 14} y={H - 11} width={5} height={5} className={e.sprocket} />
          </g>
        ))}
        <path d={week.values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("")} className={s.lineThin} />
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => (
          <text key={d} x={18 + i * 8 * ((W - 28) / 56)} y={top + 10}>
            {d}
          </text>
        ))}
      </svg>
    </Tile>
  );
}

/* 04 · Load duration — all ND half-hours ranked */
function Duration({ pack }: { pack: GbHalfHourlyPack | null }) {
  const curve = useMemo(() => (pack ? demandDurationCurve(pack) : null), [pack]);
  const H = 210, top = 16, bot = 176;
  if (!curve || curve.n < 2) {
    return <PackWaiting n="04" title="Every half-hour of the year, sorted" forWhat="Generation · Networks" message="Pack not loaded." />;
  }
  // Draw every Nth point so the SVG path stays light; keep peak/base exact.
  const step = Math.max(1, Math.floor(curve.n / 800));
  const vals = curve.values.filter((_, i) => i % step === 0 || i === curve.n - 1);
  const max = curve.peak;
  const x = (i: number) => 30 + (i / (vals.length - 1)) * (W - 50);
  const y = (mw: number) => bot - (mw / max) * (bot - top);
  const yBase = y(curve.base);
  const d = `M30 ${bot}` + vals.map((v, i) => `L${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("") + `L${W - 20} ${bot}Z`;
  return (
    <Tile
      n="04"
      title="Every half-hour of the year, sorted"
      forWhat="Generation · Networks"
      from={
        <>
          NESO National Demand 2024 — all {curve.n.toLocaleString("en-GB")} half-hours ranked busiest to quietest.
          Peak {fmtMw(curve.peak)}; level still present for ~90% of half-hours {fmtMw(curve.base)}. GB only; not generation.
        </>
      }
    >
      <svg className={s.svg} viewBox={`0 0 ${W} ${H}`}>
        <Hatch id="ld" />
        <path d={d} fill="url(#ld-dots)" />
        <path d={vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("")} className={s.line} />
        <line x1={30} x2={W - 20} y1={bot} y2={bot} className={s.axisInk} />
        <line x1={30} x2={W - 20} y1={yBase} y2={yBase} className={s.guide} />
        <text x={40} y={yBase + 16} className={`${s.note} ${e.backed}`}>
          often needed: ~90% of half-hours
        </text>
        <path d={`M${x(3)} ${y(vals[3]!)}L${x(26)} ${y(vals[3]!) - 6}`} className={s.leader} />
        <text x={x(27)} y={y(vals[3]!) - 3} className={s.note}>
          the few peak hours
        </text>
        <text x={30} y={bot + 16}>busiest</text>
        <text x={W - 20} y={bot + 16} textAnchor="end">
          quietest half-hour
        </text>
      </svg>
    </Tile>
  );
}

/* 05 · Isotype: counted in glyphs */
const GLYPH: Record<string, (x: number, y: number) => ReactNode> = {
  coal: (x, y) => <path d={`M${x + 1} ${y + 14}L${x + 3} ${y + 5}L${x + 13} ${y + 5}L${x + 15} ${y + 14}Z`} className={e.glyph} />,
  gas: (x, y) => <path d={`M${x + 8} ${y}C${x + 15} ${y + 6} ${x + 14} ${y + 14} ${x + 8} ${y + 14}C${x + 2} ${y + 14} ${x + 1} ${y + 7} ${x + 6} ${y + 4}C${x + 6} ${y + 8} ${x + 9} ${y + 8} ${x + 8} ${y}Z`} className={e.glyph} />,
  nuclear: (x, y) => <path d={`M${x + 2} ${y + 14}C${x + 5} ${y + 9} ${x + 5} ${y + 5} ${x + 3} ${y + 1}H${x + 13}C${x + 11} ${y + 5} ${x + 11} ${y + 9} ${x + 14} ${y + 14}Z`} className={e.glyph} />,
  wind: (x, y) => <g className={e.glyphLine}><line x1={x + 8} y1={y + 6} x2={x + 8} y2={y + 15} /><line x1={x + 8} y1={y + 6} x2={x + 8} y2={y} /><line x1={x + 8} y1={y + 6} x2={x + 14} y2={y + 9} /><line x1={x + 8} y1={y + 6} x2={x + 2} y2={y + 9} /></g>,
};
function Isotype() {
  const rows = [
    { year: 1970, mix: { coal: 8, gas: 0, nuclear: 2, wind: 0 } },
    { year: 1990, mix: { coal: 11, gas: 0, nuclear: 3, wind: 0 } },
    { year: 2010, mix: { coal: 5, gas: 9, nuclear: 3, wind: 1 } },
    { year: 2025, mix: { coal: 0, gas: 5, nuclear: 2, wind: 5 } },
  ];
  const H = rows.length * 30 + 30;
  return (
    <Tile n="05" title="Counted in glyphs" forWhat="Generation › History (decades)" from={<>After Otto and Marie Neurath’s Isotype, with pictograms in the manner of Gerd Arntz. Each glyph is a fixed amount (here 20 TWh), repeated rather than stretched, so a decade can be read by counting. One ink; the fuels differ by shape.</>}>
      <svg className={s.svg} viewBox={`0 0 ${W} ${H}`}>
        {rows.map((r, ri) => {
          let k = 0;
          return (
            <g key={r.year}>
              <text x={0} y={ri * 30 + 14} className={s.fig}>{r.year}</text>
              {(Object.entries(r.mix) as [string, number][]).flatMap(([fuel, n]) => Array.from({ length: n }, () => <g key={`${fuel}${k}`}>{GLYPH[fuel]!(46 + k++ * 18, ri * 30)}</g>))}
            </g>
          );
        })}
        {Object.keys(GLYPH).map((f, i) => <g key={f}>{GLYPH[f]!(46 + i * 90, H - 18)}<text x={66 + i * 90} y={H - 7}>{f}</text></g>)}
      </svg>
    </Tile>
  );
}

/* 06 · Waffle of capacity: installed vs pipeline */
function CapacityWaffle() {
  const techs = [
    { label: "Gas", on: 32, pipe: 6 },
    { label: "Offshore wind", on: 17, pipe: 22 },
    { label: "Solar", on: 22, pipe: 12 },
    { label: "Onshore wind", on: 16, pipe: 6 },
    { label: "Nuclear", on: 6, pipe: 3 },
    { label: "Storage", on: 8, pipe: 30 },
  ];
  const cols = 25, sq = 8, gap = 1.6;
  let y = 0;
  return (
    <Tile n="06" title="Every square is one gigawatt" forWhat="Generation › Capacity · Low-carbon › Pipeline" from={<>After the waffle in the FT Visual Vocabulary’s <i>part-to-whole</i> family, the form you liked from the Housing board. Solid squares are built; open squares are in the pipeline, so ambition and reality sit on one row.</>}>
      <svg className={s.svg} viewBox={`0 0 ${W} 250`}>
        {techs.map((t) => {
          const n = t.on + t.pipe, rows = Math.ceil(n / cols), y0 = y;
          y += rows * (sq + gap) + 12;
          return (
            <g key={t.label}>
              <text x={0} y={y0 + 8}>{t.label}</text>
              {Array.from({ length: n }, (_, i) => <rect key={i} x={110 + (i % cols) * (sq + gap)} y={y0 + Math.floor(i / cols) * (sq + gap)} width={sq} height={sq} className={i < t.on ? s.sq : e.open} />)}
              <text x={110 + cols * (sq + gap) + 10} y={y0 + 8} className={s.fig}>{t.on} built – {t.pipe} planned</text>
            </g>
          );
        })}
      </svg>
    </Tile>
  );
}

/* 07 · Tile map with flow arrows */
function FlowTiles() {
  const T: Record<string, [number, number]> = { NO: [4, 0], DK: [5, 1], GB: [2, 2], IE: [0, 2], NL: [4, 2], BE: [4, 3], FR: [3, 4] };
  const flows: [string, string, number][] = [["FR", "GB", 3], ["NO", "GB", 2], ["DK", "GB", 1], ["BE", "GB", 1], ["NL", "GB", 1], ["GB", "IE", 2]];
  const S = 62, cx = (k: string) => 70 + T[k]![0] * 78 + S / 2, cy = (k: string) => 8 + T[k]![1] * 48 + 20;
  return (
    <Tile n="07" title="Britain’s wires to its neighbours" forWhat="Imports › Connectors" from={<>After Electricity Maps, which draws cross-border flows as arrows between zones. Here the zones are square tiles and the arrow shaft steps up in width with the power flowing, so direction and size read together.</>}>
      <svg className={s.svg} viewBox={`0 0 ${W} 250`}>
        {flows.map(([a, b, w]) => {
          const x1 = cx(a), y1 = cy(a), x2 = cx(b), y2 = cy(b), ang = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1) - 96;
          return (
            <g key={a + b} transform={`translate(${(x1 + x2) / 2} ${(y1 + y2) / 2}) rotate(${(ang * 180) / Math.PI})`}>
              <rect x={-len / 2} y={-w * 1.6} width={len - 8} height={w * 3.2} className={s.sq} />
              <path d={`M${len / 2 - 10} ${-w * 1.6 - 4}L${len / 2} 0L${len / 2 - 10} ${w * 1.6 + 4}Z`} className={s.sq} />
            </g>
          );
        })}
        {Object.keys(T).map((k) => (
          <g key={k}>
            <rect x={cx(k) - S / 2} y={cy(k) - 20} width={S} height={40} className={k === "GB" ? s.sq : e.tile} />
            <text x={cx(k)} y={cy(k) + 4} textAnchor="middle" className={k === "GB" ? e.paperTxt : undefined}>{k}</text>
          </g>
        ))}
      </svg>
    </Tile>
  );
}

/* 08 · Small multiples */
function Multiples() {
  const fuels = ["Coal", "Oil", "Gas", "Nuclear", "Wind", "Solar", "Hydro", "Bioenergy"];
  const shape = (k: number, t: number) => {
    switch (k) {
      case 0: return t < 0.75 ? Math.min(1, t * 1.6) : Math.max(0, 1 - (t - 0.75) * 4);
      case 1: return Math.max(0, Math.sin((t - 0.45) * 9)) * 0.35;
      case 2: return t < 0.7 ? 0 : Math.min(0.9, (t - 0.7) * 4);
      case 3: return t < 0.4 ? 0 : 0.35 + Math.sin(t * 6) * 0.06 - (t > 0.85 ? (t - 0.85) * 1.5 : 0);
      case 4: return t < 0.82 ? 0 : (t - 0.82) * 4;
      case 5: return t < 0.9 ? 0 : (t - 0.9) * 3;
      case 6: return 0.06;
      default: return t < 0.8 ? 0.02 : (t - 0.8) * 1.8;
    }
  };
  const pw = (W - 30) / 4, ph = 64;
  return (
    <Tile n="08" title="One panel per fuel" forWhat="Generation › History" from={<>Edward Tufte’s small multiples, also in the FT vocabulary. Eight fuels in 105 years untangled: one shared scale, one panel each, the latest value printed. This is the plain fix for the crowded History chart.</>}>
      <svg className={s.svg} viewBox={`0 0 ${W} ${2 * (ph + 30)}`}>
        {fuels.map((f, k) => {
          const ox = (k % 4) * (pw + 10), oy = Math.floor(k / 4) * (ph + 30);
          const d = Array.from({ length: 60 }, (_, i) => `${i ? "L" : "M"}${(ox + (i / 59) * (pw - 6)).toFixed(1)} ${(oy + 18 + ph - shape(k, i / 59) * ph).toFixed(1)}`).join("");
          return (
            <g key={f}>
              <text x={ox} y={oy + 10}>{f}</text>
              <line x1={ox} x2={ox + pw - 6} y1={oy + 18 + ph} y2={oy + 18 + ph} className={s.axisInk} />
              <path d={d} className={s.line} />
            </g>
          );
        })}
      </svg>
    </Tile>
  );
}

/* 09 · Brinton step chart on ruled paper */
function Steps() {
  const builds = useMemo(() => {
    seed = 13;
    return Array.from({ length: 22 }, (_, i) => ({ t: 0.04 + i * 0.044 + rnd() * 0.01, mw: 0.2 + rnd() * (i > 12 ? 1.4 : 0.6) }));
  }, []);
  const H = 220, top = 14, bot = 170, x = (t: number) => 20 + t * (W - 40);
  let cum = 0;
  const pts = builds.map((b) => ({ x: x(b.t), y0: cum, y1: (cum += b.mw), mw: b.mw }));
  const y = (v: number) => bot - (v / cum) * (bot - top);
  const d = `M20 ${bot}` + pts.map((p) => `H${p.x.toFixed(1)}V${y(p.y1).toFixed(1)}`).join("") + `H${W - 20}`;
  return (
    <Tile n="09" title="Built in steps" forWhat="Low-carbon › Buildout" from={<>After Willard Brinton’s <i>Graphic Presentation</i> (1939): ruled paper, a cumulative line that only moves when a project is commissioned, and lettered notes on leaders. Each project is a square under the axis, sized by capacity.</>}>
      <svg className={s.svg} viewBox={`0 0 ${W} ${H}`}>
        {Array.from({ length: 11 }, (_, k) => <line key={k} x1={20} x2={W - 20} y1={top + k * ((bot - top) / 10)} y2={top + k * ((bot - top) / 10)} stroke="var(--bo-ink-10)" />)}
        <path d={d} className={s.line} fill="none" />
        <line x1={20} x2={W - 20} y1={bot} y2={bot} className={s.axisInk} />
        {pts.map((p, i) => <rect key={i} x={p.x - p.mw * 4} y={bot + 8} width={p.mw * 8} height={p.mw * 8} className={s.sq} />)}
        <path d={`M${pts[14]!.x} ${y(pts[14]!.y1)}L${pts[14]!.x - 60} ${y(pts[14]!.y1) - 26}`} className={s.leader} />
        <text x={pts[14]!.x - 64} y={y(pts[14]!.y1) - 30} textAnchor="end" className={s.note}>a big array comes online</text>
      </svg>
    </Tile>
  );
}

/* 10 · Plate with numbered callouts */
function Cutaway() {
  const marks = [
    { n: 1, x: 0.62, y: 0.42, label: "Blades, 107 m each" },
    { n: 2, x: 0.5, y: 0.36, label: "Nacelle and generator" },
    { n: 3, x: 0.5, y: 0.7, label: "Tower" },
    { n: 4, x: 0.5, y: 0.93, label: "Foundation in the seabed" },
  ];
  return (
    <Tile n="10" title="Inside the machine" forWhat="Low-carbon › Guide · Manufacturing" from={<>After Reuters Graphics’ illustrated explainers (Adolfo Arranz and team): one drawing, numbered square tags, a short key beside it. The plate stays imagery; the numbers and words sit on paper, not on the plate.</>}>
      <div className={e.cutaway}>
        <div className={e.plateBox}>
          <span aria-hidden="true" className={e.plate} style={{ maskImage: "url(/brand/plates/l-02-offshore-turbine.png)", WebkitMaskImage: "url(/brand/plates/l-02-offshore-turbine.png)" }} />
          {marks.map((m) => <span key={m.n} className={e.tag} style={{ left: `${m.x * 100}%`, top: `${m.y * 100}%` }}>{m.n}</span>)}
        </div>
        <ol className={e.key}>
          {marks.map((m) => <li key={m.n}><b>{m.n}</b>{m.label}</li>)}
        </ol>
      </div>
    </Tile>
  );
}

/* 11 · The queue as falling squares */
function Queue() {
  const stages = [
    { label: "Scoping", n: 98 },
    { label: "Awaiting consent", n: 11 },
    { label: "Consented", n: 9 },
    { label: "Building", n: 2 },
    { label: "Built", n: 1 },
  ];
  const cols = 7, sq = 7, gap = 1.5, cw = (W - 20) / stages.length;
  return (
    <Tile n="11" title="The queue, stage by stage" forWhat="Networks › Queue · Low-carbon › Pipeline" from={<>After the Housing <i>Pathways</i> squares (our own BlockSquares). Each square is 5 GW of contracted connections; columns are stages, so how few reach the end shows as how short the last columns are. It could animate as squares dropping through.</>}>
      <svg className={s.svg} viewBox={`0 0 ${W} 210`}>
        {stages.map((st, i) => {
          const x0 = 10 + i * cw + (cw - cols * (sq + gap)) / 2;
          return (
            <g key={st.label}>
              {Array.from({ length: st.n }, (_, k) => <rect key={k} x={x0 + (k % cols) * (sq + gap)} y={170 - (Math.floor(k / cols) + 1) * (sq + gap)} width={sq} height={sq} className={s.sq} />)}
              <line x1={10 + i * cw + 4} x2={10 + (i + 1) * cw - 4} y1={172} y2={172} className={s.axisInk} />
              <text x={10 + i * cw + cw / 2} y={186} textAnchor="middle">{st.label}</text>
              <text x={10 + i * cw + cw / 2} y={202} textAnchor="middle" className={s.fig}>{st.n * 5} GW</text>
            </g>
          );
        })}
      </svg>
    </Tile>
  );
}

/* 12 · Hung from the busbar */
function Busbar() {
  const feeders = [
    { label: "IFA", v: 2000 }, { label: "Viking", v: 1400 }, { label: "NSL", v: 1400 }, { label: "BritNed", v: 1000 }, { label: "IFA2", v: 1000 },
    { label: "Nemo", v: 1000 }, { label: "ElecLink", v: 1000 }, { label: "Greenlink", v: 500 }, { label: "EWIC", v: 500 }, { label: "Moyle", v: 500 },
  ];
  const fw = (W - 40) / feeders.length;
  const [hover, setHover] = useState<string | null>(null);
  return (
    <Tile n="12" title="Hung from the busbar" forWhat="Imports › Connectors · Generation › Capacity" from={<>After the single-line diagrams in National Grid’s network statements, kept quiet: one busbar, feeders dropped to length by capacity, a square terminal at each end. It is a ranked bar chart wearing a schematic’s clothes. {hover && <b>{hover}</b>}</>}>
      <svg className={s.svg} viewBox={`0 0 ${W} 200`}>
        <rect x={20} y={20} width={W - 40} height={5} className={s.sq} />
        <text x={20} y={12}>GB transmission busbar</text>
        {feeders.map((f, i) => {
          const x = 20 + i * fw + fw / 2, len = (f.v / 2000) * 120;
          return (
            <g key={f.label} onMouseEnter={() => setHover(`${f.label} – ${f.v.toLocaleString()} MW`)} onMouseLeave={() => setHover(null)}>
              <line x1={x} x2={x} y1={25} y2={25 + len} stroke="var(--bo-ink)" strokeWidth={2} />
              <rect x={x - 5} y={25 + len} width={10} height={10} className={s.sq} />
              <text x={x} y={25 + len + 24} textAnchor="middle">{f.label}</text>
              <text x={x} y={25 + len + 38} textAnchor="middle" className={s.fig}>{f.v}</text>
            </g>
          );
        })}
      </svg>
    </Tile>
  );
}


/* ——— Round 2 · on-brand glyphs and anchored callout plates (plates are real; figures still mock) ——— */

const GLYPHS = ["coal", "oil", "gas", "nuclear", "wind", "solar", "hydro", "bioenergy"] as const;
type GlyphId = (typeof GLYPHS)[number];

function Glyph({ id, size = 34 }: { id: GlyphId; size?: number }) {
  return <span aria-hidden="true" className={e.glyphPlate} style={{ width: size, height: size, maskImage: `url(/brand/plates/g-${id}.png)`, WebkitMaskImage: `url(/brand/plates/g-${id}.png)` }} />;
}

const TWH_PER_GLYPH = 20;

function Machines({ decades }: { decades: DecadeRow[] }) {
  const rows = decades.map((d) => ({
    year: d.year,
    source: d.source,
    notDrawn: d.notDrawn,
    twh: d.twh,
    // One machine per whole 20 TWh, rounded to the nearest unit; under 10 TWh earns no machine.
    mix: Object.fromEntries(GLYPHS.map((g) => [g, Math.round((d.twh[g] ?? 0) / TWH_PER_GLYPH)])) as Partial<Record<GlyphId, number>>,
  }));
  if (!rows.length) return <Tile n="05b" title="Counted in machines" forWhat="Generation › History (decades)" wide from={<>Generation series did not load from the Exchange API.</>}><span /></Tile>;
  return (
    <Tile n="05b" title="Counted in machines" forWhat="Generation › History (decades)" wide from={<>DESNZ – UK electricity generated by fuel – 1970 and 1990 from the long-run series (its wind, wave, solar and hydro group drawn as hydro), 2010 and 2025 from Energy Trends 5.1, four quarters summed. Each machine is {TWH_PER_GLYPH} TWh, rounded to the nearest machine; pumped storage, batteries and other fuels are not drawn. Plates from <code>energy-glyphs.py</code>: one camera, light and screen as the hero imagery.</>}>
      <div className={e.machines}>
        {rows.map((r) => (
          <div key={r.year} className={e.machineRow} title={GLYPHS.filter((g) => r.twh[g]).map((g) => `${g} ${r.twh[g]!.toFixed(1)} TWh`).join(" – ")}>
            <span className={e.machineYear}>{r.year}</span>
            <span className={e.machineRun}>
              {(Object.entries(r.mix) as [GlyphId, number][]).flatMap(([g, n]) => Array.from({ length: n }, (_, k) => <Glyph key={`${g}${k}`} id={g} />))}
            </span>
          </div>
        ))}
        <ul className={e.machineKey}>
          {GLYPHS.map((g) => <li key={g}><Glyph id={g} size={44} /><span>{g}</span></li>)}
        </ul>
      </div>
    </Tile>
  );
}

const CALLOUTS: Record<"offshore" | "nuclear", { title: string; forWhat: string; parts: { key: string; label: string; fig: string }[] }> = {
  offshore: {
    title: "An offshore wind turbine, annotated",
    forWhat: "Low-carbon › Guide",
    parts: [
      { key: "blade-tip", label: "Blade tip", fig: "107 m blade" },
      { key: "nacelle", label: "Nacelle and generator", fig: "14 MW" },
      { key: "tower", label: "Tower", fig: "150 m to the hub" },
      { key: "transition-piece", label: "Transition piece", fig: "" },
      { key: "monopile", label: "Monopile into the seabed", fig: "30 m of water" },
    ],
  },
  nuclear: {
    title: "A reactor on the coast, annotated",
    forWhat: "Low-carbon › Guide",
    parts: [
      { key: "dome", label: "Containment dome", fig: "" },
      { key: "reactor-building", label: "Reactor building", fig: "1.2 GW" },
      { key: "turbine-hall", label: "Turbine hall", fig: "" },
      { key: "vent-stack", label: "Vent stack", fig: "" },
      { key: "shoreline", label: "Sea for cooling water", fig: "" },
    ],
  },
};

function Annotated({ plate }: { plate: "offshore" | "nuclear" }) {
  const spec = CALLOUTS[plate];
  const [anchors, setAnchors] = useState<Record<string, [number, number]> | null>(null);
  const [on, setOn] = useState<string | null>(null);
  useEffect(() => {
    fetch(`/brand/plates/e-${plate}.anchors.json`).then((r) => r.json()).then((j) => setAnchors(j.anchors)).catch(() => setAnchors(null));
  }, [plate]);
  return (
    <Tile n={plate === "offshore" ? "10b" : "10c"} title={spec.title} forWhat={spec.forWhat} from={<>Round 2 of 10, on the published plate <code>e-{plate}</code>. The tags are placed by <code>plate-anchors.py</code>, which projects each named part through the plate’s own camera, so they land on the machine at any size. Figures in the key are placeholders until they come from the series.</>}>
      <div className={e.annotated}>
        <div className={e.plateSq}>
          <span aria-hidden="true" className={e.plate} style={{ maskImage: `url(/brand/plates/e-${plate}.png)`, WebkitMaskImage: `url(/brand/plates/e-${plate}.png)` }} />
          {anchors && spec.parts.map((pt, i) => anchors[pt.key] && (
            <span key={pt.key} className={e.tag} data-on={on === pt.key || undefined} style={{ left: `${anchors[pt.key]![0] * 100}%`, top: `${anchors[pt.key]![1] * 100}%` }} onMouseEnter={() => setOn(pt.key)} onMouseLeave={() => setOn(null)}>{i + 1}</span>
          ))}
        </div>
        <ol className={e.key}>
          {spec.parts.map((pt, i) => (
            <li key={pt.key} data-on={on === pt.key || undefined} onMouseEnter={() => setOn(pt.key)} onMouseLeave={() => setOn(null)}>
              <b>{i + 1}</b><span>{pt.label}{pt.fig && <em className={e.keyFig}>{pt.fig}</em>}</span>
            </li>
          ))}
        </ol>
      </div>
    </Tile>
  );
}

export function EnergyInspo({
  pack,
  packError,
  decades = [],
}: {
  pack: GbHalfHourlyPack | null;
  packError?: string | null;
  decades?: DecadeRow[];
}) {
  return (
    <main className={s.page}>
      <nav>
        <Link href="/design-lab">← Design lab</Link>
        <span>
          {pack
            ? `Forms 02–04 · NESO ${pack.pin_year} half-hourly pack`
            : "Visual lab · internal · pack pending"}
        </span>
      </nav>
      <header className={s.header}>
        <p className={s.eyebrow}>Energy & Industry · Inspiration board · Round 1</p>
        <h1>Instruments, not diagrams</h1>
        <p>
          Twelve forms Energy could borrow, redrawn in the Exchange’s one ink.
          Tiles 02–04 now plot the Ready NESO 2024 half-hourly pack from the API
          (GB wind and National Demand). Other tiles are still shape sketches with
          invented figures — mark the ones worth taking further.
        </p>
        {packError ? (
          <p className={s.from}>Pack load failed: {packError}</p>
        ) : null}
      </header>
      <p className={s.eyebrow}>Round 2 · plates for 05 and 10</p>
      <div className={s.grid}>
        <Machines decades={decades} />
        <Annotated plate="offshore" />
        <Annotated plate="nuclear" />
      </div>
      <p className={s.eyebrow} style={{ marginTop: 56 }}>
        Round 1 · 02–04 live from pack; others still mock (picked: 02, 03, 10; maybe 04; push 05)
      </p>
      <div className={s.grid}>
        <Waterfall />
        <HourGrid pack={pack} />
        <Recorder pack={pack} />
        <Duration pack={pack} />
        <Isotype />
        <CapacityWaffle />
        <FlowTiles />
        <Multiples />
        <Steps />
        <Cutaway />
        <Queue />
        <Busbar />
      </div>
    </main>
  );
}
