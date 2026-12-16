"use client";

/**
 * Weekly spending — receipts printed to scale (economy-anatomy lab study 07, owner-approved 2026-11-28).
 * One till roll per income fifth plus all households. Every line is as tall as the pounds it records
 * on one shared scale, so a fifth that spends more has a physically longer receipt. Lines keep a fixed
 * group order so the same group can be followed across rolls; hovering or focusing a line marks that
 * group on every roll (solid ink, paper type). Lines too short to print keep their true height and
 * show their name on hover. The roll chosen in the outer Income group menu takes the selection mark.
 */

import { useState } from "react";
import { fmtWeekGbp } from "./household-living-model";
import r from "./receiptRolls.module.css";

export type ReceiptRoll = { id: string; label: string; parts: { id: string; label: string; v: number }[]; total: number | null };

/** Pixels per £ a week, shared by every roll. */
const PX_PER_GBP = 0.62;
const MIN_TEXT_PX = 15;

const SHORT: Record<string, string> = {
  food: "Food & soft drinks",
  alcohol_tobacco: "Alcohol & tobacco",
  clothing: "Clothing & shoes",
  housing_fuel_power: "Housing, fuel & power",
  household_goods: "Household goods",
  health: "Health",
  transport: "Transport",
  communication: "Communication",
  recreation: "Recreation & culture",
  education: "Education",
  restaurants_hotels: "Restaurants & hotels",
  miscellaneous: "Other goods & services",
  other_items: "Other items",
};

function TornEdge({ flip }: { flip?: boolean }) {
  const teeth = 24;
  const pts = Array.from({ length: teeth * 2 + 1 }, (_, i) => `${(i / (teeth * 2)) * 100},${i % 2 === 0 ? 0 : 6}`).join(" ");
  return (
    <svg className={r.torn} data-flip={flip || undefined} viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true">
      <polygon points={`0,6 ${pts} 100,6`} className={r.tornFill} />
      <polyline points={pts} className={r.tornLine} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function ReceiptRolls({ rolls, order, period, selected }: { rolls: ReceiptRoll[]; order: string[]; period: string; selected?: string | null }) {
  const [hi, setHi] = useState<string | null>(null);
  return (
    <div className={r.rolls} onPointerLeave={() => setHi(null)}>
      {rolls.map((roll) => {
        const by = new Map(roll.parts.map((p) => [p.id, p]));
        return (
          <section key={roll.id} className={r.roll} data-selected={selected === roll.id || undefined} aria-label={`${roll.label} – weekly spending – ${period}`}>
            <TornEdge />
            <div className={r.paper}>
              <p className={r.head}>{roll.label}</p>
              <p className={r.sub}>A week – {period}</p>
              <ol className={r.lines}>
                {order.map((id) => {
                  const p = by.get(id);
                  if (!p) return null;
                  const h = Math.max(2, p.v * PX_PER_GBP);
                  const fits = h >= MIN_TEXT_PX;
                  return (
                    <li
                      key={id}
                      className={r.line}
                      data-on={hi === id || undefined}
                      style={{ height: h }}
                      tabIndex={0}
                      onPointerEnter={() => setHi(id)}
                      onFocus={() => setHi(id)}
                      onBlur={() => setHi(null)}
                      aria-label={`${SHORT[id] ?? p.label}: ${fmtWeekGbp(p.v)} a week`}
                    >
                      {fits || hi === id ? (
                        <>
                          <span className={r.item}>{SHORT[id] ?? p.label}</span>
                          <span className={r.leader} aria-hidden="true" />
                          <span className={r.price}>{fmtWeekGbp(p.v)}</span>
                        </>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
              <p className={r.total}>
                <span>Total</span>
                <span className={r.totalFig}>{roll.total != null ? fmtWeekGbp(roll.total) : "—"}</span>
              </p>
            </div>
            <TornEdge flip />
          </section>
        );
      })}
    </div>
  );
}
