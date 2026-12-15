"use client";

/**
 * The cost of living — the household shelf (economy-anatomy lab study 06, owner-approved 2026-11-28).
 * Each Living Costs and Food Survey spending group is a specimen on a shelf: the plate says what it
 * is (basket and work specimens — illustrative, never a quantity), the price tag says what a week of
 * it costs, its share of the week, and its change since the first published year. Largest first.
 */

import { BASKET_TYPE_PLATES, WORK_PLATES } from "../Plate";
import { fmtShare1, fmtWeekGbp } from "./household-living-model";
import h from "./householdShelf.module.css";

const SHELF: Record<string, { src: string; alt: string }> = {
  food: BASKET_TYPE_PLATES.veg,
  alcohol_tobacco: BASKET_TYPE_PLATES.pint,
  clothing: BASKET_TYPE_PLATES.textile,
  housing_fuel_power: BASKET_TYPE_PLATES.fuel,
  household_goods: BASKET_TYPE_PLATES.sofa,
  health: BASKET_TYPE_PLATES.toiletry,
  transport: BASKET_TYPE_PLATES.car,
  communication: WORK_PLATES.J,
  recreation: BASKET_TYPE_PLATES.blocks,
  education: BASKET_TYPE_PLATES.stationery,
  restaurants_hotels: BASKET_TYPE_PLATES.meal,
  miscellaneous: BASKET_TYPE_PLATES.salon,
  other_items: BASKET_TYPE_PLATES.ticket,
};

export type ShelfItem = { id: string; label: string; v: number; change?: number | null };

export function HouseholdShelf({ items, total, since, label }: { items: ShelfItem[]; total: number | null; since: string | null; label: string }) {
  const sum = total ?? items.reduce((t, i) => t + i.v, 0);
  return (
    <ol className={h.shelf} aria-label={label}>
      {[...items]
        .sort((a, b) => b.v - a.v)
        .map((it) => {
          const plate = SHELF[it.id];
          return (
            <li key={it.id} className={h.item}>
              {plate ? (
                <i
                  role="img"
                  aria-label={plate.alt}
                  className={h.plate}
                  style={{ maskImage: `url(${plate.src})`, WebkitMaskImage: `url(${plate.src})` }}
                />
              ) : (
                <i aria-hidden="true" className={h.plate} />
              )}
              <span className={h.name}>{it.label}</span>
              <span className={h.fig}>{fmtWeekGbp(it.v)}</span>
              <span className={h.sub}>{fmtShare1(sum ? (100 * it.v) / sum : 0)} of the week</span>
              {it.change != null && since ? (
                <span className={h.sub}>
                  {it.change >= 0 ? "+" : "−"}
                  {fmtWeekGbp(Math.abs(it.change))} since {since}
                </span>
              ) : null}
            </li>
          );
        })}
    </ol>
  );
}
