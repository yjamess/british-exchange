import { ENERGY_SOURCE } from "../citations";
import type { DomainViews } from "./types";

export const lowCarbonViews = {
  domain: "low-carbon",
  status: "ready",
  defaultView: "guide",
  views: [
    {
      id: "guide",
      label: "Overview",
      instrument: "Field guide",
      params: ["tech", "year", "measure", "read"],
      evidence: {
        source: ENERGY_SOURCE.renewablesField,
        definition: "Orientation to low-carbon capacity, generation and load factors for selected technologies.",
        method: [
          "Capacity, generation and load factors come from separate publications.",
          "Do not treat load factor as a plant’s metered output share for a single site.",
        ],
        geography: "United Kingdom",
        period: "Annual",
        dataHref: "/data?record=renewable-electricity-load-factors",
      },
    },
    {
      id: "capacity",
      label: "Capacity",
      instrument: "Capacity and output",
      params: ["tech", "year", "lf_basis", "read"],
      evidence: {
        source: ENERGY_SOURCE.renewablesField,
        definition: "Installed capacity set beside annual generation and published load factors for one technology.",
        method: [
          "Nameplate capacity is not generation. The load factor follows the selected basis.",
        ],
        geography: "United Kingdom",
        period: "Annual",
        dataHref: "/data?record=electricity-capacity-by-technology",
      },
    },
    {
      id: "pipeline",
      label: "Pipeline",
      params: ["tech", "year", "lane", "stage", "pipe_tech", "read"],
      evidence: {
        source: ENERGY_SOURCE.renewablesPipeline,
        definition: "Renewables and storage projects not yet operating, from the Renewable Energy Planning Database.",
        method: [
          "Pipeline status is planning, not guaranteed build. Operational sites belong on Generation › Map.",
        ],
        geography: "United Kingdom planning register",
        period: "Latest quarterly edition",
        dataHref: "/data?record=renewable-energy-planning-operational",
      },
    },
    {
      id: "buildout",
      label: "Buildout",
      params: ["tech", "year", "read"],
      evidence: {
        source: ENERGY_SOURCE.renewablesField,
        definition: "How installed low-carbon capacity has built out over the published years.",
        method: ["Buildout uses capacity tables; it is not a forecast."],
        geography: "United Kingdom",
        period: "Annual",
        dataHref: "/data?record=electricity-capacity-by-technology",
      },
    },
    {
      id: "data",
      label: "Data",
      params: ["tech"],
      evidence: {
        source: ENERGY_SOURCE.renewablesField,
        definition: "Observation tables for load factors, plant factors, capacity and generation used here.",
        method: ["One table per dataset."],
        geography: "United Kingdom",
        period: "Annual",
        dataHref: "/data?record=renewable-electricity-load-factors",
      },
    },
  ],
} as const satisfies DomainViews;

export const LOW_CARBON_VIEWS = lowCarbonViews.views.map(({ id, label }) => ({ id, label }));
