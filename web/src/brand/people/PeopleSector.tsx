import { Suspense } from "react";
import { BrandRoot } from "../BrandRoot";
import type { ReferenceBandProps } from "../reference/ReferenceBand";
import type { SectorConfig } from "../sector-pages";
import { PeopleView } from "./PeopleCanvas";
import type { PeopleData } from "./load";
import type { Wire } from "@/lib/wire";

/** People & Society page: BrandRoot → SectorPage → Explorer (Domain 01 visual review). */
export function PeopleSector({
  config,
  titles = {},
  data,
  references,
}: {
  config: SectorConfig;
  titles?: Record<string, string>;
  /** The selected domain's packs, packed by column (`packTree`); PeopleView unpacks. */
  data: Wire<PeopleData>;
  /** ReferenceBand content per domain id (`buildReferences`). */
  references?: Record<string, ReferenceBandProps>;
}) {
  return (
    <BrandRoot>
      <Suspense fallback={null}>
        <PeopleView config={config} titles={titles} data={data} references={references} />
      </Suspense>
    </BrandRoot>
  );
}
