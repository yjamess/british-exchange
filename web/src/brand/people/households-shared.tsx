/**
 * Households › pieces shared by the Families, Partnerships, Living arrangements and Data views.
 *
 * Each of those views is a plain function that returns the parts of one stage (figures, foot, body).
 * The canvas keeps the frame (tabs, figure strip, control row, Stage) and the URL state, so the
 * views stay free of layout decisions. See `.cursor/rules/explorer-stage.mdc`.
 */

import type { ReactNode } from "react";
import type { Observation } from "@/lib/api";
import { EmptyStage, type ExplorerFigure } from "../template";
import type { RowsStatus } from "./households-slice";

/** What a view hands back to the canvas. */
export type StageParts = {
  figures: ExplorerFigure[];
  /** Notes foot: one `FigureRecord`, nothing else. */
  foot: ReactNode;
  body: ReactNode;
};

/** Rows from `useHouseholdsRows`, with how the request went. */
export type LoadedRows = { status: RowsStatus; rows: Observation[] };

/**
 * The empty state for a view whose rows are not here: still loading, or the cloud has none yet.
 * Returns null when there are rows to draw. A missing indicator must look like this, never crash.
 */
export function gateRows(state: LoadedRows, what: string): ReactNode | null {
  if (state.status === "loading") {
    return <EmptyStage label="Loading">{what} is on its way.</EmptyStage>;
  }
  if (state.status === "error" || state.rows.length === 0) {
    return (
      <EmptyStage label="Not available">
        {what} is not loaded from the cloud yet.
      </EmptyStage>
    );
  }
  return null;
}

/** Same as `gateRows` for a view that needs several row sets at once: the first one that is not ready wins. */
export function gateAll(states: { state: LoadedRows; what: string }[]): ReactNode | null {
  for (const { state, what } of states) {
    const gate = gateRows(state, what);
    if (gate) return gate;
  }
  return null;
}

/** A chart whose series are all empty (for example every line was suppressed) still needs a message. */
export function noPoints(series: { points: unknown[] }[]): boolean {
  return series.every((s) => s.points.length === 0);
}

/** Shown in place of a chart when the rows loaded but nothing could be drawn from them. */
export function NothingToDraw({ children }: { children: ReactNode }) {
  return <EmptyStage label="Not available">{children}</EmptyStage>;
}

/**
 * Several requests behind one view (for example Both sexes plus Men plus Women): one set of rows,
 * and one status. Requests that were not asked for (`idle`) are ignored; any failure wins over loading.
 */
export function mergeRows(parts: LoadedRows[]): LoadedRows {
  const asked = parts.filter((p) => p.status !== "idle");
  const status: RowsStatus = asked.some((p) => p.status === "error")
    ? "error"
    : asked.some((p) => p.status === "loading")
      ? "loading"
      : asked.length > 0
        ? "ready"
        : "idle";
  return { status, rows: asked.flatMap((p) => p.rows) };
}
