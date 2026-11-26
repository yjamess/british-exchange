"use client";

/**
 * Energy Domain 01 — Electricity Generation stage.
 * One Notes foot (FigureRecord) — definition/method never duplicated in the plot.
 * Multi-chart titles use explorer `stageTitle` (Housing pipeline pattern).
 */

import { energyTerms } from "./terms";
import { ReadoutCard } from "../instrument/ReadoutCard";
import { useMemo } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEnergyNavigation } from "./navigation";
import {
  ChangeRows,
  RankBars,
  TimeChart,
  type ChartSeries,
} from "../instrument/TimeChart";
import {
  ChartTableControl,
  ControlRow,
  EmptyStage,
  ExplorerHead,
  FigureRecord,
  FigureStrip,
  MenuControl,
  RankSurface,
  ResetButton,
  SearchControl,
  SeriesSurface,
  Stage,
  asSurfaceRead,
  explorerClasses as t,
  type ExplorerFigure,
  type ExplorerView,
  type SurfaceRead,
} from "../template";
import {
  filterStations,
  normalizeRegion,
  parseStationKey,
  resolveStationSelection,
  stationGroup,
  stationKey,
  stationTechnology,
  technologyLabel,
} from "./station-model";
import {
  CAPACITY_BUCKETS,
  bucketTotals,
  capacityBucket,
  fmtGw,
  historyDecadeFlows,
  largestClosures,
  regionCapacityRows,
  type AtlasReading,
} from "./atlas-model";
import {
  EnergyStageFollow,
  FollowStep,
  buildArrivalContext,
  followFuelConnection,
} from "../connections";
import { ENERGY_SOURCE } from "./citations";
import { energySource, spanLabel } from "./source";
import { FUELS, followFuel, fuelById, type FuelId } from "./fuels";
import {
  annualLabel,
  compareFuels,
  compositionRows,
  fmtShare,
  fmtTwh,
  fuelTrajectory,
  yearRow,
  yearsOf,
  type YearFuel,
} from "./generation-model";
import {
  capacityRowsForYear,
  yearTotals,
  yearMonthlyLines,
  type AtlasPack,
  type CapacityPack,
  type GenerationPack,
  type YearPack,
} from "./packs";
import { fmtT } from "../data";
import { StationPointMap, type StationPoint } from "../charts/StationPointMap";
import type { Observation } from "@/lib/api";
import { ChangingCurrent, type CurrentState } from "./ChangingCurrent";
import { CompareFlow } from "./CompareFlow";
import { GlyphRows } from "../instrument/GlyphRows";
import { ENERGY_GLYPH_PLATES, type EnergyGlyphId } from "../Plate";
import {
  LONG_FUELS,
  LONG_RUN_SOURCE,
  fmtChange,
  hasFuelValue,
  fmtPct,
  fmtPctSigned,
  fmtTWh,
  longFuel,
  value as lrValue,
  type Layout,
  type LongFuelId,
  type LongRunPack,
  type LongYear,
} from "./long-run";
import s from "./generation.module.css";
import { GENERATION_VIEWS, STAGE_EMPTY } from "./views";

const VIEWS: ExplorerView[] = [...GENERATION_VIEWS];

type Measure = "absolute" | "share";

type GenState = {
  view: string;
  measure: Measure;
  year: number;
  compare: number;
  fuel: FuelId;
  from: number;
  to: number;
};

function clampYear(n: number, years: number[], fallback: number): number {
  if (!Number.isFinite(n) || years.length === 0) return fallback;
  if (years.includes(n)) return n;
  return years.reduce((best, y) => (Math.abs(y - n) < Math.abs(best - n) ? y : best), years[0]!);
}

/**
 * What each control holds when the URL names nothing. `readState` falls back to these,
 * and Reset compares against them, so "opens with" and "reset to" cannot drift apart.
 */
function stateDefaults(years: number[]): Omit<GenState, "view"> {
  const latest = years.at(-1) ?? 2024;
  const earliest = years[0] ?? 1998;
  return {
    measure: "absolute",
    year: latest,
    compare: Math.max(earliest, latest - 10),
    fuel: "coal",
    from: earliest,
    to: latest,
  };
}

function readState(params: URLSearchParams, years: number[]): GenState {
  const d = stateDefaults(years);
  const view = VIEWS.some((v) => v.id === params.get("view")) ? params.get("view")! : "current";
  const measure: Measure = params.get("measure") === "share" ? "share" : d.measure;
  const year = clampYear(Number(params.get("year") || d.year), years, d.year);
  const compare = clampYear(Number(params.get("compare") || d.compare), years, d.from);
  const fuel = (fuelById(params.get("fuel") || d.fuel)?.id ?? d.fuel) as FuelId;
  const from = clampYear(Number(params.get("from") || d.from), years, d.from);
  const to = clampYear(Number(params.get("to") || d.to), years, d.to);
  return { view, measure, year, compare, fuel, from: Math.min(from, to), to: Math.max(from, to) };
}

type LongState = { group: LongFuelId | null; layout: Layout; reading: string | null; ask: string | null };

function readLong(params: URLSearchParams): LongState {
  const g = params.get("group");
  const group = LONG_FUELS.some((f) => f.id === g && f.selectable) ? (g as LongFuelId) : null;
  return { group, layout: params.get("layout") === "stream" ? "stream" : "axis", reading: params.get("reading"), ask: params.get("ask") };
}

export function GenerationCanvas({
  pack,
  capacity,
  longRun = null,
  yearMix = null,
  atlas = null,
}: {
  pack: GenerationPack | null;
  capacity: CapacityPack | null;
  /** DESNZ Electricity since 1920 — draws Changing Current and Compare when present. */
  longRun?: LongRunPack | null;
  /** NESO GB half-hourly pin → monthly MWh for A Year in Power. */
  yearMix?: YearPack | null;
  /** REPD renewables + DUKES 5.11 fossil/nuclear stations. */
  atlas?: AtlasPack | null;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { sync: writeUrl } = useEnergyNavigation("generation");
  const mix = pack?.mix ?? [];
  const years = yearsOf(mix);
  const latest = years.at(-1) ?? 2024;

  // Long run (1920–2025) beside ET 5.1 (1998–): `year` and `compare` clamp to either series.
  const lrMix = longRun?.mix ?? [];
  const lrYears = lrMix.map((y) => y.year);
  const allYears = [...new Set([...lrYears, ...years])].sort((a, b) => a - b);
  const state = readState(searchParams, allYears);
  const long = readLong(searchParams);
  // Shared URL utility: replaceState + prune to the active view’s declared params.
  const sync = (patch: Partial<GenState>) => writeUrl(patch);
  const syncLong = (patch: Partial<LongState>) => writeUrl(patch);

  const { view, measure, compare, fuel, from, to } = state;
  const read = asSurfaceRead(searchParams.get("read"));
  const setRead = (next: SurfaceRead) => writeUrl({ read: next === "table" ? "table" : null });
  const year = view === "capacity" && capacity
    ? clampYear(state.year, capacity.years, capacity.years.at(-1) ?? latest)
    : state.year;
  const rawFamily = searchParams.get("family");
  const mapFamily: AtlasFamily = rawFamily === "renewable" || rawFamily === "storage" || rawFamily === "fossil" || rawFamily === "nuclear" ? rawFamily : "all";
  const rawReading = searchParams.get("atlas");
  const atlasReading: AtlasReading =
    rawReading === "regions" || rawReading === "openings" ? rawReading : "stations";
  const atlasRegion = searchParams.get("region") ?? "";
  const row = yearRow(mix, year);
  const compareRow = yearRow(mix, compare);
  const follow = followFuel(fuel);

  const useLong = lrMix.length > 0 && (state.view === "current" || state.view === "compare" || (state.view === "data" && searchParams.get("dataset") !== "quarterly"));
  const lrEarliest = lrYears[0] ?? LONG_RUN_SOURCE.seriesStart;
  const lrLatest = lrYears.at(-1) ?? LONG_RUN_SOURCE.seriesStart;
  const lrYear = clampYear(year, lrYears, lrLatest);
  const lrFrom = clampYear(compare, lrYears, lrEarliest);
  const lrRow = lrMix.find((y) => y.year === lrYear);
  const lrFromRow = lrMix.find((y) => y.year === lrFrom);
  const currentState: CurrentState = { measure, layout: long.layout, year: lrYear, group: long.group, reading: long.reading };
  const onCurrent = (patch: Partial<CurrentState>) => {
    const { year: y, measure: m, ...rest } = patch;
    if (y != null || m != null) sync({ ...(y != null ? { year: y } : {}), ...(m != null ? { measure: m } : {}) });
    if (Object.keys(rest).length) syncLong(rest);
  };
  // Reset: URL keys on this tab that differ from the tab's real default. Only what the tab
  // exposes counts, so an untouched tab shows no Reset and a changed one clears exactly its own keys.
  const defaults = stateDefaults(allYears);
  const resetKeys: string[] = [];
  if (view === "current" || view === "compare" || view === "capacity" || view === "year") {
    const dirty = (key: string, isDirty: boolean) => {
      if (isDirty) resetKeys.push(key);
    };
    dirty("read", read === "table");
    if (view !== "capacity" && view !== "year") dirty("measure", measure !== defaults.measure);
    if (useLong) {
      dirty("year", lrYear !== clampYear(defaults.year, lrYears, lrLatest));
      if (view === "compare") dirty("compare", lrFrom !== clampYear(defaults.compare, lrYears, lrEarliest));
      if (view === "current") {
        dirty("group", Boolean(long.group));
        dirty("layout", long.layout !== "axis");
        dirty("reading", Boolean(long.reading));
        dirty("ask", Boolean(long.ask));
      }
    } else {
      const defaultYear =
        view === "capacity" && capacity
          ? clampYear(defaults.year, capacity.years, capacity.years.at(-1) ?? defaults.year)
          : defaults.year;
      dirty("year", year !== defaultYear);
      if (view === "compare") dirty("compare", compare !== defaults.compare);
      if (view === "current") {
        dirty("fuel", fuel !== defaults.fuel);
        dirty("from", from !== defaults.from);
        dirty("to", to !== defaults.to);
      }
    }
  }
  const resetControls = () => writeUrl(Object.fromEntries(resetKeys.map((key) => [key, null])));

  const lrFigures: ExplorerFigure[] = (() => {
    if (!lrRow) return [];
    if (view === "compare" && lrFromRow) {
      const d = lrRow.total - lrFromRow.total;
      return [
        { label: `Total ${lrFrom}`, value: fmtTWh(lrFromRow.total), note: lrFromRow.estimated ? "DESNZ estimate" : "Reported" },
        { label: `Total ${lrYear}`, value: fmtTWh(lrRow.total), note: lrRow.estimated ? "DESNZ estimate" : "Reported" },
        { label: "Change", value: `${d >= 0 ? "+" : "−"}${fmtTWh(Math.abs(d))}`, note: `${fmtPctSigned((d / lrFromRow.total) * 100)} of the ${lrFrom} total` },
      ];
    }
    const selected = LONG_FUELS.find(f => f.id === long.group);
    if (view === "current" && selected) return [
      { label: `${selected.label} – ${lrYear}`, value: fmtTWh(lrRow.v[selected.id]), note: lrRow.estimated ? "DESNZ estimate – UK" : "Reported – UK" },
      { label: "Share of generation", value: fmtPct(lrValue(lrRow, selected.id, "share")), note: `Of all UK generation in ${lrYear}` },
      { label: "All generation", value: fmtTWh(lrRow.total), note: String(lrYear) },
    ];
    const top = LONG_FUELS.filter((f) => f.selectable).reduce((a, b) => (lrRow.v[b.id] > lrRow.v[a.id] ? b : a));
    const lowCarbon = lrValue(lrRow, "nuclear", "share") + lrValue(lrRow, "renewables", "share");
    return [
      { label: `Total generation – ${lrYear}`, value: fmtTWh(lrRow.total), note: `United Kingdom – ${lrRow.estimated ? "DESNZ estimate" : "reported"}` },
      { label: "Largest share", value: fmtPct(lrValue(lrRow, top.id, "share")), note: `${top.label} – ${lrYear}` },
      { label: "Low-carbon share", value: fmtPct(lowCarbon), note: "Nuclear, wind, solar and hydro" },
    ];
  })();

  const figures: ExplorerFigure[] = useMemo(() => {
    if (!row) return [];
    const coalShare = row.total > 0 ? (row.byFuel.coal / row.total) * 100 : 0;
    const windTwh = row.byFuel["onshore-wind"] + row.byFuel["offshore-wind"];
    return [
      {
        label: "Total generation",
        value: `${fmtTwh(row.total)} TWh`,
        note: row.partial ? `${year} – partial year (${row.quarters} quarters)` : `${year} – UK`,
      },
      { label: "Coal share", value: fmtShare(coalShare), note: "Of UK generation that year" },
      {
        label: "Wind",
        value: `${fmtTwh(windTwh)} TWh`,
        note: "Onshore + offshore components",
      },
    ];
  }, [row, year]);

  const capacityFigures: ExplorerFigure[] = (() => {
    if (view !== "capacity" || !capacity) return [];
    const rows = capacityRowsForYear(capacity.observations, year);
    if (rows.length === 0) return [];
    const total = rows.reduce((a, r) => a + r.v, 0);
    const gen = yearRow(mix, year);
    return [
      { label: `Installed capacity – ${year}`, value: fmtGw(total), note: "All technologies – nameplate" },
      { label: "Largest technology", value: fmtGw(rows[0]!.v), note: rows[0]!.label },
      {
        label: `Generation – ${year}`,
        value: gen ? `${fmtTwh(gen.total)} TWh` : "—",
        note: gen ? (gen.partial ? "Part year so far" : "United Kingdom") : "Not yet published for this year",
      },
    ];
  })();

  const yearFigures: ExplorerFigure[] = (() => {
    if (view !== "year" || !yearMix || yearMix.observations.length === 0) return [];
    const y = yearTotals(yearMix.observations);
    const monthName = (ym: string) =>
      new Date(`${ym}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
    return [
      { label: `Generated – ${yearMix.year}`, value: `${fmtTwh(y.total)} TWh`, note: y.months < 12 ? `Great Britain – ${y.months} months` : "Great Britain – imports not included" },
      { label: "Largest source", value: y.largest ? `${fmtTwh(y.largest[1])} TWh` : "—", note: y.largest?.[0] ?? "" },
      { label: "Busiest month", value: y.busiest ? `${fmtTwh(y.busiest[1])} TWh` : "—", note: y.busiest ? monthName(y.busiest[0]) : "" },
    ];
  })();

  // Map figures follow the Map controls (reading, stations, technology, search, region).
  const atlasTechnology = searchParams.get("technology") ?? "";
  const atlasSearch = searchParams.get("q") ?? "";
  const atlasFigures: ExplorerFigure[] = (() => {
    if (view !== "atlas" || !atlas) return [];
    if (atlasReading === "openings") {
      const flows = historyDecadeFlows(atlas.history?.records ?? []);
      if (flows.length === 0) return [];
      const span = `${flows[0]!.decade}s–${flows.at(-1)!.decade}s`;
      const opened = flows.reduce((a, d) => a + d.openedMw, 0) / 1000;
      const closed = flows.reduce((a, d) => a + d.closedMw, 0) / 1000;
      const biggest = largestClosures(atlas.history?.records ?? [], 1)[0];
      return [
        { label: "Commissioned", value: fmtGw(opened), note: `Nameplate – ${span}` },
        { label: "Closed or planned to close", value: fmtGw(closed), note: `Nameplate – ${span}` },
        ...(biggest
          ? [{
              label: "Largest closure",
              value: `${(biggest.capacityMw ?? 0).toLocaleString("en-GB")} MW`,
              note: `${biggest.name}${biggest.closureOrPlanned ? ` – ${String(biggest.closureOrPlanned).slice(0, 4)}` : ""}`,
            }]
          : []),
      ];
    }
    const all: StationPoint[] = [...atlas.renewablePoints, ...(atlas.stations?.points ?? [])];
    const points =
      atlasReading === "regions"
        ? filterStations(all, mapFamily, atlasTechnology, "", "")
        : filterStations(all, mapFamily, atlasTechnology, atlasSearch, atlasRegion);
    const buckets = CAPACITY_BUCKETS.map((b) => ({ ...b, ...bucketTotals(points, b.id) })).filter((b) => b.sites > 0);
    const out: ExplorerFigure[] = [
      {
        label: "Matching sites",
        value: points.length.toLocaleString("en-GB"),
        note: atlasReading === "stations" && atlasRegion ? normalizeRegion(atlasRegion) : "Mapped register sites",
      },
      ...buckets.map((b) => ({
        label: b.label,
        value: fmtGw(b.gw),
        note: `${b.register} – ${b.sites.toLocaleString("en-GB")} sites`,
      })),
    ];
    if (buckets.length === 1) {
      const groups = new Map<string, number>();
      points.forEach((p) => groups.set(stationTechnology(p), (groups.get(stationTechnology(p)) ?? 0) + p.mw));
      const largestTech = [...groups.entries()].sort((a, b) => b[1] - a[1])[0];
      if (largestTech) out.push({ label: "Largest technology", value: fmtGw(largestTech[1] / 1000), note: technologyLabel(largestTech[0]) });
    }
    return out;
  })();

  // Source line: publisher – series – geography – period, period taken from what the stage shows.
  const etSpan = spanLabel(years);
  const atlasPeriod = (() => {
    if (!atlas) return null;
    if (atlasReading === "openings") {
      const flows = historyDecadeFlows(atlas.history?.records ?? []);
      return flows.length ? `${flows[0]!.decade}s–${flows.at(-1)!.decade}s` : null;
    }
    const edition = /Q([1-4])_(\d{4})/.exec(atlas.observations[0]?.source_version ?? atlas.sourceVersion ?? "");
    return edition ? `Q${edition[1]} ${edition[2]} edition` : null;
  })();
  const notesFoot = useLong ? (
    <FigureRecord
      source={energySource("generation", view, ENERGY_SOURCE.generationLongRun, {
        period: view === "compare" ? `${lrFrom} and ${lrYear}` : spanLabel(lrYears),
      })}
      definition={[
        `Estimated UK electricity generation by fuel, calendar years ${lrEarliest}–${lrLatest}, in TWh. Eight DESNZ fuel groups; coke and breeze is counted with other fuels.`,
        ...(view === "current"
          ? ["Each fuel is a line on one shared scale; straight segments join observed years and assert nothing between them."]
          : []),
      ]}
      method={[
        ...(view === "current" && long.group
          ? [`${LONG_FUELS.find((f) => f.id === long.group)?.label ?? ""}: ${(LONG_FUELS.find((f) => f.id === long.group)?.includes ?? "").replace(/\s*\(DESNZ note \d+\)/g, "").replace(/ The total matches the quarterly Energy Trends series;/, "")}`]
          : []),
        ...(view === "current"
          ? [`The dotted vertical line marks the switch from DESNZ estimates (before ${LONG_RUN_SOURCE.firstReported}) to reported figures.`]
          : []),
        `${LONG_RUN_SOURCE.seriesStart}–${LONG_RUN_SOURCE.firstReported - 1} are DESNZ estimates: published supply upscaled to generation and apportioned by fuel used. Before 1987 coverage is major power producers, transport undertakings and industrial hydro and nuclear only; 1987–1989 carry a high degree of estimation.`,
        `From ${LONG_RUN_SOURCE.unallocatedFrom} the published total exceeds the sum of DESNZ's fuel columns by 5–7 TWh. That gap is kept ${view === "current" ? "as its own dashed band" : "separate"}, not allocated to any fuel.`,
        `Wind, wave, solar and hydro are published as one group; bioenergy is counted in other fuels. The quarterly series in Data (from ${LONG_RUN_SOURCE.et51Start}) is a different DESNZ publication: the two are never added together.`,
      ]}
      dataHref="/data?record=electricity-generation-long-run"
      terms={energyTerms("generation", view)}
    />
  ) : view === "atlas" && atlas ? (
    <FigureRecord
      source={energySource("generation", view, atlasReading === "openings"
          ? ENERGY_SOURCE.generationOpenings
          : ENERGY_SOURCE.generationAtlas, { period: atlasPeriod })}
      definition={
        atlasReading === "regions"
          ? "Installed capacity (GW) summed by nation or English region within each bucket separately: renewables, storage, and fossil and nuclear, for the mapped points in the current filter. Regions are labels on the register, not a spatial join to boundaries."
          : atlasReading === "openings"
            ? "Commissioned and closed (or planned-closed) nameplate capacity from DESNZ’s experimental List of Electricity Generators, shown by decade. Blank closure dates mean unknown — not still operating."
            : "Installed electrical capacity (MW) for operational renewables and storage, and for fossil and nuclear major power producers. Square area on the map is proportional to that capacity."
      }
      method={
        atlasReading === "openings"
          ? [
              "An experimental DESNZ register that may contain errors. Closure dates include planned closures, and the register is not joined to the station map.",
              "Openings and closures are decade totals of nameplate capacity, not generation (TWh).",
            ]
          : [
              "Two registers, one map. They are not a complete UK licence list and must not be added into a single fleet total — dates and coverage differ.",
              "Renewables and storage come from the Renewable Energy Planning Database. Fossil and nuclear major power producers come from the Digest of UK Energy Statistics list of power stations.",
              "Coordinates are converted from Ordnance Survey grid references to latitude and longitude. Northern Ireland sites are listed in the register but not plotted (different grid).",
              atlasReading === "regions"
                ? "Region ranks use the publisher’s region or country fields on each point. Offshore renewable capacity is its own row when present. Each ranking and its total covers one bucket only (renewables, storage, or fossil and nuclear) and is mapped register capacity — not a complete UK fleet."
                : "Renewable projects below 150 kW (1 MW before 2021) are out of scope. Storage is shown separately from primary generation.",
              "UK generation shown beside a selected station is the national annual total for that technology, not that station’s output. The registers record capacity, not generation at each site.",
              "Storage shifts electricity between times; megawatts alone are not stored energy.",
              atlas.outlineAttribution
                ? atlas.outlineAttribution.replace(/\s+/g, " ").trim()
                : "Geographic outline from ONS and Ordnance Survey open data where available.",
            ]
      }
      dataHref={
        atlasReading === "openings"
          ? "/data?record=electricity-generation-long-run"
          : `/data?record=${atlas.meta.indicator_id}`
      }
      terms={energyTerms("generation", view)}
    />
  ) : view === "year" && yearMix ? (
    <FigureRecord
      source={energySource("generation", view, ENERGY_SOURCE.generationYearMix, {
        period: String(yearMix.year),
        geography: "Great Britain",
      })}
      definition="Great Britain electricity generation by fuel, monthly totals derived from half-hourly average megawatts. Northern Ireland is not included."
      method={[
        "Each half-hour is average megawatts; the Exchange multiplies by half an hour and sums to calendar months (TWh on the chart).",
        "This is Great Britain operational power — not the UK Energy Trends annuals. Do not add the two series together.",
        "Four generation sources and net imports are shown separately. Imports are not electricity generated in Great Britain; these five lines are not the full generation total.",
        "Wind combines metered and embedded wind. Fuel groups on the chart combine the operator’s labels; Data keeps every label.",
        "A month with no published half-hours for a fuel is left as a gap, not drawn as zero.",
      ]}
      dataHref={`/data?record=${yearMix.meta.indicator_id}`}
      terms={energyTerms("generation", view)}
    />
  ) : view === "capacity" && capacity ? (
      <FigureRecord
        source={energySource("generation", view, ENERGY_SOURCE.generationCapacity, { period: String(year) })}
        definition="UK plant installed (nameplate) generating capacity in gigawatts. Transmission and distribution connections are summed for each generator type."
        method={[
          "This is installed capacity (GW on the chart), not de-rated capacity and not generation (TWh).",
          "Each machine is 1 GW of installed capacity; a part machine is the remainder, so every technology shows. The machine is a symbol of the technology, not a site. Pumped storage is drawn as hydro plant; other fuels have no machine and show the figure only.",
          "Fuel labels follow the capacity table and are not identical to Energy Trends generation labels — the two charts sit side by side; they are not a matched cohort.",
          pack
            ? "The generation panel uses calendar-year totals of Energy Trends quarterly generation by fuel, summed by the Exchange."
            : "",
        ].filter(Boolean)}
        dataHref={`/data?record=${capacity.meta.indicator_id}`}
        terms={energyTerms("generation", view)}
      />
    ) : pack ? (
      <FigureRecord
        source={energySource("generation", view, ENERGY_SOURCE.generationEt51, {
          period:
            view === "compare"
              ? `${compare} and ${year}`
              : view === "current"
                ? `${from}–${to}`
                : etSpan ? `Quarterly ${etSpan}` : null,
        })}
        definition="UK electricity generated by fuel (TWh), all generating companies."
        method={[
          "Calendar-year totals are summed by the Exchange from the four calendar quarters of each fuel. Published subtotals are left out so nothing is counted twice.",
          ...(mix.some((y) => y.provisional || y.partial)
            ? ["Partial years (fewer than four quarters) and provisional quarters are marked; they are not filled in."]
            : []),
        ]}
        dataHref={`/data?record=${pack.meta.indicator_id}`}
        terms={energyTerms("generation", view)}
      />
    ) : (
      <FigureRecord
        definition="The Ready series could not be loaded from the Exchange API."
        dataHref="/data?record=electricity-generation-by-source"
        terms={energyTerms("generation", view)}
      />
    );

  if ((!pack || mix.length === 0) && !useLong && (view === "current" || view === "compare")) {
    return (
      <>
        <ExplorerHead views={VIEWS} view={view} onView={(id) => sync({ view: id })} />
        <Stage title="Electricity generation" foot={notesFoot}>
          <EmptyStage label={STAGE_EMPTY.unavailable.label}>
            {STAGE_EMPTY.unavailable.hint}
          </EmptyStage>
        </Stage>
      </>
    );
  }

  return (
    <>
      <ExplorerHead views={VIEWS} view={view} onView={(id) => sync({ view: id })} />
      {(view === "current" || view === "compare") && <FigureStrip figures={useLong ? lrFigures : figures} />}
      {view === "capacity" && capacityFigures.length > 0 && <FigureStrip figures={capacityFigures} />}
      {view === "year" && yearFigures.length > 0 && <FigureStrip figures={yearFigures} />}
      {view === "atlas" && atlasFigures.length > 0 && <FigureStrip figures={atlasFigures} />}

      {(view === "current" || view === "compare" || view === "capacity" || view === "year") && (
        <ControlRow label="Generation controls">
          {(view === "current" || view === "compare" || view === "capacity" || view === "year") && (
            <ChartTableControl value={read} onChange={setRead} />
          )}
          {view !== "year" && useLong ? (
            <>
              <MenuControl
                label="Measure"
                value={measure}
                options={[
                  { value: "absolute", label: "Electricity generated" },
                  { value: "share", label: "Share of generation (%)" },
                ]}
                onChange={(v) => sync({ measure: v })}
              />
              {view === "current" && (
                <MenuControl
                  label="Year"
                  value={String(lrYear)}
                  options={[...lrYears].reverse().map((y) => ({ value: String(y), label: String(y) }))}
                  onChange={(v) => sync({ year: Number(v) })}
                />
              )}
              {view === "compare" && (
                <>
                  <MenuControl
                    label="From"
                    value={String(lrFrom)}
                    options={lrYears.map((y) => ({ value: String(y), label: String(y) }))}
                    onChange={(v) => sync({ compare: Number(v) })}
                  />
                  <MenuControl
                    label="To"
                    value={String(lrYear)}
                    options={lrYears.map((y) => ({ value: String(y), label: String(y) }))}
                    onChange={(v) => sync({ year: Number(v) })}
                  />
                </>
              )}
              {view === "current" && (
                <MenuControl
                  label="Fuel"
                  value={long.group ?? "all"}
                  options={[
                    { value: "all", label: "All fuels" },
                    ...LONG_FUELS.filter((f) => f.selectable).map((f) => ({ value: f.id, label: f.label })),
                  ]}
                  onChange={(v) => syncLong({ group: v === "all" ? null : (v as LongFuelId), reading: null })}
                />
              )}
            </>
          ) : view !== "year" ? (
            <>
          {(view === "current" || view === "compare") && (
            <MenuControl
              label="Measure"
              value={measure}
              options={[
                { value: "absolute", label: "Electricity generated" },
                { value: "share", label: "Share of generation (%)" },
              ]}
              onChange={(v) => sync({ measure: v })}
            />
          )}
          {(view === "current" || view === "capacity") && (
            <MenuControl
              label="Year"
              value={String(year)}
              options={(view === "capacity" && capacity ? capacity.years : years).map((y) => ({
                value: String(y),
                // Capacity years are annual DUKES pins — no ET partial-quarter label.
                label:
                  view === "capacity"
                    ? String(y)
                    : yearRow(mix, y)?.partial
                      ? `${y} – partial`
                      : String(y),
              }))}
              onChange={(v) => sync({ year: Number(v) })}
            />
          )}
          {view === "compare" && (
            <>
              <MenuControl
                label="From"
                value={String(compare)}
                options={years.map((y) => ({ value: String(y), label: String(y) }))}
                onChange={(v) => sync({ compare: Number(v) })}
              />
              <MenuControl
                label="To"
                value={String(year)}
                options={years.map((y) => ({ value: String(y), label: String(y) }))}
                onChange={(v) => sync({ year: Number(v) })}
              />
            </>
          )}
          {view === "current" && (
            <MenuControl
              label="Fuel"
              value={fuel}
              options={FUELS.map((f) => ({ value: f.id, label: f.label }))}
              onChange={(v) => sync({ fuel: v })}
            />
          )}
          {view === "current" && (
            <MenuControl
              label="Trajectory from"
              value={String(from)}
              options={years.map((y) => ({ value: String(y), label: String(y) }))}
              onChange={(v) => sync({ from: Number(v) })}
            />
          )}
          {view === "current" && (
            <a className={t.textButton} href={follow.href} title={`${follow.why} ${follow.learn}`}>
              {follow.label}
            </a>
          )}
            </>
          ) : null}
          {resetKeys.length > 0 && <ResetButton onClick={resetControls} />}
        </ControlRow>
      )}

      {view === "data" && <ControlRow label="Data controls">
        <MenuControl label="Series" value={useLong ? "history" : "quarterly"} options={[
          ...(lrMix.length ? [{ value: "history", label: "Historical – annual" }] : []),
          { value: "quarterly", label: "Energy Trends – quarterly" },
        ]} onChange={dataset => writeUrl({ dataset })} />
        {useLong ? <MenuControl label="Fuel" value={long.group ?? "all"} options={[
          { value: "all", label: "All fuels" }, ...LONG_FUELS.filter(f => f.selectable).map(f => ({ value: f.id, label: f.label })),
        ]} onChange={group => syncLong({ group: group === "all" ? null : group as LongFuelId })} /> :
          <MenuControl label="Fuel" value={fuel} options={FUELS.map(f => ({ value: f.id, label: f.label }))} onChange={fuel => sync({ fuel: fuel as FuelId })} />}
      </ControlRow>}
      {view === "atlas" && (
        <ControlRow label="Map controls">
          <MenuControl
            label="Reading"
            value={atlasReading}
            options={[
              { value: "stations", label: "Stations" },
              { value: "regions", label: "Regions" },
              { value: "openings", label: "Openings & closures" },
            ]}
            onChange={(atlasMode) =>
              writeUrl({
                atlas: atlasMode === "stations" ? null : atlasMode,
                station: atlasMode === "stations" ? searchParams.get("station") : null,
              })
            }
          />
          {atlasReading !== "openings" && (
            <>
              <MenuControl
                label="Stations"
                value={mapFamily}
                options={[
                  { value: "all", label: "All stations" },
                  { value: "renewable", label: "Renewables" },
                  { value: "storage", label: "Storage" },
                  { value: "fossil", label: "Fossil" },
                  { value: "nuclear", label: "Nuclear" },
                ]}
                onChange={(family) => writeUrl({ family, technology: null, station: null })}
              />
              <MenuControl
                label="Technology"
                value={searchParams.get("technology") ?? ""}
                options={[
                  { value: "", label: "All technologies" },
                  ...Array.from(
                    new Set(
                      [...(atlas?.renewablePoints ?? []), ...(atlas?.stations?.points ?? [])]
                        .filter((p) => mapFamily === "all" || stationGroup(p) === mapFamily)
                        .map(stationTechnology),
                    ),
                  )
                    .map((value) => ({ value, label: technologyLabel(value) }))
                    .sort((a, b) => a.label.localeCompare(b.label)),
                ]}
                onChange={(technology) => writeUrl({ technology: technology || null, station: null })}
              />
            </>
          )}
          {atlasReading === "stations" && (
            <SearchControl
              label="Find a station"
              value={searchParams.get("q") ?? ""}
              placeholder="Name, region, operator or technology"
              wide
              onChange={(q) => writeUrl({ q: q || null, station: null })}
            />
          )}
          {(
            atlasReading !== "stations" ||
            mapFamily !== "all" ||
            Boolean(searchParams.get("technology")) ||
            Boolean(searchParams.get("q")) ||
            Boolean(searchParams.get("station")) ||
            Boolean(atlasRegion)
          ) && (
            <ResetButton
              onClick={() =>
                writeUrl({
                  atlas: null,
                  family: null,
                  technology: null,
                  q: null,
                  station: null,
                  region: null,
                })
              }
            />
          )}
        </ControlRow>
      )}
      <Stage
        title={
          useLong
            ? view === "compare"
              ? `Generation by fuel – UK – ${lrFrom}–${lrYear} – ${measure === "share" ? "% of generation" : "TWh"}`
              : view === "data" ? `Historical generation – UK – ${lrEarliest}–${lrLatest} – TWh` : `${long.group ? `${LONG_FUELS.find(f => f.id === long.group)?.label} generation – UK` : "UK generation mix"} – ${lrEarliest}–${lrLatest} – ${measure === "share" ? "% of generation" : "TWh"}`
            : view === "atlas"
              ? atlasReading === "regions"
                ? `UK installed capacity by region${atlasRegion ? ` – ${normalizeRegion(atlasRegion)}` : ""} – GW`
                : atlasReading === "openings"
                  ? `Openings and closures – UK${atlasPeriod && atlasReading === "openings" ? ` – ${atlasPeriod}` : ""} – GW by decade`
                  : atlasRegion
                    ? `UK power stations – ${atlasRegion}`
                    : "UK power stations – installed capacity"
              : stageTitle(view, year, compare, fuel, measure, yearMix?.year ?? null)
        }
        size={view === "atlas" ? "wide" : "normal"}
        follow={(() => {
          if (view === "current" && useLong && long.group) {
            const lf = longFuel(long.group);
            if (lf && ["coal", "gas", "oil", "nuclear", "renewables"].includes(lf.id)) {
              const hit = followFuelConnection(
                lf.id,
                { year: lrYear },
                searchParams,
                buildArrivalContext({
                  label: `Generation – ${lf.label}`,
                  pathname,
                  searchParams,
                }),
              );
              if (hit) {
                return (
                  <FollowStep
                    connection={hit.connection}
                    href={hit.href}
                    destination={hit.connection.destinationLabel}
                    year={lrYear}
                  />
                );
              }
            }
          }
          return (
            <EnergyStageFollow
              domain="generation"
              view={view}
              selection={{ year: lrYear, fuel: fuel || undefined, measure }}
              label={`Generation – ${view}`}
            />
          );
        })()}
        foot={notesFoot}
      >
        {view === "current" && useLong && longRun && (
          <ChangingCurrent
            mix={lrMix}
            detail={mix}
            related={longRun.related}
            state={currentState}
            onChange={onCurrent}
            read={read}
          />
        )}
        {view === "compare" && useLong && (
          <CompareFlow
            mix={lrMix}
            from={lrFrom}
            to={lrYear}
            measure={measure}
            read={read}
          />
        )}
        {view === "current" && !useLong && row && (
          <CurrentStage
            mix={mix}
            measure={measure}
            fuel={fuel}
            from={from}
            to={to}
            read={read}
            />
        )}
        {view === "compare" && !useLong && row && compareRow && (
          <CompareStage a={compareRow} b={row} measure={measure} read={read} />
        )}
        {view === "data" && (useLong ? <HistoryData mix={lrMix} group={long.group} /> : pack ? <DataStage observations={pack.observations} fuel={fuel} /> : <EmptyStage label="Series unavailable">No observations are available.</EmptyStage>)}
        {view === "capacity" && (
          <CapacityStage year={year} capacity={capacity} generationYear={yearRow(mix, year)} read={read} />
        )}
        {view === "year" && <YearStage yearMix={yearMix} read={read} />}
        {view === "atlas" && (
          <AtlasStage
            atlas={atlas}
            reading={atlasReading}
            family={mapFamily}
            technology={searchParams.get("technology") ?? ""}
            search={searchParams.get("q") ?? ""}
            region={atlasRegion}
            selectedId={parseStationKey(searchParams.get("station")) ? searchParams.get("station") : null}
            onSelect={(station) => writeUrl({ station: parseStationKey(station) ? station : null })}
            onRegion={(region) => writeUrl({ region, atlas: null, station: null })}
            mix={mix}
          />
        )}
      </Stage>

    </>
  );
}

function CurrentStage({
  mix,
  measure,
  fuel,
  from,
  to,
  read,
}: {
  mix: YearFuel[];
  measure: Measure;
  fuel: FuelId;
  from: number;
  to: number;
  read: SurfaceRead;
}) {
  const format = measure === "share" ? fmtShare : (v: number) => `${fmtTwh(v)} TWh`;
  const traj = fuelTrajectory(mix, fuel, measure, from, to);
  const fuelLabel = fuelById(fuel)?.label ?? fuel;
  const series: ChartSeries[] = [{ id: fuel, label: fuelLabel, points: traj }];

  return (
    <div className={s.stack}>
      <section className={s.panel}>
        <h3 className={t.stageTitle}>
          {fuelLabel} over time – {measure === "share" ? "share of UK generation" : "TWh"}
        </h3>
        <SeriesSurface read={read} series={series} cadence="annual" format={format}>
          <TimeChart
            showTable={false}
            label={`${fuelLabel} generation`}
            series={series}
            cadence="annual"
            kind="line"
            marks
            zero={measure === "share"}
            format={measure === "share" ? fmtShare : (v) => fmtTwh(v)}
            periodLabel={annualLabel}
          />
        </SeriesSurface>
      </section>
    </div>
  );
}

type AtlasFamily = "all" | "renewable" | "storage" | "fossil" | "nuclear";

function AtlasStage({
  atlas,
  reading,
  family,
  technology,
  search,
  region,
  selectedId,
  onSelect,
  onRegion,
  mix,
}: {
  atlas: AtlasPack | null;
  reading: AtlasReading;
  family: AtlasFamily;
  technology: string;
  search: string;
  region: string;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onRegion: (region: string | null) => void;
  mix: YearFuel[];
}) {
  if (!atlas) return <EmptyStage label="Station data unavailable">The station register could not be loaded.</EmptyStage>;
  const all: StationPoint[] = [...atlas.renewablePoints, ...(atlas.stations?.points ?? [])];
  const points = filterStations(all, family, technology, search, region);
  // Portable selection (identity – tech – dates – geography honesty) — not Atlas-only state.
  const selection = resolveStationSelection(all, selectedId, mix);
  const shortlist = [...points].sort((a, b) => b.mw - a.mw).slice(0, 8);

  if (reading === "regions") {
    // One ranking per bucket: renewables + storage (REPD) and fossil + nuclear (DUKES)
    // are different registers, and storage MW is not extra generation, so no combined total.
    const regionPoints = filterStations(all, family, technology, "", "");
    const sections = CAPACITY_BUCKETS.map((b) => {
      const rows = regionCapacityRows(regionPoints.filter((p) => capacityBucket(p) === b.id));
      return { ...b, rows, totalGw: rows.reduce((sum, r) => sum + r.v, 0) };
    }).filter((b) => b.rows.length > 0);
    if (sections.length === 0) {
      return <EmptyStage label="No stations match">Clear the technology filter to see regional capacity.</EmptyStage>;
    }
    return (
      <div className={s.stack}>
        {sections.map((b) => (
          <section className={s.panel} key={b.id}>
            <h3 className={t.stageTitle}>
              {b.label} – {b.register} – GW
            </h3>
            <RankBars
              label={`${b.label} installed capacity by region`}
              format={fmtGw}
              reference={{ label: `${b.label} total`, v: b.totalGw }}
              rows={b.rows.map((r) => ({
                id: r.id,
                label: `${r.label} – ${r.sites.toLocaleString("en-GB")} sites`,
                v: r.v,
                active: region === r.id,
              }))}
              onSelect={(id) => onRegion(region === id ? null : id)}
            />
          </section>
        ))}
      </div>
    );
  }

  if (reading === "openings") {
    if (!atlas.history?.records.length) {
      return (
        <EmptyStage label="Historical register unavailable">
          The openings and closures register is not available right now.
        </EmptyStage>
      );
    }
    const decades = historyDecadeFlows(atlas.history.records).filter(
      (d) => d.openedMw + d.closedMw >= 50,
    );
    const closures = largestClosures(atlas.history.records);
    // Index on the time axis (not calendar year): TimeChart's annual cadence treats a
    // 10-year decade gap as missing data and drops the solid paths. Labels still show decades.
    const openSeries: ChartSeries = {
      id: "opened",
      label: "Commissioned",
      points: decades.map((d, i) => ({ t: i, v: d.openedMw / 1000 })),
    };
    const closeSeries: ChartSeries = {
      id: "closed",
      label: "Closed or planned",
      points: decades.map((d, i) => ({ t: i, v: d.closedMw / 1000 })),
    };
    const decadeLabel = (t: number) => {
      const d = decades[Math.round(t)];
      return d ? `${d.decade}s` : "";
    };
    return (
      <div className={s.atlasReading}>
        <div className={s.atlasChart}>
          <TimeChart
            showTable={false}
            label="Nameplate capacity commissioned and closed by decade"
            series={[openSeries, closeSeries]}
            cadence="annual"
            kind="line"
            zero
            marks
            motion={false}
            height={380}
            format={(v) => `${v >= 10 ? v.toFixed(0) : v.toFixed(1)} GW`}
            periodLabel={decadeLabel}
          />
        </div>
        <aside className={s.stationPanel} aria-label="Largest closures">
          <p className="bo-label">Largest closures in the register</p>
          <ul className={s.stationList}>
            {closures.map((r) => {
              const closed = r.closureOrPlanned ? String(r.closureOrPlanned).slice(0, 4) : null;
              const mw = (r.capacityMw ?? 0).toLocaleString("en-GB");
              return (
                <li key={r.id} aria-label={`${r.name}${r.fuel ? `, ${r.fuel}` : ""}${closed ? `, closed ${closed}` : ""}, ${mw} megawatts`}>
                  <span>
                    {r.name}
                    {r.fuel ? ` – ${r.fuel}` : ""}
                    {closed ? ` – ${closed}` : ""}
                  </span>
                  <span className="bo-fig" aria-hidden="true">
                    {mw}
                    <span className="bo-label"> MW</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>
    );
  }

  const ranksTitle = search || region ? "Matching stations" : "Largest matching stations";

  const map = (
    <div className={s.atlasMap}>
      {region && (
        <p className={s.regionChip}>
          <span className="bo-label">{normalizeRegion(region)}</span>
          <button type="button" className={t.textButton} onClick={() => onRegion(null)}>
            Clear region
          </button>
        </p>
      )}
      {points.length ? (
        <StationPointMap
          points={points}
          label="Registered power stations: installed capacity"
          outline={atlas.outline}
          selectedId={selection?.key ?? null}
          onSelect={(id) => onSelect(parseStationKey(id) ? id : null)}
        />
      ) : (
        <EmptyStage label="No stations match">Clear the search or choose another technology.</EmptyStage>
      )}
    </div>
  );

  const ranks =
    shortlist.length > 0 ? (
      <section className={s.panel}>
        <h3 className={t.stageTitle}>{ranksTitle} – MW</h3>
        <RankBars
          label={`${ranksTitle}, megawatts`}
          format={(v) => `${v.toLocaleString("en-GB")} MW`}
          onSelect={(id) => onSelect(selection?.key === id ? null : id)}
          rows={shortlist.map((p) => {
            const id = stationKey(p);
            return {
              id,
              label: p.name,
              v: p.mw,
              active: selection?.key === id,
            };
          })}
        />
      </section>
    ) : null;

  // Selected station needs width for long names/operators — full-width panel under the map,
  // not the narrow matching-sites rail. Follow / "contextual series" stay out: References cover that.
  if (selection) {
    const national = selection.nationalGeneration;
    const nationalFuel = national ? fuelById(national.fuel)?.label.toLowerCase() : null;
    return (
      <div className={s.stack}>
        {map}
        <aside className={s.stationRecord} aria-label="Station evidence">
          <button type="button" className={t.textButton} onClick={() => onSelect(null)}>
            Back to matching stations
          </button>
          <ReadoutCard
            placement="inline"
            head={selection.name}
            rows={[
              { label: "Technology", value: technologyLabel(selection.technology) },
              {
                label: selection.group === "storage" ? "Storage capacity" : "Installed capacity",
                value: `${selection.capacityMw.toLocaleString("en-GB", { maximumFractionDigits: 1 })} MW`,
              },
              ...(selection.geography.regionLabel
                ? [{ label: "Region", value: selection.geography.regionLabel }]
                : []),
              ...(selection.geography.countryLabel
                ? [{ label: "Country", value: selection.geography.countryLabel }]
                : []),
              ...(selection.opened
                ? [
                    {
                      label: selection.ref.register === "repd" ? "Operational" : "Commissioned",
                      value: selection.opened,
                    },
                  ]
                : []),
              ...(selection.operator ? [{ label: "Operator", value: selection.operator }] : []),
              {
                label: "Register",
                value: selection.ref.register === "repd" ? "Planning register" : "Power producers register",
              },
            ]}
          />
          {national && nationalFuel ? (
            <ReadoutCard
              placement="inline"
              head={`UK ${nationalFuel} generation – ${national.year}`}
              rows={[
                { label: "Generation", value: `${fmtTwh(national.twh)} TWh` },
                ...(national.share != null
                  ? [{ label: "Share of generation", value: `${national.share.toFixed(1)}%` }]
                  : []),
              ]}
            />
          ) : null}
        </aside>
        {ranks}
      </div>
    );
  }

  // Map full width (Prices / Consumption Geography idle). Matching-site figures sit in the outer FigureStrip.
  return (
    <div className={s.stack}>
      {map}
      {ranks}
    </div>
  );
}

function YearStage({ yearMix, read }: { yearMix: YearPack | null; read: SurfaceRead }) {
  if (!yearMix || yearMix.observations.length === 0) {
    return (
      <EmptyStage label="Year series unavailable">
        Monthly Great Britain generation is not available yet. Check back after the next data refresh.
      </EmptyStage>
    );
  }
  const lines = yearMonthlyLines(yearMix.observations);
  const format = (v: number) => `${v.toFixed(1)} TWh`;
  return (
    <div className={s.stack}>
      <section className={s.panel}>
        <h3 className={t.stageTitle}>
          Monthly generation by fuel – Great Britain – {yearMix.year} – TWh
        </h3>
        <SeriesSurface read={read} series={lines} cadence="monthly" format={format}>
          <TimeChart
            showTable={false}
            label={`Great Britain monthly generation by fuel, ${yearMix.year}`}
            series={lines}
            cadence="monthly"
            kind="line"
            zero
            format={format}
            periodLabel={(t) => fmtT(t, "monthly")}
          />
        </SeriesSurface>
      </section>
    </div>
  );
}

/** Capacity-table technology → counting glyph. Pumped storage is hydro plant; other fuels have no machine. */
const CAPACITY_GLYPHS: EnergyGlyphId[] = ["gas", "coal", "oil", "nuclear", "wind", "solar", "hydro", "bioenergy"];
const GLYPH_NAME: Record<EnergyGlyphId, string> = {
  coal: "Coal", oil: "Oil", gas: "Gas", nuclear: "Nuclear", wind: "Wind", solar: "Solar", hydro: "Hydro and pumped storage", bioenergy: "Bioenergy",
};
function capacityGlyph(label: string): EnergyGlyphId | null {
  const l = label.toLowerCase();
  if (l.includes("pumped") || l.includes("hydro")) return "hydro";
  if (l.includes("wind")) return "wind";
  for (const g of ["nuclear", "solar", "coal", "oil", "gas"] as const) if (l.includes(g)) return g;
  if (l.includes("bio")) return "bioenergy";
  return null;
}

function CapacityStage({
  year,
  capacity,
  generationYear,
  read,
}: {
  year: number;
  capacity: CapacityPack | null;
  generationYear: YearFuel | undefined;
  read: SurfaceRead;
}) {
  if (!capacity || capacity.observations.length === 0) {
    return (
      <EmptyStage label="Capacity series unavailable">
        Installed capacity figures are not available right now.
      </EmptyStage>
    );
  }
  const capRows = capacityRowsForYear(capacity.observations, year);
  const genRows = generationYear
    ? compositionRows(generationYear, "absolute")
        .filter((r) => r.v > 0)
        .sort((a, b) => b.v - a.v)
    : [];
  const capRank = capRows.map((r) => ({ id: r.id, label: r.label, v: r.v }));
  const fmtGen = (v: number) => `${fmtTwh(v)} TWh`;

  // Stacked full-width panels — side-by-side halves made each RankBars look short of the stage.
  return (
    <div className={s.stack}>
      <section className={s.panel}>
        <h3 className={t.stageTitle}>Installed capacity – {year} – GW (nameplate)</h3>
        <RankSurface read={read} rows={capRank} format={fmtGw} valueHeader="Capacity">
          <GlyphRows
            label={`UK installed generating capacity by technology, ${year}, one machine per gigawatt`}
            labels="name"
            size={24}
            rows={capRows.map((r) => {
              const g = capacityGlyph(r.label);
              return { key: r.id, label: r.label, counts: g ? { [g]: r.v } : {}, value: fmtGw(r.v) };
            })}
            glyphs={CAPACITY_GLYPHS.map((g) => ({ id: g, label: GLYPH_NAME[g], src: ENERGY_GLYPH_PLATES[g].src }))}
            unit="Each machine – 1 GW installed"
          />
        </RankSurface>
      </section>
      <section className={s.panel}>
        <h3 className={t.stageTitle}>
          Generation – {year}
          {generationYear?.partial ? " – partial year" : ""} – TWh
        </h3>
        {genRows.length > 0 ? (
          <RankSurface read={read} rows={genRows} format={fmtGen} valueHeader="Generation">
            <RankBars
              label={`UK electricity generation by fuel, ${year}`}
              rows={genRows}
              format={fmtGen}
            />
          </RankSurface>
        ) : (
          <EmptyStage label="No generation year">
            There is no calendar-year generation total for {year} yet (capacity years can run ahead of the quarterly generation data).
          </EmptyStage>
        )}
      </section>
    </div>
  );
}

function CompareStage({
  a,
  b,
  measure,
  read,
}: {
  a: YearFuel;
  b: YearFuel;
  measure: Measure;
  read: SurfaceRead;
}) {
  const format = measure === "share" ? fmtShare : (v: number) => `${fmtTwh(v)} TWh`;
  const rows = compareFuels(a, b, measure);
  const unit = measure === "share" ? "share of UK generation (changes in percentage points)" : "TWh";
  return (
    <div className={s.stack}>
      <section className={s.panel}>
        <h3 className={t.stageTitle}>
          Change by fuel – UK – {a.year}–{b.year} – {unit}
        </h3>
        {read === "table" ? (
          <div className={t.tableWrap}>
            <table className={t.table}>
              <thead>
                <tr>
                  <th scope="col">Fuel</th>
                  <th scope="col">{a.year}</th>
                  <th scope="col">{b.year}</th>
                  <th scope="col">Change</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">{row.label}</th>
                    <td>{format(row.from)}</td>
                    <td>{format(row.to)}</td>
                    <td>{fmtChange(row.to - row.from, measure)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ChangeRows
            label={`Fuel mix change ${a.year} to ${b.year}`}
            rows={rows}
            fromLabel={String(a.year)}
            toLabel={String(b.year)}
            format={format}
            reference={{
              label: "Total generation",
              from: measure === "share" ? 100 : a.total,
              to: measure === "share" ? 100 : b.total,
            }}
          />
        )}
      </section>
    </div>
  );
}

function HistoryData({ mix, group }: { mix: LongYear[]; group: LongFuelId | null }) {
  const fuels = LONG_FUELS.filter(f => group ? f.id === group : true);
  return <div className={t.tableWrap}><table className={t.table}>
    <caption>UK annual generation – TWh – DESNZ Electricity since 1920</caption>
    <thead><tr><th scope="col">Year</th>{fuels.map(f => <th scope="col" key={f.id}>{f.label}</th>)}<th scope="col">Total</th><th scope="col">Status</th></tr></thead>
    <tbody>{[...mix].reverse().map(row => <tr key={row.year}><th scope="row">{row.year}</th>{fuels.map(f => <td key={f.id}>{hasFuelValue(row, f.id) ? fmtTwh(row.v[f.id]) : "—"}</td>)}<td>{fmtTwh(row.total)}</td><td>{row.estimated ? "Estimate" : "Reported"}</td></tr>)}</tbody>
  </table></div>;
}

function DataStage({ observations, fuel }: { observations: Observation[]; fuel: FuelId }) {
  const def = fuelById(fuel);
  const labels = new Set(def?.sourceLabels ?? []);
  const rows = observations
    .filter((r) => {
      const m = /^fuel=(.*)$/.exec((r.notes ?? "").trim());
      return m && labels.has(m[1]!.trim());
    })
    .slice()
    .sort((a, b) => a.period_start.localeCompare(b.period_start));

  return (
    <div className={s.stack}>
      <section className={s.panel}>
        <h3 className={t.stageTitle}>
          {def?.label ?? fuel} – quarterly – All generating companies
        </h3>
        <div className={t.tableWrap}>
          <table className={t.table}>
            <thead>
              <tr>
                <th scope="col">Period start</th>
                <th scope="col">Period end</th>
                <th scope="col">Fuel</th>
                <th scope="col">TWh</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.period_start}-${r.notes}`}>
                  <td>{r.period_start}</td>
                  <td>{r.period_end}</td>
                  <td>{(r.notes ?? "").replace(/^fuel=/, "")}</td>
                  <td className="bo-fig">{r.value == null ? "—" : fmtTwh(r.value)}</td>
                  <td>{r.observation_status === "provisional" ? "Provisional" : "Final"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={s.links}>
          <Link href="/api/data/electricity-generation-by-source">Download full CSV</Link>
          {" – "}
          <Link href="/data?record=electricity-generation-by-source">Catalogue record</Link>
        </p>
      </section>
    </div>
  );
}

function stageTitle(
  view: string,
  year: number,
  compare: number,
  fuel: FuelId,
  measure: Measure,
  monthlyYear: number | null,
): string {
  const fuelLabel = fuelById(fuel)?.label ?? fuel;
  const unit = measure === "share" ? "% of generation" : "TWh";
  if (view === "current") return `The changing current – UK – ${year} – ${unit}`;
  if (view === "compare") return `Generation by fuel – UK – ${compare}–${year} – ${unit}`;
  if (view === "data") return `Generation archive – ${fuelLabel} – UK – quarterly – TWh`;
  if (view === "capacity") return `Capacity and generation – UK – ${year}`;
  if (view === "atlas") return "UK power stations – installed capacity";
  if (view === "year") return `A year in power – Great Britain${monthlyYear ? ` – ${monthlyYear}` : ""} – TWh`;
  return "Electricity generation";
}
