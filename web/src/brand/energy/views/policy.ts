import { ENERGY_SOURCE } from "../citations";
import type { DomainViews } from "./types";

/** Policy: Timeline + Promise & delivery (Housing is the reference for both). */
export const policyViews = {
  domain: "policy",
  status: "ready",
  defaultView: "ledger",
  views: [
    {
      id: "ledger",
      label: "Timeline",
      instrument: "Energy policy timeline",
      params: ["event"],
      evidence: {
        source: ENERGY_SOURCE.policy,
        definition: "A chronological list of checked industrial and energy decisions.",
        method: [
          "Assent, commencement and programme publication dates stay separate fields.",
          "Linked indicators are context only – never treated as effects of the decision.",
        ],
        geography: "United Kingdom (and named nations on each event)",
        period: "1947–2025",
        dataHref: "/data#energy-industry",
      },
    },
    {
      id: "promise",
      label: "Promise & delivery",
      instrument: "Promises and what was published against them",
      params: ["pledge"],
      evidence: {
        source: ENERGY_SOURCE.policyPledges,
        definition:
          "Promises quoted from government and party documents. Where official figures count the same thing, for the same place and period, they sit beside the promise. Otherwise you see the words alone.",
        method: [
          "Figures that rise or fall with a promise do not prove the promise caused the change.",
        ],
        geography: "United Kingdom, or Great Britain where the pledge says so",
        period: "2019–2024",
        dataHref: "/data#energy-industry",
      },
    },
    {
      id: "data",
      label: "Data",
      params: ["set"],
      evidence: {
        source: ENERGY_SOURCE.policy,
        definition: "Every checked decision on the timeline, and every pledge, as tables.",
        method: [
          "Dates are as published: Royal Assent, start or publication, whichever the record marks.",
        ],
        geography: "United Kingdom (and named nations on each record)",
        period: "1947–2025",
        dataHref: "/data#energy-industry",
      },
    },
  ],
} as const satisfies DomainViews;

export const POLICY_VIEWS = policyViews.views.map(({ id, label }) => ({ id, label }));
