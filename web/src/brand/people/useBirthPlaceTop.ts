"use client";

/**
 * Load one place's largest countries of birth on demand, in the browser.
 *
 * Why (plain language): England and Wales and the regions are small enough to build on the server
 * with the page, but there are about 330 local authorities. Reading them all would slow every
 * visit, so the page asks for one authority (about 80 rows) when someone picks it, and remembers it.
 */

import { useEffect, useState } from "react";
import { fetchObservations } from "@/lib/api";
import { BIRTH_DETAILED_ID, birthPlaceTop } from "./birth-top";
import type { BirthPlaceTop } from "./types";
import type { SliceStatus } from "./useIndicatorSlice";

/** Places already read in this browser session. null = read, but no usable total. */
const cache = new Map<string, BirthPlaceTop | null>();

/** Countries shown for a chosen local authority (regions use the same number). */
const LA_TOP = 3;

export function useBirthPlaceTop(
  code: string | null,
  enabled: boolean,
): { status: SliceStatus; place: BirthPlaceTop | null } {
  const [loaded, setLoaded] = useState<{ code: string; place: BirthPlaceTop | null } | null>(null);
  const [failedCode, setFailedCode] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !code) return;
    if (cache.has(code)) {
      setLoaded({ code, place: cache.get(code) ?? null });
      setFailedCode(null);
      return;
    }
    let cancelled = false;
    setFailedCode(null);
    fetchObservations(BIRTH_DETAILED_ID, { limit: "10000", geography_code: code })
      .then((res) => {
        const place = birthPlaceTop(res.observations, code, LA_TOP);
        cache.set(code, place);
        if (!cancelled) setLoaded({ code, place });
      })
      .catch(() => {
        if (!cancelled) setFailedCode(code);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, code]);

  if (!enabled || !code) return { status: "idle", place: null };
  if (cache.has(code)) return { status: "ready", place: cache.get(code) ?? null };
  if (loaded?.code === code) return { status: "ready", place: loaded.place };
  return { status: failedCode === code ? "error" : "loading", place: null };
}
