"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

/**
 * Stage notes → reference band.
 *
 * On a sector page, the stage's FigureRecord (What this shows – How it is counted – Terms)
 * no longer renders under the stage. It publishes its notes here, and the page's
 * ReferenceBand shows them in "What to know" and "Definitions" for the view that is open.
 * Outside a provider (lab pages, plain pages) FigureRecord renders as before.
 */
export type StageNotes = { definition: string[]; method: string[]; terms: string[] };

type Registry = {
  notes: StageNotes[];
  publish: (id: string, notes: StageNotes | null) => void;
};

const Ctx = createContext<Registry | null>(null);

export function StageRecordProvider({ children }: { children: ReactNode }) {
  const [byId, setById] = useState<Map<string, StageNotes>>(new Map());
  const publish = useCallback((id: string, notes: StageNotes | null) => {
    setById((prev) => {
      const next = new Map(prev);
      if (notes) next.set(id, notes);
      else next.delete(id);
      return next;
    });
  }, []);
  const value = useMemo(() => ({ notes: [...byId.values()], publish }), [byId, publish]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** True when stage notes should go to the band instead of rendering under the stage. */
export function useStageRecordTarget(): Registry["publish"] | null {
  return useContext(Ctx)?.publish ?? null;
}

/** Publish one stage's notes while it is mounted. `key` changes when the notes change. */
export function usePublishStageNotes(id: string, notes: StageNotes, key: string) {
  const publish = useStageRecordTarget();
  useEffect(() => {
    if (!publish) return;
    publish(id, notes);
    return () => publish(id, null);
    // `key` carries the content; `notes` is rebuilt each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publish, id, key]);
}

/** All published notes on the page, merged in mount order. */
export function useStageNotes(): StageNotes {
  const notes = useContext(Ctx)?.notes ?? [];
  return {
    definition: notes.flatMap((n) => n.definition),
    method: notes.flatMap((n) => n.method),
    terms: [...new Set(notes.flatMap((n) => n.terms))],
  };
}
