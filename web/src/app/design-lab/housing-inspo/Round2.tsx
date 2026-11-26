"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import s from "./inspo.module.css";

/* Round 2 — squares, grids and plates only (no circles). MOCK DATA: shapes, not figures. */

let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const REGIONS = ["London", "South East", "East", "South West", "West Midlands", "East Midlands", "North West", "Yorkshire", "North East", "Wales", "Scotland", "N. Ireland"];

function Tile({ n, title, forWhat, from, wide, controls, children }: { n: string; title: string; forWhat: string; from: string; wide?: boolean; controls?: ReactNode; children: ReactNode }) {
  return (
    <article className={s.tile} data-wide={wide || undefined}>
      <header>
        <span className={s.n}>{n}</span>
        <span className={s.for}>{forWhat}</span>
      </header>
      <div className={s.tileHead}>
        <h2>{title}</h2>
        {controls && <div className={s.toggleRow}>{controls}</div>}
      </div>
      <div className={s.art}>{children}</div>
      <p className={s.from}>{from}</p>
    </article>
  );
}

function useCycle(n: number, ms: number, on: boolean) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!on || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((k) => (k + 1) % n), ms);
    return () => clearInterval(t);
  }, [n, ms, on]);
  return [i, setI] as const;
}

/* A · The rent stack: one square per local authority, stacked in £100 bands; years re-stack them */
const YEARS_A = [2015, 2020, 2025];
const BAND = 100, SQ = 8, LO = 400, BANDS = 26, W3 = SQ * 3 + 5, BASE = 300;
function RentStack() {
  const [play, setPlay] = useState(true);
  const [yi, setYi] = useCycle(YEARS_A.length, 2200, play);
  const places = useMemo(() => {
    seed = 4;
    return Array.from({ length: 300 }, (_, i) => {
      const base = 480 + Math.pow(rnd(), 2.4) * 950 + (i < 33 ? 700 : 0);
      const g = 1.12 + rnd() * 0.18;
      return { i, v: [base, base * g, base * g * (1.16 + rnd() * 0.16)], you: i === 120 };
    });
  }, []);
  const layouts = useMemo(() => YEARS_A.map((_, k) => {
    const counts = new Array<number>(BANDS).fill(0);
    const pos = new Map<number, { x: number; y: number }>();
    // Fill each band bottom-up in a stable order so squares keep their neighbours.
    [...places].sort((a, b) => a.v[0]! - b.v[0]!).forEach((p) => {
      const b = Math.max(0, Math.min(BANDS - 1, Math.floor((p.v[k]! - LO) / BAND)));
      const c = counts[b]!++;
      pos.set(p.i, { x: 30 + b * W3 + (c % 3) * SQ, y: BASE - 10 - Math.floor(c / 3) * SQ });
    });
    return pos;
  }), [places]);
  const you = layouts[yi]!.get(120)!;
  return (
    <Tile
      n="A"
      title="Every area's rent, stacked"
      forWhat="Renting"
      wide
      from="Pushes 01: the same movement, but squares fall into ordered £100 bands instead of a jittered swarm. Each square is one local authority; yours is solid. Watch the whole pile slide right as the years change."
      controls={<>
        {YEARS_A.map((y, k) => <button key={y} aria-pressed={yi === k} onClick={() => { setPlay(false); setYi(k); }}>{y}</button>)}
        <button onClick={() => setPlay((p) => !p)}>{play ? "Pause" : "Play"}</button>
      </>}
    >
      <svg viewBox="0 0 790 330" className={s.svg}>
        {places.map((p) => {
          const q = layouts[yi]!.get(p.i)!;
          return <rect key={p.i} x={0} y={0} width={SQ - 1.5} height={SQ - 1.5} className={p.you ? s.sqYou : s.sqTone} style={{ transform: `translate(${q.x}px, ${q.y}px)`, transitionDelay: `${(p.i % 30) * 12}ms` }} />;
        })}
        <line x1={24} x2={770} y1={BASE} y2={BASE} className={s.axisInk} />
        {[500, 1000, 1500, 2000, 2500, 3000].map((v) => <text key={v} x={30 + ((v - LO) / BAND) * W3} y={BASE + 16}>£{v.toLocaleString("en-GB")}</text>)}
        <g style={{ transform: `translate(${you.x}px, ${you.y}px)` }} className={s.follow}>
          <line x1={4} x2={4} y1={-6} y2={-34} className={s.axisInk} />
          <text x={8} y={-28} className={s.tag}>YOUR AREA</text>
        </g>
      </svg>
    </Tile>
  );
}

/* B · Britain of waffles: the tile map where every tile is a £100 waffle */
function WaffleMap() {
  const cells: [string, number, number, number][] = [["Scotland", 2, 0, 24], ["N. Ireland", 0, 1, 21], ["North East", 3, 1, 22], ["North West", 2, 2, 27], ["Yorkshire", 3, 2, 25], ["Wales", 1, 3, 24], ["West Midlands", 2, 3, 28], ["East Midlands", 3, 3, 26], ["East", 4, 3, 31], ["South West", 1, 4, 32], ["South East", 3, 4, 33], ["London", 4, 4, 42]];
  const S = 7.4, CELL = 10 * S + 30;
  return (
    <Tile n="B" title="Of every £100 earned, the rent — region by region" forWhat="Renting · Affordability" wide from="Combines 06 and 09: the tile map keeps Britain's shape, and each tile is a waffle of one hundred pounds. The fuller the waffle, the bigger the bite.">
      <svg viewBox={`0 0 ${5 * CELL + 20} ${5 * CELL + 10}`} className={s.svg} style={{ maxWidth: 560 }}>
        {cells.map(([name, c, r, v]) => {
          const X = 10 + c * CELL, Y = 4 + r * CELL;
          return (
            <g key={name}>
              <text x={X} y={Y + 9} className={s.cellLabel}>{name}</text>
              <text x={X} y={Y + 24 + 10 * S} className={s.cellFig}>£{v}</text>
              {Array.from({ length: 100 }, (_, i) => (
                <rect key={i} x={X + (i % 10) * S} y={Y + 14 + Math.floor(i / 10) * S} width={S - 1.4} height={S - 1.4} className={i < v ? s.sq : s.sqOpen} />
              ))}
            </g>
          );
        })}
      </svg>
    </Tile>
  );
}

/* C · Rent change grid: regions down, years across, stepped tones; falls hatched */
function ChangeGrid() {
  const years = Array.from({ length: 15 }, (_, i) => 2011 + i);
  const grid = useMemo(() => { seed = 9; return REGIONS.map((_, ri) => years.map((y) => { let v = 1.5 + rnd() * 1.6 - ri * 0.05; if (y >= 2022) v += 3 + rnd() * 2.5; if (y === 2020 || y === 2021) v -= 1.4 + (ri === 0 ? 3 : 0); return Math.round(v * 10) / 10; })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const tone = (v: number) => `var(--bo-tone-${Math.max(0, Math.min(6, Math.floor(v / 1.4)))})`;
  return (
    <Tile n="C" title="Every region, every year: how fast rents rose" forWhat="Renting" from="Pushes 05: the calendar grid as a two-way table. Stepped tones of one ink for the size of the rise; a hatched cell is a year rents fell.">
      <svg viewBox="0 0 470 270" className={s.svg}>
        <defs>
          <pattern id="r2-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" stroke="var(--bo-ink)" strokeWidth="1.2" /></pattern>
        </defs>
        {years.map((y, i) => (i % 2 === 0 ? <text key={y} x={96 + i * 24 + 11} y={10} textAnchor="middle">{String(y).slice(2)}</text> : null))}
        {grid.map((row, ri) => (
          <g key={ri}>
            <text x={90} y={22 + ri * 20 + 12} textAnchor="end">{REGIONS[ri]}</text>
            {row.map((v, i) => <rect key={i} x={96 + i * 24} y={16 + ri * 20} width={22} height={18} fill={v < 0 ? "url(#r2-hatch)" : tone(v)} stroke={v < 0 ? "var(--bo-ink)" : "none"} strokeWidth={0.8} />)}
          </g>
        ))}
      </svg>
    </Tile>
  );
}

/* D · Sales calendar, with each year's total as a row of squares */
function SalesCalendar() {
  const grid = useMemo(() => { seed = 8; return Array.from({ length: 21 }, (_, yi) => Array.from({ length: 12 }, (_, m) => { const y = 2005 + yi; let v = 0.55 + Math.sin(((m - 3) / 12) * Math.PI * 2) * 0.12 + (rnd() - 0.5) * 0.08; if (y >= 2008 && y <= 2012) v -= 0.25; if (y === 2020 && m > 2 && m < 6) v -= 0.35; if (y === 2021 && (m === 5 || m === 8)) v += 0.4; return Math.max(0, Math.min(1, v)); })); }, []);
  const tone = (v: number) => `var(--bo-tone-${Math.min(6, Math.floor(v * 7))})`;
  return (
    <Tile n="D" title="Every month of sales, and each year's haul" forWhat="Prices · Transactions" from="Pushes 05: the same calendar, with each year's total sales counted out as squares on the right (one square per 50,000 sales), so the crash reads twice — as pale months and as a short row.">
      <svg viewBox="0 0 470 262" className={s.svg}>
        {"JFMAMJJASOND".split("").map((m, i) => <text key={i} x={46 + i * 18 + 8} y={10} textAnchor="middle">{m}</text>)}
        {grid.map((row, yi) => {
          const total = Math.round(row.reduce((a, b) => a + b, 0) * 2.6);
          return (
            <g key={yi}>
              {yi % 5 === 0 && <text x={40} y={16 + yi * 11 + 8} textAnchor="end">{2005 + yi}</text>}
              {row.map((v, m) => <rect key={m} x={46 + m * 18} y={14 + yi * 11} width={17} height={10} fill={tone(v)} />)}
              {Array.from({ length: total }, (_, k) => <rect key={k} x={272 + k * 8} y={15 + yi * 11} width={7} height={8} className={s.sq} />)}
            </g>
          );
        })}
      </svg>
    </Tile>
  );
}

/* E · Plates on columns of squares: each dwelling type stands on its price, years rebuild it */
const YEARS_E = [2005, 2015, 2025];
const TYPES_E = [["d-flat", "Flat", [160, 195, 245]], ["d-terraced", "Terraced", [150, 180, 255]], ["d-semi-detached", "Semi", [180, 215, 300]], ["d-detached", "Detached", [290, 345, 470]]] as const;
function PlateColumns() {
  const [play, setPlay] = useState(true);
  const [yi, setYi] = useCycle(YEARS_E.length, 2400, play);
  const PER = 10, COLS = 4, SQ = 16, ROWS = 13; // one square per £10k, four across
  return (
    <Tile
      n="E"
      title="Each kind of home, standing on its price"
      forWhat="Prices · Property types"
      wide
      from="Pushes 10: the plate stands on a column of squares, one per £10,000, so the price is counted, not just placed. Change the year and the columns build up beneath the homes."
      controls={<>
        {YEARS_E.map((y, k) => <button key={y} aria-pressed={yi === k} onClick={() => { setPlay(false); setYi(k); }}>{y}</button>)}
        <button onClick={() => setPlay((p) => !p)}>{play ? "Pause" : "Play"}</button>
      </>}
    >
      <div className={s.columns}>
        {TYPES_E.map(([plate, label, prices]) => {
          const n = Math.round(prices[yi]! / PER);
          const rows = Math.ceil(n / COLS);
          return (
            <figure key={plate} className={s.col}>
              <div className={s.colStack}>
                <span aria-hidden="true" className={s.colPlate} style={{ maskImage: `url(/brand/plates/${plate}.png)`, WebkitMaskImage: `url(/brand/plates/${plate}.png)`, transform: `translateY(${-rows * SQ}px)` }} />
                <svg width={COLS * SQ} height={ROWS * SQ} viewBox={`0 0 ${COLS * SQ} ${ROWS * SQ}`} className={s.colSvg}>
                  {Array.from({ length: ROWS * COLS }, (_, k) => {
                    const r = Math.floor(k / COLS), c = k % COLS;
                    return <rect key={k} x={c * SQ} y={(ROWS - 1 - r) * SQ} width={SQ - 2} height={SQ - 2} className={k < n ? s.sq : s.sqHidden} style={{ transitionDelay: `${r * 18}ms` }} />;
                  })}
                </svg>
              </div>
              <figcaption><span>{label}</span><b className="bo-fig">£{prices[yi]}k</b></figcaption>
            </figure>
          );
        })}
      </div>
    </Tile>
  );
}

export function Round2() {
  return (
    <section className={s.round}>
      <header className={s.roundHead}>
        <p className={s.eyebrow}>Round 2 · squares, grids and plates</p>
        <p>Built only from the forms you picked (05 calendar, 06 waffle, 09 tile map, 10 plates), plus the motion from 01 redone in squares.</p>
      </header>
      <div className={s.grid}>
        <RentStack />
        <WaffleMap />
        <ChangeGrid />
        <SalesCalendar />
        <PlateColumns />
      </div>
    </section>
  );
}
