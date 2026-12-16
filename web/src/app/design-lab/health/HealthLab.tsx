"use client";

/**
 * People › Health — numbered visual lab, round 1 (2026-12-15). Lab only.
 *
 * Studies 01–11 built from shared kit instruments, A–C custom, (BlockSquares, ChangeRows, ToneGrid, GlyphRows)
 * on live Exchange API figures shaped by the Explorer's own health-model. Winners are ported into the
 * Health tabs one at a time once the owner picks them.
 */

import Link from "next/link";
import { useMemo, useState } from "react";
import { BlockSquares } from "@/brand/instrument/BlockSquares";
import { ChangeRows } from "@/brand/instrument/TimeChart";
import { ToneGrid } from "@/brand/instrument/ToneGrid";
import { GlyphRows, type GlyphKey } from "@/brand/instrument/GlyphRows";
import { PEOPLE_GLYPH_PLATES } from "@/brand/Plate";
import { fmtYears, type CauseNation, type DeathSex, type LifeAge, type LifeSex } from "@/brand/people/health-model";
import s from "../housing-inspo/inspo.module.css";
import c from "../economy-counted/counted.module.css";
import a from "../economy-anatomy/anatomy.module.css";
import { Choice, Missing, Study } from "../economy-anatomy/parts";
import type { LabData } from "./data";
import { AvoidableStudy, ConditionGrid, ConditionMap, DisabilityColumns, Staircase, SuicideQuiet } from "./StudiesB";
import { DeprivationStreet, LifeRule, PracticeRegister } from "./Custom";

type P = { data: LabData };

const SEX_OPTIONS: { value: LifeSex; label: string }[] = [
  { value: "female", label: "Females" },
  { value: "male", label: "Males" },
];
const AGE_OPTIONS: { value: LifeAge; label: string }[] = [
  { value: "0", label: "At birth" },
  { value: "65", label: "At 65" },
];
const DEATH_SEX: { value: DeathSex; label: string }[] = [
  { value: "all", label: "All people" },
  { value: "female", label: "Females" },
  { value: "male", label: "Males" },
];
const sexWord = (x: LifeSex) => (x === "female" ? "Females" : "Males");
const one = (v: number) => v.toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/* ——— 01 · A life in years ——— */

function LifeInYears({ data }: P) {
  const [age, setAge] = useState<LifeAge>("0");
  const [place, setPlace] = useState<"uk" | "nations">("uk");
  const rows = data.life.filter((r) => r.age === age && (place === "nations" || r.code === "K02000001"));
  const blocks = rows.map((r) => ({
    id: `${r.code}:${r.sex}`,
    caption: place === "uk" ? sexWord(r.sex) : `${r.place} – ${sexWord(r.sex)}`,
    head: `${r.place} – ${sexWord(r.sex)} – ${r.window}`,
    parts: [
      { id: "healthy", label: "Healthy years", v: r.healthy, print: "solid" as const },
      { id: "poor", label: "Years in poor health", v: r.poor, print: "hatch" as const },
    ],
    readout: [
      { label: "Life expectancy", value: fmtYears(r.life) },
      { label: "Healthy years", value: fmtYears(r.healthy), pattern: "solid" as const },
      { label: "Years in poor health (derived)", value: fmtYears(r.poor), pattern: "hatch" as const },
    ],
  }));
  return (
    <Study
      n="01"
      tab="Life and health"
      title={`A life in years – ${rows[0]?.window ?? ""}`}
      register="illustrated"
      from={
        <>
          ONS – National life tables and Healthy life expectancy, UK – newest window both share. One square is one year of the life
          expectancy {age === "0" ? "at birth" : "at 65"}: solid squares are healthy years, hatched squares the years in poor health
          (life expectancy minus healthy life expectancy, derived). The last square is cut at the exact value. Built from BlockSquares,
          no new instrument. Candidate flagship for Life and health; a life-stage plate could sit at the start of each row.
        </>
      }
    >
      <div className={a.controls}>
        <Choice label="Age" value={age} options={AGE_OPTIONS} onChange={setAge} />
        <Choice
          label="Place"
          value={place}
          options={[
            { value: "uk", label: "United Kingdom" },
            { value: "nations", label: "UK and nations" },
          ]}
          onChange={setPlace}
        />
      </div>
      {blocks.length ? (
        <BlockSquares
          blocks={blocks}
          per={1}
          unit="one year"
          label="Life expectancy counted in years, healthy and in poor health"
          head="Life expectancy"
          keyItems={[
            { print: "solid", label: "Healthy years" },
            { print: "hatch", label: "Years in poor health" },
          ]}
        />
      ) : (
        <Missing what="Life expectancy and healthy life expectancy" />
      )}
    </Study>
  );
}

/* ——— 02 · Then and now ——— */

function ThenAndNow({ data }: P) {
  const [age, setAge] = useState<LifeAge>("0");
  const [sex, setSex] = useState<LifeSex>("female");
  const rows = data.change.filter((r) => r.age === age && r.sex === sex);
  const first = rows[0];
  return (
    <Study
      n="02"
      tab="Life and health"
      title="Life expectancy, then and now – years"
      register="quiet"
      from={
        <>
          ONS – Period expectation of life, UK and constituent countries – first window against the newest, per place. Each nation is read
          against itself; nothing is added. ChangeRows, as used across the kit (open square then, solid square now).
        </>
      }
    >
      <div className={a.controls}>
        <Choice label="Sex" value={sex} options={SEX_OPTIONS} onChange={setSex} />
        <Choice label="Age" value={age} options={AGE_OPTIONS} onChange={setAge} />
      </div>
      {rows.length && first ? (
        <ChangeRows
          rows={rows.map((r) => ({ id: r.code, label: r.place, from: r.from, to: r.to }))}
          fromLabel={first.fromLabel}
          toLabel={first.toLabel}
          format={(v) => `${one(v)} years`}
          axisFormat={(v) => String(Math.round(v))}
          label="Life expectancy in the first and newest window, by place"
        />
      ) : (
        <Missing what="Life expectancy by nation" />
      )}
    </Study>
  );
}

/* ——— 03 · Death rate by age and year ——— */

const RATE_STEPS = [0.2, 0.5, 1, 5, 20, 60];
const SHARE_STEPS = [40, 55, 70, 85, 100, 115];

function AgeYearGrid({ data }: P) {
  const [sex, setSex] = useState<DeathSex>("all");
  const [mode, setMode] = useState<"rate" | "share">("rate");
  const { bands, years, rate } = data.ages;
  const m = rate[sex];
  const firstOf = useMemo(() => {
    const out: Record<string, { y: number; v: number } | undefined> = {};
    for (const b of bands) {
      const y = years.find((yy) => m[b]?.[yy] != null);
      out[b] = y != null ? { y, v: m[b]![y]! } : undefined;
    }
    return out;
  }, [bands, years, m]);
  const value = (b: string, y: number): number | null => {
    const v = m[b]?.[y];
    if (v == null) return null;
    if (mode === "rate") return v;
    const f = firstOf[b];
    return f && f.v > 0 ? (v / f.v) * 100 : null;
  };
  const fmt = mode === "rate" ? (v: number) => (v < 1 ? v.toFixed(2) : one(v)) : (v: number) => `${Math.round(v)}%`;
  if (!bands.length || !years.length) {
    return (
      <Study n="03" tab="Deaths" title="Death rate by age and year" register="dense" from="ONS – Deaths registered in England and Wales, Table 10.">
        <Missing what="Death rates by age group" />
      </Study>
    );
  }
  return (
    <Study
      n="03"
      tab="Deaths"
      title={mode === "rate" ? "Death rate by age and year – per 1,000" : `Death rate by age and year – compared with ${years[0]}`}
      register="dense"
      from={
        <>
          ONS – Deaths registered in England and Wales (Series DR, Table 10) – age-specific rate per 1,000 – registrations. The second
          reading divides each age group by its own first year (British Exchange, derived) so falls show at every age, not just the old.
          ToneGrid, the stepped-tone form approved for Migration 9a.
        </>
      }
    >
      <div className={a.controls}>
        <Choice label="Sex" value={sex} options={DEATH_SEX} onChange={setSex} />
        <Choice
          label="Reading"
          value={mode}
          options={[
            { value: "rate", label: "Rate" },
            { value: "share", label: `Against ${years[0]}` },
          ]}
          onChange={setMode}
        />
      </div>
      <ToneGrid
        label="Death rate by age group and year"
        rowLabel="Age"
        rows={bands.map((b) => ({ key: b, label: b }))}
        cols={years.map((y) => ({ key: String(y), label: String(y), short: y % 5 === 0 ? String(y) : "" }))}
        cell={(r, col) => {
          const v = value(bands[r]!, years[col]!);
          return v == null ? null : { v };
        }}
        thresholds={mode === "rate" ? RATE_STEPS : SHARE_STEPS}
        format={fmt}
        printValues={false}
        legendTitle={mode === "rate" ? "Deaths per 1,000 people" : `Rate as a share of the ${years[0]} rate`}
        describe={(r, col, cell) => `${bands[r]} – ${years[col]} – ${cell ? fmt(cell.v) : "no figure"}`}
        readout={(r, col, cell) =>
          cell
            ? {
                head: `${bands[r]} – ${years[col]}`,
                rows: [
                  { label: "Deaths per 1,000", value: one(m[bands[r]!]![years[col]!]!) },
                  ...(mode === "share" ? [{ label: `Against ${firstOf[bands[r]!]?.y}`, value: fmt(cell.v) }] : []),
                ],
              }
            : null
        }
      />
    </Study>
  );
}

/* ——— 04 · Causes then and now ——— */

function CausesThenNow({ data }: P) {
  const [nation, setNation] = useState<CauseNation>("england");
  const [sex, setSex] = useState<DeathSex>("all");
  const set = data.causes.find((x) => x.nation === nation && x.sex === sex);
  const rows = (set?.rows ?? []).slice(0, 12);
  return (
    <Study
      n="04"
      tab="Deaths › Causes"
      title={`Leading causes, then and now – per 100,000`}
      register="quiet"
      from={
        <>
          ONS – Deaths by cause, England and Wales (Nomis) – age-standardised rate – the twelve largest causes in {set?.toYear}, each
          against its own rate in {set?.fromYear}. Causes overlap and are never added. Coding software changed in 2020 and 2022, so part
          of a change can be coding – that would sit in Notes. Withheld rates are left out of both years. ChangeRows.
        </>
      }
    >
      <div className={a.controls}>
        <Choice
          label="Place"
          value={nation}
          options={[
            { value: "england", label: "England" },
            { value: "wales", label: "Wales" },
          ]}
          onChange={setNation}
        />
        <Choice label="Sex" value={sex} options={DEATH_SEX} onChange={setSex} />
      </div>
      {set && rows.length ? (
        <ChangeRows
          rows={rows}
          fromLabel={String(set.fromYear)}
          toLabel={String(set.toYear)}
          format={one}
          axisFormat={(v) => String(Math.round(v))}
          label="Death rate by leading cause, then and now"
        />
      ) : (
        <Missing what="Deaths by cause" />
      )}
    </Study>
  );
}

/* ——— 05 · Out of 100 patients ——— */

const PATIENT: GlyphKey = { id: "patient", label: "One patient in 100", src: PEOPLE_GLYPH_PLATES.resident.src };

function OutOf100({ data }: P) {
  const rows = data.conditions;
  const year = rows[0]?.year ?? "";
  return (
    <Study
      n="05"
      tab="Long-term conditions"
      title={`Out of 100 patients – ${year}`}
      register="illustrated"
      from={
        <>
          NHS England – Quality and Outcomes Framework, recorded disease prevalence – England – {year}. Each figure is one patient in 100
          on the practice list of the age the register counts (shown on each row: 18+ for depression, 50+ for osteoporosis…). Each row
          stands alone; a person can be on several registers, so rows are never added. Recorded on a GP register, not everyone who has the
          condition. GlyphRows with the standing-person plate for now; a patient plate would be drawn with observatory-imprint.
        </>
      }
    >
      {rows.length ? (
        <GlyphRows
          label="Recorded prevalence of long-term conditions, out of 100 patients"
          rows={rows.map((r) => ({
            key: r.id,
            label: `${r.label} – ${r.group}`,
            counts: { patient: r.v },
            value: `${one(r.v)} in 100`,
            detail: [
              { label: "Recorded prevalence", value: `${one(r.v)}%` },
              { label: "Out of patients aged", value: r.group },
            ],
          }))}
          glyphs={[PATIENT]}
          unit="Each figure – one patient in 100"
          size={22}
          labels="name"
        />
      ) : (
        <Missing what="Recorded disease prevalence" />
      )}
    </Study>
  );
}

export function HealthLab({ data }: P) {
  return (
    <main className={s.page}>
      <nav>
        <Link href="/design-lab">← Design lab</Link>
        <span>People › Health and health outcomes · Visual lab · live from the Exchange API</span>
      </nav>
      <header className={s.header}>
        <p className={s.eyebrow}>People · Health and health outcomes</p>
        <h1>How long, and how well</h1>
        <p className={a.lede}>Round 1 – eleven studies from the shared kit and three custom ones (A–C), on live figures. Pick, push or drop each one.</p>
      </header>
      {data.failed.length ? (
        <p className={a.missing}>Incomplete load – these API calls failed after retries: {data.failed.join(", ")}.</p>
      ) : null}
      <p className={c.section}>Life and health</p>
      <div className={c.grid}>
        <LifeInYears data={data} />
        <ThenAndNow data={data} />
        <LifeRule data={data} />
      </div>
      <p className={c.section}>Deaths</p>
      <div className={c.grid}>
        <AgeYearGrid data={data} />
        <CausesThenNow data={data} />
      </div>
      <p className={c.section}>Long-term conditions</p>
      <div className={c.grid}>
        <OutOf100 data={data} />
        <ConditionGrid data={data} />
        <ConditionMap data={data} />
        <PracticeRegister data={data} />
      </div>
      <p className={c.section}>Disability</p>
      <div className={c.grid}>
        <DisabilityColumns data={data} />
      </div>
      <p className={c.section}>Rich and poor areas</p>
      <div className={c.grid}>
        <Staircase data={data} />
        <DeprivationStreet data={data} />
        <AvoidableStudy data={data} />
      </div>
      <p className={c.section}>Mental health</p>
      <div className={c.grid}>
        <SuicideQuiet data={data} />
      </div>
    </main>
  );
}
