"use client";

/**
 * Who holds Britain's debt — the specimen wall (Employment › What Britain does for work grammar)
 * for gilt holders. One tile per holder, largest first: its gilt-holder specimen plate
 * (illustrative, never a quantity), its name, its share as "£N of every £100" (or £bn when the
 * outer Show control asks for value), and its holdings in each published quarter as labelled
 * columns, with the chosen quarter marked. Clicking a quarter column chooses that quarter.
 *
 * Owner-approved from the economy-anatomy lab, study 11 (2026-11-28). The one custom instrument
 * on Debt › Who owns the debt.
 */

import { GILT_HOLDER_PLATES } from "../Plate";
import { LabelledColumns } from "../instrument/LabelledColumns";
import { gbp, num } from "./format";
import w from "./giltHolderWall.module.css";

export type HolderTile = { id: string; label: string; value: number; sharePct: number };

const PLATE = GILT_HOLDER_PLATES as Record<string, { src: string; alt: string }>;

export function GiltHolderWall({
  holders,
  quarters,
  period,
  showValue,
  quarterLabel,
  onPeriod,
  label,
}: {
  /** Holders in the chosen quarter, £ million at market value. */
  holders: HolderTile[];
  /** Every published quarter: holdings by holder id, £ million. */
  quarters: { period: string; provisional: boolean; byId: Record<string, number> }[];
  period: string;
  showValue: boolean;
  quarterLabel: (period: string) => string;
  onPeriod: (period: string) => void;
  label: string;
}) {
  const per100 = (v: number) => gbp(v, v >= 1 ? 0 : 2);
  const bn = (m: number) => gbp(m / 1000, m >= 10_000 ? 0 : 1, "bn");
  return (
    <ol className={w.wall} aria-label={label}>
      {holders.map((h) => {
        const plate = PLATE[h.id];
        return (
          <li key={h.id} className={w.tile}>
            {plate ? (
              <i
                className={w.plate}
                role="img"
                aria-label={plate.alt}
                style={{ maskImage: `url(${plate.src})`, WebkitMaskImage: `url(${plate.src})` }}
              />
            ) : (
              <i className={w.plate} aria-hidden="true" data-empty="true" />
            )}
            <p className={w.name}>{h.label}</p>
            <p className={w.fig}>
              {showValue ? bn(h.value) : per100(h.sharePct)}
              <span className={w.of}>{showValue ? " market value" : " of every £100"}</span>
            </p>
            <p className={w.sub}>{showValue ? `${per100(h.sharePct)} of every £100` : bn(h.value)}</p>
            <LabelledColumns
              label={`${h.label} – gilts held each quarter, £ billion`}
              columns={quarters
                .filter((q) => q.byId[h.id] != null)
                .map((q) => ({
                  id: q.period,
                  label: quarterLabel(q.period).replace(" 20", " "),
                  head: quarterLabel(q.period),
                  v: q.byId[h.id]! / 1000,
                  provisional: q.provisional,
                }))}
              format={(v) => num(v, 0)}
              readoutLabel="£ billion"
              height={44}
              selected={period}
              onSelect={onPeriod}
            />
          </li>
        );
      })}
    </ol>
  );
}
