/**
 * Largest named countries of birth for one place (Census 2021, TS012). Pure, no React, safe in
 * both the server loader (regions, England and Wales) and the browser (a chosen local authority).
 *
 * Only named countries count: the "Other …" groups, England, Wales, Scotland and Northern Ireland
 * are left out. Each share is of people born outside the UK: all usual residents minus UK-born,
 * the same derivation the census panels use for non-UK born.
 */

import type { Observation } from "@/lib/api";
import { noteField } from "./migration-model";
import type { BirthLinksPack, BirthPlaceTop } from "./types";

/** Indicator that holds the detailed country of birth (TS012). */
export const BIRTH_DETAILED_ID = "census-country-of-birth-detailed";

/** Returns null when the place has no total or UK-born row to take shares against. */
export function birthPlaceTop(rows: Observation[], code: string, count: number): BirthPlaceTop | null {
  const total = rows.find((r) => noteField(r.notes, "kind") === "total")?.value;
  const ukBorn = rows.find((r) => noteField(r.notes, "kind") === "united_kingdom")?.value;
  if (!total || ukBorn == null) return null;
  const nonUkBorn = total - ukBorn;
  const top = rows
    .filter(
      (r) =>
        r.value != null &&
        noteField(r.notes, "named_country") === "true" &&
        noteField(r.notes, "is_leaf") === "true",
    )
    .sort((a, b) => (b.value as number) - (a.value as number))
    .slice(0, count)
    .map((r) => ({
      country: noteField(r.notes, "country") || noteField(r.notes, "birthplace"),
      iso3: noteField(r.notes, "iso3"),
      n: r.value as number,
      share: (r.value as number) / nonUkBorn,
    }));
  return { code, name: rows[0]?.geography_label ?? code, total, nonUkBorn, top };
}

/**
 * Born abroad › Where they live: every named country of birth (largest first, England and Wales)
 * against each region and Wales — usual residents born in that country living in that region.
 * Read from the same per-place TS012 rows as the top-countries cards; no extra calls.
 */
export function birthLinks(rowsByCode: Map<string, Observation[]>, ewCode: string, regionCodes: string[]): BirthLinksPack | null {
  const ew = rowsByCode.get(ewCode);
  if (!ew) return null;
  const named = (rows: Observation[]) =>
    rows.filter((r) => r.value != null && noteField(r.notes, "named_country") === "true" && noteField(r.notes, "is_leaf") === "true");
  const countries = named(ew)
    .sort((a, b) => (b.value as number) - (a.value as number))
    .map((r) => ({
      kind: noteField(r.notes, "kind"),
      country: noteField(r.notes, "country") || noteField(r.notes, "birthplace"),
      iso3: noteField(r.notes, "iso3"),
      n: r.value as number,
    }));
  const regions = regionCodes.filter((c) => rowsByCode.has(c));
  const byRegion = regions.map((c) => new Map(named(rowsByCode.get(c)!).map((r) => [noteField(r.notes, "kind"), r.value as number])));
  const nonUkBorn: Record<string, number> = {};
  for (const c of regions) {
    const place = birthPlaceTop(rowsByCode.get(c)!, c, 0);
    if (place) nonUkBorn[c] = place.nonUkBorn;
  }
  return {
    regions,
    countries: countries.map(({ country, iso3, n }) => ({ country, iso3, n })),
    values: countries.map(({ kind }) => byRegion.map((m) => m.get(kind) ?? null)),
    nonUkBorn,
  };
}
