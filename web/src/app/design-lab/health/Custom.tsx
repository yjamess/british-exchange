"use client";

/**
 * Health lab custom studies A–C. A and B are new forms (a measuring rule; a street of plates);
 * C is BlockSquares counted out of 100. Lab only — a pick would become a shared or sector instrument.
 */

import { useState } from "react";
import { BlockSquares } from "@/brand/instrument/BlockSquares";
import { DWELLING_PLATES } from "@/brand/Plate";
import { fmtYears, type LifeAge, type LifeSex } from "@/brand/people/health-model";
import st from "@/brand/instrument/stepRows.module.css";
import a from "../economy-anatomy/anatomy.module.css";
import { Choice, Missing, Study } from "../economy-anatomy/parts";
import type { LabData } from "./data";
import { one } from "./StudiesB";
import k from "./custom.module.css";

type P = { data: LabData };

const SEX: { value: LifeSex; label: string }[] = [
  { value: "female", label: "Females" },
  { value: "male", label: "Males" },
];
const AGE: { value: LifeAge; label: string }[] = [
  { value: "0", label: "At birth" },
  { value: "65", label: "At 65" },
];

/* ——— A · Life rule ——— */

type RuleRow = { id: string; label: string; sub: string; healthy: number; life: number };

export function LifeRule({ data }: P) {
  const [sex, setSex] = useState<LifeSex>("female");
  const [age, setAge] = useState<LifeAge>("0");
  const [place, setPlace] = useState("K02000001");
  const start = age === "0" ? 0 : 65;
  const span = 100 - start;
  const you = data.life.find((r) => r.code === place && r.sex === sex && r.age === age);
  const hle = data.dep.by[`healthy|${sex}|${age}`];
  const le = data.dep.by[`life|${sex}|${age}`];
  const tenth = (g: number) => {
    const h = hle?.groups.find((x) => x.group === g)?.v;
    const l = le?.groups.find((x) => x.group === g)?.v;
    return h != null && l != null ? { healthy: h, life: l } : null;
  };
  const most = tenth(1);
  const least = tenth(10);
  const rows: RuleRow[] = [
    ...(you ? [{ id: "you", label: `${you.place} – ${sex === "female" ? "Females" : "Males"}`, sub: you.window, healthy: you.healthy, life: you.life }] : []),
    ...(most ? [{ id: "most", label: "Most deprived tenth", sub: `England – ${hle!.window}`, ...most }] : []),
    ...(least ? [{ id: "least", label: "Least deprived tenth", sub: `England – ${hle!.window}`, ...least }] : []),
  ];
  const x = (years: number) => `${(years / span) * 100}%`;
  return (
    <Study
      n="A"
      tab="Life and health · custom"
      title="Life rule"
      register="illustrated"
      from={
        <>
          ONS – National life tables, Healthy life expectancy, and Health state life expectancies by IMD. An engraved rule in years, from the
          chosen age to 100. The solid bar runs to the end of the healthy years, the hatched bar to the end of life expectancy. Under your
          place, England&apos;s most and least deprived tenths on the same rule, so the deprivation gap is a distance you can measure. Hatch from
          StepRows; the ruler ticks are the only new mark.
        </>
      }
    >
      <div className={a.controls}>
        <Choice label="Sex" value={sex} options={SEX} onChange={setSex} />
        <Choice label="Age" value={age} options={AGE} onChange={setAge} />
        <Choice
          label="Place"
          value={place}
          options={[
            { value: "K02000001", label: "UK" },
            { value: "E92000001", label: "England" },
            { value: "W92000004", label: "Wales" },
            { value: "S92000003", label: "Scotland" },
            { value: "N92000002", label: "N. Ireland" },
          ]}
          onChange={setPlace}
        />
      </div>
      {rows.length ? (
        <div className={k.rule} style={{ ["--year" as string]: `calc(100% / ${span})` }}>
          <div className={k.ruleRow}>
            <span />
            <div className={k.scale} aria-hidden="true">
              {Array.from({ length: span / 10 + 1 }, (_, i) => start + i * 10)
                .filter((v) => v % 10 === 0)
                .map((v) => (
                  <span key={v} style={{ left: x(v - start) }}>
                    {v}
                  </span>
                ))}
            </div>
            <span />
          </div>
          {rows.map((r) => (
            <div key={r.id} className={k.ruleRow} role="img" aria-label={`${r.label}: ${one(r.healthy)} healthy years, ${one(r.life - r.healthy)} in poor health, life expectancy ${one(r.life)}`}>
              <span>
                {r.label}
                <small>{r.sub}</small>
              </span>
              <span className={k.track}>
                <i className={st.step} style={{ left: 0, width: x(r.life) }} />
                <i className={k.healthy} style={{ left: 0, width: x(r.healthy) }} />
              </span>
              <span style={{ textAlign: "right" }}>
                <b>to {one(start + r.life)}</b>
                <small>
                  {one(r.healthy)} healthy – {one(r.life - r.healthy)} poor
                </small>
              </span>
            </div>
          ))}
          <div className={st.key}>
            <span>
              <i aria-hidden="true" />
              Healthy years
            </span>
            <span>
              <i aria-hidden="true" data-step="" />
              Years in poor health
            </span>
          </div>
        </div>
      ) : (
        <Missing what="Life expectancy and healthy life expectancy" />
      )}
    </Study>
  );
}

/* ——— B · Deprivation street ——— */

export function DeprivationStreet({ data }: P) {
  const [sex, setSex] = useState<LifeSex>("female");
  const [on, setOn] = useState<number | null>(1);
  const hle = data.dep.by[`healthy|${sex}|0`];
  const le = data.dep.by[`life|${sex}|0`];
  const av = data.avoidable[sex];
  const max = Math.max(...(le?.groups.map((g) => g.v) ?? [1]));
  const pick = on != null ? { h: hle?.groups.find((g) => g.group === on)?.v, l: le?.groups.find((g) => g.group === on)?.v, a: av?.groups.find((g) => g.group === on)?.v } : null;
  return (
    <Study
      n="B"
      tab="Rich and poor areas · custom"
      title={`A street of ten – healthy life expectancy at birth – ${hle?.window ?? ""}`}
      register="illustrated"
      from={
        <>
          ONS – Health state life expectancies by IMD, and Avoidable mortality by deprivation – England. Ten terraces, most deprived on the
          left, each standing on a column the height of its healthy life expectancy from zero. Choose a house for its register card. The
          terrace plate is the Housing specimen standing in; a set of streets at different levels of deprivation would be drawn with
          observatory-imprint. Avoidable deaths use the same tenths but their own index year ({av?.index}).
        </>
      }
    >
      <div className={a.controls}>
        <Choice label="Sex" value={sex} options={SEX} onChange={setSex} />
      </div>
      {hle ? (
        <>
          <div className={k.street} style={{ height: "18rem" }}>
            {hle.groups.map((g) => (
              <button key={g.group} type="button" className={k.house} aria-pressed={on === g.group} onClick={() => setOn(on === g.group ? null : g.group)}>
                <span className={k.houseValue}>{one(g.v)}</span>
                <span className={k.plate} style={{ maskImage: `url(${DWELLING_PLATES.terraced.src})`, WebkitMaskImage: `url(${DWELLING_PLATES.terraced.src})` }} />
                <span className={k.column} style={{ height: `${(g.v / max) * 11}rem` }} />
              </button>
            ))}
          </div>
          <div className={k.streetLabels}>
            {hle.groups.map((g) => (
              <span key={g.group}>{g.group === 1 ? "Most" : g.group === 10 ? "Least" : g.group}</span>
            ))}
          </div>
          {pick ? (
            <div className={k.register}>
              <p className={k.registerHead}>Deprivation tenth {on} of 10</p>
              <div>
                <span>Healthy life expectancy</span>
                <b>{pick.h != null ? fmtYears(pick.h) : "—"}</b>
              </div>
              <div>
                <span>Life expectancy</span>
                <b>{pick.l != null ? fmtYears(pick.l) : "—"}</b>
              </div>
              <div>
                <span>Avoidable deaths, under 75 – {av?.year}</span>
                <b>{pick.a != null ? `${Math.round(pick.a)} per 100,000` : "—"}</b>
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <Missing what="Healthy life expectancy by deprivation" />
      )}
    </Study>
  );
}

/* ——— C · Practice register ——— */

export function PracticeRegister({ data }: P) {
  const list = data.conditions.slice(0, 8);
  const [id, setId] = useState(list[0]?.id ?? "");
  const c = data.conditions.find((x) => x.id === id);
  return (
    <Study
      n="C"
      tab="Long-term conditions · custom"
      title={`A practice list of 100 – ${c?.year ?? ""}`}
      register="illustrated"
      from={
        <>
          NHS England – QOF recorded prevalence – England. One hundred patients of the register&apos;s age; the patients on the chosen register
          are struck solid. Flip one condition at a time: a person can be on several registers, so they are never stacked. BlockSquares at
          one patient a square; the custom part would be a ruled register card with condition tabs.
        </>
      }
    >
      <div className={a.controls}>
        <Choice label="Register" value={id} options={list.map((x) => ({ value: x.id, label: x.label }))} onChange={setId} />
      </div>
      {c ? (
        <BlockSquares
          blocks={[
            {
              id: c.id,
              caption: `${c.label} – patients aged ${c.group}`,
              parts: [
                { id: "on", label: "On the register", v: c.v, print: "solid" },
                { id: "off", label: "Not on the register", v: 100 - c.v, print: "paper" },
              ],
              readout: [
                { label: "On the register", value: `${one(c.v)} in 100`, pattern: "solid" },
                { label: "Out of patients aged", value: c.group },
              ],
            },
          ]}
          per={1}
          unit="one patient"
          label={`${c.label}: patients on the register out of 100`}
          head="Practice list"
          keyItems={[
            { print: "solid", label: "On the register" },
            { print: "paper", label: "Not on the register" },
          ]}
        />
      ) : (
        <Missing what="Recorded disease prevalence" />
      )}
    </Study>
  );
}
