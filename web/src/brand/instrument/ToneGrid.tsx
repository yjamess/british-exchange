"use client";

/**
 * Two-way grid in stepped solid tones (identity › Charts › Grids): rows × columns, one ink,
 * the same seven tones, band rule and legend as the maps (`band`, `toneColor`, `MapLegend`).
 * Dark steps carry paper type. Provisional = 45° pen hatch (column grammar). No figure =
 * paper with a hairline slash (map grammar). An optional trailing column may carry a
 * per-row instrument (e.g. a year's total counted in squares).
 *
 * Inspection uses brand `ReadoutCard` when `readout` is supplied — same card as TimeChart.
 */

import { useState, type ReactNode } from "react";
import { MapLegend } from "../map/MapLegend";
import { band, lossColor, TONE_DARK_FROM, toneColor } from "../map/model";
import { ReadoutCard, type ReadoutRow } from "./ReadoutCard";
import s from "./toneGrid.module.css";

export type ToneCell = { v: number; provisional?: boolean } | null;

export type ToneReadout = { head: ReactNode; rows: readonly ReadoutRow[] };

export type ToneGridProps = {
  /** Accessible name for the table. */
  label: string;
  /** What a row is, read out for the corner cell, e.g. "Region". */
  rowLabel: string;
  rows: { key: string; label: string }[];
  /** `short` prints in the head (e.g. "J"); `label` is read out. */
  cols: { key: string; label: string; short?: string }[];
  cell: (row: number, col: number) => ToneCell;
  /** Six ascending breaks → seven bands, as on the maps. */
  thresholds: number[];
  /** Legend break labels. */
  format: (v: number) => string;
  /** Print the value in each cell (default true). Off for dense calendars. */
  printValues?: boolean;
  /** Cell value text when printed (defaults to `format`). */
  cellFormat?: (v: number) => string;
  /**
   * `compact` — thin cells for overview grids.
   * `stage` — taller cells that fill a domain stage (Prices › Transactions).
   * Default follows `printValues` (printed = stage, hidden values = compact).
   */
  weight?: "compact" | "stage";
  /** Unit line over the legend, e.g. "Annual change – %". */
  legendTitle: string;
  /** Tooltip text for one cell. */
  describe: (row: number, col: number, c: ToneCell) => string;
  trailing?: { head: string; cell: (row: number) => ReactNode };
  /**
   * Cells outside the series' coverage (before the first or after the latest period): plain paper,
   * no mark, not inspectable — so a calendar's unpublished months don't read as "no figure".
   */
  outside?: (row: number, col: number) => boolean;
  /** Extra key items after the tone legend (provisional, squares…). */
  keyExtra?: { mark: "provisional" | "missing" | "square"; label: string }[];
  /** Month/region cell inspection. Hover or focus shows the card; click pins it. */
  readout?: (row: number, col: number, c: ToneCell) => ToneReadout | null;
  /** Optional inspection for the trailing column (e.g. year total). */
  trailReadout?: (row: number) => ToneReadout | null;
  /**
   * Signed grid (identity › Grids › Signed grids): bands step on the size of the value; gains in ink
   * tones, losses in the loss ramp, zero on paper. Thresholds are magnitudes. A second legend shows losses.
   */
  signed?: boolean;
};

type Focus =
  | { kind: "cell"; row: number; col: number; pinned: boolean }
  | { kind: "trail"; row: number; pinned: boolean };

export function ToneGrid({
  label,
  rowLabel,
  rows,
  cols,
  cell,
  outside,
  thresholds,
  format,
  printValues = true,
  cellFormat = format,
  weight,
  legendTitle,
  describe,
  trailing,
  keyExtra = [],
  readout,
  trailReadout,
  signed = false,
}: ToneGridProps) {
  const [focus, setFocus] = useState<Focus | null>(null);
  const resolvedWeight = weight ?? (printValues ? "stage" : "compact");
  const canRead = Boolean(readout || trailReadout);

  const active =
    focus == null
      ? null
      : focus.kind === "cell"
        ? readout?.(focus.row, focus.col, cell(focus.row, focus.col)) ?? null
        : trailReadout?.(focus.row) ?? null;

  const clearHover = () => setFocus((f) => (f?.pinned ? f : null));

  return (
    <figure className={s.root} data-dense={resolvedWeight === "compact" ? "true" : undefined} data-weight={resolvedWeight}>
      <div className={s.plot} onPointerLeave={canRead ? clearHover : undefined}>
        <div className={s.wrap}>
          <table className={s.table} aria-label={label}>
            <thead>
              <tr>
                <th scope="col">
                  <span className={s.vh}>{rowLabel}</span>
                </th>
                {cols.map((c) => (
                  <th key={c.key} scope="col" className={s.colHead}>
                    {c.short ? (
                      <>
                        <span aria-hidden="true">{c.short}</span>
                        <span className={s.vh}>{c.label}</span>
                      </>
                    ) : (
                      c.label
                    )}
                  </th>
                ))}
                {trailing ? (
                  <th scope="col" className={s.trailHead}>
                    {trailing.head}
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={r.key}>
                  <th scope="row" className={s.rowHead}>
                    {r.label}
                  </th>
                  {cols.map((c, ci) => {
                    if (outside?.(ri, ci)) {
                      return <td key={c.key} className={`${s.missing} ${s.outside}`} aria-hidden="true" />;
                    }
                    const v = cell(ri, ci);
                    const title = describe(ri, ci, v);
                    const on = focus?.kind === "cell" && focus.row === ri && focus.col === ci;
                    if (v == null) {
                      return (
                        <td
                          key={c.key}
                          className={s.missing}
                          title={title}
                          data-on={on ? "true" : undefined}
                          onPointerEnter={
                            canRead
                              ? () => setFocus((f) => (f?.pinned ? f : { kind: "cell", row: ri, col: ci, pinned: false }))
                              : undefined
                          }
                          onClick={
                            readout
                              ? () =>
                                  setFocus((f) =>
                                    f?.kind === "cell" && f.row === ri && f.col === ci && f.pinned
                                      ? null
                                      : { kind: "cell", row: ri, col: ci, pinned: true },
                                  )
                              : undefined
                          }
                        >
                          <span className={s.vh}>No figure</span>
                        </td>
                      );
                    }
                    const b = band(signed ? Math.abs(v.v) : v.v, thresholds) ?? 0;
                    const loss = signed && v.v < 0;
                    const fill = signed && v.v === 0 ? "var(--bo-paper)" : loss ? lossColor(b) : toneColor(b);
                    return (
                      <td
                        key={c.key}
                        className={v.provisional ? s.provisional : s.cell}
                        data-dark={!v.provisional && !loss && b >= TONE_DARK_FROM ? "true" : undefined}
                        data-loss={loss ? "true" : undefined}
                        data-on={on ? "true" : undefined}
                        style={v.provisional ? undefined : { background: fill }}
                        title={title}
                        tabIndex={readout ? 0 : undefined}
                        onPointerEnter={
                          canRead
                            ? () => setFocus((f) => (f?.pinned ? f : { kind: "cell", row: ri, col: ci, pinned: false }))
                            : undefined
                        }
                        onFocus={
                          readout
                            ? () => setFocus({ kind: "cell", row: ri, col: ci, pinned: false })
                            : undefined
                        }
                        onClick={
                          readout
                            ? () =>
                                setFocus((f) =>
                                  f?.kind === "cell" && f.row === ri && f.col === ci && f.pinned
                                    ? null
                                    : { kind: "cell", row: ri, col: ci, pinned: true },
                                )
                            : undefined
                        }
                        onKeyDown={
                          readout
                            ? (e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setFocus((f) =>
                                    f?.kind === "cell" && f.row === ri && f.col === ci && f.pinned
                                      ? null
                                      : { kind: "cell", row: ri, col: ci, pinned: true },
                                  );
                                }
                              }
                            : undefined
                        }
                      >
                        {printValues ? (
                          <span className={v.provisional ? s.onHatch : undefined}>{cellFormat(v.v)}</span>
                        ) : (
                          <span className={s.vh}>{cellFormat(v.v)}</span>
                        )}
                      </td>
                    );
                  })}
                  {trailing ? (
                    <td
                      className={s.trail}
                      data-on={focus?.kind === "trail" && focus.row === ri ? "true" : undefined}
                      tabIndex={trailReadout ? 0 : undefined}
                      onPointerEnter={
                        trailReadout
                          ? () => setFocus((f) => (f?.pinned ? f : { kind: "trail", row: ri, pinned: false }))
                          : undefined
                      }
                      onFocus={trailReadout ? () => setFocus({ kind: "trail", row: ri, pinned: false }) : undefined}
                      onClick={
                        trailReadout
                          ? () =>
                              setFocus((f) =>
                                f?.kind === "trail" && f.row === ri && f.pinned
                                  ? null
                                  : { kind: "trail", row: ri, pinned: true },
                              )
                          : undefined
                      }
                    >
                      {trailing.cell(ri)}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {active ? <ReadoutCard head={active.head} rows={active.rows} style={{ top: 8, right: 8 }} /> : null}
      </div>
      <MapLegend
        title={signed ? `${legendTitle} – gain` : legendTitle}
        thresholds={thresholds}
        format={format}
        extras={signed ? [] : keyExtra}
      />
      {signed ? (
        <MapLegend title={`${legendTitle} – loss`} thresholds={thresholds} format={format} extras={keyExtra} ramp="loss" />
      ) : null}
    </figure>
  );
}
