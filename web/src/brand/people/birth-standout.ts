/**
 * Residents › Birthplace that stands out (lab study 05, owner pick 2026-12-01). Server only.
 *
 * For each local authority in England and Wales (Census 2021, TS012 detailed country of birth): among
 * named countries of birth, the one whose share of residents is furthest above its England-and-Wales
 * share, counting only birthplaces with at least MINIMUM residents there. Stock on Census Day, not arrivals.
 *
 * The API returns at most 10,000 rows per call (TS012 is ~28k), so it is read one country at a time.
 * Totals per authority come from TS015 (all usual residents), already in the Migration pack.
 */

import { fetchObservations, type Observation } from "@/lib/api";
import places from "@/brand/map/places.json";
import laRegion from "./la-region.json";
import { BIRTH_DETAILED_ID, birthLinks, birthPlaceTop } from "./birth-top";
import { BIRTH_EW_CODE, noteField } from "./migration-model";
import type { BirthLinksPack, BirthRegionPack, BirthStandoutPack } from "./types";

const ID = BIRTH_DETAILED_ID;
const MINIMUM = 250;
/** Countries kept per place on Residents › Birthplace. */
const EW_TOP = 6;
const REGION_TOP = 3;

type PlaceRec = { name: string; level: string; label: [number, number] };
const PLACES = places as unknown as Record<string, PlaceRec>;
const LA_REGION = laRegion as Record<string, string>;

/**
 * Census 2021 still has the districts merged into new unitary authorities in April 2023 (Cumberland,
 * Westmorland and Furness, North Yorkshire, Somerset). Each keeps its region and borrows its successor's
 * label point for ordering.
 */
const CENSUS_2021_DISTRICTS: Record<string, { region: string; successor: string }> = {
  E07000026: { region: "E12000002", successor: "E06000063" },
  E07000028: { region: "E12000002", successor: "E06000063" },
  E07000029: { region: "E12000002", successor: "E06000063" },
  E07000027: { region: "E12000002", successor: "E06000064" },
  E07000030: { region: "E12000002", successor: "E06000064" },
  E07000031: { region: "E12000002", successor: "E06000064" },
  E07000163: { region: "E12000003", successor: "E06000065" },
  E07000164: { region: "E12000003", successor: "E06000065" },
  E07000165: { region: "E12000003", successor: "E06000065" },
  E07000166: { region: "E12000003", successor: "E06000065" },
  E07000167: { region: "E12000003", successor: "E06000065" },
  E07000168: { region: "E12000003", successor: "E06000065" },
  E07000169: { region: "E12000003", successor: "E06000065" },
  E07000187: { region: "E12000009", successor: "E06000066" },
  E07000188: { region: "E12000009", successor: "E06000066" },
  E07000189: { region: "E12000009", successor: "E06000066" },
  E07000246: { region: "E12000009", successor: "E06000066" },
};
/** Barnsley and Sheffield: Census codes → current place-list codes (for the label point only). */
const OLD_CODE: Record<string, string> = { E08000016: "E08000038", E08000019: "E08000039" };

async function obs(params: Record<string, string>): Promise<Observation[] | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return (await fetchObservations(ID, { limit: "10000", ...params })).observations.filter(
        (r) => r.value != null && Number.isFinite(r.value),
      );
    } catch {
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  return null;
}

async function pooled<T>(jobs: (() => Promise<T>)[], size = 4): Promise<T[]> {
  const out: T[] = new Array(jobs.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, jobs.length) }, async () => {
      while (next < jobs.length) {
        const i = next++;
        out[i] = await jobs[i]!();
      }
    }),
  );
  return out;
}

/** `totals`: usual residents by authority (TS015 total). Null when any read fails — never a partial map. */
export async function loadBirthStandout(totals: Map<string, number>): Promise<BirthStandoutPack | null> {
  const ewTotal = totals.get("K04000001");
  const ew = await obs({ geography_code: "K04000001" });
  if (!ew || !ewTotal) return null;
  const named = ew.filter((r) => noteField(r.notes, "named_country") === "true" && noteField(r.notes, "is_leaf") === "true");
  const perCountry = await pooled(named.map((r) => () => obs({ category: noteField(r.notes, "kind") })));
  if (perCountry.some((rows) => rows == null)) {
    console.error("people loadBirthStandout: a country read failed; measure withheld");
    return null;
  }
  const best = new Map<string, BirthStandoutPack["places"][number]>();
  perCountry.forEach((rows, i) => {
    const e = named[i]!;
    const ewShare = e.value! / ewTotal;
    const country = noteField(e.notes, "country") || noteField(e.notes, "birthplace");
    const iso3 = noteField(e.notes, "iso3");
    for (const r of rows!) {
      if (noteField(r.notes, "geo_level") !== "la") continue;
      const total = totals.get(r.geography_code);
      if (!total || r.value! < MINIMUM) continue;
      const ratio = r.value! / total / ewShare;
      const cur = best.get(r.geography_code);
      if (!cur || ratio > cur.ratio) {
        const code = r.geography_code;
        const district = CENSUS_2021_DISTRICTS[code];
        const point = PLACES[OLD_CODE[code] ?? code]?.label ?? (district ? PLACES[district.successor]?.label : undefined);
        best.set(code, {
          code,
          name: r.geography_label,
          region: LA_REGION[OLD_CODE[code] ?? code] ?? district?.region ?? "",
          point: point ?? null,
          total,
          country,
          iso3,
          n: r.value!,
          ratio,
        });
      }
    }
  });
  const laCodes = [...totals.keys()].filter((c) => /^(E0[6-9]|W06)/.test(c));
  return {
    minimum: MINIMUM,
    places: [...best.values()],
    notShown: laCodes.filter((c) => !best.has(c) || !best.get(c)!.region),
  };
}

/** England and Wales, the nine English regions and Wales (TS012 codes). */
const REGION_CODES = [
  BIRTH_EW_CODE,
  "E12000001",
  "E12000002",
  "E12000003",
  "E12000004",
  "E12000005",
  "E12000006",
  "E12000007",
  "E12000008",
  "E12000009",
  "W92000004",
];

/**
 * Residents › Birthplace: the largest named countries of birth for England and Wales (six, shown
 * until a region is chosen) and for each region (three).
 * Uses the same named-country flags as the standout view, so "Other …" groups and the UK nations
 * are left out. Each share is of non-UK-born residents in the region: total − UK-born (TS012), the
 * same derivation the England and Wales census uses for non-UK born.
 */
export async function loadBirthRegions(): Promise<{ regions: BirthRegionPack; links: BirthLinksPack | null } | null> {
  const perRegion = await pooled(REGION_CODES.map((code) => () => obs({ geography_code: code })));
  if (perRegion.some((rows) => rows == null)) {
    console.error("people loadBirthRegions: a region read failed; measure withheld");
    return null;
  }
  const regions: BirthRegionPack = {};
  perRegion.forEach((rows, i) => {
    const code = REGION_CODES[i]!;
    const place = birthPlaceTop(rows!, code, code === BIRTH_EW_CODE ? EW_TOP : REGION_TOP);
    if (place) regions[code] = place;
  });
  const byCode = new Map(perRegion.map((rows, i) => [REGION_CODES[i]!, rows!]));
  return { regions, links: birthLinks(byCode, BIRTH_EW_CODE, REGION_CODES.slice(1)) };
}
