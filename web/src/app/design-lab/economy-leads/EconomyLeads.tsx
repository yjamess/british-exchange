"use client";

/**
 * Economy — "Leads" board. Lab only. Round 2 of the Economy visual lab.
 *
 * One lead instrument per weak domain, picked by the owner (2026-11-26): Trade partner tile map,
 * Wages real-pay recorder, Debt in numerals, Debt interest in weeks. Two callout plates (pay packet,
 * output cutaway) follow once drawn by observatory-imprint. Register: ledger / typographic, one ink,
 * squares not circles; every figure is a live Exchange series.
 */

import Link from "next/link";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { DitherField, type FieldFn } from "@/brand/motion/DitherField";
import { ReadoutCard } from "@/brand/instrument/ReadoutCard";
import { MapLegend } from "@/brand/map/MapLegend";
import { band, TONE_DARK_FROM, toneColor } from "@/brand/map/model";
import { useWidth } from "@/brand/useWidth";
import { setOf, useDrawOn } from "@/brand/instrument/motion";
import s from "../housing-inspo/inspo.module.css";
import c from "../economy-counted/counted.module.css";
import l from "./leads.module.css";
import { TILE_AT } from "./tiles";
import type { LeadsData, MonthPoint, Partner, TradeYear } from "./data";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const month = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
const bnM = (m: number) => {
  const b = m / 1000;
  return `£${b.toLocaleString("en-GB", { minimumFractionDigits: Math.abs(b) >= 10 ? 1 : 2, maximumFractionDigits: Math.abs(b) >= 10 ? 1 : 2 })}bn`;
};

function Tile({ n, title, forWhat, from, wide, children }: { n: string; title: string; forWhat: string; from: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <article className={c.tile} data-wide={wide || undefined}>
      <header className={c.tileHead}>
        <span className={s.n}>{n}</span>
        <span className={s.for}>{forWhat}</span>
      </header>
      <h2 className={c.title}>{title}</h2>
      <div className={s.art}>{children}</div>
      <p className={s.from}>{from}</p>
    </article>
  );
}

function Missing({ what }: { what: string }) {
  return <p className={l.missing}>{what} is not loaded from the Exchange API right now.</p>;
}

/* ——— 01 · Trade partner tile map ——— */

const TRADE_BREAKS = [250, 1_000, 2_500, 5_000, 10_000, 25_000]; // £ million

function PartnerTiles({ d }: { d: TradeYear }) {
  const [flow, setFlow] = useState<"exports" | "imports">("exports");
  const [hi, setHi] = useState<string | null>(null);
  const [ref, width] = useWidth<HTMLDivElement>(900);
  const byCode = useMemo(() => new Map(d.partners.map((p) => [p.code, p])), [d]);
  const cols = 1 + Math.max(...Object.values(TILE_AT).map(([x]) => x));
  const rows = 1 + Math.max(...Object.values(TILE_AT).map(([, y]) => y));
  const pitch = Math.floor(width / cols);
  const sq = pitch - 3;
  const placed = Object.entries(TILE_AT);
  const unplaced = d.partners
    .filter((p) => !TILE_AT[p.code] && (p[flow] ?? 0) > 0)
    .sort((a, b) => (b[flow] ?? 0) - (a[flow] ?? 0));
  const on: Partner | undefined = hi ? byCode.get(hi) : undefined;
  const placedValue = placed.reduce((a, [code]) => a + (byCode.get(code)?.[flow] ?? 0), 0);
  const allValue = d.partners.reduce((a, p) => a + (p[flow] ?? 0), 0);

  return (
    <div className={l.tilesWrap}>
      <div className={l.toggle} role="group" aria-label="Flow">
        {(["exports", "imports"] as const).map((f) => (
          <button key={f} type="button" aria-pressed={flow === f} onClick={() => setFlow(f)}>
            {f === "exports" ? "Exports" : "Imports"}
          </button>
        ))}
      </div>
      <div ref={ref} className={l.tilesPlot} onPointerLeave={() => setHi(null)}>
        <svg width={cols * pitch} height={rows * pitch} viewBox={`0 0 ${cols * pitch} ${rows * pitch}`} role="img" aria-label={`Goods ${flow} by partner country, ${d.year}`}>
          <defs>
            <pattern id="lead-nodata" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="6" height="6" fill="var(--bo-paper)" />
              <line x1="0" y1="0" x2="0" y2="6" stroke="var(--bo-ink-40)" strokeWidth="1" />
            </pattern>
          </defs>
          {placed.map(([code, [x, y]]) => {
            const p = byCode.get(code);
            const isUk = code === "GB";
            const v = p?.[flow] ?? null;
            const b = v != null && v > 0 ? band(v, TRADE_BREAKS) : null;
            const dark = b != null && b >= TONE_DARK_FROM;
            return (
              <g
                key={code}
                transform={`translate(${x * pitch},${y * pitch})`}
                onPointerEnter={() => !isUk && setHi(code)}
                className={l.tileG}
              >
                <rect
                  width={sq}
                  height={sq}
                  fill={isUk ? "var(--bo-paper)" : b != null ? toneColor(b) : "url(#lead-nodata)"}
                  stroke={isUk || hi === code ? "var(--bo-ink)" : "none"}
                  strokeWidth={isUk ? 1.5 : 2}
                />
                {sq >= 24 ? (
                  <text x={sq / 2} y={sq / 2 + 4} textAnchor="middle" className={dark ? l.codeDark : l.code}>
                    {isUk ? "UK" : code}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
        {on ? (
          <ReadoutCard
            head={`${on.label} – ${d.year}`}
            rows={[
              { label: "Exports to", value: on.exports != null ? bnM(on.exports) : "—" },
              { label: "Imports from", value: on.imports != null ? bnM(on.imports) : "—" },
              {
                label: "Balance",
                value: on.exports != null && on.imports != null ? `${on.exports >= on.imports ? "+" : "−"}${bnM(Math.abs(on.exports - on.imports))}` : "—",
              },
            ]}
            style={{ top: 0, right: 0 }}
          />
        ) : null}
      </div>
      <MapLegend title={`Goods ${flow} – ${d.year} – £`} thresholds={TRADE_BREAKS} format={(v) => (v >= 1000 ? `${v / 1000}bn` : `${v}m`)} />
      <p className={l.note}>
        {unplaced.length
          ? `Tiles cover ${Math.round((100 * placedValue) / (allValue || 1))}% of ${flow}; ${unplaced.length} smaller partners and territories have no tile.`
          : null}
      </p>
    </div>
  );
}

/* ——— 02 · Wages real-pay recorder ——— */

function yoy(points: MonthPoint[]): Map<string, number> {
  const at = new Map(points.map((p) => [p.m, p.v]));
  const out = new Map<string, number>();
  for (const p of points) {
    const prev = at.get(`${Number(p.m.slice(0, 4)) - 1}${p.m.slice(4)}`);
    if (prev) out.set(p.m, p.v / prev - 1);
  }
  return out;
}

function PayRecorder({ pay, prices }: { pay: MonthPoint[]; prices: MonthPoint[] }) {
  const [ref, width] = useWidth<HTMLDivElement>(900);
  const plot = useRef<HTMLDivElement>(null);
  const k = useDrawOn(plot, { ms: 2600 });
  const [at, setAt] = useState<number | null>(null);

  const series = useMemo(() => {
    const priceAt = new Map(prices.map((p) => [p.m, p.v]));
    const both = pay.filter((p) => priceAt.has(p.m));
    if (!both.length) return null;
    const base = both[0]!;
    const p0 = priceAt.get(base.m)!;
    const gPay = yoy(pay);
    const gPrice = yoy(prices);
    return both.map((p) => ({
      m: p.m,
      pay: (100 * p.v) / base.v,
      prices: (100 * priceAt.get(p.m)!) / p0,
      squeeze: gPay.has(p.m) && gPrice.has(p.m) && gPay.get(p.m)! < gPrice.get(p.m)!,
      provisional: p.provisional,
    }));
  }, [pay, prices]);
  if (!series) return <Missing what="Pay and prices" />;

  const H = 360;
  const m = { l: 52, r: 12, t: 30, b: 28 };
  const pw = width - m.l - m.r;
  const ph = H - m.t - m.b;
  const n = series.length;
  const vmax = Math.ceil(Math.max(...series.map((d) => Math.max(d.pay, d.prices))) / 20) * 20;
  const vmin = 80;
  const x = (i: number) => m.l + (i / Math.max(1, n - 1)) * pw;
  const y = (v: number) => m.t + ph - ((v - vmin) / (vmax - vmin)) * ph;
  const shown = Math.max(1, Math.round(n * setOf(k, 0, 1)));
  const path = (key: "pay" | "prices") =>
    series
      .slice(0, shown)
      .map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d[key]).toFixed(1)}`)
      .join("");

  // Squeeze runs: consecutive months where pay grew slower than prices over the year.
  const runs: [number, number][] = [];
  series.forEach((d, i) => {
    if (!d.squeeze) return;
    const last = runs.at(-1);
    if (last && last[1] === i - 1) last[1] = i;
    else runs.push([i, i]);
  });
  const years = series.map((d, i) => [d.m, i] as const).filter(([mm]) => mm.endsWith("-01"));
  const values: number[] = [];
  for (let v = vmin; v <= vmax; v += 10) values.push(v);
  const cur = at != null ? series[at] : undefined;
  const latest = series[n - 1]!;

  return (
    <div ref={ref} className={l.recorderWrap}>
      <div
        ref={plot}
        className={l.recorder}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const i = Math.round(((e.clientX - r.left - m.l) / pw) * (n - 1));
          setAt(i >= 0 && i < n ? i : null);
        }}
        onPointerLeave={() => setAt(null)}
      >
        <svg width={width} height={H} viewBox={`0 0 ${width} ${H}`} role="img" aria-label="Average weekly regular pay and the CPIH price index, both 100 at the start">
          <defs>
            <pattern id="lead-squeeze" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="4" height="4" fill="var(--bo-paper)" />
              <rect x="1.2" y="1.2" width="1.4" height="1.4" fill="var(--bo-ink)" />
            </pattern>
          </defs>
          {/* recorder paper: sprocket squares, year rules, value lines */}
          {Array.from({ length: Math.floor(width / 18) }, (_, i) => (
            <g key={i}>
              <rect x={i * 18 + 6} y={6} width={5} height={5} className={l.sprocket} />
              <rect x={i * 18 + 6} y={H - 11} width={5} height={5} className={l.sprocket} />
            </g>
          ))}
          {runs.map(([a, b]) => (
            <rect key={a} x={x(a)} y={m.t} width={Math.max(1, x(b) - x(a))} height={ph} fill="url(#lead-squeeze)" />
          ))}
          {values.map((v) => (
            <g key={v}>
              <line x1={m.l} x2={width - m.r} y1={y(v)} y2={y(v)} className={v % 50 === 0 ? l.rule : l.hair} />
              {v % 20 === 0 ? (
                <text x={m.l - 8} y={y(v) + 3} textAnchor="end" className={l.axis}>
                  {v}
                </text>
              ) : null}
            </g>
          ))}
          {years.map(([mm, i]) => (
            <g key={mm}>
              <line x1={x(i)} x2={x(i)} y1={m.t} y2={m.t + ph} className={Number(mm.slice(0, 4)) % 5 === 0 ? l.rule : l.hair} />
              {Number(mm.slice(0, 4)) % 5 === 0 ? (
                <text x={x(i) + 3} y={m.t - 8} className={l.axis}>
                  {mm.slice(0, 4)}
                </text>
              ) : null}
            </g>
          ))}
          <path d={path("prices")} className={l.penThin} />
          <path d={path("pay")} className={l.pen} />
          {cur ? <line x1={x(at!)} x2={x(at!)} y1={m.t} y2={m.t + ph} className={l.guide} /> : null}
        </svg>
        {cur ? (
          <ReadoutCard
            head={month(cur.m)}
            rows={[
              { label: "Pay", value: cur.pay.toFixed(1) },
              { label: "Prices", value: cur.prices.toFixed(1) },
              { label: "Pay grew slower than prices", value: cur.squeeze ? "Yes" : "No" },
            ]}
            style={{ top: 30, left: 60 }}
          />
        ) : null}
      </div>
      <ul className={l.key}>
        <li><i className={l.keyPen} /> Pay – average weekly regular pay – {latest.pay.toFixed(0)}</li>
        <li><i className={l.keyThin} /> Prices – CPIH – {latest.prices.toFixed(0)}</li>
        <li><i className={l.keySqueeze} /> Pay grew slower than prices over the year</li>
        <li className={l.unit}>Both 100 in {month(series[0]!.m)}</li>
      </ul>
    </div>
  );
}

/* ——— 03 · Debt in numerals ——— */

function debtField(digits: string): FieldFn {
  let mask: { cols: number; rows: number; on: Uint8Array } | null = null;
  return (t, g, mark) => {
    if (!mask || mask.cols !== g.cols || mask.rows !== g.rows) {
      const cv = document.createElement("canvas");
      cv.width = g.cols;
      cv.height = g.rows;
      const x = cv.getContext("2d")!;
      x.fillStyle = "#000";
      x.textBaseline = "middle";
      x.textAlign = "center";
      let size = g.rows * 0.8;
      x.font = `800 ${size}px sans-serif`;
      while (x.measureText(digits).width > g.cols * 0.94 && size > 4) {
        size -= 1;
        x.font = `800 ${size}px sans-serif`;
      }
      x.fillText(digits, g.cols / 2, g.rows * 0.4);
      const px = x.getImageData(0, 0, g.cols, g.rows).data;
      const on = new Uint8Array(g.cols * g.rows);
      for (let i = 0; i < on.length; i++) on[i] = px[i * 4 + 3]! > 90 ? 1 : 0;
      mask = { cols: g.cols, rows: g.rows, on };
    }
    const tone = new Float32Array(g.cols * g.rows);
    const glyphs = mark === "numerals" ? new Uint8Array(g.cols * g.rows) : undefined;
    const reveal = Math.min(1, t / 2.4); // resolve left to right over 2.4s, then hold
    const raw = digits.replace(/\D/g, "");
    let k = 0;
    for (let yy = 0; yy < g.rows; yy++) {
      for (let xx = 0; xx < g.cols; xx++) {
        const i = yy * g.cols + xx;
        const inside = mask.on[i] === 1;
        const shown = xx / g.cols <= reveal;
        // paper around the figure, with a sparse drift of faint digits
        const h = Math.sin(i * 12.9898 + Math.floor(t * 1.5) * 78.233) * 43758.5453;
        const drift = h - Math.floor(h);
        tone[i] = inside && shown ? 1 : drift > 0.985 ? 0.35 : 0;
        if (glyphs) {
          // inside the figure, the cells type the debt's own digits in order
          glyphs[i] = inside && shown ? raw.charCodeAt(k++ % raw.length) : 0;
        }
      }
    }
    return { tone, glyphs };
  };
}

function DebtNumerals({ d }: { d: NonNullable<LeadsData["debt"]> }) {
  const pounds = Math.round(d.bn * 1e9);
  const digits = `£${pounds.toLocaleString("en-GB")}`;
  const field = useMemo(() => debtField(digits), [digits]);
  return (
    <div className={l.debt}>
      <DitherField field={field} mark="numerals" pitch={6} label={`Public sector net debt, ${month(d.m)}: ${digits}`} className={l.debtField} />
      <div className={l.debtPanel}>
        <p className="bo-label">Public sector net debt – {month(d.m)}{d.provisional ? " – provisional" : ""}</p>
        <p className={l.debtFig}>£{(d.bn / 1000).toFixed(2)} trillion</p>
      </div>
    </div>
  );
}

/* ——— 04 · Interest in weeks ——— */

function InterestWeeks({ d }: { d: NonNullable<LeadsData["interest12"]> }) {
  const plot = useRef<HTMLDivElement>(null);
  const k = useDrawOn(plot, { ms: 1800 });
  const weeks = (52 * d.interest) / d.tax;
  const shown = weeks * setOf(k, 0, 1);
  const SQ = 30;
  const G = 4;
  return (
    <div ref={plot} className={l.weeks}>
      <svg width={13 * (SQ + G)} height={4 * (SQ + G)} viewBox={`0 0 ${13 * (SQ + G)} ${4 * (SQ + G)}`} role="img" aria-label={`${weeks.toFixed(1)} of 52 weeks of tax receipts go on debt interest`}>
        {Array.from({ length: 52 }, (_, i) => {
          const r = Math.floor(i / 13);
          const col = i % 13;
          const fill = Math.max(0, Math.min(1, shown - i));
          return (
            <g key={i} transform={`translate(${col * (SQ + G)},${r * (SQ + G)})`}>
              <rect width={SQ} height={SQ} className={l.week} />
              {fill > 0 ? <rect width={SQ * fill} height={SQ} className={l.weekOn} /> : null}
            </g>
          );
        })}
      </svg>
      <div className={l.weeksFig}>
        <p className={l.debtFig}>{weeks.toFixed(1)} weeks</p>
        <p className={l.note}>
          of every year&apos;s tax receipts go on debt interest – {bnM(d.interest)} of {bnM(d.tax)} – {month(d.from)} to {month(d.to)}
        </p>
      </div>
    </div>
  );
}

export function EconomyLeads({ data }: { data: LeadsData }) {
  return (
    <main className={s.page}>
      <nav>
        <Link href="/design-lab">← Design lab</Link>
        <span>Economy · Visual lab · Round 2 · live from the Exchange API</span>
      </nav>
      <header className={s.header}>
        <p className={s.eyebrow}>Economy · Leads</p>
        <h1>One lead for each tab</h1>
        <p>
          Energy and Housing open every tab with one instrument that carries the story; Economy mostly
          stacks bar and line panels. These are lead candidates for the weakest tabs, picked from the idea
          board: one ink, squares not circles, every figure a live series.
        </p>
      </header>

      <p className={c.section}>Trade · Trading world</p>
      <div className={c.grid}>
        <Tile
          n="01"
          wide
          title="Every partner, one tile each"
          forWhat="Trade › Trading world"
          from={<>HMRC overseas trade statistics, goods by partner country, calendar year {data.trade?.year}. Each tile is one country placed roughly where it sits on the globe; tone is the value of goods in seven steps (map grammar). Hatched slash = no figure. The UK is the outlined tile. Hover a tile for exports, imports and the balance.</>}
        >
          {data.trade ? <PartnerTiles d={data.trade} /> : <Missing what="Goods trade by partner" />}
        </Tile>
      </div>

      <p className={c.section}>Wages · Pay and prices</p>
      <div className={c.grid}>
        <Tile
          n="02"
          wide
          title="Pay against prices, on recorder paper"
          forWhat="Wages › Are wages keeping up?"
          from={<>ONS average weekly earnings, regular pay, Great Britain, seasonally adjusted, cash (KAI7), and the CPIH price index, monthly; both set to 100 in the first month they share (Exchange-derived). The heavy pen is pay, the fine pen prices. Dot-screened months are those where pay had grown less than prices over the previous twelve months — real pay falling.</>}
        >
          <PayRecorder pay={data.pay} prices={data.prices} />
        </Tile>
      </div>

      <p className={c.section}>Debt · What Britain owes · Cost of debt</p>
      <div className={c.grid}>
        <Tile
          n="03"
          wide
          title="The debt, every digit"
          forWhat="Debt › What Britain owes"
          from={<>ONS public sector finances, public sector net debt excluding public sector banks (HF6W), latest month, £ billion written out in pounds. The field types the debt&apos;s own digits inside the figure; it resolves once, then holds. One monumental motion per page; the figure is repeated on a solid panel.</>}
        >
          {data.debt ? <DebtNumerals d={data.debt} /> : <Missing what="Public sector net debt" />}
        </Tile>
        <Tile
          n="04"
          wide
          title="Weeks of tax that go on interest"
          forWhat="Debt › Cost of debt"
          from={<>ONS public sector finances: central government net interest payable (NMFX) over public sector taxes and National Insurance (AHHY), last twelve months, as weeks of a 52-week year (Exchange-derived). Interest is central government, receipts the whole public sector — a ratio for scale, not a published statistic. The last square is cut to the exact fraction.</>}
        >
          {data.interest12 ? <InterestWeeks d={data.interest12} /> : <Missing what="Debt interest and tax receipts" />}
        </Tile>
      </div>

      <p className={c.section}>Still to draw · callout plates</p>
      <p className={l.note}>
        05 Pay packet (Wages) and 06 Output cutaway (Growth) need new halftone plates; they are drawn one
        at a time after the basket plates finish rendering.
      </p>
    </main>
  );
}
