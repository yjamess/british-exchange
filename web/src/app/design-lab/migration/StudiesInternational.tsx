"use client";

/** Studies 08–11 — International ledger, age × period, three counts, earlier records (survey to 2019). */

import { useEffect, useMemo, useRef, useState } from "react";
import { LabelledColumns } from "@/brand/instrument/LabelledColumns";
import { TimeChart, type ChartSeries } from "@/brand/instrument/TimeChart";
import { useWidth } from "@/brand/useWidth";
import { Choice, Missing, Study } from "../economy-anatomy/parts";
import type { LabData } from "./data";
import { k, pct, people, PlaceSelect, signed, signedK, SignedGrid } from "./parts";
import m from "./migration.module.css";

type P = { data: LabData };

const GROUP: Record<string, string> = {
  british: "British",
  eu_plus_visa: "EU+ visa holders",
  eu_settled: "EU settled status",
  non_eu_plus: "Non-EU+",
  all: "All nationalities",
};
const groupLabel = (g: string) => GROUP[g] ?? g;

/* ——— 08 · Mirrored ledger: play-through, nationality bands, net line ——— */

const NAT_BANDS: { id: string; label: string; tone: string }[] = [
  { id: "british", label: "British", tone: "var(--bo-tone-6)" },
  { id: "eu_plus", label: "EU+", tone: "var(--bo-tone-4)" },
  { id: "non_eu_plus", label: "Non-EU+", tone: "var(--bo-tone-2)" },
];

export function MirroredLedger({ data }: P) {
  const rows = data.ledger;
  const [ref, w] = useWidth<HTMLDivElement>(900);
  const [sel, setSel] = useState<number | null>(null);
  const [split, setSplit] = useState<"all" | "nat">("all");
  const [head, setHead] = useState<number | null>(null); // play head: columns after it are not printed yet
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);
  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setHead(null);
  };
  const play = () => {
    if (timer.current) return stop();
    let i = 0;
    setHead(0);
    setSel(0);
    timer.current = setInterval(() => {
      i += 1;
      if (i >= rows.length) {
        if (timer.current) clearInterval(timer.current);
        timer.current = null;
        setHead(null);
        return;
      }
      setHead(i);
      setSel(i);
    }, 900);
  };
  const from = (
    <>
      ONS – Long-term international migration, provisional (Table 1 by nationality; Table 2 intervals) – United Kingdom – year ending June,
      one column per year so no person is counted twice – persons. Immigration rises above the line, emigration hangs below it, and the net
      squares, joined by a line, sit between: what is left of the column above once the one below is taken away. By nationality splits each
      column into British (nearest the line), EU+ and Non-EU+ in three ink tones; groups are rounded separately, so a column can differ from
      the all-nationalities total by a thousand or so. Play prints the record a year at a time and the figures follow. Hairlines = published
      90% intervals (year ending June 2022 on). Hatched = provisional.
    </>
  );
  if (!rows.length) return <Study n="08" tab="International" title="In, out, and what is left" register="quiet" from={from}><Missing what="Long-term international migration" /></Study>;
  const at = sel ?? rows.length - 1;
  const pick = rows[at]!;
  const shown = (i: number) => head == null || i <= head;
  const L = 8;
  const R = 8;
  const top = 22;
  const H = 170;
  const max = Math.max(...rows.flatMap((r) => [r.imm, r.emi, r.interval?.imm[1] ?? 0, r.interval?.emi[1] ?? 0]));
  const sc = H / max;
  const y0 = top + H;
  const pitch = (w - L - R) / rows.length;
  const bw = Math.min(44, pitch * 0.62);
  const total = top + H * 2 + 44;
  const cx = (i: number) => L + pitch * (i + 0.5);
  const netY = (r: (typeof rows)[number]) => y0 - r.net * sc;
  const line = rows
    .map((r, i) => (shown(i) ? `${i === 0 || !shown(i - 1) ? "M" : "L"}${cx(i).toFixed(1)},${netY(r).toFixed(1)}` : ""))
    .join("");
  const nat = split === "nat" && pick.groups;
  return (
    <Study n="08" tab="International" title="In, out, and what is left" register="quiet" from={from}>
      <div className={m.controls}>
        <Choice
          label="Columns"
          value={split}
          options={[
            { value: "all", label: "All nationalities" },
            { value: "nat", label: "By nationality" },
          ]}
          onChange={setSplit}
        />
        <div className={m.playRow}>
          <button type="button" className={m.play} aria-pressed={head != null} onClick={play}>
            {head != null ? "Stop" : "Play the years"}
          </button>
        </div>
      </div>
      <div className={m.figs}>
        <div>
          <p className={m.figN}>{people(pick.imm)}</p>
          <p className={m.figL}>Came – {pick.period}{pick.provisional ? " – provisional" : ""}</p>
        </div>
        <div>
          <p className={m.figN}>{people(pick.emi)}</p>
          <p className={m.figL}>Left</p>
        </div>
        <div>
          <p className={m.figN}>{signed(pick.net)}</p>
          <p className={m.figL}>Net{pick.interval ? ` – 90% interval ${k(pick.interval.net[0])} to ${k(pick.interval.net[1])}` : ""}</p>
        </div>
        {nat ? (
          <div className={m.natNets}>
            {NAT_BANDS.map((g) => (
              <p key={g.id}>
                <i style={{ background: g.tone }} />
                <span>{g.label} net</span>
                <b>{signed(pick.groups!.net[g.id] ?? 0)}</b>
              </p>
            ))}
          </div>
        ) : null}
      </div>
      <div ref={ref}>
        <svg className={m.ledgerSvg} width={w} height={total} role="img" aria-label="Immigration above the line, emigration below, net line between, year ending June">
          <defs>
            <pattern id="mig-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="4" height="4" fill="var(--bo-paper)" />
              <line x1="0" y1="0" x2="0" y2="4" stroke="var(--bo-ink)" strokeWidth="1.2" />
            </pattern>
            <pattern id="mig-hatch-over" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="4" stroke="var(--bo-paper)" strokeWidth="1.4" />
            </pattern>
          </defs>
          {rows.map((r, i) => {
            const x = cx(i) - bw / 2;
            const on = at === i;
            const hi = r.imm * sc;
            const ho = r.emi * sc;
            const vis = shown(i);
            const bands = split === "nat" && r.groups;
            return (
              <g key={r.period}>
                <rect className={m.ledgerHit} data-on={on || undefined} x={cx(i) - pitch / 2} y={0} width={pitch} height={total} onClick={() => { stop(); setSel(i); }}>
                  <title>{`${r.period}: ${people(r.imm)} came, ${people(r.emi)} left, net ${signed(r.net)}`}</title>
                </rect>
                {vis ? (
                  <g key={`${split}-${head != null}`} style={{ pointerEvents: "none" }}>
                    {bands ? (
                      (() => {
                        let up = y0;
                        let down = y0;
                        return NAT_BANDS.map((g, gi) => {
                          const a = (r.groups!.imm[g.id] ?? 0) * sc;
                          const b = (r.groups!.emi[g.id] ?? 0) * sc;
                          up -= a;
                          const yDown = down;
                          down += b;
                          return (
                            <g key={g.id}>
                              <rect className={`${m.grow} ${m.growUp}`} x={x} y={up} width={bw} height={a} fill={g.tone} stroke="var(--bo-paper)" strokeWidth={0.75} style={{ animationDelay: `${gi * 60}ms` }} />
                              <rect className={`${m.grow} ${m.growDown}`} x={x} y={yDown} width={bw} height={b} fill={g.tone} stroke="var(--bo-paper)" strokeWidth={0.75} style={{ animationDelay: `${gi * 60 + 120}ms` }} />
                            </g>
                          );
                        });
                      })()
                    ) : (
                      <>
                        <rect className={`${m.colIn} ${m.grow} ${m.growUp}`} data-provisional={r.provisional || undefined} x={x} y={y0 - hi} width={bw} height={hi} style={{ animationDelay: head == null ? `${i * 40}ms` : "0ms" }} />
                        <rect className={`${m.colOut} ${m.grow} ${m.growDown}`} data-provisional={r.provisional || undefined} x={x} y={y0} width={bw} height={ho} style={{ animationDelay: head == null ? `${i * 40 + 200}ms` : "120ms" }} />
                      </>
                    )}
                    {bands && r.provisional ? (
                      <>
                        <rect x={x} y={y0 - hi} width={bw} height={hi} fill="url(#mig-hatch-over)" />
                        <rect x={x} y={y0} width={bw} height={ho} fill="url(#mig-hatch-over)" />
                      </>
                    ) : null}
                    {r.interval ? (
                      <>
                        <line className={m.whisker} x1={cx(i) + bw / 2 + 3} x2={cx(i) + bw / 2 + 3} y1={y0 - r.interval.imm[1] * sc} y2={y0 - r.interval.imm[0] * sc} />
                        <line className={m.whisker} x1={cx(i) + bw / 2 + 3} x2={cx(i) + bw / 2 + 3} y1={y0 + r.interval.emi[0] * sc} y2={y0 + r.interval.emi[1] * sc} />
                      </>
                    ) : null}
                    <text className={m.ledgerFig} x={cx(i)} y={y0 - hi - 6} textAnchor="middle">{k(r.imm)}</text>
                    <text className={m.ledgerFig} x={cx(i)} y={y0 + ho + 14} textAnchor="middle">{k(r.emi)}</text>
                  </g>
                ) : null}
                <text className={m.ledgerLabel} x={cx(i)} y={total - 6} textAnchor="middle" fontWeight={on ? 700 : 500}>
                  {String(r.year).slice(2)}
                </text>
              </g>
            );
          })}
          <path className={m.netLine} d={line} />
          {rows.map((r, i) =>
            shown(i) ? <rect key={`n${r.period}`} className={m.netMark} x={cx(i) - 5} y={netY(r) - 5} width={10} height={10} style={{ pointerEvents: "none" }} /> : null,
          )}
          <line className={m.netRule} x1={L} x2={w - R} y1={y0 + 0.5} y2={y0 + 0.5} />
          <text className={m.ledgerLabel} x={L} y={12}>CAME ↑</text>
          <text className={m.ledgerLabel} x={L} y={total - 20}>LEFT ↓</text>
        </svg>
      </div>
      <ul className={m.sKey}>
        {split === "nat"
          ? NAT_BANDS.map((g) => (
              <li key={g.id}>
                <i style={{ background: g.tone }} />
                {g.label}
              </li>
            ))
          : (
            <>
              <li><i style={{ background: "var(--bo-ink)" }} />Came</li>
              <li><i style={{ background: "var(--bo-paper)", outline: "1px solid var(--bo-ink)" }} />Left</li>
            </>
          )}
        <li><i className={m.keyNet} />Net</li>
        <li><i className={m.keyHatch} />Provisional</li>
      </ul>
    </Study>
  );
}

/* ——— 09 · Age × period ——— */

const LTIM_T = [2500, 10000, 25000, 50000, 100000, 150000];

export function AgeByPeriod({ data }: P) {
  const la = data.ltimAge;
  const groups = Object.keys(la.cells);
  const [group, setGroup] = useState(groups.includes("non_eu_plus") ? "non_eu_plus" : (groups[0] ?? ""));
  const [flow, setFlow] = useState<"net" | "immigration" | "emigration">("net");
  const grid = la.cells[group]?.[flow];
  const from = (
    <>
      ONS – Long-term international migration by age and sex (Tables 7a–7d) – United Kingdom – every published year ending, latest vintage
      of each (revised over provisional) – persons, all sexes. Age bands down, years along: which ages a nationality group brings and which it
      takes away. Signed grid: gains step in ink, losses in Tangerine (owner exception for signed grids, identity › Grids); immigration and
      emigration alone print in ink tones only.
      Dotted underline = provisional. From the owner&apos;s age × period reference; the years are too few for cohort diagonals.
    </>
  );
  if (!grid) return <Study n="09" tab="International" title="Which ages come and go" register="dense" from={from}><Missing what="Migration by age" /></Study>;
  return (
    <Study n="09" tab="International" title="Which ages come and go" register="dense" from={from}>
      <div className={m.controls}>
        <Choice label="Nationality" value={group} options={groups.map((g) => ({ value: g, label: groupLabel(g) }))} onChange={setGroup} />
        <Choice
          label="Flow"
          value={flow}
          options={[
            { value: "net", label: "Net" },
            { value: "immigration", label: "Immigration" },
            { value: "emigration", label: "Emigration" },
          ]}
          onChange={setFlow}
        />
      </div>
      <SignedGrid
        label={`${groupLabel(group)} – ${flow} by age band and year`}
        rows={la.ages.map((a) => ({ key: a.id, label: a.label }))}
        cols={la.periods.map((p) => ({ key: p.id, label: p.label }))}
        value={(r, c) => grid[r]?.[c] ?? null}
        thresholds={LTIM_T}
        format={flow === "net" ? signedK : k}
        unsigned={flow !== "net"}
        provisional={(c) => la.provisional[group]?.[c] ?? la.periods[c]!.provisional}
        describe={(r, c, v) => ({
          head: `${groupLabel(group)} – aged ${la.ages[r]!.label} – ${la.periods[c]!.id}${(la.provisional[group]?.[c] ?? la.periods[c]!.provisional) ? " (provisional)" : ""}`,
          rows: [{ label: flow === "net" ? "Net migration" : flow === "immigration" ? "Immigration" : "Emigration", value: v == null ? "No figure" : `${flow === "net" ? signed(v) : people(v)} people` }],
        })}
      />
    </Study>
  );
}

/* ——— 10 · Three counts ——— */

const ROUTE: Record<string, string> = { work: "Work", study: "Study", family: "Family", visitor: "Visitor", other: "Other" };

export function ThreeCounts({ data }: P) {
  const list = data.counts;
  const first = list.find((c) => c.iso3 === "IND" && c.group === "non_eu_plus") ?? list[0];
  const [key, setKey] = useState(first?.key ?? "");
  const c = list.find((x) => x.key === key);
  const options = useMemo(
    () => list.map((x) => ({ value: x.key, label: x.nationality, group: groupLabel(x.group) })).sort((a, b) => a.group.localeCompare(b.group) || a.label.localeCompare(b.label)),
    [list],
  );
  const from = (
    <>
      Three different counts for one nationality, each with its own measure, unit, period and scale — never on one axis, never added.
      (1) ONS – LTIM top-ten nationalities (Tables 3a–3f) – people who came to stay a year or more – year ending June. (2) Home Office –
      entry clearance visas granted (Vis_D02) – grants, not people; one person can hold several, and visitor visas are mostly short trips –
      year ending September. (3) ONS – Census 2021 country of birth (TS012) – residents of England and Wales born in that country, on Census Day.
      Nationality is not the same as country of birth; the rows match on country name only (the crosswalk), and each one says so in its unit.
    </>
  );
  if (!c) return <Study n="10" tab="Nationalities" title="Three counts, never one" register="quiet" from={from}><Missing what="Nationality counts" /></Study>;
  const imm = c.ltim.filter((l) => l.flow === "immigration");
  const emi = c.ltim.filter((l) => l.flow === "emigration");
  const lastEmi = emi.at(-1);
  const routes = [...c.visas].sort((a, b) => b.v - a.v);
  const visaTotal = c.visaSeries.at(-1);
  return (
    <Study n="10" tab="Nationalities" title="Three counts, never one" register="quiet" from={from}>
      <PlaceSelect label="Nationality" value={key} options={options} onChange={setKey} />
      <div className={m.countRows}>
        <section className={m.countRow}>
          <div className={m.countHead}>
            <span className={m.countMeasure}>Came to live here</span>
            <p className={m.countNote}>
              {c.nationality} nationals – people – ONS estimate – year ending June – {groupLabel(c.group)} top ten
            </p>
            {lastEmi ? <p className={m.countNote}>Left in {lastEmi.period}: {people(lastEmi.v)}</p> : <p className={m.countNote}>Not in the emigration top ten</p>}
          </div>
          {imm.length ? (
            <LabelledColumns
              columns={imm.map((l) => ({ id: l.period, label: l.period.replace("YE ", ""), v: l.v, provisional: l.provisional }))}
              format={k}
              label={`${c.nationality} immigration by year`}
              readoutLabel="People"
              height={120}
            />
          ) : (
            <p className={m.countNone}>Not in the immigration top ten for this group.</p>
          )}
        </section>
        <section className={m.countRow}>
          <div className={m.countHead}>
            <span className={m.countMeasure}>Visas granted</span>
            <p className={m.countNote}>Nationality {c.country} – grants, not people – Home Office – year ending September</p>
            {visaTotal ? <p className={m.countNote}>{c.visaPeriod}: {people(visaTotal.v)} grants</p> : null}
          </div>
          {c.visaSeries.length ? (
            <div>
              <LabelledColumns
                columns={c.visaSeries.map((v) => ({ id: v.label, label: v.label.slice(2), v: v.v }))}
                format={k}
                label={`Visas granted to ${c.country} nationals by year`}
                readoutLabel="Grants"
                height={120}
              />
              {routes.length ? (
                <ul className={m.routes}>
                  {routes.map((r) => (
                    <li key={r.route}>
                      {ROUTE[r.route] ?? r.route} <b>{k(r.v)}</b>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : (
            <p className={m.countNone}>The Home Office does not publish visas for this nationality.</p>
          )}
        </section>
        <section className={m.countRow}>
          <div className={m.countHead}>
            <span className={m.countMeasure}>Born there, living here</span>
            <p className={m.countNote}>Born in {c.country} – usual residents – Census Day 2021 – England and Wales</p>
          </div>
          {c.census ? (
            <div className={m.figs} style={{ margin: 0 }}>
              <div>
                <p className={m.figN}>{people(c.census.n)}</p>
                <p className={m.figL}>Residents born in {c.country}</p>
              </div>
              <div>
                <p className={m.figN}>{pct(c.census.share, 2)}</p>
                <p className={m.figL}>Of all residents</p>
              </div>
            </div>
          ) : (
            <p className={m.countNone}>Census 2021 does not name this country in its detailed table.</p>
          )}
        </section>
      </div>
    </Study>
  );
}

/* ——— 11 · Earlier records ——— */

const HIST_GROUPS = [
  { value: "all", label: "All countries" },
  { value: "eu", label: "European Union" },
  { value: "non_eu", label: "Non-EU" },
];

export function EarlierRecords({ data }: P) {
  const [flow, setFlow] = useState<"net" | "immigration" | "emigration">("net");
  const [group, setGroup] = useState("all");
  const old = data.history.find((h) => h.series === "old");
  const neu = data.history.find((h) => h.series === "new");
  const from = (
    <>
      ONS – Long-term international migration, country of last or next residence (Table 2.02) – United Kingdom – calendar years – persons,
      from the International Passenger Survey. Discontinued: the last year is 2019. Two editions with different country groupings, drawn as two
      charts with a seam rather than one line: the old groups run 1991–2015, the new 2004–2019, and the overlap is not joined. Lavender = the
      published 95% interval (± as published). For net, all countries, the slate line is the net revised after the 2011 Census (groups add to
      the original, not the revision). Never joined to the admin-based series on the International tab.
    </>
  );
  if (!old || !neu) return <Study n="11" tab="Earlier records" title="The survey years, 1991–2019" register="quiet" from={from}><Missing what="Table 2.02" /></Study>;
  const build = (h: NonNullable<typeof old>) => {
    const pts = h.rows[group]?.[flow] ?? [];
    const series: ChartSeries[] = [{ id: `${h.series}-${group}`, label: HIST_GROUPS.find((g) => g.value === group)!.label, points: pts.map((p) => ({ t: p.year, v: p.v })) }];
    if (group === "all" && flow === "net" && h.revisedNet.length) {
      series.push({ id: `${h.series}-rev`, label: "Net revised after the 2011 Census", points: h.revisedNet.map((p) => ({ t: p.year, v: p.v })), role: "reference" });
    }
    const withCi = pts.filter((p) => p.ci != null);
    const band = withCi.length
      ? {
          lo: withCi.map((p) => ({ t: p.year, v: p.v - p.ci! })),
          hi: withCi.map((p) => ({ t: p.year, v: p.v + p.ci! })),
          loLabel: "95% low",
          hiLabel: "95% high",
          label: "95% interval, as published",
        }
      : undefined;
    return { series, band, pts };
  };
  const a = build(old);
  const b = build(neu);
  const all = [...a.pts, ...b.pts].flatMap((p) => [p.v - (p.ci ?? 0), p.v + (p.ci ?? 0)]);
  const domain: [number, number] = [Math.min(0, ...all), Math.max(...all)];
  const last = b.pts.at(-1);
  return (
    <Study n="11" tab="Earlier records" title="The survey years, 1991–2019" register="quiet" from={from}>
      <div className={m.controls}>
        <Choice
          label="Flow"
          value={flow}
          options={[
            { value: "net", label: "Net" },
            { value: "immigration", label: "Immigration" },
            { value: "emigration", label: "Emigration" },
          ]}
          onChange={setFlow}
        />
        <Choice label="Country of last or next residence" value={group} options={HIST_GROUPS} onChange={setGroup} />
      </div>
      {last ? (
        <div className={m.figs}>
          <div>
            <p className={m.figN}>{flow === "net" ? signed(last.v) : people(last.v)}</p>
            <p className={m.figL}>2019 – the last survey year{last.ci ? ` – ± ${people(last.ci)}` : ""}</p>
          </div>
        </div>
      ) : null}
      <p className={m.panelTitle}>Old country groups – 1991 to 2015</p>
      <TimeChart series={a.series} band={a.band} cadence="annual" format={flow === "net" ? signedK : k} label="Survey estimates, old country groups" sharedTime={[1991, 2019]} sharedDomain={domain} height={220} />
      <p className={m.seam}>New country groups from 2004 – the two editions overlap and are not joined</p>
      <p className={m.panelTitle}>New country groups – 2004 to 2019</p>
      <TimeChart series={b.series} band={b.band} cadence="annual" format={flow === "net" ? signedK : k} label="Survey estimates, new country groups" sharedTime={[1991, 2019]} sharedDomain={domain} height={220} />
    </Study>
  );
}
