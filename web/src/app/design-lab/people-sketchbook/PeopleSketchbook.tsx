"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import raw from "./data/age.json";
import s from "./sketchbook.module.css";

/* People & Society – Sketchbook 01 — "grown, not plotted".
   Rough studies, real data (ONS MYEB1, single year of age). Lab only. */

type Place = { code: string; name: string; country: string; p2011: number; p2025: number; median: number; old: number };
const D = raw as unknown as {
  source: string;
  years: number[];
  maxAge: number;
  uk: { female: number[][]; male: number[][] };
  places: Place[];
};
const YEARS = D.years;
const AGES = Array.from({ length: D.maxAge + 1 }, (_, a) => a);
const both = (yi: number, a: number) => D.uk.female[yi][a] + D.uk.male[yi][a];
const MAX_BOTH = Math.max(...YEARS.flatMap((_, yi) => AGES.filter((a) => a < 90).map((a) => both(yi, a))));
const LAST = YEARS.length - 1;
const SOURCE = "ONS – Mid-year population estimates, MYEB1 – UK, single year of age (90 = 90 and over) – mid-2011 to mid-2025 – release 1 Oct 2026";
const fmtM = (v: number) => `${(v / 1e6).toFixed(1)}m`;
/** Round for SVG attributes so server and client print identical numbers. */
const r1 = (n: number) => Math.round(n * 10) / 10;
/** Stable 0..1 hash of a string (FNV-1a). */
function hash01(key: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 100000) / 100000;
}

type Pt = [number, number];
/** Catmull-Rom through points → cubic Bézier path (open). */
function smooth(pts: Pt[], move = true): string {
  if (!pts.length) return "";
  let d = move ? `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}` : `L${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setR(m.matches);
    const on = () => setR(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return r;
}

function Study({ n, title, trying, controls, children }: { n: string; title: string; trying: string; controls?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className={s.study}>
      <div className={s.caption}>
        <div>
          <p className={s.eyebrow}>Study {n}</p>
          <h2>{title}</h2>
        </div>
        {controls ? <div className={s.controls}>{controls}</div> : <span />}
        <p className={s.trying}>{trying}</p>
      </div>
      {children}
      <p className={s.source}>{SOURCE}</p>
    </section>
  );
}

/* ——— 01 – Generational weather: one ridge per year, cohorts traced through them ——— */
function GenerationalWeather() {
  const W = 1200, X0 = 80, X1 = 1140, TOP = 210, STEP = 34, H = 200;
  const x = (a: number) => X0 + (a / 90) * (X1 - X0);
  const base = (yi: number) => TOP + yi * STEP;
  const yv = (yi: number, a: number) => base(yi) - (Math.min(both(yi, a), MAX_BOTH) / MAX_BOTH) * H;
  const ages = AGES.filter((a) => a < 90);
  const cohorts = [1946, 1964, 1990, 2011];
  return (
    <svg className={s.plot} viewBox={`0 0 ${W} ${base(LAST) + 70}`} role="img" aria-label="UK population by single year of age, one ridge per year from 2011 to 2025, with four birth cohorts traced through the ridges">
      {YEARS.map((yr, yi) => {
        const pts: Pt[] = ages.map((a) => [x(a), yv(yi, a)]);
        return (
          <g key={yr}>
            <path d={`${smooth(pts)}L${x(89)},${base(yi)}L${x(0)},${base(yi)}Z`} fill="var(--bo-paper)" stroke="none" />
            <path d={smooth(pts)} fill="none" stroke="var(--bo-ink)" strokeWidth={yi === LAST ? 2 : 1} />
            <text x={X0 - 14} y={r1(pts[0][1]) + 4} textAnchor="end">{yr}</text>
          </g>
        );
      })}
      {cohorts.map((b) => {
        const pts: Pt[] = YEARS.map((yr, yi) => [yr - b, yi] as const).filter(([a]) => a >= 0 && a < 90).map(([a, yi]) => [x(a), yv(yi, a)]);
        if (!pts.length) return null;
        const end = pts[pts.length - 1];
        return (
          <g key={b}>
            <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="var(--bo-ink)" strokeWidth={1.25} />
            {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={2.4} className={s.ink} />)}
            <text x={end[0] + 8} y={end[1] + 4}>born {b}</text>
          </g>
        );
      })}
      {[0, 10, 20, 30, 40, 50, 60, 70, 80, 89].map((a) => (
        <text key={a} x={x(a)} y={base(LAST) + 26} textAnchor="middle">{a === 89 ? "89" : a}</text>
      ))}
      <line x1={X0} x2={X1} y1={base(LAST) + 8} y2={base(LAST) + 8} stroke="var(--bo-ink)" />
      <text x={X1} y={base(LAST) + 50} textAnchor="end">age in years →</text>
    </svg>
  );
}

/* ——— 02 – A crowd: one dot per 10,000 people, re-forming between arrangements ——— */
const PER_DOT = 10_000;
type Dot = { x: number; y: number; seed: number };
type Frame = Map<string, Dot>;
function buildFrames(): { pyr: Frame[]; stage: Frame[] } {
  const pyr: Frame[] = [], stage: Frame[] = [];
  const centres = [{ x: 250, max: 15 }, { x: 590, max: 64 }, { x: 960, max: 90 }];
  YEARS.forEach((yr, yi) => {
    const p: Frame = new Map(), st: Frame = new Map();
    const group = (a: number) => (a <= 15 ? 0 : a <= 64 ? 1 : 2);
    const count = [0, 0, 0];
    for (const a of AGES) count[group(a)] += Math.round(D.uk.male[yi][a] / PER_DOT) + Math.round(D.uk.female[yi][a] / PER_DOT);
    // Each person keeps a fixed spot inside their life-stage crowd (stable hash),
    // so only the people crossing 16 or 65 walk between crowds.
    const R = count.map((c) => 2.7 * Math.sqrt(c));
    for (const a of AGES) {
      for (const sex of ["male", "female"] as const) {
        const n = Math.round(D.uk[sex][yi][a] / PER_DOT);
        const dir = sex === "male" ? -1 : 1;
        const g = group(a);
        for (let k = 0; k < n; k++) {
          const key = `${sex}|${yr - a}|${k}`;
          const seed = hash01(key, 3) * 100;
          p.set(key, { x: 600 + dir * (8 + k * 5), y: 640 - a * 6.3, seed });
          const r = R[g] * Math.sqrt(hash01(key, 1)), th = hash01(key, 2) * Math.PI * 2;
          st.set(key, { x: centres[g].x + r * Math.cos(th), y: 350 + r * Math.sin(th), seed });
        }
      }
    }
    pyr.push(p);
    stage.push(st);
  });
  return { pyr, stage };
}

function Crowd() {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const frames = useMemo(buildFrames, []);
  const [year, setYear] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [mode, setMode] = useState<"age" | "stage">("age");
  const st = useRef({ t: 0, m: 0, target: 0, playing: true, visible: true, reduced: false });

  useEffect(() => { st.current.target = mode === "stage" ? 1 : 0; if (st.current.reduced) st.current.m = st.current.target; }, [mode]);
  useEffect(() => { st.current.playing = playing; }, [playing]);
  useEffect(() => { st.current.reduced = reduced; if (reduced) setPlaying(false); }, [reduced]);

  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext("2d")!;
    const css = getComputedStyle(cv);
    const ink = css.getPropertyValue("--bo-ink").trim() || "#0618f5";
    const text = css.getPropertyValue("--bo-text").trim() || "#012169";
    const font = css.getPropertyValue("--bo-f-data").trim() || "monospace";
    const io = new IntersectionObserver(([e]) => { st.current.visible = e.isIntersecting; });
    io.observe(cv);
    let raf = 0, last = performance.now(), shown = -1;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const S = st.current;
      if (!S.visible) { last = now; return; }
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (S.playing && !S.reduced) {
        S.t += dt / 1.3;
        if (S.t > LAST + 0.9) S.t = 0;
      }
      if (!S.reduced) S.m += (S.target - S.m) * Math.min(1, dt * 3);
      const yi = Math.min(LAST, Math.floor(S.t));
      if (yi !== shown) { shown = yi; setYear(yi); }
      const dpr = window.devicePixelRatio || 1;
      const w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      const k = (w / 1200) * dpr;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.clearRect(0, 0, 1200, 700);
      const nxt = Math.min(LAST, yi + 1);
      const fr = S.t - yi;
      const f = yi === LAST ? 0 : fr >= 1 ? 1 : fr * fr * (3 - 2 * fr);
      const m = S.m * S.m * (3 - 2 * S.m);
      const A = frames.pyr[yi], B = frames.pyr[nxt], As = frames.stage[yi], Bs = frames.stage[nxt];
      const time = now / 1000;
      ctx.fillStyle = ink;
      const plot = (a?: Dot, b?: Dot, as?: Dot, bs?: Dot) => {
        const pa = a ?? b!, pb = b ?? a!, sa = as ?? bs!, sb = bs ?? as!;
        const px = pa.x + (pb.x - pa.x) * f, py = pa.y + (pb.y - pa.y) * f;
        const sx = sa.x + (sb.x - sa.x) * f, sy = sa.y + (sb.y - sa.y) * f;
        let x = px + (sx - px) * m, y = py + (sy - py) * m;
        if (!S.reduced) { x += Math.sin(time * 0.7 + pa.seed) * 0.8; y += Math.cos(time * 0.5 + pa.seed * 1.3) * 0.8; }
        const r = 1.7 * (a && b ? 1 : a ? 1 - f : f);
        if (r < 0.15) return;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      };
      A.forEach((a, key) => plot(a, B.get(key), As.get(key), Bs.get(key)));
      if (f > 0) B.forEach((b, key) => { if (!A.has(key)) plot(undefined, b, undefined, Bs.get(key)); });
      ctx.fillStyle = text;
      ctx.font = `500 11px ${font}`;
      ctx.textAlign = "center";
      if (m < 0.5) {
        ctx.fillText("MEN", 380, 680); ctx.fillText("WOMEN", 820, 680);
        [0, 20, 40, 60, 80].forEach((a) => { ctx.textAlign = "left"; ctx.fillText(`${a}`, 40, 644 - a * 6.3); });
        ctx.textAlign = "left"; ctx.fillText("AGE", 40, 40);
      } else {
        const g = [[0, 15], [16, 64], [65, 90]];
        [250, 590, 960].forEach((cx, i) => {
          const tot = AGES.filter((a) => a >= g[i][0] && a <= g[i][1]).reduce((acc, a) => acc + both(yi, a), 0);
          ctx.fillText(`${i === 2 ? "65 AND OVER" : `AGED ${g[i][0]}–${g[i][1]}`} – ${fmtM(tot)}`, cx, 640);
        });
      }
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, [frames]);

  return (
    <Study
      n="02"
      title="A crowd of sixty-nine million"
      trying="Every dot is 10,000 people and keeps its identity: each row is a birth year, so a generation climbs the pyramid one row a year. Switch the arrangement and the same people walk into life stages rather than jumping to a new chart."
      controls={<>
        <button aria-pressed={mode === "age"} onClick={() => setMode("age")}>By age</button>
        <button aria-pressed={mode === "stage"} onClick={() => setMode("stage")}>Life stages</button>
        <button onClick={() => setPlaying((p) => !p)} style={{ marginLeft: 16 }}>{playing ? "Pause" : "Play"}</button>
        <input className={s.scrub} type="range" min={0} max={LAST} value={year} aria-label="Year"
          onChange={(e) => { st.current.t = +e.target.value; setPlaying(false); setYear(+e.target.value); }} />
        <span className={s.year}>{YEARS[year]}</span>
      </>}
    >
      <div className={s.canvasWrap}>
        <canvas ref={ref} role="img" aria-label={`UK population drawn as one dot per 10,000 people, ${mode === "age" ? "arranged by age and sex" : "gathered into three life stages"}, mid-${YEARS[year]}`} />
      </div>
    </Study>
  );
}

/* ——— 03 – Growth rings: age runs round the clock, each year adds a ring ——— */
function GrowthRings() {
  const [hi, setHi] = useState(LAST);
  const cx = 600, cy = 420, R0 = 120, RS = 250;
  const th = (a: number) => -Math.PI / 2 + 0.12 + (a / 89) * (Math.PI * 2 - 0.24);
  const pt = (yi: number, a: number): Pt => {
    const r = R0 + (both(yi, a) / MAX_BOTH) * RS;
    return [cx + r * Math.cos(th(a)), cy + r * Math.sin(th(a))];
  };
  const ages = AGES.filter((a) => a < 90);
  const total = ages.reduce((acc, a) => acc + both(hi, a), 0) + both(hi, 90);
  return (
    <Study
      n="03"
      title="Growth rings"
      trying="Age runs clockwise from the top; distance from the centre is how many people are that age. Fifteen years lie on top of each other like rings in a trunk, and the bulges move round as generations age."
      controls={<>
        <input className={s.scrub} type="range" min={0} max={LAST} value={hi} aria-label="Year" onChange={(e) => setHi(+e.target.value)} />
        <span className={s.year}>{YEARS[hi]}</span>
      </>}
    >
      <svg className={s.plot} viewBox="0 0 1200 840" role="img" aria-label={`UK population by age drawn as rings, one per year; ${YEARS[hi]} highlighted`}>
        {[0, 10, 20, 30, 40, 50, 60, 70, 80].map((a) => {
          const r = R0 + RS + 36;
          return (
            <g key={a}>
              <line x1={r1(cx + (R0 - 12) * Math.cos(th(a)))} y1={r1(cy + (R0 - 12) * Math.sin(th(a)))} x2={r1(cx + (R0 - 4) * Math.cos(th(a)))} y2={r1(cy + (R0 - 4) * Math.sin(th(a)))} stroke="var(--bo-ink)" />
              <text x={r1(cx + r * Math.cos(th(a)))} y={r1(cy + r * Math.sin(th(a)) + 4)} textAnchor="middle">{a}</text>
            </g>
          );
        })}
        <circle cx={cx} cy={cy} r={R0} fill="none" stroke="var(--bo-ink)" strokeDasharray="2 4" />
        {YEARS.map((yr, yi) => (
          <path key={yr} d={smooth(ages.map((a) => pt(yi, a)))} fill="none" stroke="var(--bo-ink)" strokeWidth={yi === hi ? 2.5 : 0.6} />
        ))}
        <text x={cx} y={cy - 18} textAnchor="middle">MID-{YEARS[hi]}</text>
        <text x={cx} y={cy + 30} textAnchor="middle" style={{ font: "300 46px var(--bo-f-fig)", fill: "var(--bo-ink)" }}>{fmtM(total)}</text>
        <text x={cx + 40} y={cy - R0 - RS - 40} textAnchor="start">age, clockwise →</text>
      </svg>
    </Study>
  );
}

/* ——— 04 – Cohort threads: every birth year is a thread, thickness = how many ——— */
function CohortThreads() {
  const FLOOR = 400_000;
  const W = 1200, X0 = 100, X1 = 1080, Y0 = 720, Y1 = 60;
  const x = (yi: number) => X0 + (yi / LAST) * (X1 - X0);
  const y = (a: number) => Y0 - (a / 89) * (Y0 - Y1);
  const births = Array.from({ length: 2025 - 1922 + 1 }, (_, i) => 1922 + i);
  const threads = births.map((b) => {
    const pts = YEARS.map((yr, yi) => ({ yi, a: yr - b })).filter((p) => p.a >= 0 && p.a < 90).map((p) => ({ ...p, w: Math.max(0.5, ((both(p.yi, p.a) - FLOOR) / (MAX_BOTH - FLOOR)) * 6.8) }));
    return { b, pts };
  }).filter((t) => t.pts.length);
  const ribbon = (pts: { yi: number; a: number; w: number }[]) => {
    if (pts.length === 1) { const p = pts[0]; return `M${x(p.yi) - 3},${y(p.a) - p.w / 2}h6v${p.w}h-6Z`; }
    const up = pts.map((p) => `${x(p.yi).toFixed(1)},${(y(p.a) - p.w / 2).toFixed(1)}`);
    const dn = [...pts].reverse().map((p) => `${x(p.yi).toFixed(1)},${(y(p.a) + p.w / 2).toFixed(1)}`);
    return `M${up.join("L")}L${dn.join("L")}Z`;
  };
  const marks = [1946, 1964, 1990];
  return (
    <Study
      n="04"
      title="Cohort threads"
      trying="Each thread is everyone born in one year, followed from 2011 to 2025. Thickness is how many of them are living here, measured above a floor of 400,000 so the differences show. The baby-boom threads are thick; threads in the twenties swell as people arrive from abroad, and old ones taper away."
    >
      <svg className={s.plot} viewBox={`0 0 ${W} 780`} role="img" aria-label="Each UK birth cohort from 1922 to 2025 drawn as a thread across 2011 to 2025, thickness showing its size">
        {threads.map((t) => <path key={t.b} d={ribbon(t.pts)} className={s.ink} />)}
        {[0, 20, 40, 60, 80].map((a) => <text key={a} x={X1 + 20} y={y(a) + 4}>{a}</text>)}
        <text x={X1 + 20} y={Y1 - 20}>AGE</text>
        {[0, 4, 9, LAST].map((yi) => <text key={yi} x={x(yi)} y={Y0 + 40} textAnchor="middle">{YEARS[yi]}</text>)}
        {marks.map((b) => (
          <text key={b} x={X0 - 12} y={y(2011 - b) + 4} textAnchor="end">born {b}</text>
        ))}
      </svg>
    </Study>
  );
}

/* ——— 05 – Places as seeds: 361 local authorities, settled by median age ——— */
function Seeds() {
  const [hover, setHover] = useState<Place | null>(null);
  const nodes = useMemo(() => {
    const P = D.places;
    const lo = Math.min(...P.map((p) => p.median)), hi = Math.max(...P.map((p) => p.median));
    const maxPop = Math.max(...P.map((p) => p.p2025));
    const tx = (m: number) => 90 + ((m - lo) / (hi - lo)) * 1020;
    const n = P.map((p, i) => ({ p, r: Math.max(1.6, Math.sqrt(p.p2025 / maxPop) * 26), x: tx(p.median) + ((i * 37) % 11) - 5, y: 300 + (((i * 7919) % 200) - 100), tx: tx(p.median) }));
    for (let it = 0; it < 260; it++) {
      for (const a of n) { a.x += (a.tx - a.x) * 0.06; a.y += (300 - a.y) * 0.012; }
      for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) {
        const a = n[i], b = n[j];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, min = a.r + b.r + 1.2;
        if (d < min) { const push = (min - d) / d / 2; a.x -= dx * push; a.y -= dy * push; b.x += dx * push; b.y += dy * push; }
      }
    }
    for (const a of n) { a.x = r1(a.x); a.y = r1(a.y); }
    return { n, lo, hi, tx };
  }, []);
  const ticks = Array.from({ length: Math.floor((nodes.hi - nodes.lo) / 5) + 1 }, (_, i) => Math.ceil(nodes.lo / 5) * 5 + i * 5).filter((m) => m <= nodes.hi);
  const youngest = D.places.reduce((a, b) => (b.median < a.median ? b : a));
  const oldest = D.places.reduce((a, b) => (b.median > a.median ? b : a));
  return (
    <Study
      n="05"
      title="Places as seeds"
      trying="Each seed is a local authority, sized by population and drifting left or right by its median age. The solid core is the share aged 65 and over. Places settle into one organic drift rather than a ranked bar list."
    >
      <svg className={s.plot} viewBox="0 0 1200 640" role="img" aria-label="361 UK local authorities as circles sized by population, positioned by median age in 2025, with an inner core sized by the share aged 65 and over">
        {nodes.n.map(({ p, r, x, y }) => (
          <g key={p.code} onMouseEnter={() => setHover(p)} onMouseLeave={() => setHover(null)} style={{ cursor: "default" }}>
            <circle cx={x} cy={y} r={r} fill="var(--bo-paper)" stroke="var(--bo-ink)" strokeWidth={hover?.code === p.code ? 2.2 : 0.9} />
            <circle cx={x} cy={y} r={r * Math.sqrt(p.old)} className={s.ink} />
            <title>{`${p.name} – median age ${p.median} – ${(p.old * 100).toFixed(0)}% aged 65+ – ${p.p2025.toLocaleString("en-GB")} people`}</title>
          </g>
        ))}
        {ticks.map((m) => <text key={m} x={nodes.tx(m)} y={610} textAnchor="middle">{m}</text>)}
        <text x={1110} y={632} textAnchor="end">median age, mid-2025 →</text>
        <text x={nodes.tx(youngest.median)} y={40} textAnchor="start">{youngest.name} – {youngest.median}</text>
        <text x={nodes.tx(oldest.median)} y={40} textAnchor="end">{oldest.name} – {oldest.median}</text>
      </svg>
      <p className={s.hover}>{hover ? `${hover.name} – median age ${hover.median} – ${(hover.old * 100).toFixed(0)}% aged 65 and over – ${hover.p2025.toLocaleString("en-GB")} people` : " "}</p>
    </Study>
  );
}

export function PeopleSketchbook() {
  return (
    <main className={s.page}>
      <nav>
        <Link href="/design-lab">← Design lab</Link>
        <span>Visual lab – internal</span>
      </nav>
      <header className={s.header}>
        <p className={s.eyebrow}>People &amp; Society – Sketchbook 01</p>
        <h1>Grown, not plotted</h1>
        <p>Rough studies for a more human way of drawing population. Same ink, same data conventions; the forms are allowed to drift, gather and age. Some of these will not work, and that is the point.</p>
      </header>
      <Study n="01" title="Generational weather" trying="Fifteen years of the age profile, stacked like a ridge range. Four birth years are traced across the ridges so you can follow a generation getting older, rather than reading fifteen separate pyramids.">
        <GenerationalWeather />
      </Study>
      <Crowd />
      <GrowthRings />
      <CohortThreads />
      <Seeds />
    </main>
  );
}
