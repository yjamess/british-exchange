import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { EconomySector } from "@/brand/economy/EconomySector";
import { resolveEconomyDomain } from "@/brand/economy/domain-sources";
import { loadEconomy } from "@/brand/economy/load";
import { EnergySector } from "@/brand/energy/EnergySector";
import { legacyEnergyRedirect } from "@/brand/energy/legacy-views";
import { loadEnergy } from "@/brand/energy/load";
import { resolveEnergyDomain } from "@/brand/energy/domain-sources";
import { PeopleSector } from "@/brand/people/PeopleSector";
import { legacyPeopleRedirect, resolvePeopleDomain } from "@/brand/people/domain-sources";
import { loadPeople } from "@/brand/people/load";
import { SECTOR_PAGES } from "@/brand/sector-pages";
import { SectorTemplate } from "@/brand/template";
import { fetchIndicators } from "@/lib/api";
import { packTree } from "@/lib/wire";
import { buildReferences } from "@/brand/reference/build";
import type { IndicatorListItem } from "@/lib/api";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ sector: string }> };
type Search = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const config = SECTOR_PAGES[(await params).sector];
  return config ? { title: `${config.label} – British Exchange`, description: config.headline.join(" ") } : {};
}

/** Every sector except Housing, from configuration (web/src/brand/sector-pages.ts). Energy draws Domain 01. */
export default async function SectorRoute({ params, searchParams }: Params & Search) {
  const sector = (await params).sector;
  const config = SECTOR_PAGES[sector];
  if (!config) notFound();
  // Series titles for the domain lists; the page still renders (ids only) if the API is down.
  let catalogue: IndicatorListItem[] = [];
  try {
    catalogue = await fetchIndicators();
  } catch {
    catalogue = [];
  }
  const titles: Record<string, string> = Object.fromEntries(catalogue.map((i) => [i.indicator_id, i.title]));
  // Reference band (sources, citation, what to know) for every domain, so rail hops need no refetch.
  const references = buildReferences({
    sector,
    sectorLabel: config.label,
    sectorId: config.sectorId,
    domains: config.domains,
    catalogue,
  });
  if (sector === "energy") {
    const query = await searchParams;
    // Retired duplicate tabs (Jobs Atlas, Networks Capacity) go to the tab that kept the UI.
    const moved = legacyEnergyRedirect(query);
    if (moved) redirect(moved);
    // Same pattern as Housing: hydrate only the selected domain's declared packs.
    const domain = resolveEnergyDomain(query.domain);
    const data = await loadEnergy(domain);
    // Packed by column (`packTree`): the HTML carries a fraction of the raw rows' bytes.
    return <EnergySector config={config} titles={titles} data={packTree(data)} references={references} />;
  }
  if (sector === "economy") {
    const query = await searchParams;
    const domain = resolveEconomyDomain(query.domain);
    // Legacy scaffold domains → Wave A ids
    if (typeof query.domain === "string" && query.domain !== domain) {
      const u = new URLSearchParams();
      u.set("domain", domain);
      redirect(`/economy?${u}`);
    }
    const data = await loadEconomy(domain);
    return <EconomySector config={config} titles={titles} data={packTree(data)} references={references} />;
  }
  if (sector === "people") {
    const query = await searchParams;
    // Within Britain moved to its own domain (2026-12-02); old links land on the new tab.
    const moved = legacyPeopleRedirect(query);
    if (moved) redirect(`/people?${moved}`);
    const domain = resolvePeopleDomain(query.domain);
    if (typeof query.domain === "string" && query.domain !== domain) {
      const u = new URLSearchParams();
      u.set("domain", domain);
      redirect(`/people?${u}`);
    }
    const data = await loadPeople(domain);
    return <PeopleSector config={config} titles={titles} data={packTree(data)} references={references} />;
  }
  return <SectorTemplate config={config} titles={titles} references={references} />;
}
