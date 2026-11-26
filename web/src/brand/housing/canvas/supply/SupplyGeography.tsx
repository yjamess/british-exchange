"use client";

/**
 * Domain 05 — Where Britain Is Building (Map).
 * One map: local-authority AreaMap (Live Table 122). Regions (Table 118) sit on Data —
 * never a second choropleth on the same stage.
 * Rate = net additions ÷ dwelling stock at FY open × 1,000 (Tables 100 / 109).
 * Measure control lives in HousingExplorer.
 */

import { useEffect, useMemo, useState } from "react";
import { EmptyStage, MapLegend, explorerClasses as t } from "../../..";
import { fmt } from "../../../data";
import { RankBars } from "../../../instrument/TimeChart";
import { ReadoutCard } from "../../../instrument/ReadoutCard";
import inst from "../../../instrument/instrument.module.css";
import { AreaMap } from "../../atlas/AreaMap";
import { breaks, formatValue, type Area } from "../../atlas/model";
import type { SupplyGeo } from "../../load";
import { useGeometry } from "../insecurity/Displacement";
import insecurity from "../insecurity/insecurity.module.css";
import gen from "../../../energy/generation.module.css";

type Props = {
  geography: SupplyGeo;
  measure: GeographyMeasure;
  area: string;
  onArea: (code: string | null) => void;
};

export type GeographyMeasure = "count" | "share" | "rate";

export const GEOGRAPHY_MEASURE_OPTIONS: { value: GeographyMeasure; label: string }[] = [
  { value: "count", label: "Dwellings" },
  { value: "share", label: "Share of England" },
  { value: "rate", label: "Per 1,000 dwellings" },
];

export const isGeographyMeasure = (v: string | null): v is GeographyMeasure =>
  v === "count" || v === "share" || v === "rate";

function measureLabel(measure: GeographyMeasure): string {
  if (measure === "share") return "Share of England";
  if (measure === "rate") return "Per 1,000 dwellings";
  return "Net additions";
}

function regionValue(
  r: SupplyGeo["regions"][number],
  measure: GeographyMeasure,
): number | null {
  if (measure === "share") return r.shareOfEngland * 100;
  if (measure === "rate") return r.ratePerThousand;
  return r.v;
}

function placeValue(
  p: { v: number; ratePerThousand: number | null },
  measure: GeographyMeasure,
): number | null {
  if (measure === "rate") return p.ratePerThousand;
  return p.v;
}

function formatMeasure(v: number, measure: GeographyMeasure): string {
  if (measure === "share") return `${v.toFixed(1)}%`;
  if (measure === "rate") return `${v.toFixed(1)}`;
  return fmt.count(v);
}

export function geographyFoot(
  geography: SupplyGeo,
  measure: GeographyMeasure,
): {
  definition: string;
  method: string[];
  source: string;
  dataHref: string;
} {
  const yearLabel = geography.yearLabel;
  const stockNote =
    geography.stockYear != null
      ? `Stock open is all dwellings at 31 March ${geography.stockYear} (Live Tables 100 and 109).`
      : "Stock open uses Live Tables 100 and 109 when the matching 31 March year is published.";
  return {
    definition: `Where net additional dwellings were added in England${yearLabel ? ` in ${yearLabel}` : ""}${geography.provisional ? " (provisional)" : ""}.`,
    method: [
      geography.england != null
        ? `England total: ${fmt.count(geography.england)} net additional dwellings${yearLabel ? `, ${yearLabel}` : ""}${geography.provisional ? ", provisional" : ""}${
            geography.englandRate != null ? ` – ${geography.englandRate.toFixed(1)} per 1,000 dwellings` : ""
          }.`
        : "",
      "The map is local authority districts (Live Table 122). English regions (Live Table 118) are under Map | Data.",
      "Metropolitan counties are totals of those districts, so they are not listed beside them.",
      "Counts are net additions, not quarterly building-control completions.",
      measure === "share"
        ? "Share of England is a region reading. The district map stays on net additions."
        : "",
      measure === "rate"
        ? `Per 1,000 dwellings = net additions ÷ stock open × 1,000. ${stockNote}`
        : stockNote,
    ].filter(Boolean),
    source: [
      "MHCLG – Live Table 118 – Live Table 122 – Live Table 100 – Live Table 109",
      "Boundaries: local authorities for the district atlas",
      yearLabel,
      geography.provisional ? "provisional" : "",
    ]
      .filter(Boolean)
      .join(" – "),
    dataHref: "/data#net-additional-dwellings",
  };
}

export function SupplyGeography({ geography, measure, area, onArea }: Props) {
  const [surface, setSurface] = useState<"map" | "data">("map");
  const { geometry, error } = useGeometry();
  const yearLabel = geography.yearLabel;
  const label = measureLabel(measure);
  const atlasMeasure = measure === "rate" ? "net-additions-rate" : "net-additions";
  // Share of England is region-only; the district map stays on count.
  const districtMeasure: GeographyMeasure = measure === "share" ? "count" : measure;
  const districtLabel = measureLabel(districtMeasure);

  useEffect(() => {
    setSurface("map");
  }, [measure]);

  const regionBars = useMemo(() => {
    return geography.regions
      .map((r) => {
        const v = regionValue(r, measure);
        return {
          id: r.id,
          label: r.label,
          v: v ?? 0,
          missing: v == null,
        };
      })
      .filter((r) => !r.missing && r.v !== 0)
      .sort((a, b) => b.v - a.v);
  }, [geography.regions, measure]);

  const areas: Area[] = useMemo(() => {
    return geography.mapPlaces.map((p) => ({
      code: p.code,
      name: p.name,
      level: "local" as const,
      values: [placeValue(p, districtMeasure)],
    }));
  }, [geography.mapPlaces, districtMeasure]);

  const rankedPlaces = useMemo(() => {
    return geography.mapPlaces
      .map((p) => {
        const v = placeValue(p, districtMeasure);
        return { id: p.code, label: p.name, v: v ?? 0, missing: v == null };
      })
      .filter((r) => !r.missing)
      .sort((a, b) => b.v - a.v);
  }, [geography.mapPlaces, districtMeasure]);

  if (geography.regions.length === 0 && geography.mapPlaces.length === 0) {
    return (
      <EmptyStage label="In preparation">
        Regional and local-authority net additions are not loaded yet. No estimated figures.
      </EmptyStage>
    );
  }

  const selected = geography.mapPlaces.find((p) => p.code === area) ?? null;
  const rank = selected ? rankedPlaces.findIndex((r) => r.id === selected.code) + 1 : 0;
  const hasDistrictMap = geography.mapPlaces.length > 0;

  return (
    <div className={gen.stack}>
      <div className={inst.mode} role="tablist" aria-label="Supply map display">
        {(
          [
            ["map", "Map"],
            ["data", "Data"],
          ] as const
        ).map(([id, tabLabel]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={surface === id}
            className={inst.modeTab}
            onClick={() => setSurface(id)}
          >
            {tabLabel}
          </button>
        ))}
      </div>

      {surface === "map" ? (
        hasDistrictMap ? (
          <section className={gen.panel}>
            <h3 className={t.stageTitle}>
              Local authority districts – {districtLabel.toLowerCase()}
              {yearLabel ? ` – ${yearLabel}` : ""}
            </h3>
            <div className={insecurity.mapGrid}>
              <div className={insecurity.mapCol}>
                {geometry ? (
                  <AreaMap
                    shapes={geometry.shapes}
                    areas={areas}
                    month={0}
                    measure={atlasMeasure}
                    mode="price"
                    selected={area}
                    comparison=""
                    onSelect={(code) => onArea(code === area ? null : code)}
                    flow
                    compact
                    coverage="Local authorities – England"
                    mapLabel={`Map of English local authorities, shaded by ${districtLabel.toLowerCase()}.`}
                  />
                ) : (
                  <EmptyStage label={error ? "Map unavailable" : "Loading map"}>
                    {error || "Fetching local-authority boundaries…"}
                  </EmptyStage>
                )}
              </div>

              <aside className={insecurity.readout} aria-live="polite" aria-label="Place record">
                <p className="bo-label">In focus</p>
                {selected ? (
                  <ReadoutCard
                    placement="inline"
                    head={`${selected.name}${yearLabel ? ` – ${yearLabel}` : ""}`}
                    rows={[
                      ...(rank > 0
                        ? [{ label: "Rank", value: `${ordinal(rank)} of ${rankedPlaces.length}` }]
                        : []),
                      { label: "Net additions", value: fmt.count(selected.v) },
                      {
                        label: "Per 1,000 dwellings",
                        value:
                          selected.ratePerThousand != null
                            ? selected.ratePerThousand.toFixed(1)
                            : "Not available",
                      },
                    ]}
                  />
                ) : (
                  <>
                    {geography.england != null ? (
                      <ReadoutCard
                        placement="inline"
                        head={`England${yearLabel ? ` – ${yearLabel}` : ""}`}
                        rows={[
                          { label: "Net additions", value: fmt.count(geography.england) },
                          ...(geography.englandRate != null
                            ? [
                                {
                                  label: "Per 1,000 dwellings",
                                  value: geography.englandRate.toFixed(1),
                                },
                              ]
                            : []),
                        ]}
                      />
                    ) : (
                      <p className={insecurity.readoutMeta}>
                        Select a local authority on the map. No place is chosen until you do.
                      </p>
                    )}
                  </>
                )}

                <MapLegend
                  title={districtMeasure === "rate" ? "per 1,000" : "net additions"}
                  thresholds={breaks(atlasMeasure, "price")}
                  format={(v) => formatValue(v, atlasMeasure, "price", true)}
                />
              </aside>
            </div>
          </section>
        ) : (
          <EmptyStage label="District map unavailable">
            Local-authority net additions are not loaded. Open Data for English regions.
          </EmptyStage>
        )
      ) : (
        <div className={gen.stack}>
          {regionBars.length > 0 && (
            <section className={gen.panel}>
              <h3 className={t.stageTitle}>
                English regions – {label.toLowerCase()}
                {yearLabel ? ` – ${yearLabel}` : ""}
              </h3>
              <RankBars
                label="Net additional dwellings by English region"
                rows={regionBars}
                format={(v) => formatMeasure(v, measure)}
              />
            </section>
          )}
          {rankedPlaces.length > 0 && (
            <section className={gen.panel}>
              <h3 className={t.stageTitle}>
                Local authority districts – {districtLabel.toLowerCase()}
                {yearLabel ? ` – ${yearLabel}` : ""}
              </h3>
              <RankBars
                label="Net additional dwellings by local authority"
                rows={rankedPlaces.slice(0, 20).map((r) => ({
                  ...r,
                  active: area === r.id,
                }))}
                format={(v) => formatMeasure(v, districtMeasure)}
                onSelect={(code) => onArea(code === area ? null : code)}
              />
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}
