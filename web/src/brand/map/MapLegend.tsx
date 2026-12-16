"use client";

/**
 * Shared choropleth legend — Housing atlas language.
 * One ink, seven density bands, labeled breaks. Used under RegionMap,
 * WorldChoropleth, and any other choropleth that paints with BAND_RADII.
 */

import { useId } from "react";
import { LegendBandDefs } from "./BandScreen";
import { BAND_RADII, lossColor } from "./model";
import s from "./map.module.css";

export type MapLegendExtra = {
  mark: "provisional" | "missing" | "square";
  label: string;
};

export type MapLegendProps = {
  /** Sentence-case measure, e.g. "Thousand tonnes" or "ktoe (total)". */
  title?: string;
  /** Ascending break points — usually six values for seven bands. */
  thresholds: number[];
  format: (v: number) => string;
  /** Extra marks in the same strip (provisional hatch, no-figure slash, unit square). */
  extras?: readonly MapLegendExtra[];
  className?: string;
  /** Signed grids only: draw the loss ramp (`--bo-loss-*`) instead of the ink bands. */
  ramp?: "ink" | "loss";
};

function bandLabel(i: number, thresholds: number[], format: (v: number) => string): string {
  const first = thresholds[0];
  const last = thresholds[thresholds.length - 1];
  if (first == null || last == null) return "—";
  if (i === 0) return `Below ${format(first)}`;
  if (i >= BAND_RADII.length - 1) return `${format(last)} and above`;
  const lo = thresholds[i - 1];
  const hi = thresholds[i];
  if (lo == null || hi == null) return "—";
  return `${format(lo)} – ${format(hi)}`;
}

function ExtraSwatch({ mark, uid }: { mark: MapLegendExtra["mark"]; uid: string }) {
  if (mark === "square") {
    return (
      <svg className={s.mapLegendSwatch} viewBox="0 0 36 14" aria-hidden="true">
        <rect x="11" y="1" width="14" height="12" fill="var(--bo-ink)" />
      </svg>
    );
  }
  if (mark === "missing") {
    return (
      <svg className={s.mapLegendSwatch} viewBox="0 0 36 14" aria-hidden="true">
        <rect width="36" height="14" fill="var(--bo-paper)" />
        <line x1="4" y1="12" x2="32" y2="2" stroke="var(--bo-ink-40)" strokeWidth="1" />
        <rect width="36" height="14" fill="none" stroke="var(--bo-ink-20)" strokeWidth="1" />
      </svg>
    );
  }
  /* provisional — 45° pen hatch, same grammar as ToneGrid cells / columns */
  const hatchId = `${uid}-hatch`;
  return (
    <svg className={s.mapLegendSwatch} viewBox="0 0 36 14" aria-hidden="true">
      <defs>
        <pattern id={hatchId} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="4" height="4" fill="var(--bo-paper)" />
          <rect width="1" height="4" fill="var(--bo-ink)" />
        </pattern>
      </defs>
      <rect width="36" height="14" fill={`url(#${hatchId})`} />
      <rect width="36" height="14" fill="none" stroke="var(--bo-ink-20)" strokeWidth="1" />
    </svg>
  );
}

export function MapLegend({ title, thresholds, format, extras = [], className, ramp = "ink" }: MapLegendProps) {
  const uid = useId().replace(/:/g, "");

  // Horizontal wrapping strip — same grammar as Housing Prices / Renting maps
  // (pricesMap.module.css `.legendStrip`). One orientation everywhere.
  return (
    <section className={`${s.mapLegend}${className ? ` ${className}` : ""}`} aria-label="Legend">
      {title ? <p className={`bo-label ${s.mapLegendTitle}`}>{title}</p> : null}
      <svg className={s.legendDefs} width={0} height={0} aria-hidden="true">
        <LegendBandDefs idPrefix={uid} />
      </svg>
      <div className={s.mapLegendStrip}>
        {BAND_RADII.map((_, i) => (
          <div key={i} className={s.mapLegendRow}>
            <svg className={s.mapLegendSwatch} viewBox="0 0 36 14" aria-hidden="true">
              <rect width="36" height="14" fill="var(--bo-paper)" />
              <rect width="36" height="14" fill={ramp === "loss" ? lossColor(i) : `url(#${uid}-band-${i})`} />
              <rect width="36" height="14" fill="none" stroke="var(--bo-ink-20)" strokeWidth="1" />
            </svg>
            <span>{bandLabel(i, thresholds, format)}</span>
          </div>
        ))}
        {extras.map((extra) => (
          <div key={extra.label} className={s.mapLegendRow}>
            <ExtraSwatch mark={extra.mark} uid={uid} />
            <span>{extra.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
