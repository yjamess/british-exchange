"use client";

/**
 * Migration › Data — observation tables for the Home Office nationality indicators (visas, asylum
 * claims) and the detailed local authority flows by age band (PE-G2-02S).
 *
 * Same pattern as `MigrationRefTables.tsx`: one table per dataset, `tableGroup` + `stageTitle` +
 * `tableWrap` / `table`, and `EmptyStage` while the data is loading, failed, or not published.
 * A nationality with no row for a period is shown as a dash, never as zero.
 */

import type { ReactNode } from "react";

import { EmptyStage, explorerClasses as t } from "../template";
import { fmtPeople, internalAgeLabel, type InternalAgeBand, type VisaBoard } from "./migration-model";
import type { AgeBandTotal } from "./internal-age-sex";
import type { SliceStatus } from "./useIndicatorSlice";
import type { PackStatus } from "./useInternalAgeSexPack";

/**
 * What to show instead of a nationality board: loading, failed, or nothing published.
 * Returns null when the board is ready and has rows. Shared by the Data table and the
 * Visas / Asylum › By nationality board so both say the same thing.
 */
export function boardNotice(
  board: VisaBoard | null,
  status: SliceStatus,
  loadingWhat: string,
): ReactNode {
  if (status === "error") {
    return <EmptyStage label="Not available">{loadingWhat} is not loaded from the cloud yet.</EmptyStage>;
  }
  if (status !== "ready" || !board) {
    return <EmptyStage label="Loading">Loading {loadingWhat.toLowerCase()}.</EmptyStage>;
  }
  if (board.rows.length === 0) {
    return <EmptyStage label="Not published">No figures are published for this period.</EmptyStage>;
  }
  return null;
}

export function NationalityBoardTable({
  board,
  status,
  titleId,
  unitLabel,
  latestLabel,
  firstLabel,
  loadingWhat,
}: {
  board: VisaBoard | null;
  status: SliceStatus;
  titleId: string;
  /** Plain words for the unit, e.g. "visa grants" or "people claiming asylum". */
  unitLabel: string;
  latestLabel: string;
  firstLabel: string;
  /** What is loading or missing, for the empty state, e.g. "Home Office visas by nationality". */
  loadingWhat: string;
}) {
  const notice = boardNotice(board, status, loadingWhat);
  if (notice || !board) return notice;
  return (
    <div className={t.tableGroup}>
      <p className={t.stageTitle} id={`${titleId}-board`}>
        Nationality – {unitLabel} – {latestLabel}
      </p>
      <div className={t.tableWrap}>
        <table className={t.table} aria-labelledby={`${titleId}-board`}>
          <thead>
            <tr>
              <th scope="col">Nationality</th>
              <th scope="col">{latestLabel}</th>
              <th scope="col">Share of total</th>
              <th scope="col">{firstLabel}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">All nationalities</th>
              <td>{fmtPeople(board.total)}</td>
              <td>100%</td>
              <td>—</td>
            </tr>
            {board.rows.map((r) => (
              <tr key={r.id}>
                <th scope="row">{r.nationality}</th>
                <td>{fmtPeople(r.value)}</td>
                <td>{board.total ? `${((r.value / board.total) * 100).toFixed(1)}%` : "—"}</td>
                <td>{r.first == null ? "—" : fmtPeople(r.first)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Signed count for a net figure: "+1,200" or "−300". */
function signed(v: number): string {
  if (v === 0) return "0";
  return v > 0 ? `+${fmtPeople(v)}` : `−${fmtPeople(-v)}`;
}

export function AgeBandFlowsTable({
  bands,
  status,
  titleId,
  placeName,
  sexLabel,
  loadingWhat,
}: {
  bands: AgeBandTotal[] | null;
  status: PackStatus;
  titleId: string;
  placeName: string;
  sexLabel: string;
  loadingWhat: string;
}) {
  if (status === "error") {
    return <EmptyStage label="Not available">{loadingWhat} is not loaded from the cloud yet.</EmptyStage>;
  }
  if (status !== "ready" || !bands) {
    return <EmptyStage label="Loading">Loading {loadingWhat.toLowerCase()}.</EmptyStage>;
  }
  const inTotal = bands.reduce((sum, b) => sum + b.inflow, 0);
  const outTotal = bands.reduce((sum, b) => sum + b.outflow, 0);
  if (inTotal === 0 && outTotal === 0) {
    return <EmptyStage label="Not published">No flows are published for {placeName} and this sex.</EmptyStage>;
  }
  return (
    <div className={t.tableGroup}>
      <p className={t.stageTitle} id={`${titleId}-ages`}>
        Age – {placeName} – {sexLabel} – YE Jun 2025 – persons
      </p>
      <div className={t.tableWrap}>
        <table className={t.table} aria-labelledby={`${titleId}-ages`}>
          <thead>
            <tr>
              <th scope="col">Age</th>
              <th scope="col">Moved in</th>
              <th scope="col">Moved out</th>
              <th scope="col">Net (in minus out)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">All ages</th>
              <td>{fmtPeople(inTotal)}</td>
              <td>{fmtPeople(outTotal)}</td>
              <td>{signed(inTotal - outTotal)}</td>
            </tr>
            {bands.map((b) => (
              <tr key={b.band}>
                <th scope="row">{internalAgeLabel(b.band as InternalAgeBand)}</th>
                <td>{fmtPeople(b.inflow)}</td>
                <td>{fmtPeople(b.outflow)}</td>
                <td>{signed(b.inflow - b.outflow)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
