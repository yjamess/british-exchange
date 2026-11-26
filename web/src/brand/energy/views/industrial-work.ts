import { ENERGY_SOURCE } from "../citations";
import type { DomainViews } from "./types";

export const industrialWorkViews = {
  domain: "industrial-work",
  status: "ready",
  defaultView: "landscape",
  views: [
    {
      id: "landscape",
      label: "Overview",
      instrument: "The labour landscape",
      params: ["year", "read"],
      evidence: {
        source: ENERGY_SOURCE.jobsLandscape,
        definition:
          "Manufacturing workforce jobs set beside output volume – national labour landscape.",
        method: [
          "Workforce jobs and Index of Production are separate ONS publications aligned by year.",
          "National manufacturing only – place ranks live on Manufacturing › Map.",
        ],
        geography: "United Kingdom",
        period: "1948–2025",
        dataHref: "/data?record=manufacturing-employment",
      },
    },
    {
      id: "productivity",
      label: "Productivity",
      instrument: "Output per hour and hours worked",
      params: ["year", "measure", "read"],
      evidence: {
        source: ENERGY_SOURCE.jobsProductivity,
        definition:
          "Official manufacturing output per hour or per job, with the published hours component.",
        method: [
          "Output per hour and per job are published by ONS directly, not worked out as output divided by jobs.",
          "Hours worked is the official hours index, not workforce jobs.",
        ],
        geography: "United Kingdom",
        period: "1994–2025",
        dataHref: "/data?record=manufacturing-output-per-hour",
      },
    },
    {
      id: "pay",
      label: "Pay",
      instrument: "Manufacturing pay",
      params: ["pay_measure", "sheet", "read"],
      evidence: {
        source: ENERGY_SOURCE.jobsPay,
        definition:
          "Median earnings for all manufacturing and each of its branches, in cash pounds, from the Annual Survey of Hours and Earnings.",
        method: [
          "Median is ONS's preferred average. Full-time and all-employee sheets stay separate.",
          "One survey year is shown; the year-on-year change is the percentage ONS publishes.",
        ],
        geography: "United Kingdom",
        period: "April pay period",
        dataHref: "/data?record=ashe-manufacturing-earnings",
      },
    },
    {
      id: "data",
      label: "Data",
      params: ["year"],
      evidence: {
        source: ENERGY_SOURCE.jobsData,
        definition:
          "Observation tables for manufacturing employment, output, productivity, pay and regional jobs.",
        method: ["One table per dataset."],
        geography: "United Kingdom and regions where published",
        period: "1948–2025",
        dataHref: "/data?record=manufacturing-employment",
      },
    },
  ],
} as const satisfies DomainViews;

export const INDUSTRIAL_WORK_VIEWS = industrialWorkViews.views.map(({ id, label }) => ({
  id,
  label,
}));
