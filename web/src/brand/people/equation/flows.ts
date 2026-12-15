/**
 * ONS MYEB5 components (one place) → one EquationFlows per year to mid-Y, for the film.
 * Years need opening, closing, births and deaths; missing migration flows read as 0 (published
 * moves between nations exist for each nation; the UK has none to show).
 */

import type { Observation } from "@/lib/api";
import { dimOf, usableObs } from "../population-model";
import type { EquationFlows } from "./EquationFilm";

export function equationFlowsOf(rows: Observation[]): EquationFlows[] {
  const by = new Map<number, Partial<EquationFlows>>();
  for (const r of usableObs(rows)) {
    const year = Number(r.period_start.slice(0, 4));
    const f = by.get(year) ?? { year };
    const v = r.value as number;
    switch (dimOf(r).category) {
      case "population_opening": f.opening = v; break;
      case "population_closing": f.closing = v; break;
      case "births": f.births = v; break;
      case "deaths": f.deaths = v; break;
      case "international_in": f.intIn = v; break;
      case "international_out": f.intOut = v; break;
      case "internal_in": f.ukIn = v; break;
      case "internal_out": f.ukOut = v; break;
      case "other_change": f.other = v; break;
    }
    by.set(year, f);
  }
  return [...by.values()]
    .filter((f): f is Partial<EquationFlows> & { year: number; opening: number; closing: number; births: number; deaths: number } =>
      f.opening != null && f.closing != null && f.births != null && f.deaths != null,
    )
    .map((f) => ({ intIn: 0, intOut: 0, ukIn: 0, ukOut: 0, other: 0, ...f }))
    .sort((a, b) => a.year - b.year);
}
