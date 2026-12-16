"use client";

/**
 * People Domain 03 — Households & Family Life (functional shell).
 *
 * View ids are stable; labels are plain public words — not Notion experience
 * titles (Atlas / Anatomy / Formation are research concepts, not tab names).
 *   anatomy       → Households: UK LFS household and family structure (a Place menu for the regional tables)
 *   atlas         → Map: Census 2021 shares by council (TS003 composition and family type, TS017 size)
 *                   as the flagship choropleth, with a council search in the URL and a ranked list beneath
 *   formation     → Families: UK LFS family types, families with children, children per family
 *   partnerships  → Partnerships: England and Wales marriages, divorces, legal marital status
 *   apart         → Living arrangements: with parents, alone, couples
 *   data          → Data: one observation table per dataset
 *
 * The canvas owns the frame (tabs, figure strip, control row, Stage) and the URL state.
 * Families, Partnerships, Living arrangements and the other Data tables are plain functions in
 * `households-*.tsx` that return the figures, foot and body of one stage. Their rows load in the
 * browser when the tab opens (`useHouseholdsRows`), so an indicator that is not in the cloud yet
 * shows a "Not available" stage instead of failing.
 */

import { useCallback, useId, useMemo, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { RankBars, TimeChart, type ChartSeries } from "../instrument/TimeChart";
import { ReadoutCard, type ReadoutRow } from "../instrument/ReadoutCard";
import type { PrintOption } from "../PrintSelect";
import {
  ControlRow,
  EmptyStage,
  ExplorerHead,
  FigureRecord,
  FigureStrip,
  MenuControl,
  ResetButton,
  SearchControl,
  Stage,
  explorerClasses as t,
  formatSource,
  type ExplorerFigure,
  type ExplorerView,
} from "../template";
import { AreaMap } from "../housing/atlas/AreaMap";
import { breaks } from "../housing/atlas/model";
import { MapLegend } from "../map";
import { HouseholdsFieldGuide } from "./HouseholdsFieldGuide";
import s from "../energy/generation.module.css";
import type { Observation } from "@/lib/api";
import { PEOPLE_SOURCE, peopleSource } from "./citations";
import {
  AGE_GROUP_OPTIONS,
  ANATOMY_OPTIONS,
  DATASETS,
  ENGLAND_WALES,
  FAMILY_MEASURE_OPTIONS,
  FAMILY_SPLIT_OPTIONS,
  FAMILY_TYPE_KINDS,
  HOUSEHOLD_TYPE_KINDS,
  householdGuide,
  LIVING_OPTIONS,
  MAP_MEASURE_OPTIONS,
  PARENT_SEX_OPTIONS,
  PARTNERSHIP_OPTIONS,
  PARTNERSHIP_SPLITS,
  PLACE_OPTIONS,
  PLACE_UK,
  SIZE_KINDS,
  aloneYears,
  asDataset,
  compositionRankRows,
  compositionShareAreas,
  dependentChildrenByCount,
  englandWalesExtShare,
  englandWalesKind,
  englandWalesSizeShare,
  extPartKind,
  extShareAreas,
  filterKind,
  fmtPct,
  fmtPeople,
  fmtPeopleCompact,
  fmtShare,
  isExtMeasure,
  isSizeMeasure,
  kindName,
  latestRow,
  mapBreakMeasure,
  mapMeasureLabel,
  noteField,
  partnershipSplitDefault,
  pick,
  placeName,
  regionalFamilySeries,
  regionalHeadline,
  regionalSizeSeries,
  sizeShareAreas,
  spanLabel,
  usableObs,
  yearPoints,
  yearsDesc,
  type AnatomyKind,
  type DatasetId,
  type FamilyMeasure,
  type LivingMeasure,
  type MapMeasure,
  type PartnershipMeasure,
} from "./households-model";
import { datasetStage } from "./households-data";
import { familiesStage } from "./households-families";
import { livingStage } from "./households-living";
import { partnershipsStage } from "./households-partnerships";
import { gateRows, mergeRows, type StageParts } from "./households-shared";
import { useHouseholdsRows } from "./households-slice";
import { peopleTerms } from "./terms";
import { CENSUS_2021_TILES, describeBoundaries } from "./households-boundaries";
import type { HouseholdsPack } from "./types";

const VIEWS: ExplorerView[] = [
  { id: "anatomy", label: "Households" },
  { id: "atlas", label: "Map" },
  { id: "formation", label: "Families" },
  { id: "partnerships", label: "Partnerships" },
  { id: "apart", label: "Living arrangements" },
  { id: "data", label: "Data" },
];

/** One shared empty list, so a missing pack keeps the same identity between renders (stable memo inputs). */
const NO_ROWS: Observation[] = [];

const toMenu = <T extends string>(options: { value: T; label: string }[]): PrintOption<T>[] =>
  options.map((o) => ({ value: o.value, label: o.label }));

const ANATOMY_MENU = toMenu(ANATOMY_OPTIONS);
const MAP_MENU = toMenu(MAP_MEASURE_OPTIONS);
const FAMILY_MENU = toMenu(FAMILY_MEASURE_OPTIONS);
const PARTNERSHIP_MENU = toMenu(PARTNERSHIP_OPTIONS);
const LIVING_MENU = toMenu(LIVING_OPTIONS);
const DATASET_MENU: PrintOption<DatasetId>[] = DATASETS.map((d) => ({ value: d.id, label: d.label }));
/** Households › Household type: the Census 2021 field guide (Graphic) or LFS lines over time (Chart). */
type TypeShow = "graphic" | "chart";
const TYPE_SHOW_MENU: PrintOption<TypeShow>[] = [
  { value: "graphic", label: "Graphic" },
  { value: "chart", label: "Chart" },
];
const PLACE_MENU = toMenu(PLACE_OPTIONS);

/** A council code as the Census and ONS write it (one letter, eight digits). Anything else in the URL is ignored. */
const COUNCIL_CODE = /^[EWSN]\d{8}$/;

/** Everything the reader can choose, kept together so the URL and the menus agree. */
type HouseholdsState = {
  view: string;
  anatomy: AnatomyKind;
  /** Household type only: glyph count (default) or line chart. Written to the URL as `show`. */
  show: TypeShow;
  /** Households › Place: "uk", or an ONS code for a region or nation (regional LFS tables). */
  place: string;
  mapMeasure: MapMeasure;
  /** Map › the chosen council ("" = none). Kept here, not in its own useState, so the URL and the page cannot disagree. */
  area: string;
  family: FamilyMeasure;
  partner: PartnershipMeasure;
  live: LivingMeasure;
  /** The second menu on Families, Partnerships and Living arrangements ("" = its default). */
  split: string;
  /**
   * Living alone only: the earlier year on the mirror (dashed rule). Empty = earliest published
   * year once the rows are in. Written to the URL as `from`.
   */
  from: string;
  dataset: DatasetId;
};

const DEFAULTS: HouseholdsState = {
  view: "anatomy",
  anatomy: "household_type",
  show: "graphic",
  place: PLACE_UK,
  mapMeasure: "one_person_share",
  area: "",
  family: "type_share",
  partner: "marriages",
  live: "with_parents",
  split: "",
  from: "",
  dataset: "households",
};

/** A menu value from the URL, or the default when it is missing or not one of the options. */
function oneOf<T extends string>(raw: string | null, options: { value: T }[], fallback: T): T {
  return options.some((o) => o.value === raw) ? (raw as T) : fallback;
}

function readState(params: URLSearchParams): HouseholdsState {
  return {
    view: oneOf(params.get("view"), VIEWS.map((v) => ({ value: v.id })), DEFAULTS.view),
    anatomy: oneOf(params.get("anatomy"), ANATOMY_OPTIONS, DEFAULTS.anatomy),
    show: oneOf(params.get("show"), TYPE_SHOW_MENU, DEFAULTS.show),
    place: oneOf(params.get("place"), PLACE_OPTIONS, DEFAULTS.place),
    mapMeasure: oneOf(params.get("measure"), MAP_MEASURE_OPTIONS, DEFAULTS.mapMeasure),
    area: COUNCIL_CODE.test(params.get("area") ?? "") ? (params.get("area") as string) : "",
    family: oneOf(params.get("family"), FAMILY_MEASURE_OPTIONS, DEFAULTS.family),
    partner: oneOf(params.get("partner"), PARTNERSHIP_OPTIONS, DEFAULTS.partner),
    live: oneOf(params.get("live"), LIVING_OPTIONS, DEFAULTS.live),
    split: params.get("split") ?? "",
    from: params.get("from") ?? "",
    dataset: asDataset(params.get("dataset")),
  };
}

/** Write only the keys the current view uses, so a shared link stays short. Legacy keys keep their meaning. */
function writeUrl(pathname: string, st: HouseholdsState) {
  const u = new URLSearchParams(window.location.search);
  u.set("domain", "households");
  u.set("view", st.view);
  for (const key of ["anatomy", "show", "place", "measure", "area", "family", "partner", "live", "split", "from", "dataset"]) u.delete(key);
  if (st.view === "anatomy") {
    u.set("anatomy", st.anatomy);
    if (st.anatomy === "household_type" && st.show !== DEFAULTS.show) u.set("show", st.show);
    // The Place menu only exists for the measures the regional tables cover.
    if (st.anatomy !== "household_type" && st.place !== PLACE_UK) u.set("place", st.place);
    // Graphic › the isolated household type is stored in `split` (same short-link pattern as Living arrangements).
    if (st.anatomy === "household_type" && st.show === "graphic" && st.split) u.set("split", st.split);
  }
  if (st.view === "atlas") {
    u.set("measure", st.mapMeasure);
    if (st.area) u.set("area", st.area);
  }
  if (st.view === "formation") u.set("family", st.family);
  if (st.view === "partnerships") u.set("partner", st.partner);
  if (st.view === "apart") u.set("live", st.live);
  if (st.view === "data") {
    // "households" is the default dataset, so a link to it carries no `dataset` key.
    if (st.dataset !== "households") u.set("dataset", st.dataset);
  }
  if (st.split && ["formation", "partnerships", "apart"].includes(st.view)) u.set("split", st.split);
  // Living alone: From year only when it differs from the earliest default (keeps shared links short).
  if (st.view === "apart" && st.live === "alone" && st.from) u.set("from", st.from);
  window.history.replaceState(null, "", `${pathname}?${u}`);
}

export function HouseholdsCanvas({ pack }: { pack: HouseholdsPack }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const titleId = useId();

  const [state, setState] = useState<HouseholdsState>(() => readState(params));
  const { view, anatomy, mapMeasure, family, partner, live, dataset, area } = state;
  /** Text typed in the council search box. Not shared: the chosen council is `state.area`. */
  const [councilQuery, setCouncilQuery] = useState("");
  const [pickedAge, setPickedAge] = useState<number | null>(null);
  /** Data tab: true once the reader asked for every row of a long table (back to the short list on a new dataset). */
  const [showAllRows, setShowAllRows] = useState(false);

  /** Change some choices, keep the rest, and mirror them in the URL. */
  const update = useCallback(
    (patch: Partial<HouseholdsState>) => {
      const next = { ...state, ...patch };
      writeUrl(pathname, next);
      setState(next);
      if (patch.live != null || patch.split != null) setPickedAge(null);
      if (patch.dataset != null || patch.view != null) setShowAllRows(false);
    },
    [pathname, state],
  );

  // ---------- rows for each view (each one is only requested while its tab is open) ----------
  const onFamilies = view === "formation";
  const childRows = useHouseholdsRows("families-dependent-children", {}, onFamilies);

  const onPartnerships = view === "partnerships";
  const marriageRows = useHouseholdsRows("marriages-england-wales", {}, onPartnerships);
  const divorceRows = useHouseholdsRows("divorces-and-dissolutions", {}, onPartnerships);
  const maritalRows = useHouseholdsRows(
    "marital-status-living-arrangements",
    { category: "marital_status" },
    onPartnerships && partner === "marital_status",
  );
  const marriedRows = useHouseholdsRows(
    "marital-status-living-arrangements",
    { category: "married_partnership" },
    onPartnerships && partner === "married_people",
  );

  // England and Wales rows only (81 of the 682): the same file also holds England, Wales and nine regions.
  const civilRows = useHouseholdsRows(
    "civil-partnership-formations",
    { geography_code: ENGLAND_WALES },
    onPartnerships && partner === "civil_partnerships",
  );

  const onLiving = view === "apart";
  const onParents = onLiving && (live === "with_parents" || live === "parents_by_age");
  const wantMen = onParents && live === "with_parents" && (state.split === "male" || state.split === "split");
  const wantWomen = onParents && live === "with_parents" && (state.split === "female" || state.split === "split");
  const youngAll = useHouseholdsRows("young-adults-living-with-parents", { demographic: "all" }, onParents);
  const youngMen = useHouseholdsRows("young-adults-living-with-parents", { demographic: "male" }, wantMen);
  const youngWomen = useHouseholdsRows("young-adults-living-with-parents", { demographic: "female" }, wantWomen);
  const aloneRows = useHouseholdsRows("living-alone-by-age-sex", {}, onLiving && live === "alone");
  const arrangementRows = useHouseholdsRows(
    "marital-status-living-arrangements",
    { category: "living_arrangement" },
    onLiving && live === "couples",
  );

  const onMap = view === "atlas";
  const sizeRows = useHouseholdsRows("census-household-size", {}, onMap && isSizeMeasure(mapMeasure));

  // Extended composition (389): one request for the numerator and one for the same release's total,
  // each about 340 rows. `series` keeps to the TS003 rows (the release also holds two other tables).
  const extMap = isExtMeasure(mapMeasure);
  const extPart = useHouseholdsRows(
    "census-household-composition-extended",
    { series: "TS003", category: extMap ? extPartKind(mapMeasure) : "" },
    onMap && extMap,
  );
  const extTotal = useHouseholdsRows(
    "census-household-composition-extended",
    { series: "TS003", category: "total" },
    onMap && extMap,
  );

  // Household type › Graphic: the England and Wales TS003 cells (about 20 rows). "One person, 66 and over"
  // is only in the main composition release, which the pack already holds.
  const guideOn = view === "anatomy" && anatomy === "household_type" && state.show === "graphic";
  const guideRows = useHouseholdsRows(
    "census-household-composition-extended",
    { series: "TS003", geography_code: "K04000001" },
    guideOn,
  );

  // The chosen council's own record (390): about 30 rows for one council, never the 9,000 for all of them.
  const dependentRows = useHouseholdsRows(
    "households-with-dependent-children-census-2021",
    { geography_code: area },
    onMap && area !== "",
  );

  // Households › Place: the regional tables (384), asked for only when a region or nation is chosen.
  const placeApplies = view === "anatomy" && anatomy !== "household_type";
  const placeCode = placeApplies ? state.place : PLACE_UK;
  const regional = placeCode !== PLACE_UK;
  const regionRows = useHouseholdsRows(
    "lfs-regional-households-and-families",
    { geography_code: placeCode },
    placeApplies && regional,
  );

  const dataSet = DATASETS.find((d) => d.id === dataset) ?? DATASETS[0]!;
  const dataRows = useHouseholdsRows(
    dataSet.indicator || "households-pack",
    dataSet.params,
    view === "data" && dataSet.indicator !== "",
  );

  // ---------- the pack that arrived with the page (Households and Map) ----------
  const all = pack.families?.observations ?? NO_ROWS;
  const composition = pack.composition?.observations ?? NO_ROWS;
  const allHh = filterKind(all, "all_households");
  const onePerson = filterKind(all, "one_person");
  const avgSize = filterKind(all, "average_household_size");

  const latestHh = latestRow(allHh);
  const latestOne = latestRow(onePerson);
  const latestAvg = latestRow(avgSize);
  const yearLabel = latestHh?.period_end?.slice(0, 4) ?? "—";

  const ewTotal = englandWalesKind(composition, "total");
  const ewOne = englandWalesKind(composition, "one_person");
  const ewFam = englandWalesKind(composition, "single_family");

  const sizeMap = isSizeMeasure(mapMeasure);
  const mapAreas = useMemo(
    () =>
      sizeMap
        ? sizeShareAreas(sizeRows.rows, mapMeasure)
        : extMap
          ? extShareAreas(extTotal.rows, extPart.rows)
          : compositionShareAreas(composition, mapMeasure),
    [sizeMap, extMap, sizeRows.rows, extTotal.rows, extPart.rows, composition, mapMeasure],
  );
  const ranked = useMemo(() => compositionRankRows(mapAreas), [mapAreas]);
  const selectedArea = area ? mapAreas.find((a) => a.code === area) : undefined;
  const selectedRank = area ? ranked.findIndex((r) => r.id === area) + 1 : 0;
  const measureLabel = mapMeasureLabel(mapMeasure);
  const breakMeasure = mapBreakMeasure(mapMeasure);

  // ---------- Map: which boundaries are drawn, and which councils the map cannot show ----------
  // Everything below reads the shape file's own metadata and the loaded rows, so the text stays true
  // when the shapes are replaced without anyone editing it. The Map draws the Census 2021 boundaries
  // (`households-boundaries.ts`), so every council the Census counted should have a shape.
  const boundary = describeBoundaries(pack.geometry?.source);
  /** For example "December 2021". Empty when the file does not say. */
  const boundaryLabel = boundary.label;
  const shapeCodes = useMemo(() => new Set(pack.geometry?.shapes.map((sh) => sh.code) ?? []), [pack.geometry]);
  const shapeNames = useMemo(() => new Map(pack.geometry?.shapes.map((sh) => [sh.code, sh.name]) ?? []), [pack.geometry]);
  const { undrawn, bare, blank } = useMemo(() => {
    if (!pack.geometry) return { undrawn: [], bare: [], blank: 0 };
    const areaByCode = new Map(mapAreas.map((a) => [a.code, a]));
    const withFigure = new Set(areaByCode.keys());
    return {
      /** Councils with a figure but no shape on the map. */
      undrawn: mapAreas.filter((a) => !shapeCodes.has(a.code)),
      /** Drawn England and Wales shapes with no figure (a council reorganised since the Census, for one). */
      bare: pack.geometry.shapes.filter((sh) => /^[EW]/.test(sh.code) && !withFigure.has(sh.code)),
      /** Drawn shapes that print hatched: no row at all, or a row with no value for this measure. */
      blank: pack.geometry.shapes.filter((sh) => {
        const a = areaByCode.get(sh.code);
        return a == null || a.values[0] == null;
      }).length,
    };
  }, [pack.geometry, mapAreas, shapeCodes]);
  const drawnOn = boundary.product ? `ONS ${boundary.product}` : "ONS local authority boundaries";
  // Each sentence appears only while it is true, so a clean match prints no "not drawn" count at all.
  const boundaryNote = !pack.geometry
    ? "Council boundaries did not load, so no map is drawn."
    : [
        `The Census counted councils on their 2021 boundaries. The map is drawn on ${drawnOn}.`,
        // Nothing to compare until the figures have loaded, so say nothing about matches yet.
        mapAreas.length === 0
          ? ""
          : undrawn.length === 0
            ? "Every council with a figure has a shape."
            : `${undrawn.length} of the ${mapAreas.length} councils with a figure have no matching shape and are not drawn. A council that is not drawn can still be found with the search and in the ranking.`,
        mapAreas.length > 0 && bare.length > 0 ? `${bare.length} drawn shapes have no figure.` : "",
        mapAreas.length > 0 && blank > 0 ? "Councils with no figure are hatched and are never shown as zero." : "",
      ]
        .filter(Boolean)
        .join(" ");

  // ---------- Map: council search ----------
  const councilText = councilQuery.trim();
  const councilMatches = useMemo(() => {
    const q = councilText.toLowerCase();
    if (q.length < 2) return [];
    return mapAreas
      .filter((a) => a.name.toLowerCase().includes(q) || a.code.toLowerCase() === q)
      .sort((x, y) => Number(y.name.toLowerCase().startsWith(q)) - Number(x.name.toLowerCase().startsWith(q)) || x.name.localeCompare(y.name))
      .slice(0, 12)
      .map((a) => ({ value: a.code, label: a.name }));
  }, [mapAreas, councilText]);
  const councilNote =
    councilText.length === 1 ? (
      <span role="status">Type at least two letters.</span>
    ) : councilText.length >= 2 && councilMatches.length === 0 ? (
      <span role="status">No council matches “{councilText}”.</span>
    ) : undefined;

  const seriesKinds =
    anatomy === "family_type"
      ? FAMILY_TYPE_KINDS
      : anatomy === "household_size"
        ? SIZE_KINDS
        : HOUSEHOLD_TYPE_KINDS;

  const series: ChartSeries[] = useMemo(
    () =>
      seriesKinds.map((k) => ({
        id: k.id,
        label: k.label,
        points: yearPoints(filterKind(all, k.id)),
      })),
    [all, seriesKinds],
  );
  // ---------- Households: one region or nation (regional tables) instead of the UK lines ----------
  const placeLabel = placeName(placeCode);
  const regionalSeries: ChartSeries[] = useMemo(
    () => (anatomy === "family_type" ? regionalFamilySeries(regionRows.rows, placeCode) : regionalSizeSeries(regionRows.rows, placeCode)),
    [anatomy, regionRows.rows, placeCode],
  );
  const regionalNow = regionalHeadline(regionRows.rows, placeCode);
  const regionYear = regionalNow.total?.period_end?.slice(0, 4) ?? "";
  /** "London – 2025", or just the place while its rows are still loading. */
  const placeStamp = regionYear ? `${placeLabel} – ${regionYear}` : placeLabel;
  /** The lines the Households tab draws: the UK series, or the chosen region's. */
  const shownSeries = regional ? regionalSeries : series;

  const ukFigures: ExplorerFigure[] = [
    {
      label: "Households",
      value: latestHh?.value != null ? fmtPeopleCompact(latestHh.value) : "—",
      note: `UK – ${yearLabel}`,
    },
    {
      label: "One-person share",
      value:
        latestOne?.value != null && latestHh?.value != null
          ? fmtShare(latestOne.value, latestHh.value)
          : "—",
      note: yearLabel,
    },
    {
      label: "Average size",
      value: latestAvg?.value != null ? latestAvg.value.toFixed(2) : "—",
      note: "People per household",
    },
  ];
  // The strip follows the Place menu: the same three figures, read from the chosen place's rows.
  const regionFigures: ExplorerFigure[] = [
    {
      label: "Households",
      value: regionalNow.total?.value != null ? fmtPeopleCompact(regionalNow.total.value) : "—",
      note: placeStamp,
    },
    {
      label: "One-person share",
      value:
        regionalNow.one?.value != null && regionalNow.total?.value != null
          ? fmtShare(regionalNow.one.value, regionalNow.total.value)
          : "—",
      note: placeStamp,
    },
    {
      label: "Average size",
      value: regionalNow.average?.value != null ? regionalNow.average.value.toFixed(2) : "—",
      note: `People per household – ${placeLabel}`,
    },
  ];
  const figures = regional ? regionFigures : ukFigures;

  // Map strip: England and Wales totals. For the size and children measures the middle figure is that measure.
  const ewSizeShare = englandWalesSizeShare(sizeRows.rows, mapMeasure);
  const ewExtShare = extMap ? englandWalesExtShare(extTotal.rows, extPart.rows) : null;
  const mapFigures: ExplorerFigure[] = [
    {
      label: "Households",
      value: ewTotal?.value != null ? fmtPeopleCompact(ewTotal.value) : "—",
      note: "England and Wales – Census Day 2021",
    },
    sizeMap
      ? {
          label: measureLabel,
          value: ewSizeShare != null ? fmtPct(ewSizeShare) : "—",
          note: "Census Day 2021",
        }
      : extMap
        ? {
            label: measureLabel,
            value: ewExtShare != null ? fmtPct(ewExtShare) : "—",
            note: "England and Wales – Census Day 2021",
          }
        : {
            label: "One-person share",
            value:
              ewOne?.value != null && ewTotal?.value != null ? fmtShare(ewOne.value, ewTotal.value) : "—",
            note: "Census Day 2021",
          },
    {
      label: "Single-family share",
      value:
        ewFam?.value != null && ewTotal?.value != null ? fmtShare(ewFam.value, ewTotal.value) : "—",
      note: "Census Day 2021",
    },
  ];

  const lfsSource = formatSource(
    "ONS",
    "Families and households (LFS)",
    "United Kingdom",
    yearLabel !== "—" ? yearLabel : undefined,
  );
  const censusSource = formatSource(
    "ONS",
    sizeMap
      ? "Census 2021 household size (TS017)"
      : extMap
        ? "Census 2021 household composition by family type and children (TS003)"
        : "Census 2021 household composition (TS003)",
    boundary.product ? `Boundaries: ONS ${boundary.product}` : pack.geometry ? "Boundaries: ONS" : undefined,
    "England and Wales",
    "2021",
  );

  const lfsFoot = (
    <FigureRecord
      source={lfsSource}
      definition="Labour Force Survey estimates of UK households and families. Survey estimates with sampling uncertainty, not Census Day stocks and not dwelling counts."
      method={[
        "ONS Families and households UK 2025 (Q2 LFS household dataset), released 17 April 2026.",
        "Counts published in thousands are shown as absolute households or families.",
        "A household is not a family, and neither is a dwelling.",
        "Do not splice these annual LFS series with Census 2021 household composition without labelling.",
        "Confidence intervals and quality classes sit in the source workbook; uncertainty is higher than before the pandemic because the samples are smaller.",
        peopleSource(PEOPLE_SOURCE.familiesHouseholds),
      ]}
      terms={peopleTerms("households", "anatomy")}
      dataHref="/data#people-society"
    />
  );

  const regionFoot = (
    <FigureRecord
      source={formatSource(
        "ONS",
        "Households and families by region (LFS)",
        placeLabel,
        spanLabel(regionalSeries) || undefined,
      )}
      definition="Labour Force Survey estimates of households by size, or families by type, for one region of England, or for England, Wales or Scotland. Survey estimates with sampling uncertainty, not Census counts."
      method={[
        "ONS Households by household size and Families by family type, regions of England and GB countries, 2025 edition (April to June quarter of each year), released 17 April 2026. Counts published in thousands are shown as households or families.",
        "A regional estimate rests on a smaller sample than a United Kingdom one, so it is less precise. ONS publishes a 95% interval and a quality class (a is the most precise, d the least) for every figure; they are not drawn here.",
        "These tables have no United Kingdom total and no Northern Ireland. The United Kingdom lines on this view come from a different table (Families and households in the UK) and are not joined to these.",
        "Wales and Scotland are published so the countries of Great Britain can be compared. The official household estimates for them come from the Welsh Government and National Records of Scotland.",
        "ONS rounds each figure, so the parts may not add up to the total. Six or more people is one band here.",
        peopleSource(PEOPLE_SOURCE.lfsRegional),
      ]}
      terms={peopleTerms("households", "anatomy-place")}
      dataHref="/data#people-society"
    />
  );

  const mapTermsKey =
    mapMeasure === "lone_parent_share" ? "map-lone-parent" : extMap ? "map-children" : "map";

  const mapFoot = (
    <FigureRecord
      source={censusSource}
      definition={
        sizeMap
          ? "Census Day 2021 households by number of usual residents, England and Wales. Each council's share is the households with four or more (or five or more) people divided by all its households. Census stocks, not LFS survey estimates and not dwelling counts."
          : extMap
            ? `Census Day 2021 households for England and Wales, split by family type and whether the family has dependent children. Each council's share is its ${measureLabel.replace(/ share$/, "").toLowerCase()} divided by all its households. Census stocks, not LFS survey estimates and not dwelling counts.`
            : "Census Day 2021 household composition stocks for England and Wales. Place shares are comparable across councils; they are not LFS survey estimates and not dwelling counts."
      }
      method={[
        sizeMap
          ? "ONS Census 2021 TS017 via Nomis bulk zip (country, region, council). Household size is published up to eight or more people, so no average size is worked out here."
          : extMap
            ? "ONS Census 2021 TS003 family-type split via Nomis bulk zip (country, region, council). The share is worked out from the group and the all-households total in the same release."
            : "ONS Census 2021 TS003 via Nomis bulk zip (country, region, council).",
        "Map shows each council's share of households in the selected group. The ranked list beneath is the same figures as text.",
        boundaryNote,
        "Scotland and Northern Ireland are not on this map: their censuses are separate releases, and household composition is not defined the same way in every nation. Their country tables sit on the Data tab.",
        "When a council is chosen, its record also shows households with one, two, or three or more dependent children, from ONS Households containing dependent children (Census 2021). ONS rounds those counts to the nearest 5 and withholds some small cells.",
        "Do not splice with UK LFS Families and households without labelling the break.",
        peopleSource(
          sizeMap
            ? PEOPLE_SOURCE.censusHouseholdSize
            : extMap
              ? PEOPLE_SOURCE.censusCompositionExtended
              : PEOPLE_SOURCE.censusHouseholdComposition,
        ),
        peopleSource(PEOPLE_SOURCE.censusDependentChildren),
      ]}
      terms={peopleTerms("households", mapTermsKey)}
      dataHref="/data#people-society"
    />
  );

  // ---------- second menu: what it is depends on the tab and its first menu ----------
  const youngYears = yearsDesc(pick(youngAll.rows, { kind: "population" }));
  const yearOptions: PrintOption<string>[] = youngYears.length
    ? youngYears.map((y) => ({ value: String(y), label: String(y) }))
    : [{ value: "", label: "Latest" }];
  // Living alone: newest first. To defaults to the latest year; From to the earliest.
  const aloneYearList = aloneYears(aloneRows.rows);
  const aloneYearOptions: PrintOption<string>[] = aloneYearList.length
    ? aloneYearList.map((y) => ({ value: String(y), label: String(y) }))
    : [{ value: "", label: "Latest" }];
  const aloneLatest = aloneYearList[0] != null ? String(aloneYearList[0]) : "";
  const aloneEarliest =
    aloneYearList.length > 0 ? String(aloneYearList[aloneYearList.length - 1]) : "";

  let splitLabel = "";
  let splitOptions: PrintOption<string>[] = [];
  if (view === "formation" && family === "child_count") {
    splitLabel = "Family type";
    splitOptions = toMenu(FAMILY_SPLIT_OPTIONS);
  } else if (view === "partnerships" && PARTNERSHIP_SPLITS[partner]) {
    splitLabel = PARTNERSHIP_SPLITS[partner]!.label;
    splitOptions = toMenu(PARTNERSHIP_SPLITS[partner]!.options);
  } else if (view === "apart") {
    if (live === "with_parents") [splitLabel, splitOptions] = ["Sex", toMenu(PARENT_SEX_OPTIONS)];
    if (live === "parents_by_age") [splitLabel, splitOptions] = ["Year", yearOptions];
    // Living alone: split = To year; From is a separate menu (state.from).
    if (live === "alone") [splitLabel, splitOptions] = ["To", aloneYearOptions];
    if (live === "couples") [splitLabel, splitOptions] = ["Age", toMenu(AGE_GROUP_OPTIONS)];
  }
  // A split left over from another measure (or a stale link) falls back to that menu's first option.
  // Living alone: prefer the latest year when the URL still holds an old Sex value.
  const splitValue =
    view === "apart" && live === "alone"
      ? aloneYearOptions.some((o) => o.value === state.split && o.value !== "")
        ? state.split
        : aloneLatest
      : splitOptions.some((o) => o.value === state.split)
        ? state.split
        : (splitOptions[0]?.value ?? "");
  const fromValue =
    aloneYearOptions.some((o) => o.value === state.from && o.value !== "")
      ? state.from
      : aloneEarliest;

  // ---------- controls: at most two menus, always in the outer row ----------
  let controls: ReactNode = null;

  if (view === "anatomy") {
    controls = (
      <ControlRow>
        <MenuControl
          label="Measure"
          value={anatomy}
          options={ANATOMY_MENU}
          onChange={(v) => update({ anatomy: v as AnatomyKind, split: "", show: "graphic" })}
        />
        {placeApplies ? (
          <MenuControl label="Place" value={state.place} options={PLACE_MENU} onChange={(v) => update({ place: v })} />
        ) : null}
        {anatomy === "household_type" ? (
          <MenuControl
            label="View"
            value={state.show}
            options={TYPE_SHOW_MENU}
            onChange={(v) => update({ show: v as TypeShow, split: "" })}
          />
        ) : null}
        <ResetButton onClick={() => update({ anatomy: "household_type", show: "graphic", place: PLACE_UK, split: "" })} />
      </ControlRow>
    );
  } else if (view === "atlas") {
    controls = (
      <ControlRow>
        <MenuControl
          label="Measure"
          value={mapMeasure}
          options={MAP_MENU}
          onChange={(v) => update({ mapMeasure: v as MapMeasure })}
        />
        {/* Always drawn, so the controls do not jump while a measure's rows load. */}
        <SearchControl
          label="Find a council"
          value={councilQuery}
          placeholder={selectedArea ? selectedArea.name : "Type a council name"}
          suggestions={councilMatches}
          note={councilNote}
          onChange={setCouncilQuery}
          onPick={(opt) => {
            setCouncilQuery("");
            update({ area: opt.value });
          }}
        />
        <ResetButton
          onClick={() => {
            setCouncilQuery("");
            update({ mapMeasure: "one_person_share", area: "" });
          }}
        />
      </ControlRow>
    );
  } else if (view === "data") {
    controls = (
      <ControlRow>
        <MenuControl
          label="Dataset"
          value={dataset}
          options={DATASET_MENU}
          onChange={(v) => update({ dataset: v as DatasetId })}
        />
        <ResetButton onClick={() => update({ dataset: "households" })} />
      </ControlRow>
    );
  } else if (view === "apart" && live === "alone") {
    // Living alone: Show + From + To (mirror always draws both sexes).
    controls = (
      <ControlRow>
        <MenuControl
          label="Show"
          value={live}
          options={LIVING_MENU}
          onChange={(v) => update({ live: v as LivingMeasure, split: "", from: "" })}
        />
        <MenuControl
          label="From"
          value={fromValue}
          options={aloneYearOptions}
          onChange={(v) => update({ from: v })}
        />
        <MenuControl
          label="To"
          value={splitValue}
          options={aloneYearOptions}
          onChange={(v) => update({ split: v })}
        />
        <ResetButton
          onClick={() =>
            update({
              live: DEFAULTS.live,
              split: "",
              from: "",
            })
          }
        />
      </ControlRow>
    );
  } else {
    const first =
      view === "formation" ? (
        <MenuControl
          label="Measure"
          value={family}
          options={FAMILY_MENU}
          onChange={(v) => update({ family: v as FamilyMeasure, split: "", from: "" })}
        />
      ) : view === "partnerships" ? (
        <MenuControl
          label="Measure"
          value={partner}
          options={PARTNERSHIP_MENU}
          onChange={(v) => update({ partner: v as PartnershipMeasure, split: "", from: "" })}
        />
      ) : (
        <MenuControl
          label="Show"
          value={live}
          options={LIVING_MENU}
          onChange={(v) => update({ live: v as LivingMeasure, split: "", from: "" })}
        />
      );
    controls = (
      <ControlRow>
        {first}
        {splitOptions.length > 0 ? (
          <MenuControl
            label={splitLabel}
            value={splitValue}
            options={splitOptions}
            onChange={(v) => update({ split: v })}
          />
        ) : null}
        <ResetButton
          onClick={() =>
            update({
              family: DEFAULTS.family,
              partner: DEFAULTS.partner,
              live: DEFAULTS.live,
              split: "",
              from: "",
            })
          }
        />
      </ControlRow>
    );
  }

  // ---------- the stage: figures, notes foot and body for the chosen view ----------
  const anatomyLabel = ANATOMY_OPTIONS.find((o) => o.value === anatomy)?.label ?? anatomy;
  let stage: StageParts;
  let meta: string | undefined;

  if (guideOn) {
    // Household type › Graphic: the households field guide (Energy field guide pattern). Census 2021, England and Wales;
    // the nine specimens split the published total exactly.
    const guide = guideRows.status === "ready" ? householdGuide(guideRows.rows, composition) : null;
    stage = {
      figures,
      foot: (
        <FigureRecord
          source={formatSource("ONS", "Census 2021 household composition (TS003)", "England and Wales", "2021")}
          definition="Households in England and Wales on Census Day, 21 March 2021, by who lives together. Every household is in exactly one type."
          method={[
            "Types join the published Census cells: married, civil partner and cohabiting couples are counted together, and one-person households of every age are one type.",
            "The drawings show who lives together. They do not measure anything.",
            peopleSource(PEOPLE_SOURCE.censusCompositionExtended),
          ]}
          terms={peopleTerms("households", "anatomy-guide")}
          dataHref="/data#people-society"
        />
      ),
      body:
        guideRows.status === "loading" || guideRows.status === "idle" ? (
          <EmptyStage label="Loading">Census 2021 household composition is on its way.</EmptyStage>
        ) : guide ? (
          <HouseholdsFieldGuide
            total={guide.total}
            specimens={guide.specimens}
            focus={state.split || null}
            onSelect={(id) => update({ split: id ?? "" })}
          />
        ) : (
          <EmptyStage label="Not available">Census 2021 household composition is not loaded from the cloud yet.</EmptyStage>
        ),
    };
    meta = "England and Wales – Census 2021";
  } else if (view === "anatomy") {
    // Regional lines wait for their own rows; the UK lines are already in the page.
    const regionGate = regional ? gateRows(regionRows, `${placeLabel} households and families`) : null;
    const hasData = shownSeries.some((s0) => s0.points.length > 0);
    const anatomyFoot = regional ? regionFoot : lfsFoot;
    stage = {
      figures,
      foot: anatomyFoot,
      body:
        regionGate ??
        (hasData ? (
          <div className={s.stack}>
            <section className={s.panel}>
              <h3 className={t.stageTitle}>
                {anatomyLabel} – {regional ? placeLabel : "United Kingdom"} – {spanLabel(shownSeries) || yearLabel} – LFS estimate
              </h3>
              <TimeChart
                key={`hh-${anatomy}-${placeCode}`}
                series={shownSeries}
                cadence="annual"
                format={fmtPeopleCompact}
                label={`${anatomyLabel} over time, ${regional ? placeLabel : "United Kingdom"}`}
                showTable={false}
              />
            </section>
          </div>
        ) : (
          <EmptyStage label="Not available">
            {regional
              ? `No ${anatomyLabel.toLowerCase()} figures are published for ${placeLabel}.`
              : "Families and households observations are not loaded from the cloud yet."}
          </EmptyStage>
        )),
    };
    const metaYear = regional ? regionYear : yearLabel === "—" ? "" : yearLabel;
    meta = `${regional ? placeLabel : "United Kingdom"} – LFS${metaYear ? ` – ${metaYear}` : ""}`;
  } else if (view === "atlas") {
    const mapLoading =
      (sizeMap && sizeRows.status === "loading") ||
      (extMap && (extPart.status === "loading" || extTotal.status === "loading"));
    const waiting = mapLoading ? (
      <EmptyStage label="Loading">
        {extMap ? "Census 2021 household composition by family type is" : "Census 2021 household size is"} on its way.
      </EmptyStage>
    ) : null;

    // The chosen council's own record. A code in the link that is not one of this measure's councils says so
    // instead of drawing nothing.
    const staleArea = area !== "" && !selectedArea && mapAreas.length > 0;
    const dependentGate = area !== "" ? dependentRows.status : "idle";
    const dependent = area !== "" ? dependentChildrenByCount(dependentRows.rows, area) : [];
    const dependentRowsOut: ReadoutRow[] =
      dependentGate === "loading"
        ? [{ label: "Households with dependent children", value: "Loading" }]
        : dependent.some((d) => d.value != null)
          ? dependent.map((d) => ({ label: d.label, value: d.value != null ? fmtPeople(d.value) : "Not published" }))
          : [{ label: "Households with dependent children", value: "Not available" }];
    const notDrawn = selectedArea != null && pack.geometry != null && !shapeCodes.has(selectedArea.code);
    const focusName = selectedArea?.name ?? shapeNames.get(area) ?? area;

    stage = {
      figures: mapFigures,
      foot: mapFoot,
      body:
        waiting ??
        (mapAreas.length > 0 ? (
          <div className={s.stack}>
            <section className={s.panel}>
              <h3 className={t.stageTitle}>
                Local authorities – {measureLabel.toLowerCase()} – Census Day 2021
              </h3>
              {pack.geometry && pack.places ? (
                <AreaMap
                  shapes={pack.geometry.shapes}
                  areas={mapAreas}
                  month={0}
                  measure={breakMeasure}
                  mode="price"
                  selected={area}
                  comparison=""
                  onSelect={(code) => update({ area: code === area ? "" : code })}
                  compact
                  hoverOnly
                  boundaries={{ tiles: CENSUS_2021_TILES, places: pack.places }}
                  coverage={`Local authorities – England and Wales – ${boundaryLabel ? `ONS ${boundaryLabel} boundaries` : "ONS boundaries"}`}
                  mapLabel={`Map of England and Wales local authorities, shaded by ${measureLabel.toLowerCase()}.`}
                />
              ) : (
                <EmptyStage label="Map unavailable">
                  Local-authority boundaries did not load with this domain pack. Refresh the page. The
                  ranking and the council search below still work.
                </EmptyStage>
              )}
              <MapLegend
                title={measureLabel}
                thresholds={breaks(breakMeasure, "price")}
                format={fmtPct}
                // The hatched "No figure" swatch only appears while a drawn council really has none.
                extras={blank > 0 ? [{ mark: "missing", label: "No figure" }] : []}
              />
            </section>
            {selectedArea || staleArea ? (
              <aside className={s.stationRecord} aria-live="polite" aria-label="Place record">
                <div className={s.geoPanelHead}>
                  <p className="bo-label">In focus</p>
                  <button type="button" className={t.textButton} onClick={() => update({ area: "" })}>
                    Clear
                  </button>
                </div>
                {selectedArea ? (
                  <ReadoutCard
                    placement="inline"
                    head={`${selectedArea.name} – Census Day 2021`}
                    rows={[
                      ...(selectedRank > 0
                        ? [{ label: "Rank", value: `${selectedRank} of ${ranked.length}` }]
                        : []),
                      {
                        label: measureLabel,
                        value: selectedArea.values[0] != null ? fmtPct(selectedArea.values[0]) : "No figure",
                      },
                      ...(notDrawn ? [{ label: "On the map", value: "Not drawn: no matching boundary" }] : []),
                      ...dependentRowsOut,
                    ]}
                  />
                ) : (
                  <ReadoutCard
                    placement="inline"
                    head={`${focusName} – Census Day 2021`}
                    rows={[{ label: measureLabel, value: "No figure for this measure" }]}
                  />
                )}
              </aside>
            ) : null}
            {/* Ranked list is the readable twin of the map tones. Hide it while a council is in focus
                so the place record is the only secondary panel. */}
            {area === "" ? (
              <section className={s.panel}>
                <h3 className={t.stageTitle}>Highest readings – Census Day 2021</h3>
                <RankBars
                  label={`Local authorities by ${measureLabel.toLowerCase()}`}
                  rows={ranked.slice(0, 12)}
                  format={fmtPct}
                  onSelect={(id) => update({ area: id })}
                />
              </section>
            ) : null}
          </div>
        ) : (
          <EmptyStage label="Not available">
            {sizeMap
              ? "Census 2021 household size observations are not loaded from the cloud yet."
              : extMap
                ? "Census 2021 household composition by family type is not loaded from the cloud yet."
                : "Census 2021 household composition observations are not loaded from the cloud yet."}
          </EmptyStage>
        )),
    };
    meta = "England and Wales – Census Day 2021";
  } else if (view === "formation") {
    stage = familiesStage({
      measure: family,
      split: splitValue || "all",
      lfsRows: all,
      childRows,
    });
  } else if (view === "partnerships") {
    stage = partnershipsStage({
      measure: partner,
      split: splitValue || partnershipSplitDefault(partner),
      marriages: marriageRows,
      divorces: divorceRows,
      marital: maritalRows,
      married: marriedRows,
      civil: civilRows,
    });
  } else if (view === "apart") {
    stage = livingStage({
      measure: live,
      split: splitValue,
      year: live === "parents_by_age" ? Number(splitValue) || youngYears[0] || null : null,
      fromYear: live === "alone" && fromValue ? Number(fromValue) : null,
      toYear: live === "alone" && splitValue ? Number(splitValue) : null,
      young: mergeRows([youngAll, youngMen, youngWomen]),
      alone: aloneRows,
      arrangements: arrangementRows,
      pickedAge,
      onPickAge: setPickedAge,
    });
  } else if (dataset === "households") {
    // Data › Households and families: every row of the LFS table, not only the lines of one chart measure.
    // The reader sees the same names as the chart legends where there is one, and plain words otherwise.
    const chartKinds: readonly { id: string; label: string }[] = [...HOUSEHOLD_TYPE_KINDS, ...FAMILY_TYPE_KINDS, ...SIZE_KINDS];
    const kindLabel = (id: string) => chartKinds.find((k) => k.id === id)?.label ?? kindName(id);
    const rows = usableObs(all)
      .slice()
      .sort(
        (a, b) =>
          b.period_end.localeCompare(a.period_end) ||
          noteField(a.notes, "kind").localeCompare(noteField(b.notes, "kind")),
      );
    const dataYears = yearsDesc(rows);
    stage = {
      figures,
      foot: lfsFoot,
      body: rows.length ? (
        <div className={t.tableGroup}>
          <p className={t.stageTitle} id={titleId}>
            Households and families – United Kingdom – {dataYears.length ? `${dataYears[dataYears.length - 1]} to ${dataYears[0]}` : yearLabel} – LFS estimate
          </p>
          <div className={t.tableWrap}>
            <table className={t.table} aria-labelledby={titleId}>
              <thead>
                <tr>
                  <th scope="col">Year</th>
                  <th scope="col">Measure</th>
                  <th scope="col">Value</th>
                  <th scope="col">Unit</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={`${r.period_end}-${noteField(r.notes, "kind")}`}>
                    <th scope="row">{r.period_end.slice(0, 4)}</th>
                    <td>{kindLabel(noteField(r.notes, "kind"))}</td>
                    <td>
                      {r.value != null
                        ? noteField(r.notes, "kind") === "average_household_size"
                          ? r.value.toFixed(2)
                          : fmtPeople(r.value)
                        : "—"}
                    </td>
                    <td>{r.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <EmptyStage label="In preparation">Observations are not loaded yet.</EmptyStage>
      ),
    };
    meta = `United Kingdom – LFS – ${yearLabel}`;
  } else {
    stage = datasetStage({
      set: dataSet,
      data: dataRows,
      titleId,
      showAll: showAllRows,
      onShowAll: () => setShowAllRows(true),
    });
    meta = `${dataSet.geography} – ${dataSet.basis}`;
  }

  return (
    <>
      <ExplorerHead views={VIEWS} view={view} onView={(id) => update({ view: id, split: "" })} />
      <FigureStrip figures={stage.figures} />
      {controls}
      <Stage title={VIEWS.find((v) => v.id === view)?.label ?? "Households"} meta={meta} foot={stage.foot}>
        {stage.body}
      </Stage>
    </>
  );
}
