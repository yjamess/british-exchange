"use client";

/** Studies 05–07 — Residents (Census 2021 stocks): unusual birthplace, arrival layers, passports. Nothing here moves. */

import { useMemo, useState } from "react";
import { band, toneColor, TONE_DARK_FROM } from "@/brand/map/model";
import { ReadoutCard } from "@/brand/instrument/ReadoutCard";
import { SquareStacks } from "@/brand/instrument/SquareStacks";
import { Missing, Study } from "../economy-anatomy/parts";
import { REGIONS, type LabData } from "./data";
import { pct, people, PlaceSelect, ToneKey } from "./parts";
import m from "./migration.module.css";

type P = { data: LabData };
const CENSUS = "Census 2021 – England and Wales";

/** Places a reader can pick for census stocks: E&W, regions, LAs. */
function placeOptions(data: LabData, has: (code: string) => boolean) {
  const out: { value: string; label: string; group?: string }[] = [];
  if (has("K04000001")) out.push({ value: "K04000001", label: "England and Wales", group: "Countries" });
  for (const r of REGIONS.slice(0, 10)) if (has(r.code)) out.push({ value: r.code, label: r.name, group: "Regions" });
  for (const [c, n] of Object.entries(data.laName).sort((a, b) => a[1].localeCompare(b[1]))) {
    if (has(c)) out.push({ value: c, label: n, group: "Local authorities" });
  }
  return out;
}
const placeName = (data: LabData, code: string) =>
  code === "K04000001" ? "England and Wales" : (REGIONS.find((r) => r.code === code)?.name ?? data.laName[code] ?? code);

/* ——— 05 · Most over-represented birthplace ——— */

const BLOCK_ORDER = ["E12000001", "E12000002", "E12000003", "E12000004", "E12000005", "E12000006", "E12000007", "E12000008", "E12000009", "W92000004"];
const RATIO_T = [1.5, 2, 3, 5, 8, 15];
const ratioFmt = (v: number) => `${v % 1 ? v.toFixed(1) : v}×`;

export function UnusualBirthplace({ data }: P) {
  const [sel, setSel] = useState<string | null>("E07000117"); // Burnley
  const blocks = useMemo(() => {
    const byRegion = new Map<string, LabData["birth"]>();
    for (const b of data.birth) (byRegion.get(b.region) ?? byRegion.set(b.region, []).get(b.region)!).push(b);
    return BLOCK_ORDER.filter((r) => byRegion.has(r)).map((code) => {
      const list = byRegion.get(code)!;
      const cols = Math.ceil(Math.sqrt(list.length * 1.6));
      const pt = (c: string) => data.laPoint[c] ?? data.birthPoint[c] ?? [0, 0];
      const byLat = [...list].sort((a, b) => pt(b.code)[1] - pt(a.code)[1]);
      const ordered: typeof list = [];
      for (let i = 0; i < byLat.length; i += cols) ordered.push(...byLat.slice(i, i + cols).sort((a, b) => pt(a.code)[0] - pt(b.code)[0]));
      return { code, name: REGIONS.find((r) => r.code === code)!.name, cols, list: ordered };
    });
  }, [data.birth, data.laPoint, data.birthPoint]);
  const pick = data.birth.find((b) => b.code === sel) ?? null;
  const drawn = data.birth.filter((b) => BLOCK_ORDER.includes(b.region));
  const countries = new Set(drawn.map((b) => b.country)).size;
  const nameOf = (c: string) => data.birthName[c] ?? data.laName[c] ?? c;
  const drawnSet = new Set(drawn.map((b) => b.code));
  const left = Object.keys(data.arrival.places).filter((c) => /^(E0[6-9]|W06)/.test(c) && !drawnSet.has(c));
  const from = (
    <>
      ONS – Census 2021, country of birth, detailed (TS012) – local authorities in England and Wales – usual residents on Census Day.
      For each authority: among named countries of birth, the one whose share of residents is furthest above its share across England and
      Wales (local share ÷ England-and-Wales share, an Exchange calculation), counting only birthplaces with at least {data.birthMinimum} residents
      there. Squares are authorities, grouped in region blocks and laid out roughly north to south; the label is the country (ISO code)
      and the tone is how many times over-represented it is. &quot;Most unusual&quot;, not &quot;largest&quot;: a small group can lead. From the
      owner&apos;s Census neighbourhood reference, at authority level and in one ink instead of a colour per country. Resident stock, not arrivals.
      {left.length ? ` Not drawn (${left.length}): ${left.map(nameOf).join(", ")} – no named birthplace reaches ${data.birthMinimum} residents there, or the authority has no region in the lookup.` : ""}
    </>
  );
  if (!data.birth.length) return <Study n="05" tab="Residents" title="The birthplace that stands out" register="illustrated" from={from}><Missing what="Detailed country of birth" /></Study>;
  return (
    <Study n="05" tab="Residents" title="The birthplace that stands out" register="illustrated" from={from}>
      <div className={m.figs}>
        <div>
          <p className={m.figN}>{drawn.length}</p>
          <p className={m.figL}>Local authorities – 2021 boundaries</p>
        </div>
        <div>
          <p className={m.figN}>{countries}</p>
          <p className={m.figL}>Different birthplaces lead somewhere</p>
        </div>
      </div>
      <div className={m.blocks}>
        {blocks.map((b) => (
          <section key={b.code} className={m.block} aria-label={b.name}>
            <p className={m.blockName}>{b.name}</p>
            <div className={m.blockGrid} style={{ gridTemplateColumns: `repeat(${b.cols}, 2rem)` }}>
              {b.list.map((x) => {
                const t = band(x.ratio, RATIO_T) ?? 0;
                return (
                  <button
                    key={x.code}
                    type="button"
                    className={m.sq}
                    aria-pressed={sel === x.code}
                    data-dark={t >= TONE_DARK_FROM ? "" : undefined}
                    style={{ background: toneColor(t) }}
                    title={`${nameOf(x.code)}: ${x.country}, ${ratioFmt(Number(x.ratio.toFixed(1)))}`}
                    onClick={() => setSel(x.code)}
                  >
                    {x.iso3}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
      <ToneKey thresholds={RATIO_T} format={ratioFmt} title="Times its England-and-Wales share" />
      <div className={m.readoutSlot}>
        {pick ? (
          <ReadoutCard
            placement="inline"
            head={`${nameOf(pick.code)} – ${CENSUS}`}
            rows={[
              { label: "Stands out", value: `Born in ${pick.country}` },
              { label: "Residents born there", value: people(pick.n) },
              { label: "Share of residents", value: pct((pick.n / pick.total) * 100, 2) },
              { label: "Times the England-and-Wales share", value: `${pick.ratio.toFixed(1)}×` },
            ]}
          />
        ) : null}
      </div>
    </Study>
  );
}

/* ——— 06 · Arrival layers ——— */

const layerTone = (i: number, n: number) => toneColor(Math.round((i / Math.max(1, n - 1)) * 6));

export function ArrivalLayers({ data }: P) {
  const ar = data.arrival;
  const columns = ["K04000001", ...REGIONS.slice(0, 10).map((r) => r.code)].filter((c) => ar.places[c]);
  const [sel, setSel] = useState("K04000001");
  const [la, setLa] = useState("E06000008"); // Blackburn with Darwen
  const shown = ar.places[la] && !columns.includes(la) ? [...columns, la] : columns;
  const p = ar.places[sel];
  const from = (
    <>
      ONS – Census 2021, year of arrival in the UK (TS015) – England and Wales, regions, local authorities – usual residents born outside the
      UK. Each column is one place&apos;s residents born abroad, stacked by when they arrived: the oldest arrivals at the bottom, the most recent
      on top, every column the same height so places compare by share. Tones step from light (earliest) to solid (latest). A stock on Census
      Day — people who arrived and stayed — never a flow. Pick a column to read its layers; add one local authority with the select.
    </>
  );
  if (!p) return <Study n="06" tab="Residents" title="Arrival layers" register="quiet" from={from}><Missing what="Year of arrival" /></Study>;
  const abroad = p.values.reduce((t, v) => t + v, 0);
  const since2011 = p.values.slice(7).reduce((t, v) => t + v, 0);
  const laOptions = placeOptions(data, (c) => Boolean(ar.places[c]) && c.length === 9 && !columns.includes(c)).filter((o) => o.group === "Local authorities");
  return (
    <Study n="06" tab="Residents" title="Arrival layers" register="quiet" from={from} wide={false}>
      <PlaceSelect label="Add a place" value={la} options={laOptions} onChange={(c) => { setLa(c); setSel(c); }} />
      <div className={m.figs}>
        <div>
          <p className={m.figN}>{pct((abroad / p.total) * 100)}</p>
          <p className={m.figL}>Born abroad – {placeName(data, sel)}</p>
        </div>
        <div>
          <p className={m.figN}>{pct((since2011 / abroad) * 100, 0)}</p>
          <p className={m.figL}>Of them arrived 2011–2021</p>
        </div>
      </div>
      <div className={m.cores} style={{ gridTemplateColumns: `repeat(${shown.length}, minmax(0, 1fr))` }}>
        {shown.map((code) => {
          const q = ar.places[code]!;
          const sum = q.values.reduce((t, v) => t + v, 0) || 1;
          const short = code === "K04000001" ? "E&W" : (REGIONS.find((r) => r.code === code)?.short ?? (data.laName[code] ?? code).slice(0, 4));
          return (
            <button key={code} type="button" className={m.core} aria-pressed={sel === code} onClick={() => setSel(code)} title={placeName(data, code)}>
              <span className={m.coreBar}>
                {q.values.map((v, i) => (
                  <i key={i} style={{ height: `${(v / sum) * 100}%`, background: layerTone(i, q.values.length) }} />
                ))}
              </span>
              <span className={m.coreName}>{short}</span>
              <span className={m.coreFig}>{pct((sum / q.total) * 100, 0)}</span>
            </button>
          );
        })}
      </div>
      <p className={m.panelTitle} style={{ marginTop: "var(--bo-s5)" }}>
        {placeName(data, sel)} – residents born abroad, by year of arrival
      </p>
      <ul className={m.strata}>
        {ar.kinds.map((kd, i) => (
          <li key={kd.id}>
            <i style={{ background: layerTone(i, ar.kinds.length) }} />
            <span>{kd.label}</span>
            <b>{people(p.values[i] ?? 0)}</b>
            <span>{pct(((p.values[i] ?? 0) / abroad) * 100)}</span>
          </li>
        ))}
      </ul>
    </Study>
  );
}

/* ——— 07 · Passports, in a hundred squares ——— */

const PASSPORT_PARTS: { id: string; label: string }[] = [
  { id: "uk", label: "United Kingdom" },
  { id: "no_passport", label: "No passport" },
  { id: "eu", label: "EU (not Ireland)" },
  { id: "middle_east_and_asia", label: "Middle East and Asia" },
  { id: "africa", label: "Africa" },
  { id: "ireland", label: "Ireland" },
  { id: "americas_and_caribbean", label: "Americas and the Caribbean" },
  { id: "rest_of_europe", label: "Rest of Europe" },
  { id: "antarctica_oceania", label: "Antarctica and Oceania" },
  { id: "british_overseas", label: "British overseas territories" },
];

export function Passports({ data }: P) {
  const [place, setPlace] = useState("K04000001");
  const rec = data.passports[place];
  const options = placeOptions(data, (c) => Boolean(data.passports[c]));
  const from = (
    <>
      ONS – Census 2021, passports held (TS005) – England and Wales, regions, local authorities – usual residents. Each resident is counted
      once: UK first, then Ireland, then any other passport. A hundred squares for every hundred residents, then each passport lifts into
      its own column (shared SquareStacks, owner-approved for part-to-whole). Poland is inside &quot;EU&quot; and is not shown separately so the
      parts add up to the whole.
    </>
  );
  if (!rec?.total) return <Study n="07" tab="Residents" title="Passports, in a hundred squares" register="quiet" from={from}><Missing what="Passports held" /></Study>;
  const parts = PASSPORT_PARTS.filter((p) => rec[p.id] != null)
    .map((p) => ({
      id: p.id,
      label: p.label,
      v: rec[p.id]!,
      value: people(rec[p.id]!),
      readout: [
        { label: "Residents", value: people(rec[p.id]!) },
        { label: "Share", value: pct((rec[p.id]! / rec.total!) * 100) },
      ],
    }))
    .sort((a, b) => b.v - a.v);
  return (
    <Study n="07" tab="Residents" title="Passports, in a hundred squares" register="quiet" from={from} wide={false}>
      <PlaceSelect label="Place" value={place} options={options} onChange={setPlace} />
      <div className={m.figs}>
        <div>
          <p className={m.figN}>{pct(((rec.non_uk ?? 0) / rec.total) * 100)}</p>
          <p className={m.figL}>Hold a non-UK passport – {placeName(data, place)}</p>
        </div>
        <div>
          <p className={m.figN}>{pct(((rec.no_passport ?? 0) / rec.total) * 100)}</p>
          <p className={m.figL}>Hold no passport</p>
        </div>
      </div>
      <SquareStacks
        parts={parts}
        label={`Passports held by residents of ${placeName(data, place)}`}
        head={`${placeName(data, place)} – Census Day 2021`}
        unit="1 in every 100 residents"
        replayKey={place}
      />
    </Study>
  );
}
