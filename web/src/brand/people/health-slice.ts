"use client";

/**
 * Health › load rows in the browser, only when a tab needs them.
 *
 * Plain language: the Life and health tab is small and arrives with the page. The deaths series
 * (about 30,000 rows) and the deprivation series (about 13,000) are not: sending them with the page
 * would slow every visitor, including those who never open Deaths, Map, Gaps or Data. So those tabs
 * ask the API for their own rows when they are shown, and the answer is remembered for the session.
 *
 * The API returns at most 10,000 rows per request, so one view can ask for several requests
 * (for example one per sex). They are read in parallel and merged into one list. If any request
 * is cut short by that cap, or fails, the view gets an error and shows "Not available": a
 * half-loaded chart that looks complete would be worse than none.
 *
 * Same idea as `useHouseholdsRows` (Households) and `useIndicatorSlice` (Migration); this one
 * takes a list of requests because Health reads whole series in parts. It stays in this domain's
 * own files so the two People domains can change independently.
 */

import { useEffect, useState } from "react";
import { fetchObservations, type Observation } from "@/lib/api";

export type HealthRowsStatus = "idle" | "loading" | "ready" | "error";

/** Answers already fetched in this browser session, shared by every Health view. */
const cache = new Map<string, Observation[]>();
/** One shared empty list, so "no rows yet" keeps the same identity between renders (stable memo inputs). */
const NO_ROWS: Observation[] = [];

function cacheKey(indicatorId: string, parts: Record<string, string>[]): string {
  const filters = parts
    .map((params) =>
      Object.keys(params)
        .sort()
        .map((k) => `${k}=${params[k]}`)
        .join("&"),
    )
    .join("|");
  return `${indicatorId}?${filters}`;
}

async function readParts(indicatorId: string, parts: Record<string, string>[]): Promise<Observation[]> {
  const answers = await Promise.all(parts.map((params) => fetchObservations(indicatorId, { limit: "10000", ...params })));
  for (const answer of answers) {
    if (answer.count > answer.returned) throw new Error(`${indicatorId}: a request hit the 10,000-row cap`);
  }
  return answers.flatMap((answer) => answer.observations);
}

export function useHealthRows(
  indicatorId: string,
  parts: Record<string, string>[],
  enabled: boolean,
): { status: HealthRowsStatus; rows: Observation[] } {
  const key = cacheKey(indicatorId, parts);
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
    // An indicator that is not in the cloud answers 404; that lands in `error` and the view
    // shows its "Not available" state instead of crashing.
    readParts(indicatorId, parts)
      .then((rows) => {
        cache.set(key, rows);
        if (!cancelled) setLoaded({ key, rows });
      })
      .catch(() => {
        if (!cancelled) setFailedKey(key);
      });
    return () => {
      cancelled = true;
    };
    // `parts` is rebuilt on every render, so the string `key` stands in for it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, indicatorId, key]);

  const rows = loaded?.key === key ? loaded.rows : (cache.get(key) ?? null);
  const status: HealthRowsStatus = !enabled
    ? "idle"
    : rows
      ? "ready"
      : failedKey === key
        ? "error"
        : "loading";
  return { status, rows: rows ?? NO_ROWS };
}
