"use client";

import { ReferenceBand } from "@/brand";
import { GlossaryProvider, useGlossary } from "@/brand/term";
import type { GlossaryTerm } from "@/lib/api";

/* Lab use of the shared ReferenceBand (web/src/brand/reference/).
   Live pages get definitions from the glossary the root layout loads. When the API is
   not running locally that registry is empty, so the lab supplies the same rows from
   data/glossary/terms.yaml as a fallback. Copy below is placeholder. */

const row = (slug: string, short: string, definition: string): GlossaryTerm => ({
  slug, short, full_name: short, definition, note: "", sector: "", group: "", related_indicator_ids: [], source_url: "",
});
const FALLBACK: GlossaryTerm[] = [
  row("ashe", "ASHE", "An annual survey of employee jobs used to estimate pay levels and their distribution across occupations, industries and places."),
  row("median", "Median", "The middle value: half are above it and half below."),
  row("nominal", "Nominal", "Pounds of the month or year shown, with no adjustment for inflation."),
  row("real-terms", "Real terms", "Pounds restated in the money of a chosen month so that inflation is removed; here an Exchange calculation using CPI."),
  row("cpih", "CPIH", "A consumer price index that adds estimated owner occupiers’ housing costs and Council Tax to CPI coverage."),
];

const PROPS = {
  know: [
    "Pay is the middle weekly wage of full-time employee jobs in April each year, before tax and other deductions.",
    "The survey covers employees only. Self-employed people are not in these figures.",
    "One person with two jobs appears twice, once for each job.",
    "The real-terms line restates past pay in today’s prices so that rises in prices are taken out.",
    "Local authority figures come from smaller samples and move more from year to year.",
  ],
  terms: ["ashe", "median", "nominal", "real-terms", "cpih"],
  sources: [
    { id: "ashe", publisher: "ONS", title: "Annual Survey of Hours and Earnings – Table 1 – UK, regions and local authorities", release: "October 2025", href: "https://www.ons.gov.uk/employmentandlabourmarket/peopleinwork/earningsandworkinghours" },
    { id: "cpih", publisher: "ONS", title: "Consumer price inflation – CPIH index – UK", release: "monthly", href: "https://www.ons.gov.uk/economy/inflationandpriceindices" },
  ],
  sourcesNote: "Real-terms pay is worked out by the Exchange from these two sources.",
  dataHref: "/economy?domain=wages&view=data",
  citation:
    "Office for National Statistics (2025), Annual Survey of Hours and Earnings. Processed by British Exchange, indicator ashe-national-earnings. Retrieved 23 November 2026.",
  csvHref: "#",
};

export function Reference() {
  const live = useGlossary();
  const band = <ReferenceBand {...PROPS} />;
  return live.size > 0 ? band : <GlossaryProvider terms={FALLBACK}>{band}</GlossaryProvider>;
}
