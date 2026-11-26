"use client";

/**
 * Domain 04 — Geography of Ownership.
 * Map-first stage (Prices / Renting grammar): wide RegionMap, year slider under the
 * map, Map | Data swap. Measure stays in HousingExplorer. Ranked lists live on Data.
 */

import { useEffect, useMemo, useState } from "react";
import { RegionMap, type RegionDatum } from "@/brand/map";
import { EmptyStage, explorerClasses as t } from "../../..";
import { fmt } from "../../../data";
import { ReadoutCard } from "../../../instrument/ReadoutCard";
import inst from "../../../instrument/instrument.module.css";
import type { HousingV1 } from "../../load";
import gen from "../../../energy/generation.module.css";
import s from "./stock.module.css";

export type StockGeoMeasure = "owner" | "private" | "social" | "total";

type Props = {
  geography: HousingV1["stockGeography"];
  measure: StockGeoMeasure;
  year: number | null;
  onYear: (year: number | null) => void;
};

export const STOCK_GEO_MEASURE_OPTIONS: { value: StockGeoMeasure; label: string }[] = [
  { value: "owner", label: "Owner-occupied" },
  { value: "private", label: "Private rented" },
  { value: "social", label: "Social rented" },
  { value: "total", label: "All dwellings" },
];

export function stockGeoYearOptions(
  geography: HousingV1["stockGeography"],
): { value: string; label: string }[] {
  return [...geography.years].reverse().map((y) => ({ value: String(y), label: String(y) }));
}

function measureValue(
  r: { owner: number; privateRented: number; social: number; total: number },
  measure: StockGeoMeasure,
): number {
  if (measure === "owner") return r.owner;
  if (measure === "private") return r.privateRented;
  if (measure === "social") return r.social;
  return r.total;
}

export function stockGeographyFoot(
  geography: HousingV1["stockGeography"],
  measure: StockGeoMeasure,
  year: number | null,
): {
  definition: string;
  method: string[];
  source: string;
  dataHref: string;
} {
  const y =
    year != null && geography.years.includes(year)
      ? year
      : (geography.years[geography.years.length - 1] ?? null);
  const slice = geography.byYear.find((pack) => pack.year === y) ?? null;
  const measureLabel = STOCK_GEO_MEASURE_OPTIONS.find((m) => m.value === measure)?.label ?? "";
  return {
    definition: "Dwelling stock by English region, counted at 31 March.",
    method: [
      y != null ? `Coverage. English regions · ${measureLabel} · 31 March ${y}.` : "",
      "Social rented combines local-authority, private-registered-provider and other-public-sector dwellings.",
      slice?.england && slice.england.total > 0 && y != null
        ? `England all dwellings, 31 March ${y}: ${fmt.count(slice.england.total)}. That total is the national sum, not a region on the map.`
        : "",
      geography.districtYear != null
        ? `The local-authority list is Live Table 100, all dwellings, 31 March ${geography.districtYear}, the 15 largest districts. It does not follow the year above, and that table does not split owner-occupied from private rented.`
        : "",
      "Exact values for every region are under Map | Data. Domain Data also carries the geography tables.",
    ].filter(Boolean),
    source: "MHCLG · Live Table 109 · Live Table 100 · Boundaries: ONS Regions (December 2025)",
    dataHref: "/data#dwelling-stock-by-tenure",
  };
}

export function GeographyView({ geography, measure, year, onYear }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const [surface, setSurface] = useState<"map" | "data">("map");
  const years = geography.years;
  const latest = years[years.length - 1] ?? null;
  const y = year != null && years.includes(year) ? year : latest;
  const yearIndex = y != null ? Math.max(0, years.indexOf(y)) : Math.max(0, years.length - 1);
  const slice = geography.byYear.find((pack) => pack.year === y) ?? null;
  const regions = useMemo(() => slice?.regions ?? [], [slice]);
  const measureLabel = STOCK_GEO_MEASURE_OPTIONS.find((m) => m.value === measure)?.label ?? "";

  useEffect(() => {
    setSurface("map");
  }, [measure]);

  const mapData: RegionDatum[] = useMemo(() => {
    return regions.map((r) => {
      const v = measureValue(r, measure);
      return {
        code: r.id,
        value: v > 0 ? v : null,
        display: v > 0 ? fmt.countCompact(v) : "—",
      };
    });
  }, [regions, measure]);

  const selectedRegion = selected ? regions.find((r) => r.id === selected) : undefined;
  const selectedValue = selectedRegion ? measureValue(selectedRegion, measure) : null;

  const toggle = (code: string) => {
    if (!regions.some((r) => r.id === code)) return;
    setSelected((cur) => (cur === code ? null : code));
  };

  const setYearIndex = (index: number) => {
    const next = years[index];
    if (next == null) return;
    onYear(next === latest ? null : next);
  };

  if (years.length === 0) {
    return (
      <EmptyStage label="In preparation">
        Regional dwelling-stock series is not loaded yet. No estimated figures.
      </EmptyStage>
    );
  }

  const ranked = [...regions]
    .map((r) => ({ ...r, v: measureValue(r, measure) }))
    .filter((r) => r.v > 0)
    .sort((a, b) => b.v - a.v);

  return (
    <div className={s.geoRoot}>
      <div className={inst.mode} role="tablist" aria-label="Geography display">
        {(
          [
            ["map", "Map"],
            ["data", "Data"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={surface === id}
            className={inst.modeTab}
            onClick={() => setSurface(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {surface === "map" ? (
        <div className={s.geoMap}>
          <div className={s.geoMapFrame}>
            <RegionMap
              data={mapData}
              selected={selected}
              onSelect={toggle}
              size="wide"
              label={`Dwelling stock by English region — ${measureLabel}`}
              legendFormat={(v) => fmt.countCompact(v)}
              legendUnit="dwellings"
              emptyCaption="Select a region"
            />
            {selectedRegion && (
              <ReadoutCard
                head={`${selectedRegion.label} · 31 March ${y}`}
                style={{ left: 12, right: "auto", top: 40, bottom: "auto" }}
                rows={[
                  {
                    label: measureLabel,
                    value: selectedValue != null && selectedValue > 0 ? fmt.count(selectedValue) : "Not available",
                  },
                  ...(slice?.england
                    ? [
                        {
                          label: "England · all dwellings",
                          value: fmt.count(slice.england.total),
                        },
                      ]
                    : []),
                ]}
              />
            )}
          </div>

          <div className={s.geoTimeline} role="group" aria-label="As at 31 March">
            <div className={s.geoTimelineControls}>
              <button
                type="button"
                disabled={yearIndex <= 0}
                onClick={() => setYearIndex(yearIndex - 1)}
                aria-label="Previous year"
              >
                ←
              </button>
              <output>{y != null ? `31 March ${y}` : "—"}</output>
              <button
                type="button"
                disabled={yearIndex >= years.length - 1}
                onClick={() => setYearIndex(yearIndex + 1)}
                aria-label="Next year"
              >
                →
              </button>
              {slice?.england && (
                <span className={s.geoMicro}>
                  England · {fmt.countCompact(measureValue(slice.england, measure))} {measureLabel.toLowerCase()}
                </span>
              )}
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(0, years.length - 1)}
              value={yearIndex}
              aria-valuetext={y != null ? `31 March ${y}` : undefined}
              aria-label="As at 31 March"
              onChange={(e) => setYearIndex(Number(e.target.value))}
            />
            <div className={s.geoTimeEnds}>
              <span>{years[0] != null ? String(years[0]) : ""}</span>
              <span>{latest != null ? String(latest) : ""}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className={gen.stack}>
          <section className={gen.panel}>
            <h3 className={t.stageTitle}>
              English regions · {measureLabel}
              {y != null ? ` · 31 March ${y}` : ""}
            </h3>
            <div className={t.tableWrap}>
              <table className={t.table} aria-label={`Dwelling stock by English region, ${measureLabel}, ${y}`}>
                <thead>
                  <tr>
                    <th scope="col">Region</th>
                    <th scope="col">Owner-occupied</th>
                    <th scope="col">Private rented</th>
                    <th scope="col">Social rented</th>
                    <th scope="col">All dwellings</th>
                  </tr>
                </thead>
                <tbody>
                  {ranked.map((r) => (
                    <tr key={r.id} aria-selected={r.id === selected}>
                      <th scope="row">
                        <button type="button" className={s.geoPlaceBtn} onClick={() => { toggle(r.id); setSurface("map"); }}>
                          {r.label}
                        </button>
                      </th>
                      <td>{fmt.count(r.owner)}</td>
                      <td>{fmt.count(r.privateRented)}</td>
                      <td>{fmt.count(r.social)}</td>
                      <td>{fmt.count(r.total)}</td>
                    </tr>
                  ))}
                  {slice?.england && (
                    <tr>
                      <th scope="row">England</th>
                      <td>{fmt.count(slice.england.owner)}</td>
                      <td>{fmt.count(slice.england.privateRented)}</td>
                      <td>{fmt.count(slice.england.social)}</td>
                      <td>{fmt.count(slice.england.total)}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {geography.districtTotals.length > 0 && (
            <section className={gen.panel}>
              <h3 className={t.stageTitle}>
                Largest local authorities by total dwellings
                {geography.districtYear != null ? ` · 31 March ${geography.districtYear}` : ""}
              </h3>
              <div className={t.tableWrap}>
                <table className={t.table} aria-label="Largest local authorities by total dwellings">
                  <thead>
                    <tr>
                      <th scope="col">Local authority</th>
                      <th scope="col">All dwellings</th>
                    </tr>
                  </thead>
                  <tbody>
                    {geography.districtTotals.map((row) => (
                      <tr key={row.id}>
                        <th scope="row">{row.label}</th>
                        <td>{fmt.count(row.v)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
