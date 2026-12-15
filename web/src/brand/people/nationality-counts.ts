/**
 * Nationalities › Three counts (lab study 10, owner pick 2026-12-01). Server only.
 * Two of the three counts that are not already in the Migration pack:
 *   - Home Office entry clearance visas granted by nationality (Vis_D02) — grants, not people.
 *   - Census 2021 residents of England and Wales by named country of birth (TS012) — a stock.
 * LTIM top-ten nationalities (the third count) are already in the pack (`nationality`).
 * Each request stays under the API's 10,000-row cap; any failed read withholds that count.
 */

import { fetchObservations, type Observation } from "@/lib/api";
import { noteField } from "./migration-model";
import type { NationalityCountsPack } from "./types";

async function obs(id: string, params: Record<string, string>): Promise<Observation[] | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return (await fetchObservations(id, { limit: "10000", ...params })).observations.filter(
        (r) => r.value != null && Number.isFinite(r.value),
      );
    } catch {
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  return null;
}

const ROUTES = ["work", "study", "family", "visitor", "other"] as const;

export async function loadNationalityCounts(): Promise<NationalityCountsPack> {
  const VISAS = "home-office-visas-by-nationality";
  const [all, birth, ...routes] = await Promise.all([
    obs(VISAS, { category: "all" }),
    obs("census-country-of-birth-detailed", { geography_code: "K04000001" }),
    ...ROUTES.map((r) => obs(VISAS, { category: r })),
  ]);

  let visas: NationalityCountsPack["visas"] = null;
  if (all && routes.every((r) => r != null)) {
    const ye = (rows: Observation[]) => rows.filter((r) => noteField(r.notes, "period_type") === "year_ending");
    const yAll = ye(all);
    const latest = yAll.reduce((m, r) => (r.period_end > m ? r.period_end : m), "");
    const series: Record<string, { label: string; end: string; v: number }[]> = {};
    for (const r of yAll) {
      const iso = noteField(r.notes, "iso3");
      if (!iso) continue;
      (series[iso] ??= []).push({ label: noteField(r.notes, "period_label").replace("Year ending September ", ""), end: r.period_end, v: r.value! });
    }
    for (const list of Object.values(series)) list.sort((a, b) => a.end.localeCompare(b.end));
    const byRoute: Record<string, { route: string; v: number }[]> = {};
    routes.forEach((rows, i) => {
      for (const r of ye(rows!)) {
        if (r.period_end !== latest) continue;
        const iso = noteField(r.notes, "iso3");
        if (iso) (byRoute[iso] ??= []).push({ route: ROUTES[i]!, v: r.value! });
      }
    });
    const latestRow = yAll.find((r) => r.period_end === latest);
    visas = {
      period: latestRow ? noteField(latestRow.notes, "period_label") : "",
      series: Object.fromEntries(Object.entries(series).map(([k, v]) => [k, v.map(({ label, v: x }) => ({ label, v: x }))])),
      routes: byRoute,
    };
  } else {
    console.error("people loadNationalityCounts: visas read failed; count withheld");
  }

  let census: NationalityCountsPack["census"] = null;
  if (birth) {
    const byIso: Record<string, { country: string; n: number }> = {};
    for (const r of birth) {
      if (noteField(r.notes, "named_country") !== "true" || noteField(r.notes, "is_leaf") !== "true") continue;
      const iso = noteField(r.notes, "iso3");
      if (iso) byIso[iso] = { country: noteField(r.notes, "country") || noteField(r.notes, "birthplace"), n: r.value! };
    }
    census = { byIso };
  } else {
    console.error("people loadNationalityCounts: census read failed; count withheld");
  }
  return { visas, census };
}
