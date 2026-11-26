/**
 * Server data boundary for People & Society.
 * A domain must declare which loaders it needs (Economy / Housing pattern).
 */

import { PEOPLE_DOMAIN_IDS, type PeopleDomainId } from "./types";

export type { PeopleDomainId };

/** Named server loaders in `load.ts` that feed PeopleSector props. */
export type PeoplePackKey = "population";

/**
 * Packs required to render each domain canvas.
 * Prep domains declare [] — nothing to hydrate until their G2+G3.
 */
export const DOMAIN_PACKS = {
  population: ["population"],
  migration: [],
  households: [],
  health: [],
  nhs: [],
  education: [],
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
  if (scope === "all") return ["population"];
  return DOMAIN_PACKS[scope];
}

export function packAllowed(domain: PeopleDomainId, pack: PeoplePackKey): boolean {
  return (DOMAIN_PACKS[domain] as readonly PeoplePackKey[]).includes(pack);
}
