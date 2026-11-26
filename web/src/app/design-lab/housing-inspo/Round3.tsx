"use client";

import { useMemo, useState, type ReactNode } from "react";
import { fmt, type Pt } from "@/brand/data";
import type { HousingV1 } from "@/brand/housing/load";
import s from "./inspo.module.css";

/* Round 3 — Social rent, real data (CORE Table 1a, MHCLG Live Table 600; England).
   What the tab should answer: the cheap tier is shrinking; the queue beside the homes let;
   what a week costs (waits on a weekly-rent source). Squares only, one ink. */

type Letting = HousingV1["insecurity"]["lettingsBreakdown"][number];

const fy = (t: number) => `${t}–${String(t + 1).slice(-2)}`;

function Tile({ n, title, forWhat, from, wide, foot, children }: { n: string; title: string; forWhat: string; from: string; wide?: boolean; foot?: ReactNode; children: ReactNode }) {
  return (
    <article className={s.tile} data-wide={wide || undefined}>
      <header>
        <span className={s.n}>{n}</span>
        <span className={s.for}>{forWhat}</span>
      </header>
      <div className={s.tileHead}>
        <h2>{title}</h2>
      </div>
      <div className={s.art}>{children}</div>
      {foot}
      <p className={s.from}>{from}</p>
    </article>
  );
}

/** Hatch + open prints shared by every tile. */
function Prints() {
  return (
    <defs>
      <pattern id="r3-hatch" width="3.5" height="3.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="3.5" height="3.5" fill="var(--bo-paper)" />
        <line x1="0" y1="0" x2="0" y2="3.5" stroke="var(--bo-ink)" strokeWidth="1.3" />
      </pattern>
    </defs>
  );
}

type Kind = "social" | "affordable" | "intermediate";
const KINDS: { id: Kind; label: string }[] = [
  { id: "social", label: "Social rent" },
  { id: "affordable", label: "Affordable rent" },
  { id: "intermediate", label: "Intermediate rent" },
];
const printOf = (k: Kind) => (k === "social" ? s.r3Solid : k === "affordable" ? s.r3Hatch : s.r3Open);

function Key({ extra }: { extra?: ReactNode }) {
  return (
    <ul className={s.r3Key}>
      {KINDS.map((k) => (
        <li key={k.id}>
          <svg width="12" height="12" aria-hidden="true">
            <Prints />
            <rect x="0.5" y="0.5" width="11" height="11" className={printOf(k.id)} />
          </svg>
          {k.label}
        </li>
      ))}
      {extra}
    </ul>
  );
}

/* F · Columns of squares: every year's new lettings, counted out by rent type */
const PER = 5_000;
const ACROSS = 4;
const SQ = 10;
const GAP = 2;
function LettingSquares({ rows }: { rows: Letting[] }) {
  const [hi, setHi] = useState(rows.length - 1);
  const cols = rows.map((r) => {
    const cells: Kind[] = [];
    for (const k of KINDS) for (let i = 0; i < Math.round(r[k.id] / PER); i++) cells.push(k.id);
    return cells;
  });
  const tallest = Math.max(...cols.map((c) => Math.ceil(c.length / ACROSS)));
  const colW = ACROSS * (SQ + GAP);
  const step = colW + 14;
  const H = tallest * (SQ + GAP);
  const W = rows.length * step;
  const r = rows[hi]!;
  return (
    <Tile
      n="F"
      wide
      title="Fewer new homes at social rent"
      forWhat="Renting · Social rent · real data"
      foot={
        <p className={s.r3Readout}>
          <b>{fy(r.t)}</b> – {fmt.count(r.total)} new lettings – social rent {fmt.count(r.social)} – affordable rent {fmt.count(r.affordable)} – intermediate {fmt.count(r.intermediate)}
        </p>
      }
      from={`One square = ${fmt.count(PER)} new lettings, rounded per rent type. Solid = social rent, hatched = affordable rent (up to 80% of local market rent, from 2011), open = intermediate. Years before a rent type existed are simply empty. Hover a year. CORE Table 1a, England, ${fy(rows[0]!.t)} to ${fy(r.t)}.`}
    >
      <svg viewBox={`0 0 ${W} ${H + 22}`} className={s.svg} onPointerLeave={() => setHi(rows.length - 1)}>
        <Prints />
        {cols.map((cells, ci) => (
          <g key={rows[ci]!.t} transform={`translate(${ci * step} 0)`} onPointerEnter={() => setHi(ci)} className={ci === hi ? undefined : s.r3Col}>
            <rect x={-4} y={0} width={colW + 6} height={H + 22} fill="transparent" />
            {cells.map((k, i) => (
              <rect
                key={i}
                x={(i % ACROSS) * (SQ + GAP)}
                y={H - (Math.floor(i / ACROSS) + 1) * (SQ + GAP)}
                width={SQ}
                height={SQ}
                className={printOf(k)}
              />
            ))}
            {(ci % 3 === 0 || ci === rows.length - 1) && (
              <text x={colW / 2} y={H + 16} textAnchor="middle" className={ci === hi ? s.hotLabel : undefined}>
                {fy(rows[ci]!.t)}
              </text>
            )}
            {ci === hi && <line x1={-3} x2={colW + 1} y1={H + 3} y2={H + 3} className={s.r3Rule} />}
          </g>
        ))}
      </svg>
      <Key />
    </Tile>
  );
}

/* G · Of every 100 new lettings: the mix in three years */
function shares(r: Letting): Record<Kind, number> {
  const raw = KINDS.map((k) => ({ k: k.id, x: (r[k.id] / r.total) * 100 }));
  const out = Object.fromEntries(raw.map((e) => [e.k, Math.floor(e.x)])) as Record<Kind, number>;
  let left = 100 - Object.values(out).reduce((a, b) => a + b, 0);
  for (const e of [...raw].sort((a, b) => (b.x % 1) - (a.x % 1))) if (left-- > 0) out[e.k]++;
  return out;
}
function MixWaffles({ rows }: { rows: Letting[] }) {
  const picks = useMemo(() => {
    const first = rows[0]!;
    const ar = rows.find((r) => r.affordable > 0 && r.t > first.t) ?? rows[Math.floor(rows.length / 2)]!;
    const mid = rows.find((r) => r.t === ar.t + 6) ?? ar;
    return [first, mid, rows.at(-1)!].filter((r, i, a) => a.findIndex((x) => x.t === r.t) === i);
  }, [rows]);
  return (
    <Tile
      n="G"
      title="Of every 100 new lettings"
      forWhat="Renting · Social rent · real data"
      from="Waffle per year, one square per lettings percentage point (largest remainder, so each sums to 100). Isolates the shift from social to affordable rent from the fall in the total, which F carries."
    >
      <div className={s.r3Waffles}>
        {picks.map((r) => {
          const sh = shares(r);
          const cells: Kind[] = KINDS.flatMap((k) => Array<Kind>(sh[k.id]).fill(k.id));
          return (
            <figure key={r.t} className={s.r3Waffle}>
              <svg viewBox="0 0 120 120" className={s.svg} role="img" aria-label={`${fy(r.t)}: social ${sh.social}, affordable ${sh.affordable}, intermediate ${sh.intermediate} of every 100`}>
                <Prints />
                {cells.map((k, i) => (
                  <rect key={i} x={(i % 10) * 12} y={(9 - Math.floor(i / 10)) * 12} width={10.5} height={10.5} className={printOf(k)} />
                ))}
              </svg>
              <figcaption>
                <b>{fy(r.t)}</b>
                <span className="bo-fig">{sh.social}</span> social rent
              </figcaption>
            </figure>
          );
        })}
      </div>
      <Key />
    </Tile>
  );
}

/* H · The queue beside the homes let — two counts, never divided */
const PER_Q = 20_000;
function QueueRows({ rows, waiting }: { rows: Letting[]; waiting: Pt[] }) {
  const pairs = rows
    .map((r) => ({ r, w: waiting.find((p) => Math.floor(p.t) === r.t) }))
    .filter((x): x is { r: Letting; w: Pt } => x.w != null);
  const maxQ = Math.max(...pairs.map((p) => Math.round(p.w.v / PER_Q)));
  const S = 9, G = 2, ROW = 11, PAIR = ROW * 2 + 9, LEFT = 44;
  const W = LEFT + maxQ * (S + G) + 70;
  return (
    <Tile
      n="H"
      wide
      title="On the waiting list, and the homes let that year"
      forWhat="Renting · Social rent · real data"
      from={`One square = ${fmt.count(PER_Q)} households. Top row: households on local authority waiting lists at 31 March (Live Table 600, sum of regions). Bottom row: new social lettings in the financial year that starts the next day. Two counts side by side, never divided into a waiting time. The 2012–14 fall follows the Localism Act letting councils narrow who may register – a rule change, not fewer people in need; that belongs in Notes.`}
    >
      <svg viewBox={`0 0 ${W} ${pairs.length * PAIR}`} className={s.svg}>
        {pairs.map(({ r, w }, i) => {
          const q = Math.round(w.v / PER_Q);
          const l = Math.round(r.total / PER_Q);
          const y = i * PAIR;
          return (
            <g key={r.t} transform={`translate(0 ${y})`}>
              <text x={LEFT - 8} y={ROW + 2} textAnchor="end">{r.t}</text>
              {Array.from({ length: q }, (_, k) => <rect key={`q${k}`} x={LEFT + k * (S + G)} y={1} width={S} height={S} className={s.r3Open} />)}
              <text x={LEFT + q * (S + G) + 4} y={S} className={s.r3Small}>{fmt.countCompact(w.v)}</text>
              {Array.from({ length: l }, (_, k) => <rect key={`l${k}`} x={LEFT + k * (S + G)} y={ROW + 1} width={S} height={S} className={s.r3Solid} />)}
              <text x={LEFT + l * (S + G) + 4} y={ROW + S} className={s.r3Small}>{fmt.countCompact(r.total)}</text>
            </g>
          );
        })}
      </svg>
      <ul className={s.r3Key}>
        <li><svg width="12" height="12" aria-hidden="true"><rect x="0.5" y="0.5" width="11" height="11" className={s.r3Open} /></svg>On waiting lists, 31 March</li>
        <li><svg width="12" height="12" aria-hidden="true"><rect x="0.5" y="0.5" width="11" height="11" className={s.r3Solid} /></svg>New social lettings that year</li>
      </ul>
    </Tile>
  );
}

/* I · What a week costs — real: CORE weekly rent of new lets vs ONS private rent (converted) */
export type WeekCostRow = { code: string; name: string; social: number | null; affordable: number | null; private: number | null };
const COST_KINDS = [
  { key: "social", label: "Social rent" },
  { key: "affordable", label: "Affordable rent" },
  { key: "private", label: "Private rent" },
] as const;
function WeekCost({ year, rows }: { year: number | null; rows: WeekCostRow[] }) {
  const per = 10;
  const vals = rows.flatMap((r) => [r.social, r.affordable, r.private]).filter((v): v is number => v != null);
  if (year == null || vals.length === 0) {
    return (
      <Tile n="I" title="What a week costs: social, affordable, private" forWhat="Renting · Social rent" from="Weekly rents did not load.">
        <p className={s.from}>No figures.</p>
      </Tile>
    );
  }
  const max = Math.max(...vals);
  const S = 9, G = 2, LEFT = 150, ROW = 12, BLOCK = ROW * 3 + 12;
  const W = LEFT + Math.ceil(max / per) * (S + G) + 44;
  const prints = [s.r3Solid, s.r3Hatch, s.r3Open];
  return (
    <Tile
      n="I"
      title="What a week costs: social, affordable, private"
      forWhat="Renting · Social rent · real data"
      from={`One square = £10 a week, one scale for every row; ${fy(year)}. Social and affordable: mean weekly rent of new general-needs lettings by housing associations, excluding service charges (CORE Table 2ei; regions unweighted, as reported). Private: ONS Price Index of Private Rents average, the mean of the twelve months in the same financial year, × 12 ÷ 52 – an Exchange conversion, and it covers all current private tenancies, not new lets. Council lets are a separate column in CORE.`}
    >
      <svg viewBox={`0 0 ${W} ${rows.length * BLOCK}`} className={s.svg}>
        <Prints />
        {rows.map((r, ri) => (
          <g key={r.code} transform={`translate(0 ${ri * BLOCK})`}>
            <text x={LEFT - 8} y={ROW * 1.5 + 4} textAnchor="end">{r.name}</text>
            {COST_KINDS.map((k, j) => {
              const v = r[k.key];
              if (v == null) {
                return <text key={k.key} x={LEFT} y={j * ROW + S} className={s.r3Small}>no figure</text>;
              }
              const n = Math.round(v / per);
              return (
                <g key={k.key} transform={`translate(0 ${j * ROW})`}>
                  {Array.from({ length: n }, (_, q) => <rect key={q} x={LEFT + q * (S + G)} y={1} width={S} height={S} className={prints[j]} />)}
                  <text x={LEFT + n * (S + G) + 4} y={S} className={s.r3Small}>£{Math.round(v)}</text>
                </g>
              );
            })}
          </g>
        ))}
      </svg>
      <ul className={s.r3Key}>
        {COST_KINDS.map((k, j) => (
          <li key={k.key}><svg width="12" height="12" aria-hidden="true"><Prints /><rect x="0.5" y="0.5" width="11" height="11" className={prints[j]} /></svg>{k.label}</li>
        ))}
      </ul>
    </Tile>
  );
}

export function Round3({ lettings, waiting, cost }: { lettings: Letting[]; waiting: Pt[]; cost: { fy: number | null; rows: WeekCostRow[] } }) {
  const rows = [...lettings].sort((a, b) => a.t - b.t);
  return (
    <section className={s.round}>
      <header className={s.roundHead}>
        <p className={s.eyebrow}>Round 3 · Social rent · real data</p>
        <p>What the tab should show, not just counts: the cheap tier is shrinking (F, G), the queue beside the homes let (H), and what a week costs (I).</p>
      </header>
      {rows.length === 0 ? (
        <p className={s.from}>Social housing lettings did not load.</p>
      ) : (
        <div className={s.grid}>
          <LettingSquares rows={rows} />
          <QueueRows rows={rows} waiting={waiting} />
          <MixWaffles rows={rows} />
          <WeekCost year={cost.fy} rows={cost.rows} />
        </div>
      )}
    </section>
  );
}
