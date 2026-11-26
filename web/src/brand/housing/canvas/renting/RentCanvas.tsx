"use client";

/**
 * The body of every Renting view except the map.
 * Social-rent breakdown lives in HousingExplorer. Method lives in Notes.
 */

import { EmptyStage, explorerClasses as t } from "../../..";
import { TimeChart } from "../../../instrument/TimeChart";
import { fmt, fmtT, type Pt } from "../../../data";
import type { HousingV1 } from "../../load";
import gen from "../../../energy/generation.module.css";
import { LettingSquares, type SquarePart } from "./LettingSquares";
import s from "../explorer.module.css";
import {
  columnHeader,
  formatRent,
  indexBaseline,
  type RentColumn,
  type RentFigure,
  type RentFocus,
} from "./selection";

export const LETTINGS_BREAKDOWN_OPTIONS: {
  value: "rent" | "needs";
  label: string;
}[] = [
  { value: "rent", label: "Rent type" },
  { value: "needs", label: "Who it's for" },
];

export type LettingsDisplay = "rent" | "needs";

export function lettingsFoot(display: LettingsDisplay): {
  definition: string;
  method: string[];
  source: string;
  dataHref: string;
} {
  const definition =
    display === "needs"
      ? "New social lettings each year, split into general needs and supported housing. Supported housing has facilities or support for a particular group; general needs is everything else."
      : "New social lettings each year, split by how the rent is set. Social rent is the lowest. Affordable rent, introduced in 2011–12, can be up to 80% of local market rent. Intermediate rent sits between social and market rent.";
  return {
    definition,
    method: [
      "Counts are new lettings in financial years (April to March), not households or newly built homes. Existing homes can be relet.",
      "Each part is rounded to whole squares on its own, so a column can differ from the total by a square.",
      "Exact values are under Chart | Table on the chart below. Every year for both breakdowns is on Data.",
    ],
    source: "MHCLG – Social housing lettings – CORE – England",
    dataHref: "/data#social-housing-lettings",
  };
}

export function rentDataFoot(placeName: string): {
  definition: string;
  method: string[];
  source: string;
  dataHref: string;
} {
  return {
    definition: `Private rent observations for ${placeName}, and new social housing lettings for England. Index, change and bedroom series are not the same unit as a pounds-per-month average.`,
    method: [
      "The private-rent table follows the places, property type and period set in the controls.",
      "Official Price Index of Private Rents — not an advertised asking rent.",
      "Social lettings are England totals by financial year (CORE).",
    ],
    source: "ONS – Price Index of Private Rents – UK · MHCLG – Social housing lettings – CORE – England",
    dataHref: "/data#private-rental-prices",
  };
}

export function RentCanvas({
  view,
  placeName,
  focus,
  unit,
  plotted,
  table,
  emptyReason,
  loading,
  error,
  insecurity,
  lettingsView = "rent",
}: {
  view: string;
  lettingsView?: LettingsDisplay;
  placeName: string;
  focus: RentFocus;
  unit: string | undefined;
  /** Points inside the selected period, for the chart and the on-screen table. */
  plotted: RentColumn[];
  table: RentColumn[];
  emptyReason: string | null;
  loading: boolean;
  error: string;
  insecurity: HousingV1["insecurity"];
}) {
  const baseline = indexBaseline(unit);

  if (view === "tenancies") {
    return <LettingsView insecurity={insecurity} display={lettingsView} />;
  }

  if (loading) {
    return <EmptyStage label="Loading">Fetching private rents…</EmptyStage>;
  }
  if (error) {
    return <EmptyStage label="Unavailable">{error}</EmptyStage>;
  }

  if (view === "table") {
    const lettings = [...insecurity.lettingsBreakdown].sort((a, b) => a.t - b.t);
    const financialYear = (year: number) => `${Math.floor(year)}–${String(Math.floor(year) + 1).slice(-2)}`;
    return (
      <div className={gen.stack}>
        <section className={gen.panel}>
          <h3 className={t.stageTitle}>Private rents · {placeName}</h3>
          {emptyReason && table.length === 0 ? (
            <EmptyStage label="In preparation">{emptyReason}</EmptyStage>
          ) : (
            <>
              {emptyReason ? <p className={t.tableNote}>{emptyReason}</p> : null}
              <RentTable columns={table} baseline={baseline} />
            </>
          )}
        </section>
        <section className={gen.panel}>
          <h3 className={t.stageTitle}>Social housing lettings · England</h3>
          {lettings.length === 0 ? (
            <EmptyStage label="In preparation">Social housing lettings are not loaded. No estimated figures.</EmptyStage>
          ) : (
            <LettingsTable rows={lettings} financialYear={financialYear} />
          )}
        </section>
      </div>
    );
  }

  const chartFormat = (value: number) => formatRent(plotted[0]?.measure ?? "average-rent", value);
  const axisFormat = plotted[0]?.measure === "average-rent" ? (value: number) => fmt.gbpCompact(value) : chartFormat;

  if (emptyReason || plotted.length === 0) {
    return <EmptyStage label="Nothing to plot">{emptyReason ?? "Nothing to plot for this selection."}</EmptyStage>;
  }

  return (
    <TimeChart
      series={plotted.map((col) => ({ id: col.id, label: col.label, points: col.points }))}
      cadence="monthly"
      format={chartFormat}
      axisFormat={axisFormat}
      zero={plotted[0]?.measure === "annual-change"}
      height={380}
      label={
        focus === "index" && baseline
          ? `Private rental price index, ${placeName}. Baseline ${baseline}.`
          : `Private rents, ${placeName}`
      }
    />
  );
}

function RentTable({
  columns,
  baseline,
}: {
  columns: RentColumn[];
  baseline: string | null;
}) {
  const times = [...new Set(columns.flatMap((col) => col.points.map((p) => p.t)))].sort((a, b) => b - a);
  const lookups = columns.map((col) => new Map(col.points.map((p) => [p.t, p])));
  return (
    <div className={t.tableWrap}>
      <table className={t.table}>
        <thead>
          <tr>
            <th scope="col">Period</th>
            {columns.map((col) => (
              <th key={col.id} scope="col">
                {columnHeader(col, baseline)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {times.map((t) => (
            <tr key={t}>
              <th scope="row">{fmtT(t)}</th>
              {lookups.map((lookup, index) => {
                const point = lookup.get(t);
                const col = columns[index]!;
                return <td key={col.id}>{point ? formatRent(col.measure, point.v) : "—"}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {times.length === 0 && <p className={t.tableNote}>No observations in this period.</p>}
    </div>
  );
}

function LettingsTable({
  rows,
  financialYear,
}: {
  rows: HousingV1["insecurity"]["lettingsBreakdown"];
  financialYear: (year: number) => string;
}) {
  return (
    <div className={`${t.tableWrap} ${s.tableSlot}`}>
      <table className={`${t.table} ${s.lettingsTable}`} aria-label="New social housing lettings in England">
        <thead>
          <tr>
            {[
              "Financial year",
              "New lettings",
              "General needs",
              "Supported housing",
              "Social rent",
              "Affordable rent",
              "Intermediate rent",
            ].map((name) => (
              <th scope="col" key={name}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...rows].reverse().map((row) => (
            <tr key={row.t}>
              <th scope="row">{financialYear(row.t)}</th>
              {[row.total, row.generalNeeds, row.supported, row.social, row.affordable, row.intermediate].map(
                (value, i) => (
                  <td key={i}>{fmt.count(value)}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const LETTING_PARTS: Record<LettingsDisplay, SquarePart[]> = {
  rent: [
    { id: "social", label: "Social rent", print: "solid" },
    { id: "affordable", label: "Affordable rent", print: "hatch" },
    { id: "intermediate", label: "Intermediate rent", print: "paper" },
  ],
  needs: [
    { id: "generalNeeds", label: "General needs", print: "solid" },
    { id: "supported", label: "Supported housing", print: "hatch" },
  ],
};

type LettingRow = HousingV1["insecurity"]["lettingsBreakdown"][number];
const valuesOf = (r: LettingRow): Record<string, number> => ({
  social: r.social,
  affordable: r.affordable,
  intermediate: r.intermediate,
  generalNeeds: r.generalNeeds,
  supported: r.supported,
});

/** A rent type has no lettings before it existed: leading zeros are gaps, not zero. */
function fromFirst(points: Pt[]): Pt[] {
  const i = points.findIndex((p) => p.v > 0);
  return i < 0 ? [] : points.slice(i);
}

function LettingsView({
  insecurity,
  display,
}: {
  insecurity: HousingV1["insecurity"];
  display: LettingsDisplay;
}) {
  const rows = [...insecurity.lettingsBreakdown].sort((a, b) => a.t - b.t);
  const financialYear = (year: number) => `${Math.floor(year)}–${String(Math.floor(year) + 1).slice(-2)}`;
  if (rows.length === 0) {
    return <EmptyStage label="In preparation">Social housing lettings are not loaded. No estimated figures.</EmptyStage>;
  }
  const parts = LETTING_PARTS[display];
  const span = `${financialYear(rows[0]!.t)} to ${financialYear(rows.at(-1)!.t)}`;
  return (
    <div className={gen.stack}>
      <section className={gen.panel}>
        <h3 className={t.stageTitle}>Every year counted out – England – {span}</h3>
        <LettingSquares
          years={rows.map((r) => ({ t: r.t, total: r.total, v: valuesOf(r) }))}
          parts={parts}
          per={5_000}
          period={financialYear}
          label={`New social housing lettings in England by ${display === "needs" ? "who they are for" : "rent type"}, ${span}, one square per 5,000 lettings`}
        />
      </section>
      <section className={gen.panel}>
        <h3 className={t.stageTitle}>Over time – England</h3>
        <TimeChart
          series={parts.map((p) => ({
            id: p.id,
            label: p.label,
            points: fromFirst(rows.map((r) => ({ t: r.t, v: valuesOf(r)[p.id] ?? 0 }))),
          }))}
          cadence="annual"
          periodLabel={financialYear}
          format={fmt.count}
          axisFormat={fmt.countCompact}
          height={300}
          label={`New social housing lettings in England by ${display === "needs" ? "who they are for" : "rent type"}`}
        />
      </section>
    </div>
  );
}

export type { RentFigure };
