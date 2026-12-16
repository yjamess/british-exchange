"use client";

/**
 * Education › load one indicator in the browser when a tab needs it.
 *
 * Wave A series are small (under 100 rows each), but the same pattern as Households
 * keeps tabs independent and lets a missing cloud series show "Not available".
 */

import { useEffect, useState } from "react";
import { fetchObservations, type Observation } from "@/lib/api";

export type EducationRowsStatus = "idle" | "loading" | "ready" | "error";

const cache = new Map<string, Observation[]>();
const NO_ROWS: Observation[] = [];

function cacheKey(indicatorId: string, params: Record<string, string>): string {
  const filters = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return `${indicatorId}?${filters}`;
}

const PAGE_SIZE = 10_000;

async function fetchAllRows(indicatorId: string, params: Record<string, string>): Promise<Observation[]> {
  const rows: Observation[] = [];
  for (let pages = 0; pages < 50; pages += 1) {
    const page = await fetchObservations(indicatorId, {
      ...params,
      limit: String(PAGE_SIZE),
      offset: String(rows.length),
    });
    rows.push(...page.observations);
    if (page.observations.length === 0 || rows.length >= page.count) break;
  }
  return rows;
}

export function useEducationRows(
  indicatorId: string,
  params: Record<string, string>,
  enabled: boolean,
): { status: EducationRowsStatus; rows: Observation[] } {
  const key = cacheKey(indicatorId, params);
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
    fetchAllRows(indicatorId, params)
      .then((all) => {
        cache.set(key, all);
        if (!cancelled) setLoaded({ key, rows: all });
      })
      .catch(() => {
        if (!cancelled) setFailedKey(key);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, indicatorId, key]);

  const rows = loaded?.key === key ? loaded.rows : (cache.get(key) ?? null);
  const status: EducationRowsStatus = !enabled
    ? "idle"
    : rows
      ? "ready"
      : failedKey === key
        ? "error"
        : "loading";
  return { status, rows: rows ?? NO_ROWS };
}
