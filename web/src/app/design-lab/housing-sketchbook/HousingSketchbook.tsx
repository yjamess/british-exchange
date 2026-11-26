"use client";

import Link from "next/link";
import { Delaunay } from "d3-delaunay";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import raw from "./data/housing.json";
import s from "../people-sketchbook/sketchbook.module.css";
import h from "./housing.module.css";

/* Housing & Land – Sketchbook 01 — "surveyed and built". Rough studies, real data. Lab only. */

type TenureRow = { year: number; "owner-occupied": number; "private-rented": number; "private-registered-provider": number; "local-authority": number; all: number | null };
type Place = { code: string; name: string; lon: number; lat: number; ring: number[][]; net: number | null };
const D = raw as unknown as {
  sources: Record<"tenure" | "condition" | "net" | "boundaries", string>;
  tenure: TenureRow[];
  condition: Record<string, Record<string, number>>;
  places: Place[];
  unmatched: string[];
};

/* ——— the shared tenure language: one ink, four marks ——— */
const TENURES = [
  { key: "owner-occupied", label: "Owner occupied", mark: "paper", cond: "owner-occupied" },
  { key: "private-rented", label: "Private rented", mark: "hatch", cond: "private-rented" },
  { key: "private-registered-provider", label: "Housing association", mark: "stipple", cond: "housing-association" },
  { key: "local-authority", label: "Council", mark: "solid", cond: "local-authority" },
] as const;
type TenureKey = (typeof TENURES)[number]["key"];
type Mark = (typeof TENURES)[number]["mark"];

function Marks({ id }: { id: string }) {
  return (
    <defs>
      <pattern id={`${id}-hatch`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="5" stroke="var(--bo-ink)" strokeWidth="1.3" />
      </pattern>
      <pattern id={`${id}-stipple`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <circle cx="2" cy="2" r="0.95" fill="var(--bo-ink)" />
      </pattern>
    </defs>
  );
}
const fillOf = (id: string, m: Mark) => (m === "solid" ? "var(--bo-ink)" : m === "paper" ? "var(--bo-paper)" : `url(#${id}-${m})`);

function Key({ id }: { id: string }) {
  return (
    <p className={h.key}>
      {TENURES.map((t) => (
        <span key={t.key}>
          <svg width="14" height="14" aria-hidden="true">
            <Marks id={`${id}k`} />
            <rect x="0.5" y="0.5" width="13" height="13" fill={fillOf(`${id}k`, t.mark)} stroke="var(--bo-ink)" />
          </svg>
          {t.label}
        </span>
      ))}
    </p>
  );
}

function Study({ n, title, trying, source, controls, children }: { n: string; title: string; trying: string; source: string; controls?: ReactNode; children: ReactNode }) {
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
      <p className={s.source}>{source}</p>
    </section>
  );
}

const fmtM = (v: number) => `${(v / 1e6).toFixed(1)}m`;
const YEARS = D.tenure.map((r) => r.year);
const LATEST = D.tenure[D.tenure.length - 1]!;

/* ——— 01 – The street: one house per 100,000 homes ——— */
type StreetMode = "tenure" | "condition" | "energy";
function Street() {
  const id = useId().replace(/:/g, "");
  const [yi, setYi] = useState(YEARS.length - 1);
  const [mode, setMode] = useState<StreetMode>("tenure");
  const row = mode === "tenure" ? D.tenure[yi]! : LATEST;
  const houses = useMemo(() => {
    const out: { mark: Mark; poor: boolean; low: boolean }[] = [];
    for (const t of TENURES) {
      const n = Math.round(row[t.key] / 100_000);
      const c = D.condition[t.cond] ?? {};
      const poor = Math.round((n * (c["non-decent"] ?? 0)) / 100);
      const low = Math.round((n * (c["band-e-f-g"] ?? 0)) / 100);
      for (let i = 0; i < n; i++) out.push({ mark: t.mark, poor: i < poor, low: n - i <= low });
    }
    return out;
  }, [row]);
  const PER = 32, W = 34, BODY = 30, ROOF = 15, GAP = 30;
  const rows = Math.ceil(houses.length / PER);
  const height = rows * (BODY + ROOF + GAP) + 10;
  const poorTotal = houses.filter((x) => x.poor).length, lowTotal = houses.filter((x) => x.low).length;
  return (
    <Study
      n="01"
      title="A street of England"
      trying="Every house is 100,000 homes, drawn in pen and set out in terraces. The front of each house carries its tenure. Switch to condition and boarded windows mark homes that fail the decent homes standard; switch to energy and a solid roof marks a poor energy rating (E to G). Move the year and the street rebuilds itself."
      source={`${D.sources.tenure} – ${D.sources.condition} – condition and energy use 2024 survey rates applied to the 2025 stock`}
      controls={<>
        <button aria-pressed={mode === "tenure"} onClick={() => setMode("tenure")}>Who owns it</button>
        <button aria-pressed={mode === "condition"} onClick={() => setMode("condition")}>Condition</button>
        <button aria-pressed={mode === "energy"} onClick={() => setMode("energy")}>Energy rating</button>
        {mode === "tenure" && <input className={s.scrub} type="range" min={0} max={YEARS.length - 1} value={yi} aria-label="Year" onChange={(e) => setYi(+e.target.value)} />}
        <span className={s.year}>{mode === "tenure" ? YEARS[yi] : LATEST.year}</span>
      </>}
    >
      <Key id={id} />
      <svg className={s.plot} viewBox={`0 0 ${PER * W + 20} ${height}`} role="img" aria-label={`England's ${fmtM(houses.length * 1e5)} homes as ${houses.length} houses of 100,000, by tenure`}>
        <Marks id={id} />
        {houses.map((x, i) => {
          const r = Math.floor(i / PER), c = i % PER;
          const X = 10 + c * W, base = 10 + r * (BODY + ROOF + GAP) + ROOF + BODY;
          const top = base - BODY;
          const roofSolid = mode === "energy" && x.low;
          const boarded = mode === "condition" && x.poor;
          return (
            <g key={i}>
              <path d={`M${X},${top}L${X + W / 2},${top - ROOF}L${X + W},${top}Z`} fill={roofSolid ? "var(--bo-ink)" : "var(--bo-paper)"} stroke="var(--bo-ink)" strokeWidth={1} />
              <rect x={X} y={top} width={W} height={BODY} fill={fillOf(id, x.mark)} stroke="var(--bo-ink)" strokeWidth={1} />
              {/* windows and door sit on paper so the facade mark stays legible */}
              {[X + 5, X + W - 13].map((wx) => (
                <g key={wx}>
                  <rect x={wx} y={top + 5} width={8} height={8} fill="var(--bo-paper)" stroke="var(--bo-ink)" strokeWidth={0.9} />
                  {boarded && <path d={`M${wx},${top + 5}l8,8M${wx + 8},${top + 5}l-8,8`} stroke="var(--bo-ink)" strokeWidth={1.4} />}
                </g>
              ))}
              <rect x={X + W / 2 - 4} y={base - 13} width={8} height={13} fill={boarded ? "var(--bo-ink)" : "var(--bo-paper)"} stroke="var(--bo-ink)" strokeWidth={0.9} />
            </g>
          );
        })}
      </svg>
      <p className={h.readout}>
        <span><b className="bo-fig">{houses.length}</b> houses – {fmtM(houses.length * 1e5)} homes</span>
        {mode === "condition" && <span><b className="bo-fig">{poorTotal}</b> boarded – fail the decent homes standard</span>}
        {mode === "energy" && <span><b className="bo-fig">{lowTotal}</b> solid roofs – energy rating E, F or G</span>}
      </p>
    </Study>
  );
}

/* ——— 02 – Spikes: homes added in ten years, rising from each local authority ——— */
function Spikes() {
  const [hover, setHover] = useState<Place | null>(null);
  const geo = useMemo(() => {
    const ps = D.places;
    const lons = ps.flatMap((p) => p.ring.map((q) => q[0]!)), lats = ps.flatMap((p) => p.ring.map((q) => q[1]!));
    const lon0 = Math.min(...lons), lat1 = Math.max(...lats), lat0 = Math.min(...lats);
    const kx = Math.cos((53.5 * Math.PI) / 180);
    const k = 900 / (lat1 - lat0);
    const x = (lon: number) => Math.round((lon - lon0) * kx * k * 10) / 10 + 40;
    const y = (lat: number) => Math.round((lat1 - lat) * k * 10) / 10 + 260;
    const max = Math.max(...ps.map((p) => p.net ?? 0));
    const spikes = ps.filter((p) => p.net != null && p.net > 0).sort((a, b) => b.lat - a.lat);
    const width = Math.max(...lons.map((l) => x(l))) + 40;
    // Frame: from the tallest spike above the northernmost tip to the south coast.
    const top = Math.min(...spikes.map((p) => y(p.lat) - ((p.net ?? 0) / max) * 230), y(lat1)) - 24;
    return { x, y, max, spikes, width, top, height: y(lat0) + 30 - top };
  }, []);
  const top = [...geo.spikes].sort((a, b) => (b.net ?? 0) - (a.net ?? 0)).slice(0, 5).map((p) => p.code);
  return (
    <Study
      n="02"
      title="Where the homes went up"
      trying="Each spike rises from a local authority, as tall as the homes it added over ten years. Drawn like an engraved relief rather than a coloured map, so the cities read as peaks and the quiet places as flat ground."
      source={`${D.sources.net} – ${D.sources.boundaries}${D.unmatched.length ? ` – ${D.unmatched.length} areas with new codes not drawn` : ""}`}
    >
      <svg className={s.plot} viewBox={`0 ${Math.round(geo.top)} ${geo.width} ${Math.round(geo.height)}`} role="img" aria-label="Net additional dwellings over ten years by English local authority, drawn as spikes on a map">
        {D.places.map((p) => (
          <path key={p.code} d={`M${p.ring.map((q) => `${geo.x(q[0]!)},${geo.y(q[1]!)}`).join("L")}Z`} fill="none" stroke="var(--bo-ink-20)" strokeWidth={0.6} />
        ))}
        {geo.spikes.map((p) => {
          const X = geo.x(p.lon), Y = geo.y(p.lat), H = Math.round(((p.net ?? 0) / geo.max) * 230 * 10) / 10;
          const on = hover?.code === p.code;
          return (
            <g key={p.code} onMouseEnter={() => setHover(p)} onMouseLeave={() => setHover(null)}>
              <path d={`M${X - 3},${Y}L${X},${Y - H}L${X + 3},${Y}Z`} fill="var(--bo-ink)" stroke="var(--bo-paper)" strokeWidth={0.7} />
              {(on || top.includes(p.code)) && <text x={X + 6} y={Y - H + 4} className={h.spikeLabel}>{p.name}</text>}
              <title>{`${p.name} – ${(p.net ?? 0).toLocaleString("en-GB")} homes added`}</title>
            </g>
          );
        })}
      </svg>
      <p className={h.readout}>
        {hover ? <span>{hover.name} – <b className="bo-fig">{(hover.net ?? 0).toLocaleString("en-GB")}</b> homes added</span> : <span>Point at a spike to read it</span>}
      </p>
    </Study>
  );
}

/* ——— 03 – Stippled plates: each tenure's plate drawn with one dot per 2,000 of its homes ——— */
const PLATES = [
  { src: "/brand/plates/t-owner.png", label: "Owner occupied", homes: LATEST["owner-occupied"], cond: "owner-occupied" },
  { src: "/brand/plates/t-private.png", label: "Private rented", homes: LATEST["private-rented"], cond: "private-rented" },
  { src: "/brand/plates/t-social.png", label: "Social rented", homes: LATEST["private-registered-provider"] + LATEST["local-authority"], cond: "social-rented" },
];
const PER_DOT = 2_000;
const SIZE = 220;

function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => setR(window.matchMedia("(prefers-reduced-motion: reduce)").matches), []);
  return r;
}

function StipplePlate({ src, n, poorShare, onlyPoor, label, reduced }: { src: string; n: number; poorShare: number; onlyPoor: boolean; label: string; reduced: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pts = useRef<Float64Array | null>(null);
  const onlyRef = useRef(onlyPoor);
  onlyRef.current = onlyPoor;
  const draw = useRef<() => void>(() => {});

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.src = src;
    img.onload = () => {
      if (cancelled) return;
      const off = document.createElement("canvas");
      off.width = SIZE; off.height = SIZE;
      const octx = off.getContext("2d")!;
      octx.drawImage(img, 0, 0, SIZE, SIZE);
      const a = octx.getImageData(0, 0, SIZE, SIZE).data;
      const dens = new Float64Array(SIZE * SIZE);
      for (let i = 0; i < dens.length; i++) dens[i] = Math.pow(a[i * 4 + 3]! / 255, 1.4);
      // Seeded rejection sampling: start points where the plate has ink.
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const p = new Float64Array(n * 2);
      for (let i = 0; i < n; ) {
        const x = rnd() * SIZE, y = rnd() * SIZE;
        if (rnd() < dens[Math.floor(y) * SIZE + Math.floor(x)]!) { p[i * 2] = x; p[i * 2 + 1] = y; i++; }
      }
      pts.current = p;
      const cv = ref.current!;
      const ctx = cv.getContext("2d")!;
      const ink = getComputedStyle(cv).getPropertyValue("--bo-ink").trim() || "#0618f5";
      const poorCount = Math.round(n * poorShare);
      draw.current = () => {
        const dpr = window.devicePixelRatio || 1;
        const w = cv.clientWidth;
        if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(w * dpr); }
        const k = (w / SIZE) * dpr;
        ctx.setTransform(k, 0, 0, k, 0, 0);
        ctx.clearRect(0, 0, SIZE, SIZE);
        ctx.fillStyle = ink;
        const P = pts.current!;
        // Every (1/share)th dot is a non-decent home: spread evenly through the plate.
        const stride = poorCount > 0 ? n / poorCount : Infinity;
        for (let i = 0; i < n; i++) {
          const poor = Math.floor(i / stride) !== Math.floor((i + 1) / stride) || (stride === 1);
          if (onlyRef.current && !poor) continue;
          ctx.beginPath();
          ctx.arc(P[i * 2]!, P[i * 2 + 1]!, 0.62, 0, Math.PI * 2);
          ctx.fill();
        }
      };
      // Weighted Lloyd relaxation (Secord 2002), a few iterations per frame so the plate settles.
      let iter = 0;
      const ITERS = reduced ? 0 : 40;
      const step = () => {
        if (cancelled) return;
        if (iter >= ITERS) { draw.current(); return; }
        const P = pts.current!;
        const del = new Delaunay(P);
        const cx = new Float64Array(n), cy = new Float64Array(n), w = new Float64Array(n);
        let hint = 0;
        for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
          const d = dens[y * SIZE + x]!;
          if (d <= 0.01) continue;
          hint = del.find(x + 0.5, y + 0.5, hint);
          cx[hint] += (x + 0.5) * d; cy[hint] += (y + 0.5) * d; w[hint] += d;
        }
        for (let i = 0; i < n; i++) if (w[i]! > 0) { P[i * 2] = P[i * 2]! + (cx[i]! / w[i]! - P[i * 2]!) * 1.6; P[i * 2 + 1] = P[i * 2 + 1]! + (cy[i]! / w[i]! - P[i * 2 + 1]!) * 1.6; }
        iter++;
        draw.current();
        requestAnimationFrame(step);
      };
      draw.current();
      requestAnimationFrame(step);
    };
    return () => { cancelled = true; };
  }, [src, n, poorShare, reduced]);

  useEffect(() => { draw.current(); }, [onlyPoor]);

  return (
    <figure className={h.plate}>
      <canvas ref={ref} role="img" aria-label={`${label}: ${onlyPoor ? "non-decent homes only" : "all homes"}, one dot per 2,000 homes`} />
      <figcaption>
        <span>{label}</span>
        <b className="bo-fig">{onlyPoor ? `${Math.round(n * poorShare).toLocaleString("en-GB")}` : n.toLocaleString("en-GB")}</b>
        <span className={h.small}>dots</span>
      </figcaption>
    </figure>
  );
}

function Stipples() {
  const reduced = useReducedMotion();
  const [onlyPoor, setOnlyPoor] = useState(false);
  return (
    <Study
      n="03"
      title="Plates drawn by the homes"
      trying="Each tenure's plate is drawn with one dot for every 2,000 of its homes, so the owner's deed is dense and the social letterbox is sparse. The dots settle into the drawing as you watch. Show only the homes that fail the decent homes standard and each plate fades to the dots that remain."
      source={`${D.sources.tenure} – ${LATEST.year} – ${D.sources.condition} – non-decent dots apply the survey rate to the 2025 stock`}
      controls={<>
        <button aria-pressed={!onlyPoor} onClick={() => setOnlyPoor(false)}>All homes</button>
        <button aria-pressed={onlyPoor} onClick={() => setOnlyPoor(true)}>Non-decent homes</button>
      </>}
    >
      <div className={h.plates}>
        {PLATES.map((p) => (
          <StipplePlate
            key={p.src}
            src={p.src}
            label={p.label}
            n={Math.round(p.homes / PER_DOT)}
            poorShare={(D.condition[p.cond]?.["non-decent"] ?? 0) / 100}
            onlyPoor={onlyPoor}
            reduced={reduced}
          />
        ))}
      </div>
    </Study>
  );
}

/* ——— 04 – Exploded tenure block: the stock as a building, pulled apart by tenure ——— */
function useTween(target: number[], ms = 500) {
  const [v, setV] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = performance.now(), a = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms), e = t * t * (3 - 2 * t);
      const next = target.map((x, i) => (a[i] ?? x) + (x - (a[i] ?? x)) * e);
      setV(next);
      from.current = next;
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target.join(",")]);
  return v;
}

function Block() {
  const id = useId().replace(/:/g, "");
  const [yi, setYi] = useState(YEARS.length - 1);
  const [playing, setPlaying] = useState(false);
  const row = D.tenure[yi]!;
  // Bottom to top: council, housing association, private rented, owner occupied.
  const order: TenureKey[] = ["local-authority", "private-registered-provider", "private-rented", "owner-occupied"];
  const vals = useTween(order.map((k) => row[k]));
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setYi((i) => (i >= YEARS.length - 1 ? (setPlaying(false), i) : i + 1)), 260);
    return () => clearInterval(t);
  }, [playing]);
  const PX = 15 / 1e6; // 15px per million homes
  const GAP = 22, W = 150, Dp = 90, cx = 300, ground = 640;
  const iso = (x: number, y: number, z: number): [number, number] => [cx + (x - y) * 0.866, ground - z + (x + y) * 0.5 - (W + Dp) * 0.25];
  let z = 0;
  const slabs = order.map((k, i) => {
    const hgt = vals[i]! * PX;
    const z0 = z;
    z += hgt + GAP;
    return { k, z0, hgt, value: vals[i]! };
  });
  // Label rows: anchored to each floor's middle, pushed up so they never overlap (64px apart).
  const labelY: number[] = [];
  slabs.forEach(({ z0, hgt }, i) => {
    const want = iso(W, 0, z0 + hgt / 2)[1];
    labelY.push(i === 0 ? want : Math.min(want, labelY[i - 1]! - 64));
  });
  const pt = (p: [number, number]) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
  return (
    <Study
      n="04"
      title="The housing block, pulled apart"
      trying="England's homes as one building, its floors pulled apart by tenure and each floor as thick as the homes in it. Play the years and watch council floors thin out while private renting thickens. Same four marks as the street, so a reader learns them once."
      source={`${D.sources.tenure} – ${YEARS[0]}–${YEARS[YEARS.length - 1]} – other public sector homes (under 0.2%) not drawn`}
      controls={<>
        <button onClick={() => { if (yi >= YEARS.length - 1) setYi(0); setPlaying((p) => !p); }}>{playing ? "Pause" : "Play"}</button>
        <input className={s.scrub} type="range" min={0} max={YEARS.length - 1} value={yi} aria-label="Year" onChange={(e) => { setPlaying(false); setYi(+e.target.value); }} />
        <span className={s.year}>{YEARS[yi]}</span>
      </>}
    >
      <svg className={s.plot} viewBox="0 0 900 700" role="img" aria-label={`England's dwelling stock in ${YEARS[yi]} as a building with one floor per tenure`}>
        <Marks id={id} />
        {slabs.map(({ k, z0, hgt, value }, i) => {
          const t = TENURES.find((x) => x.key === k)!;
          const b = [iso(0, 0, z0), iso(W, 0, z0), iso(W, Dp, z0), iso(0, Dp, z0)];
          const tp = [iso(0, 0, z0 + hgt), iso(W, 0, z0 + hgt), iso(W, Dp, z0 + hgt), iso(0, Dp, z0 + hgt)];
          const left = [tp[3]!, tp[2]!, b[2]!, b[3]!];
          const right = [tp[2]!, tp[1]!, b[1]!, b[2]!];
          const lab = iso(W, 0, z0 + hgt / 2);
          return (
            <g key={k}>
              <path d={`M${left.map(pt).join("L")}Z`} fill={fillOf(id, t.mark)} stroke="var(--bo-ink)" />
              <path d={`M${right.map(pt).join("L")}Z`} fill={fillOf(id, t.mark)} stroke="var(--bo-ink)" />
              <path d={`M${tp.map(pt).join("L")}Z`} fill="var(--bo-paper)" stroke="var(--bo-ink)" />
              <path d={`M${(lab[0] + 6).toFixed(1)},${lab[1].toFixed(1)}L590,${labelY[i]!.toFixed(1)}H620`} fill="none" stroke="var(--bo-ink)" strokeDasharray="2 3" />
              <text x={630} y={labelY[i]! - 2} className={h.blockLabel}>{t.label}</text>
              <text x={630} y={labelY[i]! + 22} className={h.blockFig}>{fmtM(value)}</text>
            </g>
          );
        })}
        <path d={`M${pt(iso(-30, -30, 0))}L${pt(iso(W + 30, -30, 0))}L${pt(iso(W + 30, Dp + 30, 0))}L${pt(iso(-30, Dp + 30, 0))}Z`} fill="none" stroke="var(--bo-ink-20)" strokeDasharray="3 4" />
      </svg>
      <p className={h.readout}><span><b className="bo-fig">{fmtM(vals.reduce((a, b) => a + b, 0))}</b> homes in {YEARS[yi]}</span></p>
    </Study>
  );
}

export function HousingSketchbook() {
  return (
    <main className={s.page}>
      <nav>
        <Link href="/design-lab">← Design lab</Link>
        <span>Visual lab – internal</span>
      </nav>
      <header className={s.header}>
        <p className={s.eyebrow}>Housing &amp; Land – Sketchbook 01</p>
        <h1>Surveyed and built</h1>
        <p>Rough studies for drawing housing as buildings, streets and ground rather than lines. One ink and four marks for tenure, used the same way in every study: paper for owners, hatching for private renting, stipple for housing associations, solid for councils.</p>
      </header>
      <Street />
      <Block />
      <Stipples />
      <Spikes />
    </main>
  );
}
