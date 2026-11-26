import { ENERGY_SOURCE } from "../citations";
import type { DomainViews } from "./types";

export const manufacturingViews = {
  domain: "manufacturing",
  status: "ready",
  defaultView: "anatomy",
  views: [
    {
      id: "anatomy",
      label: "Branches",
      instrument: "The production anatomy",
      params: ["year", "from", "level", "industry", "measure", "read"],
      evidence: {
        source: ENERGY_SOURCE.manufacturingIopBranches,
        definition:
          "Each manufacturing branch’s share of UK manufacturing, or how its volume index changed between two years.",
        method: [
          "Share of manufacturing uses the weights ONS applies in the Index of Production — they add up within a level.",
          "Volume change compares a branch’s own index between two years — not its size relative to other branches.",
        ],
        geography: "United Kingdom",
        period: "1997–2024",
        dataHref: "/data?record=manufacturing-iop-by-division",
      },
    },
    {
      id: "output-jobs",
      label: "Output and jobs",
      instrument: "Output and jobs",
      params: ["year", "read"],
      evidence: {
        source: ENERGY_SOURCE.manufacturingLandscape,
        definition:
          "All of manufacturing, three ways: volume made, people in workforce jobs, and share of the UK economy.",
        method: [
          "Each panel is a separate ONS series with its own unit – volume index, thousands of jobs, and % of gross value added.",
        ],
        geography: "United Kingdom",
        period: "1948–2025",
        dataHref: "/data?record=manufacturing-employment",
      },
    },
    {
      id: "places",
      label: "Map",
      instrument: "Regional employee jobs",
      // `level` picks Broad vs Detailed branches, so an `industry` id is only meaningful with it
      // (the retired Jobs Atlas carried it; Map must too or branch links lose their level).
      params: ["year", "from", "level", "industry", "region"],
      evidence: {
        source: ENERGY_SOURCE.manufacturingBres,
        definition:
          "Where manufacturing employee jobs sit by region — all manufacturing, or one Anatomy branch.",
        method: [
          "All manufacturing covers UK countries and English regions.",
          "A selected branch covers Great Britain regions only – Northern Ireland is not in the open-access figures.",
        ],
        geography: "United Kingdom and Great Britain regions",
        period: "2019–2024",
        dataHref: "/data?record=bres-manufacturing-employee-jobs-by-region",
      },
    },
    {
      id: "data",
      label: "Data",
      params: ["year"],
      evidence: {
        source: ENERGY_SOURCE.manufacturingIop,
        definition:
          "Observation tables for manufacturing branches, national volume, economy share, employment, productivity and regional jobs.",
        method: ["One table per dataset."],
        geography: "United Kingdom and regions",
        period: "1948–2026",
        dataHref: "/data?record=manufacturing-iop-by-division",
      },
    },
  ],
} as const satisfies DomainViews;

export const MANUFACTURING_VIEWS = manufacturingViews.views.map(({ id, label }) => ({ id, label }));
