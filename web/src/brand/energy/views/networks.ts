import { ENERGY_SOURCE } from "../citations";
import type { DomainViews } from "./types";

export const networksViews = {
  domain: "networks",
  status: "ready",
  defaultView: "queue",
  views: [
    {
      id: "queue",
      label: "Queue",
      instrument: "Connections queue",
      params: ["read"],
      evidence: {
        source: ENERGY_SOURCE.networksQueue,
        definition:
          "Projects waiting to connect to Great Britain’s high-voltage network, by progress and kind of plant, from the system operator’s register.",
        method: [
          "Agreed connection dates in each contract, not forecasts that a project will connect that day.",
          "Already connected is the connected megawatts of built projects at the register date.",
          "Great Britain only. Not a map of local wires or spare capacity.",
        ],
        geography: "Great Britain",
        period: "Latest register",
        dataHref: "/data?record=transmission-entry-capacity-register",
      },
    },
    {
      id: "grid",
      label: "Map",
      instrument: "Invisible grid – SSEN pilot",
      params: ["area", "lines", "site"],
      evidence: {
        source: ENERGY_SOURCE.networksGrid,
        definition:
          "SSEN Distribution substations and overhead lines of 22 kV and above in southern England and the north of Scotland.",
        method: [
          "One network operator only; not a national map.",
          "Overhead lines only. Not spare capacity.",
        ],
        geography: "Southern England and the north of Scotland",
        period: "Latest release",
        dataHref: "/data?record=ssen-distribution-network-atlas",
      },
    },
    {
      id: "data",
      label: "Data",
      params: ["dataset", "year"],
      evidence: {
        source: `${ENERGY_SOURCE.networksQueue} and ${ENERGY_SOURCE.networksGrid}`,
        definition:
          "Every connection agreement on the system operator’s register, and counts of SSEN Distribution substations and overhead line segments.",
        method: ["One table per register."],
        geography: "Great Britain",
        period: "Latest registers",
        dataHref: "/data?record=transmission-entry-capacity-register",
      },
    },
  ],
} as const satisfies DomainViews;

export const NETWORKS_VIEWS = networksViews.views.map(({ id, label }) => ({ id, label }));
