/**
 * Build each domain's ReferenceBand content on the server, from what already exists:
 *   - Sources and the citation come from the indicator catalogue (`/indicators`), using the
 *     series a domain declares (SECTOR_PAGES `series`, Housing `DOMAIN_SOURCES`).
 *   - "What to know", glossary terms and the derived-measure note are written by hand in
 *     `copy.ts`. Nothing is inferred from registry caveats: those are working notes, not
 *     public copy.
 * A domain with neither series nor copy gets no band.
 */

import type { IndicatorListItem } from "@/lib/api";
import type { ReferenceBandProps } from "./ReferenceBand";
import { REFERENCE_COPY } from "./copy";
import { shortPublisher } from "../template/publisher";

export type ReferenceDomain = { id: string; title: string; series: readonly string[] };

const MONTH = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function fmt(iso: string, f: Intl.DateTimeFormat): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : f.format(d);
}

export function buildReferences({
  sector,
  sectorLabel,
  sectorId,
  domains,
  catalogue,
}: {
  /** Route slug, the key in REFERENCE_COPY (e.g. "economy", "housing"). */
  sector: string;
  sectorLabel: string;
  /** Catalogue sector id, the `/data#…` anchor. */
  sectorId: string;
  domains: readonly ReferenceDomain[];
  catalogue: readonly IndicatorListItem[];
}): Record<string, ReferenceBandProps> {
  const byId = new Map(catalogue.map((i) => [i.indicator_id, i]));
  const out: Record<string, ReferenceBandProps> = {};
  for (const d of domains) {
    const copy = REFERENCE_COPY[sector]?.[d.id] ?? {};
    const items = [...new Set(d.series)].map((id) => byId.get(id)).filter((i): i is IndicatorListItem => !!i);
    const sources = items.map((i) => ({
      id: i.indicator_id,
      publisher: shortPublisher(i.publisher),
      title: i.title,
      release: i.release_date ? `released ${fmt(i.release_date, MONTH)}` : undefined,
      href: i.source_url || undefined,
    }));
    const publishers = [...new Set(items.map((i) => shortPublisher(i.publisher)).filter(Boolean))];
    const retrieved = items.map((i) => i.retrieved_at).filter(Boolean).sort().at(-1) ?? "";
    const citation =
      items.length > 0
        ? `British Exchange, “${d.title}”, ${sectorLabel}. Data from ${publishers.join(", ")}` +
          (retrieved ? `, retrieved ${fmt(retrieved, DAY)}.` : ".")
        : undefined;
    const props: ReferenceBandProps = {
      know: copy.know,
      terms: copy.terms,
      sources,
      sourcesNote: copy.sourcesNote,
      dataHref: items.length > 0 ? `/data#${sectorId}` : undefined,
      citation,
    };
    const empty = !props.know?.length && !props.terms?.length && sources.length === 0;
    if (!empty) out[d.id] = props;
  }
  return out;
}
