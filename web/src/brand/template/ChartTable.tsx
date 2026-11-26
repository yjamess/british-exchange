"use client";

/**
 * Chart | Table — Housing Ages / Pathways pattern for exact values on the same stage.
 * Lives in the outer ControlRow (`ChartTableControl`). Never TimeChart `showTable`.
 * Data tabs stay for multi-series / catalogue extracts; this is the reading of *this* figure.
 */

import type { ReactNode } from "react";
import { DataTable, MenuControl, explorerClasses as t } from "./Explorer";
import type { Cadence, ChartSeries } from "../instrument/TimeChart";

export type SurfaceRead = "chart" | "table";

export function asSurfaceRead(v: string | null | undefined): SurfaceRead {
  return v === "table" ? "table" : "chart";
}

/** Outer View control — Chart | Table. */
export function ChartTableControl({
  value,
  onChange,
}: {
  value: SurfaceRead;
  onChange: (next: SurfaceRead) => void;
}) {
  return (
    <MenuControl
      label="View"
      value={value}
      options={[
        { value: "chart", label: "Chart" },
        { value: "table", label: "Table" },
      ]}
      onChange={(v) => onChange(asSurfaceRead(v))}
    />
  );
}

/** Time series → DataTable when View is Table; otherwise the chart node. */
export function SeriesSurface({
  read,
  series,
  cadence,
  format,
  limit,
  children,
}: {
  read: SurfaceRead;
  series: ChartSeries[];
  cadence: Cadence;
  format: (v: number) => string;
  limit?: number;
  children: ReactNode;
}) {
  if (read === "table") {
    return <DataTable series={series} cadence={cadence} format={format} limit={limit} />;
  }
  return <>{children}</>;
}

/** RankBars / ChangeRows / StageColumns → exact table when View is Table. */
export function RankSurface({
  read,
  title,
  rows,
  format,
  children,
  valueHeader = "Value",
}: {
  read: SurfaceRead;
  title?: string;
  rows: { id: string; label: string; v: number }[];
  format: (v: number) => string;
  children: ReactNode;
  valueHeader?: string;
}) {
  if (read === "table") {
    return (
      <div className={t.tableGroup}>
        {title ? <p className={t.stageTitle}>{title}</p> : null}
        <div className={t.tableWrap}>
          <table className={t.table}>
            <thead>
              <tr>
                <th scope="col">Category</th>
                <th scope="col">{valueHeader}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <th scope="row">{row.label}</th>
                  <td>{format(row.v)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}

/** ChangeRows — from / to / change columns when View is Table. */
export function CompareRowsSurface({
  read,
  rows,
  fromLabel,
  toLabel,
  format,
  children,
  categoryHeader = "Category",
}: {
  read: SurfaceRead;
  rows: { id: string; label: string; from: number; to: number }[];
  fromLabel: string;
  toLabel: string;
  format: (v: number) => string;
  children: ReactNode;
  categoryHeader?: string;
}) {
  if (read === "table") {
    return (
      <div className={t.tableWrap}>
        <table className={t.table}>
          <thead>
            <tr>
              <th scope="col">{categoryHeader}</th>
              <th scope="col">{fromLabel}</th>
              <th scope="col">{toLabel}</th>
              <th scope="col">Change</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">{row.label}</th>
                <td>{format(row.from)}</td>
                <td>{format(row.to)}</td>
                <td>{format(row.to - row.from)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return <>{children}</>;
}
