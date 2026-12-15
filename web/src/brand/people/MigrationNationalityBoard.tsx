"use client";

/**
 * Migration › Visas and Asylum › By nationality.
 *
 * Two panels for one Home Office measure (visa grants, or asylum claims):
 *  1. the ten largest nationalities in the latest period, with an "All other nationalities" row;
 *  2. the same ten, first period → latest period.
 *
 * No map: a grant or a claim to a nationality is not a place (design-people-migration-nationality §3).
 * A nationality with no figure in the first period cannot draw a change row, so it is left out of
 * the second panel only; the Data tab lists every nationality.
 */

import s from "../energy/generation.module.css";
import { ChangeRows, RankBars } from "../instrument/TimeChart";
import { explorerClasses as t } from "../template";
import { boardNotice } from "./MigrationDataNationality";
import { fmtPeopleCompact, type VisaBoard } from "./migration-model";
import type { SliceStatus } from "./useIndicatorSlice";

const TOP_N = 10;

export function NationalityBoard({
  board,
  status,
  unitLabel,
  unitWord,
  latestLabel,
  firstLabel,
  loadingWhat,
}: {
  board: VisaBoard | null;
  status: SliceStatus;
  /** Plain words for the measure in titles, e.g. "Visa grants – all routes". */
  unitLabel: string;
  /** What the figures count, e.g. "grants" or "people claiming asylum". */
  unitWord: string;
  latestLabel: string;
  firstLabel: string;
  loadingWhat: string;
}) {
  const notice = boardNotice(board, status, loadingWhat);
  if (notice || !board) return notice;

  const top = board.rows.slice(0, TOP_N);
  const topSum = top.reduce((sum, r) => sum + r.value, 0);
  const others = Math.max(0, board.total - topSum);
  const moved = top.flatMap((r) =>
    r.first == null ? [] : [{ id: r.id, label: r.nationality, from: r.first, to: r.value }],
  );
  const left = top.length - moved.length;

  return (
    <div className={s.stack}>
      <section className={s.panel}>
        <h3 className={t.stageTitle}>
          {unitLabel} – ten largest nationalities – {latestLabel} – United Kingdom – {unitWord}
        </h3>
        <RankBars
          rows={top.map((r) => ({ id: r.id, label: r.nationality, v: r.value }))}
          reference={others > 0 ? { label: "All other nationalities", v: others } : undefined}
          format={fmtPeopleCompact}
          label={`${unitLabel}, ten largest nationalities, ${latestLabel}`}
        />
      </section>
      <section className={s.panel}>
        <h3 className={t.stageTitle}>
          {unitLabel} – same ten nationalities, {firstLabel} to {latestLabel} – United Kingdom – {unitWord}
        </h3>
        {moved.length > 0 ? (
          <ChangeRows
            rows={moved}
            fromLabel={firstLabel}
            toLabel={latestLabel}
            format={fmtPeopleCompact}
            label={`${unitLabel}, ${firstLabel} to ${latestLabel}`}
          />
        ) : null}
        {left > 0 ? (
          <p className="bo-label">
            {left === 1 ? "One nationality has" : `${left} nationalities have`} no figure in {firstLabel} and{" "}
            {left === 1 ? "is" : "are"} not drawn here. The Data tab lists every nationality.
          </p>
        ) : null}
      </section>
    </div>
  );
}
