/**
 * Education › pieces shared by Pupils, Attendance, Attainment, Destinations and Data.
 *
 * Each view is a plain function that returns the parts of one stage. The canvas keeps
 * the frame. See `.cursor/rules/explorer-stage.mdc`.
 */

import type { ReactNode } from "react";
import type { Observation } from "@/lib/api";
import { EmptyStage, type ExplorerFigure } from "../template";
import type { EducationRowsStatus } from "./education-slice";

export type StageParts = {
  figures: ExplorerFigure[];
  foot: ReactNode;
  body: ReactNode;
};

export type LoadedRows = { status: EducationRowsStatus; rows: Observation[] };

export function gateRows(state: LoadedRows, what: string): ReactNode | null {
  if (state.status === "loading") {
    return <EmptyStage label="Loading">{what} is on its way.</EmptyStage>;
  }
  if (state.status === "error" || state.rows.length === 0) {
    return <EmptyStage label="Not available">{what} is not loaded from the cloud yet.</EmptyStage>;
  }
  return null;
}

export function gateAll(states: { state: LoadedRows; what: string }[]): ReactNode | null {
  for (const { state, what } of states) {
    const gate = gateRows(state, what);
    if (gate) return gate;
  }
  return null;
}

export const noPoints = (series: { points: unknown[] }[]) => series.every((s) => s.points.length === 0);

export function NothingToDraw({ children }: { children: ReactNode }) {
  return <EmptyStage label="Not available">{children}</EmptyStage>;
}

export function packRows(rows: Observation[] | undefined | null): LoadedRows {
  return { status: rows && rows.length > 0 ? "ready" : "error", rows: rows ?? [] };
}
