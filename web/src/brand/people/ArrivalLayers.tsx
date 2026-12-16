"use client";

/**
 * Residents › Year of arrival as layers (lab study 06, owner pick 2026-12-01).
 * Each column is one place's residents born outside the UK, stacked by when they arrived: earliest at the
 * bottom, most recent on top, every column the same height so places compare by share. Tones step from
 * light (earliest) to solid (latest). Click a column to read its layers. A stock on Census Day, never a flow.
 */

import { toneColor } from "../map/model";
import { fmtPeople } from "./migration-model";
import s from "./arrivalLayers.module.css";

export type ArrivalPlace = { code: string; short: string; name: string; total: number; values: number[] };

const tone = (i: number, n: number) => toneColor(Math.round((i / Math.max(1, n - 1)) * 6));
const pct = (v: number, dp = 1) => `${v.toFixed(dp)}%`;

export function ArrivalLayers({
  kinds,
  places,
  selected,
  onSelect,
}: {
  kinds: { id: string; label: string }[];
  places: ArrivalPlace[];
  selected: string;
  onSelect: (code: string) => void;
}) {
  const p = places.find((x) => x.code === selected) ?? places[0];
  if (!p) return null;
  const abroad = p.values.reduce((t, v) => t + v, 0) || 1;
  return (
    <div className={s.root}>
      <div className={s.cores} style={{ gridTemplateColumns: `repeat(${places.length}, minmax(0, 1fr))` }}>
        {places.map((q) => {
          const sum = q.values.reduce((t, v) => t + v, 0) || 1;
          return (
            <button
              key={q.code}
              type="button"
              className={s.core}
              aria-pressed={q.code === p.code}
              aria-label={`${q.name}: ${pct((sum / q.total) * 100, 0)} born abroad`}
              title={q.name}
              onClick={() => onSelect(q.code)}
            >
              <span className={s.bar}>
                {q.values.map((v, i) => (
                  <i key={kinds[i]!.id} style={{ height: `${(v / sum) * 100}%`, background: tone(i, kinds.length) }} />
                ))}
              </span>
              <span className={s.name}>{q.short}</span>
              <span className={s.fig}>{pct((sum / q.total) * 100, 0)}</span>
            </button>
          );
        })}
      </div>
      <p className={s.title}>{p.name} – residents born outside the UK, by year of arrival</p>
      <ul className={s.strata}>
        {kinds.map((k, i) => (
          <li key={k.id}>
            <i style={{ background: tone(i, kinds.length) }} />
            <span>{k.label}</span>
            <b>{fmtPeople(p.values[i] ?? 0)}</b>
            <span>{pct(((p.values[i] ?? 0) / abroad) * 100)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
