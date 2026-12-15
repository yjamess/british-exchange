"use client";

/**
 * Round-2 replacements after the owner's verdicts (2026-11-28):
 * 02 Pay spread → a pay curve (line) + exact table · 08 Tax gap → lines + the labelled share columns
 * 10 What Britain owes → labelled columns · 11 Who owns the debt → holder specimen wall.
 */

import { useMemo, useState } from "react";
import { TRADE_PLATES } from "@/brand/Plate";
import { ToneGrid } from "@/brand/instrument/ToneGrid";
import { TimeChart, type ChartSeries } from "@/brand/instrument/TimeChart";
import { SeriesLegend } from "@/brand/instrument/SeriesLegend";
import { ReadoutCard } from "@/brand/instrument/ReadoutCard";
import { explorerClasses as t } from "@/brand/template";
import { useWidth } from "@/brand/useWidth";
import type { AnatomyData } from "./data";
import { LabelledColumns, type Column } from "@/brand/instrument/LabelledColumns";
import { bn, Choice, fy, gbp, Glyph, Missing, month, Study } from "./parts";
import a from "./anatomy.module.css";
import z from "./studiesC.module.css";

type P = { data: AnatomyData };

/* ——— 02 · Pay spread — the pay curve ——— */

const PCTS = ["p10", "p20", "p25", "p30", "p40", "median", "p60", "p70", "p75", "p80", "p90"] as const;
const PCT_X: Record<string, number> = { p10: 10, p20: 20, p25: 25, p30: 30, p40: 40, median: 50, p60: 60, p70: 70, p75: 75, p80: 80, p90: 90 };
const PCT_NAME: Record<string, string> = {
  p10: "10th", p20: "20th", p25: "25th", p30: "30th", p40: "40th", median: "Middle (50th)", p60: "60th", p70: "70th", p75: "75th", p80: "80th", p90: "90th",
};
const SHEETS = [
  { id: "All", label: "All jobs", tone: "var(--bo-chart-1)" },
  { id: "Full-Time", label: "Full-time", tone: "var(--bo-chart-2)" },
  { id: "Part-Time", label: "Part-time", tone: "var(--bo-chart-3)" },
] as const;

export function PayCurve({ data }: P) {
  const [ref, width] = useWidth<HTMLDivElement>(1000);
  const [hi, setHi] = useState<string | null>(null);
  const ashe = data.ashe;
  if (!ashe) return <Study n="02" tab="Wages › Pay spread" title="The pay curve" register="quiet" from="ONS – ASHE"><Missing what="ASHE pay distribution" /></Study>;
  const val = (sheet: string, id: string) => ashe.sheets[sheet]?.find((r) => r.id === id)?.v;
  const max = Math.max(...SHEETS.flatMap((s) => PCTS.map((p) => val(s.id, p) ?? 0)));
  const yMax = Math.ceil(max / 250) * 250;
  const H = 320;
  const M = { l: 52, r: 12, t: 12, b: 30 };
  const W = Math.max(320, width);
  const x = (p: number) => M.l + ((p - 10) / 80) * (W - M.l - M.r);
  const y = (v: number) => M.t + (1 - v / yMax) * (H - M.t - M.b);
  const ticks = Array.from({ length: Math.floor(yMax / 250) + 1 }, (_, k) => k * 250);
  const hiIdx = hi ? PCTS.indexOf(hi as (typeof PCTS)[number]) : -1;
  return (
    <Study
      n="02"
      tab="Wages › Pay spread"
      title="The pay curve"
      register="quiet"
      from={
        <>
          ONS – Annual Survey of Hours and Earnings, Table 1 – UK – gross weekly pay, employee jobs – {ashe.edition}. Replaces the
          parade: one line per kind of job across the published percentiles, so the steepening at the top is the shape to read.
          Percentiles are unevenly spaced (25th and 75th are published too) and sit at their true position on the axis. Exact
          values in the table underneath – on the live tab that table would be the Data view.
        </>
      }
    >
      <div ref={ref} className={z.curve} onPointerLeave={() => setHi(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`Gross weekly pay by percentile – ${ashe.edition}`}>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} className={v === 0 ? z.zero : z.grid} />
              <text x={M.l - 8} y={y(v) + 4} textAnchor="end" className={z.tick}>
                {gbp(v)}
              </text>
            </g>
          ))}
          {PCTS.map((p) => (
            <text key={p} x={x(PCT_X[p]!)} y={H - 8} textAnchor="middle" className={hi === p ? z.tickOn : z.tick}>
              {p === "median" ? "50th" : PCT_NAME[p]}
            </text>
          ))}
          {hi ? <line x1={x(PCT_X[hi]!)} x2={x(PCT_X[hi]!)} y1={M.t} y2={H - M.b} className={z.guide} /> : null}
          {SHEETS.map((s) => {
            const pts = PCTS.flatMap((p) => {
              const v = val(s.id, p);
              return v == null ? [] : [`${x(PCT_X[p]!)},${y(v)}`];
            });
            return <polyline key={s.id} points={pts.join(" ")} className={z.line} style={{ stroke: s.tone }} />;
          })}
          {PCTS.map((p, i) => {
            const left = i === 0 ? M.l : (x(PCT_X[PCTS[i - 1]!]!) + x(PCT_X[p]!)) / 2;
            const right = i === PCTS.length - 1 ? W - M.r : (x(PCT_X[p]!) + x(PCT_X[PCTS[i + 1]!]!)) / 2;
            return <rect key={p} x={left} y={M.t} width={right - left} height={H - M.t - M.b} className={z.hit} onPointerEnter={() => setHi(p)} />;
          })}
        </svg>
        {hi ? (
          <ReadoutCard
            head={`${PCT_NAME[hi]} percentile – ${ashe.edition}`}
            rows={SHEETS.map((s) => ({ label: s.label, value: val(s.id, hi) != null ? `${gbp(val(s.id, hi)!)} a week` : "–", tone: s.tone }))}
            style={{ position: "absolute", top: 0, left: `min(${(x(PCT_X[hi]!) / W) * 100}% + 12px, calc(100% - 15rem))` }}
          />
        ) : null}
      </div>
      <SeriesLegend items={SHEETS.map((s) => ({ id: s.id, label: s.label, tone: s.tone, value: val(s.id, "median") != null ? `Middle ${gbp(val(s.id, "median")!)}` : undefined }))} />
      <div className={t.tableGroup}>
        <p className={t.stageTitle}>Gross weekly pay by percentile – UK – {ashe.edition} – £</p>
        <div className={t.tableWrap}>
          <table className={t.table}>
            <thead>
              <tr>
                <th scope="col">Percentile</th>
                {SHEETS.map((s) => (
                  <th key={s.id} scope="col" className={z.num}>
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...PCTS, "mean"].map((p, i) => (
                <tr key={p} data-on={hiIdx === i || undefined} className={hiIdx === i ? z.rowOn : undefined}>
                  <th scope="row">{p === "mean" ? "Mean" : PCT_NAME[p]}</th>
                  {SHEETS.map((s) => (
                    <td key={s.id} className={z.num}>
                      {val(s.id, p) != null ? gbp(val(s.id, p)!, 0) : "–"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Study>
  );
}

/* ——— 08 · The tax gap — lines + labelled share columns ——— */

const yearT = (y: string) => Number(y.slice(0, 4));

export function TaxGapLines({ data }: P) {
  const g = data.taxGap;
  const series: ChartSeries[] = useMemo(
    () =>
      (g?.taxSeries ?? [])
        .map((s) => ({ id: s.id, label: s.label, points: s.points.map((p) => ({ t: yearT(p.year), v: p.v, provisional: p.provisional })) }))
        .sort((p, q) => (q.points.at(-1)?.v ?? 0) - (p.points.at(-1)?.v ?? 0)),
    [g],
  );
  if (!g) return <Study n="08" tab="Tax › The tax gap" title="The tax that never arrives" register="quiet" from="HMRC – MTG"><Missing what="HMRC tax gap" /></Study>;
  const last = g.years.at(-1)!;
  const total: ChartSeries[] = [{ id: "total", label: "All taxes", points: g.years.map((y) => ({ t: yearT(y.year), v: y.gap, provisional: y.provisional })) }];
  const shareCols: Column[] = g.years.map((y) => ({ id: y.year, label: fy(y.year).slice(2), head: fy(y.year), v: y.pct, provisional: y.provisional }));
  const fyLabel = (t: number) => `${t}–${String((t + 1) % 100).padStart(2, "0")}`;
  return (
    <Study
      n="08"
      tab="Tax › The tax gap"
      title="The tax that never arrives"
      register="quiet"
      from={
        <>
          HMRC – Measuring tax gaps 2026 edition – Tables 1.1 and 1.2 – tax years {fy(g.years[0]!.year)} to {g.latest} (latest two
          provisional, dotted / hatched). Replaces the squares: the shared TimeChart for the gap in pounds – all taxes, then each
          headline tax – and the labelled columns for the gap as a share of all tax due.
        </>
      }
    >
      <div className={a.figRow}>
        <div>
          <p className={a.fig}>{bn(last.gap)}</p>
          <p className={a.cap}>
            Never collected – {fy(last.year)}
            {last.provisional ? " – provisional" : ""} – of {bn(last.theoretical, 0)} due
          </p>
        </div>
        <div>
          <p className={a.figS}>{last.pct.toFixed(1)}%</p>
          <p className={a.cap}>Of the tax that should have been paid</p>
        </div>
      </div>
      <div className={z.stack}>
        <section>
          <h3 className={t.stageTitle}>Tax gap – all taxes – {fy(g.years[0]!.year)} to {g.latest} – £ billion</h3>
          <TimeChart series={total} cadence="annual" format={(v) => bn(v)} label="Total tax gap, £ billion" zero height={240} periodLabel={fyLabel} />
        </section>
        <section>
          <h3 className={t.stageTitle}>Tax gap by tax – £ billion</h3>
          <TimeChart series={series} cadence="annual" format={(v) => bn(v)} label="Tax gap by tax, £ billion" zero height={280} periodLabel={fyLabel} />
        </section>
        <section>
          <h3 className={t.stageTitle}>Share of tax due that never arrived – %</h3>
          <LabelledColumns columns={shareCols} format={(v) => v.toFixed(1)} label="Tax gap as a share of tax due, each tax year" readoutLabel="Tax gap" height={120} />
          <ul className={a.key}>
            <li><i data-print="solid" />Published</li>
            <li><i data-print="hatch" />Provisional</li>
          </ul>
        </section>
      </div>
    </Study>
  );
}

/* ——— 10 · What Britain owes — labelled columns ——— */

type DebtMeasure = "bn" | "pct" | "years";

export function DebtColumns({ data }: P) {
  const pts = data.debt.points;
  const [measure, setMeasure] = useState<DebtMeasure>("bn");
  const [sel, setSel] = useState<string | null>(null);
  if (!pts.length) return <Study n="10" tab="Debt › What Britain owes" title="What Britain owes" register="quiet" from="ONS – PSF"><Missing what="Public sector net debt" /></Study>;
  const last = pts.at(-1)!;
  const pick = pts.find((p) => p.m === sel) ?? last;
  const value = (p: (typeof pts)[number]) => (measure === "bn" ? p.bn : measure === "pct" ? p.pctGdp : p.taxYearBn ? p.bn / p.taxYearBn : null);
  const fmt = (v: number) => (measure === "bn" ? (v >= 1000 ? `£${(v / 1000).toFixed(2)}tn` : `£${v.toFixed(0)}bn`) : measure === "pct" ? `${v.toFixed(0)}%` : v.toFixed(1));
  const cols: Column[] = pts.flatMap((p) => {
    const v = value(p);
    const isLatest = p === last && p.m.slice(5, 7) !== "03";
    return v == null ? [] : [{ id: p.m, label: isLatest ? month(p.m).replace(/^(\w{3}) \d{2}(\d{2})$/, "$1 $2") : p.m.slice(0, 4), head: isLatest ? month(p.m) : `March ${p.m.slice(0, 4)}`, v, provisional: p.provisional }];
  });
  const years = pick.taxYearBn ? pick.bn / pick.taxYearBn : null;
  return (
    <Study
      n="10"
      tab="Debt › What Britain owes"
      title="What Britain owes"
      register="quiet"
      from={
        <>
          ONS – Public sector finances – public sector net debt excluding public sector banks (HF6W), each March {pts[0]!.m.slice(0, 4)} to{" "}
          {last.m.slice(0, 4)} plus the latest month; % of GDP (HF6X); &quot;years of tax&quot; divides debt by public sector taxes and NICs
          (AHHY) summed over the 12 months to the same month (Exchange calculation). Replaces the masonry with the labelled columns;
          the measure choice swaps what the columns count. Click a column to read that year.
        </>
      }
    >
      <div className={a.figRow}>
        <div>
          <p className={a.fig}>{pick.bn >= 1000 ? `£${(pick.bn / 1000).toFixed(2)} trillion` : `£${pick.bn.toFixed(0)} billion`}</p>
          <p className={a.cap}>
            Public sector net debt – {pick === last && last.m.slice(5, 7) !== "03" ? month(pick.m) : `March ${pick.m.slice(0, 4)}`}
            {pick.provisional ? " – provisional" : ""}
          </p>
        </div>
        {pick.pctGdp != null ? (
          <div>
            <p className={a.figS}>{pick.pctGdp.toFixed(1)}%</p>
            <p className={a.cap}>Of a year&apos;s national income</p>
          </div>
        ) : null}
        {years != null ? (
          <div>
            <p className={a.figS}>{years.toFixed(1)} years</p>
            <p className={a.cap}>Of every tax collected</p>
          </div>
        ) : null}
      </div>
      <Choice
        label="Count debt as"
        value={measure}
        options={[
          { value: "bn", label: "Pounds" },
          { value: "pct", label: "Share of national income" },
          { value: "years", label: "Years of tax" },
        ]}
        onChange={setMeasure}
      />
      <LabelledColumns
        columns={cols}
        format={fmt}
        label="Public sector net debt each March"
        readoutLabel={measure === "bn" ? "Net debt" : measure === "pct" ? "Share of national income" : "Years of tax"}
        height={260}
        selected={sel ?? last.m}
        onSelect={(id) => setSel(id)}
      />
      <ul className={a.key}>
        <li><i data-print="solid" />Each March</li>
        <li><i data-print="hatch" />Provisional</li>
      </ul>
    </Study>
  );
}

/* ——— 11 · Who owns the debt — holder specimen wall ——— */

const HOLDER: Record<string, string> = {
  overseas: "Overseas investors",
  "insurance-pension-funds": "Insurers and pension funds",
  "bank-of-england-apf": "Bank of England",
  "monetary-financial-institutions": "Banks and building societies",
  "other-financial-pnfc": "Other financial firms and companies",
  "households-npish": "Households and charities",
  "local-authorities-public-corporations": "Councils and public corporations",
};

const qLabel = (m: string) => `Q${Math.floor((Number(m.slice(5, 7)) - 1) / 3) + 1} ${m.slice(0, 4)}`;

export function GiltHolders({ data }: P) {
  const own = data.ownership;
  const [period, setPeriod] = useState(own.at(-1)?.period ?? "");
  const q = own.find((o) => o.period === period) ?? own.at(-1);
  if (!q) return <Study n="11" tab="Debt › Who owns the debt" title="Who holds Britain's debt" register="illustrated" from="ONS – gilt holdings"><Missing what="Gilt holdings by sector" /></Study>;
  return (
    <Study
      n="11"
      tab="Debt › Who owns the debt"
      title="Who holds Britain's debt"
      register="illustrated"
      from={
        <>
          ONS via the DMO Quarterly Review – gilt holdings by sector, market value – {qLabel(own[0]!.period)} to {qLabel(own.at(-1)!.period)}{" "}
          (four quarters published; the latest provisional). Reimagined on the specimen wall from Employment › What Britain does for
          work: one plate per holder (gilt-holder specimens, illustrative – never a quantity), its share as &quot;£ of every £100&quot;, and its
          holdings for each published quarter in the labelled columns.
        </>
      }
    >
      <Choice
        label="Quarter"
        value={q.period}
        options={own.map((o) => ({ value: o.period, label: `${qLabel(o.period)}${o.provisional ? " – provisional" : ""}` }))}
        onChange={setPeriod}
      />
      <div className={a.figRow}>
        <div>
          <p className={a.fig}>{bn(q.total / 1000, 0)}</p>
          <p className={a.cap}>
            Gilts in issue at market value – {qLabel(q.period)}
            {q.provisional ? " – provisional" : ""}
          </p>
        </div>
      </div>
      <ol className={z.wall}>
        {q.sectors.map((s) => {
          const per100 = (s.v / q.total) * 100;
          const cols: Column[] = own.flatMap((o) => {
            const hit = o.sectors.find((x) => x.id === s.id);
            return hit ? [{ id: o.period, label: qLabel(o.period).replace(" 20", " "), head: qLabel(o.period), v: hit.v / 1000, provisional: o.provisional }] : [];
          });
          return (
            <li key={s.id} className={z.tile}>
              <Glyph src={`/brand/plates/h-gilt-${s.id}.png`} size={120} label={HOLDER[s.id] ?? s.label} style={{ width: "100%" }} />
              <p className={z.name}>{HOLDER[s.id] ?? s.label}</p>
              <p className={z.per}>
                £{per100 >= 1 ? per100.toFixed(0) : per100.toFixed(2)}
                <span className={z.perOf}> of every £100</span>
              </p>
              <p className={a.cap}>{bn(s.v / 1000)} – {qLabel(q.period)}</p>
              <LabelledColumns columns={cols} format={(v) => v.toFixed(0)} label={`${HOLDER[s.id] ?? s.label} – gilt holdings each quarter, £ billion`} readoutLabel="£ billion" height={44} selected={q.period} onSelect={setPeriod} />
            </li>
          );
        })}
      </ol>
    </Study>
  );
}

/* ——— 12 · Trade map, alongside — who buys what (partner × product grid) ——— */

const SECTION_SHORT: Record<string, string> = {
  "0": "Food",
  "1": "Drink, tobacco",
  "2": "Raw materials",
  "3": "Fuels",
  "4": "Oils, fats",
  "5": "Chemicals",
  "6": "Materials",
  "7": "Machinery, vehicles",
  "8": "Other goods",
  "9": "Unspecified",
};

const gbpBn = (m: number) => (m >= 1000 ? `£${(m / 1000).toFixed(1)}bn` : `£${Math.round(m)}m`);

export function TradeMatrix({ data }: P) {
  const [flow, setFlow] = useState<"exports" | "imports">("exports");
  const m = data.tradeMatrix;
  if (!m) return <Study n="12" tab="Investment › Map (alongside)" title="Who buys what" register="dense" from="HMRC – OTS"><Missing what="Goods trade by partner and product" /></Study>;
  const rows = m.flows[flow];
  const sections = m.sections;
  const total = rows.reduce((t, r) => t + r.total, 0);
  return (
    <Study
      n="12"
      tab="Investment › Map (alongside the map)"
      title="Who buys what"
      register="dense"
      from={
        <>
          HMRC – Overseas trade statistics, goods by partner country and SITC section – calendar year {m.year} – £ million, current
          prices – top 20 partners by value. Replaces the compass: the trade network read as a two-way table – each row a partner,
          each column a kind of goods, tone the value in the seven map steps – in the shared ToneGrid, with the product specimens
          as the column key. The choropleth stays the place view; this is the &quot;what flows where&quot; view beside it.
        </>
      }
    >
      <Choice
        label="Flow"
        value={flow}
        options={[
          { value: "exports", label: "What Britain sells" },
          { value: "imports", label: "What Britain buys" },
        ]}
        onChange={setFlow}
      />
      <div className={a.figRow}>
        <div>
          <p className={a.fig}>{gbpBn(total)}</p>
          <p className={a.cap}>
            Goods {flow === "exports" ? "sold to" : "bought from"} these 20 partners – {m.year}
          </p>
        </div>
      </div>
      <ol className={z.specimens} aria-label="Kinds of goods">
        {sections.map((s) => (
          <li key={s.id}>
            <Glyph src={TRADE_PLATES[s.id as keyof typeof TRADE_PLATES]?.src ?? ""} size={56} label={s.label} style={{ width: "100%" }} />
            <span className={a.cap}>{SECTION_SHORT[s.id] ?? s.label}</span>
          </li>
        ))}
      </ol>
      <ToneGrid
        label={`Goods ${flow} by partner and kind of goods, ${m.year}`}
        rowLabel="Partner"
        rows={rows.map((r) => ({ key: r.code, label: r.label }))}
        cols={sections.map((s) => ({ key: s.id, label: s.label, short: SECTION_SHORT[s.id] ?? s.id }))}
        cell={(ri, ci) => {
          const v = rows[ri]?.cells[sections[ci]!.id];
          return v != null && v > 0 ? { v } : null;
        }}
        thresholds={[100, 500, 1000, 2500, 5000, 10000]}
        format={(v) => gbpBn(v)}
        cellFormat={(v) => (v >= 1000 ? (v / 1000).toFixed(1) : (v / 1000).toFixed(2))}
        printValues
        weight="stage"
        legendTitle={`Goods ${flow === "exports" ? "sold" : "bought"} – £ billion in cells`}
        describe={(ri, ci, c) => `${rows[ri]?.label} – ${sections[ci]?.label}: ${c ? gbpBn(c.v) : "none recorded"}`}
        trailing={{ head: "All goods", cell: (ri) => <span className={z.trail}>{gbpBn(rows[ri]!.total)}</span> }}
        readout={(ri, ci, c) =>
          c
            ? {
                head: `${rows[ri]?.label} – ${m.year}`,
                rows: [
                  { label: sections[ci]!.label, value: gbpBn(c.v) },
                  { label: "Share of this partner", value: `${((c.v / rows[ri]!.total) * 100).toFixed(1)}%` },
                ],
              }
            : null
        }
      />
    </Study>
  );
}
