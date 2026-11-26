"use client";

/**
 * Domain 07 — Condition (State of Repair).
 * Explorer shell: ControlRow menus → stack of panels (RankBars + trend).
 * Measure choice stays in the outer menus — not a second in-stage picker.
 * Method and survey jargon live in the stage foot (References), not the body.
 * Full measure × group matrix is on Quality › Data.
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
import { ENGLAND, caveatsOf, prettyCat, type Cell } from "./cutaway/evidence";
import { TENURES } from "./cutaway/features";
import type { Evidence } from "./cutaway/useEvidence";
import { UnavailableControl } from "./parts";
import type { ConditionKind, ConditionState, QualityFoot } from "./state";
import { CONDITION_KIND_OPTIONS } from "./state";

type Row = {
  ind: string;
  series: string;
  label: string;
  sub?: boolean;
  /** Shorter menu label when the full name is long. */
  short?: string;
  table: string;
  definition: string;
};

/** Plain public labels — publisher codes (HHSRS, DA3201) stay in the source line. */
const SURVEYED: Row[] = [
  {
    ind: "ehs-decent-homes",
    series: "non-decent",
    label: "Non-decent",
    table: "DA3201",
    definition: "Fails the Decent Homes Standard on any criterion.",
  },
  {
    ind: "ehs-decent-homes",
    series: "fails-repair",
    label: "Disrepair",
    short: "Non-decent: disrepair",
    sub: true,
    table: "DA3201",
    definition: "Fails the repair criterion: key building parts are old and in poor condition.",
  },
  {
    ind: "ehs-decent-homes",
    series: "fails-thermal-comfort",
    label: "Hard to keep warm",
    short: "Non-decent: hard to keep warm",
    sub: true,
    table: "DA3201",
    definition: "Fails the thermal comfort criterion: heating or insulation is not adequate.",
  },
  {
    ind: "ehs-category-1-hazards",
    series: "any-category-1-hazard",
    label: "Serious hazard",
    table: "DA4101",
    definition: "At least one serious hazard under the housing health and safety rating system.",
  },
  {
    ind: "ehs-category-1-hazards",
    series: "excess-cold",
    label: "Excess cold",
    short: "Serious hazard: excess cold",
    sub: true,
    table: "DA4101",
    definition: "Serious excess cold hazard. The method changed in 2018.",
  },
  {
    ind: "ehs-category-1-hazards",
    series: "any-falls",
    label: "Falls",
    short: "Serious hazard: falls",
    sub: true,
    table: "DA4101",
    definition: "Any serious falls hazard (stairs, level surfaces, or between levels).",
  },
  {
    ind: "ehs-damp-surveyor",
    series: "any-damp",
    label: "Damp (surveyor)",
    table: "DA5101",
    definition: "A surveyor recorded damp serious enough to rate as a hazard; minor damp is left out.",
  },
  {
    ind: "ehs-damp-surveyor",
    series: "rising-damp",
    label: "Rising damp",
    short: "Damp: rising",
    sub: true,
    table: "DA5101",
    definition: "Moisture rising from the ground through walls or floors.",
  },
  {
    ind: "ehs-damp-surveyor",
    series: "penetrating-damp",
    label: "Penetrating damp",
    short: "Damp: penetrating",
    sub: true,
    table: "DA5101",
    definition: "Water entering through walls, roofs, windows or leaks.",
  },
  {
    ind: "ehs-damp-surveyor",
    series: "condensation-mould",
    label: "Condensation and mould",
    short: "Damp: condensation and mould",
    sub: true,
    table: "DA5101",
    definition: "Condensation or mould growth recorded by the surveyor.",
  },
];

const KINDS = CONDITION_KIND_OPTIONS;

function pick(cells: Cell[], row: Row, kind: ConditionKind, col: string, tenure: string, year: number | null): Cell | undefined {
  return cells.find((c) => {
    if (c.ind !== row.ind || c.series !== row.series || c.year !== year) return false;
    if (kind === "tenure") return c.bk === "none" && c.area === ENGLAND && c.tenure === col;
    if (kind === "region") return c.bk === "region" && c.area === col && c.tenure === tenure;
    return c.bk === kind && c.cat === col && c.area === ENGLAND && c.tenure === tenure;
  });
}

const keyOf = (rw: Row) => `${rw.ind}|${rw.series}`;
const nameOf = (rw: Row) => rw.short ?? rw.label;
const pct = (v: number) => `${v.toFixed(1)}%`;

/** Only measures present in the loaded pack (the quality API may omit some indicators). */
function availableRows(cells: Cell[]): Row[] {
  return SURVEYED.filter((rw) => cells.some((c) => c.ind === rw.ind && c.series === rw.series && c.v != null));
}

function resolveRow(cells: Cell[], measureKey: string): Row {
  const published = availableRows(cells);
  return published.find((rw) => keyOf(rw) === measureKey) ?? published[0] ?? SURVEYED[0]!;
}

function yearsFor(relevant: Cell[], measureKey: string, cells: Cell[]): number[] {
  const row = resolveRow(cells, measureKey);
  const own = relevant.filter((c) => c.ind === row.ind && c.series === row.series && c.v != null);
  return [...new Set((own.length > 0 ? own : relevant).map((c) => c.year))].sort((a, b) => a - b);
}

export function stateOfRepairFoot(state: ConditionState, evidence: Evidence | null): QualityFoot {
  const cells = evidence?.cells ?? [];
  const row = resolveRow(cells, state.measure);
  const kind = state.kind;
  const inKind = (c: Cell) =>
    kind === "tenure" ? c.bk === "none" && c.area === ENGLAND : kind === "region" ? c.bk === "region" : c.bk === kind && c.area === ENGLAND;
  const published = availableRows(cells);
  const relevant = cells.filter((c) => published.some((rw) => rw.ind === c.ind && rw.series === c.series) && inKind(c));
  const years = yearsFor(relevant, state.measure, cells);
  const y = state.year != null && years.includes(state.year) ? state.year : (years[years.length - 1] ?? null);
  const kindLabel = KINDS.find((k) => k.value === kind)!.label;
  // Caveats follow the chosen column; with none chosen, the England all-tenures cell (any breakdown).
  const caveats = caveatsOf(
    state.col != null
      ? pick(cells, row, kind, state.col, state.tenure, y)
      : pick(cells, row, "tenure", "all-tenures", "all-tenures", y),
  );

  const pairTenure = kind === "tenure" ? (state.col ?? "all-tenures") : state.tenure;
  const latest = (ind: string, series: string) =>
    cells
      .filter((c) => c.ind === ind && c.series === series && c.bk === "none" && c.area === ENGLAND && c.tenure === pairTenure && c.v != null)
      .sort((a, b) => b.t - a.t)[0];
  const confirmed = latest("ehs-damp-mould-reported", "of-reporters-surveyor-damp");

  return {
    definition: row.definition,
    method: [
      years.length > 0 ? `Coverage. England – ${years[0]}–${years[years.length - 1]} – by ${kindLabel.toLowerCase()}.` : "",
      "Surveyor findings and what households say are different questions — they are not two readings of the same thing.",
      confirmed?.v != null
        ? `Of households that report a damp or mould problem, a surveyor recorded damp in ${pct(confirmed.v)}.`
        : "",
      "Sample sizes under the figure are unweighted counts of surveyed homes, not confidence intervals.",
      kind === "dwelling-type" ? "Single dwelling types only; grouped types overlap in the survey." : "",
      ...caveats,
      "The full measure-by-group table is on Data.",
    ].filter(Boolean),
    source: `${evidence?.sources[row.ind]?.publisher ?? "MHCLG – English Housing Survey"} – ${row.table} – England`,
    dataHref: `/data#${row.ind}`,
  };
}

type ConditionShared = {
  state: ConditionState;
  onChange: (next: Partial<ConditionState>) => void;
  evidence: Evidence | null;
  failed: boolean;
};

export function StateOfRepairControls({ state, onChange, evidence, failed }: ConditionShared) {
  const cells = useMemo(() => evidence?.cells ?? [], [evidence]);
  const published = useMemo(() => availableRows(cells), [cells]);
  const kind = state.kind;
  const inKind = (c: Cell) =>
    kind === "tenure" ? c.bk === "none" && c.area === ENGLAND : kind === "region" ? c.bk === "region" : c.bk === kind && c.area === ENGLAND;
  const relevant = cells.filter((c) => published.some((rw) => rw.ind === c.ind && rw.series === c.series) && inKind(c));
  const row = resolveRow(cells, state.measure);
  const years = yearsFor(relevant, keyOf(row), cells);
  const y = state.year != null && years.includes(state.year) ? state.year : (years[years.length - 1] ?? null);
  const tenures = kind === "tenure" ? [] : TENURES.filter((x) => x.core && relevant.some((c) => c.year === y && c.tenure === x.id));
  const t = kind === "tenure" ? "all-tenures" : tenures.some((x) => x.id === state.tenure) ? state.tenure : (tenures[0]?.id ?? "all-tenures");
  const defaultKey = published[0] ? keyOf(published[0]) : keyOf(SURVEYED[0]!);
  const dirty = keyOf(row) !== defaultKey || kind !== "tenure" || state.tenure !== "all-tenures" || state.year != null;
  return (
    <ControlRow label="Condition controls">
      <MenuControl
        label="Measure"
        value={keyOf(row)}
        options={(published.length > 0 ? published : SURVEYED).map((rw) => ({ value: keyOf(rw), label: nameOf(rw) }))}
        onChange={(v) => onChange({ measure: v })}
      />
      <MenuControl label="Compare by" value={kind} options={KINDS} onChange={(v) => onChange({ kind: v, col: null })} />
      {kind !== "tenure" &&
        (tenures.length > 0 ? (
          <MenuControl
            label="Tenure"
            value={t}
            options={tenures.map((x) => ({ value: x.id, label: x.label }))}
            onChange={(v) => onChange({ tenure: v })}
          />
        ) : (
          <UnavailableControl label="Tenure" reason={evidence ? "Not published for this comparison" : "Loading…"} />
        ))}
      {years.length > 0 && y != null ? (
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
          onClick={() => onChange({ measure: defaultKey, kind: "tenure", tenure: "all-tenures", year: null, col: null })}
        />
      )}
    </ControlRow>
  );
}

export function StateOfRepair({ state, onChange, evidence, failed }: ConditionShared) {
  const kind = state.kind;
  const tenure = state.tenure;
  const year = state.year;
  const measure = state.measure;
  const colPick = state.col;
  const setColPick = (v: string | null) => onChange({ col: v });

  const cells = useMemo(() => evidence?.cells ?? [], [evidence]);
  const published = useMemo(() => availableRows(cells), [cells]);
  const inKind = (c: Cell) =>
    kind === "tenure" ? c.bk === "none" && c.area === ENGLAND : kind === "region" ? c.bk === "region" : c.bk === kind && c.area === ENGLAND;
  const relevant = cells.filter((c) => published.some((rw) => rw.ind === c.ind && rw.series === c.series) && inKind(c));
  const row = resolveRow(cells, measure);
  const years = yearsFor(relevant, keyOf(row), cells);
  const y = year != null && years.includes(year) ? year : (years[years.length - 1] ?? null);

  const columns: { id: string; label: string }[] = useMemo(() => {
    if (kind === "tenure") return TENURES.filter((x) => x.core).map((x) => ({ id: x.id, label: x.label }));
    const seen = new Map<string, string>();
    for (const c of relevant) {
      if (c.year !== y) continue;
      if (kind === "dwelling-type" && c.grouping && c.grouping !== "single-type") continue;
      const id = kind === "region" ? c.area : c.cat;
      if (!seen.has(id)) seen.set(id, kind === "region" ? c.areaLabel : prettyCat(c.bk, c.cat).replace(/^[^–]+– /, ""));
    }
    return [...seen.entries()].map(([id, label]) => ({ id, label }));
  }, [kind, relevant, y]);

  const tenures = kind === "tenure" ? [] : TENURES.filter((x) => x.core && relevant.some((c) => c.year === y && c.tenure === x.id));
  const t = kind === "tenure" ? "all-tenures" : tenures.some((x) => x.id === tenure) ? tenure : (tenures[0]?.id ?? "all-tenures");

  const col = columns.find((c) => c.id === colPick) ?? columns[0];
  const kindLabel = KINDS.find((k) => k.value === kind)!.label;
  const tenureLabel = TENURES.find((x) => x.id === t)?.label ?? "All tenures";
  const scope = kind === "tenure" ? "England" : tenureLabel;

  const byGroup = columns.map((c) => ({ c, cell: pick(cells, row, kind, c.id, t, y) }));
  const bars = byGroup.flatMap(({ c, cell }) =>
    cell?.v != null ? [{ id: c.id, label: c.label, v: cell.v, active: c.id === col?.id }] : [],
  );
  const england = pick(cells, row, "tenure", "all-tenures", "all-tenures", y);

  const trend = col
    ? cells
        .filter((c) => {
          if (c.ind !== row.ind || c.series !== row.series || c.v == null) return false;
          if (kind === "tenure") return c.bk === "none" && c.area === ENGLAND && c.tenure === col.id;
          if (kind === "region") return c.bk === "region" && c.area === col.id && c.tenure === t;
          return c.bk === kind && c.cat === col.id && c.area === ENGLAND && c.tenure === t;
        })
        .sort((a, b) => a.t - b.t)
        .map((c) => ({ t: c.year, v: c.v! }))
    : [];

  const pairTenure = kind === "tenure" ? (col?.id ?? "all-tenures") : t;
  const pairTenureLabel = TENURES.find((x) => x.id === pairTenure)?.label ?? "All tenures";
  const latest = (ind: string, series: string) =>
    cells
      .filter((c) => c.ind === ind && c.series === series && c.bk === "none" && c.area === ENGLAND && c.tenure === pairTenure && c.v != null)
      .sort((a, b) => b.t - a.t)[0];
  const inspected = latest("ehs-damp-surveyor", "any-damp");
  const reported = latest("ehs-damp-mould-reported", "resident-reports-damp-mould");
  const dampRows = [
    inspected?.v != null
      ? { id: "inspected", label: `Surveyor found damp (${inspected.year})`, v: inspected.v }
      : null,
    reported?.v != null
      ? { id: "reported", label: `Households report damp or mould (${reported.label || reported.year})`, v: reported.v }
      : null,
  ].filter((x): x is { id: string; label: string; v: number } => x != null);

  if (failed) {
    return (
      <EmptyStage label="In preparation">The survey tables could not be loaded. No estimated figures.</EmptyStage>
    );
  }
  if (!evidence) {
    return <EmptyStage label="Loading">Loading the survey evidence…</EmptyStage>;
  }

  return (
    <div className={gen.stack}>
      <section className={gen.panel}>
        <h3 className={tc.stageTitle}>
          {row.label} – by {kindLabel.toLowerCase()} – {scope} – {y}
        </h3>
        {bars.length > 0 ? (
          <RankBars
            label={`${row.label} by ${kindLabel.toLowerCase()}, ${y}`}
            rows={bars}
            reference={kind !== "tenure" && england?.v != null ? { label: "England", v: england.v } : undefined}
            format={pct}
            onSelect={setColPick}
          />
        ) : (
          <EmptyStage label="Not published">Not published for this breakdown and period.</EmptyStage>
        )}
      </section>

      {trend.length > 1 && col && (
        <section className={gen.panel}>
          <h3 className={tc.stageTitle}>
            Trend – {row.label} – {col.label}
          </h3>
          <TimeChart
            series={[{ id: "trend", label: col.label, points: trend }]}
            cadence="annual"
            format={pct}
            axisFormat={(v) => `${v.toFixed(0)}%`}
            marks
            zero
            height={220}
            showTable={false}
            label={`${row.label}, ${col.label}, trend`}
          />
        </section>
      )}

      {dampRows.length > 0 && (
        <section className={gen.panel}>
          <h3 className={tc.stageTitle}>Damp – surveyor and households – {pairTenureLabel}</h3>
          <RankBars label={`Damp, surveyor and households, ${pairTenureLabel}`} rows={dampRows} format={pct} />
        </section>
      )}
    </div>
  );
}
