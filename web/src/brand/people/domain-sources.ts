/**
 * Server data boundary for People & Society.
 * A domain must declare which loaders it needs (Economy / Housing pattern).
 */

import { PEOPLE_DOMAIN_IDS, type PeopleDomainId } from "./types";

export type { PeopleDomainId };

/** Named server loaders in `load.ts` that feed PeopleSector props. */
export type PeoplePackKey = "population" | "migration" | "households" | "health" | "education";

/**
 * Packs required to render each domain canvas.
 * Prep domains declare [] — nothing to hydrate until their G2+G3.
 */
export const DOMAIN_PACKS = {
  population: ["population"],
  migration: ["migration"],
  households: ["households"],
  health: ["health"],
  nhs: [],
  education: ["education"],
  inequality: [],
  communities: [],
  wellbeing: [],
  "life-stages": [],
} as const satisfies Record<PeopleDomainId, readonly PeoplePackKey[]>;

export type PeopleScope = PeopleDomainId | "all";

const DOMAIN_SET = new Set<string>(PEOPLE_DOMAIN_IDS);

/** Resolve `?domain=` to a known People domain; default Population. */
export function resolvePeopleDomain(raw: string | string[] | undefined): PeopleDomainId {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return "population";
  if (DOMAIN_SET.has(value)) return value as PeopleDomainId;
  return "population";
}

export function packsFor(scope: PeopleScope): readonly PeoplePackKey[] {
  if (scope === "all") return ["population", "migration", "households", "health", "education"];
  return DOMAIN_PACKS[scope];
}

const MOVING_VIEW: Record<string, string | null> = { map: null, between: "od", ages: "age" };
const BORN_VIEW: Record<string, string | null> = { birthplace: null, standout: "standout", passports: "passport", arrival: "arrival" };

/**
 * Moving within Britain and Born abroad were their own People domains for an afternoon
 * (2026-12-02) before folding back into Migration as the Within Britain and Born abroad tabs.
 * Links from that afternoon land on the same view: `domain=moving&view=between` →
 * `domain=migration&view=journeys&jlens=od`, `domain=born-abroad&view=passports` →
 * `view=residents&rm=passport`, and their Data tabs → Migration's Data.
 * Returns the new query string, or null when the link is current.
 */
export function legacyPeopleRedirect(query: Record<string, string | string[] | undefined>): string | null {
  const one = (k: string) => {
    const v = query[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const domain = one("domain");
  if (domain !== "moving" && domain !== "born-abroad") return null;
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    const val = Array.isArray(v) ? v[0] : v;
    if (val != null) u.set(k, val);
  }
  u.set("domain", "migration");
  const view = one("view") ?? (domain === "moving" ? "map" : "birthplace");
  if (view === "data") return u.toString();
  const sub = domain === "moving" ? MOVING_VIEW[view] : BORN_VIEW[view];
  u.set("view", domain === "moving" ? "journeys" : "residents");
  const key = domain === "moving" ? "jlens" : "rm";
  if (sub) u.set(key, sub);
  else u.delete(key);
  return u.toString();
}

export function packAllowed(domain: PeopleDomainId, pack: PeoplePackKey): boolean {
  return (DOMAIN_PACKS[domain] as readonly PeoplePackKey[]).includes(pack);
}
