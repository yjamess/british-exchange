"use client";

import { useMemo, useState } from "react";
import type { Pt } from "@/brand/data";
import {
  EVIDENCE,
  T1,
  placeLabel,
  resolveCoverage,
  within,
  type Evidence,
  type PeriodId,
  type PlaceId,
  PERIODS,
} from "./data";
import s from "./beneath.module.css";

export type Context = { place: PlaceId; period: PeriodId };
const t0Of = (p: PeriodId) => PERIODS.find((x) => x.value === p)!.t0;
const periodLabel = (p: PeriodId) => PERIODS.find((x) => x.value === p)!.label;

/* ——— shared pieces ——— */

function CoverageMark({ e, ctx, quiet = false }: { e: Evidence; ctx: Context; quiet?: boolean }) {
  const c = resolveCoverage(e, ctx.place);
  const here = placeLabel(ctx.place);
  // Quiet: say nothing when the evidence follows the selection; name the stand-in when it can't.
  if (quiet && c.state === "exact") return null;
  const text = quiet
    ? `${placeLabel(c.shown)} figure`
    : c.state === "exact"
      ? `Follows ${here}`
      : c.state === "nearest"
        ? `Not published for ${here} – showing ${placeLabel(c.shown)}`
        : ctx.place === "uk"
          ? "United Kingdom"
          : `UK only – not published for ${here}`;
  return (
    <span className={s.coverage} data-state={c.state}>
      <i aria-hidden="true" />
      {text}
    </span>
  );
}

function OpenLink({ e, ctx, plain = false }: { e: Evidence; ctx: Context; plain?: boolean }) {
  return (
    <a
      className={s.open}
      href="#"
      onClick={(ev) => ev.preventDefault()}
      title={plain ? `Opens ${e.domain} with ${placeLabel(ctx.place)}, ${periodLabel(ctx.period)}` : undefined}
    >
      <span className={s.openMain}>Open {e.domain}&nbsp;<span aria-hidden="true">→</span></span>
      {!plain && <span className={s.openKeep}>keeps {placeLabel(ctx.place)} – {periodLabel(ctx.period)}</span>}
    </a>
  );
}

/** One figure: the first series at the guide (or latest), with its year. */
function Figure({ e, ctx, hoverT }: { e: Evidence; ctx: Context; hoverT: number | null }) {
  if (e.shape === "bands") return <span className={s.figure}><span className="bo-label">Mid-2025</span></span>;
  const p = valueAt(linesFor(e, ctx)[0].pts, hoverT);
  return (
    <span className={s.figure}>
      <span className={`bo-fig ${s.readoutFig}`}>{e.format(p.v)}</span>
      <span className="bo-label">{p.t}</span>
    </span>
  );
}

type Line = { label: string; pts: Pt[] };
function domainOf(lines: Line[]): [number, number] {
  const vs = lines.flatMap((l) => l.pts.map((p) => p.v));
  const lo = Math.min(...vs), hi = Math.max(...vs), pad = (hi - lo) * 0.12 || 1;
  return [lo - pad, hi + pad];
}

/** Mini line instrument. Stretches to its box; text lives in HTML around it. */
function Mini({
  lines,
  t0,
  height = 72,
  hoverT,
  onHoverT,
}: {
  lines: Line[];
  t0: number;
  height?: number;
  hoverT?: number | null;
  onHoverT?: (t: number | null) => void;
}) {
  const [lo, hi] = domainOf(lines);
  const W = 600;
  const x = (t: number) => ((t - t0) / (T1 - t0)) * W;
  const y = (v: number) => height - ((v - lo) / (hi - lo)) * height;
  return (
    <svg
      className={s.mini}
      viewBox={`0 0 ${W} ${height}`}
      preserveAspectRatio="none"
      style={{ height }}
      aria-hidden="true"
      onPointerMove={(ev) => {
        if (!onHoverT) return;
        const r = (ev.currentTarget as SVGSVGElement).getBoundingClientRect();
        onHoverT(Math.round(t0 + ((ev.clientX - r.left) / r.width) * (T1 - t0)));
      }}
      onPointerLeave={() => onHoverT?.(null)}
    >
      <line x1={0} x2={W} y1={height - 0.5} y2={height - 0.5} className={s.miniBase} />
      {lines.map((l, i) => (
        <polyline
          key={l.label}
          points={l.pts.map((p) => `${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ")}
          className={i === 0 ? s.miniLine : s.miniLine2}
        />
      ))}
      {hoverT != null && hoverT >= t0 && <line x1={x(hoverT)} x2={x(hoverT)} y1={0} y2={height} className={s.miniGuide} />}
    </svg>
  );
}

function Bands({ e, place }: { e: Evidence; place: PlaceId }) {
  const rows = e.bands!(place);
  return (
    <div className={s.bands}>
      {rows.map((r) => (
        <div key={r.label} className={s.band} style={{ flexGrow: r.v }}>
          <span className={s.bandFill} />
          <span className={s.bandLabel}>{r.label}</span>
          <span className={`bo-fig ${s.bandValue}`}>{e.format(r.v)}</span>
        </div>
      ))}
    </div>
  );
}

function linesFor(e: Evidence, ctx: Context): Line[] {
  const shown = resolveCoverage(e, ctx.place).shown;
  return e.series(shown).map((l) => ({ label: l.label, pts: within(l.pts, t0Of(ctx.period)) }));
}
const valueAt = (pts: Pt[], t: number | null) => (t == null ? pts[pts.length - 1] : (pts.find((p) => p.t === t) ?? pts[pts.length - 1]));

function Readout({ e, ctx, hoverT }: { e: Evidence; ctx: Context; hoverT?: number | null }) {
  if (e.shape === "bands") return <span className={s.readout}><span className="bo-label">Mid-2025</span></span>;
  const lines = linesFor(e, ctx);
  return (
    <span className={s.readout}>
      {lines.map((l, i) => {
        const p = valueAt(l.pts, hoverT ?? null);
        return (
          <span key={l.label} className={s.readoutRow}>
            <span className="bo-label">{lines.length > 1 ? `${l.label} – ` : ""}{p.t}</span>
            <span className={`bo-fig ${s.readoutFig}`} data-second={i > 0 || undefined}>{e.format(p.v)}</span>
          </span>
        );
      })}
    </span>
  );
}

/* ——— Direction A – Shared clock: aligned rows on the explorer's period, one guide through all ——— */

export function SharedClock({ ctx }: { ctx: Context }) {
  const [hoverT, setHoverT] = useState<number | null>(null);
  const t0 = t0Of(ctx.period);
  return (
    <div className={s.clock}>
      <div className={s.clockAxis} aria-hidden="true">
        <span />
        <span className={s.clockTicks}>
          <span>{t0}</span>
          <span>{hoverT ?? ""}</span>
          <span>{T1}</span>
        </span>
        <span />
      </div>
      {EVIDENCE.map((e) => (
        <article key={e.id} className={s.clockRow}>
          <header className={s.clockHead}>
            <span className="bo-label">{e.sector}</span>
            <h3 className={s.q}>{e.question}</h3>
            <p className={s.sub}>{e.about}</p>
            <CoverageMark e={e} ctx={ctx} quiet />
          </header>
          <div className={s.clockPlot}>
            {e.shape === "bands" ? <Bands e={e} place={resolveCoverage(e, ctx.place).shown} /> : <Mini lines={linesFor(e, ctx)} t0={t0} hoverT={hoverT} onHoverT={setHoverT} />}
            <span className={s.unit}>
              {e.shape === "pair"
                ? linesFor(e, ctx).map((l, i) => (
                    <span key={l.label} className={s.key2}><i data-second={i > 0 || undefined} />{l.label}</span>
                  ))
                : null}
              {e.unit}
            </span>
          </div>
          <footer className={s.clockSide}>
            <Figure e={e} ctx={ctx} hoverT={hoverT} />
            <OpenLink e={e} ctx={ctx} plain />
          </footer>
        </article>
      ))}
    </div>
  );
}

/* ——— Direction B – Spread: one lead piece, a column of short reads ——— */

export function Spread({ ctx }: { ctx: Context }) {
  const [lead, setLead] = useState(EVIDENCE[0].id);
  const L = EVIDENCE.find((e) => e.id === lead)!;
  const rest = EVIDENCE.filter((e) => e.id !== lead);
  const t0 = t0Of(ctx.period);
  return (
    <div className={s.spread}>
      <article className={s.lead}>
        <span className="bo-label">{L.sector} – {L.domain}</span>
        <h3 className={s.leadQ}>{L.question}</h3>
        <CoverageMark e={L} ctx={ctx} />
        <div className={s.leadPlot}>
          {L.shape === "bands" ? <Bands e={L} place={resolveCoverage(L, ctx.place).shown} /> : <Mini lines={linesFor(L, ctx)} t0={t0} height={220} />}
          <span className={s.leadAxis} aria-hidden="true"><span>{t0}</span><span>{T1}</span></span>
        </div>
        <div className={s.leadFoot}>
          <span className={s.unit}>{L.relation} – {L.unit}</span>
          <Readout e={L} ctx={ctx} />
        </div>
        <OpenLink e={L} ctx={ctx} />
      </article>
      <ol className={s.column}>
        {rest.map((e) => (
          <li key={e.id}>
            <button className={s.short} onClick={() => setLead(e.id)}>
              <span className="bo-label">{e.sector}</span>
              <span className={s.shortQ}>{e.question}</span>
              <span className={s.shortPlot}>
                {e.shape === "bands" ? <Bands e={e} place={resolveCoverage(e, ctx.place).shown} /> : <Mini lines={linesFor(e, ctx)} t0={t0} height={36} />}
              </span>
              <CoverageMark e={e} ctx={ctx} />
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ——— Direction C – Constellation: the figure at the centre, evidence around it by sector ——— */

export function Constellation({ ctx, primary }: { ctx: Context; primary: string }) {
  const [sel, setSel] = useState(EVIDENCE[0].id);
  const S = EVIDENCE.find((e) => e.id === sel)!;
  const t0 = t0Of(ctx.period);
  const nodes = useMemo(() => {
    const sectors = Array.from(new Set(EVIDENCE.map((e) => e.sector)));
    return EVIDENCE.map((e, i) => {
      const si = sectors.indexOf(e.sector);
      const within = EVIDENCE.filter((x) => x.sector === e.sector).indexOf(e);
      const a = -Math.PI / 2 + (si / sectors.length) * Math.PI * 2 + within * 0.42 - 0.2;
      const r = 200 + (i % 2) * 34;
      return { e, x: Math.round(320 + r * Math.cos(a)), y: Math.round(290 + r * Math.sin(a) * 0.82) };
    });
  }, []);
  return (
    <div className={s.constellation}>
      <svg className={s.web} viewBox="0 0 640 580" role="group" aria-label="Evidence around the main figure">
        <circle cx={320} cy={290} r={150} className={s.orbit} />
        {nodes.map(({ e, x, y }) => {
          const c = resolveCoverage(e, ctx.place).state;
          const on = e.id === sel;
          return (
            <g key={e.id}>
              <line x1={320} y1={290} x2={x} y2={y} className={on ? s.edgeOn : s.edge} />
              <g
                className={s.node}
                data-state={c}
                data-on={on || undefined}
                role="button"
                tabIndex={0}
                aria-pressed={on}
                aria-label={e.question}
                onClick={() => setSel(e.id)}
                onKeyDown={(ev) => (ev.key === "Enter" || ev.key === " ") && (ev.preventDefault(), setSel(e.id))}
              >
                <rect x={x - 9} y={y - 9} width={18} height={18} />
                {c === "nearest" && <path d={`M${x - 9},${y + 9}L${x + 9},${y - 9}L${x + 9},${y + 9}Z`} className={s.half} />}
                <text x={x} y={y + (y > 290 ? 30 : -18)} textAnchor="middle">{e.relation}</text>
              </g>
            </g>
          );
        })}
        <circle cx={320} cy={290} r={46} className={s.core} />
        <text x={320} y={286} textAnchor="middle" className={s.coreText}>{primary}</text>
        <text x={320} y={302} textAnchor="middle" className={s.coreSub}>{placeLabel(ctx.place)}</text>
      </svg>
      <article className={s.detail}>
        <span className="bo-label">{S.sector} – {S.domain}</span>
        <h3 className={s.leadQ}>{S.question}</h3>
        <CoverageMark e={S} ctx={ctx} />
        <div className={s.leadPlot}>
          {S.shape === "bands" ? <Bands e={S} place={resolveCoverage(S, ctx.place).shown} /> : <Mini lines={linesFor(S, ctx)} t0={t0} height={160} />}
          <span className={s.leadAxis} aria-hidden="true"><span>{t0}</span><span>{T1}</span></span>
        </div>
        <div className={s.leadFoot}>
          <span className={s.unit}>{S.relation} – {S.unit}</span>
          <Readout e={S} ctx={ctx} />
        </div>
        <OpenLink e={S} ctx={ctx} />
        <p className={s.key}>
          <span className={s.coverage} data-state="exact"><i aria-hidden="true" />your place</span>
          <span className={s.coverage} data-state="nearest"><i aria-hidden="true" />nearest published</span>
          <span className={s.coverage} data-state="national"><i aria-hidden="true" />UK only</span>
        </p>
      </article>
    </div>
  );
}
