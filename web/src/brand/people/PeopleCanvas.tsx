"use client";

/**
 * People & Society explorer — shared SectorPage + Explorer shell.
 * Rail: ten domains (01–10). Ready canvases: Population, Migration, Households, Health, Education.
 */

import type { ReferenceBandProps } from "../reference/ReferenceBand";
import { useCallback, useMemo, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrivalFrom, readArrival } from "../connections";
import { REF_ICON_PLATES } from "../Plate";
import type { SectorConfig } from "../sector-pages";
import { EmptyStage, Explorer, ExplorerHead, SourceLine, Stage, type ExplorerDomain } from "../template";
import { SectorPage } from "../template/SectorPage";
import { useDomainData } from "../template/useDomainData";
import { unpackTree, type Wire } from "@/lib/wire";
import { useHeroSize } from "../template/useHeroSize";
import { EducationCanvas } from "./EducationCanvas";
import { HealthCanvas } from "./HealthCanvas";
import { HouseholdsCanvas } from "./HouseholdsCanvas";
import { MigrationCanvas } from "./MigrationCanvas";
import { PopulationCanvas } from "./PopulationCanvas";
import {
  PEOPLE_DOMAIN_IDS,
  PEOPLE_READY_DOMAINS,
  PEOPLE_STAGE_EMPTY,
  type EducationPack,
  type HealthPack,
  type HouseholdsPack,
  type MigrationPack,
  type PeopleDomainId,
  type PopulationPack,
} from "./types";

type PeoplePacks = {
  population: PopulationPack;
  migration: MigrationPack;
  households: HouseholdsPack;
  health: HealthPack;
  education: EducationPack;
};

function resolveActive(raw: string | null): PeopleDomainId {
  if (!raw) return "population";
  if ((PEOPLE_DOMAIN_IDS as string[]).includes(raw)) return raw as PeopleDomainId;
  return "population";
}

export function PeopleView({
  config,
  data,
  references,
}: {
  config: SectorConfig;
  titles: Record<string, string>;
  data: Wire<PeoplePacks>;
  /** ReferenceBand content per domain id (`buildReferences`). */
  references?: Record<string, ReferenceBandProps>;
}) {
  const initialData = useMemo(() => unpackTree(data), [data]);
  const hero = useHeroSize("population");
  const urlDomain = resolveActive(useSearchParams().get("domain"));
  const hop = useDomainData<PeopleDomainId, PeoplePacks>({
    endpoint: "/api/people/domain",
    initialDomain: urlDomain,
    initialData,
    urlDomain,
    decode: (json) => unpackTree(json as Wire<PeoplePacks>),
  });
  return (
    <SectorPage
      name={config.name}
      label={config.label}
      hero={hero}
      plate={{ ...config.plate, treatment: "print" }}
      reference={references?.[urlDomain]}
    >
      <PeopleCanvas
        config={config}
        population={hop.data.population}
        migration={hop.data.migration}
        households={hop.data.households}
        health={hop.data.health}
        education={hop.data.education}
        hop={hop}
      />
    </SectorPage>
  );
}

function PeopleCanvas({
  config,
  population,
  migration,
  households,
  health,
  education,
  hop,
}: {
  config: SectorConfig;
  hop: { pending: PeopleDomainId | null; go: (next: PeopleDomainId, href: string) => void };
  population: PopulationPack;
  migration: MigrationPack;
  households: HouseholdsPack;
  health: HealthPack;
  education: EducationPack;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const active = resolveActive(params.get("domain"));

  const select = useCallback(
    (id: string) => {
      const next = resolveActive(id);
      if (next === active) return;
      const u = new URLSearchParams();
      u.set("domain", next);
      hop.go(next, `${pathname}?${u}`);
    },
    [pathname, hop, active],
  );

  const domains: ExplorerDomain[] = config.domains.map((d) => ({
    id: d.id,
    title: d.title,
    short: d.short,
    question: d.question,
    plate: d.plate ? REF_ICON_PLATES[d.plate] : undefined,
    status: PEOPLE_READY_DOMAINS.has(d.id as PeopleDomainId) ? "ready" : "preparation",
  }));
  const domain = config.domains.find((d) => d.id === active) ?? config.domains[0]!;
  const arrival = readArrival(params);

  let canvas: ReactNode = null;
  if (active === "population") {
    canvas = <PopulationCanvas pack={population} />;
  } else if (active === "migration") {
    canvas = <MigrationCanvas pack={migration} />;
  } else if (active === "households") {
    canvas = <HouseholdsCanvas pack={households} />;
  } else if (active === "health") {
    canvas = <HealthCanvas pack={health} />;
  } else if (active === "education") {
    canvas = <EducationCanvas pack={education} />;
  }

  return (
    <Explorer
      sector={config.label}
      indexLabel={config.indexLabel}
      domains={domains}
      active={hop.pending ?? active}
      onSelectDomain={select}
      busy={hop.pending ? (config.domains.find((d) => d.id === hop.pending)?.title ?? hop.pending) : null}
    >
      {arrival ? <ArrivalFrom from={arrival.from} returnHref={arrival.returnHref} /> : null}
      {!PEOPLE_READY_DOMAINS.has(active) || !canvas ? (
        <>
          <ExplorerHead />
          <Stage
            title={domain.title}
            foot={
              <SourceLine
                rows={[
                  {
                    label: "Data",
                    text: domain.series.length
                      ? `${domain.series.length} series in the catalogue for this domain`
                      : "No series in the catalogue for this domain yet",
                    href: `/data#${config.sectorId}`,
                    linkLabel: `All ${config.label} series`,
                  },
                ]}
              />
            }
          >
            <EmptyStage label={PEOPLE_STAGE_EMPTY.preparation.label}>
              {PEOPLE_STAGE_EMPTY.preparation.hint}
            </EmptyStage>
          </Stage>
        </>
      ) : (
        canvas
      )}
    </Explorer>
  );
}
