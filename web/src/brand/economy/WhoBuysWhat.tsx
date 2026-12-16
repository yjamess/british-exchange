"use client";

/**
 * Who buys what — goods trade by partner × product group (HMRC overseas trade, SITC sections)
 * as a two-way grid in the seven stepped map tones (shared ToneGrid), with the trade-section
 * specimen plates as the column key and each partner's total in a trailing column. The "what flows
 * where" reading beside the choropleth's "where".
 *
 * Owner-approved from the economy-anatomy lab, study 12 (2026-11-28).
 */

import { TRADE_PLATES } from "../Plate";
import { ToneGrid } from "../instrument/ToneGrid";
import k from "./whoBuysWhat.module.css";

export const SECTION_SHORT: Record<string, string> = {
  "0": "Food",
  "1": "Drink, tobacco",
  "2": "Raw materials",
  "3": "Fuels",
  "4": "Oils, fats",
  "5": "Chemicals",
  "6": "Materials",
  "7": "Machinery, vehicles",
  "8": "Other goods",
  "9": "Unspecified",
};

export type MatrixRow = { code: string; label: string; total: number; cells: Record<string, number> };

const gbp = (m: number) => (m >= 1000 ? `£${(m / 1000).toFixed(1)}bn` : `£${Math.round(m)}m`);
const PLATES = TRADE_PLATES as Record<string, { src: string; alt: string }>;

export function WhoBuysWhat({
  rows,
  sections,
  flow,
  year,
}: {
  rows: MatrixRow[];
  sections: { id: string; label: string }[];
  flow: "exports" | "imports";
  year: string;
}) {
  return (
    <div className={k.wrap}>
      <ol className={k.key} aria-label="Kinds of goods">
        {sections.map((s) => {
          const plate = PLATES[s.id];
          return (
            <li key={s.id}>
              {plate ? (
                <i className={k.plate} role="img" aria-label={plate.alt} style={{ maskImage: `url(${plate.src})`, WebkitMaskImage: `url(${plate.src})` }} />
              ) : null}
              <span className={k.name}>{SECTION_SHORT[s.id] ?? s.label}</span>
            </li>
          );
        })}
      </ol>
      <ToneGrid
        label={`Goods ${flow} by partner and kind of goods, ${year}`}
        rowLabel="Partner"
        rows={rows.map((r) => ({ key: r.code, label: r.label }))}
        cols={sections.map((s) => ({ key: s.id, label: s.label, short: SECTION_SHORT[s.id] ?? s.id }))}
        cell={(ri, ci) => {
          const v = rows[ri]?.cells[sections[ci]!.id];
          return v != null && v > 0 ? { v } : null;
        }}
        thresholds={[100, 500, 1000, 2500, 5000, 10000]}
        format={gbp}
        cellFormat={(v) => (v >= 1000 ? (v / 1000).toFixed(1) : (v / 1000).toFixed(2))}
        printValues
        weight="stage"
        legendTitle={`Goods ${flow === "exports" ? "sold" : "bought"} – £ billion in cells`}
        describe={(ri, ci, c) => `${rows[ri]?.label} – ${sections[ci]?.label}: ${c ? gbp(c.v) : "none recorded"}`}
        trailing={{ head: "All goods", cell: (ri) => <span className={k.trail}>{gbp(rows[ri]!.total)}</span> }}
        readout={(ri, ci, c) =>
          c
            ? {
                head: `${rows[ri]?.label} – ${year}`,
                rows: [
                  { label: sections[ci]!.label, value: gbp(c.v) },
                  { label: "Share of this partner", value: `${((c.v / rows[ri]!.total) * 100).toFixed(1)}%` },
                ],
              }
            : null
        }
      />
    </div>
  );
}
