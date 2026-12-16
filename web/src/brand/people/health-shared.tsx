/**
 * Health › pieces shared by the Life and health, Deaths, Map, Gaps and Data views.
 *
 * Each view is a plain function that returns the parts of one stage (figures, foot, body). The
 * canvas keeps the frame (tabs, figure strip, control row, Stage) and the URL state, so the views
 * stay free of layout decisions. See `.cursor/rules/explorer-stage.mdc`.
 */

import type { ReactNode } from "react";
import type { Observation } from "@/lib/api";
import { EmptyStage, type ExplorerFigure } from "../template";
import type { HealthRowsStatus } from "./health-slice";

/** What a view hands back to the canvas. */
export type StageParts = {
  figures: ExplorerFigure[];
  /** Notes foot: one `FigureRecord`, nothing else. */
  foot: ReactNode;
  body: ReactNode;
};

/** Rows from `useHealthRows` (or the pack), with how the request went. */
export type LoadedRows = { status: HealthRowsStatus; rows: Observation[] };

/**
 * The empty state for a view whose rows are not here: still loading, or the cloud has none.
 * Returns null when there are rows to draw. A missing indicator must look like this, never crash.
 */
export function gateRows(state: LoadedRows, what: string): ReactNode | null {
  if (state.status === "loading") {
    return <EmptyStage label="Loading">{what} is on its way.</EmptyStage>;
  }
  if (state.status === "error" || state.rows.length === 0) {
    return <EmptyStage label="Not available">{what} is not loaded from the cloud yet.</EmptyStage>;
  }
  return null;
}

/** A chart whose series are all empty (for example every line was a gap) still needs a message. */
export const noPoints = (series: { points: unknown[] }[]) => series.every((s) => s.points.length === 0);

/** Shown in place of a chart when the rows loaded but nothing could be drawn from them. */
export function NothingToDraw({ children }: { children: ReactNode }) {
  return <EmptyStage label="Not available">{children}</EmptyStage>;
}

/** A pack that arrived with the page, as the same shape the slice hook returns. */
export function packRows(rows: Observation[] | undefined | null): LoadedRows {
  return { status: rows && rows.length > 0 ? "ready" : "error", rows: rows ?? [] };
}
