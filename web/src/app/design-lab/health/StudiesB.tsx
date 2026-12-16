"use client";

/** Health lab studies 06–11 — shared kit instruments only (ToneGrid, RegionMap, LabelledColumns). */

import { useState } from "react";
import { ToneGrid } from "@/brand/instrument/ToneGrid";
import { LabelledColumns } from "@/brand/instrument/LabelledColumns";
import { RegionMap } from "@/brand/map/RegionMap";
import { CAUSE_SUPPORT, type DeathSex, type LifeAge, type LifeSex } from "@/brand/people/health-model";
import a from "../economy-anatomy/anatomy.module.css";
import { Choice, Missing, Study } from "../economy-anatomy/parts";
import type { LabData } from "./data";

type P = { data: LabData };

export const one = (v: number) => v.toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const SEX: { value: LifeSex; label: string }[] = [
  { value: "female", label: "Females" },
  { value: "male", label: "Males" },
];
const DEATH_SEX: { value: DeathSex; label: string }[] = [{ value: "all", label: "All people" }, ...SEX];
const tenthLabel = (g: number, n = 10) => (g === 1 ? "Most" : g === n ? "Least" : String(g));

/* ——— 06 · Conditions by year ——— */

export function ConditionGrid({ data }: P) {
  const { years, rows } = data.conditionYears;
  if (!rows.length) {
    return (
      <Study n="06" tab="Long-term conditions" title="Conditions by year" register="dense" from="NHS England – QOF.">
        <Missing what="Recorded disease prevalence" />
      </Study>
    );
  }
  return (
    <Study
      n="06"
      tab="Long-term conditions"
      title="Recorded prevalence by year – %"
      register="dense"
      from={
        <>
          NHS England – Quality and Outcomes Framework – England – {years[0]} to {years.at(-1)}. Each condition is read along its own row;
          a register that changed its rules (obesity, depression) can jump in one year. ToneGrid with values printed. Conditions are never
          added.
        </>
      }
    >
      <ToneGrid
        label="Recorded prevalence by condition and year"
        rowLabel="Condition"
        rows={rows.map((r) => ({ key: r.id, label: r.label }))}
        cols={years.map((y) => ({ key: y, label: y, short: y.length > 4 ? `${y.slice(2, 4)}/${y.slice(-2)}` : y }))}
        cell={(r, col) => {
          const v = rows[r]!.byYear[years[col]!];
          return v == null ? null : { v };
        }}
        thresholds={[1, 2, 4, 6, 9, 12]}
        format={(v) => `${one(v)}%`}
        cellFormat={one}
        legendTitle="Recorded prevalence – % of patients"
        describe={(r, col, c) => `${rows[r]!.label} – ${years[col]} – ${c ? `${one(c.v)}%` : "no figure"}`}
        readout={(r, col, c) => (c ? { head: `${rows[r]!.label} – ${years[col]}`, rows: [{ label: "Recorded prevalence", value: `${one(c.v)}%` }] } : null)}
      />
    </Study>
  );
}

/* ——— 07 · One condition across NHS regions ——— */

export function ConditionMap({ data }: P) {
  const ids = data.conditions.slice(0, 6).map((c) => c.id).filter((id) => data.conditionRegions[id]);
  const [cond, setCond] = useState(ids[0] ?? "");
  const [sel, setSel] = useState<string | null>(null);
  const set = data.conditionRegions[cond];
  const label = data.conditions.find((c) => c.id === cond)?.label ?? cond;
  const map = (set?.regions ?? []).flatMap((r) => r.ons.map((code) => ({ code, value: r.v, display: `${r.label} – ${one(r.v)}%` })));
  return (
    <Study
      n="07"
      tab="Long-term conditions"
      title={`${label} by NHS region – %`}
      register="illustrated"
      from={
        <>
          NHS England – QOF – NHS England regions – {set?.year}. NHS regions are drawn on the ONS region shapes they cover: Midlands paints
          both East and West Midlands, North East and Yorkshire paints both, with one value each. That shortcut would need saying in Notes
          or an NHS-region outline. RegionMap.
        </>
      }
    >
      <div className={a.controls}>
        <Choice label="Condition" value={cond} options={ids.map((id) => ({ value: id, label: data.conditions.find((c) => c.id === id)!.label }))} onChange={setCond} />
      </div>
      {map.length ? (
        <RegionMap
          data={map}
          selected={sel}
          onSelect={(code) => setSel(code === sel ? null : code)}
          label={`${label}, recorded prevalence by NHS region`}
          legendFormat={(v) => `${one(v)}%`}
          legendUnit="patients on the register"
          size="panel"
        />
      ) : (
        <Missing what="Recorded prevalence by NHS region" />
      )}
    </Study>
  );
}

/* ——— 08 · Disability, year by year ——— */

export function DisabilityColumns({ data }: P) {
  const [sex, setSex] = useState<"all" | "female" | "male">("all");
  const cols = data.disability[sex];
  return (
    <Study
      n="08"
      tab="Disability"
      title="People with a disability – %"
      register="quiet"
      from={
        <>
          DWP – Family Resources Survey – United Kingdom – survey estimate, Equality Act definition, not age-standardised. LabelledColumns,
          the bar form the owner approved for every bar chart.
        </>
      }
    >
      <div className={a.controls}>
        <Choice label="Sex" value={sex} options={DEATH_SEX} onChange={setSex} />
      </div>
      {cols.length ? (
        <LabelledColumns columns={cols} format={(v) => `${Math.round(v)}%`} label="Share of people with a disability, by year" readoutLabel="People with a disability" />
      ) : (
        <Missing what="Disability prevalence" />
      )}
    </Study>
  );
}

/* ——— 09 · The deprivation staircase ——— */

export function Staircase({ data }: P) {
  const [measure, setMeasure] = useState<"healthy" | "life">("healthy");
  const [sex, setSex] = useState<LifeSex>("female");
  const [age, setAge] = useState<LifeAge>("0");
  const d = data.dep.by[`${measure}|${sex}|${age}`];
  return (
    <Study
      n="09"
      tab="Rich and poor areas"
      title={`${measure === "healthy" ? "Healthy life expectancy" : "Life expectancy"} by deprivation tenth – ${d?.window ?? ""}`}
      register="illustrated"
      from={
        <>
          ONS – Health state life expectancies by national deprivation (IMD) – England – {d?.index}. Most deprived tenth on the left, least
          on the right. The published gap between them is {d?.range != null ? `${one(d.range)} years` : "not published for this choice"}.
          LabelledColumns; study B puts a street plate on each column.
        </>
      }
    >
      <div className={a.controls}>
        <Choice
          label="Measure"
          value={measure}
          options={[
            { value: "healthy", label: "Healthy life expectancy" },
            { value: "life", label: "Life expectancy" },
          ]}
          onChange={setMeasure}
        />
        <Choice label="Sex" value={sex} options={SEX} onChange={setSex} />
        <Choice
          label="Age"
          value={age}
          options={[
            { value: "0", label: "At birth" },
            { value: "65", label: "At 65" },
          ]}
          onChange={setAge}
        />
      </div>
      {d ? (
        <LabelledColumns
          columns={d.groups.map((g) => ({ id: String(g.group), label: tenthLabel(g.group), v: g.v, head: `Deprivation tenth ${g.group} of 10` }))}
          format={(v) => one(v)}
          label="Years by deprivation tenth, most to least deprived"
          readoutLabel="Years"
        />
      ) : (
        <Missing what="Life expectancy by deprivation" />
      )}
    </Study>
  );
}

/* ——— 10 · Avoidable deaths staircase + tenth × year ——— */

export function AvoidableStudy({ data }: P) {
  const [sex, setSex] = useState<LifeSex>("female");
  const d = data.avoidable[sex];
  return (
    <Study
      n="10"
      tab="Avoidable deaths"
      title={`Avoidable deaths by deprivation tenth – per 100,000`}
      register="dense"
      from={
        <>
          ONS – Avoidable mortality by deprivation – England – under 75s, age-standardised – {d?.index}. The same staircase as study 09
          (most deprived left), then every tenth by year in stepped tones. A line of the grid crosses index changes as published.
        </>
      }
    >
      <div className={a.controls}>
        <Choice label="Sex" value={sex} options={SEX} onChange={setSex} />
      </div>
      {d ? (
        <>
          <LabelledColumns
            columns={d.groups.map((g) => ({ id: String(g.group), label: tenthLabel(g.group), v: g.v, head: `Deprivation tenth ${g.group} of 10 – ${d.year}` }))}
            format={(v) => String(Math.round(v))}
            label="Avoidable death rate by deprivation tenth"
            readoutLabel="Deaths per 100,000"
          />
          <div style={{ marginTop: "var(--bo-s5)" }}>
            <ToneGrid
              label="Avoidable death rate by tenth and year"
              rowLabel="Tenth"
              rows={Array.from({ length: 10 }, (_, i) => ({ key: String(i + 1), label: i === 0 ? "Most deprived" : i === 9 ? "Least deprived" : `${i + 1}` }))}
              cols={d.grid.years.map((y) => ({ key: String(y), label: String(y), short: y % 2 === 0 ? String(y) : "" }))}
              cell={(r, col) => {
                const v = d.grid.byGroup[r + 1]?.[d.grid.years[col]!];
                return v == null ? null : { v };
              }}
              thresholds={[100, 150, 200, 250, 300, 400]}
              format={(v) => String(Math.round(v))}
              printValues={false}
              legendTitle="Avoidable deaths per 100,000"
              describe={(r, col, c) => `Tenth ${r + 1} – ${d.grid.years[col]} – ${c ? Math.round(c.v) : "no figure"}`}
              readout={(r, col, c) => (c ? { head: `Tenth ${r + 1} – ${d.grid.years[col]}`, rows: [{ label: "Deaths per 100,000", value: one(c.v) }] } : null)}
            />
          </div>
        </>
      ) : (
        <Missing what="Avoidable mortality by deprivation" />
      )}
    </Study>
  );
}

/* ——— 11 · Mental health, kept quiet ——— */

export function SuicideQuiet({ data }: P) {
  const [place, setPlace] = useState("E92000001");
  const [sex, setSex] = useState<DeathSex>("all");
  const [sel, setSel] = useState<string | null>(null);
  const cols = data.suicide.lines[place]?.[sex] ?? [];
  const reg = data.suicide.regions[sex];
  return (
    <Study
      n="11"
      tab="Mental health"
      title="Suicide rate – per 100,000"
      register="quiet"
      from={
        <>
          ONS – Suicides in England and Wales – age-standardised rate – registrations. Deliberately quiet: no figures of people, no plates,
          no ranking words. Columns by year, then English regions for {reg.year}. The support line stays with the figure. LabelledColumns +
          RegionMap.
        </>
      }
    >
      <div className={a.controls}>
        <Choice
          label="Place"
          value={place}
          options={[
            { value: "E92000001", label: "England" },
            { value: "W92000004", label: "Wales" },
          ]}
          onChange={setPlace}
        />
        <Choice label="Sex" value={sex} options={DEATH_SEX} onChange={setSex} />
      </div>
      {cols.length ? (
        <LabelledColumns columns={cols} format={one} label="Suicide rate by year" readoutLabel="Per 100,000" />
      ) : (
        <Missing what="Suicide rates" />
      )}
      {reg.rows.length ? (
        <div style={{ marginTop: "var(--bo-s5)" }}>
          <RegionMap
            data={reg.rows.map((r) => ({ code: r.code, value: r.v, display: one(r.v) }))}
            selected={sel}
            onSelect={(code) => setSel(code === sel ? null : code)}
            label={`Suicide rate by English region, ${reg.year}`}
            legendFormat={one}
            legendUnit="per 100,000"
            size="panel"
          />
        </div>
      ) : null}
      <p className={a.lede}>{CAUSE_SUPPORT}</p>
    </Study>
  );
}
