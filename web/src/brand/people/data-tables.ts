/**
 * Migration › Data — reference tables for series that are not already in the pack. Server only.
 *   - Census 2021 detailed country of birth (TS012) for England and Wales, England, Wales and the regions.
 *     Local authorities stay in the CSV download (28k rows; the API returns at most 10,000 per call).
 *   - Nationality name matches (`/reference/nationality-crosswalk`): how the Exchange matches a nationality
 *     or Home Office country name to a census country of birth. A label match only, never a statistical link.
 * Any failed read withholds that table (the Data view then shows "In preparation").
 */

import { apiBase, apiInit, fetchObservations, type Observation } from "@/lib/api";
import { noteField } from "./migration-model";
import type { BirthDetailedPack, NameMatch } from "./types";

const PLACES = [
  "K04000001",
  "E92000001",
  "W92000004",
  "E12000001",
  "E12000002",
  "E12000003",
  "E12000004",
  "E12000005",
  "E12000006",
  "E12000007",
  "E12000008",
  "E12000009",
];

async function obs(params: Record<string, string>): Promise<Observation[] | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return (await fetchObservations("census-country-of-birth-detailed", { limit: "10000", ...params })).observations.filter(
        (r) => r.value != null && Number.isFinite(r.value),
      );
    } catch {
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  return null;
}

export async function loadBirthDetailed(): Promise<BirthDetailedPack | null> {
  const reads = await Promise.all(PLACES.map((code) => obs({ geography_code: code })));
  if (reads.some((r) => r == null)) {
    console.error("people loadBirthDetailed: a place read failed; table withheld");
    return null;
  }
  const places: BirthDetailedPack["places"] = [];
  reads.forEach((rows, i) => {
    if (!rows!.length) return;
    const total = rows!.find((r) => noteField(r.notes, "kind") === "total")?.value ?? null;
    places.push({
      code: PLACES[i]!,
      name: rows![0]!.geography_label,
      total,
      rows: rows!
        .filter((r) => noteField(r.notes, "kind") !== "total")
        .map((r) => ({
          kind: noteField(r.notes, "kind"),
          birthplace: noteField(r.notes, "birthplace"),
          parent: noteField(r.notes, "parent"),
          level: Number(noteField(r.notes, "level")) || 0,
          leaf: noteField(r.notes, "is_leaf") === "true",
          named: noteField(r.notes, "named_country") === "true",
          n: r.value!,
        })),
    });
  });
  return { places };
}

export async function loadNameMatches(): Promise<NameMatch[] | null> {
  try {
    const res = await fetch(`${apiBase()}/reference/nationality-crosswalk`, apiInit());
    if (!res.ok) throw new Error(String(res.status));
    const rows = (await res.json()) as {
      source: string;
      source_name: string;
      country_name: string;
      iso3: string;
      census_ts012_label: string | null;
      note: string;
    }[];
    return rows.map((r) => ({
      source: r.source,
      name: r.source_name,
      country: r.country_name,
      iso3: r.iso3,
      census: r.census_ts012_label,
      note: r.note,
    }));
  } catch (err) {
    console.error("people loadNameMatches failed", err);
    return null;
  }
}
