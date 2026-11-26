"use client";

/**
 * Energy Domain 02 — Energy Consumption flagship.
 * Linked stacked sector composition + W1 spine (≥1998).
 * Useful / rejected lives on Useful Energy Experiment, not this metabolism strip.
 * One Notes foot; chart titles use explorer stageTitle.
 */

import { energyTerms } from "./terms";
import { ReadoutCard } from "../instrument/ReadoutCard";
import { useCallback, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useEnergyNavigation } from "./navigation";
import { StepRows } from "../instrument/StepRows";
import { RankBars, TimeChart } from "../instrument/TimeChart";
import { RegionMap } from "../map";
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
import { EnergyStageFollow } from "../connections";
import { ENERGY_SOURCE } from "./citations";
import { energySource, spanLabel } from "./source";
import { viewReset } from "./reset";
import { ConsumptionAppetite } from "./ConsumptionAppetite";
import type { AppetiteLens } from "./appetite-model";
import {
  USEFUL_SECTORS,
  endUsesOf,
  flowItems,
  formatOverrides,
  latestYear as usefulLatestYear,
  parseOverrides,
  sectorLabel as usefulSectorLabel,
  totals,
  yearsOf as usefulYearsOf,
  type Assume,
  type UsefulPack,
  type UsefulScope,
} from "./useful-model";
import { ConsumptionUseful } from "./ConsumptionUseful";
import {
  CONSUMPTION_DATA_SERIES,
  ConsumptionData,
  consumptionDataFoot,
  type ConsumptionDataSeries,
} from "./ConsumptionData";
import {
  DOMESTIC_END_USES,
  CROSS_SECTOR_END_USE_ID,
  DOMESTIC_END_USE_ID,
  FINAL_CONSUMPTION_ID,
  FLOW_STAGES,
  PRIMARY_FLOW_ID,
  SECTORS,
  SUBNATIONAL_ID,
  USEFUL_FROM,
  authorityRankRows,
  crossEndUseSectorRows,
  crossEndUseStack,
  endUseFuelRows,
  endUseStack,
  endUseYearFigures,
  flowRowsFor,
  regionCodeForAuthorityLabel,
  fmtKtoe,
  fuelRowsFor,
  geographyRankRows,
  populationFor,
  sectorStack,
  toePerResident,
  yearsOf,
  type AppetiteMeasure,
  type ConsumptionPack,
  type DomesticEndUseId,
  type SectorId,
} from "./consumption-model";
import s from "./generation.module.css";

import { CONSUMPTION_VIEWS } from "./views";

const VIEWS: ExplorerView[] = [...CONSUMPTION_VIEWS];

type GeoSector = "all" | "domestic" | "transport" | "industry-commercial";
type GeoMeasure = "total" | "intensity";

/** Plain words for the subnational sector ids (menus, titles, notes). */
const GEO_SECTOR_LABEL: Record<GeoSector, string> = {
  all: "All sectors",
  domestic: "Domestic",
  transport: "Transport",
  "industry-commercial": "Industry & commercial",
};
const GEO_SECTOR_OPTIONS = (Object.keys(GEO_SECTOR_LABEL) as GeoSector[]).map((id) => ({
  value: id,
  label: GEO_SECTOR_LABEL[id],
}));

const W1_FROM = 1998;
const INDEX_BASE_DEFAULT = 1970;

function fmtToePerResident(v: number): string {
  if (v >= 10) return `${v.toFixed(1)} toe/person`;
  if (v >= 1) return `${v.toFixed(2)} toe/person`;
  return `${v.toFixed(3)} toe/person`;
}

type Measure = AppetiteMeasure;

export type { ConsumptionPack };

function clampYear(n: number, years: number[], fallback: number): number {
  if (!Number.isFinite(n) || years.length === 0) return fallback;
  if (years.includes(n)) return n;
  return years.reduce((best, y) => (Math.abs(y - n) < Math.abs(best - n) ? y : best), years[0]!);
}

/** Plain words for the published Table W1 stages (ids stay the published names). */
const FLOW_STEP_LABEL: Record<string, string> = {
  "Primary energy": "Primary energy",
  Transfers: "Transfers between fuels",
  Transformation: "Lost turning fuels into electricity and refined fuels",
  "Energy industry use": "Used by the energy industry itself",
  Losses: "Lost in wires and pipes",
  "Non-energy use": "Not burned: feedstock for plastics and chemicals",
  "Final consumption": "Final consumption by homes, industry, transport and services",
};

export function ConsumptionCanvas({ pack }: { pack: ConsumptionPack }) {
  const searchParams = useSearchParams();
  const { sync: writeUrl } = useEnergyNavigation("consumption");
  const finalRows = pack.final?.observations ?? [];
  const flowRows = pack.flow?.observations ?? [];
  const years = yearsOf(finalRows);
  const latest = years.at(-1) ?? 2025;
  const earliest = years[0] ?? 1970;

  const [view, setView] = useState(() => (VIEWS.some((v) => v.id === searchParams.get("view")) ? searchParams.get("view")! : "metabolism"));
  const read = asSurfaceRead(searchParams.get("read"));
  const setRead = (next: SurfaceRead) => writeUrl({ read: next === "table" ? "table" : null });
  const chartableView =
    view === "metabolism" || view === "appetite" || view === "end-use" || view === "useful";
  const [measure, setMeasure] = useState<Measure>(() => {
    const m = searchParams.get("measure");
    return m === "share" || m === "index" || m === "absolute" ? m : "absolute";
  });
  const [year, setYear] = useState(() => clampYear(Number(searchParams.get("year") || latest), years, latest));
  const [compare, setCompare] = useState(() =>
    clampYear(Number(searchParams.get("compare") || earliest), years, earliest),
  );
  const [indexBase, setIndexBase] = useState(() =>
    clampYear(Number(searchParams.get("base") || INDEX_BASE_DEFAULT), years, INDEX_BASE_DEFAULT),
  );
  const [lens, setLens] = useState<AppetiteLens>(() => (searchParams.get("lens") === "fuel" ? "fuel" : "sector"));
  const [sector, setSector] = useState<SectorId>(() => {
    const s = searchParams.get("sector");
    return SECTORS.some((x) => x.id === s) ? (s as SectorId) : "all-final";
  });
  const [endUse, setEndUse] = useState<"all" | DomesticEndUseId>(() => {
    const e = searchParams.get("end_use");
    if (e === "all") return "all";
    return DOMESTIC_END_USES.includes(e as DomesticEndUseId) ? (e as DomesticEndUseId) : "all";
  });
  const [effEndUse, setEffEndUse] = useState(() => searchParams.get("eff_end_use") || "all");
  const [useSector, setUseSector] = useState<UsefulScope>(() => {
    const v = searchParams.get("use_sector");
    return USEFUL_SECTORS.some((x) => x.id === v) ? (v as UsefulScope) : "all";
  });
  const [assume, setAssume] = useState<Assume>(() => (searchParams.get("assume") === "scenario" ? "scenario" : "published"));
  const [effOver, setEffOver] = useState(() => searchParams.get("eff") || "");
  const [geoSector, setGeoSector] = useState<GeoSector>(() => {
    const g = searchParams.get("geo_sector");
    return g === "domestic" || g === "transport" || g === "industry-commercial" || g === "all" ? g : "all";
  });
  const [place, setPlace] = useState(() => searchParams.get("place") || "");
  const [endScope, setEndScope] = useState<"domestic" | "cross">(() =>
    searchParams.get("end_scope") === "cross" ? "cross" : "domestic",
  );
  const [crossEnd, setCrossEnd] = useState(() => {
    const c = searchParams.get("cross_end");
    if (!c || c === "all" || /^total$/i.test(c)) return "all";
    return c;
  });
  const [region, setRegion] = useState(() => searchParams.get("region") || "");
  const [geoMeasure, setGeoMeasure] = useState<GeoMeasure>(() =>
    searchParams.get("geo_measure") === "intensity" ? "intensity" : "total",
  );
  /** Local LA search — filters the authority ranks; selection still syncs via `place`. */
  const [placeQ, setPlaceQ] = useState("");
  const [dataSeries, setDataSeries] = useState<ConsumptionDataSeries>(() => {
    const d = searchParams.get("dataset");
    return CONSUMPTION_DATA_SERIES.some((x) => x.id === d) ? (d as ConsumptionDataSeries) : "c1";
  });

  const sync = useCallback(
    (
      patch: Partial<{
        view: string;
        measure: Measure;
        year: number;
        compare: number;
        indexBase: number;
        lens: AppetiteLens;
        sector: SectorId;
        endUse: "all" | DomesticEndUseId;
        effEndUse: string;
        useSector: UsefulScope;
        assume: Assume;
        effOver: string;
        geoSector: GeoSector;
        place: string;
        endScope: "domestic" | "cross";
        crossEnd: string;
        region: string;
        geoMeasure: GeoMeasure;
        dataSeries: ConsumptionDataSeries;
      }>,
    ) => {
      const next = {
        view,
        measure,
        year,
        compare,
        indexBase,
        lens,
        sector,
        endUse,
        effEndUse,
        useSector,
        assume,
        effOver,
        geoSector,
        place,
        endScope,
        crossEnd,
        region,
        geoMeasure,
        dataSeries,
        ...patch,
      };
      setView(next.view);
      setMeasure(next.measure);
      setYear(next.year);
      setCompare(next.compare);
      setIndexBase(next.indexBase);
      setLens(next.lens);
      setSector(next.sector);
      setEndUse(next.endUse);
      setEffEndUse(next.effEndUse);
      setUseSector(next.useSector);
      setAssume(next.assume);
      setEffOver(next.effOver);
      setGeoSector(next.geoSector);
      setPlace(next.place);
      setEndScope(next.endScope);
      setCrossEnd(next.crossEnd);
      setRegion(next.region);
      setGeoMeasure(next.geoMeasure);
      setDataSeries(next.dataSeries);
      writeUrl({
        view: next.view,
        measure: next.measure,
        year: next.year,
        compare: next.compare,
        base: next.indexBase,
        lens: next.lens,
        sector: next.sector,
        end_use: next.endUse,
        eff_end_use: next.effEndUse,
        use_sector: next.useSector,
        assume: next.assume,
        eff: next.effOver || null,
        geo_sector: next.geoSector,
        end_scope: next.endScope,
        cross_end: next.crossEnd,
        geo_measure: next.geoMeasure,
        place: next.place || null,
        region: next.region || null,
        // c1 is the default table: leave it out of the URL so Reset (and a first visit) stay quiet.
        dataset: next.dataSeries === "c1" ? null : next.dataSeries,
        useful: null,
      });
    },
    [
      writeUrl,
      view,
      measure,
      year,
      compare,
      indexBase,
      lens,
      sector,
      endUse,
      effEndUse,
      useSector,
      assume,
      effOver,
      geoSector,
      place,
      endScope,
      crossEnd,
      region,
      geoMeasure,
      dataSeries,
    ],
  );

  if (!pack.final || finalRows.length === 0) {
    return (
      <>
        <ExplorerHead views={VIEWS} view={view} onView={(id) => sync({ view: id })} />
        <Stage title="Energy metabolism">
          <EmptyStage label="Consumption series unavailable">
            Final energy consumption figures are not available right now. Try again after the next data refresh.
          </EmptyStage>
        </Stage>
      </>
    );
  }

  const endUseRows = pack.endUse?.observations ?? [];
  const crossRows = pack.crossEndUse?.observations ?? [];
  const endUseYears = yearsOf(endUseRows);
  const crossYears = yearsOf(crossRows);
  const geoYears = pack.geography?.years ?? [];
  const usefulPack = pack.efficiencies as UsefulPack | null;
  const usefulLatest = usefulLatestYear(usefulPack);
  const usefulEndUses = endUsesOf(usefulPack, useSector);
  const usefulEndUse = (useSector !== "all" && usefulEndUses.find((e) => e.toLowerCase() === effEndUse.toLowerCase())) || "all";
  /** End-use detail and coefficients exist for the latest year only; scenarios use the coefficients. */
  const usefulYears = usefulEndUse !== "all" || assume === "scenario" ? [usefulLatest] : usefulYearsOf(usefulPack);
  const overrides = parseOverrides(effOver);
  const ambientByYear = new Map(
    flowRows
      .filter((r) => (r.notes ?? "").includes("stage=Ambient heat") && typeof r.value === "number")
      .map((r) => [Number(r.period_start.slice(0, 4)), r.value as number]),
  );
  const yearPool =
    view === "end-use"
      ? endScope === "cross" && crossYears.length
        ? crossYears
        : endUseYears
      : (view === "geography" || (view === "data" && dataSeries === "geography")) && geoYears.length
        ? geoYears
        : view === "useful" && usefulYears.length
          ? usefulYears
          : years;
  const y = clampYear(year, yearPool.length ? yearPool : years, (yearPool.length ? yearPool : years).at(-1) ?? latest);
  const yearA = clampYear(compare, years, earliest);
  const yearB = y;
  const baseY = clampYear(indexBase, years, INDEX_BASE_DEFAULT);
  const stackAll = sectorStack(finalRows, measure === "index" ? "absolute" : measure, baseY);
  /** Fuel sector filters the metabolism chart + fuel breakdown; All final users keeps the full stack. */
  const stack = sector === "all-final" ? stackAll : stackAll.filter((s) => s.id === sector);
  const fuelSector: SectorId = sector;
  const fuels = fuelRowsFor(finalRows, fuelSector, y);
  const sectorLabel = SECTORS.find((x) => x.id === sector)?.label ?? sector;
  const flow = flowRowsFor(flowRows, y);
  /** Where + End use: All shows the full composition; a named end use drills into one series. */
  const endStackAll = endUseStack(endUseRows);
  const endStack = endUse === "all" ? endStackAll : endStackAll.filter((sr) => sr.id === endUse);
  const endFuels = endUse !== "all" ? endUseFuelRows(endUseRows, endUse, y) : [];
  const crossEndOptions = [
    ...new Set(
      crossRows
        .map((r) => {
          const n = (r.notes ?? "").split(";").find((p) => p.startsWith("end_use="));
          return n ? n.slice("end_use=".length) : "";
        })
        .filter((id) => id && !/^total$/i.test(id)),
    ),
  ].sort((a, b) => a.localeCompare(b));
  const crossEndActive =
    crossEnd === "all" || !crossEndOptions.includes(crossEnd) ? "all" : crossEnd;
  const crossStackAll = crossEndUseStack(crossRows);
  const crossStack =
    crossEndActive === "all" ? crossStackAll : crossStackAll.filter((sr) => sr.id === crossEndActive);
  const crossSectors =
    crossEndActive === "all" ? [] : crossEndUseSectorRows(crossRows, crossEndActive, y);
  /** Data tab cites the series it shows, not always Table C1. */
  const dataFoot = view === "data" ? consumptionDataFoot(dataSeries, pack) : null;
  const popPack = pack.geography?.population ?? null;
  const intensityOn = geoMeasure === "intensity" && !!popPack;
  const geoRanks = geographyRankRows(
    pack.geography?.places ?? [],
    y,
    geoSector,
    popPack,
    intensityOn,
  );
  // The choropleth only has English-region shapes, so anything said about "the map" (largest
  // area, legend) must come from the same set. Nations stay in the Data tab ranks.
  const geoMapRanks = geoRanks.filter((r) => r.id.startsWith("E12"));
  const geoPlaces = pack.geography?.places ?? [];
  const geoAuthorities = pack.geography?.authorities ?? [];
  // Plain compute (not useMemo): this block sits after an early return, and Hooks
  // must not run conditionally — https://react.dev/reference/rules/rules-of-hooks
  const laRanks = (() => {
    const q = placeQ.trim().toLowerCase();
    const ranked = authorityRankRows(
      geoAuthorities,
      y,
      geoSector,
      400,
      popPack,
      intensityOn,
    );
    let rows = ranked;
    if (q) {
      rows = ranked.filter((r) => r.label.toLowerCase().includes(q));
    } else if (region) {
      rows = ranked.filter((r) => regionCodeForAuthorityLabel(r.label, geoPlaces) === region);
    }
    return rows.slice(0, 20);
  })();
  const selectedPlace = geoAuthorities.find((p) => p.code === place);
  const selectedPop = selectedPlace ? populationFor(popPack, selectedPlace.code, y) : null;
  const selectedKtoe = selectedPlace?.sectors[geoSector]?.[String(y)];
  const selectedRegionCode =
    (selectedPlace && regionCodeForAuthorityLabel(selectedPlace.label, geoPlaces)) || region;
  const selectedRegionPlace = geoPlaces.find((p) => p.code === selectedRegionCode);
  const mapRegion = selectedRegionCode.startsWith("E12") ? selectedRegionCode : region.startsWith("E12") ? region : "";
  const earliestGeo = geoYears[0] ?? 2005;
  const selectedThen = selectedPlace?.sectors[geoSector]?.[String(earliestGeo)];
  const selectedChangePct =
    typeof selectedKtoe === "number" &&
    typeof selectedThen === "number" &&
    selectedThen > 0
      ? ((selectedKtoe - selectedThen) / selectedThen) * 100
      : null;
  const regionKtoe = selectedRegionPlace?.sectors[geoSector]?.[String(y)];
  const placeShareOfRegion =
    typeof selectedKtoe === "number" && typeof regionKtoe === "number" && regionKtoe > 0
      ? (selectedKtoe / regionKtoe) * 100
      : null;
  const ukAll = geoPlaces.find((p) => p.code === "K02000001")?.sectors[geoSector]?.[String(y)];
  const openPlace = (code: string) => {
    const auth = geoAuthorities.find((p) => p.code === code);
    const parent = auth ? regionCodeForAuthorityLabel(auth.label, geoPlaces) : "";
    sync({ place: code, region: parent || region });
  };
  const denomYears = [
    ...new Set(
      [...geoRanks, ...laRanks]
        .map((r) => r.denomYear)
        .filter((d): d is number => typeof d === "number"),
    ),
  ];
  const popYears = popPack?.years ?? [];
  const popLatest = popYears.length ? Math.max(...popYears) : null;
  const popSpan = spanLabel(popYears);
  const geoSpan = spanLabel(geoYears);
  const geoSectorLabel = GEO_SECTOR_LABEL[geoSector];
  const intensityDenomNote =
    intensityOn && denomYears.length
      ? denomYears.every((d) => d === y)
        ? `Residents are the ONS mid-${y} usually resident population.`
        : `Residents are the ONS mid-year usually resident population. Where a mid-${y} figure is missing, the latest published mid-year${popLatest != null ? ` (mid-${popLatest})` : ""} is used instead.`
      : null;
  const allTotal = finalRows.find((r) => {
    const n = r.notes ?? "";
    return r.period_start.startsWith(String(y)) && n.includes("sector=all-final") && n.includes("fuel=Total");
  });
  const totalKtoe = allTotal?.value;

  /** One unit per chart: Mtoe, two decimals for small end uses (lighting is a fraction of 1 Mtoe). */
  const fmtMtoeAxis = (v: number) => `${(v / 1000).toFixed(Math.abs(v) < 1000 && v !== 0 ? 2 : 1)} Mtoe`;
  const topSector = SECTORS.filter((x) => x.stack)
    .map((x) => {
      const row = finalRows.find(
        (r) =>
          r.period_start.startsWith(String(y)) &&
          (r.notes ?? "").includes(`sector=${x.id}`) &&
          (r.notes ?? "").includes("fuel=Total"),
      );
      return { label: x.label, v: typeof row?.value === "number" ? row.value : null };
    })
    .filter((x): x is { label: string; v: number } => x.v != null)
    .sort((p, q) => q.v - p.v)[0];
  const topShare = topSector && typeof totalKtoe === "number" && totalKtoe > 0 ? (topSector.v / totalKtoe) * 100 : null;
  const figures: ExplorerFigure[] = [
    {
      label: `${y} final consumption`,
      value: typeof totalKtoe === "number" ? fmtKtoe(totalKtoe) : "—",
      note: "All final users",
    },
    {
      label: "Largest sector",
      value: topSector?.label ?? "—",
      note: topShare != null ? `${topShare.toFixed(0)}% of final consumption – ${y}` : String(y),
    },
    {
      label: `Primary energy – ${y}`,
      value: (() => {
        if (y < W1_FROM || !flow.length) return "—";
        const v = flow.find((f) => f.id === "Primary energy")?.v;
        return v != null && Number.isFinite(v) ? fmtKtoe(v) : "—";
      })(),
      note: y >= W1_FROM ? "Official statistics in development" : `Starts ${W1_FROM}`,
    },
  ];

  /** Real span of what the stage shows, for the source line. */
  const dataSpan: Record<ConsumptionDataSeries, string | null> = {
    c1: spanLabel(years),
    w1: spanLabel(yearsOf(flowRows)),
    u3: spanLabel(endUseYears),
    cross: spanLabel(crossYears),
    geography: String(y),
  };
  const stagePeriod =
    view === "data"
      ? dataSpan[dataSeries]
      : view === "geography"
        ? String(y)
        : view === "end-use"
          ? spanLabel(endScope === "cross" ? crossYears : endUseYears)
          : view === "useful"
            ? spanLabel(usefulYears)
            : spanLabel(years);

  /** End use strip: the end-use data on stage, following Where, End use and Year. */
  const endFig = endUseYearFigures(endScope === "cross" ? crossRows : endUseRows, endScope, y);
  const endScopeName = endScope === "cross" ? "Across sectors" : "Homes";
  const endPicked =
    endScope === "cross"
      ? crossEndActive === "all" ? null : endFig.parts.find((p) => p.id === crossEndActive) ?? null
      : endUse === "all" ? null : endFig.parts.find((p) => p.id === endUse) ?? null;
  const endPickedLabel =
    endScope === "cross"
      ? crossEndActive
      : endUse.charAt(0).toUpperCase() + endUse.slice(1);
  const endTop = endFig.parts[0] ?? null;
  const shareOf = (v: number | null | undefined) =>
    v != null && endFig.total != null && endFig.total > 0 ? `${((v / endFig.total) * 100).toFixed(0)}%` : "—";
  const endFigures: ExplorerFigure[] = [
    {
      label: `${endScopeName} – ${y}`,
      value: endFig.total != null ? fmtKtoe(endFig.total) : "—",
      note: "All end uses",
    },
    {
      label: `Largest end use – ${y}`,
      value: endTop?.label ?? "—",
      note: endTop ? fmtKtoe(endTop.v) : String(y),
    },
    (endScope === "cross" ? crossEndActive !== "all" : endUse !== "all")
      ? {
          label: `${endPickedLabel} – share – ${y}`,
          value: shareOf(endPicked?.v),
          note: endPicked ? fmtKtoe(endPicked.v) : "Not published this year",
        }
      : {
          label: `Largest end use – share – ${y}`,
          value: shareOf(endTop?.v),
          note: `Of all end uses – ${endScopeName.toLowerCase()}`,
        },
  ];

  return (
    <>
      <ExplorerHead views={VIEWS} view={view} onView={(id) => sync({ view: id })} />
      {(view === "metabolism" ||
        view === "end-use" ||
        view === "geography" ||
        view === "appetite" ||
        view === "useful") && (
        <FigureStrip
          figures={
            view === "useful"
              ? (() => {
                  const it = totals(flowItems(usefulPack, ambientByYear, useSector, usefulEndUse, y, assume, overrides));
                  const tag = assume === "scenario" ? "User scenario – not a DESNZ statistic" : "Published estimate";
                  const scopeName = usefulEndUse !== "all" ? `${usefulSectorLabel(useSector)} – ${usefulEndUse}` : usefulSectorLabel(useSector);
                  return [
                    { label: `Useful energy – ${y}`, value: fmtKtoe(it.useful), note: `${scopeName} – ${tag}` },
                    { label: `Lost energy – ${y}`, value: fmtKtoe(it.rejected), note: `${(it.useful + it.rejected > 0 ? (it.rejected / (it.useful + it.rejected)) * 100 : 0).toFixed(1)}% of the total` },
                    {
                      label: "Heat from surroundings",
                      value: fmtKtoe(it.ambient),
                      note: it.ambient > 0 ? "Drawn in by heat pumps" : "None in this selection",
                    },
                  ];
                })()
              : view === "geography"
              ? [
                  {
                    label: `${y} UK subnational total`,
                    value: typeof ukAll === "number" ? fmtKtoe(ukAll) : "—",
                    note: `${geoSectorLabel} – all fuels`,
                  },
                  {
                    label: "Largest English region",
                    value: geoMapRanks[0]?.label ?? "—",
                    note: geoMapRanks[0] ? (intensityOn ? fmtToePerResident : fmtKtoe)(geoMapRanks[0].v) : String(y),
                  },
                  {
                    label: "Smallest English region",
                    value: geoMapRanks.at(-1)?.label ?? "—",
                    note: geoMapRanks.at(-1) ? (intensityOn ? fmtToePerResident : fmtKtoe)(geoMapRanks.at(-1)!.v) : String(y),
                  },
                ]
              : view === "end-use"
              ? endFigures
              : figures
          }
        />
      )}
      <ControlRow label="Consumption controls">
        {chartableView && <ChartTableControl value={read} onChange={setRead} />}
        {(view === "metabolism" || view === "appetite") && (
          <MenuControl
            label="Measure"
            value={measure === "index" && view === "metabolism" ? "absolute" : measure}
            options={
              view === "appetite"
                ? [
                    { value: "absolute", label: "Energy consumed" },
                    { value: "share", label: "Share of total" },
                    { value: "index", label: `Index (${baseY} = 100)` },
                  ]
                : [
                    { value: "absolute", label: "Energy consumed" },
                    { value: "share", label: "Share of all final" },
                  ]
            }
            onChange={(v) => sync({ measure: v })}
          />
        )}
        {view === "appetite" && (
          <MenuControl
            label="Break down by"
            value={lens}
            options={[
              { value: "sector", label: "Sector" },
              { value: "fuel", label: "Fuel" },
            ]}
            onChange={(v) => sync({ lens: v as AppetiteLens })}
          />
        )}
        {view === "appetite" && lens === "fuel" && (
          <MenuControl
            label="In sector"
            value={sector}
            options={SECTORS.map((x) => ({ value: x.id, label: x.label }))}
            onChange={(v) => sync({ sector: v as SectorId })}
          />
        )}
        {(view !== "data" || dataSeries === "geography") && (
          <MenuControl
            label={view === "appetite" ? "Compare to" : "Year"}
            value={view === "appetite" ? String(yearA) : String(y)}
            options={(yearPool.length ? yearPool : years)
              .slice()
              .reverse()
              .map((yy) => ({ value: String(yy), label: String(yy) }))}
            onChange={(v) =>
              view === "appetite" ? sync({ compare: Number(v) }) : sync({ year: Number(v) })
            }
          />
        )}
        {view === "appetite" && (
          <MenuControl
            label="With year"
            value={String(y)}
            options={[...years].reverse().map((yy) => ({ value: String(yy), label: String(yy) }))}
            onChange={(v) => sync({ year: Number(v) })}
          />
        )}
        {view === "appetite" && measure === "index" && (
          <MenuControl
            label="Index base"
            value={String(baseY)}
            options={[...years].reverse().map((yy) => ({ value: String(yy), label: String(yy) }))}
            onChange={(v) => sync({ indexBase: Number(v), measure: "index" })}
          />
        )}
        {view === "metabolism" && (
          <MenuControl
            label="Fuel sector"
            value={sector}
            options={SECTORS.map((x) => ({ value: x.id, label: x.label }))}
            onChange={(v) => sync({ sector: v })}
          />
        )}
        {view === "end-use" && (
          <>
            <MenuControl
              label="Where"
              value={endScope}
              options={[
                { value: "domestic", label: "Homes" },
                { value: "cross", label: "Cross-sector" },
              ]}
              onChange={(v) => sync({ endScope: v })}
            />
            {endScope === "domestic" ? (
              <MenuControl
                label="End use"
                value={endUse}
                options={[
                  { value: "all", label: "All" },
                  ...DOMESTIC_END_USES.map((id) => ({
                    value: id,
                    label: id.charAt(0).toUpperCase() + id.slice(1),
                  })),
                ]}
                onChange={(v) => sync({ endUse: v as "all" | DomesticEndUseId })}
              />
            ) : (
              <MenuControl
                label="End use"
                value={crossEndActive}
                options={[
                  { value: "all", label: "All" },
                  ...crossEndOptions.map((id) => ({ value: id, label: id })),
                ]}
                onChange={(v) => sync({ crossEnd: v })}
              />
            )}
          </>
        )}
        {view === "useful" && (
          <>
            <MenuControl
              label="Sector"
              value={useSector}
              options={[
                { value: "all", label: "All sectors" },
                ...USEFUL_SECTORS.map((x) => ({ value: x.id, label: x.label })),
              ]}
              onChange={(v) => sync({ useSector: v as UsefulScope, effEndUse: "all" })}
            />
            {useSector !== "all" && (
              <MenuControl
                label={`End use – ${usefulLatest}`}
                value={usefulEndUse}
                options={[{ value: "all", label: "All end uses" }, ...usefulEndUses.map((id) => ({ value: id, label: id }))]}
                onChange={(v) => sync({ effEndUse: v, ...(v !== "all" ? { year: usefulLatest } : {}) })}
              />
            )}
            <MenuControl
              label="Assumptions"
              value={assume}
              options={
                usefulPack?.identity?.reproducible
                  ? [
                      { value: "published", label: "Published estimate" },
                      { value: "scenario", label: "Change assumptions" },
                    ]
                  : [{ value: "published", label: "Published estimate" }]
              }
              onChange={(v) => sync({ assume: v as Assume, ...(v === "scenario" ? { year: usefulLatest } : { effOver: "" }) })}
            />
          </>
        )}
        {view === "data" && (
          <MenuControl
            label="Series"
            value={dataSeries}
            options={CONSUMPTION_DATA_SERIES.map((x) => ({ value: x.id, label: x.label }))}
            onChange={(v) => sync({ dataSeries: v as ConsumptionDataSeries })}
          />
        )}
        {view === "data" && dataSeries === "geography" && (
          <MenuControl
            label="Sector"
            value={geoSector}
            options={GEO_SECTOR_OPTIONS}
            onChange={(v) => sync({ geoSector: v })}
          />
        )}
        {view === "geography" && (
          <>
            <MenuControl
              label="Sector"
              value={geoSector}
              options={GEO_SECTOR_OPTIONS}
              onChange={(v) => sync({ geoSector: v })}
            />
            <MenuControl
              label="Measure"
              value={geoMeasure}
              options={[
                { value: "total", label: "Total consumption" },
                {
                  value: "intensity",
                  label: popPack ? "Per resident" : "Per resident (needs population)",
                },
              ]}
              onChange={(v) => sync({ geoMeasure: v as GeoMeasure })}
            />
            <SearchControl
              label="Search local authority"
              value={placeQ}
              placeholder="Type a council name…"
              note={`${geoAuthorities.filter((p) => p.la !== "Unallocated").length} authorities`}
              onChange={(v) => {
                setPlaceQ(v);
                const q = v.trim().toLowerCase();
                if (!q) {
                  if (place) sync({ place: "" });
                  return;
                }
                const matches = authorityRankRows(
                  geoAuthorities,
                  y,
                  geoSector,
                  400,
                  popPack,
                  intensityOn,
                ).filter((r) => r.label.toLowerCase().includes(q));
                // One clear match (e.g. "Leeds") → open the place reading beside the map.
                if (matches.length === 1) {
                  openPlace(matches[0]!.id);
                  return;
                }
                const exact = matches.find(
                  (r) =>
                    r.label.toLowerCase().startsWith(`${q} (`) ||
                    r.label.split(" (")[0]!.toLowerCase() === q,
                );
                if (exact) {
                  openPlace(exact.id);
                  return;
                }
                if (place && !matches.some((r) => r.id === place)) sync({ place: "" });
              }}
            />
          </>
        )}
        {(() => {
          const defaultYear =
            (view === "geography" || (view === "data" && dataSeries === "geography")
              ? geoYears
              : years
            ).at(-1) ?? latest;
          const current = { measure, year: y, compare, indexBase, lens, sector, endUse, effEndUse, useSector, assume, effOver, geoSector, place, endScope, crossEnd, region, geoMeasure, dataSeries };
          const defaults: typeof current = { measure: "absolute", year: defaultYear, compare: earliest, indexBase: INDEX_BASE_DEFAULT, lens: "sector", sector: "all-final", endUse: "all", effEndUse: "all", useSector: "all", assume: "published", effOver: "", geoSector: "all", place: "", endScope: "domestic", crossEnd: "all", region: "", geoMeasure: "total", dataSeries: "c1" };
          const keys: (keyof typeof current)[] = view === "geography" ? ["year", "geoSector", "place", "region", "geoMeasure"]
            : view === "useful" ? ["year", "assume", "effOver", "effEndUse", "useSector"]
              : view === "end-use" ? ["year", "endUse", "endScope", "crossEnd", "sector"]
                : view === "data" ? ["year", "dataSeries", "geoSector", "place"]
                  : view === "appetite" ? ["year", "measure", "compare", "indexBase", "lens", "sector"]
                    : ["year", "measure", "compare", "indexBase", "sector"];
          const patch = viewReset(current, defaults, keys);
          return (Object.keys(patch).length > 0 || (view === "geography" && Boolean(placeQ)) || (chartableView && read === "table")) && (
            <ResetButton onClick={() => {
              if (view === "geography") setPlaceQ("");
              sync(patch);
              if (read === "table") setRead("chart");
            }} />
          );
        })()}
      </ControlRow>

      <Stage
        title={
          view === "data"
            ? `Data – ${CONSUMPTION_DATA_SERIES.find((x) => x.id === dataSeries)?.label ?? "archive"}`
            : view === "appetite"
              ? `Long-run demand – ${earliest}–${latest}`
              : view === "useful"
                ? `Useful energy experiment – ${assume === "scenario" ? "user scenario – not a DESNZ statistic" : "published estimate"} – ${y}`
                : view === "end-use"
                  ? endScope === "cross"
                    ? `Energy use across sectors – ${crossEndActive === "all" ? "all end uses" : crossEndActive}`
                    : `Energy use in homes – ${endUse === "all" ? "all end uses" : endUse}`
                  : view === "geography"
                    ? `Map – subnational consumption – ${y} – ${intensityOn ? "tonnes of oil equivalent per resident" : "Mtoe"}`
                    : `Energy metabolism – ${earliest}–${latest} – ${measure === "share" ? "share of all final users" : "Mtoe"}`
        }
        meta={
          view === "end-use"
            ? endScope === "cross"
              ? "UK – by end use across sectors – transport excluded"
              : "UK – how homes use energy"
            : view === "geography"
              ? `English regions and local authorities – ${geoSectorLabel.toLowerCase()} – ${y} – ${intensityOn ? "per resident" : "Mtoe"}`
              : view === "useful"
                ? assume === "scenario"
                  ? "Energy used → useful and lost – user scenario – not a DESNZ statistic"
                  : "Energy used → useful and lost – DESNZ modelled estimates"
                : "UK – calendar year – final consumption"
        }
        follow={
          <EnergyStageFollow
            domain="consumption"
            view={view}
            selection={{ year: y }}
            label={`Consumption – ${view}`}
          />
        }
        foot={
          <FigureRecord
            source={energySource(
              "consumption",
              view,
              dataFoot
                ? dataFoot.source
                : view === "geography"
                  ? ENERGY_SOURCE.consumptionGeography
                  : view === "end-use"
                    ? endScope === "cross"
                      ? ENERGY_SOURCE.consumptionCrossEndUse
                      : ENERGY_SOURCE.consumptionEndUse
                    : view === "useful"
                      ? ENERGY_SOURCE.consumptionUseful
                      : ENERGY_SOURCE.consumptionFinal,
              { period: stagePeriod },
            )}
            definition={
              dataFoot
                ? dataFoot.definition
                : view === "geography"
                ? intensityOn
                  ? `Subnational final energy consumption per resident: DESNZ consumption divided by the ONS mid-year usually resident population (tonnes of oil equivalent per person), ${geoSectorLabel.toLowerCase()}, ${y}.`
                  : `Subnational total final energy consumption from DESNZ${geoSpan ? `, ${geoSpan}` : ""}. The map draws the nine English regions and local authorities sit beside it; Scotland, Wales and Northern Ireland totals are in Data, not drawn here.`
                : view === "end-use"
                  ? endScope === "cross"
                    ? "UK final energy consumption by end use across homes, industry and services, all fuels, from DESNZ Energy Consumption in the UK. Transport is not included."
                    : "UK domestic final energy consumption by end use and fuel from DESNZ Energy Consumption in the UK."
                  : view === "useful"
                    ? "Modelled useful and lost energy from ECUK Table W1, with published Assumed Efficiencies for domestic end uses."
                    : view === "appetite"
                      ? "Long-run UK final energy demand by sector, or by fuel within a sector, from DESNZ Energy Consumption in the UK: energy consumed, share of the total, or an index on a stated base year."
                      : "UK final energy consumption by sector and fuel (ktoe) from DESNZ Energy Consumption in the UK (ECUK) Table C1."
            }
            method={
              dataFoot
                ? dataFoot.method
                : view === "geography"
                ? ([
                    `This is not the national final consumption series. Coverage starts in ${geoYears[0] ?? "2005"}; methods and transport scope differ (road and rail only; unallocated rows exist).`,
                    intensityOn
                      ? `Per resident = all-fuels consumption for the sector, in tonnes of oil equivalent, divided by the usually resident population. Population is from the ONS mid-year population estimates${popSpan ? ` (${popSpan})` : ""}.`
                      : "Region and local-authority figures are all-fuels totals.",
                    intensityOn
                      ? "Resident intensity is not household intensity: places with large workplace or visitor demand (e.g. City of London) rank high because the denominator is usually resident population."
                      : null,
                    intensityDenomNote,
                    pack.geography?.population?.note,
                    pack.geography?.note,
                    pack.geography?.authoritiesNote,
                    pack.geography?.meta?.caveats,
                  ].filter(Boolean) as string[])
                : view === "end-use"
                  ? ([
                      ...(endScope === "cross"
                        ? [
                            "Across sectors compares the same end use in homes, industry and services. Transport is not included. Coverage is shorter than the homes series.",
                            "These are national totals, not any particular building.",
                            pack.crossEndUse?.meta.caveats,
                          ]
                        : [
                            "Homes covers how UK households use energy: space heating, water heating, cooking, lighting and appliances, where the statistics publish them.",
                            "These are national totals, not any particular building.",
                            "Fuel totals must not be summed with their fuel splits. Some early years leave appliances or fuel cells unpublished.",
                            pack.endUse?.meta.caveats,
                          ]),
                    ].filter(Boolean) as string[])
                  : view === "useful"
                    ? ([
                        "Useful energy is the heat, light, motion and other services people actually get from the energy they use. The rest is lost, mostly as waste heat. This is different from primary energy, which also counts losses before energy reaches users.",
                        "DESNZ estimates useful and lost energy by applying an assumed efficiency to each use of each fuel. These are estimates, not measurements.",
                        `Figures by sector run from ${usefulYearsOf(usefulPack)[0] ?? USEFUL_FROM} to ${usefulLatest}. Figures by end use, and the efficiencies themselves, are published for ${usefulLatest} only.`,
                        "Heat pumps also draw heat from the air, ground or water around them, so their useful output can be larger than the electricity they use. That extra heat is counted as useful energy but not as energy used.",
                        "Change assumptions lets you edit the efficiencies and recalculates with the same method DESNZ uses, which reproduces every published figure exactly. Your results are your own scenario, not official statistics.",
                        "Which assumptions matter most is our calculation, not a DESNZ figure: how much the share lost would fall if one efficiency were 10% better, with everything else unchanged.",
                        "Sectors and technologies are not ranked against each other. Heating, vehicles and lighting turn energy into very different things, so one efficiency score would mislead.",
                        "Share lost under earlier and current assumptions is DESNZ's comparison with the efficiencies it used in 2017. Differences reflect updated assumptions, not necessarily real-world improvements.",
                        "Official Statistics in Development.",
                      ].filter(Boolean) as string[])
                    : view === "appetite"
                      ? ([
                          "Same ECUK Table C1 values as Energy metabolism: absolute ktoe, share of the published Total for the chosen scope, or index on an explicit base year.",
                          "Break down by sector (Industry, Transport, Domestic, Services & other) or by fuel within a chosen sector / all final users.",
                          "Then and now compares two years: the Compare to year and the With year. Open markers are the Compare to year and solid markers the With year. A fall beside a rise is shown, not labelled as substitution or cause.",
                          "Table C1 is not temperature corrected: unusually cold or warm years move heating demand.",
                          pack.final.meta.caveats,
                        ].filter(Boolean) as string[])
                      : ([
                          "Fuel sector filters the history chart and the fuel breakdown. All final users shows Industry, Transport, Domestic and Services & other stacked together.",
                          "All final users is the published total, not stacked as a fifth band.",
                          `Primary energy to final use appears from ${W1_FROM} and is Official Statistics in Development. It is national: Fuel sector does not filter it.`,
                          `Modelled useful and lost energy is under Useful energy (from ${USEFUL_FROM}), not on this tab.`,
                          `The steps follow the published order (${FLOW_STAGES.join(" – ")}). Each step is taken off the bar above it, so primary energy steps down to final consumption; the published destinations add up to primary energy. A step that is negative in the source is drawn adding back.`,
                          "The all-fuels total for each sector is published separately; the fuel rows are not added to it.",
                          pack.final.meta.caveats,
                          pack.flow?.meta.caveats,
                        ].filter(Boolean) as string[])
            }
            dataHref={`/data?record=${
              dataFoot
                ? dataFoot.recordId
                : view === "geography"
                ? SUBNATIONAL_ID
                : view === "end-use"
                  ? endScope === "cross"
                    ? CROSS_SECTOR_END_USE_ID
                    : DOMESTIC_END_USE_ID
                  : view === "useful"
                    ? PRIMARY_FLOW_ID
                    : FINAL_CONSUMPTION_ID
            }`}
            terms={energyTerms("consumption", view)}
          />
        }
      >
        {view === "appetite" ? (
          <ConsumptionAppetite
            rows={finalRows}
            lens={lens}
            scope={sector}
            measure={measure}
            indexBase={baseY}
            yearA={yearA}
            yearB={yearB}
            read={read}
          />
        ) : view === "useful" ? (
          <ConsumptionUseful
            pack={usefulPack}
            ambientByYear={ambientByYear}
            sector={useSector}
            endUse={usefulEndUse}
            year={y}
            assume={assume}
            read={read}
            overrides={overrides}
            onOverride={(id, value) => {
              const next = { ...overrides };
              if (value == null) delete next[id];
              else next[id] = value;
              sync({ effOver: formatOverrides(next) });
            }}
            onRestore={() => sync({ effOver: "" })}
          />
        ) : view === "geography" ? (
          <div className={s.stack}>
            {!pack.geography || geoRanks.length === 0 ? (
              <EmptyStage label="Subnational geography unavailable">
                Regional and local energy consumption figures are not available right now.
              </EmptyStage>
            ) : (
              <div className={s.stack}>
                {/* size=wide: Housing Stock Geography. size=stage capped at 26rem and stacked the legend. */}
                <div className={s.atlasMap}>
                  <RegionMap
                    size="wide"
                    data={geoMapRanks.map((r) => ({
                      code: r.id,
                      value: r.v,
                      display: intensityOn ? fmtToePerResident(r.v) : fmtKtoe(r.v),
                    }))}
                    selected={mapRegion || null}
                    onSelect={(code) => {
                      setPlaceQ("");
                      sync({ region: region === code ? "" : code, place: "" });
                    }}
                    label={`Subnational final consumption by English region, ${geoSectorLabel.toLowerCase()}, ${y}${
                      intensityOn ? ", per resident" : ""
                    }`}
                    legendFormat={(v) => (intensityOn ? fmtToePerResident(v) : fmtKtoe(v))}
                    legendUnit={intensityOn ? "Tonnes of oil equivalent per person" : "Mtoe"}
                  />
                </div>

                {(selectedPlace || region || placeQ.trim()) && (
                  <aside className={s.stationRecord} aria-label="Place reading">
                    <div className={s.geoPanelHead}>
                      <p className="bo-label">
                        {y}
                        {intensityOn ? " – per resident" : " – total"}
                      </p>
                      <button
                        type="button"
                        className={t.textButton}
                        onClick={() => {
                          setPlaceQ("");
                          sync({ place: "", region: "" });
                        }}
                      >
                        Clear
                      </button>
                    </div>

                    {selectedPlace ? (
                      <ReadoutCard
                        placement="inline"
                        head={`${selectedPlace.la} – ${y}`}
                        rows={[
                          {
                            label: intensityOn
                              ? "Tonnes of oil equivalent per resident"
                              : "Consumption – Mtoe",
                            value:
                              intensityOn && selectedPop && typeof selectedKtoe === "number"
                                ? toePerResident(selectedKtoe, selectedPop.persons).toLocaleString("en-GB", {
                                    maximumFractionDigits: 2,
                                  })
                                : typeof selectedKtoe === "number"
                                  ? (selectedKtoe / 1000).toLocaleString("en-GB", {
                                      maximumFractionDigits: 2,
                                    })
                                  : "—",
                          },
                          ...(selectedRegionPlace
                            ? [
                                {
                                  label: "Region",
                                  value: selectedRegionPlace.label.replace(/ \(inc unallocated\)/i, ""),
                                },
                              ]
                            : []),
                          ...(
                            [
                              ["domestic", "Domestic"],
                              ["transport", "Transport"],
                              ["industry-commercial", "Industry & commercial"],
                            ] as const
                          ).flatMap(([sec, label]) => {
                            const ktoe = selectedPlace.sectors[sec]?.[String(y)] ?? 0;
                            if (ktoe <= 0) return [];
                            const v =
                              intensityOn && selectedPop
                                ? toePerResident(ktoe, selectedPop.persons)
                                : ktoe / 1000;
                            return [
                              {
                                label,
                                value: v.toLocaleString("en-GB", { maximumFractionDigits: 2 }),
                              },
                            ];
                          }),
                          ...(selectedChangePct != null && !intensityOn
                            ? [
                                {
                                  label: `Change – ${earliestGeo}–${y}`,
                                  value: `${selectedChangePct > 0 ? "+" : ""}${selectedChangePct.toFixed(1)}%`,
                                },
                              ]
                            : []),
                          ...(placeShareOfRegion != null
                            ? [{ label: "Share of region", value: `${placeShareOfRegion.toFixed(1)}%` }]
                            : []),
                          ...(selectedPop
                            ? [
                                {
                                  label: `Residents – mid-${selectedPop.denomYear}`,
                                  value: Math.round(selectedPop.persons).toLocaleString("en-GB"),
                                },
                              ]
                            : []),
                        ]}
                      />
                    ) : region && !placeQ.trim() ? (
                      <>
                        <ReadoutCard
                          placement="inline"
                          head={`${selectedRegionPlace?.label.replace(/ \(inc unallocated\)/i, "") ?? "Region"} – ${y}`}
                          rows={[
                            {
                              label: intensityOn
                                ? "Tonnes of oil equivalent per resident"
                                : "Consumption – Mtoe",
                              value: (() => {
                                const row = geoRanks.find((r) => r.id === region);
                                if (!row) return "—";
                                return intensityOn
                                  ? row.v.toLocaleString("en-GB", { maximumFractionDigits: 2 })
                                  : (row.v / 1000).toLocaleString("en-GB", {
                                      maximumFractionDigits: 2,
                                    });
                              })(),
                            },
                          ]}
                        />
                        {laRanks.length === 0 ? (
                          <p className={s.links}>No local-authority rows for this selection.</p>
                        ) : (
                          <section className={s.panel}>
                            <h3 className={t.stageTitle}>Authorities in this area – {intensityOn ? "toe per resident" : "Mtoe"}</h3>
                            <RankBars
                              label={`Local authorities in ${selectedRegionPlace?.label.replace(/ \(inc unallocated\)/i, "") ?? "this region"}, ${y}`}
                              format={(v) =>
                                intensityOn
                                  ? v.toLocaleString("en-GB", { maximumFractionDigits: 2 })
                                  : (v / 1000).toLocaleString("en-GB", { maximumFractionDigits: 2 })
                              }
                              onSelect={(id) => openPlace(id)}
                              rows={laRanks.slice(0, 12).map((r) => ({
                                id: r.id,
                                label: r.label.replace(/ \([^)]+\)\s*$/, ""),
                                v: r.v,
                                active: false,
                              }))}
                            />
                          </section>
                        )}
                      </>
                    ) : (
                      <>
                        <h3 className={s.stationName}>Search</h3>
                        <p className={s.links}>
                          {laRanks.length === 0
                            ? "No matching authorities."
                            : "Choose a council to open its reading."}
                        </p>
                        {laRanks.length > 0 && (
                          <ul className={s.stationList}>
                            {laRanks.map((r) => (
                              <li key={r.id}>
                                <button type="button" onClick={() => openPlace(r.id)}>
                                  <span>{r.label}</span>
                                  <span className="bo-fig">
                                    {intensityOn
                                      ? r.v.toLocaleString("en-GB", { maximumFractionDigits: 2 })
                                      : (r.v / 1000).toLocaleString("en-GB", {
                                          maximumFractionDigits: 2,
                                        })}
                                  </span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </>
                    )}
                  </aside>
                )}
              </div>
            )}
          </div>
        ) : view === "end-use" ? (
          <div className={s.stack}>
            {endScope === "cross" ? (
              !pack.crossEndUse || crossRows.length === 0 ? (
                <EmptyStage label="Cross-sector series unavailable">
                  Cross-sector end-use data is not available yet.
                </EmptyStage>
              ) : (
                <>
                  <section className={s.panel}>
                    <h3 className={t.stageTitle}>
                      {crossEndActive === "all"
                        ? "Cross-sector end uses – over time – Mtoe"
                        : `${crossEndActive} – over time – Mtoe`}
                    </h3>
                    <SeriesSurface read={read} series={crossStack} cadence="annual" format={fmtMtoeAxis}>
                      <TimeChart
                        key={`cross-end-${crossEndActive}`}
                        label={
                          crossEndActive === "all"
                            ? "UK end-use consumption across sectors"
                            : `UK ${crossEndActive} consumption across sectors`
                        }
                        series={crossStack}
                        cadence="annual"
                        kind="line"
                        zero
                        showTable={false}
                        format={fmtMtoeAxis}
                      />
                    </SeriesSurface>
                  </section>
                  {crossEndActive !== "all" && (
                    <section className={s.panel}>
                      <h3 className={t.stageTitle}>Who uses it – {crossEndActive} – {y}</h3>
                      {crossSectors.length > 0 ? (
                        <RankSurface
                          read={read}
                          rows={crossSectors.map((r) => ({ id: r.id, label: r.label, v: r.v / 1000 }))}
                          format={(v) => `${v.toFixed(2)} Mtoe`}
                        >
                          <RankBars
                            key={`cross-sectors-${crossEndActive}-${y}`}
                            label={`${crossEndActive} by sector, ${y}`}
                            rows={crossSectors.map((r) => ({ id: r.id, label: r.label, v: r.v / 1000 }))}
                            format={(v) => `${v.toFixed(2)} Mtoe`}
                          />
                        </RankSurface>
                      ) : (
                        <p className={s.links}>No positive sector rows for this end use in {y}.</p>
                      )}
                    </section>
                  )}
                </>
              )
            ) : !pack.endUse || endUseRows.length === 0 ? (
              <EmptyStage label="Homes end-use series unavailable">
                Domestic end-use data is not available yet.
              </EmptyStage>
            ) : (
              <>
                <section className={s.panel}>
                  <h3 className={t.stageTitle}>
                    {endUse === "all"
                      ? "Homes – all end uses – over time – Mtoe"
                      : `${(endUse.charAt(0).toUpperCase() + endUse.slice(1))} in homes – over time – Mtoe`}
                  </h3>
                  <SeriesSurface read={read} series={endStack} cadence="annual" format={fmtMtoeAxis}>
                    <TimeChart
                      key={`end-use-${endUse}`}
                      label={
                        endUse === "all"
                          ? "UK domestic energy consumption by end use"
                          : `UK domestic ${endUse} consumption`
                      }
                      series={endStack}
                      cadence="annual"
                      kind="line"
                      zero
                      showTable={false}
                      format={fmtMtoeAxis}
                    />
                  </SeriesSurface>
                </section>
                {endUse !== "all" && (
                  <section className={s.panel}>
                    <h3 className={t.stageTitle}>
                      Fuels – {(endUse.charAt(0).toUpperCase() + endUse.slice(1))} – {y}
                    </h3>
                    {endFuels.length > 0 ? (
                      <RankSurface
                        read={read}
                        rows={endFuels.map((f) => ({ id: f.id, label: f.label, v: f.v / 1000 }))}
                        format={(v) => `${v.toFixed(2)} Mtoe`}
                      >
                        <RankBars
                          key={`end-fuels-${endUse}-${y}`}
                          label={`Domestic ${endUse} by fuel, ${y}`}
                          rows={endFuels.map((f) => ({ id: f.id, label: f.label, v: f.v / 1000 }))}
                          format={(v) => `${v.toFixed(2)} Mtoe`}
                        />
                      </RankSurface>
                    ) : (
                      <p className={s.links}>
                        No fuel split for this end use in {y}. Some early years leave appliances or fuels
                        unpublished.
                      </p>
                    )}
                  </section>
                )}
              </>
            )}
          </div>
        ) : view === "metabolism" ? (
          <div className={s.stack}>
            <section className={s.panel}>
              <h3 className={t.stageTitle}>
                {sector === "all-final"
                  ? `Final consumption by sector – ${measure === "share" ? "share of all final users" : "Mtoe"}`
                  : `${sectorLabel} – ${measure === "share" ? "share of all final users" : "Mtoe"}`}
              </h3>
              <SeriesSurface
                read={read}
                series={stack}
                cadence="annual"
                format={(v) => (measure === "share" ? `${(v * 100).toFixed(0)}%` : `${(v / 1000).toFixed(1)} Mtoe`)}
              >
                <TimeChart
                  key={`metabolism-${sector}-${measure}`}
                  label={
                    sector === "all-final"
                      ? "UK final energy consumption by sector"
                      : `UK final energy consumption – ${sectorLabel}`
                  }
                  series={stack}
                  cadence="annual"
                  kind={sector === "all-final" && measure === "share" ? "stack" : "line"}
                  zero
                  showTable={false}
                  format={(v) => (measure === "share" ? `${(v * 100).toFixed(0)}%` : `${(v / 1000).toFixed(1)} Mtoe`)}
                />
              </SeriesSurface>
            </section>

            <section className={s.panel}>
              <h3 className={t.stageTitle}>
                Fuels – {SECTORS.find((x) => x.id === fuelSector)?.label} – {y} – Mtoe
              </h3>
              {fuels.length > 0 ? (
                <RankSurface
                  read={read}
                  rows={fuels.map((f) => ({ id: f.id, label: f.label, v: f.v / 1000 }))}
                  format={(v) => `${v.toFixed(2)} Mtoe`}
                >
                  <RankBars
                    key={`fuels-${fuelSector}-${y}`}
                    label={`Final consumption by fuel, ${fuelSector}, ${y}`}
                    rows={fuels.map((f) => ({ id: f.id, label: f.label, v: f.v / 1000 }))}
                    format={(v) => `${v.toFixed(2)} Mtoe`}
                  />
                </RankSurface>
              ) : (
                <p className={s.links}>No fuel figures for this sector in {y}.</p>
              )}
            </section>

            <section className={s.panel}>
              <h3 className={t.stageTitle}>
                From primary energy to final use – United Kingdom – {y >= W1_FROM ? y : `from ${W1_FROM}`} – Mtoe
              </h3>
              {y >= W1_FROM && flow.length > 0 ? (
                <StepRows
                  key={`flow-${y}`}
                  label={`Primary energy stepping down to final consumption, ${y}`}
                  rows={flow.map((f) => ({
                    id: f.id,
                    label: FLOW_STEP_LABEL[f.id] ?? f.label,
                    v: f.v / 1000,
                    kind: f.id === "Primary energy" || f.id === "Final consumption" ? "total" : "step",
                  }))}
                  format={(v) => `${v.toFixed(1)} Mtoe`}
                  keyLabels={{ total: "Energy in the system", step: "Taken off before final use" }}
                />
              ) : (
                <EmptyStage label={`Published from ${W1_FROM}`}>Choose {W1_FROM} or later.</EmptyStage>
              )}
            </section>
          </div>
        ) : (
          <ConsumptionData pack={pack} series={dataSeries} year={y} geoSector={geoSector} />
        )}
      </Stage>
    </>
  );
}
