"use client";

/**
 * Domain 07 — Energy.
 * Explorer shell: ControlRow menus → stack (cutaway + RankBars + trend).
 * The engraved house stays as the signature instrument; band mix, heating,
 * insulation and improvement sit under it as full-width panels — not a second
 * column. Method and survey jargon live in References. Full tables on Data.
 */

import { useMemo } from "react";
import {
  ControlRow,
  EmptyStage,
  MenuControl,
  RankBars,
  ResetButton,
  TimeChart,
  explorerClasses as tc,
} from "../../..";
import gen from "../../../energy/generation.module.css";
import { HomeCutaway3D } from "./cutaway/HomeCutaway3D";
import { ENGLAND, archetypesOf, areasOf, slice, type Cell } from "./cutaway/evidence";
import { BASIS, FEATURES, TENURES } from "./cutaway/features";
import type { Evidence } from "./cutaway/useEvidence";
import { UnavailableControl } from "./parts";
import type { EnergyCat, EnergyState, QualityFoot } from "./state";
import { ENERGY_CAT_OPTIONS } from "./state";
import h from "./insideHomes.module.css";

type Cat = "bands" | "heating" | "insulation" | "improvement";
const CATS: { id: Cat; label: string; focus: string }[] = [
  { id: "bands", label: "Band mix", focus: "rating" },
  { id: "heating", label: "Heating", focus: "boiler" },
  { id: "insulation", label: "Insulation", focus: "loft" },
  { id: "improvement", label: "Improvement potential", focus: "rating" },
];
const ENERGY = FEATURES.filter((f) => f.layer === "energy");
const BANDS = [
  { series: "band-a-b", label: "Bands A–B" },
  { series: "band-c", label: "Band C" },
  { series: "band-d", label: "Band D" },
  { series: "band-e", label: "Band E" },
  { series: "band-f", label: "Band F" },
  { series: "band-g", label: "Band G" },
];
const HEATING = [
  { series: "central-heating", label: "Central heating" },
  { series: "condensing-boiler", label: "Condensing boiler" },
  { series: "room-heater", label: "Room heaters only" },
];
const INSULATION = [
  { series: "loft-200mm-plus", label: "Loft insulation ≥ 200mm" },
  { series: "wall-insulation-annex", label: "Insulated walls" },
  { series: "full-double-glazing", label: "Full double glazing" },
];
const IMPROVE = [
  { series: "already-band-c-or-above", label: "Already band C or above" },
  { series: "improvable-to-band-c", label: "Could reach band C" },
  { series: "cannot-reach-band-c", label: "Cannot reach band C" },
];

const pct = (v: number | null | undefined) => (v == null ? "—" : `${v.toFixed(1)}%`);

const TABLES: Record<Cat, string> = {
  bands: "DA7101 – DA7102",
  heating: "DA6101",
  insulation: "DA6201 – AT2.9",
  improvement: "AT2.13 – AT2.14",
};

const IND = "ehs-energy-efficiency-bands";
const indFor: Record<EnergyCat, string> = {
  bands: IND,
  heating: "ehs-heating",
  insulation: "ehs-insulation",
  improvement: "ehs-energy-improvement",
};
const seriesFor: Record<EnergyCat, string> = {
  bands: "band-a-b-c",
  heating: "condensing-boiler",
  insulation: "loft-200mm-plus",
  improvement: "improvable-to-band-c",
};

export function energyViewFoot(state: EnergyState, evidence: Evidence | null): QualityFoot {
  const cells = evidence?.cells ?? [];
  const archetypes = archetypesOf(cells, IND, "band-a-b-c");
  const areas = areasOf(cells, IND, "band-a-b-c");
  const arch = state.cat === "bands" && archetypes.some((a) => a.value === state.archetype) ? state.archetype : "";
  const ar = state.cat === "bands" && !arch && areas.some((a) => a.value === state.area) ? state.area : ENGLAND;
  const base = slice(cells, indFor[state.cat], seriesFor[state.cat], { archetype: arch, area: ar });
  const years = [...new Set(base.map((c) => c.year))].sort((a, b) => a - b);
  const y = state.year != null && years.includes(state.year) ? state.year : (years[years.length - 1] ?? null);
  const tenures = TENURES.filter((t) => base.some((c) => c.year === y && c.tenure === t.id));
  const t = tenures.some((x) => x.id === state.tenure) ? state.tenure : (tenures[0]?.id ?? "all-tenures");
  const scope = arch ? archetypes.find((a) => a.value === arch)?.label : ar === ENGLAND ? "England" : areas.find((a) => a.value === ar)?.label;
  const tenureLabel = TENURES.find((x) => x.id === t)?.label ?? "All tenures";
  const publisher = evidence?.sources[indFor[state.cat]]?.publisher ?? "MHCLG – English Housing Survey";
  const cell = base.find((c) => c.year === y && c.tenure === t);
  return {
    definition:
      "Ratings here are English Housing Survey models of a representative sample — not the EPC certificate register (Map › Local authorities).",
    method: [
      years.length > 0 ? `Coverage. ${scope ?? "England"} – ${years[0]}–${years[years.length - 1]} – ${tenureLabel}.` : "",
      state.cat === "bands" ? "Method break at 2012 (SAP 2009 to SAP 2012)." : "",
      state.cat === "insulation" ? "The loft share is of dwellings with lofts." : "",
      state.cat === "improvement"
        ? "The reach-band-C shares and the mean cost are modelled. They depend on the survey's assumptions."
        : BASIS["survey-estimate"].note,
      state.cat === "improvement" ? BASIS["modelled-derived"].note : "",
      cell?.n
        ? `${cell.n.toLocaleString("en-GB")} surveyed – unweighted base, not a confidence interval.`
        : state.cat !== "improvement"
          ? "No confidence interval is published for this cell."
          : "",
      "The cutaway is illustrative. It does not describe any particular property.",
      "The full energy tables are on Data.",
    ].filter(Boolean),
    source: `${publisher} – ${TABLES[state.cat]} – England`,
    dataHref: `/data#${indFor[state.cat]}`,
  };
}

type EnergyShared = {
  state: EnergyState;
  onChange: (next: Partial<EnergyState>) => void;
  evidence: Evidence | null;
  failed: boolean;
};

export function EnergyViewControls({ state, onChange, evidence, failed }: EnergyShared) {
  const cells = useMemo(() => evidence?.cells ?? [], [evidence]);
  const archetypes = useMemo(() => archetypesOf(cells, IND, "band-a-b-c"), [cells]);
  const areas = useMemo(() => areasOf(cells, IND, "band-a-b-c"), [cells]);
  const cat = state.cat;
  const arch = cat === "bands" && archetypes.some((a) => a.value === state.archetype) ? state.archetype : "";
  const ar = cat === "bands" && !arch && areas.some((a) => a.value === state.area) ? state.area : ENGLAND;
  const base = slice(cells, indFor[cat], seriesFor[cat], { archetype: arch, area: ar });
  const years = [...new Set(base.map((c) => c.year))].sort((a, b) => a - b);
  const y = state.year != null && years.includes(state.year) ? state.year : (years[years.length - 1] ?? null);
  const tenures = TENURES.filter((t) => base.some((c) => c.year === y && c.tenure === t.id));
  const t = tenures.some((x) => x.id === state.tenure) ? state.tenure : (tenures[0]?.id ?? "all-tenures");
  const dirty =
    cat !== "bands" || state.archetype !== "" || state.area !== ENGLAND || state.tenure !== "all-tenures" || state.year != null;

  return (
    <ControlRow label="Energy controls">
      <MenuControl
        label="Category"
        value={cat}
        options={ENERGY_CAT_OPTIONS}
        onChange={(v) => onChange({ cat: v, focus: null })}
      />
      {cat === "bands" &&
        (archetypes.length > 0 ? (
          <MenuControl
            label="Dwelling archetype"
            value={arch}
            options={[{ value: "", label: "All dwellings" }, ...archetypes.map((a) => ({ value: a.value, label: a.label }))]}
            onChange={(v) => onChange({ archetype: v, ...(v ? { area: ENGLAND } : {}) })}
          />
        ) : (
          <UnavailableControl label="Dwelling archetype" reason={evidence ? "Not published for this measure" : "Loading…"} />
        ))}
      {cat === "bands" && areas.length > 0 && (
        <MenuControl
          label="Area"
          value={ar}
          options={[{ value: ENGLAND, label: "England" }, ...areas.map((a) => ({ value: a.value, label: a.label }))]}
          onChange={(v) => onChange({ area: v, ...(v !== ENGLAND ? { archetype: "" } : {}) })}
        />
      )}
      {tenures.length === 1 ? (
        <UnavailableControl label="Tenure" reason={`${tenures[0]!.label} only`} />
      ) : tenures.length > 0 ? (
        <MenuControl
          label="Tenure"
          value={t}
          options={tenures.map((x) => ({ value: x.id, label: x.label }))}
          onChange={(v) => onChange({ tenure: v })}
        />
      ) : (
        <UnavailableControl label="Tenure" reason={evidence ? "Not published for this category" : "Loading…"} />
      )}
      {years.length === 1 && y != null ? (
        <UnavailableControl label="Period" reason={`${y} only`} />
      ) : years.length > 0 && y != null ? (
        <MenuControl
          label="Period"
          value={String(y)}
          options={[...years].reverse().map((v) => ({ value: String(v), label: String(v) }))}
          onChange={(v) => onChange({ year: Number(v) })}
        />
      ) : (
        <UnavailableControl label="Period" reason={failed ? "Evidence unavailable." : "Loading…"} />
      )}
      {dirty && (
        <ResetButton
          onClick={() =>
            onChange({ cat: "bands", archetype: "", area: ENGLAND, tenure: "all-tenures", year: null, focus: null })
          }
        />
      )}
    </ControlRow>
  );
}

export function EnergyView({ state, onChange, evidence, failed }: EnergyShared) {
  const cells = useMemo(() => evidence?.cells ?? [], [evidence]);
  const cat = state.cat;
  const archetypes = useMemo(() => archetypesOf(cells, IND, "band-a-b-c"), [cells]);
  const areas = useMemo(() => areasOf(cells, IND, "band-a-b-c"), [cells]);
  const arch = cat === "bands" && archetypes.some((a) => a.value === state.archetype) ? state.archetype : "";
  const ar = cat === "bands" && !arch && areas.some((a) => a.value === state.area) ? state.area : ENGLAND;
  const sel = { archetype: arch, area: ar };

  const at = (ind: string, series: string, yy: number | null, tt: string): Cell | undefined =>
    slice(cells, ind, series, sel).find((c) => c.year === yy && c.tenure === tt);

  const base = slice(cells, indFor[cat], seriesFor[cat], sel);
  const years = [...new Set(base.map((c) => c.year))].sort((a, b) => a - b);
  const y = state.year != null && years.includes(state.year) ? state.year : (years[years.length - 1] ?? null);
  const tenures = TENURES.filter((t) => base.some((c) => c.year === y && c.tenure === t.id));
  const t = tenures.some((x) => x.id === state.tenure) ? state.tenure : (tenures[0]?.id ?? "all-tenures");

  const annValues = useMemo(() => {
    const out: Record<string, string> = {};
    for (const f of ENERGY) {
      // Same scope as the title: the chosen region or archetype, not always England.
      const s = slice(cells, f.ind, f.series, { archetype: arch, area: ar }).filter((c) => c.v != null);
      const ys = [...new Set(s.map((c) => c.year))].sort((a, b) => a - b);
      const yy = ys.filter((v) => y == null || v <= y).at(-1);
      const c = s.find((x) => x.year === yy && x.tenure === t) ?? s.find((x) => x.year === yy && x.tenure === "all-tenures");
      out[f.id] = evidence ? pct(c?.v) : "…";
    }
    return out;
  }, [cells, evidence, arch, ar, t, y]);

  const rows = (ind: string, list: { series: string; label: string }[]) =>
    list.flatMap((it) => {
      const c = at(ind, it.series, y, t);
      return c?.v != null ? [{ id: it.series, label: it.label, v: c.v }] : [];
    });
  const trendOf = (ind: string, series: string) =>
    slice(cells, ind, series, sel)
      .filter((c) => c.tenure === t && c.v != null)
      .sort((a, b) => a.t - b.t)
      .map((c) => ({ t: c.year, v: c.v! }));

  const cost = at("ehs-energy-improvement", "mean-cost-to-band-c", y, t);
  const focus = state.focus ?? CATS.find((c) => c.id === cat)!.focus;
  const tenureLabel = TENURES.find((x) => x.id === t)?.label ?? "All tenures";
  const scope = arch
    ? archetypes.find((a) => a.value === arch)?.label
    : ar === ENGLAND
      ? "England"
      : areas.find((a) => a.value === ar)?.label;
  const catLabel = CATS.find((c) => c.id === cat)!.label;

  /** Selecting a cutaway layer also switches the Category menu when it maps cleanly. */
  const onCutawaySelect = (id: string) => {
    const mapped =
      id === "rating"
        ? "bands"
        : id === "boiler"
          ? "heating"
          : id === "loft" || id === "walls" || id === "glazing"
            ? "insulation"
            : null;
    onChange(mapped ? { focus: id, cat: mapped } : { focus: id });
  };

  if (failed) {
    return <EmptyStage label="In preparation">The survey tables could not be loaded. No estimated figures.</EmptyStage>;
  }
  if (!evidence) {
    return <EmptyStage label="Loading">Loading the survey evidence…</EmptyStage>;
  }

  const bandRows = rows(IND, BANDS);
  const heatingRows = rows("ehs-heating", HEATING);
  const insulationRows = rows("ehs-insulation", INSULATION);
  const improveRows = rows("ehs-energy-improvement", IMPROVE);
  const trend =
    cat === "bands"
      ? { label: "Bands A–C", points: trendOf(IND, "band-a-b-c"), id: "abc" }
      : cat === "heating"
        ? { label: "Condensing boiler", points: trendOf("ehs-heating", "condensing-boiler"), id: "cb" }
        : cat === "insulation"
          ? { label: "Loft ≥ 200mm", points: trendOf("ehs-insulation", "loft-200mm-plus"), id: "loft" }
          : null;

  return (
    <div className={gen.stack}>
      <section className={gen.panel}>
        <h3 className={tc.stageTitle}>
          {catLabel} – {scope} – {tenureLabel} – {y}
        </h3>
        <div className={h.cutaway}>
          <HomeCutaway3D features={ENERGY} values={annValues} active={focus} onSelect={onCutawaySelect} />
        </div>
      </section>

      {cat === "bands" && bandRows.length > 0 && (
        <section className={gen.panel}>
          <h3 className={tc.stageTitle}>
            Band mix – {tenureLabel} – {y}
          </h3>
          <RankBars label="Energy efficiency band mix" rows={bandRows} format={(v) => `${v.toFixed(1)}%`} />
        </section>
      )}

      {cat === "heating" && heatingRows.length > 0 && (
        <section className={gen.panel}>
          <h3 className={tc.stageTitle}>
            Heating systems – England – {y}
          </h3>
          <RankBars label="Heating systems" rows={heatingRows} format={(v) => `${v.toFixed(1)}%`} />
        </section>
      )}

      {cat === "insulation" && insulationRows.length > 0 && (
        <section className={gen.panel}>
          <h3 className={tc.stageTitle}>
            Insulation – England – {y}
          </h3>
          <RankBars label="Insulation measures" rows={insulationRows} format={(v) => `${v.toFixed(1)}%`} />
        </section>
      )}

      {cat === "improvement" && improveRows.length > 0 && (
        <section className={gen.panel}>
          <h3 className={tc.stageTitle}>
            Improvement to band C – England – {y}
          </h3>
          <RankBars label="Improvement to band C" rows={improveRows} format={(v) => `${v.toFixed(1)}%`} />
        </section>
      )}

      {cat === "improvement" && cost?.v != null && (
        <section className={gen.panel}>
          <h3 className={tc.stageTitle}>
            Mean cost to reach band C – {tenureLabel} – {y}
          </h3>
          <p className="bo-fig">£{Math.round(cost.v).toLocaleString("en-GB")}</p>
        </section>
      )}

      {trend && trend.points.length > 1 && (
        <section className={gen.panel}>
          <h3 className={tc.stageTitle}>
            Trend – {trend.label} – {tenureLabel} – {scope}
          </h3>
          <TimeChart
            series={[{ id: trend.id, label: trend.label, points: trend.points }]}
            cadence="annual"
            format={(v) => `${v.toFixed(1)}%`}
            axisFormat={(v) => `${v.toFixed(0)}%`}
            marks
            zero
            height={220}
            showTable={false}
            label={`${trend.label}, ${tenureLabel}, ${scope}`}
          />
        </section>
      )}
    </div>
  );
}
