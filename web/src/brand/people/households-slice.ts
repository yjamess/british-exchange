"use client";

/**
 * Households › load one indicator (or one slice of it) in the browser, only when a tab needs it.
 *
 * Why (plain language): the seven newer Households indicators hold about 20,000 rows between
 * them (young adults alone is 3,960). Sending all of that with the page would slow every visitor,
 * including those who never open Families, Partnerships or Living arrangements. So each tab asks
 * the API for its own rows when it is shown, and the answer is remembered for the session.
 *
 * The API caps one request at 10,000 rows and reports the whole match as `count`. A page that came
 * back short of `count` is not the whole answer, so `fetchAllRows` asks again with `offset` until
 * every row is in. Nothing is dropped silently when a table grows past one page.
 *
 * Same idea as `useIndicatorSlice` (Migration) but the filters are free-form, so a view can ask
 * for `{ category: "living_with_parents", demographic: "female" }`.
 * The API filters are listed in `get_observations` (src/britain_exchange/api.py):
 * `category` matches the `kind=` note and `demographic` matches the `sex=` note.
 */

import { useEffect, useState } from "react";
import { fetchObservations, type Observation } from "@/lib/api";

export type RowsStatus = "idle" | "loading" | "ready" | "error";

/** Answers already fetched in this browser session, shared by every Households view. */
const cache = new Map<string, Observation[]>();
/** One shared empty list, so "no rows yet" keeps the same identity between renders (stable memo inputs). */
const NO_ROWS: Observation[] = [];

function cacheKey(indicatorId: string, params: Record<string, string>): string {
  const filters = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return `${indicatorId}?${filters}`;
}

/** The API's largest page. */
const PAGE_SIZE = 10_000;

/**
 * Every row that matches, however many pages that takes. `count` is the size of the whole match
 * (see `get_observations` in `src/britain_exchange/api.py`), so the loop stops when all rows are in.
 * An empty page also stops it, so a server that never fills `count` cannot loop for ever.
 */
async function fetchAllRows(indicatorId: string, params: Record<string, string>): Promise<Observation[]> {
  const rows: Observation[] = [];
  // 50 pages is 500,000 rows, far more than any Households table; the bound only stops a loop that
  // would otherwise run for ever if a server ignored `offset`.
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

export function useHouseholdsRows(
  indicatorId: string,
  params: Record<string, string>,
  enabled: boolean,
): { status: RowsStatus; rows: Observation[] } {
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
    // An indicator that is not in the cloud yet answers 404; that lands in `error` and the view
    // shows its "Not available" state instead of crashing.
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
    // `params` is rebuilt on every render, so the string `key` stands in for it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, indicatorId, key]);

  const rows = loaded?.key === key ? loaded.rows : (cache.get(key) ?? null);
  const status: RowsStatus = !enabled
    ? "idle"
    : rows
      ? "ready"
      : failedKey === key
        ? "error"
        : "loading";
  return { status, rows: rows ?? NO_ROWS };
}
