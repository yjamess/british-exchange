"use client";

/**
 * Load the detailed LA×LA age × sex pack in the browser, only when Journeys › By age is open.
 *
 * Why: the pack is about 14 MB. Putting it in the page props would make every visit to the
 * Migration page heavier. The browser asks for it once, when the view needs it, and remembers it.
 */

import { useEffect, useState } from "react";
import { fetchPackJson } from "@/lib/api";
import type { InternalLaOdAgeSexPack } from "./types";

export type PackStatus = "idle" | "loading" | "ready" | "error";

const PACK_ID = "people.internal-migration-la-od-age-sex";

/** The pack once loaded, shared by every component in this browser session. */
let cached: InternalLaOdAgeSexPack | null = null;
/** One request at a time, however many components ask. */
let inFlight: Promise<InternalLaOdAgeSexPack> | null = null;

export function useInternalAgeSexPack(enabled: boolean): {
  status: PackStatus;
  pack: InternalLaOdAgeSexPack | null;
} {
  const [, setTick] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!enabled || cached) return;
    let cancelled = false;
    setFailed(false);
    inFlight ??= fetchPackJson<InternalLaOdAgeSexPack>(PACK_ID);
    inFlight
      .then((pack) => {
        cached = pack;
        if (!cancelled) setTick((n) => n + 1);
      })
      .catch(() => {
        inFlight = null;
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  if (cached) return { status: "ready", pack: cached };
  if (!enabled) return { status: "idle", pack: null };
  return { status: failed ? "error" : "loading", pack: null };
}
