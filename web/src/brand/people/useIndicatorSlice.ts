"use client";

/**
 * Load one slice of a large indicator on demand, in the browser.
 *
 * Why (plain language): the Home Office nationality series has about 25,000
 * rows. Loading all of it with the page would add several megabytes for every
 * visitor, even those who never open that breakdown. The API can return one
 * route at a time (`category=<route>`, at most ~4,600 rows), so the page asks
 * for a slice only when its tab is shown, and remembers it.
 */

import { useEffect, useState } from "react";
import { fetchObservations, type Observation } from "@/lib/api";

export type SliceStatus = "idle" | "loading" | "ready" | "error";

/** Slices already fetched in this browser session, shared by every component. */
const cache = new Map<string, Observation[]>();

export function useIndicatorSlice(
  indicatorId: string,
  category: string,
  enabled: boolean,
): { status: SliceStatus; rows: Observation[] } {
  const key = `${indicatorId}|${category}`;
  const [loaded, setLoaded] = useState<{ key: string; rows: Observation[] } | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const hit = cache.get(key);
    if (hit) {
      setLoaded({ key, rows: hit });
      setFailedKey(null);
      return;
    }
    let cancelled = false;
    setFailedKey(null);
    fetchObservations(indicatorId, { limit: "10000", category })
      .then((res) => {
        cache.set(key, res.observations);
        if (!cancelled) setLoaded({ key, rows: res.observations });
      })
      .catch(() => {
        if (!cancelled) setFailedKey(key);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, indicatorId, category, key]);

  const rows = loaded?.key === key ? loaded.rows : (cache.get(key) ?? null);
  const status: SliceStatus = !enabled
    ? "idle"
    : rows
      ? "ready"
      : failedKey === key
        ? "error"
        : "loading";
  return { status, rows: rows ?? [] };
}
