"use client";

/**
 * People Domain 01 — Population & Demography (owner visual review).
 * Notion experiences as view tabs. Ready charts: Changing Population, Ages,
 * Population Equation, Generations, Futures (NPP scenarios), Where Britain Is Growing.
 */

import { useCallback, useId, useMemo, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { RankBars, TimeChart } from "../instrument/TimeChart";
import { ReadoutCard } from "../instrument/ReadoutCard";
import { MapLegend } from "../map";
import { fmt } from "../data";
import { PopulationFigureMap, PopulationFigureTable } from "./PopulationFigureMap";
import type { ChartSeries } from "../instrument/TimeChart";
import type { PrintOption } from "../PrintSelect";
import {
  ChartTableControl,
  ControlRow,
  EmptyStage,
  ExplorerHead,
  FigureRecord,
  FigureStrip,
  MenuControl,
  ResetButton,
  SearchControl,
  Stage,
  YearSliderControl,
  explorerClasses as t,
  formatSource,
  type ExplorerFigure,
  type ExplorerView,
} from "../template";
import s from "../energy/generation.module.css";
import { AreaMap } from "../housing/atlas/AreaMap";
import { breaks } from "../housing/atlas/model";
import { SignedColumns } from "../economy/SignedColumns";
import { EquationFilm } from "./equation/EquationFilm";
import { equationFlowsOf } from "./equation/flows";
import { PEOPLE_SOURCE } from "./citations";
import { peopleTerms } from "./terms";
import {
  AGE_BANDS,
  BAND_LABELS,
  COMPONENT_LABELS,
  EQUATION_FLOW_KINDS,
  NATION_CODES,
  PROJECTION_BUNDLES,
  PROJECTION_LABELS,
  annualPoints,
  atlasAreas,
  atlasRankRows,
  componentValue,
  densityByPlace,
  densityYears,
  dimOf,
  filterBand,
  filterGeo,
  filterKind,
  filterScenario,
  filterSex,
  fmtChangePct,
  fmtDensity,
  fmtPeople,
  fmtPeopleCompact,
  growingValue,
  annualPointsAll,
  fmtPeopleSigned,
  isProvisionalYear,
  prov,
  isLocalAuthority,
  latestRow,
  pointsThroughYear,
  usableObs,
  type GrowingMeasure,
  type ProjectionBundle,
} from "./population-model";
import type { PopulationPack } from "./types";

// Labels are plain jobs (explorer-stage › View tab labels); ids stay stable for share links.
const VIEWS: ExplorerView[] = [
  { id: "changing", label: "Population" },
  { id: "shape", label: "Age groups" },
  { id: "equation", label: "Births, deaths and migration" },
  { id: "generations", label: "Fertility and ageing" },
  { id: "growing", label: "Map" },
  { id: "futures", label: "Projections" },
  { id: "data", label: "Data" },
];

const SCOPE_OPTIONS: PrintOption<string>[] = [
  { value: "uk", label: "United Kingdom" },
  { value: "nations", label: "Four nations" },
];

/** Changing Population chart window — recent UKPOP / nations vs historical MYE pin. */
type ChangingSpan = "recent" | "long";
const SPAN_OPTIONS: PrintOption<ChangingSpan>[] = [
  { value: "recent", label: "Recent" },
  { value: "long", label: "Long run" },
];

function asChangingSpan(raw: string | null): ChangingSpan {
  return raw === "long" ? "long" : "recent";
}

const SEX_OPTIONS: PrintOption<string>[] = [
  { value: "all", label: "All people" },
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
];

const GEO_OPTIONS: PrintOption<string>[] = NATION_CODES.map((n) => ({
  value: n.code,
  label: n.label,
}));

const GROWING_MEASURE_OPTIONS: PrintOption<GrowingMeasure>[] = [
  { value: "level", label: "Population" },
  { value: "yoy", label: "Change on previous year" },
  { value: "since-2011", label: "Change since 2011" },
  { value: "density", label: "People per sq km" },
];

const FUTURES_BUNDLE_OPTIONS: PrintOption<ProjectionBundle>[] = [
  { value: "principal", label: "Principal only" },
  { value: "fertility", label: "Fertility variants" },
  { value: "migration", label: "Migration variants" },
  { value: "population", label: "Population variants" },
  { value: "all", label: "All scenarios" },
];

const FUTURES_HORIZON_OPTIONS: PrintOption<string>[] = [
  { value: "2050", label: "To 2050" },
  { value: "2070", label: "To 2070" },
  { value: "2124", label: "To 2124" },
];

function asBundle(raw: string | null): ProjectionBundle {
  if (raw === "fertility" || raw === "migration" || raw === "population" || raw === "all" || raw === "principal") {
    return raw;
  }
  return "population";
}

function asHorizon(raw: string | null): number {
  const n = Number(raw);
  if (n === 2050 || n === 2070 || n === 2124) return n;
  return 2050;
}

function asView(raw: string | null): string {
  return VIEWS.some((v) => v.id === raw) ? (raw as string) : "changing";
}

function viewLabel(id: string): string {
  return VIEWS.find((v) => v.id === id)?.label ?? "Population";
}

function asGrowingMeasure(raw: string | null): GrowingMeasure {
  if (raw === "yoy" || raw === "since-2011" || raw === "level" || raw === "density") return raw;
  return "yoy";
}

function labelYear(iso: string): string {
  return iso.slice(0, 4);
}

export function PopulationCanvas({ pack }: { pack: PopulationPack }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [view, setView] = useState(() => asView(searchParams.get("view")));
  const [scope, setScope] = useState(() => searchParams.get("scope") ?? "uk");
  const [span, setSpan] = useState<ChangingSpan>(() => asChangingSpan(searchParams.get("span")));
  const [geo, setGeo] = useState(() => searchParams.get("geo") ?? "K02000001");
  const [sex, setSex] = useState(() => searchParams.get("sex") ?? "all");
  const [yearRaw, setYear] = useState(() => searchParams.get("year") ?? "");
  const [growingMeasure, setGrowingMeasure] = useState<GrowingMeasure>(() =>
    asGrowingMeasure(searchParams.get("measure")),
  );
  const [area, setArea] = useState(() => searchParams.get("area") ?? "");
  const [placeSearch, setPlaceSearch] = useState("");
  const [dataSeries, setDataSeries] = useState(() => searchParams.get("series") ?? "uk");
  const [futuresBundle, setFuturesBundle] = useState<ProjectionBundle>(() =>
    asBundle(searchParams.get("bundle")),
  );
  const [figRead, setFigRead] = useState(() => (searchParams.get("read") === "table" ? "table" : "map"));
  const [futuresHorizon, setFuturesHorizon] = useState(() =>
    String(asHorizon(searchParams.get("to"))),
  );

  const sync = useCallback(
    (next: {
      view?: string;
      scope?: string;
      span?: ChangingSpan;
      geo?: string;
      sex?: string;
      year?: string;
      measure?: GrowingMeasure;
      area?: string;
      series?: string;
      bundle?: ProjectionBundle;
      to?: string;
      read?: string;
    }) => {
      const v = next.view ?? view;
      const sc = next.scope ?? scope;
      const sp = next.span ?? span;
      const g = next.geo ?? geo;
      const sx = next.sex ?? sex;
      const yr = next.year ?? yearRaw;
      const m = next.measure ?? growingMeasure;
      const ar = next.area ?? area;
      const ser = next.series ?? dataSeries;
      const bun = next.bundle ?? futuresBundle;
      const to = next.to ?? futuresHorizon;
      const rd = next.read ?? figRead;
      const u = new URLSearchParams(window.location.search);
      u.set("domain", "population");
      u.set("view", v);
      // Drop legacy Changing "from" window — one Year scrubber only.
      u.delete("from");
      if (v === "changing") {
        u.set("scope", sc);
        if (sp === "long") u.set("span", "long");
        else u.delete("span");
        if (yr) u.set("year", yr);
        else u.delete("year");
        if (rd === "table") u.set("read", "table");
        else u.delete("read");
      } else {
        u.delete("scope");
        u.delete("span");
        if (v === "equation" && rd === "table") u.set("read", "table");
        else u.delete("read");
      }
      if (v === "shape") {
        u.set("geo", g);
        u.set("sex", sx);
        if (yr) u.set("year", yr);
        else u.delete("year");
      } else if (v === "equation" || v === "generations" || v === "futures") {
        u.set("geo", g);
        if (v === "equation" && yr) u.set("year", yr);
        else u.delete("year");
        u.delete("sex");
      } else {
        u.delete("geo");
        u.delete("sex");
        if (v !== "growing" && v !== "changing") u.delete("year");
      }
      if (v === "growing") {
        u.set("measure", m);
        if (yr) u.set("year", yr);
        else u.delete("year");
      } else {
        u.delete("measure");
      }
      if (v === "growing" || v === "changing") {
        if (ar) u.set("area", ar);
        else u.delete("area");
      } else {
        u.delete("area");
      }
      if (v === "futures") {
        u.set("bundle", bun);
        u.set("to", to);
      } else {
        u.delete("bundle");
        u.delete("to");
      }
      if (v === "data" && ser) u.set("series", ser);
      else u.delete("series");
      window.history.replaceState(null, "", `${pathname}?${u}`);
      if (next.view != null) setView(next.view);
      if (next.scope != null) setScope(next.scope);
      if (next.span != null) setSpan(next.span);
      if (next.geo != null) setGeo(next.geo);
      if (next.sex != null) setSex(next.sex);
      if (next.year != null) setYear(next.year);
      if (next.measure != null) setGrowingMeasure(next.measure);
      if (next.area != null) setArea(next.area);
      if (next.series != null) setDataSeries(next.series);
      if (next.bundle != null) setFuturesBundle(next.bundle);
      if (next.to != null) setFuturesHorizon(next.to);
      if (next.read != null) setFigRead(next.read === "table" ? "table" : "map");
    },
    [
      pathname,
      view,
      scope,
      span,
      geo,
      sex,
      yearRaw,
      growingMeasure,
      area,
      dataSeries,
      futuresBundle,
      futuresHorizon,
      figRead,
    ],
  );

  const ukPts = useMemo(() => annualPoints(pack.uk?.observations ?? []), [pack.uk]);
  const nationSeries: ChartSeries[] = useMemo(() => {
    const rows = pack.nations?.observations ?? [];
    return NATION_CODES.filter((n) => n.code !== "K02000001").map((n) => ({
      id: n.code,
      label: n.label,
      points: annualPoints(filterGeo(rows, n.code)),
    }));
  }, [pack.nations]);

  const ukSeries: ChartSeries[] = useMemo(
    () => [
      {
        id: "uk",
        label: "United Kingdom",
        points: ukPts,
      },
    ],
    [ukPts],
  );

  const longRunRows = useMemo(() => pack.longRun?.observations ?? [], [pack.longRun]);
  const longRunUkSeries: ChartSeries[] = useMemo(
    () => [
      {
        id: "uk-long",
        label: "United Kingdom",
        points: annualPoints(filterGeo(longRunRows, "K02000001")),
      },
    ],
    [longRunRows],
  );
  const longRunNationSeries: ChartSeries[] = useMemo(() => {
    return NATION_CODES.filter((n) => n.code !== "K02000001").map((n) => ({
      id: `long-${n.code}`,
      label: n.label,
      points: annualPoints(filterGeo(longRunRows, n.code)),
    }));
  }, [longRunRows]);

  const latestUk = latestRow(pack.uk?.observations ?? []);

  const focusPlace = useMemo(() => {
    if (!area || !pack.atlas) return null;
    return pack.atlas.places.find((p) => p.code === area) ?? null;
  }, [area, pack.atlas]);

  /** Local authorities only — atlas also holds counties / regions / GB that never map. */
  const localPlaces = useMemo(() => {
    const onMap = new Set(Object.keys(pack.figures?.areas ?? {}));
    return (pack.atlas?.places ?? []).filter(
      (p) => onMap.has(p.code) && isLocalAuthority(p.code, p.geography),
    );
  }, [pack.atlas, pack.figures]);

  const placeSuggestions = useMemo(() => {
    const q = placeSearch.trim().toLowerCase();
    if (q.length < 2) return [];
    return localPlaces
      .filter((p) => p.label.toLowerCase().includes(q) || p.code.toLowerCase() === q)
      .slice(0, 12)
      .map((p) => ({ value: p.code, label: p.label }));
  }, [localPlaces, placeSearch]);

  const placeSeries: ChartSeries[] = useMemo(() => {
    if (!focusPlace || !pack.atlas) return [];
    const points = pack.atlas.years
      .map((y) => {
        const v = focusPlace.population[String(y)];
        return v != null && Number.isFinite(v) ? { t: y, v } : null;
      })
      .filter((p): p is { t: number; v: number } => p != null);
    return points.length ? [{ id: focusPlace.code, label: focusPlace.label, points }] : [];
  }, [focusPlace, pack.atlas]);

  const ageRows = useMemo(() => {
    const rows = pack.ageStructure?.observations ?? [];
    return filterSex(filterGeo(rows, geo), sex);
  }, [pack.ageStructure, geo, sex]);

  const ageYears = useMemo(() => {
    const yrs = [
      ...new Set(usableObs(ageRows).map((r) => Number(r.period_start.slice(0, 4)))),
    ].sort((a, b) => a - b);
    return yrs;
  }, [ageRows]);

  const shapeYear = useMemo(() => {
    const n = Number(yearRaw);
    if (ageYears.includes(n)) return n;
    return ageYears[ageYears.length - 1] ?? 2025;
  }, [yearRaw, ageYears]);

  const bandBars = useMemo(() => {
    return AGE_BANDS.map((band) => {
      const row = usableObs(filterBand(ageRows, band)).find(
        (r) => Number(r.period_start.slice(0, 4)) === shapeYear,
      );
      return {
        id: band,
        label: BAND_LABELS[band],
        v: row?.value ?? 0,
        missing: row?.value == null,
      };
    }).filter((r) => !r.missing);
  }, [ageRows, shapeYear]);

  const bandSeries: ChartSeries[] = useMemo(() => {
    return AGE_BANDS.map((band) => ({
      id: band,
      label: BAND_LABELS[band],
      points: annualPoints(filterBand(ageRows, band)),
    }));
  }, [ageRows]);

  const bandTotal = bandBars.reduce((sum, r) => sum + r.v, 0);

  const componentRows = useMemo(() => {
    return filterGeo(pack.components?.observations ?? [], geo);
  }, [pack.components, geo]);

  const equationYears = useMemo(() => {
    return [
      ...new Set(usableObs(componentRows).map((r) => Number(r.period_start.slice(0, 4)))),
    ].sort((a, b) => a - b);
  }, [componentRows]);

  const equationYear = useMemo(() => {
    const n = Number(yearRaw);
    if (equationYears.includes(n)) return n;
    return equationYears[equationYears.length - 1] ?? 2025;
  }, [yearRaw, equationYears]);

  /** Film: every year's flows for this place (block size is fixed across years). */
  const equationFilm = useMemo(() => equationFlowsOf(componentRows), [componentRows]);

  const equationFlows = useMemo(() => {
    // Moves between the four nations cancel out for the UK (the published UK net is rounding, ~±30).
    const kinds = geo === "K02000001" ? EQUATION_FLOW_KINDS.filter((k) => k !== "internal_net") : EQUATION_FLOW_KINDS;
    return kinds.map((kind) => {
      const v = componentValue(componentRows, equationYear, kind);
      return {
        id: kind,
        label: COMPONENT_LABELS[kind],
        v: v ?? 0,
        missing: v == null,
      };
    }).filter((r) => !r.missing);
  }, [componentRows, equationYear, geo]);

  const equationSignedPeriods = useMemo(
    () =>
      equationFlows.map((r) => ({
        id: r.id,
        label: r.label,
        head: r.label,
        values: { flow: r.v },
        provisional: equationYear >= 2025,
      })),
    [equationFlows, equationYear],
  );

  const equationHistory: ChartSeries[] = useMemo(() => {
    return [
      {
        id: "natural_change",
        label: COMPONENT_LABELS.natural_change,
        points: annualPoints(filterKind(componentRows, "natural_change")),
      },
      {
        id: "international_net",
        label: COMPONENT_LABELS.international_net,
        points: annualPoints(filterKind(componentRows, "international_net")),
      },
    ];
  }, [componentRows]);

  const eqOpening = componentValue(componentRows, equationYear, "population_opening");
  const eqClosing = componentValue(componentRows, equationYear, "population_closing");
  const eqNatural = componentValue(componentRows, equationYear, "natural_change");
  const eqIntNet = componentValue(componentRows, equationYear, "international_net");

  const dependencyRows = useMemo(() => {
    return filterGeo(pack.dependency?.observations ?? [], geo);
  }, [pack.dependency, geo]);

  const dependencySeries: ChartSeries[] = useMemo(() => {
    const kinds: { id: string; label: string }[] = [
      { id: "young", label: "Young (0–15)" },
      { id: "old", label: "Old (65+)" },
      { id: "total", label: "Total dependency" },
    ];
    return kinds.map((k) => ({
      id: k.id,
      label: k.label,
      points: annualPoints(
        usableObs(dependencyRows).filter((r) => dimOf(r).category === k.id),
      ),
    }));
  }, [dependencyRows]);

  const depTotalLatest = useMemo(() => {
    const pts = dependencySeries.find((s0) => s0.id === "total")?.points ?? [];
    return pts.length ? pts[pts.length - 1]! : null;
  }, [dependencySeries]);

  const birthsDeathsSeries: ChartSeries[] = useMemo(() => {
    return [
      {
        id: "births",
        label: "Births",
        points: annualPoints(filterKind(componentRows, "births")),
      },
      {
        id: "deaths",
        label: "Deaths",
        points: annualPoints(filterKind(componentRows, "deaths")),
      },
    ];
  }, [componentRows]);

  /** Long TFR history is England, Wales and elsewhere only (not UK / not Scotland·NI). */
  const fertilityHistoryRows = useMemo(() => {
    return usableObs(pack.fertility?.observations ?? []).filter(
      (r) =>
        r.geography_label === "England, Wales and elsewhere" &&
        dimOf(r).category === "tfr",
    );
  }, [pack.fertility]);

  const fertilitySeries: ChartSeries[] = useMemo(
    () => [
      {
        id: "tfr",
        label: "Period fertility rate",
        points: annualPoints(fertilityHistoryRows),
      },
      // Replacement level: about 2.1 children per woman keeps a population the same size over time.
      {
        id: "replacement",
        label: "Replacement level",
        role: "reference" as const,
        points: annualPoints(fertilityHistoryRows).map((p) => ({ t: p.t, v: 2.1 })),
      },
    ],
    [fertilityHistoryRows],
  );

  const fertilityLatestPublished = useMemo(() => {
    const label =
      geo === "E92000001"
        ? "England"
        : geo === "W92000004"
          ? "Wales"
          : "England and Wales";
    const rows = usableObs(pack.fertility?.observations ?? []).filter(
      (r) => r.geography_label === label && dimOf(r).category === "tfr_published",
    );
    return latestRow(rows);
  }, [pack.fertility, geo]);

  const fertilityLatestHistory = latestRow(fertilityHistoryRows);

  const futuresGeo = NATION_CODES.some((n) => n.code === geo) ? geo : "K02000001";
  const futuresGeoLabel =
    NATION_CODES.find((n) => n.code === futuresGeo)?.label ?? "United Kingdom";
  const futuresIsUk = futuresGeo === "K02000001";
  const futuresRows = useMemo(() => {
    if (futuresIsUk) return pack.projections?.observations ?? [];
    return (pack.nationProjections?.observations ?? []).filter(
      (r) => r.geography_code === futuresGeo,
    );
  }, [futuresIsUk, pack.projections, pack.nationProjections, futuresGeo]);

  const projectionHorizon = asHorizon(futuresHorizon);
  const projectionSeries: ChartSeries[] = useMemo(() => {
    return PROJECTION_BUNDLES[futuresBundle].map((scenario) => ({
      id: scenario,
      label: PROJECTION_LABELS[scenario],
      points: pointsThroughYear(
        annualPoints(filterScenario(futuresRows, scenario)),
        projectionHorizon,
      ),
    }));
  }, [futuresRows, futuresBundle, projectionHorizon]);

  const principal2050 = useMemo(() => {
    const rows = filterScenario(futuresRows, "principal");
    return usableObs(rows).find((r) => r.period_start.startsWith("2050")) ?? null;
  }, [futuresRows]);

  const highPop2050 = useMemo(() => {
    const rows = filterScenario(futuresRows, "high_population");
    return usableObs(rows).find((r) => r.period_start.startsWith("2050")) ?? null;
  }, [futuresRows]);

  const lowPop2050 = useMemo(() => {
    const rows = filterScenario(futuresRows, "low_population");
    return usableObs(rows).find((r) => r.period_start.startsWith("2050")) ?? null;
  }, [futuresRows]);

  const densByPlace = useMemo(
    () => densityByPlace(pack.density?.observations ?? []),
    [pack.density],
  );
  const densYearList = useMemo(() => densityYears(densByPlace), [densByPlace]);
  const atlasYears = pack.atlas?.years ?? [];
  // Change measures need an earlier year: the first published year has nothing to compare with.
  const growingYearList =
    growingMeasure === "density"
      ? densYearList
      : growingMeasure === "level"
        ? atlasYears
        : atlasYears.slice(1);
  /** UK totals by year from the local authorities (they sum to the published UK figure). */
  const ukFromLocal = useMemo(() => {
    const out: Record<string, number> = {};
    for (const p of pack.atlas?.places ?? []) {
      if (!isLocalAuthority(p.code, p.geography)) continue;
      for (const [y, v] of Object.entries(p.population)) out[y] = (out[y] ?? 0) + v;
    }
    return out;
  }, [pack.atlas]);
  const growingYear = useMemo(() => {
    const n = Number(yearRaw);
    if (growingYearList.includes(n)) return n;
    return growingYearList[growingYearList.length - 1] ?? 2025;
  }, [yearRaw, growingYearList]);

  const areas = useMemo(
    () =>
      pack.atlas ? atlasAreas(pack.atlas, growingYear, growingMeasure, densByPlace) : [],
    [pack.atlas, growingYear, growingMeasure, densByPlace],
  );
  const ranked = useMemo(
    () =>
      pack.atlas ? atlasRankRows(pack.atlas, growingYear, growingMeasure, densByPlace) : [],
    [pack.atlas, growingYear, growingMeasure, densByPlace],
  );
  const geometry = pack.geometry;
  const selectedPlace = pack.atlas?.places.find((p) => p.code === area) ?? null;
  const selectedRank = selectedPlace ? ranked.findIndex((r) => r.id === selectedPlace.code) + 1 : 0;
  const selectedValue = selectedPlace
    ? growingValue(
        selectedPlace.population,
        growingYear,
        growingMeasure,
        densByPlace[selectedPlace.code],
      )
    : null;

  const atlasMeasureId =
    growingMeasure === "density"
      ? "population-density"
      : growingMeasure === "level"
        ? "population"
        : growingMeasure === "yoy"
          ? "population-change-yoy"
          : "population-change-since";
  const growingFormat = (v: number) =>
    growingMeasure === "density"
      ? fmtDensity(v)
      : growingMeasure === "level"
        ? fmtPeople(v)
        : fmtChangePct(v);
  const growingFormatCompact = useCallback(
    (v: number) =>
      growingMeasure === "density"
        ? fmtDensity(v)
        : growingMeasure === "level"
          ? fmtPeopleCompact(v)
          : fmtChangePct(v),
    [growingMeasure],
  );

  // Strip inputs. Strips keep provisional years (charts drop them) and say so with prov().
  const ukAll = annualPointsAll(pack.uk?.observations ?? []);
  const ukLast = ukAll[ukAll.length - 1];
  const ukPrev = ukAll[ukAll.length - 2];
  const ukFirst = ukAll[0];
  const shapeProv = isProvisionalYear(ageRows, shapeYear);
  const eqProv = isProvisionalYear(componentRows, equationYear);
  const birthsLast = birthsDeathsSeries.find((s0) => s0.id === "births")?.points.at(-1);
  const depYear = depTotalLatest ? Math.floor(depTotalLatest.t) : null;
  const tfrYearOf = (r: { period_start: string } | null) => (r ? r.period_start.slice(0, 4) : "");

  const figures: ExplorerFigure[] = useMemo(() => {
    if (view === "shape") {
      const geoLabel = NATION_CODES.find((n) => n.code === geo)?.label ?? "United Kingdom";
      const share65 = bandTotal > 0 ? bandBars.find((b) => b.id === "65+") : null;
      const share0 = bandTotal > 0 ? bandBars.find((b) => b.id === "0-15") : null;
      return [
        {
          label: `${geoLabel} – mid-${shapeYear}${prov(shapeProv)}`,
          value: bandTotal > 0 ? fmtPeopleCompact(bandTotal) : "—",
          note: "people",
        },
        {
          label: "Aged 65 and over",
          value:
            share65 && bandTotal > 0
              ? `${((share65.v / bandTotal) * 100).toFixed(1)}%`
              : "—",
          note: "of population",
        },
        {
          label: "Aged 0 to 15",
          value:
            share0 && bandTotal > 0
              ? `${((share0.v / bandTotal) * 100).toFixed(1)}%`
              : "—",
          note: "of population",
        },
      ];
    }
    if (view === "growing") {
      const top = ranked[0];
      const measureNote =
        growingMeasure === "density"
          ? "people per sq km"
          : growingMeasure === "yoy"
            ? "on previous year"
            : growingMeasure === "since-2011"
              ? "since 2011"
              : "people";
      // First figure: the UK reading for the chosen year and measure — summed from the local
      // authorities (the pack's own UK row is mid-2024 only); density is ONS's UK figure.
      const ukValue = growingValue(ukFromLocal, growingYear, growingMeasure, densByPlace.K02000001);
      return [
        {
          label: `United Kingdom – mid-${growingYear}`,
          value:
            ukValue == null
              ? "—"
              : growingMeasure === "density"
                ? Math.round(ukValue).toLocaleString("en-GB")
                : growingMeasure === "level"
                  ? fmtPeopleCompact(ukValue)
                  : fmtChangePct(ukValue),
          note: measureNote,
        },
        {
          label:
            growingMeasure === "density"
              ? "Highest density"
              : growingMeasure === "level"
                ? "Largest population"
                : "Fastest rise",
          value: top ? top.label : "—",
          note: top ? growingFormatCompact(top.v) : "—",
        },
        {
          label: "Authorities",
          value: ranked.length ? String(ranked.length) : "—",
          note: "with a reading",
        },
      ];
    }
    if (view === "equation") {
      const geoLabel = NATION_CODES.find((n) => n.code === geo)?.label ?? "United Kingdom";
      return [
        {
          label: `${geoLabel} – mid-${equationYear}${prov(eqProv)}`,
          value: eqClosing != null ? fmtPeopleCompact(eqClosing) : "—",
          note: "population",
        },
        {
          label: "Births minus deaths",
          value: eqNatural != null ? fmtPeopleSigned(eqNatural) : "—",
          note: `year to mid-${equationYear}`,
        },
        {
          label: "Arrivals minus departures",
          value: eqIntNet != null ? fmtPeopleSigned(eqIntNet) : "—",
          note: `abroad – year to mid-${equationYear}`,
        },
      ];
    }
    if (view === "generations") {
      const geoLabel = NATION_CODES.find((n) => n.code === geo)?.label ?? "United Kingdom";
      const tfrRow = fertilityLatestPublished ?? fertilityLatestHistory;
      const tfrPlace =
        fertilityLatestPublished?.geography_label ?? "England, Wales and elsewhere";
      return [
        {
          label: `Fertility – ${tfrPlace} – ${tfrYearOf(tfrRow)}`,
          value: tfrRow?.value != null ? tfrRow.value.toFixed(2) : "—",
          note: "children per woman",
        },
        {
          label: `Dependants – ${geoLabel} – mid-${depYear ?? ""}`,
          value: depTotalLatest ? depTotalLatest.v.toFixed(2) : "—",
          note: "per person aged 16 to 64",
        },
        {
          label: `Births – ${geoLabel}`,
          value: birthsLast ? fmtPeopleCompact(birthsLast.v) : "—",
          note: birthsLast ? `year to mid-${Math.floor(birthsLast.t)}` : "—",
        },
      ];
    }
    if (view === "futures") {
      return [
        {
          label: `${futuresGeoLabel} – mid-2050`,
          value: principal2050?.value != null ? fmtPeopleCompact(principal2050.value) : "—",
          note: "principal",
        },
        {
          label: "High population – 2050",
          value: highPop2050?.value != null ? fmtPeopleCompact(highPop2050.value) : "—",
          note: "variant",
        },
        {
          label: "Low population – 2050",
          value: lowPop2050?.value != null ? fmtPeopleCompact(lowPop2050.value) : "—",
          note: "variant",
        },
      ];
    }
    // One series, one end year: the latest UK estimate (provisional when it is), its change on the
    // year before and since the first year.
    const y = ukLast ? Math.floor(ukLast.t) : null;
    const pct = (a?: { v: number }, b?: { v: number }) => (a && b && b.v ? ((a.v - b.v) / b.v) * 100 : null);
    const onYear = pct(ukLast, ukPrev);
    const sinceFirst = pct(ukLast, ukFirst);
    return [
      {
        label: y ? `United Kingdom – mid-${y}${prov(ukLast?.provisional)}` : "United Kingdom",
        value: ukLast ? fmtPeopleCompact(ukLast.v) : "—",
        note: "people",
      },
      {
        label: "On previous year",
        value: onYear != null ? fmtChangePct(onYear) : "—",
        note: y ? `mid-${y - 1} to mid-${y}` : "—",
      },
      {
        label: ukFirst ? `Since mid-${Math.floor(ukFirst.t)}` : "Since start",
        value: sinceFirst != null ? fmtChangePct(sinceFirst) : "—",
        note: y ? `to mid-${y}` : "—",
      },
    ];
  }, [
    view,
    ukLast,
    ukPrev,
    ukFirst,
    shapeProv,
    eqProv,
    birthsLast,
    depYear,
    ukFromLocal,
    densByPlace,
    geo,
    shapeYear,
    bandBars,
    bandTotal,
    ranked,
    growingYear,
    growingMeasure,
    growingFormatCompact,
    equationYear,
    eqClosing,
    eqNatural,
    eqIntNet,
    depTotalLatest,
    fertilityLatestPublished,
    fertilityLatestHistory,
    principal2050,
    highPop2050,
    lowPop2050,
    futuresGeoLabel,
  ]);

  const scrubYears = useMemo(() => {
    if (view === "growing") return growingYearList;
    if (view === "equation") return equationYears;
    if (view === "shape") return ageYears;
    return [] as number[];
  }, [view, growingYearList, equationYears, ageYears]);

  const scrubYear =
    view === "growing" ? growingYear : view === "equation" ? equationYear : shapeYear;

  const dataSeriesOptions: PrintOption<string>[] = [
    { value: "uk", label: "UK population" },
    { value: "nations", label: "Nations" },
    { value: "long-run", label: "Long-run mid-year (1838–2025)" },
    { value: "age", label: "Age structure" },
    { value: "components", label: "Components of change" },
    { value: "fertility", label: "Fertility rate" },
    { value: "projections", label: "Population projections (UK)" },
    { value: "nation-projections", label: "Population projections (nations)" },
    { value: "density", label: "Population density" },
  ];

  let controls: ReactNode = null;
  if (view === "changing") {
    const atlasYears = pack.atlas?.years ?? [];
    const tableYear = atlasYears.includes(Number(yearRaw))
      ? Number(yearRaw)
      : (atlasYears[atlasYears.length - 1] ?? 2025);
    controls = (
      <ControlRow>
        <MenuControl
          label="Show"
          value={scope}
          options={SCOPE_OPTIONS}
          onChange={(v) => sync({ scope: v })}
        />
        <MenuControl
          label="Span"
          value={span}
          options={SPAN_OPTIONS}
          onChange={(v) => sync({ span: v as ChangingSpan })}
        />
        {pack.figures && pack.atlas && (
          <MenuControl
            label="View"
            value={figRead}
            options={[
              { value: "map", label: "Map" },
              { value: "table", label: "Table" },
            ]}
            onChange={(v) => sync({ read: v })}
          />
        )}
        {localPlaces.length > 0 && (
          <SearchControl
            label="Find a place"
            value={placeSearch}
            placeholder={focusPlace ? focusPlace.label : "Type a local authority"}
            suggestions={placeSuggestions}
            onChange={setPlaceSearch}
            onPick={(opt) => {
              setPlaceSearch("");
              sync({ area: opt.value });
            }}
          />
        )}
        {/* One Year scrubber only (table snapshot). Map keeps its own year timeline. */}
        {figRead === "table" && atlasYears.length > 0 && (
          <YearSliderControl
            label="Year"
            years={atlasYears}
            value={tableYear}
            onChange={(y) => sync({ year: String(y) })}
          />
        )}
        <ResetButton
          onClick={() => {
            setPlaceSearch("");
            sync({ view: "changing", scope: "uk", span: "recent", year: "", read: "map", area: "" });
          }}
        />
      </ControlRow>
    );
  } else if (view === "shape") {
    controls = (
      <ControlRow>
        <MenuControl label="Place" value={geo} options={GEO_OPTIONS} onChange={(v) => sync({ geo: v })} />
        <MenuControl label="Sex" value={sex} options={SEX_OPTIONS} onChange={(v) => sync({ sex: v })} />
        {scrubYears.length > 0 && (
          <YearSliderControl
            label="Year"
            years={scrubYears}
            value={scrubYear}
            onChange={(y) => sync({ year: String(y) })}
          />
        )}
        <ResetButton onClick={() => sync({ view: "shape", geo: "K02000001", sex: "all", year: "" })} />
      </ControlRow>
    );
  } else if (view === "equation") {
    controls = (
      <ControlRow>
        <MenuControl label="Place" value={geo} options={GEO_OPTIONS} onChange={(v) => sync({ geo: v })} />
        <ChartTableControl
          value={figRead === "table" ? "table" : "chart"}
          onChange={(v) => sync({ read: v === "table" ? "table" : "map" })}
        />
        {figRead !== "table" && scrubYears.length > 0 && (
          <YearSliderControl
            label="Year"
            years={scrubYears}
            value={scrubYear}
            onChange={(y) => sync({ year: String(y) })}
          />
        )}
        <ResetButton
          onClick={() => sync({ view: "equation", geo: "K02000001", year: "", read: "map" })}
        />
      </ControlRow>
    );
  } else if (view === "generations") {
    controls = (
      <ControlRow>
        <MenuControl label="Place" value={geo} options={GEO_OPTIONS} onChange={(v) => sync({ geo: v })} />
        <ResetButton onClick={() => sync({ view: "generations", geo: "K02000001" })} />
      </ControlRow>
    );
  } else if (view === "futures") {
    controls = (
      <ControlRow>
        <MenuControl
          label="Place"
          value={futuresGeo}
          options={GEO_OPTIONS}
          onChange={(v) => sync({ geo: v })}
        />
        <MenuControl
          label="Scenarios"
          value={futuresBundle}
          options={FUTURES_BUNDLE_OPTIONS}
          onChange={(v) => sync({ bundle: v as ProjectionBundle })}
        />
        <MenuControl
          label="Horizon"
          value={futuresHorizon}
          options={FUTURES_HORIZON_OPTIONS}
          onChange={(v) => sync({ to: v })}
        />
        <ResetButton
          onClick={() =>
            sync({ view: "futures", geo: "K02000001", bundle: "population", to: "2050" })
          }
        />
      </ControlRow>
    );
  } else if (view === "growing") {
    controls = (
      <ControlRow>
        <MenuControl
          label="Measure"
          value={growingMeasure}
          options={GROWING_MEASURE_OPTIONS}
          onChange={(v) => sync({ measure: v as GrowingMeasure })}
        />
        {scrubYears.length > 0 && (
          <YearSliderControl
            label="Year"
            years={scrubYears}
            value={scrubYear}
            onChange={(y) => sync({ year: String(y) })}
          />
        )}
        <ResetButton onClick={() => sync({ view: "growing", measure: "yoy", year: "", area: "" })} />
      </ControlRow>
    );
  } else if (view === "data") {
    controls = (
      <ControlRow>
        <MenuControl
          label="Series"
          value={dataSeries}
          options={dataSeriesOptions}
          onChange={(v) => sync({ series: v })}
        />
      </ControlRow>
    );
  }

  const footChanging = {
    definition:
      span === "long"
        ? "Long-run mid-year usually resident population from the ONS historical estimates workbook. Counts people living in each place on 30 June – not census-day counts."
        : "Mid-year usually resident population. Counts people living in the UK on 30 June each year.",
    method: [
      span === "long"
        ? "The long view uses ONS historical estimates from 1838. Before 1871 the UK figures are published once a decade, and the gaps are left as gaps."
        : "The UK line uses ONS’s UK estimate; the four nations use ONS’s country estimates.",
      latestUk?.observation_status === "provisional"
        ? `The latest estimate (mid-${labelYear(latestUk.period_start)}) is provisional. The figures above include it and say so; the charts stop at the last final year.`
        : "All points shown are final estimates.",
      "Map: one figure for every 10,000 people in each local authority (ONS estimates by local authority, December 2025 council boundaries), rounded to the nearest whole figure. Figures are spread evenly inside each area – where a figure stands is not where people live.",
      "Barnsley and Sheffield changed boundaries in 2025 and have no estimate on the new boundaries yet, so they are hatched on the map, not empty.",
    ],
    source: formatSource(
      span === "long" ? PEOPLE_SOURCE.longRun : scope === "nations" ? PEOPLE_SOURCE.nations : PEOPLE_SOURCE.ukPopulation,
      scope === "nations" ? "England, Wales, Scotland, Northern Ireland" : "United Kingdom",
      latestUk ? `to mid-${labelYear(latestUk.period_start)}` : null,
    ),
    dataHref: span === "long" ? "/data#population-estimate-long-run" : "/data#uk-population-estimate",
    terms: peopleTerms("population", "changing"),
  };

  const footShape = {
    definition:
      "How many people are children (0 to 15), of working age (16 to 64) and older (65 and over), for all people or by sex.",
    method: [
      "Each band adds up ONS’s single-year-of-age estimates for every local authority, so a UK band can differ from ONS’s UK total by a few tens of people.",
      shapeProv
        ? `Mid-${shapeYear} is provisional. The bars and figures for that year say so; the chart over time stops at the last final year.`
        : "All years shown are final estimates.",
    ],
    source: formatSource(PEOPLE_SOURCE.ageStructure, NATION_CODES.find((n) => n.code === geo)?.label, `Mid-${shapeYear}`),
    dataHref: "/data#population-age-structure",
    terms: peopleTerms("population", "shape"),
  };

  const footGrowing =
    growingMeasure === "density"
      ? {
          definition:
            "People per square kilometre: ONS’s population for each local authority divided by its land area, not counting lakes and rivers.",
          method: [
            "These are ONS’s published densities, not calculated from the map’s shapes.",
            "Barnsley and Sheffield changed boundaries in 2025. ONS still publishes them on the old boundaries, so they are listed but not shaded on the map – missing, not zero.",
          ],
          source: formatSource(PEOPLE_SOURCE.density, "Local authorities – UK", `Mid-${growingYear}`),
          dataHref: "/data#population-density",
          terms: peopleTerms("population", "density"),
        }
      : {
          definition:
            "Each local authority’s mid-year population, or its change as a percentage of an earlier year’s estimate.",
          method: [
            "The UK figure above is the sum of all 361 local authorities, which matches ONS’s UK total.",
            "Barnsley and Sheffield changed boundaries in 2025. ONS still publishes them on the old boundaries, so they are listed but not shaded on the map – missing, not zero.",
          ],
          source: formatSource(PEOPLE_SOURCE.subnational, "Local authorities – UK", `Mid-${growingYear}`),
          dataHref: "/data#subnational-population-estimate",
          terms: peopleTerms("population", "growing"),
        };

  let body: ReactNode;
  let foot = footChanging;

  if (view === "changing") {
    foot = footChanging;
    const nationalRecent = scope === "nations" ? nationSeries : ukSeries;
    const nationalLong = scope === "nations" ? longRunNationSeries : longRunUkSeries;
    const nationalSeries = span === "long" ? nationalLong : nationalRecent;
    // LA focus always uses the atlas window (no long-run LA pin).
    const series = placeSeries.length > 0 ? placeSeries : nationalSeries;
    const has = series.some((s0) => s0.points.length > 0) || Boolean(pack.atlas);
    const figYears = pack.atlas?.years ?? [];
    const figYear = figYears.includes(Number(yearRaw)) ? Number(yearRaw) : (figYears[figYears.length - 1] ?? 0);
    const chartPlace = focusPlace?.label ?? (scope === "nations" ? "four nations" : "United Kingdom");
    const chartTitle =
      placeSeries.length > 0
        ? `Mid-year population – ${chartPlace} – persons`
        : span === "long"
          ? `Long-run mid-year population – ${chartPlace} – persons`
          : `Mid-year population – ${chartPlace} – persons`;
    body = has ? (
      <div className={s.stack}>
        {pack.figures && pack.atlas && figYears.length > 0 && (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>Where people live – local authorities – {figYear}</h3>
            {figRead === "table" ? (
              <PopulationFigureTable
                figures={pack.figures}
                atlas={pack.atlas}
                year={figYear}
                selected={area}
                onSelect={(code) => sync({ area: code ?? "" })}
              />
            ) : (
              <PopulationFigureMap
                figures={pack.figures}
                atlas={pack.atlas}
                year={figYear}
                onYear={(y) => sync({ year: String(y) })}
                selected={area}
                onSelect={(code) => sync({ area: code ?? "" })}
                label={`Where people live – local authorities – mid-${figYear}`}
              />
            )}
          </section>
        )}
        <section className={s.panel}>
          <h3 className={t.stageTitle}>{chartTitle}</h3>
          {series.some((s0) => s0.points.length > 0) ? (
            <TimeChart
              key={`changing-pop-${area || scope}-${span}`}
              series={series}
              cadence="annual"
              format={fmtPeopleCompact}
              showTable={false}
              label={`${chartTitle} over time`}
            />
          ) : (
            <EmptyStage label="Not available">
              {focusPlace
                ? `No mid-year series for ${focusPlace.label} in this atlas yet.`
                : span === "long"
                  ? "Long-run population series are not loaded from the cloud yet."
                  : "UK and nation population series are not loaded from the cloud yet."}
            </EmptyStage>
          )}
        </section>
      </div>
    ) : (
      <EmptyStage label="Not available">
        UK and nation population series are not loaded from the cloud yet.
      </EmptyStage>
    );
  } else if (view === "shape") {
    foot = footShape;
    body =
      bandBars.length > 0 ? (
        <div className={s.stack}>
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Age bands – {NATION_CODES.find((n) => n.code === geo)?.label} – mid-{shapeYear}{prov(shapeProv)} – persons
            </h3>
            <RankBars
              label="Population by broad age band"
              rows={bandBars}
              format={fmtPeople}
            />
          </section>
          <section className={s.panel}>
            <h3 className={t.stageTitle}>Age bands over time – persons</h3>
            <TimeChart
              series={bandSeries}
              cadence="annual"
              format={fmtPeopleCompact}
              showTable={false}
              label="Age band population over time"
            />
          </section>
        </div>
      ) : (
        <EmptyStage label="Not available">
          Age-structure observations are not loaded for this place and sex.
        </EmptyStage>
      );
  } else if (view === "equation") {
    const geoLabel = NATION_CODES.find((n) => n.code === geo)?.label ?? "United Kingdom";
    foot = {
      definition:
        "How the population changed over a year to mid-year: people born, people who died, people who arrived from abroad or left, and (for each nation) people who moved to or from the rest of the UK.",
      method: [
        "Each year runs from one 30 June to the next, so totals differ from calendar-year birth and death registrations.",
        eqOpening != null && eqClosing != null
          ? `Mid-${equationYear - 1}: ${fmtPeople(eqOpening)} → mid-${equationYear}: ${fmtPeople(eqClosing)}${eqProv ? " (provisional)" : ""}.`
          : "The starting and ending populations are published alongside the flows.",
        "ONS also publishes a small ‘other change’ (for example armed forces moving in or out); it is in the table. Nothing is estimated to make the sums add up. Moves between the four nations cancel out for the UK, so the UK view leaves them out.",
        "Film: one figure for every 10,000 people, each flow rounded to whole figures, so figure counts can differ from the published totals by a few figures. The block of people already living here is an illustration, not to scale – the same size for every year of a place.",
      ],
      source: formatSource(
        PEOPLE_SOURCE.components,
        geoLabel,
        `Year to mid-${equationYear}`,
      ),
      dataHref: "/data#population-components-of-change",
      terms: peopleTerms("population", "equation"),
    };
    const tableRows = [...equationFilm].reverse();
    const nationMoves = geo !== "K02000001";
    body =
      figRead === "table" && tableRows.length > 0 ? (
        <div className={t.tableGroup}>
          <p className={t.stageTitle}>Components of change – {geoLabel} – years to mid-year – persons</p>
          <div className={t.tableWrap}>
            <table className={t.table}>
              <thead>
                <tr>
                  <th scope="col">Year to mid</th>
                  <th scope="col">Opening</th>
                  <th scope="col">Born</th>
                  <th scope="col">Died</th>
                  <th scope="col">Arrived from abroad</th>
                  <th scope="col">Left for abroad</th>
                  {nationMoves && <th scope="col">Moved in – rest of the UK</th>}
                  {nationMoves && <th scope="col">Moved out – rest of the UK</th>}
                  <th scope="col">Other change</th>
                  <th scope="col">Closing</th>
                  <th scope="col">Change</th>
                </tr>
              </thead>
              <tbody>
                {tableRows.map((r) => (
                  <tr key={r.year}>
                    <th scope="row">
                      {r.year}
                      {isProvisionalYear(componentRows, r.year) ? " – provisional" : ""}
                    </th>
                    <td>{fmtPeople(r.opening)}</td>
                    <td>{fmtPeople(r.births)}</td>
                    <td>{fmtPeople(r.deaths)}</td>
                    <td>{fmtPeople(r.intIn)}</td>
                    <td>{fmtPeople(r.intOut)}</td>
                    {nationMoves && <td>{fmtPeople(r.ukIn)}</td>}
                    {nationMoves && <td>{fmtPeople(r.ukOut)}</td>}
                    <td>{fmtPeople(r.other)}</td>
                    <td>{fmtPeople(r.closing)}</td>
                    <td>{`${r.closing - r.opening >= 0 ? "+" : "−"}${fmtPeople(Math.abs(r.closing - r.opening))}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : equationSignedPeriods.length > 0 ? (
        <div className={s.stack}>
          {(() => {
            const film = equationFilm.find((x) => x.year === equationYear);
            return film ? (
              <section className={s.panel}>
                <h3 className={t.stageTitle}>
                  The population equation – {geoLabel} – year to mid-{equationYear}{prov(eqProv)}
                </h3>
                <EquationFilm
                  flows={film}
                  all={equationFilm}
                  place={geo}
                  label={geoLabel}
                  years={equationFilm.map((x) => x.year)}
                  onYear={(y) => sync({ year: String(y) })}
                />
              </section>
            ) : null;
          })()}
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Contributors to change – {geoLabel} – year to mid-{equationYear} – persons
            </h3>
            <SignedColumns
              label={`Population change components, year to mid-${equationYear}`}
              series={[{ id: "flow", label: "Contribution", print: "solid" }]}
              periods={equationSignedPeriods}
              format={fmtPeople}
              posLabel="Adds people"
              negLabel="Removes people"
            />
          </section>
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Natural change and net international migration – {geoLabel} – persons
            </h3>
            <TimeChart
              series={equationHistory}
              cadence="annual"
              format={fmtPeopleCompact}
              showTable={false}
              zero
              label={`Natural change and net international migration – ${geoLabel}`}
            />
          </section>
        </div>
      ) : (
        <EmptyStage label="Not available">
          Components of change are not loaded for this place yet.
        </EmptyStage>
      );
  } else if (view === "generations") {
    const geoLabel = NATION_CODES.find((n) => n.code === geo)?.label ?? "United Kingdom";
    foot = {
      definition:
        "How many children women would have at this year’s birth rates, how many children and older people there are for each person of working age, and births against deaths.",
      method: [
        "The fertility rate covers England and Wales from birth registrations: the average number of children a woman would have if this year’s rates held all her life. It is not a UK figure – Scotland and Northern Ireland publish their own.",
        "Replacement level is the fertility rate at which each generation replaces itself – about 2.1 children per woman. It is a fixed dashed line for reference, not a published series.",
        "Dependants per working-age person is a British Exchange calculation from ONS’s age estimates: (children 0–15 + people 65 and over) ÷ people aged 16 to 64.",
        "Births and deaths come from ONS’s mid-year population estimates (years to 30 June), not calendar-year registrations. The provisional mid-2025 year is not drawn.",
      ],
      source: formatSource(PEOPLE_SOURCE.fertility, "England and Wales", fertilityLatestHistory ? `1938 to ${fertilityLatestHistory.period_start.slice(0, 4)}` : null),
      dataHref: "/data#total-fertility-rate-england-wales",
      terms: peopleTerms("population", "generations"),
    };
    const hasTfr = fertilitySeries.some((s0) => s0.points.length > 0);
    const hasDep = dependencySeries.some((s0) => s0.points.length > 0);
    const hasVital = birthsDeathsSeries.some((s0) => s0.points.length > 0);
    body =
      hasTfr || hasDep || hasVital ? (
        <div className={s.stack}>
          {hasTfr ? (
            <section className={s.panel}>
              <h3 className={t.stageTitle}>
                Period fertility rate – England, Wales and elsewhere – children per woman
              </h3>
              <TimeChart
                series={fertilitySeries}
                cadence="annual"
                format={(v) => v.toFixed(2)}
                showTable={false}
                label="Period fertility rate – England and Wales"
              />
            </section>
          ) : null}
          {hasDep ? (
            <section className={s.panel}>
              <h3 className={t.stageTitle}>
                Age dependency – {geoLabel} – dependants per working-age person
              </h3>
              <TimeChart
                series={dependencySeries}
                cadence="annual"
                format={(v) => v.toFixed(2)}
                showTable={false}
                label={`Age dependency – ${geoLabel}`}
              />
            </section>
          ) : null}
          {hasVital ? (
            <section className={s.panel}>
              <h3 className={t.stageTitle}>
                Births and deaths – {geoLabel} – persons (year to mid-year)
              </h3>
              <TimeChart
                series={birthsDeathsSeries}
                cadence="annual"
                format={fmtPeopleCompact}
                showTable={false}
                label={`Births and deaths – ${geoLabel}`}
              />
            </section>
          ) : null}
        </div>
      ) : (
        <EmptyStage label="Not available">
          Fertility, dependency and mid-year births/deaths are not loaded yet.
        </EmptyStage>
      );
  } else if (view === "growing") {
    foot = footGrowing;
    const growingReady =
      growingMeasure === "density"
        ? Boolean(pack.density && pack.atlas && ranked.length > 0)
        : Boolean(pack.atlas && ranked.length > 0);
    body = growingReady ? (
      <GrowingBody
        geometry={geometry}
        areas={areas}
        ranked={ranked}
        year={growingYear}
        measure={growingMeasure}
        measureId={atlasMeasureId}
        area={area}
        onArea={(code) => sync({ area: code ?? "" })}
        selectedPlace={selectedPlace}
        selectedRank={selectedRank}
        selectedValue={selectedValue}
        format={growingFormat}
        formatCompact={growingFormatCompact}
      />
    ) : (
      <EmptyStage label="Not available">
        {growingMeasure === "density"
          ? "Population density is not loaded from the cloud yet."
          : "The local-authority population pack is not loaded from cloud storage yet."}
      </EmptyStage>
    );
  } else if (view === "futures") {
    foot = {
      definition:
        "Conditional national population projections: what the usually resident population could look like if fertility, mortality and migration assumptions hold.",
      method: [
        futuresIsUk
          ? "ONS’s 2024-based projections for the UK, starting from mid-2024."
          : `ONS’s 2024-based projections for ${futuresGeoLabel}, starting from mid-2024.`,
        "These are scenarios, not forecasts – they show what happens if assumptions about births, deaths and migration hold, and say nothing about policy, wars or economic shocks. Uncertainty grows the further ahead they look.",
        "Measured estimates are on the Population tab; this tab never joins them to the projections as one line.",
        "ONS projects the UK and each nation separately; the UK figure is never made by adding the nations up.",
      ],
      source: formatSource(
        futuresIsUk ? PEOPLE_SOURCE.projections : PEOPLE_SOURCE.nationProjections,
        futuresGeoLabel,
        `2024-based – to mid-${projectionHorizon}`,
      ),
      dataHref: futuresIsUk
        ? "/data#national-population-projections"
        : "/data#population-projections-by-uk-nation",
      terms: peopleTerms("population", "futures"),
    };
    body =
      projectionSeries.some((s0) => s0.points.length > 0) ? (
        <div className={s.stack}>
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Projected population – {futuresGeoLabel} – persons – to mid-{projectionHorizon}
            </h3>
            <TimeChart
              series={projectionSeries}
              cadence="annual"
              format={fmtPeopleCompact}
              showTable={false}
              label={`Projected population – ${futuresGeoLabel}`}
            />
          </section>
        </div>
      ) : (
        <EmptyStage label="Not available">
          {futuresIsUk
            ? "National population projections are not loaded from the cloud yet."
            : "Nation population projections are not loaded from the cloud yet."}
        </EmptyStage>
      );
  } else {
    // Notes and link follow the table chosen in Series.
    const dataFoot: Record<string, { source: string; href: string }> = {
      uk: { source: PEOPLE_SOURCE.ukPopulation, href: "uk-population-estimate" },
      nations: { source: PEOPLE_SOURCE.nations, href: "population-by-uk-nation" },
      "long-run": { source: PEOPLE_SOURCE.longRun, href: "population-estimate-long-run" },
      age: { source: PEOPLE_SOURCE.ageStructure, href: "population-age-structure" },
      components: { source: PEOPLE_SOURCE.components, href: "population-components-of-change" },
      fertility: { source: PEOPLE_SOURCE.fertility, href: "total-fertility-rate-england-wales" },
      projections: { source: PEOPLE_SOURCE.projections, href: "national-population-projections" },
      "nation-projections": { source: PEOPLE_SOURCE.nationProjections, href: "population-projections-by-uk-nation" },
      density: { source: PEOPLE_SOURCE.density, href: "population-density" },
    };
    const df = dataFoot[dataSeries] ?? dataFoot.uk!;
    foot = {
      definition: "The published numbers behind the charts on this page, one table per series.",
      method: [
        "Tables with a Status column mark provisional rows. Local-authority figures for every year are in the full download on the data page.",
      ],
      source: formatSource(df.source),
      dataHref: `/data#${df.href}`,
      terms: peopleTerms("population", "data"),
    };
    body = <PopulationData pack={pack} series={dataSeries} />;
  }

  return (
    <>
      <ExplorerHead views={VIEWS} view={view} onView={(id) => sync({ view: id })} />
      <FigureStrip figures={figures} />
      {controls}
      <Stage
        title={viewLabel(view)}
        meta="People – Population"
        foot={
          <FigureRecord
            definition={foot.definition}
            method={foot.method}
            source={foot.source}
            terms={foot.terms}
            dataHref={foot.dataHref}
          />
        }
      >
        {body}
      </Stage>
    </>
  );
}

function GrowingBody({
  geometry,
  areas,
  ranked,
  year,
  measure,
  measureId,
  area,
  onArea,
  selectedPlace,
  selectedRank,
  selectedValue,
  format,
  formatCompact,
}: {
  geometry: PopulationPack["geometry"];
  areas: ReturnType<typeof atlasAreas>;
  ranked: ReturnType<typeof atlasRankRows>;
  year: number;
  measure: GrowingMeasure;
  measureId: string;
  area: string;
  onArea: (code: string | null) => void;
  selectedPlace: PopulationPack["atlas"] extends infer A
    ? A extends { places: (infer P)[] }
      ? P | null
      : null
    : null;
  selectedRank: number;
  selectedValue: number | null;
  format: (v: number) => string;
  formatCompact: (v: number) => string;
}) {
  const measureLabel =
    measure === "density"
      ? "People per sq km"
      : measure === "level"
        ? "Population"
        : measure === "yoy"
          ? "Change on previous year"
          : "Change since 2011";
  const top = ranked.slice(0, 12);
  const legendMeasure = measureId;

  // Map-first (Generation / Wages): full-width choropleth, In focus under the map —
  // never the Housing insecurity two-column map + side readout.
  return (
    <div className={s.stack}>
      <section className={s.panel}>
        <h3 className={t.stageTitle}>
          Local authorities – {measureLabel.toLowerCase()} – mid-{year}
        </h3>
        {geometry ? (
          <AreaMap
            // Pass the full LAD tile set (Housing pattern). Values come from `areas`;
            // codes without a reading stay paper / missing — never invent LAD25 fills.
            shapes={geometry.shapes}
            areas={areas}
            month={0}
            measure={measureId}
            mode="price"
            selected={area}
            comparison=""
            onSelect={(code) => onArea(code === area ? null : code)}
            // Prices atlas pattern: compact only. `flow` + `compact` together can
            // collapse the MapLibre host to 0×0 (blank paper, no tile requests).
            compact
            hoverOnly
            coverage="Local authorities – UK – LAD23"
            mapLabel={`Map of UK local authorities, shaded by ${measureLabel.toLowerCase()}.`}
          />
        ) : (
          <EmptyStage label="Map unavailable">
            Local-authority boundaries did not load with this domain pack. Refresh the page, or open
            Housing › Prices to confirm shared tiles are reachable.
          </EmptyStage>
        )}
        <MapLegend
          title={measureLabel}
          thresholds={breaks(legendMeasure, "price")}
          format={(v) => formatCompact(v)}
        />
      </section>
      {selectedPlace ? (
        <aside className={s.stationRecord} aria-live="polite" aria-label="Place record">
          <div className={s.geoPanelHead}>
            <p className="bo-label">In focus</p>
            <button type="button" className={t.textButton} onClick={() => onArea(null)}>
              Clear
            </button>
          </div>
          <ReadoutCard
            placement="inline"
            head={`${selectedPlace.label} – mid-${year}`}
            rows={[
              ...(selectedRank > 0
                ? [{ label: "Rank", value: `${selectedRank} of ${ranked.length}` }]
                : []),
              {
                label: measureLabel,
                value: selectedValue != null ? format(selectedValue) : "Unavailable",
              },
            ]}
          />
        </aside>
      ) : null}
      <section className={s.panel}>
        <h3 className={t.stageTitle}>Highest readings – mid-{year}</h3>
        <RankBars
          label={`Local authorities by ${measureLabel.toLowerCase()}`}
          rows={top.map((r) => ({
            ...r,
            active: r.id === area,
          }))}
          format={format}
          onSelect={(id) => onArea(id === area ? null : id)}
        />
      </section>
    </div>
  );
}

function PopulationData({ pack, series }: { pack: PopulationPack; series: string }) {
  const titleId = useId();
  if (series === "density") {
    const levelOf = (notes: string) => {
      const hit = notes.split("; ").find((p) => p.startsWith("geography_level="));
      return hit ? hit.slice("geography_level=".length) : "";
    };
    const densAll = usableObs(pack.density?.observations ?? []);
    // Latest published year, not a typed one.
    const densLatest = densAll.reduce((m, r) => (r.period_start > m ? r.period_start : m), "").slice(0, 4);
    const rows = densAll
      .filter((r) => r.period_start.startsWith(densLatest))
      .filter((r) => {
        const level = levelOf(r.notes);
        return (
          r.geography_code === "K02000001" ||
          isLocalAuthority(r.geography_code, level)
        );
      })
      .slice()
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
    if (!rows.length) {
      return (
        <EmptyStage label="In preparation">Population density is not loaded yet.</EmptyStage>
      );
    }
    return (
      <div className={t.tableGroup}>
        <p className={t.stageTitle} id={`${titleId}-density`}>
          Population density – mid-{densLatest} – people per sq km
        </p>
        <div className={t.tableWrap}>
          <table className={t.table} aria-labelledby={`${titleId}-density`}>
            <thead>
              <tr>
                <th scope="col">Place</th>
                <th scope="col">Code</th>
                <th scope="col">People per sq km</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.geography_code}>
                  <th scope="row">{r.geography_label}</th>
                  <td>{r.geography_code}</td>
                  <td>{r.value != null ? fmtDensity(r.value) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }
  if (series === "nation-projections") {
    const rows = usableObs(pack.nationProjections?.observations ?? [])
      .filter((r) => dimOf(r).category === "principal" && r.period_start.startsWith("2050"))
      .slice()
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
    if (!rows.length) {
      return (
        <EmptyStage label="In preparation">
          Nation population projections are not loaded yet.
        </EmptyStage>
      );
    }
    return (
      <div className={t.tableGroup}>
        <p className={t.stageTitle} id={`${titleId}-nation-projections`}>
          Principal projection – UK nations – mid-2050 – persons
        </p>
        <div className={t.tableWrap}>
          <table className={t.table} aria-labelledby={`${titleId}-nation-projections`}>
            <thead>
              <tr>
                <th scope="col">Place</th>
                <th scope="col">Code</th>
                <th scope="col">People</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.geography_code}>
                  <th scope="row">{r.geography_label}</th>
                  <td>{r.geography_code}</td>
                  <td>{r.value != null ? fmt.count(r.value) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }
  if (series === "projections") {
    const rows = usableObs(pack.projections?.observations ?? [])
      .filter((r) => dimOf(r).category === "principal")
      .slice()
      .reverse();
    if (!rows.length) {
      return (
        <EmptyStage label="In preparation">Population projections are not loaded yet.</EmptyStage>
      );
    }
    return (
      <div className={t.tableGroup}>
        <p className={t.stageTitle} id={`${titleId}-projections`}>
          Principal projection – United Kingdom – persons
        </p>
        <div className={t.tableWrap}>
          <table className={t.table} aria-labelledby={`${titleId}-projections`}>
            <thead>
              <tr>
                <th scope="col">Mid-year</th>
                <th scope="col">People</th>
                <th scope="col">Scenario</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.period_start}>
                  <th scope="row">{labelYear(r.period_start)}</th>
                  <td>{r.value != null ? fmt.count(r.value) : "—"}</td>
                  <td>Principal</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }
  if (series === "fertility") {
    const rows = usableObs(pack.fertility?.observations ?? []).slice().reverse();
    if (!rows.length) {
      return (
        <EmptyStage label="In preparation">Period fertility is not loaded yet.</EmptyStage>
      );
    }
    return (
      <div className={t.tableGroup}>
        <p className={t.stageTitle} id={`${titleId}-fertility`}>
          Period fertility rate – England and Wales – children per woman
        </p>
        <div className={t.tableWrap}>
          <table className={t.table} aria-labelledby={`${titleId}-fertility`}>
            <thead>
              <tr>
                <th scope="col">Year</th>
                <th scope="col">Place</th>
                <th scope="col">TFR</th>
                <th scope="col">Kind</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.geography_label}-${r.period_start}-${r.dimensions?.category}`}>
                  <th scope="row">{labelYear(r.period_start)}</th>
                  <td>{r.geography_label}</td>
                  <td>{r.value != null ? r.value.toFixed(2) : "—"}</td>
                  <td>{r.dimensions?.category === "tfr_published" ? "Published rate" : r.dimensions?.category === "tfr" ? "Long-run rate" : (r.dimensions?.category ?? "—")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }
  if (series === "components") {
    const rows = usableObs(pack.components?.observations ?? [])
      .filter((r) => r.geography_code === "K02000001")
      .slice()
      .reverse();
    if (!rows.length) {
      return (
        <EmptyStage label="In preparation">
          Components of change are not loaded yet.
        </EmptyStage>
      );
    }
    return (
      <div className={t.tableGroup}>
        <p className={t.stageTitle} id={`${titleId}-components`}>
          UK components of change – persons
        </p>
        <div className={t.tableWrap}>
          <table className={t.table} aria-labelledby={`${titleId}-components`}>
            <thead>
              <tr>
                <th scope="col">Year to mid</th>
                <th scope="col">Component</th>
                <th scope="col">People</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.period_start}-${r.dimensions?.category}`}>
                  <th scope="row">{labelYear(r.period_start)}</th>
                  <td>
                    {COMPONENT_LABELS[
                      r.dimensions?.category as keyof typeof COMPONENT_LABELS
                    ] ??
                      r.dimensions?.category ??
                      "—"}
                  </td>
                  <td>{r.value != null ? fmt.count(r.value) : "—"}</td>
                  <td>{r.observation_status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }
  if (series === "nations") {
    const rows = usableObs(pack.nations?.observations ?? []).slice().reverse();
    if (!rows.length) {
      return <EmptyStage label="In preparation">Nation series are not loaded yet.</EmptyStage>;
    }
    return (
      <div className={t.tableGroup}>
        <p className={t.stageTitle} id={`${titleId}-nations`}>
          Mid-year population by UK nation – persons
        </p>
        <div className={t.tableWrap}>
          <table className={t.table} aria-labelledby={`${titleId}-nations`}>
            <thead>
              <tr>
                <th scope="col">Mid-year</th>
                <th scope="col">Place</th>
                <th scope="col">People</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.geography_code}-${r.period_start}`}>
                  <th scope="row">{labelYear(r.period_start)}</th>
                  <td>{r.geography_label}</td>
                  <td>{r.value != null ? fmt.count(r.value) : "—"}</td>
                  <td>{r.observation_status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }
  if (series === "long-run") {
    const rows = usableObs(pack.longRun?.observations ?? []).slice().reverse();
    if (!rows.length) {
      return (
        <EmptyStage label="In preparation">Long-run population series are not loaded yet.</EmptyStage>
      );
    }
    return (
      <div className={t.tableGroup}>
        <p className={t.stageTitle} id={`${titleId}-long-run`}>
          Long-run mid-year population – {rows[rows.length - 1]?.period_start.slice(0, 4)} to {rows[0]?.period_start.slice(0, 4)} – persons
        </p>
        <div className={t.tableWrap}>
          <table className={t.table} aria-labelledby={`${titleId}-long-run`}>
            <thead>
              <tr>
                <th scope="col">Mid-year</th>
                <th scope="col">Place</th>
                <th scope="col">People</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.geography_code}-${r.period_start}`}>
                  <th scope="row">{labelYear(r.period_start)}</th>
                  <td>{r.geography_label}</td>
                  <td>{r.value != null ? fmt.count(r.value) : "—"}</td>
                  <td>{r.observation_status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }
  if (series === "age") {
    const rows = usableObs(pack.ageStructure?.observations ?? [])
      .filter((r) => r.geography_code === "K02000001" && (r.dimensions?.demographic ?? "") === "all")
      .slice()
      .reverse();
    if (!rows.length) {
      return <EmptyStage label="In preparation">Age-structure series are not loaded yet.</EmptyStage>;
    }
    return (
      <div className={t.tableGroup}>
        <p className={t.stageTitle} id={`${titleId}-age`}>
          UK age bands – all people – persons
        </p>
        <div className={t.tableWrap}>
          <table className={t.table} aria-labelledby={`${titleId}-age`}>
            <thead>
              <tr>
                <th scope="col">Mid-year</th>
                <th scope="col">Band</th>
                <th scope="col">People</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.period_start}-${r.dimensions?.category}`}>
                  <th scope="row">{labelYear(r.period_start)}</th>
                  <td>{BAND_LABELS[r.dimensions?.category as keyof typeof BAND_LABELS] ?? r.dimensions?.category ?? "—"}</td>
                  <td>{r.value != null ? fmt.count(r.value) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }
  const rows = usableObs(pack.uk?.observations ?? []).slice().reverse();
  if (!rows.length) {
    return <EmptyStage label="In preparation">UK population series are not loaded yet.</EmptyStage>;
  }
  return (
    <div className={t.tableGroup}>
      <p className={t.stageTitle} id={`${titleId}-uk`}>
        UK mid-year population – persons
      </p>
      <div className={t.tableWrap}>
        <table className={t.table} aria-labelledby={`${titleId}-uk`}>
          <thead>
            <tr>
              <th scope="col">Mid-year</th>
              <th scope="col">People</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.period_start}>
                <th scope="row">{labelYear(r.period_start)}</th>
                <td>{r.value != null ? fmt.count(r.value) : "—"}</td>
                <td>{r.observation_status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
