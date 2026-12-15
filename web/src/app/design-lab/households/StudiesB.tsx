"use client";

/** Studies 05–07 — a calendar of vows, household size by region, who lives alone. */

import { useMemo, useState } from "react";
import { ReadoutCard } from "@/brand/instrument/ReadoutCard";
import { band, equalBreaks, toneColor, TONE_DARK_FROM } from "@/brand/map/model";
import { Choice, Missing, Study } from "../economy-anatomy/parts";
import { PlaceSelect, ToneKey } from "../migration/parts";
import { ALONE_AGES, CENSUS_SIZES, type LabData, type VowYear } from "./data";
import { m, pc } from "./StudiesA";
import h from "./households.module.css";

type P = { data: LabData };

/* ——— 05 · A calendar of vows ——— */

type VowMeasure = "men" | "women" | "divorce";
const VOW: Record<VowMeasure, { label: string; title: string; unit: string; count: string; dp: number }> = {
  men: { label: "Marriage – men", title: "Men marrying per 1,000 unmarried men – opposite-sex marriages", unit: "per 1,000 unmarried men", count: "Marriages registered (opposite-sex)", dp: 0 },
  women: { label: "Marriage – women", title: "Women marrying per 1,000 unmarried women – opposite-sex marriages", unit: "per 1,000 unmarried women", count: "Marriages registered (opposite-sex)", dp: 0 },
  divorce: { label: "Divorce", title: "Divorces per 1,000 married people – all couples", unit: "per 1,000 married people", count: "Divorces granted", dp: 1 },
};
const MARRIAGE_UNPUBLISHED = new Set(["2024", "2025"]);

export function VowCalendar({ data }: P) {
  const [measure, setMeasure] = useState<VowMeasure>("men");
  const [hover, setHover] = useState<string | null>(null);
  const series: Record<string, VowYear> = measure === "men" ? data.vows.marriageMen : measure === "women" ? data.vows.marriageWomen : data.vows.divorce;
  const years = Object.keys(series).sort();
  const t = useMemo(() => equalBreaks(Object.values(series).map((x) => x.v)), [series]);
  const fmt = (v: number) => v.toLocaleString("en-GB", { minimumFractionDigits: VOW[measure].dp, maximumFractionDigits: VOW[measure].dp });
  const from = (
    <>
      ONS – Marriages in England and Wales 2023 (Tables 1a, 10a) and Divorces and dissolutions 2024 and 2025 (Table 1) – England and Wales –
      marriage rates 1862–2023, divorce rates 1971–2025. A calendar: decades down, the year within the decade along; one cell per published year, in stepped tones (equal steps of the series&apos; own range).
      Rates only, each with its own denominator (unmarried men or women; married people), so a long record stays fair as the population grows. Counts sit in the readout.
      2024–25 marriages are not published yet: slashed cells, never blank paper. Divorce rates from 2025 use people aged 18 and over (ONS change).
    </>
  );
  if (!years.length) return <Study n="07" tab="Partnerships" title="A calendar of vows" register="dense" from={from}><Missing what="Marriage and divorce rates" /></Study>;
  const first = Number(years[0]);
  const last = measure === "divorce" ? Number(years.at(-1)) : 2025;
  const decades: number[] = [];
  for (let d = Math.floor(first / 10) * 10; d <= last; d += 10) decades.push(d);
  const hv = hover ? series[hover] : null;
  return (
    <Study n="07" tab="Partnerships" title="A calendar of vows" register="dense" from={from}>
      <div className={h.controls}>
        <Choice label="Measure" value={measure} options={(Object.keys(VOW) as VowMeasure[]).map((k) => ({ value: k, label: VOW[k].label }))} onChange={(v) => { setMeasure(v); setHover(null); }} />
      </div>
      <p className={h.panelTitle}>{VOW[measure].title} – England and Wales – {years[0]} to {years.at(-1)}</p>
      <div className={h.cal} role="table" aria-label={VOW[measure].title} onMouseLeave={() => setHover(null)}>
        <span />
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className={h.calHead}>{i}</span>
        ))}
        {decades.map((d) => (
          <Decade key={d} d={d} series={series} t={t} fmt={fmt} hover={hover} setHover={setHover} last={last} gap={measure !== "divorce" ? MARRIAGE_UNPUBLISHED : null} />
        ))}
      </div>
      <ToneKey thresholds={t} format={fmt} title={VOW[measure].unit} />
      <div className={h.readoutSlot} aria-live="polite">
        {hover ? (
          <ReadoutCard
            placement="inline"
            head={`${hover} – England and Wales`}
            rows={
              hv
                ? [
                    { label: "Rate", value: `${fmt(hv.v)} ${VOW[measure].unit}` },
                    { label: VOW[measure].count, value: hv.count != null ? Math.round(hv.count).toLocaleString("en-GB") : "Not published for this year" },
                    ...(hv.note ? [{ label: "Note", value: hv.note }] : []),
                  ]
                : [{ label: "Rate", value: "Not yet published" }]
            }
          />
        ) : null}
      </div>
    </Study>
  );
}

function Decade({ d, series, t, fmt, hover, setHover, last, gap }: { d: number; series: Record<string, VowYear>; t: number[]; fmt: (v: number) => string; hover: string | null; setHover: (y: string | null) => void; last: number; gap: Set<string> | null }) {
  return (
    <>
      <span className={h.calRow}>{d}s</span>
      {Array.from({ length: 10 }, (_, i) => {
        const y = String(d + i);
        const x = series[y];
        if (!x) {
          if (gap?.has(y) && d + i <= last) return <span key={y} className={h.calGap} title={`${y}: not yet published`} onMouseEnter={() => setHover(y)} />;
          return <span key={y} className={h.calNone} />;
        }
        const b = band(x.v, t) ?? 0;
        return (
          <span
            key={y}
            role="cell"
            className={h.calCell}
            data-dark={b >= TONE_DARK_FROM || undefined}
            data-on={hover === y || undefined}
            style={{ background: toneColor(b) }}
            onMouseEnter={() => setHover(y)}
            aria-label={`${y}: ${fmt(x.v)}`}
          >
            {fmt(x.v)}
          </span>
        );
      })}
    </>
  );
}

/* ——— 06 · Household size, region by region ——— */

const TILES: { code: string; short: string; col: number; row: number }[] = [
  { code: "S92000003", short: "Scotland", col: 1, row: 0 },
  { code: "N92000002", short: "N. Ireland", col: 0, row: 1 },
  { code: "E12000001", short: "North East", col: 2, row: 1 },
  { code: "E12000002", short: "North West", col: 1, row: 2 },
  { code: "E12000003", short: "Yorks & Humber", col: 2, row: 2 },
  { code: "W92000004", short: "Wales", col: 0, row: 3 },
  { code: "E12000005", short: "West Midlands", col: 1, row: 3 },
  { code: "E12000004", short: "East Midlands", col: 2, row: 3 },
  { code: "E12000006", short: "East", col: 3, row: 3 },
  { code: "E12000009", short: "South West", col: 1, row: 4 },
  { code: "E12000008", short: "South East", col: 2, row: 4 },
  { code: "E12000007", short: "London", col: 3, row: 4 },
];
const SIZE_SHORT = ["1", "2", "3", "4", "5", "6", "7", "8+"];

export function RegionSizes({ data }: P) {
  const regions = data.regions;
  const ref = regions.find((r) => r.code === "K04000001");
  const [size, setSize] = useState(0);
  const [hover, setHover] = useState<string | null>(null);
  const share = (r: (typeof regions)[number], i: number) => (r.sizes[i]! / r.total) * 100;
  const max = Math.max(...regions.flatMap((r) => r.sizes.map((_, i) => share(r, i))), 1);
  const from = (
    <>
      ONS – Census 2021 household size (TS017) – English regions and Wales, Census Day 21 March 2021; NRS – Scotland&apos;s Census 2022 (UV406, summed from output areas) – 20 March 2022.
      A tile map of small column charts: each tile is that place&apos;s households by number of residents (share of its own households), on one shared scale; the dashed tick on every column is England and Wales.
      Pick a size and every tile prints its share. Northern Ireland published sizes only as an average in the Exchange&apos;s current load, so its tile stays open rather than borrowing another nation&apos;s figure.
      The two censuses are a year apart; Scotland says 2022 on its tile.
    </>
  );
  if (!ref || regions.length < 3) return <Study n="02" tab="Map" title="How many behind each door, place by place" register="dense" from={from}><Missing what="Census household size" /></Study>;
  const cols = 4;
  const hr = hover ? regions.find((r) => r.code === hover) : null;
  return (
    <Study n="02" tab="Map" title="How many behind each door, place by place" register="dense" from={from}>
      <div className={h.controls}>
        <Choice label="Residents in the household" value={String(size)} options={SIZE_SHORT.map((s, i) => ({ value: String(i), label: s }))} onChange={(v) => setSize(Number(v))} />
      </div>
      <p className={h.panelTitle}>Households with {SIZE_SHORT[size] === "8+" ? "eight or more residents" : `${SIZE_SHORT[size]} resident${size ? "s" : ""}`} – share of each place&apos;s households – England and Wales {ref ? pc(share(ref, size)) : ""}</p>
      <div className={h.tileMap} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }} onMouseLeave={() => setHover(null)}>
        {TILES.map((tile) => {
          const r = regions.find((x) => x.code === tile.code);
          const pos = { gridColumn: tile.col + 1, gridRow: tile.row + 1 };
          if (!r) return <div key={tile.code} className={h.rtileEmpty} style={pos}>{tile.short} – no size bands</div>;
          return (
            <div key={tile.code} className={h.rtile} style={pos} data-on={hover === tile.code || undefined} onMouseEnter={() => setHover(tile.code)}>
              <div className={h.rtileHead}>
                <span>{tile.short}{r.census !== "2021" ? <em> – {r.census}</em> : null}</span>
                <span>{pc(share(r, size))}</span>
              </div>
              <Mini r={r} ref0={ref} max={max} size={size} setSize={setSize} />
            </div>
          );
        })}
      </div>
      <ul className={h.mirrorKey}>
        <li><i className={`${h.sw} ${h.solid}`} />The place – share of its households</li>
        <li><i className={h.refSw} />England and Wales</li>
      </ul>
      <div className={h.readoutSlot} aria-live="polite">
        {hr ? (
          <ReadoutCard
            placement="inline"
            head={`${hr.name} – Census ${hr.census}`}
            rows={[
              { label: `${SIZE_SHORT[size]} resident${size ? "s" : ""}`, value: `${pc(share(hr, size))} – ${Math.round(hr.sizes[size]!).toLocaleString("en-GB")} households` },
              { label: "England and Wales", value: pc(share(ref, size)) },
              { label: "All households", value: Math.round(hr.total).toLocaleString("en-GB") },
            ]}
          />
        ) : null}
      </div>
    </Study>
  );
}

function Mini({ r, ref0, max, size, setSize }: { r: { sizes: number[]; total: number }; ref0: { sizes: number[]; total: number }; max: number; size: number; setSize: (i: number) => void }) {
  const W = 160;
  const H = 64;
  const top = 4;
  const pitch = W / CENSUS_SIZES.length;
  const cw = pitch - 4;
  const y = (v: number) => top + H - (v / max) * H;
  return (
    <svg className={h.mini} viewBox={`0 0 ${W} ${H + top + 12}`} role="img" aria-label="Households by number of residents">
      {r.sizes.map((v, i) => {
        const s = (v / r.total) * 100;
        const rs = (ref0.sizes[i]! / ref0.total) * 100;
        const x = i * pitch + 2;
        return (
          <g key={i} onMouseEnter={() => setSize(i)} style={{ cursor: "pointer" }}>
            <rect x={i * pitch} y={top} width={pitch} height={H} fill="transparent" />
            <rect className={h.miniCol} x={x} y={y(s)} width={cw} height={Math.max(0.5, top + H - y(s))} style={i === size ? undefined : { fill: "var(--bo-tone-3)" }} />
            <line className={h.miniRef} x1={x - 1} x2={x + cw + 1} y1={y(rs)} y2={y(rs)} />
            <text className={h.miniLab} x={x + cw / 2} y={top + H + 10} textAnchor="middle">{SIZE_SHORT[i]}</text>
          </g>
        );
      })}
      <line className={h.miniBase} x1={0} x2={W} y1={top + H} y2={top + H} />
    </svg>
  );
}

/* ——— 07 · Who lives alone ——— */

const AGE_LABEL: Record<string, string> = { "16-24": "16–24", "25-44": "25–44", "45-64": "45–64", "65-74": "65–74", "75+": "75+" };

export function AloneMirror({ data }: P) {
  const a = data.alone;
  const [from_, setFrom] = useState(a.years[0] ?? "");
  const [to, setTo] = useState(a.years.at(-1) ?? "");
  const max = Math.max(1, ...ALONE_AGES.flatMap((age) => ["female", "male"].flatMap((s) => [a.cells[s]?.[age]?.[from_] ?? 0, a.cells[s]?.[age]?.[to] ?? 0])));
  const w = (v: number) => (v / max) * 78; // leave room for the figure beyond the bar
  const totTo = a.cells.all?.["16+"]?.[to];
  const totFrom = a.cells.all?.["16+"]?.[from_];
  const from = (
    <>
      ONS – Families and households (Table 6) – United Kingdom – people aged 16 and over living alone – 1996 to 2025 – LFS estimate.
      A mirrored ledger: women to the left, men to the right, one row per age band; the bar is the later year, the dashed rule where the earlier year stood.
      Counts of people, not shares: the published table has no matching population by age, so this study never turns them into rates. The 16+ totals sit under the rows.
    </>
  );
  if (!a.years.length) return <Study n="05" tab="Living arrangements" title="Who lives alone" register="quiet" from={from}><Missing what="Living alone" /></Study>;
  const opts = [...a.years].reverse().map((y) => ({ value: y, label: y }));
  return (
    <Study n="05" tab="Living arrangements" title="Who lives alone" register="quiet" from={from}>
      <div className={h.controls}>
        <PlaceSelect label="From" value={from_} options={opts} onChange={setFrom} />
        <PlaceSelect label="To" value={to} options={opts} onChange={setTo} />
      </div>
      <p className={h.panelTitle}>People living alone – by age – United Kingdom – {to}, with {from_} marked – people, LFS estimate</p>
      <div className={h.mirror}>
        <span className={h.mirrorHead}>Women</span>
        <span className={h.mirrorHead} style={{ textAlign: "center" }}>Age</span>
        <span className={h.mirrorHead}>Men</span>
        {[...ALONE_AGES].reverse().map((age) => (
          <Row key={age} age={age} f={a.cells.female?.[age]} mm={a.cells.male?.[age]} from_={from_} to={to} w={w} />
        ))}
      </div>
      <ul className={h.mirrorKey}>
        <li><i className={`${h.sw} ${h.solid}`} />{to}</li>
        <li><i className={h.thenSw} />{from_}</li>
        {totTo != null ? <li>All aged 16+ living alone: <b>&nbsp;{m(totTo, 2)}</b>{totFrom != null ? <>&nbsp;in {to}, {m(totFrom, 2)} in {from_}</> : null}</li> : null}
      </ul>
    </Study>
  );
}

function Row({ age, f, mm, from_, to, w }: { age: string; f?: Record<string, number>; mm?: Record<string, number>; from_: string; to: string; w: (v: number) => number }) {
  const side = (rec: Record<string, number> | undefined, s: "left" | "right") => {
    const now = rec?.[to];
    const then = rec?.[from_];
    const edge = s === "left" ? "right" : "left";
    return (
      <div className={h.bar} data-side={s} aria-label={`${s === "left" ? "Women" : "Men"} aged ${AGE_LABEL[age]}: ${now != null ? m(now, 2) : "no estimate"} in ${to}`}>
        {now != null ? <span className={h.barFill} style={{ width: `${w(now)}%` }} /> : null}
        {then != null ? <span className={h.barThen} data-inside={(now != null && then < now) || undefined} style={{ [edge]: `${w(then)}%` }} /> : null}
        {now != null ? <span className={h.barFig} style={{ [edge]: `calc(${Math.max(w(now), then != null ? w(then) : 0)}% + 6px)` }}>{m(now, 2)}</span> : null}
      </div>
    );
  };
  return (
    <>
      {side(f, "left")}
      <span className={h.mirrorAge}>{AGE_LABEL[age]}</span>
      {side(mm, "right")}
    </>
  );
}
