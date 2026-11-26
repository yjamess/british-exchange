"use client";

/**
 * Shared LAD boundary pack for AreaMap (Housing Displacement / People Growing / …).
 * One module-level cache + one in-flight fetch so Strict Mode remounts and tab hops
 * never leave a stage stuck on "Loading map" after the pack has already arrived.
 */

import { useEffect, useState } from "react";
import type { Geometry } from "../housing/atlas/model";

let geometryCache: Geometry | null = null;
let geometryInflight: Promise<Geometry> | null = null;

function fetchGeometry(): Promise<Geometry> {
  if (geometryCache) return Promise.resolve(geometryCache);
  if (geometryInflight) return geometryInflight;
  geometryInflight = fetch("/api/housing/map-pack?variant=geometry")
    .then((r) => {
      if (!r.ok) throw new Error("Could not load boundaries.");
      return r.json() as Promise<{ geometry: Geometry }>;
    })
    .then((pack) => {
      if (!pack.geometry?.shapes?.length) {
        throw new Error("Boundary pack has no local-authority shapes.");
      }
      geometryCache = pack.geometry;
      return pack.geometry;
    })
    .finally(() => {
      geometryInflight = null;
    });
  return geometryInflight;
}

/** Local-authority boundaries for InkMap AreaMap stages. */
export function useLocalAuthorityGeometry() {
  const [geometry, setGeometry] = useState<Geometry | null>(() => geometryCache);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    if (geometryCache) {
      setGeometry(geometryCache);
      return;
    }
    fetchGeometry()
      .then((g) => {
        if (live) {
          setError("");
          setGeometry(g);
        }
      })
      .catch((e: unknown) => {
        if (live) setError(e instanceof Error ? e.message : "Could not load boundaries.");
      });
    return () => {
      live = false;
    };
  }, []);

  return { geometry, error };
}

/** @deprecated Prefer `useLocalAuthorityGeometry` — kept as alias for Housing imports. */
export const useGeometry = useLocalAuthorityGeometry;
