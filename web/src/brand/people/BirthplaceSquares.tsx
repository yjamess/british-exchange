"use client";

/**
 * Residents › Birthplace that stands out (lab study 05, owner pick 2026-12-01: "leave as is").
 * One square per local authority, grouped in region blocks and laid out roughly north to south. The label
 * is the country (ISO code); the tone is how many times its England-and-Wales share it reaches there.
 * Click a square to read it. Stepped ink tones (identity › maps and two-way grids); selection = solid ink frame.
 */

import { useMemo, useState } from "react";
import { MapLegend } from "../map/MapLegend";
import { band, TONE_DARK_FROM, toneColor } from "../map/model";
import { ReadoutCard } from "../instrument/ReadoutCard";
import { fmtPeople } from "./migration-model";
import type { BirthStandoutPack } from "./types";
import s from "./birthplaceSquares.module.css";

const BLOCKS: { code: string; name: string }[] = [
  { code: "E12000001", name: "North East" },
  { code: "E12000002", name: "North West" },
  { code: "E12000003", name: "Yorkshire and The Humber" },
  { code: "E12000004", name: "East Midlands" },
  { code: "E12000005", name: "West Midlands" },
  { code: "E12000006", name: "East of England" },
  { code: "E12000007", name: "London" },
  { code: "E12000008", name: "South East" },
  { code: "E12000009", name: "South West" },
  { code: "W92000004", name: "Wales" },
];
export const STANDOUT_BREAKS = [1.5, 2, 3, 5, 8, 15];
const times = (v: number) => `${Number.isInteger(v) ? v : v.toFixed(1)}×`;

export function BirthplaceSquares({ pack, initial }: { pack: BirthStandoutPack; initial?: string }) {
  const [sel, setSel] = useState<string | null>(initial ?? null);
  const blocks = useMemo(() => {
    return BLOCKS.map((b) => {
      const list = pack.places.filter((p) => p.region === b.code);
      const cols = Math.ceil(Math.sqrt(list.length * 1.6));
      const pt = (p: (typeof list)[number]) => p.point ?? [0, 0];
      const byLat = [...list].sort((a, c) => pt(c)[1] - pt(a)[1]);
      const ordered: typeof list = [];
      for (let i = 0; i < byLat.length; i += cols) ordered.push(...byLat.slice(i, i + cols).sort((a, c) => pt(a)[0] - pt(c)[0]));
      return { ...b, cols, list: ordered };
    }).filter((b) => b.list.length);
  }, [pack.places]);
  const pick = pack.places.find((p) => p.code === sel) ?? null;

  return (
    <div className={s.root}>
      <div className={s.blocks}>
        {blocks.map((b) => (
          <section key={b.code} className={s.block} aria-label={b.name}>
            <p className={s.blockName}>{b.name}</p>
            <div className={s.grid} style={{ gridTemplateColumns: `repeat(${b.cols}, 1.75rem)` }}>
              {b.list.map((p) => {
                const t = band(p.ratio, STANDOUT_BREAKS) ?? 0;
                return (
                  <button
                    key={p.code}
                    type="button"
                    className={s.sq}
                    aria-pressed={sel === p.code}
                    data-dark={t >= TONE_DARK_FROM || undefined}
                    style={{ background: toneColor(t) }}
                    aria-label={`${p.name}: born in ${p.country}, ${times(Number(p.ratio.toFixed(1)))} the England and Wales share`}
                    title={`${p.name}: ${p.country}`}
                    onClick={() => setSel(sel === p.code ? null : p.code)}
                  >
                    {p.iso3}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
      <MapLegend title="Times its share across England and Wales" thresholds={STANDOUT_BREAKS} format={times} />
      <div className={s.slot} aria-live="polite">
        {pick ? (
          <ReadoutCard
            placement="inline"
            head={`${pick.name} – Census 2021`}
            rows={[
              { label: "Stands out", value: `Born in ${pick.country}` },
              { label: "Residents born there", value: fmtPeople(pick.n) },
              { label: "Share of residents", value: `${((pick.n / pick.total) * 100).toFixed(2)}%` },
              { label: "Times the England and Wales share", value: `${pick.ratio.toFixed(1)}×` },
            ]}
          />
        ) : null}
      </div>
    </div>
  );
}
