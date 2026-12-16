/**
 * Households › Map: the Census 2021 council boundaries.
 *
 * Why this file exists (plain language): the Census counted households on the 331 councils that
 * existed in 2021. The shared map files are December 2025 boundaries, where some of those councils
 * have since been merged or renamed, so some census figures had no shape to colour. The geography
 * team built a 2021 set (shapes for the council list, label points and bounds for the map, and
 * vector tiles for the drawing). This file loads the first two on the server and describes the
 * set in words; the Households Map hands the third to the shared `AreaMap`.
 *
 * Nothing here changes the shared defaults: Housing, Regions and the other People domains keep
 * reading the December 2025 files.
 */

import { fetchPackJson } from "@/lib/api";
import type { Evidence, Geometry, MapShape } from "../housing/atlas/model";
import type { Place } from "../map/places";

/** Pack ids and tile name, exactly as the geography pack publishes them. */
export const CENSUS_2021_PACKS = {
  display: "regions.census-2021-boundaries-display",
  places: "regions.census-2021-places",
} as const;
export const CENSUS_2021_TILES = "boundaries-2021" as const;

/** Everything the Households Map needs from the 2021 boundary set. */
export type CensusBoundaries = {
  /** Council list: code, name, source metadata. `path` is left empty because the map draws from tiles. */
  geometry: Geometry;
  /** Code → bounds and label point, same format as the shared `places.json`. */
  places: Record<string, Place>;
};

/**
 * Load the 2021 council shapes and places together.
 * Both or neither: a map that has shapes but no bounds (or the reverse) would half-work, so any
 * failure rejects and the caller shows the "Map unavailable" state it already has.
 */
export async function loadCensusBoundaries(): Promise<CensusBoundaries> {
  const [display, places] = await Promise.all([
    fetchPackJson<{ shapes: MapShape[]; source: Evidence }>(CENSUS_2021_PACKS.display),
    fetchPackJson<Record<string, Place>>(CENSUS_2021_PACKS.places),
  ]);
  if (!display.shapes?.length) throw new Error("The 2021 boundary pack has no shapes.");
  return {
    geometry: {
      // The Households Map never uses `path` (the tiles draw the shapes), so it is not sent to the browser.
      shapes: display.shapes.map((sh) => ({ code: sh.code, name: sh.name, path: "", bounds: sh.bounds })),
      source: display.source,
    },
    places,
  };
}

const MONTHS = "(?:January|February|March|April|May|June|July|August|September|October|November|December)";

/**
 * Words for the boundary set, read from the pack's own metadata so they stay true if the file changes.
 * - `label`: the date, for example "December 2021" (empty when the file does not say).
 * - `product`: the date plus any product detail the file states, for example
 *   "Local Authority Districts, December 2021 boundaries (BGC, generalised 20 m)".
 */
export function describeBoundaries(source: Evidence | undefined): { label: string; product: string } {
  if (!source) return { label: "", product: "" };
  const label = new RegExp(`(?:${MONTHS}\\s+)?(?:19|20)\\d{2}`).exec(source.release ?? "")?.[0] ?? "";
  // "BGC" (generalised, clipped to the coast) is named in the version id, "20 m" in the caveats.
  const type = /_([A-Z]{3})$/.exec(source.version ?? "")?.[1] ?? "";
  const generalised = /generalised\s*\((\d+\s*m)\)/i.exec((source.caveats ?? []).join(" "))?.[1] ?? "";
  const detail = [type, generalised ? `generalised ${generalised}` : ""].filter(Boolean).join(", ");
  const district = /Local Authority Districts/i.test(source.release ?? "") ? "Local Authority Districts, " : "";
  const product = label ? `${district}${label} boundaries${detail ? ` (${detail})` : ""}` : "";
  return { label, product };
}
