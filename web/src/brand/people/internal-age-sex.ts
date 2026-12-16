/**
 * Top places people moved to or from one local authority, for one sex and age band.
 * Source: IM2025 detailed LA×LA flows (PE-G2-02S, YE Jun 2025). Pure functions, no React.
 */

import { mapCode, type AgeSexSex, type InternalAgeBand } from "./migration-model";
import type { InternalLaOdAgeSexPack } from "./types";

export type InternalDirection = "in" | "out";

export type PartnerFlow = {
  /** Map code (same ids as the local authority maps). */
  id: string;
  label: string;
  persons: number;
};

const SEX_CODE: Record<Exclude<AgeSexSex, "all">, string> = { male: "M", female: "F" };

/**
 * The largest partners for `place`: where people came from (`in`) or where they went (`out`).
 * `sex` "all" adds the two sexes together. Returns at most `limit` rows, largest first.
 */
export function topPartners(
  pack: InternalLaOdAgeSexPack,
  place: string,
  direction: InternalDirection,
  sex: AgeSexSex,
  band: InternalAgeBand,
  limit = 5,
): PartnerFlow[] {
  const placeIndex = pack.place_codes.findIndex((code) => mapCode(code) === place);
  const bandIndex = pack.age_bands.indexOf(band);
  if (placeIndex < 0 || bandIndex < 0) return [];

  const sexWanted = sex === "all" ? null : SEX_CODE[sex];
  const sexIndex = sexWanted ? pack.sexes.indexOf(sexWanted) : -1;
  if (sexWanted && sexIndex < 0) return [];

  const totals = new Map<number, number>();
  for (const [origin, destination, sexPos, bandPos, persons] of pack.flows) {
    if (bandPos !== bandIndex) continue;
    if (sexIndex >= 0 && sexPos !== sexIndex) continue;
    if (direction === "in" && destination !== placeIndex) continue;
    if (direction === "out" && origin !== placeIndex) continue;
    const partner = direction === "in" ? origin : destination;
    totals.set(partner, (totals.get(partner) ?? 0) + persons);
  }

  return [...totals.entries()]
    .filter(([, persons]) => persons > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([index, persons]) => {
      const code = pack.place_codes[index]!;
      return { id: mapCode(code), label: pack.places[code] ?? code, persons };
    });
}

export type AgeBandTotal = {
  band: string;
  /** People who moved into the place from anywhere (sum of flows into it). */
  inflow: number;
  /** People who moved out of the place to anywhere. */
  outflow: number;
};

/**
 * Moves into and out of one place, for every age band, for one sex ("all" adds the sexes).
 * Bands come back in the pack's own order (youngest first).
 */
export function bandTotals(
  pack: InternalLaOdAgeSexPack,
  place: string,
  sex: AgeSexSex,
): AgeBandTotal[] {
  const placeIndex = pack.place_codes.findIndex((code) => mapCode(code) === place);
  const sexWanted = sex === "all" ? null : SEX_CODE[sex];
  const sexIndex = sexWanted ? pack.sexes.indexOf(sexWanted) : -1;
  const inflow = new Array<number>(pack.age_bands.length).fill(0);
  const outflow = new Array<number>(pack.age_bands.length).fill(0);
  if (placeIndex < 0 || (sexWanted && sexIndex < 0)) {
    return pack.age_bands.map((band) => ({ band, inflow: 0, outflow: 0 }));
  }
  for (const [origin, destination, sexPos, bandPos, persons] of pack.flows) {
    if (sexIndex >= 0 && sexPos !== sexIndex) continue;
    if (destination === placeIndex) inflow[bandPos]! += persons;
    if (origin === placeIndex) outflow[bandPos]! += persons;
  }
  return pack.age_bands.map((band, i) => ({ band, inflow: inflow[i]!, outflow: outflow[i]! }));
}
