"use client";

/** Within Britain: 03 to/from a place, 12 two-way ledger (replaced 01/02), 13 age profile (replaced 04). */

import { useMemo, useState } from "react";
import { AreaMap } from "@/brand/housing/atlas/AreaMap";
import { MapLegend } from "@/brand/map/MapLegend";
import { breaks } from "@/brand/housing/atlas/model";
import { useWidth } from "@/brand/useWidth";
import { Choice, Missing, Study } from "../economy-anatomy/parts";
import { REGIONS, type LabData } from "./data";
import { people, PlaceSelect, signed, signedK, TilePicker, type Tile } from "./parts";
import m from "./migration.module.css";

type P = { data: LabData };
const ye = (end: string) => `YE ${new Date(end).toLocaleString("en-GB", { month: "short" })} ${end.slice(0, 4)}`;

/* ——— shared tiles ——— */

const REGION_TILES: Tile[] = [
  { code: "S92000003", short: "SCO", name: "Scotland", col: 2, row: 0 },
  { code: "N92000002", short: "NI", name: "Northern Ireland", col: 0, row: 1 },
  { code: "E12000001", short: "NE", name: "North East", col: 3, row: 1 },
  { code: "E12000002", short: "NW", name: "North West", col: 2, row: 2 },
  { code: "E12000003", short: "YH", name: "Yorkshire and The Humber", col: 3, row: 2 },
  { code: "W92000004", short: "WAL", name: "Wales", col: 1, row: 3 },
  { code: "E12000005", short: "WM", name: "West Midlands", col: 2, row: 3 },
  { code: "E12000004", short: "EM", name: "East Midlands", col: 3, row: 3 },
  { code: "E12000006", short: "EE", name: "East of England", col: 4, row: 3 },
  { code: "E12000009", short: "SW", name: "South West", col: 2, row: 4 },
  { code: "E12000008", short: "SE", name: "South East", col: 3, row: 4 },
  { code: "E12000007", short: "LDN", name: "London", col: 4, row: 4 },
];

/* ——— London squared ——— */

const LONDON: { code: string; short: string; name: string; col: number; row: number }[] = [
  { code: "E09000010", short: "ENF", name: "Enfield", col: 4, row: 0 },
  { code: "E09000015", short: "HRW", name: "Harrow", col: 2, row: 1 },
  { code: "E09000003", short: "BNT", name: "Barnet", col: 3, row: 1 },
  { code: "E09000014", short: "HGY", name: "Haringey", col: 4, row: 1 },
  { code: "E09000031", short: "WFS", name: "Waltham Forest", col: 5, row: 1 },
  { code: "E09000017", short: "HDN", name: "Hillingdon", col: 0, row: 2 },
  { code: "E09000009", short: "EAL", name: "Ealing", col: 1, row: 2 },
  { code: "E09000005", short: "BRT", name: "Brent", col: 2, row: 2 },
  { code: "E09000007", short: "CMD", name: "Camden", col: 3, row: 2 },
  { code: "E09000019", short: "ISL", name: "Islington", col: 4, row: 2 },
  { code: "E09000012", short: "HCK", name: "Hackney", col: 5, row: 2 },
  { code: "E09000026", short: "RDB", name: "Redbridge", col: 6, row: 2 },
  { code: "E09000016", short: "HAV", name: "Havering", col: 7, row: 2 },
  { code: "E09000018", short: "HNS", name: "Hounslow", col: 0, row: 3 },
  { code: "E09000013", short: "HMF", name: "Hammersmith and Fulham", col: 1, row: 3 },
  { code: "E09000020", short: "KNS", name: "Kensington and Chelsea", col: 2, row: 3 },
  { code: "E09000033", short: "WST", name: "Westminster", col: 3, row: 3 },
  { code: "E09000001", short: "CTY", name: "City of London", col: 4, row: 3 },
  { code: "E09000030", short: "TOW", name: "Tower Hamlets", col: 5, row: 3 },
  { code: "E09000025", short: "NWM", name: "Newham", col: 6, row: 3 },
  { code: "E09000002", short: "BKD", name: "Barking and Dagenham", col: 7, row: 3 },
  { code: "E09000027", short: "RCH", name: "Richmond upon Thames", col: 0, row: 4 },
  { code: "E09000032", short: "WNS", name: "Wandsworth", col: 1, row: 4 },
  { code: "E09000022", short: "LAM", name: "Lambeth", col: 2, row: 4 },
  { code: "E09000028", short: "STH", name: "Southwark", col: 3, row: 4 },
  { code: "E09000023", short: "LSH", name: "Lewisham", col: 4, row: 4 },
  { code: "E09000011", short: "GRN", name: "Greenwich", col: 5, row: 4 },
  { code: "E09000004", short: "BXL", name: "Bexley", col: 6, row: 4 },
  { code: "E09000021", short: "KNG", name: "Kingston upon Thames", col: 1, row: 5 },
  { code: "E09000024", short: "MRT", name: "Merton", col: 2, row: 5 },
  { code: "E09000008", short: "CRD", name: "Croydon", col: 3, row: 5 },
  { code: "E09000006", short: "BRM", name: "Bromley", col: 4, row: 5 },
  { code: "E09000029", short: "STN", name: "Sutton", col: 2, row: 6 },
];

/** origin → destination → persons for a set of LAs, from the LA×LA pack. */
function subMatrix(data: LabData, codes: string[]): Map<string, Map<string, number>> {
  const out = new Map<string, Map<string, number>>();
  const pack = data.laOd;
  if (!pack) return out;
  const want = new Set(codes);
  pack.codes.forEach((dest, di) => {
    if (!want.has(dest)) return;
    const flat = pack.byDest[di]!;
    for (let i = 0; i < flat.length; i += 2) {
      const o = pack.codes[flat[i]!]!;
      if (!want.has(o)) continue;
      (out.get(o) ?? out.set(o, new Map()).get(o)!).set(dest, flat[i + 1]!);
    }
  });
  return out;
}

/* ——— 03 · To / from one place ——— */

export function PlaceFlows({ data }: P) {
  const pack = data.laOd;
  const [place, setPlace] = useState("E07000178"); // Oxford
  const [dir, setDir] = useState<"in" | "out">("in");
  const [tailRef, w] = useWidth<HTMLDivElement>(600);
  const flows = useMemo(() => {
    if (!pack) return [] as { code: string; v: number }[];
    const pi = pack.codes.indexOf(place);
    if (pi < 0) return [];
    const list: { code: string; v: number }[] = [];
    if (dir === "in") {
      const flat = pack.byDest[pi]!;
      for (let i = 0; i < flat.length; i += 2) list.push({ code: pack.codes[flat[i]!]!, v: flat[i + 1]! });
    } else {
      pack.byDest.forEach((flat, di) => {
        for (let i = 0; i < flat.length; i += 2) if (flat[i] === pi) list.push({ code: pack.codes[di]!, v: flat[i + 1]! });
      });
    }
    return list.sort((a, b) => b.v - a.v);
  }, [pack, place, dir]);
  const nameOf = (c: string) => data.laName[c] ?? REGIONS.find((r) => r.code === c)?.name ?? c;
  const name = nameOf(place);
  const tot = data.laTotals[place];
  const options = useMemo(
    () =>
      Object.entries(data.laName)
        .filter(([c]) => pack?.codes.includes(c))
        .map(([c, n]) => ({ value: c, label: n, group: REGIONS.find((r) => r.code === data.laRegion[c])?.name ?? "" }))
        .sort((a, b) => a.group.localeCompare(b.group) || a.label.localeCompare(b.label)),
    [data.laName, data.laRegion, pack],
  );
  const from = (
    <>
      ONS – Internal migration, local authority to local authority (IM2025-T2) – England and Wales, LAD23 –{" "}
      {data.internalPeriod ? ye(data.internalPeriod) : ""} – persons. Pick a place and a direction: the map shades every other
      authority by the people who moved between it and the chosen place (shared AreaMap, stepped tones, no lines drawn between
      places), and the long tail ranks them all, the ten largest in solid ink. From the owner&apos;s ONS Oxford reference, with the
      spokes left out. The in / out totals include moves to and from Scotland and Northern Ireland; the map shows England and Wales only.
    </>
  );
  if (!pack || !data.geometry) return <Study n="03" tab="Within Britain" title="To and from one place" register="illustrated" from={from}><Missing what={!pack ? "The LA-to-LA pack" : "Local-authority boundaries"} /></Study>;
  const valueOf = new Map(flows.map((f) => [f.code, f.v]));
  const areas = Object.keys(data.laName).map((code) => ({
    code,
    name: data.laName[code]!,
    level: "local" as const,
    values: [code === place ? null : (valueOf.get(code) ?? null)],
  }));
  const H = 120;
  const max = flows[0]?.v ?? 1;
  const bw = flows.length ? w / flows.length : 1;
  return (
    <Study n="03" tab="Within Britain" title="To and from one place" register="illustrated" from={from}>
      <div className={m.controls}>
        <PlaceSelect label="Place" value={place} options={options} onChange={setPlace} />
        <Choice
          label="Show"
          value={dir}
          options={[
            { value: "in", label: "Moves into" },
            { value: "out", label: "Moves out of" },
          ]}
          onChange={setDir}
        />
      </div>
      <div className={m.figs}>
        {tot ? (
          <>
            <div>
              <p className={m.figN}>{people(tot.in)}</p>
              <p className={m.figL}>Moved in – {name}</p>
            </div>
            <div>
              <p className={m.figN}>{people(tot.out)}</p>
              <p className={m.figL}>Moved out</p>
            </div>
            <div>
              <p className={m.figN}>{signed(tot.net)}</p>
              <p className={m.figL}>Net</p>
            </div>
          </>
        ) : null}
        <div>
          <p className={m.figN}>{flows.length}</p>
          <p className={m.figL}>{dir === "in" ? "Places people came from" : "Places people went to"} – incl. Scotland and NI as one each</p>
        </div>
      </div>
      <div className={m.split}>
        <div className={m.mapBox}>
          <AreaMap
            shapes={data.geometry}
            areas={areas}
            month={0}
            measure="migration-od-persons"
            mode="price"
            selected={place}
            comparison=""
            onSelect={(code) => code && data.laName[code] && setPlace(code)}
            compact
            hoverOnly
            coverage="Local authorities – England and Wales – LAD23"
            mapLabel={`Map of local authorities shaded by people who moved ${dir === "in" ? "into" : "out of"} ${name}`}
          />
          <MapLegend title="People who moved" thresholds={breaks("migration-od-persons", "price")} format={people} />
        </div>
        <div ref={tailRef}>
          <p className={m.panelTitle}>
            {dir === "in" ? `Where people moving into ${name} came from` : `Where people leaving ${name} went`} – every place, largest first
          </p>
          <svg className={m.tail} width={w} height={H + 16} role="img" aria-label="Long tail of flows, largest first">
            {flows.map((f, i) => {
              const h = Math.max(1, (f.v / max) * H);
              return <rect key={f.code} className={i < 10 ? m.tailTop : m.tailRest} x={i * bw} y={H - h} width={Math.max(0.6, bw - (bw > 3 ? 1 : 0))} height={h} />;
            })}
            <line className={m.tailAxis} x1={0} x2={w} y1={H + 0.5} y2={H + 0.5} />
            <text className={m.tailTick} x={0} y={H + 12}>{people(max)}</text>
            <text className={m.tailTick} x={w} y={H + 12} textAnchor="end">{flows.length} places</text>
          </svg>
          <ol className={m.topList}>
            {flows.slice(0, 10).map((f, i) => (
              <li key={f.code}>
                <span>{i + 1}</span>
                <span>{nameOf(f.code)}</span>
                <span>{people(f.v)}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Study>
  );
}

/* ——— 12 · Two-way ledger (replaces 01 and 02) ——— */

type Partner = { code: string; name: string; came: number; went: number; net: number };

export function TwoWayLedger({ data }: P) {
  const [level, setLevel] = useState<"region" | "london">("region");
  const [region, setRegion] = useState("E12000007");
  const [borough, setBorough] = useState("E09000012");
  const [all, setAll] = useState(false);
  const boroughs = useMemo(() => LONDON.filter((b) => data.laOd?.codes.includes(b.code)), [data.laOd]);
  const lmat = useMemo(() => subMatrix(data, boroughs.map((b) => b.code)), [data, boroughs]);
  const od = data.regionOd;
  const place = level === "region" ? region : borough;
  const list = level === "region" ? REGIONS : boroughs;
  const flow = (o: string, d: string) => (level === "region" ? (od[o]?.[d] ?? 0) : (lmat.get(o)?.get(d) ?? 0));
  const partners: Partner[] = list
    .filter((p) => p.code !== place)
    .map((p) => {
      const came = flow(p.code, place);
      const went = flow(place, p.code);
      return { code: p.code, name: p.name, came, went, net: came - went };
    })
    .sort((a, b) => b.net - a.net);
  const name = list.find((p) => p.code === place)?.name ?? place;
  const tot = level === "region" ? data.regionTotals[place] : null;
  const sumCame = partners.reduce((t, p) => t + p.came, 0);
  const sumWent = partners.reduce((t, p) => t + p.went, 0);
  const maxBar = Math.max(1, ...partners.flatMap((p) => [p.came, p.went]));
  const LIMIT = 12;
  const rows = all || partners.length <= LIMIT + 2 ? partners : [...partners.slice(0, LIMIT / 2), ...partners.slice(-LIMIT / 2)];
  const cut = rows.length < partners.length;
  const from = (
    <>
      ONS – Internal migration, region origin–destination (IM2025-T6) and local authority to local authority (IM2025-T2, London boroughs) –{" "}
      {data.internalPeriod ? ye(data.internalPeriod) : ""} – persons. Replaces 01 and 02: one place at a time instead of a 12 × 12 grid.
      Pick a place on the tile picker; each other place gets one row — people who came from it on the left of the centre rule, people who
      went to it on the right, and the net (came minus went, an Exchange subtraction of two published flows) at the end. Rows run from the
      biggest gain to the biggest loss. Tiles print that net, no tones. London level counts moves between boroughs only. Bars grow on change.
    </>
  );
  if (!Object.keys(od).length) return <Study n="12" tab="Within Britain" title="Who a place trades people with" register="quiet" from={from}><Missing what="Region origin–destination" /></Study>;
  const netWith = (code: string) => {
    const c = flow(code, place);
    const g = flow(place, code);
    return c || g ? signedK(c - g) : null;
  };
  return (
    <Study n="12" tab="Within Britain" title="Who a place trades people with" register="quiet" from={from}>
      <div className={m.controls}>
        <Choice
          label="Level"
          value={level}
          options={[
            { value: "region", label: "Regions and nations" },
            { value: "london", label: "London boroughs" },
          ]}
          onChange={(v) => { setLevel(v); setAll(false); }}
        />
      </div>
      <div className={m.figs}>
        <div>
          <p className={m.figN}>{people(tot?.in ?? sumCame)}</p>
          <p className={m.figL}>Came to {name}{level === "london" ? " from other boroughs" : ""}</p>
        </div>
        <div>
          <p className={m.figN}>{people(tot?.out ?? sumWent)}</p>
          <p className={m.figL}>Left</p>
        </div>
        <div>
          <p className={m.figN}>{signed(tot?.net ?? sumCame - sumWent)}</p>
          <p className={m.figL}>Net</p>
        </div>
      </div>
      <div className={m.split} style={{ gridTemplateColumns: "minmax(0, 2fr) minmax(0, 3fr)" }}>
        <div>
          <p className={m.panelTitle}>Pick a place – tiles show {name}&apos;s net with each</p>
          <TilePicker
            label={level === "region" ? "Regions and nations" : "London boroughs"}
            tiles={level === "region" ? REGION_TILES : boroughs}
            selected={place}
            onSelect={(c) => (level === "region" ? setRegion(c) : setBorough(c))}
            figure={netWith}
            size={level === "region" ? 64 : 48}
          />
        </div>
        <div className={m.twoWay} role="table" aria-label={`People moving between ${name} and each other place`}>
          <div className={m.twHead} role="row">
            <span>{level === "region" ? "Region or nation" : "Borough"}</span>
            <span>← Came from</span>
            <span>Went to →</span>
            <span>Net</span>
          </div>
          {rows.map((p, i) => (
            <div key={p.code} className={m.twRow} role="row" style={cut && i === LIMIT / 2 ? { borderTop: "2px dashed var(--bo-ink)" } : undefined}>
              <span className={m.twName}>{p.name}</span>
              <span className={m.twL}>
                <span>{people(p.came)}</span>
                <i style={{ width: `${(p.came / maxBar) * 100}%` }} />
              </span>
              <span className={m.twR}>
                <i style={{ width: `${(p.went / maxBar) * 100}%` }} />
                <span>{people(p.went)}</span>
              </span>
              <span className={m.twNet} data-loss={p.net < 0 || undefined}>{signed(p.net)}</span>
            </div>
          ))}
          {partners.length > LIMIT + 2 ? (
            <div className={m.twMore}>
              <button type="button" className={m.play} onClick={() => setAll(!all)}>
                {all ? "Show the six largest gains and losses" : `Show all ${partners.length} boroughs`}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </Study>
  );
}

/* ——— 13 · The age of a move, in the form of 03 (replaces 04 and the region profile) ——— */

export function AgeProfile({ data }: P) {
  const la = data.laAge;
  const [place, setPlace] = useState("E09000030"); // Tower Hamlets
  const [dir, setDir] = useState<"in" | "out">("in");
  const [age, setAge] = useState(4); // 20–24
  const [tailRef, w] = useWidth<HTMLDivElement>(600);
  const kind = dir === "in" ? la.inflow : la.outflow;
  const name = data.laName[place] ?? place;
  const profile = kind[place] ?? [];
  const options = useMemo(
    () =>
      Object.keys(la.inflow)
        .filter((c) => data.laName[c])
        .map((c) => ({ value: c, label: data.laName[c]!, group: REGIONS.find((r) => r.code === data.laRegion[c])?.name ?? "" }))
        .sort((a, b) => a.group.localeCompare(b.group) || a.label.localeCompare(b.label)),
    [la.inflow, data.laName, data.laRegion],
  );
  const ranked = useMemo(
    () =>
      Object.entries(kind)
        .map(([code, v]) => ({ code, v: v[age] ?? 0 }))
        .sort((a, b) => b.v - a.v),
    [kind, age],
  );
  const from = (
    <>
      ONS – Internal migration by age and sex (IM2025-T3) – local authorities in England and Wales, LAD23 –{" "}
      {data.internalPeriod ? ye(data.internalPeriod) : ""} – persons, all sexes, five-year bands as published. In the form of 03: the map
      holds one age band across every place; the columns hold one place across every age band. Pick a place on the map or the select,
      pick an age by clicking its column. Moves into / out of include moves from Scotland and Northern Ireland.
    </>
  );
  if (!la.ages.length || !data.geometry) return <Study n="13" tab="Within Britain" title="The age of a move" register="illustrated" from={from}><Missing what="Internal migration by age" /></Study>;
  const areas = Object.keys(data.laName).map((code) => ({
    code,
    name: data.laName[code]!,
    level: "local" as const,
    values: [kind[code]?.[age] ?? null],
  }));
  const ageLabel = la.ages[age]!;
  const inAt = la.inflow[place]?.[age] ?? 0;
  const outAt = la.outflow[place]?.[age] ?? 0;
  const H = 150;
  const max = Math.max(1, ...profile.map((v) => v ?? 0));
  const pitch = w / la.ages.length;
  const bw = Math.max(2, pitch - 3);
  const verb = dir === "in" ? "moved into" : "moved out of";
  return (
    <Study n="13" tab="Within Britain" title="The age of a move" register="illustrated" from={from}>
      <div className={m.controls}>
        <PlaceSelect label="Place" value={place} options={options} onChange={setPlace} />
        <Choice
          label="Show"
          value={dir}
          options={[
            { value: "in", label: "Moves into" },
            { value: "out", label: "Moves out of" },
          ]}
          onChange={setDir}
        />
        <PlaceSelect label="Age" value={String(age)} options={la.ages.map((a, i) => ({ value: String(i), label: a }))} onChange={(v) => setAge(Number(v))} />
      </div>
      <div className={m.figs}>
        <div>
          <p className={m.figN}>{people(inAt)}</p>
          <p className={m.figL}>Aged {ageLabel} – moved into {name}</p>
        </div>
        <div>
          <p className={m.figN}>{people(outAt)}</p>
          <p className={m.figL}>Moved out</p>
        </div>
        <div>
          <p className={m.figN}>{signed(inAt - outAt)}</p>
          <p className={m.figL}>Net at that age</p>
        </div>
      </div>
      <div className={m.split}>
        <div className={m.mapBox}>
          <AreaMap
            shapes={data.geometry}
            areas={areas}
            month={0}
            measure="migration-age-persons"
            mode="price"
            selected={place}
            comparison=""
            onSelect={(code) => code && data.laName[code] && setPlace(code)}
            compact
            hoverOnly
            coverage="Local authorities – England and Wales – LAD23"
            mapLabel={`Map of local authorities shaded by people aged ${ageLabel} who ${verb} each`}
          />
          <MapLegend title={`People aged ${ageLabel} who ${verb} each place`} thresholds={breaks("migration-age-persons", "price")} format={people} />
        </div>
        <div ref={tailRef}>
          <p className={m.panelTitle}>{name} – people who {verb} it, by age</p>
          <svg className={m.tail} width={w} height={H + 18} role="group" aria-label={`${name}: people who ${verb} it by age band`}>
            {profile.map((v, i) => {
              const h = Math.max(1, ((v ?? 0) / max) * H);
              return (
                <g key={la.ages[i]} style={{ cursor: "pointer" }} onClick={() => setAge(i)}>
                  <title>{`Aged ${la.ages[i]}: ${people(v ?? 0)}`}</title>
                  <rect x={i * pitch} y={0} width={pitch} height={H} fill="transparent" />
                  <rect className={i === age ? m.tailTop : m.tailRest} x={i * pitch + 1} y={H - h} width={bw} height={h} />
                  {i % 2 === 0 || i === age ? (
                    <text className={m.tailTick} x={i * pitch + pitch / 2} y={H + 12} textAnchor="middle" fontWeight={i === age ? 700 : 500}>
                      {la.ages[i]!.split("–")[0]}
                    </text>
                  ) : null}
                </g>
              );
            })}
            <line className={m.tailAxis} x1={0} x2={w} y1={H + 0.5} y2={H + 0.5} />
          </svg>
          <p className={m.panelTitle} style={{ marginTop: "var(--bo-s4)" }}>Aged {ageLabel} – places most people {verb}</p>
          <ol className={m.topList}>
            {ranked.slice(0, 10).map((f, i) => (
              <li key={f.code}>
                <span>{i + 1}</span>
                <button type="button" className={m.linkish} onClick={() => setPlace(f.code)}>{data.laName[f.code] ?? f.code}</button>
                <span>{people(f.v)}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Study>
  );
}
