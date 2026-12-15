"use client";

/** Studies 01–04 — door and person, the section, living with parents, a hundred children. */

import { useEffect, useRef, useState } from "react";
import { ReadoutCard, type ReadoutRow } from "@/brand/instrument/ReadoutCard";
import { apportion, Choice, Missing, Study } from "../economy-anatomy/parts";
import { PlaceSelect, SignedGrid } from "../migration/parts";
import { ARRANGEMENTS, CHILD_COUNT, CHILD_FAMILY, SECTION_AGES, SIZES, type LabData } from "./data";
import h from "./households.module.css";

type P = { data: LabData };
export type Print = "solid" | "cross" | "hatch" | "stipple" | "sparse" | "paper";
type Part = { id: string; label: string; v: number; print: Print };

/* ——— formatters ——— */

export const m = (v: number, dp = 1) => `${(v / 1e6).toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp })}m`;
export const pc = (v: number, dp = 1) => `${v.toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp })}%`;
const thousands = (v: number) => `${Math.round(v / 1000).toLocaleString("en-GB")}k`;
const readPrint = (p: Print): ReadoutRow["pattern"] => (p === "cross" ? "hatch" : p === "sparse" ? "stipple" : p);

/* ——— shared: a hundred squares + its key ——— */

export function Hundred({ caption, sub, parts, hover, setHover }: { caption: string; sub: string; parts: Part[]; hover: string | null; setHover: (id: string | null) => void }) {
  const counts = apportion(parts.map((p) => ({ id: p.id, v: p.v })), 100);
  const cells = parts.flatMap((p) => Array.from({ length: counts[p.id] ?? 0 }, () => p));
  return (
    <figure className={h.hundred}>
      <p className={h.hundredCap}>{caption}</p>
      <p className={h.hundredSub}>{sub}</p>
      <div className={h.squares} data-hover={hover ? "" : undefined} role="img" aria-label={`${caption}: ${parts.map((p) => `${p.label} ${counts[p.id]}`).join(", ")}`} onMouseLeave={() => setHover(null)}>
        {cells.map((p, i) => (
          <span key={i} className={`${h.sq} ${h[p.print]}`} data-on={hover === p.id || undefined} onMouseEnter={() => setHover(p.id)} />
        ))}
      </div>
    </figure>
  );
}

export function Key({ heads, rows, hover, setHover }: { heads: string[]; rows: { id: string; label: string; print: Print; figs: { v: string; sub?: string }[] }[]; hover: string | null; setHover: (id: string | null) => void }) {
  return (
    <ul className={h.key} style={{ ["--cols" as string]: heads.length }} onMouseLeave={() => setHover(null)}>
      <li className={`${h.keyRow} ${h.keyHead}`}>
        <span />
        <span />
        {heads.map((x) => (
          <span key={x} style={{ textAlign: "right" }}>{x}</span>
        ))}
      </li>
      {rows.map((r) => (
        <li key={r.id} className={h.keyRow} data-on={hover === r.id || undefined} onMouseEnter={() => setHover(r.id)}>
          <i className={`${h.sw} ${h[r.print]}`} aria-hidden="true" />
          <span>{r.label}</span>
          {r.figs.map((f, i) => (
            <span key={i} className={h.keyFig}>
              {f.v}
              {f.sub ? <small>{f.sub}</small> : null}
            </span>
          ))}
        </li>
      ))}
    </ul>
  );
}

/* ——— 01 · Counted by door, counted by person ——— */

const SIZE_LABEL = ["One person", "Two people", "Three people", "Four people", "Five people", "Six or more"];
const SIZE_PRINT: Print[] = ["solid", "cross", "hatch", "stipple", "sparse", "paper"];

export function DoorAndPerson({ data }: P) {
  const ys = data.size;
  const [year, setYear] = useState(ys.at(-1)?.year ?? "");
  const [hover, setHover] = useState<string | null>(null);
  const r = ys.find((y) => y.year === year);
  const from = (
    <>
      ONS – Families and households (Table 5, household size; Table 1, average size) – United Kingdom – 1996 to 2025 – LFS estimate.
      The same households counted two ways: by front door, and by the people behind it. People in households of one to five = size × households;
      people in households of six or more = average size × all households minus the rest (an Exchange derivation, so that row says “about”;
      the 2-decimal average moves it by up to ±0.15m). The year menu re-prints the squares; nothing restacks or travels.
    </>
  );
  if (!r) return <Study n="01" tab="Households" title="Counted by door, counted by person" register="illustrated" from={from}><Missing what="Household size" /></Study>;
  const people = r.people.reduce((t, v) => t + v, 0);
  const hh: Part[] = SIZES.map((s, i) => ({ id: s, label: SIZE_LABEL[i]!, v: r.households[i]!, print: SIZE_PRINT[i]! }));
  const pp: Part[] = SIZES.map((s, i) => ({ id: s, label: SIZE_LABEL[i]!, v: r.people[i]!, print: SIZE_PRINT[i]! }));
  return (
    <Study n="01" tab="Households" title="Counted by door, counted by person" register="illustrated" from={from}>
      <div className={h.controls}>
        <PlaceSelect label="Year" value={year} options={[...ys].reverse().map((y) => ({ value: y.year, label: y.year }))} onChange={setYear} />
      </div>
      <div className={h.hundreds}>
        <Hundred caption="Of every 100 households" sub={`${m(r.total)} households – United Kingdom – ${year}`} parts={hh} hover={hover} setHover={setHover} />
        <Hundred caption="Of every 100 people in a household" sub={`about ${m(people)} people – same households, same year`} parts={pp} hover={hover} setHover={setHover} />
      </div>
      <Key
        heads={["Households", "People"]}
        hover={hover}
        setHover={setHover}
        rows={SIZES.map((s, i) => ({
          id: s,
          label: SIZE_LABEL[i]!,
          print: SIZE_PRINT[i]!,
          figs: [
            { v: pc((r.households[i]! / r.total) * 100), sub: m(r.households[i]!) },
            { v: `${i === 5 ? "about " : ""}${pc((r.people[i]! / people) * 100)}`, sub: m(r.people[i]!) },
          ],
        }))}
      />
    </Study>
  );
}

/* ——— 02 · The section: floors are ages, rooms are living arrangements ——— */

const ARR_LABEL: Record<string, string> = {
  couple_married: "Married or civil partners",
  couple_cohabiting_never_married: "Cohabiting – never married",
  couple_cohabiting_previously_married: "Cohabiting – married before",
  not_in_couple_previously_married: "Not in a couple – married before",
  not_in_couple_never_married: "Not in a couple – never married",
};
const ARR_PRINT: Record<string, Print> = {
  couple_married: "solid",
  couple_cohabiting_never_married: "hatch",
  couple_cohabiting_previously_married: "cross",
  not_in_couple_previously_married: "stipple",
  not_in_couple_never_married: "paper",
};
const ageLabel = (a: string) => a.replace("-", "–");

export function HouseholdSection({ data }: P) {
  const ys = data.section;
  const [year, setYear] = useState(ys.at(-1)?.year ?? "");
  const [hover, setHover] = useState<{ age: string; arr: string } | null>(null);
  const [keyHover, setKeyHover] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);
  const play = () => {
    if (timer.current) clearInterval(timer.current);
    if (playing) { setPlaying(false); return; }
    setPlaying(true);
    let i = 0;
    setYear(ys[0]!.year);
    timer.current = setInterval(() => {
      i += 1;
      if (i >= ys.length) { clearInterval(timer.current!); setPlaying(false); return; }
      setYear(ys[i]!.year);
    }, 900);
  };
  const r = ys.find((y) => y.year === year);
  const from = (
    <>
      ONS – Population estimates by marital status and living arrangements – England and Wales – 2002 to 2025 – people, survey-based estimate.
      A drawn section: each floor is everyone of that age (100% wide, whatever the head count), each room one living arrangement, measured.
      The figure at the right of each floor is the people it holds, so the denominator never disappears. Play steps through the years; the walls move, the floors do not.
      In 2025 ONS moved the youngest band from 16–29 to 18–29 (dashed underline). Arrangements describe couples, not households: this never says who lives with whom.
    </>
  );
  if (!r) return <Study n="03" tab="Living arrangements" title="A section through the population" register="illustrated" from={from}><Missing what="Living arrangements" /></Study>;
  const floors = [...SECTION_AGES].reverse();
  const card = hover
    ? (() => {
        const f = r.floors[hover.age]!;
        const tot = Object.values(f).reduce((t, v) => t + v, 0);
        const v = f[hover.arr] ?? 0;
        const age = hover.age === "16-29" ? r.youngest : hover.age;
        return { head: `Aged ${ageLabel(age)} – England and Wales – ${year}`, rows: [
          { label: ARR_LABEL[hover.arr]!, value: `${pc((v / tot) * 100)} – ${thousands(v)} people`, pattern: readPrint(ARR_PRINT[hover.arr]!) },
          { label: "Everyone this age", value: m(tot, 2) },
        ] };
      })()
    : null;
  return (
    <Study n="03" tab="Living arrangements" title="A section through the population" register="illustrated" from={from}>
      <div className={h.controls}>
        <PlaceSelect label="Year" value={year} options={[...ys].reverse().map((y) => ({ value: y.year, label: y.year }))} onChange={(v) => { if (timer.current) clearInterval(timer.current); setPlaying(false); setYear(v); }} />
        <button type="button" className={h.play} aria-pressed={playing} onClick={play}>{playing ? "Stop" : `Play ${ys[0]!.year}–${ys.at(-1)!.year}`}</button>
      </div>
      <div className={h.section} onMouseLeave={() => setHover(null)}>
        {floors.map((age) => {
          const f = r.floors[age]!;
          const tot = Object.values(f).reduce((t, v) => t + v, 0) || 1;
          const shown = age === "16-29" ? r.youngest : age;
          return (
            <div key={age} className={h.floor}>
              <span className={h.floorAge} data-changed={shown !== age || undefined}>{ageLabel(shown)}</span>
              <div className={h.rooms} role="img" aria-label={`Aged ${ageLabel(shown)}: ${ARRANGEMENTS.map((a) => `${ARR_LABEL[a]} ${pc(((f[a] ?? 0) / tot) * 100)}`).join(", ")}`}>
                {ARRANGEMENTS.map((a) => {
                  const share = ((f[a] ?? 0) / tot) * 100;
                  return (
                    <span
                      key={a}
                      className={`${h.room} ${h[ARR_PRINT[a]!]}`}
                      style={{ flex: `0 0 ${share}%` }}
                      data-on={(hover?.age === age && hover.arr === a) || keyHover === a || undefined}
                      onMouseEnter={() => setHover({ age, arr: a })}
                    >
                      {share >= 7 ? <span className={h.roomTab}>{Math.round(share)}%</span> : null}
                    </span>
                  );
                })}
              </div>
              <span className={h.floorPeople}>{m(tot)}</span>
            </div>
          );
        })}
        <div className={h.ground}>
          <span />
          <span><span>0%</span><span>Everyone of that age – 100%</span></span>
          <span />
        </div>
      </div>
      <div className={h.readoutSlot} aria-live="polite">{card ? <ReadoutCard placement="inline" head={card.head} rows={card.rows} /> : null}</div>
      <Key
        heads={["All ages 16+"]}
        hover={keyHover}
        setHover={setKeyHover}
        rows={ARRANGEMENTS.map((a) => {
          const all = SECTION_AGES.reduce((t, age) => t + (r.floors[age]![a] ?? 0), 0);
          const tot = SECTION_AGES.reduce((t, age) => t + Object.values(r.floors[age]!).reduce((s, v) => s + v, 0), 0);
          return { id: a, label: ARR_LABEL[a]!, print: ARR_PRINT[a]!, figs: [{ v: pc((all / tot) * 100), sub: m(all) }] };
        })}
      />
    </Study>
  );
}

/* ——— 03 · Living with parents at every age ——— */

const PARENT_T = [10, 20, 35, 50, 70, 90];

export function ParentsByAge({ data }: P) {
  const g = data.parents;
  const [sex, setSex] = useState<"all" | "female" | "male">("all");
  const cells = g.cells[sex];
  const sexWord = sex === "all" ? "people" : sex === "female" ? "women" : "men";
  const from = (
    <>
      ONS – Young adults living with their parents – United Kingdom – 1996 to 2025 – single years of age 15 to 34 – LFS estimate.
      Every cell is a share with its own denominator: people of that age living with a parent ÷ all people of that age (both published).
      Ages down, years along, stepped solid tones (two-way grid rule). Read across a row to see one age change; the step where most have left home slides older over thirty years.
      Survey estimates: single-year cells carry wide intervals, so the grid is for pattern, the Data tab for exact values.
    </>
  );
  if (!cells?.length || !g.years.length) return <Study n="04" tab="Living arrangements" title="Still at home, age by age" register="dense" from={from}><Missing what="Young adults living with parents" /></Study>;
  return (
    <Study n="04" tab="Living arrangements" title="Still at home, age by age" register="dense" from={from}>
      <div className={h.controls}>
        <Choice label="Who" value={sex} options={[{ value: "all", label: "Everyone" }, { value: "female", label: "Women" }, { value: "male", label: "Men" }]} onChange={setSex} />
      </div>
      <p className={h.panelTitle}>Living with a parent – share of each age, % – United Kingdom – {g.years[0]} to {g.years.at(-1)}</p>
      <SignedGrid
        label={`Share of ${sexWord} living with a parent, by age and year`}
        rows={g.ages.map((a) => ({ key: a, label: a }))}
        cols={g.years.map((y) => ({ key: y, label: `’${y.slice(2)}` }))}
        value={(r, c) => cells[r]?.[c]?.share ?? null}
        thresholds={PARENT_T}
        format={(v) => String(Math.round(v))}
        unsigned
        describe={(r, c) => {
          const x = cells[r]?.[c];
          return {
            head: `Aged ${g.ages[r]} – ${g.years[c]} – United Kingdom`,
            rows: x
              ? [
                  { label: "Living with a parent", value: pc(x.share) },
                  { label: `${sexWord[0]!.toUpperCase()}${sexWord.slice(1)} with a parent`, value: thousands(x.persons) },
                  { label: `All ${sexWord} aged ${g.ages[r]}`, value: thousands(x.population) },
                ]
              : [{ label: "Living with a parent", value: "No estimate" }],
          };
        }}
      />
    </Study>
  );
}

/* ——— 04 · A hundred children ——— */

const FAM_LABEL: Record<string, string> = {
  married_couple: "Married couple",
  civil_partner_couple: "Civil partner couple",
  cohabiting_opposite_sex: "Cohabiting couple – opposite sex",
  cohabiting_same_sex: "Cohabiting couple – same sex",
  lone_parent: "Lone parent",
};
const FAM_PRINT: Record<string, Print> = { married_couple: "solid", civil_partner_couple: "cross", cohabiting_opposite_sex: "hatch", cohabiting_same_sex: "stipple", lone_parent: "paper" };
const COUNT_LABEL: Record<string, string> = { one: "Only child at home", two: "One of two", three_plus: "One of three or more" };
const COUNT_PRINT: Record<string, Print> = { one: "solid", two: "hatch", three_plus: "paper" };

export function HundredChildren({ data }: P) {
  const ys = data.children;
  const [a, setA] = useState(ys[0]?.year ?? "");
  const [b, setB] = useState(ys.at(-1)?.year ?? "");
  const [split, setSplit] = useState<"family" | "count">("family");
  const [hover, setHover] = useState<string | null>(null);
  const ra = ys.find((y) => y.year === a);
  const rb = ys.find((y) => y.year === b);
  const from = (
    <>
      ONS – Families and households (Tables 3 and 4) – United Kingdom – 1996 to 2025 – dependent children in families – LFS estimate.
      One square = 1% of all dependent children that year, so the two blocks compare shares, not head counts (the counts sit under each block and in the key).
      Squares follow the child, never a household: the second split says how many dependent children share the family, not who the child lives with.
      Parts are checked against the published total before drawing; groups under half a square print no square but keep their key row.
    </>
  );
  if (!ra || !rb) return <Study n="06" tab="Families" title="A hundred children" register="illustrated" from={from}><Missing what="Dependent children" /></Study>;
  const ids = split === "family" ? [...CHILD_FAMILY] : [...CHILD_COUNT];
  const label = split === "family" ? FAM_LABEL : COUNT_LABEL;
  const print = split === "family" ? FAM_PRINT : COUNT_PRINT;
  const parts = (r: typeof ra): Part[] => ids.map((id) => ({ id, label: label[id]!, v: (split === "family" ? r.family : r.count)[id] ?? 0, print: print[id]! }));
  const opts = [...ys].reverse().map((y) => ({ value: y.year, label: y.year }));
  return (
    <Study n="06" tab="Families" title="A hundred children" register="illustrated" from={from}>
      <div className={h.controls}>
        <Choice label="Split by" value={split} options={[{ value: "family", label: "Family they live in" }, { value: "count", label: "Children in the family" }]} onChange={(v) => { setSplit(v); setHover(null); }} />
        <PlaceSelect label="From" value={a} options={opts} onChange={setA} />
        <PlaceSelect label="To" value={b} options={opts} onChange={setB} />
      </div>
      <div className={h.hundreds}>
        <Hundred caption={`Of every 100 children – ${a}`} sub={`${m(ra.total, 2)} dependent children in ${m(ra.families, 2)} families`} parts={parts(ra)} hover={hover} setHover={setHover} />
        <Hundred caption={`Of every 100 children – ${b}`} sub={`${m(rb.total, 2)} dependent children in ${m(rb.families, 2)} families`} parts={parts(rb)} hover={hover} setHover={setHover} />
      </div>
      <Key
        heads={[a, b]}
        hover={hover}
        setHover={setHover}
        rows={ids.map((id) => {
          const fig = (r: typeof ra) => {
            const v = (split === "family" ? r.family : r.count)[id] ?? 0;
            return v ? { v: pc((v / r.total) * 100), sub: thousands(v) } : { v: "–", sub: "no figure" };
          };
          return { id, label: label[id]!, print: print[id]!, figs: [fig(ra), fig(rb)] };
        })}
      />
    </Study>
  );
}
