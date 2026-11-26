"use client";

/**
 * Economy — "Counted" board. Lab only.
 *
 * Part-to-whole for Spending › Where spending goes, Debt › Who owns the debt and
 * Employment › The British Workforce, drawn as squares at a fixed value (after tile 06)
 * and as rows of counted units across years (after tile 05b). Register: numerical,
 * typographic, structured — ledgers with ruled totals, share stacks, annotated waffles.
 * One ink; groups are told apart by print (solid, hatch, dots, open), never tone.
 */

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { tween, easeInOut, useReducedMotion } from "@/brand/instrument/motion";
import s from "../housing-inspo/inspo.module.css";
import c from "./counted.module.css";
import { REASONS, fnLabel, type CountedData, type GiltPack, type ShareYear, type SpendYear, type WorkYear } from "./data";

type Print = "solid" | "hatch" | "dots" | "paper";

/* ——— shared bits ——— */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const month = (iso: string) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
const quarter = (iso: string) => `Q${Math.floor((Number(iso.slice(5, 7)) - 1) / 3) + 1} ${iso.slice(0, 4)}`;
const fy = (f: string) => f.replace("-", "–");
const amt = (v: number) => (Math.abs(v) < 10 ? Math.abs(v).toFixed(1) : Math.abs(Math.round(v)).toLocaleString("en-GB"));
const bn = (v: number) => `£${amt(v)}bn`;
const signedBn = (v: number) => `${v >= 0 ? "+" : "−"}£${amt(v)}bn`;
const people = (thousands: number) => `${(thousands / 1000).toFixed(1)}m`;

/** Whole units that sum exactly to `total` (largest remainder). */
function apportion(values: number[], total = 100): number[] {
  const sum = values.reduce((a, b) => a + b, 0) || 1;
  const raw = values.map((v) => (v / sum) * total);
  const out = raw.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]).forEach(([, i]) => {
    if (left > 0) { out[i]!++; left--; }
  });
  return out;
}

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

function Prints({ uid }: { uid: string }) {
  return (
    <defs>
      <pattern id={`${uid}-hatch`} width="3.5" height="3.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="3.5" height="3.5" fill="var(--bo-paper)" />
        <line x1="0" y1="0" x2="0" y2="3.5" stroke="var(--bo-ink)" strokeWidth="1.3" />
      </pattern>
      <pattern id={`${uid}-dots`} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="3" height="3" fill="var(--bo-paper)" />
        <rect x="0.6" y="0.6" width="1.5" height="1.5" fill="var(--bo-ink)" />
      </pattern>
    </defs>
  );
}

function Sq({ x, y, size, print, uid }: { x: number; y: number; size: number; print: Print; uid: string }) {
  return (
    <rect
      x={x}
      y={y}
      width={size}
      height={size}
      className={c[print]}
      style={print === "hatch" || print === "dots" ? { fill: `url(#${uid}-${print})` } : undefined}
    />
  );
}

/** A run of squares in groups of ten (tally), each group its own svg so the run wraps on narrow screens. */
function Run({ cells, size = 8, gap = 2 }: { cells: Print[]; size?: number; gap?: number }) {
  const uid = useId().replace(/:/g, "");
  const groups: Print[][] = [];
  for (let i = 0; i < cells.length; i += 10) groups.push(cells.slice(i, i + 10));
  return (
    <span className={c.run}>
      {groups.map((g, gi) => (
        <svg key={gi} width={g.length * (size + gap) - gap} height={size} viewBox={`0 0 ${g.length * (size + gap) - gap} ${size}`} aria-hidden="true">
          <Prints uid={`${uid}-${gi}`} />
          {g.map((p, i) => <Sq key={i} x={i * (size + gap)} y={0} size={size} print={p} uid={`${uid}-${gi}`} />)}
        </svg>
      ))}
    </span>
  );
}

const repeat = (n: number, p: Print): Print[] => Array<Print>(Math.max(0, n)).fill(p);

function Key({ items, unit }: { items: { print: Print; label: string }[]; unit?: string }) {
  return (
    <ul className={c.key}>
      {items.map((it) => <li key={it.label}><i data-print={it.print} />{it.label}</li>)}
      {unit && <li className={c.unit}>{unit}</li>}
    </ul>
  );
}

/**
 * 10 × 10 waffle filled in reading order, one contiguous block per part, labels set off to the
 * right on leaders (spaced so they never collide). Parts under one square are listed below.
 */
type WafflePart = { id: string; label: string; n: number; print: Print; fig: string };
function LabelledWaffle({ parts, cells, under, callout }: { parts: WafflePart[]; cells?: Print[]; under?: string[]; callout?: string }) {
  const uid = useId().replace(/:/g, "");
  const SQ = 19, GAP = 3, P = SQ + GAP, G = 10 * P - GAP, LX = G + 46, ROW = 15, W = 560;
  const fill = cells ?? parts.flatMap((p) => repeat(p.n, p.print));
  let at = 0;
  const marks = parts.filter((p) => p.n > 0).map((p) => {
    const a = at, b = at + p.n;
    at = b;
    const mid = (Math.floor(a / 10) + Math.floor((b - 1) / 10) + 1) / 2;
    return { ...p, anchor: mid * P - GAP / 2 };
  });
  // Space labels: push down from the top, then pull up from the bottom so the column stays near the grid.
  const ys = marks.map((m) => m.anchor);
  for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i]!, ys[i - 1]! + ROW);
  const floor = Math.max(G, ys.at(-1) ?? 0);
  for (let i = ys.length - 2; i >= 0; i--) ys[i] = Math.min(ys[i]!, ys[i + 1]! - ROW);
  const H = Math.max(G, floor) + 8 + (callout ? 30 : 0);
  return (
    <div className={c.waffle}>
      <svg className={s.svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={marks.map((m) => `${m.label} ${m.fig}`).join(", ")}>
        <Prints uid={uid} />
        {fill.map((p, i) => <Sq key={i} x={(i % 10) * P} y={Math.floor(i / 10) * P} size={SQ} print={p} uid={uid} />)}
        {marks.map((m, i) => (
          <g key={m.id}>
            <polyline points={`${G + 6},${m.anchor} ${G + 20},${m.anchor} ${LX - 8},${ys[i]! - 3.5} ${LX - 3},${ys[i]! - 3.5}`} className={s.leader} />
            <text x={LX} y={ys[i]!} className={s.fig}>{m.fig}</text>
            <text x={LX + 44} y={ys[i]! - 0.5}>{m.label}</text>
          </g>
        ))}
        {callout && <text x={0} y={H - 6} className={s.callout}>{callout}</text>}
      </svg>
      {under && under.length > 0 && (
        <p className={c.under}><span>Less than one square</span>{under.map((u) => <span key={u}>{u}</span>)}</p>
      )}
    </div>
  );
}

/* ——— Spending ——— */

function SpendLedger({ d }: { d: SpendYear }) {
  const PER = 10;
  const shares = apportion(d.fns.map((f) => f.current + f.capital));
  const totalSq = d.fns.reduce((a, f) => a + Math.round((f.current + f.capital) / PER), 0);
  const capital = d.fns.reduce((a, f) => a + f.capital, 0);
  return (
    <Tile n="01" wide title="Every square is £10bn" forWhat="Spending › Where spending goes" from={<>HMT Public Spending Statistics Table 5.4 (tes-by-function), {fy(d.fy)}, the latest final year. Each function’s squares are its current plus capital spending rounded to £10bn; capital (building, equipment) is the hatched tail, so how much of a function is investment shows inside the same row. The right column apportions every £100 so the ten lines sum to exactly £100. Rows are a ledger: numbered, ruled, double rule above the total.</>}>
      <div className={c.ledger} role="table" aria-label={`Public spending on services by function, ${fy(d.fy)}`}>
        <div className={c.lhead} role="row">
          <span /><span>Function</span><span>£10bn squares</span><span className={c.num}>Spent</span><span className={c.num}>Of every £100</span>
        </div>
        {d.fns.map((f, i) => {
          const t = f.current + f.capital;
          const n = Math.round(t / PER), cap = Math.min(n, Math.round(f.capital / PER));
          return (
            <div key={f.id} className={c.lrow} role="row">
              <span className={c.lno}>{String(i + 1).padStart(2, "0")}</span>
              <span className={c.lname}>{f.label}</span>
              <Run cells={[...repeat(n - cap, "solid"), ...repeat(cap, "hatch")]} />
              <span className={c.lfig}>{bn(t)}</span>
              <span className={c.lfig}>£{shares[i]}</span>
            </div>
          );
        })}
        <div className={c.ltotal} role="row">
          <span />
          <span className={c.lname}>Spending on services</span>
          <span className={c.lsub}>{totalSq} squares – {bn(capital)} of it capital</span>
          <span className={c.lfig}>{bn(d.tes)}</span>
          <span className={c.lfig}>£100</span>
        </div>
      </div>
      <Key items={[{ print: "solid", label: "Day-to-day spending" }, { print: "hatch", label: "Capital spending" }]} unit="One square = £10bn" />
    </Tile>
  );
}

const ALT: Print[] = ["solid", "hatch", "paper", "dots"];

function SpendWaffle({ d, part }: { d: SpendYear; part: "all" | "capital" }) {
  const vals = d.fns.map((f) => (part === "all" ? f.current + f.capital : f.capital));
  const order = d.fns.map((f, i) => ({ f, v: vals[i]! })).sort((a, b) => b.v - a.v);
  const n = apportion(order.map((o) => o.v));
  const parts: WafflePart[] = order.map((o, i) => ({ id: o.f.id, label: o.f.label, n: n[i]!, print: ALT[i % ALT.length]!, fig: `£${n[i]}` }));
  const top = parts[0]!;
  const total = vals.reduce((a, b) => a + b, 0);
  return part === "all" ? (
    <Tile n="02" title="Of every £100 spent on services" forWhat="Spending › Where spending goes" from={<>Same year and table as 01, folded to one hundred £1 squares. Blocks fill in reading order, largest first, with prints alternating so neighbours separate in one ink; labels sit on leaders and never collide. Published total {bn(d.tes)}, which nets off EU transactions, so the ten functions sum to slightly more.</>}>
      <LabelledWaffle parts={parts} callout={`${top.label}: £${top.n} of every £100.`} />
    </Tile>
  ) : (
    <Tile n="03" title="Of every £100 invested" forWhat="Spending › Where spending goes · Capital" from={<>Capital spending only ({bn(total)} in {fy(d.fy)}), same waffle. Beside 02 it shows a different state: what is built and bought is led by economic affairs and defence, not by benefits and health.</>}>
      <LabelledWaffle parts={parts} callout={`${top.label} leads: £${top.n} of every £100.`} />
    </Tile>
  );
}

function ShareStacks({ rows, latest }: { rows: ShareYear[]; latest: SpendYear | null }) {
  const uid = useId().replace(/:/g, "");
  if (rows.length < 2) return null;
  const last = rows.at(-1)!;
  const order = [...last.fns].sort((a, b) => b.v - a.v).map((f) => f.id);
  const SQ = 8, GAP = 1.5, BGAP = 4, P = SQ + GAP, X0 = 88, RH = SQ, STEP = 46, TOP = 26, W = 1200;
  const laid = rows.map((r) => {
    const vals = order.map((id) => r.fns.find((f) => f.id === id)?.v ?? 0);
    const n = apportion(vals);
    let x = X0;
    const blocks = order.map((id, i) => {
      const x0 = x;
      x += n[i]! * P + (n[i]! ? BGAP - GAP : 0);
      return { id, n: n[i]!, x0, x1: x - (n[i]! ? BGAP : 0) };
    });
    return { r, blocks };
  });
  const H = TOP + (rows.length - 1) * STEP + RH;
  // Names under the last row, staggered onto as many lines as needed.
  const lastBlocks = laid.at(-1)!.blocks;
  const lineEnds: number[] = [];
  const small = lastBlocks.filter((b) => b.n > 0 && b.n < 3);
  const names = lastBlocks.filter((b) => b.n >= 3).map((b) => {
    const text = `£${b.n} ${fnLabel(b.id)}`;
    const w = text.length * 6.2;
    let line = lineEnds.findIndex((end) => b.x0 > end + 10);
    if (line < 0) { line = lineEnds.length; lineEnds.push(0); }
    lineEnds[line] = b.x0 + w;
    return { b, text, line };
  });
  const first = laid[0]!, lastL = laid.at(-1)!;
  const mover = order
    .map((id) => ({ id, a: first.blocks.find((b) => b.id === id)!.n, z: lastL.blocks.find((b) => b.id === id)!.n }))
    .sort((p, q) => Math.abs(q.z - q.a) - Math.abs(p.z - p.a))[0]!;
  return (
    <Tile n="04" wide title="Twenty years, £100 at a time" forWhat="Spending › Where spending goes · Long run" from={<>HMT PSS Table 4.2 long run (tes-by-function-long-run), every fifth financial year back from {fy(last.fy)}. Each row is a share stack made of one hundred £1 squares, so rows of different size compare as shares; fine lines tie each function’s edge from one row to the next, so drift reads as a lean. Figures above the first row and beside the names are pounds of every £100.{latest ? ` Latest total ${bn(last.tes)}.` : ""}</>}>
      <svg className={s.svg} viewBox={`0 0 ${W} ${H + 18 + lineEnds.length * 14}`} role="img" aria-label="Share of spending on services by function, every fifth year">
        <Prints uid={uid} />
        {first.blocks.filter((b) => b.n >= 3).map((b) => <text key={b.id} x={b.x0} y={TOP - 8} className={c.tiny}>£{b.n}</text>)}
        {laid.map((l, ri) => (
          <g key={l.r.fy}>
            <text x={0} y={TOP + ri * STEP + RH - 0.5} className={s.fig}>{fy(l.r.fy)}</text>
            {l.blocks.flatMap((b, bi) =>
              Array.from({ length: b.n }, (_, k) => <Sq key={`${b.id}${k}`} x={b.x0 + k * P} y={TOP + ri * STEP} size={SQ} print={ALT[bi % ALT.length]!} uid={uid} />),
            )}
            <text x={X0 + 100 * P + 10 * BGAP + 10} y={TOP + ri * STEP + RH - 0.5} className={s.fig}>{bn(l.r.tes)}</text>
            {ri < laid.length - 1 && l.blocks.slice(0, -1).map((b, bi) => (
              <line key={b.id} x1={b.x1 + BGAP / 2} x2={laid[ri + 1]!.blocks[bi]!.x1 + BGAP / 2} y1={TOP + ri * STEP + RH + 3} y2={TOP + (ri + 1) * STEP - 3} className={c.tie} />
            ))}
          </g>
        ))}
        {names.map(({ b, text, line }) => (
          <g key={b.id}>
            <line x1={b.x0 + 0.5} x2={b.x0 + 0.5} y1={H + 3} y2={H + 8 + line * 14} className={c.tie} />
            <text x={b.x0 + 3} y={H + 16 + line * 14}>{text}</text>
          </g>
        ))}
      </svg>
      {small.length > 0 && (
        <p className={c.under}><span>The short end, {fy(last.fy)}</span>{small.map((b) => <span key={b.id}>£{b.n} {fnLabel(b.id)}</span>)}</p>
      )}
      <p className={c.note}>
        {fnLabel(mover.id)} moved most: £{mover.a} of every £100 in {fy(first.r.fy)}, £{mover.z} in {fy(last.fy)}.
      </p>
    </Tile>
  );
}

/* ——— Debt ——— */

function GiltLedger({ g }: { g: GiltPack }) {
  const PER = 10;
  return (
    <Tile n="05" wide title="Every square is £10bn of gilts" forWhat="Debt › Who owns the debt" from={<>ONS gilt holdings by sector at market value (gilt-holdings-by-sector), {quarter(g.from)} and {quarter(g.to)}{g.provisional ? ", latest quarter provisional" : ""}. Each row is a holder. Solid squares were held at both dates; hatched squares are added since {quarter(g.from)}; open squares are what that holder no longer holds — the tile 06 move (built against planned) turned into a ledger of change.</>}>
      <div className={c.ledger} role="table" aria-label={`Gilt holdings by sector, ${quarter(g.to)}`}>
        <div className={c.lhead} role="row">
          <span /><span>Holder</span><span>£10bn squares</span><span className={c.num}>Holds</span><span className={c.num}>Since {quarter(g.from)}</span>
        </div>
        {g.holders.map((h, i) => {
          const a = Math.round(h.then / PER), z = Math.round(h.now / PER);
          const cells = [...repeat(Math.min(a, z), "solid"), ...repeat(z - a, "hatch"), ...repeat(a - z, "paper")];
          return (
            <div key={h.id} className={c.lrow} role="row">
              <span className={c.lno}>{String(i + 1).padStart(2, "0")}</span>
              <span className={c.lname}>{h.label}</span>
              {cells.length ? <Run cells={cells} size={7} gap={1.5} /> : <span className={c.lsub}>Under half a square – {Math.round((h.now / g.total) * 10000)}p of every £100</span>}
              <span className={c.lfig}>{bn(h.now)}</span>
              <span className={c.lfig}>{signedBn(h.now - h.then)}</span>
            </div>
          );
        })}
        <div className={c.ltotal} role="row">
          <span />
          <span className={c.lname}>All gilts in issue</span>
          <span className={c.lsub}>{Math.round(g.total / PER)} squares</span>
          <span className={c.lfig}>{bn(g.total)}</span>
          <span className={c.lfig}>{signedBn(g.total - g.totalThen)}</span>
        </div>
      </div>
      <Key items={[{ print: "solid", label: "Held at both dates" }, { print: "hatch", label: `Added since ${quarter(g.from)}` }, { print: "paper", label: `Gone since ${quarter(g.from)}` }]} unit="One square = £10bn" />
    </Tile>
  );
}

function GiltWaffle({ g }: { g: GiltPack }) {
  const n = apportion(g.holders.map((h) => h.now));
  const parts: WafflePart[] = g.holders.map((h, i) => ({ id: h.id, label: h.label, n: n[i]!, print: ALT[i % ALT.length]!, fig: `£${n[i]}` }));
  const under = g.holders.filter((_, i) => n[i] === 0).map((h) => `${h.label} – ${Math.round((h.now / g.total) * 10000)}p`);
  return (
    <Tile n="06" title="Of every £100 the state has borrowed in gilts" forWhat="Debt › Who owns the debt" from={<>Same holdings as 05, {quarter(g.to)}, as one hundred £1 squares. Holders that round to nothing are listed under the grid in pence rather than dropped.</>}>
      <LabelledWaffle parts={parts} under={under} callout={`${parts[0]!.label} hold £${parts[0]!.n} of every £100.`} />
    </Tile>
  );
}

function GiltSwing({ g }: { g: GiltPack }) {
  const uid = useId().replace(/:/g, "");
  const PER = 5, SQ = 8, P = 10, SPINE = 280, ROW = 34, W = 560;
  const rows = [...g.holders].map((h) => ({ ...h, d: h.now - h.then, n: Math.round((h.now - h.then) / PER) })).filter((h) => h.n !== 0).sort((a, b) => a.d - b.d);
  const H = rows.length * ROW + 24;
  return (
    <Tile n="07" title="Who sold, who bought" forWhat="Debt › Who owns the debt · Change" from={<>Change in holdings from {quarter(g.from)} to {quarter(g.to)}, every square £5bn at market value. Sold or run off to the left of the spine, added to the right, set like the two sides of an account. Market value moves with prices as well as with buying and selling.</>}>
      <svg className={s.svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Change in gilt holdings by holder">
        <Prints uid={uid} />
        <text x={SPINE - 6} y={10} textAnchor="end">Less</text>
        <text x={SPINE + 6} y={10}>More</text>
        <line x1={SPINE} x2={SPINE} y1={16} y2={H} className={s.axisInk} stroke="var(--bo-ink)" />
        {rows.map((h, i) => {
          const y = 24 + i * ROW;
          const k = Math.abs(h.n);
          return (
            <g key={h.id}>
              <text x={h.n < 0 ? SPINE - 8 : SPINE + 8} y={y + 8} textAnchor={h.n < 0 ? "end" : "start"}>{h.label}</text>
              {Array.from({ length: k }, (_, j) => (
                <Sq key={j} x={h.n < 0 ? SPINE - 4 - (j + 1) * P + (P - SQ) : SPINE + 4 + j * P} y={y + 14} size={SQ} print={h.n < 0 ? "paper" : "solid"} uid={uid} />
              ))}
              <text x={h.n < 0 ? SPINE - 6 - k * P - 4 : SPINE + 6 + k * P + 4} y={y + 21.5} textAnchor={h.n < 0 ? "end" : "start"} className={s.fig}>{signedBn(h.d)}</text>
            </g>
          );
        })}
      </svg>
    </Tile>
  );
}

/* ——— Workforce ——— */

const WORK_PRINTS: Record<string, Print> = { employed: "solid", unemployed: "hatch", "long-term-sick": "paper", students: "dots", "family-home": "paper", retired: "dots", other: "paper" };

function workParts(w: WorkYear): WafflePart[] {
  const r = w.reasons!;
  const items = [
    { id: "employed", label: "In work", v: w.employed },
    { id: "unemployed", label: "Unemployed", v: w.unemployed },
    ...REASONS.map((x) => ({ id: x.id, label: x.label, v: r[x.id] })),
  ];
  const n = apportion(items.map((i) => i.v));
  return items.map((it, i) => ({ id: it.id, label: it.label, n: n[i]!, print: WORK_PRINTS[it.id]!, fig: String(n[i]) }));
}

function WorkWaffle({ work }: { work: WorkYear[] }) {
  const years = work.filter((w) => w.reasons);
  const [idx, setIdx] = useState(years.length - 1);
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion();
  const target = useMemo(() => (years[idx] ? workParts(years[idx]!) : []), [years, idx]);
  const targetCells = useMemo(() => target.flatMap((p) => repeat(p.n, p.print)), [target]);
  const [cells, setCells] = useState<Print[]>(targetCells);
  const shownRef = useRef<Print[]>(targetCells);

  // Squares re-print in reading order, a wave across the grid, rather than all at once.
  useEffect(() => {
    const from = shownRef.current;
    const show = (next: Print[]) => { shownRef.current = next; setCells(next); };
    if (reduced) { show(targetCells); return; }
    return tween(520, easeInOut, (k) => {
      const upto = Math.round(k * 100);
      show(targetCells.map((p, i) => (i < upto ? p : from[i] ?? p)));
    });
  }, [targetCells, reduced]);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setIdx((i) => {
      if (i >= years.length - 1) { setPlaying(false); return i; }
      return i + 1;
    }), 900);
    return () => clearInterval(t);
  }, [playing, years.length]);

  const w = years[idx];
  if (!w) return null;
  const first = workParts(years[0]!);
  const inWork = target.find((p) => p.id === "employed")!.n;
  return (
    <Tile n="08" title="Of every 100 people aged 16 to 64" forWhat="Employment › The British Workforce" from={<>ONS Labour Market Statistics, UK, seasonally adjusted: in work LF2G, unemployed LF2I, outside the labour force LF2M split by reason (LF63–LFL8; temporarily sick and discouraged, under one in a hundred together, folded into other reasons). One reading a year in {MONTHS[Number(w.period.slice(5, 7)) - 1]}, {years[0]!.period.slice(0, 4)}–{years.at(-1)!.period.slice(0, 4)}. Scrub or play: squares re-print in reading order. In {years[0]!.period.slice(0, 4)}, {first[0]!.n} in 100 were in work.</>}>
      <div className={c.scrub}>
        <span className={c.bigFig}>{inWork}</span>
        <span className={c.bigLabel}>in work<br />{month(w.period)}</span>
        <div className={c.scrubCtl}>
          <button type="button" aria-pressed={playing} onClick={() => { if (idx >= years.length - 1) setIdx(0); setPlaying((p) => !p); }}>{playing ? "Pause" : "Play"}</button>
          <input type="range" min={0} max={years.length - 1} value={idx} onChange={(e) => { setPlaying(false); setIdx(Number(e.target.value)); }} aria-label="Year" />
        </div>
      </div>
      <LabelledWaffle parts={target} cells={cells} />
    </Tile>
  );
}

function ReasonPairs({ work }: { work: WorkYear[] }) {
  const ys = work.filter((w) => w.reasons);
  const a = ys[0], z = ys.at(-1);
  if (!a || !z) return null;
  const PER = 100;
  const rows = REASONS.map((r) => ({ ...r, a: a.reasons![r.id], z: z.reasons![r.id] })).sort((p, q) => q.z - p.z);
  return (
    <Tile n="09" title="Why people are outside the labour force" forWhat="Employment › The British Workforce · Reasons" from={<>Same series as 08, people aged 16 to 64, every square 100,000 people. For each reason the open row is {month(a.period)} and the solid row is {month(z.period)}, one ledger line each, so the long-term sick overtaking family care reads by length alone.</>}>
      <div className={c.pairs}>
        {rows.map((r) => (
          <div key={r.id} className={c.pair}>
            <span className={c.lname}>{r.label}</span>
            <span className={c.pairRuns}>
              <span className={c.pairLine}><span className={c.yr}>{a.period.slice(0, 4)}</span><Run cells={repeat(Math.round(r.a / PER), "paper")} size={7} /><span className={c.pfig}>{people(r.a)}</span></span>
              <span className={c.pairLine}><span className={c.yr}>{z.period.slice(0, 4)}</span><Run cells={repeat(Math.round(r.z / PER), "solid")} size={7} /><span className={c.pfig}>{people(r.z)}</span></span>
            </span>
          </div>
        ))}
      </div>
      <Key items={[{ print: "paper", label: a.period.slice(0, 4) }, { print: "solid", label: z.period.slice(0, 4) }]} unit="One square = 100,000 people" />
    </Tile>
  );
}

function CountedInPeople({ work }: { work: WorkYear[] }) {
  const PER = 500;
  const last = work.at(-1);
  if (!last) return null;
  const firstYear = Number(work[0]!.period.slice(0, 4));
  const want = new Set<number>();
  for (let y = firstYear; y < Number(last.period.slice(0, 4)); y += 10) want.add(y);
  const rows = [...work.filter((w) => want.has(Number(w.period.slice(0, 4)))), last];
  return (
    <Tile n="10" wide title="Counted in people" forWhat="Employment › The British Workforce · History (decades)" from={<>After 05b, <i>Counted in machines</i>: the same LMS levels as 08, one reading a decade from {firstYear} plus {month(last.period)}, every square half a million people aged 16 to 64, grouped in tens (five million) so a row can be counted. The row grows as the population does; the solid run is the people in work.</>}>
      <div className={c.decades}>
        {rows.map((w) => {
          const e = Math.round(w.employed / PER), u = Math.round(w.unemployed / PER), i = Math.round(w.inactive / PER);
          return (
            <div key={w.period} className={c.decade}>
              <span className={c.decadeYear}>{w.period.slice(0, 4)}</span>
              <Run cells={[...repeat(e, "solid"), ...repeat(u, "hatch"), ...repeat(i, "paper")]} size={8} />
              <span className={c.decadeFig}>
                <b>{people(w.employed)}</b> in work of {people(w.employed + w.unemployed + w.inactive)}
              </span>
            </div>
          );
        })}
      </div>
      <Key items={[{ print: "solid", label: "In work" }, { print: "hatch", label: "Unemployed" }, { print: "paper", label: "Outside the labour force" }]} unit="One square = 500,000 people" />
    </Tile>
  );
}

/* ——— board ——— */

export function EconomyCounted({ data }: { data: CountedData }) {
  const { spend, shares, gilts, work } = data;
  return (
    <main className={s.page}>
      <nav>
        <Link href="/design-lab">← Design lab</Link>
        <span>Economy · Visual lab · Round 1 · live from the Exchange API</span>
      </nav>
      <header className={s.header}>
        <p className={s.eyebrow}>Economy · Part to whole</p>
        <h1>Counted, not stretched</h1>
        <p>
          Ledgers, share stacks and waffles for three Economy views. Every square is a fixed amount
          — £10bn, £1 of every £100, half a million people — repeated rather than stretched, so a
          figure can be read by counting. All figures are live series; none are mocked.
        </p>
      </header>

      <p className={c.section}>Spending · Where spending goes</p>
      <div className={c.grid}>
        {spend ? <SpendLedger d={spend} /> : <Missing what="Spending by function" />}
        {spend && <SpendWaffle d={spend} part="all" />}
        {spend && <SpendWaffle d={spend} part="capital" />}
        <ShareStacks rows={shares} latest={spend} />
      </div>

      <p className={c.section}>Debt · Who owns the debt</p>
      <div className={c.grid}>
        {gilts ? <GiltLedger g={gilts} /> : <Missing what="Gilt holdings by sector" />}
        {gilts && <GiltWaffle g={gilts} />}
        {gilts && <GiltSwing g={gilts} />}
      </div>

      <p className={c.section}>Employment · The British Workforce</p>
      <div className={c.grid}>
        {work.length ? <WorkWaffle work={work} /> : <Missing what="Labour-force levels" />}
        {work.length > 0 && <ReasonPairs work={work} />}
        {work.length > 0 && <CountedInPeople work={work} />}
      </div>
    </main>
  );
}

function Missing({ what }: { what: string }) {
  return <p className={s.from}>{what} did not load from the Exchange API.</p>;
}
