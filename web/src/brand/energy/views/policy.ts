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
        definition: [
          "A chronological list of checked industrial and energy decisions.",
          "Closed rows are solid electric. Open a row for the catalogue card: the story on the left, the register on the right.",
        ],
        method: [
          "Assent, commencement and programme publication dates stay separate fields.",
          "Linked indicators are context only — never treated as effects of the decision.",
        ],
        geography: "United Kingdom (and named nations on each event)",
        period: "Royal Assent or start date on each card",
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
          "Promises quoted from government and party documents. Where official figures count the same thing, for the same place and period, they sit beside the promise.",
        method: [
          "Otherwise you see the words alone. Sources sit in Notes.",
          "Figures that rise or fall with a promise do not prove the promise caused the change.",
        ],
        geography: "United Kingdom, or Great Britain where the pledge says so",
        period: "Date each pledge was made; figures from the latest release",
        dataHref: "/data#energy-industry",
      },
    },
  ],
} as const satisfies DomainViews;

export const POLICY_VIEWS = policyViews.views.map(({ id, label }) => ({ id, label }));
