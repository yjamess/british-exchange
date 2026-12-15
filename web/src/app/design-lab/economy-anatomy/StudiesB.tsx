"use client";

/**
 * Studies 07–12 of the Economy "Anatomy" lab: household receipts, the tax gap, the public estate,
 * the debt monument, the gilt register and the trade compass. Lab only. One ink, squares not
 * circles, every figure a live Exchange series (shaped server-side in ./data).
 */

import { useState, type CSSProperties } from "react";
import { WORK_PLATES } from "@/brand/Plate";
import { ReadoutCard } from "@/brand/instrument/ReadoutCard";
import { useWidth } from "@/brand/useWidth";
import c from "../economy-counted/counted.module.css";
import a from "./anatomy.module.css";
import b from "./studiesB.module.css";
import type { AnatomyData, Part } from "./data";
import { bn, Choice, fy, gbp, Missing, Study } from "./parts";
import { DebtColumns, GiltHolders, TaxGapLines, TradeMatrix } from "./StudiesC";

const FIFTH_LABEL: Record<string, string> = {
  lowest: "Lowest fifth",
  "2nd": "Second fifth",
  "3rd": "Middle fifth",
  "4th": "Fourth fifth",
  highest: "Highest fifth",
  all: "All households",
};
const FIFTH_ORDER = ["lowest", "2nd", "3rd", "4th", "highest", "all"];

/* Short receipt names for the thirteen LCF groups. */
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

/* ——— 07 · Receipts printed to scale ——— */

/** Pixels per £ a week, shared by every roll so a longer receipt means more spent. */
const PX_PER_GBP = 0.62;
const MIN_TEXT_PX = 15;

function TornEdge({ flip }: { flip?: boolean }) {
  const teeth = 24;
  const pts = Array.from({ length: teeth * 2 + 1 }, (_, i) => `${(i / (teeth * 2)) * 100},${i % 2 === 0 ? 0 : 6}`).join(" ");
  return (
    <svg className={b.torn} viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true" style={flip ? { transform: "scaleY(-1)" } : undefined}>
      <polygon points={`0,6 ${pts} 100,6`} className={b.tornFill} />
      <polyline points={pts} className={b.tornLine} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Receipts({ data }: { data: AnatomyData }) {
  const [hi, setHi] = useState<string | null>(null);
  const rolls = FIFTH_ORDER.flatMap((band) => data.spendByFifth.filter((f) => f.band === band));
  const all = data.spendByFifth.find((f) => f.band === "all");
  const order = (all?.parts ?? rolls[0]?.parts ?? []).map((p) => p.id);
  if (!rolls.length) return <Missing what="Family spending by income fifth" />;
  return (
    <div className={b.rolls} onPointerLeave={() => setHi(null)}>
      {rolls.map((roll) => {
        const by = new Map(roll.parts.map((p) => [p.id, p]));
        return (
          <section key={roll.band} className={b.roll} aria-label={`${FIFTH_LABEL[roll.band]} – weekly spending`}>
            <TornEdge />
            <div className={b.paper}>
              <p className={b.rollHead}>{FIFTH_LABEL[roll.band]}</p>
              <p className={b.rollSub}>A week – year to March {Number(data.spendFifthPeriod.slice(0, 4)) + 1}</p>
              <ol className={b.lines}>
                {order.map((id) => {
                  const p = by.get(id);
                  if (!p) return null;
                  const h = Math.max(2, p.v * PX_PER_GBP);
                  const fits = h >= MIN_TEXT_PX;
                  return (
                    <li
                      key={id}
                      className={b.line}
                      data-on={hi === id || undefined}
                      data-fits={fits || undefined}
                      style={{ height: h }}
                      tabIndex={0}
                      onPointerEnter={() => setHi(id)}
                      onFocus={() => setHi(id)}
                      onBlur={() => setHi(null)}
                      aria-label={`${SHORT[id] ?? p.label}: ${gbp(p.v, 2)} a week`}
                    >
                      {fits || hi === id ? (
                        <>
                          <span className={b.item}>{SHORT[id] ?? p.label}</span>
                          <span className={b.leader} aria-hidden="true" />
                          <span className={b.price}>{p.v.toFixed(2)}</span>
                        </>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
              <p className={b.total}>
                <span>Total</span>
                <span className={b.totalFig}>{roll.total != null ? gbp(roll.total, 2) : "–"}</span>
              </p>
            </div>
            <TornEdge flip />
          </section>
        );
      })}
    </div>
  );
}

/* ——— 09 · The public estate (squarified treemap) ——— */

type Rect = { x: number; y: number; w: number; h: number };

/** Squarified treemap (Bruls, Huizing & van Wijk 2000) over values already sorted high → low. */
function squarify(values: number[], box: Rect): Rect[] {
  const total = values.reduce((t, v) => t + v, 0);
  if (!total) return values.map(() => ({ x: box.x, y: box.y, w: 0, h: 0 }));
  const scale = (box.w * box.h) / total;
  const areas = values.map((v) => v * scale);
  const out: Rect[] = [];
  let free = { ...box };
  let i = 0;
  const worst = (row: number[], side: number) => {
    const s = row.reduce((t, v) => t + v, 0);
    const mx = Math.max(...row);
    const mn = Math.min(...row);
    return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn));
  };
  while (i < areas.length) {
    const side = Math.min(free.w, free.h);
    const row = [areas[i]!];
    let j = i + 1;
    while (j < areas.length && worst([...row, areas[j]!], side) <= worst(row, side)) {
      row.push(areas[j]!);
      j++;
    }
    const s = row.reduce((t, v) => t + v, 0);
    if (free.w >= free.h) {
      const w = s / free.h;
      let y = free.y;
      for (const ar of row) {
        const h = ar / w;
        out.push({ x: free.x, y, w, h });
        y += h;
      }
      free = { x: free.x + w, y: free.y, w: free.w - w, h: free.h };
    } else {
      const h = s / free.w;
      let x = free.x;
      for (const ar of row) {
        const w = ar / h;
        out.push({ x, y: free.y, w, h });
        x += w;
      }
      free = { x: free.x, y: free.y + h, w: free.w, h: free.h - h };
    }
    i = j;
  }
  return out;
}

const FUNCTION_PLATE: Record<string, { src: string; name: string }> = {
  "cofog-10-social-protection": { src: "/brand/plates/w-social.png", name: "Social protection" },
  "cofog-07-health": { src: WORK_PLATES.Q.src, name: "Health" },
  "cofog-01-general-public-services": { src: WORK_PLATES.N.src, name: "General public services" },
  "cofog-09-education": { src: WORK_PLATES.P.src, name: "Education" },
  "cofog-04-economic-affairs": { src: WORK_PLATES.H.src, name: "Economic affairs" },
  "cofog-02-defence": { src: WORK_PLATES.O.src, name: "Defence" },
  "cofog-03-public-order-and-safety": { src: WORK_PLATES.L.src, name: "Public order and safety" },
  "cofog-06-housing-and-community-amenities": { src: "/brand/plates/d-terraced.png", name: "Housing and community" },
  "cofog-05-environment-protection": { src: WORK_PLATES.E.src, name: "Environment protection" },
  "cofog-08-recreation-culture-and-religion": { src: WORK_PLATES.R.src, name: "Recreation, culture and religion" },
};

function PublicEstate({ data }: { data: AnatomyData }) {
  const years = data.spending;
  const [idx, setIdx] = useState(Math.max(0, years.length - 1));
  const [hi, setHi] = useState<string | null>(null);
  const [ref, width] = useWidth<HTMLDivElement>(1200);
  if (!years.length) return <Missing what="Spending by function" />;
  const yr = years[Math.min(idx, years.length - 1)]!;
  // Fixed order (by the latest year) so tiles keep their places while the years step.
  const order = years.at(-1)!.ranks.map((r) => r.id);
  const by = new Map(yr.ranks.map((r) => [r.id, r]));
  const parts = order.map((id) => by.get(id)).filter(Boolean) as Part[];
  // Box area ∝ the year's total against the largest year, so the estate grows and shrinks.
  const maxTotal = Math.max(...years.map((y) => y.total));
  const H = Math.max(360, Math.round(width * 0.52));
  const k = Math.sqrt(yr.total / maxTotal);
  const box = { x: 0, y: 0, w: width * k, h: H * k };
  const rects = squarify(parts.map((p) => p.v), box);
  const keyYears = [years[0]!.fy, "2009-10", "2019-20", "2020-21", years.at(-1)!.fy].filter((f, i, arr) => years.some((y) => y.fy === f) && arr.indexOf(f) === i);
  const on = hi ? by.get(hi) : null;
  const onRect = hi ? rects[parts.findIndex((p) => p.id === hi)] : null;
  return (
    <div className={b.stack}>
      <div className={a.controls}>
        <Choice
          label="Year"
          value={keyYears.includes(yr.fy) ? yr.fy : ""}
          options={keyYears.map((f) => ({ value: f, label: fy(f) }))}
          onChange={(f) => setIdx(years.findIndex((y) => y.fy === f))}
        />
        <div className={a.choice} role="group" aria-label="Step one year">
          <span className={a.choiceLabel}>Step</span>
          <div className={a.choiceRow}>
            <button type="button" onClick={() => setIdx((i) => Math.max(0, i - 1))} disabled={idx === 0} aria-label="Previous year">←</button>
            <button type="button" onClick={() => setIdx((i) => Math.min(years.length - 1, i + 1))} disabled={idx >= years.length - 1} aria-label="Next year">→</button>
          </div>
        </div>
      </div>
      <div className={a.figRow}>
        <div>
          <p className={a.fig}>{bn(yr.total, 0)}</p>
          <p className={a.cap}>
            Public spending on services – {fy(yr.fy)}
            {yr.estimated ? " – estimated" : ""} – 2025–26 prices
          </p>
        </div>
      </div>
      <div ref={ref} className={b.estate} style={{ height: H }} onPointerLeave={() => setHi(null)}>
        {parts.map((p, i) => {
          const r = rects[i]!;
          const plate = FUNCTION_PLATE[p.id];
          const share = (p.v / yr.total) * 100;
          const roomy = r.w > 130 && r.h > 110;
          const tabbed = r.w > 74 && r.h > 40;
          return (
            <div
              key={p.id}
              className={b.tile}
              data-on={hi === p.id || undefined}
              tabIndex={0}
              aria-label={`${plate?.name ?? p.label}: ${bn(p.v)} – ${share.toFixed(1)}% – ${fy(yr.fy)}`}
              onPointerEnter={() => setHi(p.id)}
              onFocus={() => setHi(p.id)}
              onBlur={() => setHi(null)}
              style={{ transform: `translate(${r.x}px, ${r.y}px)`, width: r.w, height: r.h } as CSSProperties}
            >
              {roomy && plate ? <i className={b.tilePlate} style={{ maskImage: `url(${plate.src})`, WebkitMaskImage: `url(${plate.src})` }} aria-hidden="true" /> : null}
              {tabbed ? (
                <span className={b.tab}>
                  <span className={b.tabName}>{plate?.name ?? p.label}</span>
                  <span className={b.tabFig}>{bn(p.v, 0)}</span>
                  <span className={b.tabShare}>{share.toFixed(0)}%</span>
                </span>
              ) : null}
            </div>
          );
        })}
        {on && onRect ? (
          <ReadoutCard
            head={`${FUNCTION_PLATE[on.id]?.name ?? on.label} – ${fy(yr.fy)}`}
            rows={[
              { label: "Spending", value: bn(on.v) },
              { label: "Share of the total", value: `${((on.v / yr.total) * 100).toFixed(1)}%` },
            ]}
            style={{ left: Math.min(onRect.x + 8, width - 240), top: Math.min(onRect.y + onRect.h - 4, H - 90) }}
          />
        ) : null}
      </div>
    </div>
  );
}

/* ——— page section ——— */

export function StudiesB({ data }: { data: AnatomyData }) {
  const fifth = data.spendFifthPeriod ? `financial year ending ${Number(data.spendFifthPeriod.slice(0, 4)) + 1}` : "";
  const sp = data.spending;
  return (
    <>
      <div className={c.grid}>
        <Study
          n="07"
          tab="Household › Weekly spending"
          title="Receipts printed to scale"
          register="illustrated"
          from={
            <>
              ONS – Family spending in the UK (Living Costs and Food Survey) – average weekly household expenditure by income fifth – {fifth}. One till roll per fifth; every line is as tall as the pounds it records on one shared scale, so the richest fifth&apos;s receipt is physically longer. Small lines keep their height and print their name on hover. Replaces the £100 square columns.
            </>
          }
        >
          <Receipts data={data} />
        </Study>
      </div>

      <p className={c.section}>Tax</p>
      <div className={c.grid}>
        <TaxGapLines data={data} />
      </div>

      <p className={c.section}>Public spending</p>
      <div className={c.grid}>
        <Study
          n="09"
          tab="Spending › Where spending goes"
          title="The public estate"
          register="illustrated"
          from={
            <>
              HM Treasury – Public Spending Statistics – Table 4.3, total expenditure on services by function – {sp.length ? `${fy(sp[0]!.fy)} to ${fy(sp.at(-1)!.fy)}` : ""} – £ billion, 2025–26 prices (latest year estimated). A squarified treemap: each function&apos;s ground is its share of spending, and the estate itself grows or shrinks with the year&apos;s total against the largest year. Plates are the work-section specimens standing in for each function – illustrative, never a quantity.
            </>
          }
        >
          <PublicEstate data={data} />
        </Study>
      </div>

      <p className={c.section}>Debt</p>
      <div className={c.grid}>
        <DebtColumns data={data} />
        <GiltHolders data={data} />
      </div>

      <p className={c.section}>Trade &amp; investment</p>
      <div className={c.grid}>
        <TradeMatrix data={data} />
      </div>
    </>
  );
}
