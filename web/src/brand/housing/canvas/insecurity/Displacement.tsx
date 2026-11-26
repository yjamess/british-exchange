"use client";

/**
 * Domain 08 — The Geography of Displacement.
 * Housing Prices map chrome: map + place readout (legend inside), then RankBars.
 * Measure / search controls live in HousingExplorer. No table-code jargon on screen.
 */

import { ReadoutCard } from "../../../instrument/ReadoutCard";
import { useMemo } from "react";
import { EmptyStage, MapLegend, explorerClasses as t } from "../../..";
import { fmt } from "../../../data";
import { RankBars } from "../../../instrument/TimeChart";
import { useLocalAuthorityGeometry } from "../../../map/useLocalAuthorityGeometry";
import { AreaMap } from "../../atlas/AreaMap";
import { breaks, formatValue, type Area } from "../../atlas/model";
import type { HousingV1 } from "../../load";
import { qKey, stockLabel } from "./periods";
import s from "./insecurity.module.css";
import gen from "../../../energy/generation.module.css";

export { useLocalAuthorityGeometry as useGeometry } from "../../../map/useLocalAuthorityGeometry";

type Ins = HousingV1["insecurity"];
export type DisplacementMode = "rate" | "share";

type Props = {
  insecurity: Ins;
  area: string;
  mode: DisplacementMode;
  onArea: (code: string | null) => void;
};

const MEASURE: Record<
  DisplacementMode,
  { id: string; label: string; unit: string; figure: string }
> = {
  rate: {
    id: "ta-per-thousand",
    label: "Households in temporary accommodation per 1,000",
    unit: "per 1,000 households",
    figure: "per 1,000 households",
  },
  share: {
    id: "ta-out-of-area-share",
    label: "Share placed outside the authority",
    unit: "% of households in temporary accommodation",
    figure: "placed outside the authority",
  },
};

export const DISPLACEMENT_MEASURE_OPTIONS: { value: DisplacementMode; label: string }[] = [
  { value: "rate", label: MEASURE.rate.label },
  { value: "share", label: MEASURE.share.label },
];

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dateLabel = (iso: string) =>
  iso ? `${Number(iso.slice(8, 10))} ${MON[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}` : "the latest date";

/** Raw out-of-area share; above 100% the two published counts don't line up. */
function rawShare(p: HousingV1["insecurity"]["taPlaces"][number]): number | null {
  return p.outOfArea != null && p.households != null && p.households > 0 ? (p.outOfArea / p.households) * 100 : null;
}

/** Share shown on the map: withheld (null) when placements exceed the households counted. */
function outOfAreaShare(p: HousingV1["insecurity"]["taPlaces"][number]): number | null {
  const v = rawShare(p);
  return v != null && v > 100 ? null : v;
}

export function displacementFoot(insecurity: Ins, mode: DisplacementMode): {
  definition: string;
  method: string[];
  source: string;
} {
  const date = dateLabel(insecurity.taDurationDate);
  return {
    definition:
      mode === "share"
        ? "Share of an authority's households in temporary accommodation that were placed outside its own area."
        : "Households in temporary accommodation per 1,000 households in the authority.",
    method: [
      "The map shows where the homelessness duty sits, not where any family lives.",
      mode === "share"
        ? "Out-of-area share = households placed outside the authority ÷ households in temporary accommodation, same authority and date (Exchange derivation). Where an authority reports more placements than households, the two counts don't line up and no share is shown."
        : "Rate is the published households-per-thousand figure for temporary accommodation.",
      "Placement counts have no published destinations — no connection lines are drawn.",
      "Unshaded places: not published, suppressed, or outside England.",
    ],
    source: `MHCLG – local temporary accommodation tables – England – stock on ${date}`,
  };
}

export function Displacement({ insecurity, area, mode, onArea }: Props) {
  const { geometry, error } = useLocalAuthorityGeometry();
  const places = insecurity.taPlaces;
  const date = dateLabel(insecurity.taDurationDate);
  const measure = MEASURE[mode];

  const valueFor = (p: Ins["taPlaces"][number]) => (mode === "rate" ? p.rate : outOfAreaShare(p));

  const areas: Area[] = useMemo(
    () => places.map((p) => ({ code: p.code, name: p.name, level: "local" as const, values: [valueFor(p)] })),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- valueFor depends on mode only
    [places, mode],
  );
  const ranked = useMemo(
    () =>
      places
        .map((p) => ({ id: p.code, label: p.name, v: valueFor(p) }))
        .filter((r): r is { id: string; label: string; v: number } => r.v != null)
        .sort((a, b) => b.v - a.v),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- valueFor depends on mode only
    [places, mode],
  );

  const selected = places.find((p) => p.code === area) ?? null;
  const selectedV = selected ? valueFor(selected) : null;
  const rank = selected ? ranked.findIndex((r) => r.id === selected.code) + 1 : 0;
  const thresholds = breaks(measure.id, "price");
  const engOut = insecurity.headlines.outOfAreaEngland;
  const engOutT = insecurity.headlines.outOfAreaEnglandT;

  if (places.length === 0) {
    return (
      <EmptyStage label="In preparation">
        Local temporary-accommodation tables are not loaded yet. No estimated figures.
      </EmptyStage>
    );
  }

  return (
    <div className={gen.stack}>
      <section className={gen.panel}>
        <h3 className={t.stageTitle}>
          {measure.label} – England – {date}
        </h3>
        <div className={s.mapGrid}>
          <div className={s.mapCol}>
            {geometry ? (
              <AreaMap
                shapes={geometry.shapes}
                areas={areas}
                month={0}
                measure={measure.id}
                mode="price"
                selected={area}
                comparison=""
                onSelect={(code) => onArea(code === area ? null : code)}
                flow
                compact
                coverage="Local authorities – England"
                mapLabel="Map of English local authorities. The count is where the homelessness duty sits, not where a household lives."
              />
            ) : (
              <EmptyStage label={error ? "Map unavailable" : "Loading map"}>
                {error || "Fetching local-authority boundaries…"}
              </EmptyStage>
            )}
          </div>

          <aside className={s.readout} aria-live="polite" aria-label="Place record">
            <p className="bo-label">In focus</p>
            {selected ? (
              <>
                <ReadoutCard placement="inline" head={`${selected.name} – ${date}`} rows={[
                  {
                    label: measure.figure,
                    value:
                      selectedV != null
                        ? mode === "rate" ? selectedV.toFixed(1) : `${selectedV.toFixed(0)}%`
                        : mode === "share" && (rawShare(selected) ?? 0) > 100
                          ? "Not comparable – more placements than households"
                          : "Not available",
                  },
                  ...(rank > 0 ? [{ label: "Rank", value: `${ordinal(rank)} of ${ranked.length}` }] : []),
                  { label: "In temporary accommodation", value: selected.households == null ? "Not published" : `${fmt.count(selected.households)} households` },
                  { label: "Children", value: selected.children == null ? "Not published" : fmt.count(selected.children) },
                  { label: "Per 1,000 households", value: selected.rate == null ? "Not published" : selected.rate.toFixed(1) },
                  { label: "Placed outside the authority", value: selected.outOfArea == null ? "Not published or suppressed" : `${fmt.count(selected.outOfArea)} households` },
                ]} />
                {selected.days.some((d) => d.mean != null || d.median != null) && (
                  <div className={t.tableWrap}>
                    <table className={t.table}>
                      <caption>Days there so far, by accommodation type</caption>
                      <thead>
                        <tr>
                          <th scope="col">Type</th>
                          <th scope="col">Mean</th>
                          <th scope="col">Median</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selected.days
                          .filter((d) => d.mean != null || d.median != null)
                          .map((d) => (
                            <tr key={d.id}>
                              <th scope="row">{d.label}</th>
                              <td>{d.mean == null ? "—" : fmt.count(d.mean)}</td>
                              <td>{d.median == null ? "—" : fmt.count(d.median)}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            ) : (
              engOut != null && (
                <ReadoutCard placement="inline" head={`England – ${engOutT != null ? stockLabel(qKey(engOutT)) : date}`} rows={[
                  { label: "Households placed outside their authority", value: fmt.count(engOut) },
                ]} />
              )
            )}

            <MapLegend
              title={measure.unit}
              thresholds={thresholds}
              format={(v) => formatValue(v, measure.id, "price", true)}
            />
          </aside>
        </div>
      </section>

      <section className={gen.panel}>
        <h3 className={t.stageTitle}>Highest 20 authorities – {date}</h3>
        <RankBars
          label={`${measure.label} – highest 20 – ${date}`}
          rows={ranked.slice(0, 20).map((r) => ({ ...r, active: r.id === area }))}
          format={(v) => (mode === "rate" ? v.toFixed(1) : `${v.toFixed(0)}%`)}
          onSelect={(id) => onArea(id === area ? null : id)}
        />
      </section>
    </div>
  );
}

function ordinal(n: number) {
  const sfx = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${sfx[(v - 20) % 10] ?? sfx[v] ?? sfx[0]}`;
}
