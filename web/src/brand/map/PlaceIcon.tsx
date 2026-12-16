"use client";

/**
 * A place as a small outline icon: a country from the world map, or a UK region or nation from
 * the region map. One fixed box, so it names a place and is never sized by a value.
 *
 * `fill` (0–1) raises solid ink from the bottom of the shape: 1 is the chosen place, a share in
 * between is drawn as a share. Drawn inside a parent SVG (it is a nested <svg>). Places too small
 * for the 110m world map (Singapore, Hong Kong) take their outline from Natural Earth 10m
 * (small-country-icons.json); any place with no outline at all prints a square.
 */

import { useId } from "react";
import { REGION_SHAPES, UK_NATION_SHAPES } from "./RegionMap";
import { WORLD_COUNTRY_SHAPES } from "./WorldChoropleth";
import small from "./small-country-icons.json";
import s from "./placeIcon.module.css";

export type IconShape = { path: string; bounds: [number, number, number, number] };

/**
 * Keep the main landmass and pieces near it (Corsica, both islands of New Zealand); drop
 * far-flung parts (French Guiana, Alaska, Hawaii) that would shrink the icon to dots.
 */
function mainland(path: string, bounds: IconShape["bounds"]): IconShape {
  const parts = path
    .split(/(?=M)/)
    .filter(Boolean)
    .map((d) => {
      const n = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
      const b: IconShape["bounds"] = [Infinity, Infinity, -Infinity, -Infinity];
      for (let q = 0; q + 1 < n.length; q += 2) {
        b[0] = Math.min(b[0], n[q]!);
        b[1] = Math.min(b[1], n[q + 1]!);
        b[2] = Math.max(b[2], n[q]!);
        b[3] = Math.max(b[3], n[q + 1]!);
      }
      return { d, b, area: (b[2] - b[0]) * (b[3] - b[1]) };
    });
  if (parts.length < 2) return { path, bounds };
  const big = parts.reduce((a, b) => (b.area > a.area ? b : a));
  const reach = Math.max(big.b[2] - big.b[0], big.b[3] - big.b[1]) * 0.6;
  const near = parts.filter(
    (p) => p.b[0] < big.b[2] + reach && p.b[2] > big.b[0] - reach && p.b[1] < big.b[3] + reach && p.b[3] > big.b[1] - reach,
  );
  return {
    path: near.map((p) => p.d).join(""),
    bounds: [
      Math.min(...near.map((p) => p.b[0])),
      Math.min(...near.map((p) => p.b[1])),
      Math.max(...near.map((p) => p.b[2])),
      Math.max(...near.map((p) => p.b[3])),
    ],
  };
}

const SMALL_COUNTRY_SHAPES = small.shapes.map((c) => ({ ...c, bounds: c.bounds as IconShape["bounds"] }));
const COUNTRY_ICONS = new Map<string, IconShape>(
  [...WORLD_COUNTRY_SHAPES, ...SMALL_COUNTRY_SHAPES].map((c) => [c.id, mainland(c.path, c.bounds)]),
);
const REGION_ICONS = new Map<string, IconShape>([...REGION_SHAPES, ...UK_NATION_SHAPES].map((r) => [r.code, { path: r.path, bounds: r.bounds }]));

/** World-map outline of a country by ISO3 code (main landmass only). */
export const countryIconShape = (iso3: string): IconShape | undefined => COUNTRY_ICONS.get(iso3);
/** Outline of an English region (E12…) or UK nation (E92 / W92 / S92 / N92). */
export const regionIconShape = (code: string): IconShape | undefined => REGION_ICONS.get(code);

const SQUARE: IconShape = { path: "M1,1 H9 V9 H1 Z", bounds: [0, 0, 10, 10] };

export function PlaceIcon({
  shape,
  x,
  y,
  size,
  fill = 0,
  label,
}: {
  shape: IconShape | undefined;
  /** Centre of the icon box in the parent SVG. */
  x: number;
  y: number;
  /** Side of the icon box, px. */
  size: number;
  /** 0 – outline only; 1 – solid; between – ink rises to that share of the shape's height. */
  fill?: number;
  label: string;
}) {
  const clip = `pi${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const sh = shape ?? SQUARE;
  const [x0, y0, x1, y1] = sh.bounds;
  const pad = Math.max(x1 - x0, y1 - y0) * 0.04;
  const box = [x0 - pad, y0 - pad, x1 - x0 + pad * 2, y1 - y0 + pad * 2] as const;
  const k = Math.max(0, Math.min(1, fill));
  return (
    <svg x={x - size / 2} y={y - size / 2} width={size} height={size} viewBox={box.join(" ")} overflow="visible" role="img" aria-label={label}>
      <defs>
        <clipPath id={clip}>
          <path d={sh.path} />
        </clipPath>
      </defs>
      <path d={sh.path} className={s.ground} />
      {k > 0 ? (
        <rect x={box[0]} y={box[1] + box[3] * (1 - k)} width={box[2]} height={box[3] * k} clipPath={`url(#${clip})`} className={s.ink} />
      ) : null}
      <path d={sh.path} className={s.line} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
