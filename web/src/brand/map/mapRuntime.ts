/**
 * Browser MapLibre + PMTiles registration.
 *
 * Static import only — Next/webpack breaks dynamic `import("maplibre-gl")`
 * (and dynamic import of this file) with chunk URL undefined → `.split`.
 * Same pattern as `design-lab/maps/inkMap.ts` and MapLibre’s Next.js notes:
 * https://maplibre.org/maplibre-gl-js/docs/
 */
import * as maplibregl from "maplibre-gl";
import { Protocol } from "pmtiles";

let registered = false;

export function getMapRuntime(): typeof maplibregl {
  if (!registered) {
    // Webpack hides MapLibre's neighbour worker; serve the postinstall copy.
    maplibregl.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");
    maplibregl.addProtocol("pmtiles", new Protocol().tile);
    registered = true;
  }
  return maplibregl;
}
