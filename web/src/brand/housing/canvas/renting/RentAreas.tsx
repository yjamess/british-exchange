"use client";

/**
 * Renting › Regional change — regions × years, stepped tones of the publisher's annual change.
 * Shared ToneGrid (stage weight + ReadoutCard). Breaks scale from the published rises;
 * values below 0% sit in the lightest band (a fall).
 */

import { useEffect, useMemo, useState } from "react";
import { EmptyStage, fmt, formatSource } from "../../..";
import gen from "../../../energy/generation.module.css";
import { ToneGrid } from "../../../instrument/ToneGrid";
import type { RentAreasPayload } from "./areas.server";

export type { RentAreasPayload };

export function useRentAreas(enabled: boolean) {
  const [data, setData] = useState<RentAreasPayload | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!enabled || data) return;
    const ctrl = new AbortController();
    fetch("/api/housing/rent-areas", { signal: ctrl.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Not available");
        setData((await res.json()) as RentAreasPayload);
      })
      .catch((err: unknown) => {
        if ((err as { name?: string }).name !== "AbortError") setError("Private rents by area are not available right now.");
      });
    return () => ctrl.abort();
  }, [enabled, data]);
  return { data, error, loading: enabled && !data && !error };
}

const signed = (v: number) => fmt.pctSigned(v);

/** Figure strip for Regional change — latest year rise and extremes. */
export function rentRegionsFigures(data: RentAreasPayload) {
  const last = data.years.length - 1;
  const when = `${data.month} ${data.years[last]} – provisional`;
  // Fastest / slowest compare regions and nations; England is the reference, not a contender.
  const rows = data.regions
    .filter((r) => r.name !== "England")
    .map((r) => ({ name: r.name, v: r.v[last] }))
    .filter((r): r is { name: string; v: number } => r.v != null)
    .sort((a, b) => a.v - b.v);
  if (rows.length === 0) {
    return [{ label: "Annual change", value: "—", note: when }];
  }
  const lo = rows[0]!;
  const hi = rows[rows.length - 1]!;
  const eng = data.regions.find((r) => r.name === "England");
  const engV = eng?.v[last];
  return [
    { label: "Fastest rise", value: signed(hi.v), note: `${hi.name} – ${when}` },
    engV != null
      ? { label: "England", value: signed(engV), note: when }
      : { label: "Regions with a figure", value: String(rows.length), note: when },
    { label: lo.v < 0 ? "Largest fall" : "Slowest rise", value: signed(lo.v), note: `${lo.name} – ${when}` },
  ];
}

/** Shorter row labels so the name column does not push the grid right. Full name stays in the readout. */
function regionLabel(name: string): string {
  if (name === "Yorkshire and The Humber" || name === "Yorkshire and the Humber") return "Yorkshire & Humber";
  return name;
}

/**
 * Six breaks → seven map tones. First break is 0 so falls (< 0%) take the lightest band.
 * Step size follows the highest published rise (nice 1 / 2 / 2.5 / 5 / 10), not a fixed 10% ceiling.
 */
function rentChangeBreaks(values: number[]): number[] {
  const hi = Math.max(0, ...values.filter((v) => Number.isFinite(v)));
  const raw = Math.max(hi, 6) / 5;
  const exp = Math.floor(Math.log10(Math.max(raw, 1)));
  const mag = 10 ** exp;
  const n = raw / mag;
  const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  const step = nice * mag;
  return [0, step, 2 * step, 3 * step, 4 * step, 5 * step];
}

export function RentChangeGrid({ data }: { data: RentAreasPayload }) {
  const cols = useMemo(
    () => data.years.map((y, k) => ({ y, k })).filter(({ k }) => data.regions.some((r) => r.v[k] != null)),
    [data],
  );
  const thresholds = useMemo(() => {
    const vals = data.regions.flatMap((r) => r.v.filter((v): v is number => v != null));
    return rentChangeBreaks(vals);
  }, [data]);
  const england = data.regions.find((r) => r.name === "England");

  // Stage bar already carries the view title — one-panel body, no second stageTitle.
  return (
    <div className={gen.stack}>
      <section className={gen.panel}>
        <ToneGrid
          label={`Annual change in private rents, ${data.month} of each year, by region and nation`}
          rowLabel="Region"
          rows={data.regions.map((r) => ({ key: r.code, label: regionLabel(r.name) }))}
          cols={cols.map(({ y }) => ({ key: String(y), label: String(y) }))}
          cell={(ri, ci) => {
            const v = data.regions[ri]!.v[cols[ci]!.k];
            return v == null ? null : { v };
          }}
          thresholds={thresholds}
          format={(v) => `${v}%`}
          cellFormat={(v) => v.toFixed(1)}
          weight="stage"
          legendTitle="Annual change – %"
          describe={(ri, ci, c) =>
            `${data.regions[ri]!.name} – ${data.month} ${cols[ci]!.y} – ${c ? signed(c.v) : "no figure"}`
          }
          readout={(ri, ci, c) => {
            const region = data.regions[ri]!;
            const y = cols[ci]!.y;
            const k = cols[ci]!.k;
            if (c == null) {
              return {
                head: `${region.name} – ${data.month} ${y}`,
                rows: [{ label: "Annual change", value: "No figure" }],
              };
            }
            const prevCol = cols.find((col) => col.y === y - 1);
            const prev = prevCol != null ? region.v[prevCol.k] : null;
            const engV = england?.v[k] ?? null;
            const vsEng = engV != null ? c.v - engV : null;
            return {
              head: `${region.name} – ${data.month} ${y}`,
              rows: [
                {
                  label: c.v < 0 ? "Fall on a year earlier" : "Rise on a year earlier",
                  value: signed(c.v),
                },
                ...(engV != null && region.name !== "England"
                  ? [
                      { label: "England that month", value: signed(engV) },
                      {
                        label: vsEng! >= 0 ? "Faster than England by" : "Slower than England by",
                        value: `${Math.abs(vsEng!).toFixed(1)} points`,
                      },
                    ]
                  : []),
                ...(prev != null ? [{ label: `Change in ${y - 1}`, value: signed(prev) }] : []),
              ],
            };
          }}
          keyExtra={[{ mark: "missing", label: "No figure" }]}
        />
      </section>
    </div>
  );
}

export function RentAreasState({ loading, error }: { loading: boolean; error: string }) {
  if (error) return <EmptyStage label="Unavailable">{error}</EmptyStage>;
  if (loading) return <EmptyStage label="Loading">Fetching private rents by region…</EmptyStage>;
  return null;
}

export function rentAreasFoot(data: RentAreasPayload | null) {
  const when = data ? `${data.month} of each year, ${data.years[0]}–${data.years.at(-1)}` : "one month each year";
  return {
    definition: "How much average private rents rose or fell over the previous twelve months, as published by ONS.",
    method: [
      `Each cell is one region or nation in ${when}. Darker steps are faster rises; the lightest step is a fall.`,
      "Tone steps scale from the highest published rise on this chart. England first, then its regions and the other nations, ordered by latest average rent.",
      ...(data ? [`${data.month} ${data.years.at(-1)} is provisional and may be revised.`] : []),
    ],
    source: formatSource(
      "ONS",
      "Price Index of Private Rents",
      "regions and nations",
      data ? `${data.month} ${data.years[0]} to ${data.month} ${data.years.at(-1)}` : null,
    ),
    dataHref: "/data#private-rental-prices",
  };
}
