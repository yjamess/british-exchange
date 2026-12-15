"use client";

/** Studies 01–06: Lost years, Pay parade, 100 people, Outside the workforce, The working week, Household shelf. */

import { useMemo, useState } from "react";
import { ToneGrid } from "@/brand/instrument/ToneGrid";
import { GlyphRows, type GlyphKey, type GlyphRow } from "@/brand/instrument/GlyphRows";
import { BASKET_TYPE_PLATES, WORK_PLATES } from "@/brand/Plate";
import { useWidth } from "@/brand/useWidth";
import type { AnatomyData, MonthV } from "./data";
import { apportion, Choice, gbp, Glyph, MONTHS, month, millions, Missing, PERSON, Study } from "./parts";
import a from "./anatomy.module.css";
import x from "./studiesA.module.css";

type P = { data: AnatomyData };

/* ——— 01 · Value of work — the lost years ——— */

type Below = { v: number; high: number; below: number; provisional: boolean };

function belowHigh(rows: MonthV[]): Map<string, Below> {
  const out = new Map<string, Below>();
  let high = -Infinity;
  for (const r of rows) {
    high = Math.max(high, r.v);
    out.set(r.m, { v: r.v, high, below: (1 - r.v / high) * 100, provisional: r.provisional });
  }
  return out;
}

function longestSpell(rows: MonthV[]): { from: string; to: string | null; months: number } | null {
  let high = -Infinity;
  let highM = "";
  let best: { from: string; to: string | null; months: number } | null = null;
  let openFrom: string | null = null;
  const idx = (m: string) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - 1;
  for (const r of rows) {
    if (r.v >= high) {
      if (openFrom) {
        const months = idx(r.m) - idx(openFrom);
        if (!best || months > best.months) best = { from: openFrom, to: r.m, months };
        openFrom = null;
      }
      high = r.v;
      highM = r.m;
    } else if (!openFrom) openFrom = highM;
  }
  if (openFrom) {
    const months = idx(rows.at(-1)!.m) - idx(openFrom);
    if (!best || months > best.months) best = { from: openFrom, to: null, months };
  }
  return best;
}

export function LostYears({ data }: P) {
  const rows = data.realPay;
  const map = useMemo(() => belowHigh(rows), [rows]);
  const spell = useMemo(() => (rows.length ? longestSpell(rows) : null), [rows]);
  if (!rows.length) return <Study n="01" tab="Wages › Value of work" title="The lost years" register="dense" from="ONS – A2FC"><Missing what="Real weekly pay" /></Study>;
  const y0 = Number(rows[0]!.m.slice(0, 4));
  const y1 = Number(rows.at(-1)!.m.slice(0, 4));
  const years = Array.from({ length: y1 - y0 + 1 }, (_, k) => String(y0 + k));
  const yrs = spell ? Math.floor(spell.months / 12) : 0;
  const mos = spell ? spell.months % 12 : 0;
  const last = rows.at(-1)!;
  const lastB = map.get(last.m)!;
  return (
    <Study
      n="01"
      tab="Wages › Value of work"
      title="The lost years"
      register="dense"
      from={
        <>
          ONS – Average weekly earnings, regular pay, real terms (A2FC) – Great Britain – £ a week, 2015 prices – monthly{" "}
          {month(rows[0]!.m)} – {month(last.m)}. Every month of the century in one calendar: the tone is how far real pay stood
          below its highest month so far, so the years of no real growth read as one dark block instead of a dip in a line.
          Paper = a new high. The running high is an Exchange calculation from the published series. Shared ToneGrid, no new
          instrument.
        </>
      }
    >
      <div className={a.figRow}>
        <div>
          <p className={a.fig}>
            {yrs} years{mos ? ` ${mos} months` : ""}
          </p>
          <p className={a.cap}>
            Longest stretch below an earlier high – {spell ? `${month(spell.from)} to ${spell.to ? month(spell.to) : "now"}` : ""}
          </p>
        </div>
        <div>
          <p className={a.figS}>{lastB.below < 0.05 ? "At a high" : `${lastB.below.toFixed(1)}% below`}</p>
          <p className={a.cap}>
            {month(last.m)} – {gbp(last.v)} a week{last.provisional ? " – provisional" : ""}
          </p>
        </div>
      </div>
      <ToneGrid
        label="Real weekly pay below its earlier high, by month"
        rowLabel="Year"
        rows={years.map((y) => ({ key: y, label: y }))}
        cols={MONTHS.map((m, k) => ({ key: String(k + 1).padStart(2, "0"), label: m, short: m.slice(0, 1) }))}
        cell={(r, c) => {
          const b = map.get(`${years[r]}-${String(c + 1).padStart(2, "0")}`);
          return b ? { v: b.below, provisional: b.provisional } : null;
        }}
        outside={(r, c) => {
          const m = `${years[r]}-${String(c + 1).padStart(2, "0")}`;
          return m < rows[0]!.m || m > last.m;
        }}
        thresholds={[0.25, 1, 2, 3.5, 5, 7]}
        format={(v) => `${v}%`}
        printValues={false}
        weight="compact"
        legendTitle="Below the highest month so far – %"
        describe={(r, c, cell) => `${MONTHS[c]} ${years[r]}: ${cell ? `${cell.v.toFixed(1)}% below the high` : "no figure"}`}
        keyExtra={[{ mark: "provisional", label: "Provisional" }]}
        readout={(r, c, cell) => {
          const b = map.get(`${years[r]}-${String(c + 1).padStart(2, "0")}`);
          if (!b || !cell) return null;
          return {
            head: `${MONTHS[c]} ${years[r]}`,
            rows: [
              { label: "Real pay", value: `${gbp(b.v)} a week` },
              { label: "Highest so far", value: `${gbp(b.high)} a week` },
              { label: "Below it", value: `${b.below.toFixed(1)}%` },
            ],
          };
        }}
      />
    </Study>
  );
}

/* ——— 03 · The British workforce — Britain in 100 people ——— */

const STATES = [
  { id: "work", label: "In work", glyph: "work" },
  { id: "unemployed", label: "Unemployed", glyph: "unemployed" },
  { id: "students", label: "Studying", glyph: "student" },
  { id: "long-term-sick", label: "Long-term sick", glyph: "longsick" },
  { id: "family-home", label: "Looking after family or home", glyph: "family" },
  { id: "retired", label: "Retired", glyph: "retired" },
  { id: "other", label: "Other reasons", glyph: "other" },
] as const;

function slice100(w: AnatomyData["workforce"][number]) {
  const r = w.reasons;
  const parts = [
    { id: "work", v: w.employed },
    { id: "unemployed", v: w.unemployed },
    { id: "students", v: r.students ?? 0 },
    { id: "long-term-sick", v: r["long-term-sick"] ?? 0 },
    { id: "family-home", v: r["family-home"] ?? 0 },
    { id: "retired", v: r.retired ?? 0 },
    { id: "other", v: (r.other ?? 0) + (r["temp-sick"] ?? 0) + (r.discouraged ?? 0) },
  ];
  return { parts, counts: apportion(parts, 100), total: parts.reduce((t, p) => t + p.v, 0) };
}

export function HundredPeople({ data }: P) {
  const years = data.workforce;
  const picks = useMemo(() => {
    const want = ["1993", "2000", "2008", "2013", "2020"];
    const out = years.filter((w) => want.includes(w.period.slice(0, 4)));
    const last = years.at(-1);
    if (last && !out.includes(last)) out.push(last);
    return out;
  }, [years]);
  const [period, setPeriod] = useState(picks.at(-1)?.period ?? "");
  const [ref, width] = useWidth<HTMLDivElement>(1100);
  const w = years.find((y) => y.period === period) ?? years.at(-1);
  if (!w) return <Study n="03" tab="Employment › The British workforce" title="Britain in 100 people" register="illustrated" from="ONS – LFS"><Missing what="Working-age population" /></Study>;
  const { counts } = slice100(w);
  const perRow = width < 640 ? 10 : 20;
  const size = Math.max(22, Math.min(64, Math.floor(width / perRow) - 4));
  const people = STATES.flatMap((st) => Array.from({ length: counts[st.id] ?? 0 }, (_, k) => ({ key: `${st.id}${k}`, st })));
  return (
    <Study
      n="03"
      tab="Employment › The British workforce"
      title="Britain in 100 people"
      register="illustrated"
      from={
        <>
          ONS – Labour Force Survey – UK – people aged 16 to 64, seasonally adjusted – three months centred on {month(w.period)}.
          Replaces the square stack with a population: every figure is one in a hundred people of working age, posed by what they
          do. Rounded to whole people by largest remainder (Exchange calculation); temporarily sick and discouraged join Other
          reasons, as on the live tab. Scrubbing years re-poses the crowd – shares, not the same people over time.
        </>
      }
    >
      <Choice label="Year" value={period} options={picks.map((p) => ({ value: p.period, label: p.period.slice(0, 4) }))} onChange={setPeriod} />
      <div ref={ref} className={x.crowd} style={{ gridTemplateColumns: `repeat(${perRow}, ${size}px)` }} role="img" aria-label={STATES.map((s) => `${counts[s.id]} ${s.label}`).join(", ")}>
        {people.map((p) => (
          <Glyph key={p.key} src={PERSON(p.st.glyph)} size={size} />
        ))}
      </div>
      <ol className={x.crowdKey}>
        {STATES.map((st) => (
          <li key={st.id}>
            <Glyph src={PERSON(st.glyph)} size={28} />
            <span className={a.figS}>{counts[st.id]}</span>
            <span className={a.cap}>{st.label}</span>
          </li>
        ))}
      </ol>
    </Study>
  );
}

/* ——— 04 · Outside the workforce — the people behind inactivity ——— */

const REASONS = [
  { id: "long-term-sick", label: "Long-term sick", glyph: "longsick" },
  { id: "students", label: "Studying", glyph: "student" },
  { id: "family-home", label: "Looking after family or home", glyph: "family" },
  { id: "retired", label: "Retired", glyph: "retired" },
  { id: "other", label: "Other reasons", glyph: "other" },
  { id: "temp-sick", label: "Temporarily sick", glyph: "tempsick" },
  { id: "discouraged", label: "Discouraged – believe no jobs", glyph: "discouraged" },
] as const;

export function OutsideWorkforce({ data }: P) {
  const years = data.workforce;
  const last = years.at(-1);
  const options = years.filter((w) => ["1993", "2000", "2008", "2019"].includes(w.period.slice(0, 4)));
  const [since, setSince] = useState(options[0]?.period ?? "");
  const then = years.find((w) => w.period === since);
  if (!last) return <Study n="04" tab="Employment › Outside the workforce" title="The people outside the workforce" register="illustrated" from="ONS – LFS"><Missing what="Inactivity by reason" /></Study>;
  const glyphs: GlyphKey[] = REASONS.map((r) => ({ id: r.id, label: r.label, src: PERSON(r.glyph) }));
  const sorted = [...REASONS].sort((p, q) => (last.reasons[q.id] ?? 0) - (last.reasons[p.id] ?? 0));
  const rows: GlyphRow[] = sorted.map((r) => {
    const now = last.reasons[r.id] ?? 0;
    const was = then?.reasons[r.id];
    const d = was != null ? now - was : null;
    return {
      key: r.id,
      label: r.label,
      counts: { [r.id]: now / 100 },
      value: `${millions(now)}`,
      detail: [
        { label: month(last.period), value: millions(now) },
        ...(was != null ? [{ label: month(since), value: millions(was) }] : []),
        ...(d != null ? [{ label: "Change", value: `${d >= 0 ? "+" : "−"}${millions(Math.abs(d))}` }] : []),
      ],
    };
  });
  const total = REASONS.reduce((t, r) => t + (last.reasons[r.id] ?? 0), 0);
  const totalThen = then ? REASONS.reduce((t, r) => t + (then.reasons[r.id] ?? 0), 0) : null;
  const lts = last.reasons["long-term-sick"] ?? 0;
  const ltsThen = then?.reasons["long-term-sick"];
  return (
    <Study
      n="04"
      tab="Employment › Outside the workforce"
      title="The people outside the workforce"
      register="illustrated"
      from={
        <>
          ONS – Labour Force Survey, economic inactivity by reason (INAC01) – UK – people aged 16 to 64, seasonally adjusted –
          three months centred on {month(last.period)}. Each figure is 100,000 people, posed by the reason they give; a row is read
          by counting, and the last figure is cut at the exact value. Shared GlyphRows with the new people plates.
        </>
      }
    >
      <div className={a.figRow}>
        <div>
          <p className={a.fig}>{millions(total)}</p>
          <p className={a.cap}>Outside the workforce – {month(last.period)}{totalThen != null ? ` – ${millions(totalThen)} in ${since.slice(0, 4)}` : ""}</p>
        </div>
        {ltsThen != null ? (
          <div>
            <p className={a.figS}>
              {lts >= ltsThen ? "+" : "−"}
              {millions(Math.abs(lts - ltsThen))}
            </p>
            <p className={a.cap}>Long-term sick since {since.slice(0, 4)}</p>
          </div>
        ) : null}
      </div>
      <Choice label="Compare with" value={since} options={options.map((o) => ({ value: o.period, label: o.period.slice(0, 4) }))} onChange={setSince} />
      <GlyphRows label="People aged 16 to 64 outside the workforce, by reason" rows={rows} glyphs={glyphs} unit="Each figure – 100,000 people" size={24} labels="name" />
    </Study>
  );
}

/* ——— 05 · The working week — time as a material ——— */

export function WorkingWeek({ data }: P) {
  const rows = data.hours.weekly;
  const finals = rows.filter((r) => !r.provisional);
  const [ref, width] = useWidth<HTMLDivElement>(1100);
  const first = rows[0];
  const last = rows.at(-1);
  const map = useMemo(() => new Map(rows.map((r) => [r.m, r])), [rows]);
  if (!first || !last) return <Study n="05" tab="Employment › The working week" title="A week of 168 hours" register="dense" from="ONS – LFS"><Missing what="Weekly hours" /></Study>;
  const y0 = Number(first.m.slice(0, 4));
  const y1 = Number(last.m.slice(0, 4));
  const years = Array.from({ length: y1 - y0 + 1 }, (_, k) => String(y0 + k));
  const low = finals.reduce((m, r) => (r.v < m.v ? r : m), finals[0] ?? last);
  const cols = 24;
  const gap = 2;
  const sq = Math.max(6, Math.floor((Math.min(width, 1100) - (cols - 1) * gap) / cols));
  const hourRow = (hours: number, compare: number) =>
    Array.from({ length: 168 }, (_, i) => {
      const fill = Math.max(0, Math.min(1, hours - i));
      const was = Math.max(0, Math.min(1, compare - i));
      return { fill, was };
    });
  const cells = hourRow(last.v, first.v);
  const rowsN = 7;
  return (
    <Study
      n="05"
      tab="Employment › The working week"
      title="A week of 168 hours"
      register="dense"
      from={
        <>
          ONS – Labour Force Survey, average actual weekly hours (YBUS) – UK – people in work, main and second jobs, seasonally
          adjusted – {month(first.m)} – {month(last.m)}. Two readings of time. Above: the week as its 168 hours, the average hours
          worked counted out in squares (a count, not a timetable – it does not say which hours). Below: every month since 1992 as
          a calendar in seven tones, so the long slow fall and the 2020 collapse are read as texture. Shared ToneGrid for the
          calendar; the four existing charts would stay underneath as evidence.
        </>
      }
    >
      <div className={a.figRow}>
        <div>
          <p className={a.fig}>{last.v.toFixed(1)} hours</p>
          <p className={a.cap}>
            Of the week&apos;s 168 – {month(last.m)}
            {last.provisional ? " – provisional" : ""} – {first.v.toFixed(1)} in {first.m.slice(0, 4)}
          </p>
        </div>
        <div>
          <p className={a.figS}>{low.v.toFixed(1)} hours</p>
          <p className={a.cap}>Lowest month – {month(low.m)}</p>
        </div>
      </div>
      <div ref={ref} className={x.week}>
        <svg viewBox={`0 0 ${cols * (sq + gap)} ${rowsN * (sq + gap)}`} width="100%" role="img" aria-label={`${last.v.toFixed(1)} of the week's 168 hours worked on average`}>
          <defs>
            <pattern id="wk-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="4" height="4" fill="var(--bo-paper)" />
              <line x1="0" y1="0" x2="0" y2="4" stroke="var(--bo-ink)" strokeWidth="1.2" />
            </pattern>
          </defs>
          {cells.map((c, i) => {
            const cx = (i % cols) * (sq + gap);
            const cy = Math.floor(i / cols) * (sq + gap);
            return (
              <g key={i}>
                <rect x={cx + 0.5} y={cy + 0.5} width={sq - 1} height={sq - 1} className={x.hour} />
                {c.was > c.fill ? <rect x={cx + c.fill * sq} y={cy} width={(c.was - c.fill) * sq} height={sq} fill="url(#wk-hatch)" /> : null}
                {c.fill > 0 ? <rect x={cx} y={cy} width={c.fill * sq} height={sq} className={x.sq} /> : null}
              </g>
            );
          })}
        </svg>
        <ul className={a.key}>
          <li><i data-print="solid" /> Hours worked – {last.m.slice(0, 4)}</li>
          <li><i data-print="hatch" /> Worked in {first.m.slice(0, 4)}, not now</li>
          <li><i data-print="paper" /> Rest of the week</li>
          <li className={a.unit}>One square – one hour</li>
        </ul>
      </div>
      <h3 className={a.title3}>Average weekly hours, month by month – {first.m.slice(0, 4)}–{last.m.slice(0, 4)}</h3>
      <ToneGrid
        label="Average actual weekly hours by month"
        rowLabel="Year"
        rows={years.map((y) => ({ key: y, label: y }))}
        cols={MONTHS.map((m, k) => ({ key: String(k + 1).padStart(2, "0"), label: m, short: m.slice(0, 1) }))}
        cell={(r, c) => {
          const v = map.get(`${years[r]}-${String(c + 1).padStart(2, "0")}`);
          return v ? { v: v.v, provisional: v.provisional } : null;
        }}
        outside={(r, c) => {
          const m = `${years[r]}-${String(c + 1).padStart(2, "0")}`;
          return m < first.m || m > last.m;
        }}
        thresholds={[30, 31, 31.5, 32, 32.5, 33]}
        format={(v) => `${v}`}
        printValues={false}
        weight="compact"
        legendTitle="Average actual weekly hours"
        describe={(r, c, cell) => `${MONTHS[c]} ${years[r]}: ${cell ? `${cell.v.toFixed(1)} hours` : "no figure"}`}
        keyExtra={[{ mark: "provisional", label: "Provisional" }]}
        readout={(r, c, cell) => (cell ? { head: `${MONTHS[c]} ${years[r]}`, rows: [{ label: "Average week", value: `${cell.v.toFixed(1)} hours` }] } : null)}
      />
    </Study>
  );
}

/* ——— 06 · The cost of living — the household shelf ——— */

const SHELF: Record<string, string> = {
  food: BASKET_TYPE_PLATES.veg.src,
  alcohol_tobacco: BASKET_TYPE_PLATES.pint.src,
  clothing: BASKET_TYPE_PLATES.textile.src,
  housing_fuel_power: BASKET_TYPE_PLATES.fuel.src,
  household_goods: BASKET_TYPE_PLATES.sofa.src,
  health: BASKET_TYPE_PLATES.toiletry.src,
  transport: BASKET_TYPE_PLATES.car.src,
  communication: WORK_PLATES.J.src,
  recreation: BASKET_TYPE_PLATES.blocks.src,
  education: BASKET_TYPE_PLATES.stationery.src,
  restaurants_hotels: BASKET_TYPE_PLATES.meal.src,
  miscellaneous: BASKET_TYPE_PLATES.salon.src,
  other_items: BASKET_TYPE_PLATES.ticket.src,
};

const GROUP_LABEL: Record<string, string> = {
  food: "Food and soft drinks",
  alcohol_tobacco: "Alcohol and tobacco",
  clothing: "Clothing and footwear",
  housing_fuel_power: "Housing, fuel and power",
  household_goods: "Furnishings and household goods",
  health: "Health",
  transport: "Transport",
  communication: "Communication",
  recreation: "Recreation and culture",
  education: "Education",
  restaurants_hotels: "Restaurants and hotels",
  miscellaneous: "Personal goods and services",
  other_items: "Other spending",
};

const FIFTHS = [
  { value: "all", label: "All households" },
  { value: "lowest", label: "Lowest fifth" },
  { value: "highest", label: "Highest fifth" },
] as const;

export function HouseholdShelf({ data }: P) {
  const [band, setBand] = useState<(typeof FIFTHS)[number]["value"]>("all");
  const hist = data.spendHistory;
  const first = hist[0];
  const last = hist.at(-1);
  const fifth = data.spendByFifth.find((f) => f.band === band);
  if (!first || !last || !fifth) return <Study n="06" tab="Household › The cost of living" title="The household shelf" register="illustrated" from="ONS – LCF"><Missing what="Family spending" /></Study>;
  const now = new Map(fifth.parts.map((p) => [p.id, p.v]));
  const items = Object.keys(SHELF)
    .map((id) => ({ id, v: now.get(id) ?? 0, was: first.groups[id], latest: last.groups[id] }))
    .sort((p, q) => q.v - p.v);
  const total = fifth.total ?? items.reduce((t, i) => t + i.v, 0);
  const yr = (p: string) => `${p.slice(0, 4)}–${String(Number(p.slice(2, 4)) + 1).padStart(2, "0")}`;
  return (
    <Study
      n="06"
      tab="Household › The cost of living"
      title="The household shelf"
      register="illustrated"
      from={
        <>
          ONS – Family spending in the UK, Living Costs and Food Survey – UK – average £ a week per household – financial year
          ending {Number(last.period.slice(0, 4)) + 1}; change since {yr(first.period)} in year to March 2025 prices (Workbook 1,
          Table 4.1). Each spending group is a specimen on a shelf: the plate says what it is, the price tag says what a week of
          it costs, largest first. The income-fifth choice swaps the tags (Table 3.1E, same year); the change line stays all
          households, the only group with a long run. One plate per group, from the basket and work sets.
        </>
      }
    >
      <div className={a.controls}>
        <Choice label="Households" value={band} options={[...FIFTHS]} onChange={setBand} />
      </div>
      <div className={a.figRow}>
        <div>
          <p className={a.fig}>{gbp(total, 2)}</p>
          <p className={a.cap}>A week – {FIFTHS.find((f) => f.value === band)?.label.toLowerCase()} – financial year ending {Number(last.period.slice(0, 4)) + 1}</p>
        </div>
      </div>
      <ol className={x.shelf}>
        {items.map((it) => {
          const d = it.was != null && it.latest != null ? it.latest - it.was : null;
          return (
            <li key={it.id} className={x.item}>
              <Glyph src={SHELF[it.id]!} size={96} label={GROUP_LABEL[it.id]} style={{ width: "100%", maskPosition: "center bottom" }} />
              <div className={x.tag}>
                <span className={x.tagName}>{GROUP_LABEL[it.id]}</span>
                <span className={x.tagFig}>{gbp(it.v, 2)}</span>
                <span className={x.tagSub}>{((it.v / total) * 100).toFixed(1)}% of the week</span>
                {d != null ? (
                  <span className={x.tagSub}>
                    {d >= 0 ? "+" : "−"}
                    {gbp(Math.abs(d), 2)} since {yr(first.period)}
                  </span>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </Study>
  );
}
