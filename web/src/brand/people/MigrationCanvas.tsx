"use client";

/**
 * People Domain 02 — Migration & Mobility (functional shell).
 *
 * View **ids** are stable share links. **Labels** are plain public words — not
 * Notion experience titles. Coverage maps to research areas, not tab count:
 * - ledger → international flows (+ nationality characteristics)
 * - journeys → Within Britain: internal moves (E&W); View = Map | Between places | Ages
 * - residents → Born abroad: census resident stocks; View = Birthplace (E&W + NI map) | Where they live | Stands out | Passports | Year of arrival
 * - routes → immigration-system admin events
 * - data → observation tables
 * Historical continuity sits on the international series; People 01 owns
 * population-contribution Follows (not a Migration tab).
 */

import { useCallback, useId, useMemo, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ChangeRows, RankBars, TimeChart, type ChartSeries } from "../instrument/TimeChart";
import { ToneGrid } from "../instrument/ToneGrid";
import { TwoWayLedger } from "./TwoWayLedger";
import { FlowTail } from "./FlowTail";
import { BirthDetailedTable, HistoricalTable, HistoryUnavailable, NameMatchTable } from "./MigrationRefTables";
import { BirthplaceSquares } from "./BirthplaceSquares";
import { BirthplaceTopCountries } from "./BirthplaceTopCountries";
import { useBirthPlaceTop } from "./useBirthPlaceTop";
import { bandTotals, topPartners } from "./internal-age-sex";
import { useInternalAgeSexPack } from "./useInternalAgeSexPack";
import { useIndicatorSlice } from "./useIndicatorSlice";
import { AgeBandFlowsTable, NationalityBoardTable } from "./MigrationDataNationality";
import { NationalityBoard } from "./MigrationNationalityBoard";
import { ArrivalLayers, type ArrivalPlace } from "./ArrivalLayers";
import { AreaMap } from "../housing/atlas/AreaMap";
import { breaks } from "../housing/atlas/model";
import { MapLegend } from "../map/MapLegend";
import { ReadoutCard } from "../instrument/ReadoutCard";
import { PlaceThreads, type ThreadPick } from "../instrument/PlaceThreads";
import { countryIconShape, regionIconShape } from "../map/PlaceIcon";
import { REGION_SHAPES, UK_NATION_SHAPES } from "../map/RegionMap";
import { LabelledColumns } from "../instrument/LabelledColumns";
import type { PrintOption } from "../PrintSelect";
import {
  ControlRow,
  EmptyStage,
  ExplorerHead,
  FigureRecord,
  FigureStrip,
  MenuControl,
  ResetButton,
  Stage,
  explorerClasses as t,
  formatSource,
  type ExplorerFigure,
  type ExplorerView,
} from "../template";
import s from "../energy/generation.module.css";
import { PEOPLE_SOURCE, peopleSource } from "./citations";
import { peopleTerms } from "./terms";
import {
  ADMIN_KIND_OPTIONS,
  ADMIN_PERIOD_OPTIONS,
  CENSUS_ARRIVAL_OPTIONS,
  CENSUS_KIND_OPTIONS,
  CENSUS_PASSPORT_OPTIONS,
  AGE_BAND_KINDS,
  AGE_SEX_GROUP_OPTIONS,
  AGE_SEX_SEX_OPTIONS,
  INTERNAL_AGE_OPTIONS,
  INTERNAL_SEX_OPTIONS,
  NATIONALITY_FIRST_YEAR,
  NATIONALITY_FLOW_OPTIONS,
  NATIONALITY_GROUP_OPTIONS,
  NATIONALITY_LATEST_YEAR,
  NATIONALITY_OPTIONS,
  NATIONALITY_REASON_OPTIONS,
  NATIONALITY_YEARS,
  NI_CENSUS_KIND_OPTIONS,
  REASON_CHART_KINDS,
  REASON_FLOW_OPTIONS,
  REASON_GROUP_OPTIONS,
  RESIDENT_NATION_OPTIONS,
  adminKindLabel,
  adminPeriodLabel,
  ageSexGroupLabel,
  censusArrivalLabel,
  censusKindLabel,
  censusPassportLabel,
  censusShare,
  coerceBirthKind,
  residentMeasureLabel,
  residentNationLabel,
  filterAdminKind,
  filterAdminPeriod,
  filterAgeSexAge,
  filterAgeSexFlow,
  filterAgeSexGroup,
  filterAgeSexSex,
  filterCensusKind,
  filterCensusLevel,
  filterInternalKind,
  filterInternalLevel,
  filterNationality,
  filterReasonFlow,
  filterReasonGroup,
  filterReasonKind,
  fmtPeople,
  fmtPeopleCompact,
  internalAgeLabel,
  latestRow,
  nationalityBoard,
  nationalityFlowLabel,
  nationalityGroupLabel,
  nationalityLabel,
  nationalityReasonLabel,
  nationalityReasonsFor,
  nationalityYearLabel,
  reasonGroupLabel,
  historySeries,
  HISTORY_FLOW_OPTIONS,
  HISTORY_GROUP_OPTIONS,
  type HistoryFlow,
  ltimAgeGrid,
  OD_LEVEL_OPTIONS,
  FLOW_DIRECTION_OPTIONS,
  REGION_TILES,
  LONDON_TILES,
  laFlowIndex,
  laOutflows,
  mapCode,
  type OdLevel,
  type FlowDirection,
  usableObs,
  yePeriodLabel,
  yePoints,
  type AdminKind,
  type AdminPeriod,
  type AgeSexGroup,
  type AgeSexSex,
  type CensusArrivalKind,
  type CensusBirthKind,
  type CensusPassportKind,
  type CensusPlace,
  type NiCensusBirthKind,
  type ResidentBirthKind,
  type ResidentMeasure,
  type ResidentNation,
  type InternalAgeBand,
  type InternalKind,
  type InternalPlace,
  type JourneyLens,
  type LedgerLens,
  type MigrationNationality,
  type NationalityFlow,
  type NationalityGroup,
  type NationalityReason,
  type ReasonFlow,
  type ReasonGroup,
  type VisaRoute,
  BIRTH_EW_CODE,
  VISA_PERIOD_ENDS,
  VISA_ROUTE_OPTIONS,
  visaBoard,
  visaPeriodLabel,
  visaRouteLabel,
  BORN_KIND_OPTIONS,
  BORN_MEASURE,
  asBornKind,
  bornCoverage,
  censusDistrictFor,
  censusMapCode,
} from "./migration-model";
import type { Observation } from "@/lib/api";
import { filterGeo, filterKind } from "./population-model";
import type { MigrationPack } from "./types";

/**
 * One view per tab (owner, 2026-12-02): the old Breakdown menu became Over time / Reasons / Ages,
 * Visas and asylum split in two, Earlier records moved under Over time › Period. Old share links
 * (`lens=`, `view=routes`, `view=history`, `nshow=`) are read by `asTab` and land on the new tab.
 * Within Britain and Residents move to their own People domains in later steps.
 */
/**
 * Tab order follows the questions (owner, 2026-12-02): how many come and go → who they are
 * (nationality, age) → why they come and by which route (reason, visas, asylum) → moves within
 * Britain → who lives here having been born abroad → Data.
 */
const VIEWS: ExplorerView[] = [
  { id: "ledger", label: "Over time" },
  { id: "nationalities", label: "Nationalities" },
  { id: "ages", label: "Ages" },
  { id: "reasons", label: "Reasons" },
  { id: "visas", label: "Visas" },
  { id: "asylum", label: "Asylum" },
  { id: "journeys", label: "Within Britain" },
  { id: "residents", label: "Born abroad" },
  { id: "data", label: "Data" },
];

/**
 * Within Britain and Born abroad keep one View menu each (owner, 2026-12-02: folded back into
 * Migration and mobility after a short-lived split into their own People domains). URL keys
 * `jlens` / `rm` are the ones old share links already use.
 */
const MOVING_SERIES = new Set(["internal", "internal-age", "internal-od", "internal-la-age-sex"]);
const JOURNEY_VIEW_MENU: PrintOption<JourneyLens>[] = [
  { value: "totals", label: "Map" },
  { value: "od", label: "Between places" },
  { value: "age", label: "Ages" },
];
const RESIDENT_VIEW_MENU: PrintOption<ResidentMeasure>[] = [
  { value: "birth", label: "Birthplace" },
  { value: "lives", label: "Where they live" },
  { value: "standout", label: "Stands out" },
  { value: "passport", label: "Passports" },
  { value: "arrival", label: "Year of arrival" },
];
const BORN_KIND_MENU: PrintOption<ResidentBirthKind>[] = BORN_KIND_OPTIONS.map((o) => ({ value: o.value, label: o.label }));

function asJourneyView(raw: string | null): JourneyLens {
  return raw === "od" || raw === "age" ? raw : "totals";
}

function asResidentView(raw: string | null): ResidentMeasure {
  return raw === "lives" || raw === "standout" || raw === "passport" || raw === "arrival" ? raw : "birth";
}

/** Where they live › the picked end, kept in the URL as `bpick=l:IND` (a country of birth) or `r:E12000007` (a region). */
function asThreadPick(raw: string | null): ThreadPick | null {
  const m = /^([lr]):([A-Z0-9]+)$/.exec(raw ?? "");
  return m ? { side: m[1] === "l" ? "left" : "right", id: m[2]! } : null;
}
const threadPickParam = (p: ThreadPick) => `${p.side === "left" ? "l" : "r"}:${p.id}`;
type ThreadsShown = "pick" | "all";
const THREADS_MENU: PrintOption<ThreadsShown>[] = [
  { value: "pick", label: "Chosen place" },
  { value: "all", label: "All" },
];

/** A Born abroad pick from the list or map: regions and Wales open from the server pack, districts load on demand. */
const isRegionPick = (code: string) => /^(E12|W92|K04)/.test(code);

type LedgerPeriod = "admin" | "survey";
const LEDGER_PERIOD_MENU: PrintOption<LedgerPeriod>[] = [
  { value: "admin", label: "From 2012" },
  { value: "survey", label: "1991 to 2019 (survey)" },
];

/** Tabs that are one stage of a shared view: Reasons / Ages are ledger lenses, Visas / Asylum are routes. */
function stageView(tab: string, period: LedgerPeriod): string {
  if (tab === "reasons" || tab === "ages") return "ledger";
  if (tab === "visas" || tab === "asylum") return "routes";
  if (tab === "ledger" && period === "survey") return "history";
  return tab;
}

function tabLens(tab: string): LedgerLens {
  return tab === "reasons" ? "reason" : tab === "ages" ? "age" : "nationality";
}

const ASYLUM_KINDS: ReadonlySet<AdminKind> = new Set<AdminKind>([
  "asylum_claims",
  "asylum_initial_decisions",
  "asylum_grants",
  "asylum_refusals",
  "asylum_awaiting",
  "asylum_grant_rate",
]);

/** Keep the route inside the tab: Visas never shows an asylum measure, Asylum never a visa. */
function routeForTab(tab: string, kind: AdminKind): AdminKind {
  if (tab === "asylum" && !ASYLUM_KINDS.has(kind)) return "asylum_claims";
  if (tab === "visas" && ASYLUM_KINDS.has(kind)) return "work_visa_grants";
  return kind;
}

/** By age grid: magnitude breaks (people) — same steps for gains and losses. */
const AGE_GRID_BREAKS = [2500, 10000, 25000, 50000, 100000, 150000];
const fmtSignedCompact = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${fmtPeopleCompact(Math.abs(v))}`;

const ROUTE_LABEL: Record<string, string> = { work: "Work", study: "Study", family: "Family", visitor: "Visitor", other: "Other" };

const NAT_OPTIONS: PrintOption<MigrationNationality>[] = NATIONALITY_OPTIONS.map((o) => ({
  value: o.value,
  label: o.label,
}));

const REASON_GROUP_MENU: PrintOption<ReasonGroup>[] = REASON_GROUP_OPTIONS.map((o) => ({
  value: o.value,
  label: o.label,
}));

const REASON_FLOW_MENU: PrintOption<ReasonFlow>[] = REASON_FLOW_OPTIONS.map((o) => ({
  value: o.value,
  label: o.label,
}));

const NAT_GROUP_MENU: PrintOption<NationalityGroup>[] = NATIONALITY_GROUP_OPTIONS.map((o) => ({
  value: o.value,
  label: o.label,
}));

const NAT_FLOW_MENU: PrintOption<NationalityFlow>[] = NATIONALITY_FLOW_OPTIONS.map((o) => ({
  value: o.value,
  label: o.label,
}));

const NAT_YEAR_MENU: PrintOption<string>[] = NATIONALITY_YEARS.map((y) => ({
  value: String(y),
  label: nationalityYearLabel(y, true),
}));

function natReasonMenu(group: NationalityGroup): PrintOption<NationalityReason>[] {
  const allowed = nationalityReasonsFor(group);
  return NATIONALITY_REASON_OPTIONS.filter((o) => allowed.includes(o.value)).map((o) => ({
    value: o.value,
    label: o.label,
  }));
}

const AGE_GROUP_MENU: PrintOption<AgeSexGroup>[] = AGE_SEX_GROUP_OPTIONS.map((o) => ({
  value: o.value,
  label: o.label,
}));

const AGE_SEX_MENU: PrintOption<AgeSexSex>[] = AGE_SEX_SEX_OPTIONS.map((o) => ({
  value: o.value,
  label: o.label,
}));

const PLACE_OPTIONS: PrintOption<InternalPlace>[] = [
  { value: "region", label: "Regions and Wales" },
  { value: "la", label: "Local authorities" },
];

const KIND_OPTIONS: PrintOption<InternalKind>[] = [
  { value: "net", label: "Net" },
  { value: "inflow", label: "Inflow" },
  { value: "outflow", label: "Outflow" },
];

const INTERNAL_AGE_MENU: PrintOption<InternalAgeBand>[] = INTERNAL_AGE_OPTIONS.map((o) => ({
  value: o.value,
  label: o.label,
}));

const INTERNAL_SEX_MENU: PrintOption<AgeSexSex>[] = INTERNAL_SEX_OPTIONS.map((o) => ({
  value: o.value,
  label: o.label,
}));

const DATA_SERIES: PrintOption<string>[] = [
  { value: "immigration", label: "Long-term immigration" },
  { value: "emigration", label: "Long-term emigration" },
  { value: "net", label: "Net international migration" },
  { value: "uncertainty", label: "LTIM uncertainty intervals" },
  { value: "reason", label: "LTIM by reason" },
  { value: "age-sex", label: "LTIM by age and sex" },
  { value: "nationality", label: "LTIM top ten nationalities" },
  { value: "internal", label: "Internal migration (E&W)" },
  { value: "internal-age", label: "Internal by age and sex" },
  { value: "internal-od", label: "Internal region OD" },
  { value: "home-office", label: "Home Office admin routes" },
  { value: "census-birth", label: "Census country of birth" },
  { value: "census-passports", label: "Census passports held" },
  { value: "census-arrival", label: "Census year of arrival" },
  { value: "components", label: "Mid-year components (People 01)" },
  { value: "census-birth-detailed", label: "Census country of birth (detailed)" },
  { value: "ltim-historical", label: "LTIM earlier records (survey, to 2019)" },
  { value: "name-matches", label: "Nationality name matches" },
  { value: "visas-nationality", label: "Home Office visas by nationality" },
  { value: "asylum-nationality", label: "Home Office asylum claims by nationality" },
  { value: "internal-la-age-sex", label: "Internal LA to LA by age and sex" },
];
const DATA_PLACE_MENU: PrintOption<string>[] = [
  { value: "K04000001", label: "England and Wales" },
  { value: "E92000001", label: "England" },
  { value: "W92000004", label: "Wales" },
  { value: "E12000001", label: "North East" },
  { value: "E12000002", label: "North West" },
  { value: "E12000003", label: "Yorkshire and The Humber" },
  { value: "E12000004", label: "East Midlands" },
  { value: "E12000005", label: "West Midlands" },
  { value: "E12000006", label: "East of England" },
  { value: "E12000007", label: "London" },
  { value: "E12000008", label: "South East" },
  { value: "E12000009", label: "South West" },
];
const HIST_EDITION_MENU: PrintOption<"old" | "new">[] = [
  { value: "old", label: "Older groups, 1991 to 2015" },
  { value: "new", label: "Newer groups, 2004 to 2019" },
];
const MATCH_SOURCE_MENU: PrintOption<"all" | "ltim" | "home_office">[] = [
  { value: "all", label: "All" },
  { value: "ltim", label: "ONS nationalities" },
  { value: "home_office", label: "Home Office nationalities" },
];

const ADMIN_KIND_MENU: PrintOption<AdminKind>[] = ADMIN_KIND_OPTIONS.map((o) => ({
  value: o.value,
  label: o.label,
}));
const VISA_KIND_MENU = ADMIN_KIND_MENU.filter((o) => !ASYLUM_KINDS.has(o.value));
const ASYLUM_KIND_MENU = ADMIN_KIND_MENU.filter((o) => ASYLUM_KINDS.has(o.value));

/** Last entry of the Route / Measure menu: switches the tab body to the nationality board. */
const BY_NATIONALITY = "by_nationality";
type RouteChoice = AdminKind | typeof BY_NATIONALITY;
const VISA_ROUTE_MENU: PrintOption<RouteChoice>[] = [
  ...VISA_KIND_MENU,
  { value: BY_NATIONALITY, label: "Grants by nationality" },
];
const ASYLUM_ROUTE_MENU: PrintOption<RouteChoice>[] = [
  ...ASYLUM_KIND_MENU,
  { value: BY_NATIONALITY, label: "Claims by nationality" },
];

const ADMIN_PERIOD_MENU: PrintOption<AdminPeriod>[] = ADMIN_PERIOD_OPTIONS.map((o) => ({
  value: o.value,
  label: o.label,
}));

const CENSUS_KIND_MENU: PrintOption<CensusBirthKind>[] = CENSUS_KIND_OPTIONS.map((o) => ({
  value: o.value,
  label: o.label,
}));

const NI_CENSUS_KIND_MENU: PrintOption<NiCensusBirthKind>[] = NI_CENSUS_KIND_OPTIONS.map((o) => ({
  value: o.value,
  label: o.label,
}));

const CENSUS_PASSPORT_MENU: PrintOption<CensusPassportKind>[] = CENSUS_PASSPORT_OPTIONS.map((o) => ({
  value: o.value,
  label: o.label,
}));

const CENSUS_ARRIVAL_MENU: PrintOption<CensusArrivalKind>[] = CENSUS_ARRIVAL_OPTIONS.map((o) => ({
  value: o.value,
  label: o.label,
}));

const RESIDENT_NATION_MENU: PrintOption<ResidentNation>[] = RESIDENT_NATION_OPTIONS.map((o) => ({
  value: o.value,
  label: o.label,
}));

const CENSUS_PLACE_MENU: PrintOption<CensusPlace>[] = [
  { value: "region", label: "Regions and Wales" },
  { value: "la", label: "Local authorities" },
];

const NI_CENSUS_PLACE_MENU: PrintOption<CensusPlace>[] = [
  { value: "la", label: "Local government districts" },
];

function asNationality(raw: string | null): MigrationNationality {
  if (raw === "british" || raw === "eu_plus" || raw === "non_eu_plus") return raw;
  return "all";
}

/** Tab from the URL, including share links made before the split (2026-12-02). */
function asTab(params: URLSearchParams): string {
  const raw = params.get("view");
  if (raw === "ledger" || raw === null) {
    const lens = params.get("lens");
    if (lens === "reason") return "reasons";
    if (lens === "age") return "ages";
    return "ledger";
  }
  if (raw === "routes") return ASYLUM_KINDS.has(params.get("route") as AdminKind) ? "asylum" : "visas";
  if (raw === "history") return "ledger";
  if (VIEWS.some((v) => v.id === raw)) return raw;
  return "ledger";
}

function asPlace(raw: string | null): InternalPlace {
  return raw === "la" ? "la" : "region";
}

function asKind(raw: string | null): InternalKind {
  if (raw === "inflow" || raw === "outflow") return raw;
  return "net";
}

function asAdminKind(raw: string | null): AdminKind {
  if (ADMIN_KIND_OPTIONS.some((o) => o.value === raw)) return raw as AdminKind;
  return "work_visa_grants";
}

function asVisaRoute(raw: string | null): VisaRoute {
  return VISA_ROUTE_OPTIONS.some((o) => o.value === raw) ? (raw as VisaRoute) : "work";
}

function asAdminPeriod(raw: string | null): AdminPeriod {
  return raw === "calendar" ? "calendar" : "year_ending";
}

function asCensusKind(raw: string | null): ResidentBirthKind {
  if (
    CENSUS_KIND_OPTIONS.some((o) => o.value === raw) ||
    NI_CENSUS_KIND_OPTIONS.some((o) => o.value === raw)
  ) {
    return raw as ResidentBirthKind;
  }
  return "non_uk_born";
}

function asResidentNation(raw: string | null): ResidentNation {
  return raw === "northern_ireland" ? "northern_ireland" : "england_wales";
}

function asCensusPassport(raw: string | null): CensusPassportKind {
  if (CENSUS_PASSPORT_OPTIONS.some((o) => o.value === raw)) return raw as CensusPassportKind;
  return "non_uk";
}

function asCensusArrival(raw: string | null): CensusArrivalKind {
  if (CENSUS_ARRIVAL_OPTIONS.some((o) => o.value === raw)) return raw as CensusArrivalKind;
  return "arrived_2017_onwards";
}

function asCensusPlace(raw: string | null): CensusPlace {
  return raw === "la" ? "la" : "region";
}

function asNatGroup(raw: string | null): NationalityGroup {
  if (NATIONALITY_GROUP_OPTIONS.some((o) => o.value === raw)) return raw as NationalityGroup;
  return "non_eu_plus";
}

function asNatFlow(raw: string | null): NationalityFlow {
  return raw === "emigration" ? "emigration" : "immigration";
}

/** A reason the group does not publish falls back to the total. */
function asNatReason(raw: string | null, group: NationalityGroup): NationalityReason {
  const allowed = nationalityReasonsFor(group);
  return allowed.includes(raw as NationalityReason) ? (raw as NationalityReason) : "all";
}

function asNatYear(raw: string | null): number {
  const year = Number(raw);
  return NATIONALITY_YEARS.some((y) => y === year) ? year : NATIONALITY_LATEST_YEAR;
}

function asAgeGroup(raw: string | null): AgeSexGroup {
  if (AGE_SEX_GROUP_OPTIONS.some((o) => o.value === raw)) return raw as AgeSexGroup;
  return "non_eu_plus";
}

function asAgeSex(raw: string | null): AgeSexSex {
  if (AGE_SEX_SEX_OPTIONS.some((o) => o.value === raw)) return raw as AgeSexSex;
  return "all";
}

function asInternalAge(raw: string | null): InternalAgeBand {
  if (INTERNAL_AGE_OPTIONS.some((o) => o.value === raw)) return raw as InternalAgeBand;
  return "20_24";
}

function asReasonGroup(raw: string | null): ReasonGroup {
  if (REASON_GROUP_OPTIONS.some((o) => o.value === raw)) return raw as ReasonGroup;
  return "non_eu_plus";
}

function asReasonFlow(raw: string | null): ReasonFlow {
  if (REASON_FLOW_OPTIONS.some((o) => o.value === raw)) return raw as ReasonFlow;
  return "immigration";
}

export function MigrationCanvas({ pack }: { pack: MigrationPack }) {
  const views = VIEWS;
  const pathname = usePathname();
  const params = useSearchParams();
  const titleId = useId();

  const [tab, setTab] = useState(() => asTab(params));
  /** Over time › Period: admin-based ledger from 2012, or the survey years 1991–2019 (never joined). */
  const [ledgerPeriod, setLedgerPeriod] = useState<LedgerPeriod>(() =>
    params.get("ltper") === "survey" || params.get("view") === "history" ? "survey" : "admin",
  );
  /** The stage the tab draws; Reasons / Ages / Visas / Asylum / survey years reuse shared views. */
  const view = stageView(tab, ledgerPeriod);
  const lens = tabLens(tab);
  const [nationality, setNationality] = useState<MigrationNationality>(() =>
    asNationality(params.get("nat")),
  );
  const [reasonGroup, setReasonGroup] = useState<ReasonGroup>(() =>
    asReasonGroup(params.get("rgroup")),
  );
  const [reasonFlow, setReasonFlow] = useState<ReasonFlow>(() =>
    asReasonFlow(params.get("rflow")),
  );
  const [ageGroup, setAgeGroup] = useState<AgeSexGroup>(() => asAgeGroup(params.get("agroup")));
  const [ageSex, setAgeSex] = useState<AgeSexSex>(() => asAgeSex(params.get("asex")));
  const [natGroup, setNatGroup] = useState<NationalityGroup>(() => asNatGroup(params.get("ngroup")));
  const [natFlow, setNatFlow] = useState<NationalityFlow>(() => asNatFlow(params.get("nflow")));
  const [natReason, setNatReason] = useState<NationalityReason>(() =>
    asNatReason(params.get("nreason"), asNatGroup(params.get("ngroup"))),
  );
  const [natYear, setNatYear] = useState<number>(() => asNatYear(params.get("nperiod")));
  /** Data view: place for detailed birthplace, edition for earlier records, source for name matches. */
  const [dataPlace, setDataPlace] = useState(() => params.get("dplace") || "K04000001");
  const [histEdition, setHistEdition] = useState<"old" | "new">(() => (params.get("hed") === "new" ? "new" : "old"));
  const [matchSource, setMatchSource] = useState<"all" | "ltim" | "home_office">(() => {
    const raw = params.get("msrc");
    return raw === "ltim" || raw === "home_office" ? raw : "all";
  });
  /** Earlier records: flow and country group (groups both editions publish). */
  const [histFlow, setHistFlow] = useState<HistoryFlow>(() => {
    const raw = params.get("hflow");
    return raw === "immigration" || raw === "emigration" ? raw : "net";
  });
  const [histGroup, setHistGroup] = useState(() => {
    const raw = params.get("hgroup");
    return HISTORY_GROUP_OPTIONS.some((o) => o.value === raw) ? raw! : "all";
  });
  /** Nationalities: the top-ten board, or three separate counts for one nationality (lab study 10). */
  /** Selected country (ISO3) — shared with the map and the ranked list. */
  const [country, setCountry] = useState<string | null>(() => params.get("country"));
  const [dataSeries, setDataSeries] = useState(() => {
    const raw = params.get("series");
    return raw || "immigration";
  });
  /** Data › Home Office visas by nationality: one route at a time (never "All routes" by default). */
  const [dataVisaRoute, setDataVisaRoute] = useState<VisaRoute>(() => asVisaRoute(params.get("vroute")));
  /** Visas and Asylum: the over-time chart ("totals") or the nationality board (`hobreak=nationality`). */
  const [routeBreak, setRouteBreak] = useState<"totals" | "nationality">(() =>
    params.get("hobreak") === "nationality" ? "nationality" : "totals",
  );
  const [place, setPlace] = useState<InternalPlace>(() => asPlace(params.get("place")));
  const [kind, setKind] = useState<InternalKind>(() => asKind(params.get("kind")));
  /** Within Britain › View: Map (totals), Between places, Ages. */
  const [journeyLens, setJourneyLens] = useState<JourneyLens>(() => asJourneyView(params.get("jlens")));
  const [internalAge, setInternalAge] = useState<InternalAgeBand>(() =>
    asInternalAge(params.get("iage")),
  );
  const [internalSex, setInternalSex] = useState<AgeSexSex>(() => asAgeSex(params.get("isex")));
  const [odDest, setOdDest] = useState(() => params.get("odest") || "E12000007");
  /** OD matrix grain: region (T6 Postgres) or LA (T2 Storage pack). */
  const [odPlace, setOdPlace] = useState<OdLevel>(() => {
    const raw = params.get("odplace");
    return raw === "la" || raw === "london" ? raw : "region";
  });
  /** Moves into / out of the chosen place (Between places › Local authorities, and By age). */
  const [odDir, setOdDir] = useState<FlowDirection>(() => (params.get("odir") === "out" ? "out" : "in"));
  /** By age: the local authority whose age profile is shown (map code). */
  const [ageArea, setAgeArea] = useState(() => params.get("iarea") || "E09000030");
  const [adminKind, setAdminKind] = useState<AdminKind>(() =>
    routeForTab(asTab(params), asAdminKind(params.get("route"))),
  );
  const [adminPeriod, setAdminPeriod] = useState<AdminPeriod>(() =>
    asAdminPeriod(params.get("period")),
  );
  /** Born abroad › View: Birthplace, Stands out, Passports, Year of arrival. */
  const [residentMeasure, setResidentMeasure] = useState<ResidentMeasure>(() => asResidentView(params.get("rm")));
  const [residentNation, setResidentNation] = useState<ResidentNation>(() =>
    asResidentNation(params.get("rn")),
  );
  /** Residents › Birthplace: the region whose three largest countries of birth are shown (code); null shows England and Wales. */
  const [birthRegion, setBirthRegion] = useState<string | null>(() => params.get("brg"));
  /** Born abroad › Where they live: the picked country of birth or region; null opens on the largest birthplace. */
  const [bornPick, setBornPick] = useState<ThreadPick | null>(() => asThreadPick(params.get("bpick")));
  /** Where they live › Threads: the chosen place's only, or all of them behind it (`bthr=all`). */
  const [bornThreads, setBornThreads] = useState<ThreadsShown>(() => (params.get("bthr") === "all" ? "all" : "pick"));
  const [censusKind, setCensusKind] = useState<ResidentBirthKind>(() =>
    asTab(params) === "residents" && asResidentView(params.get("rm")) === "birth"
      ? asBornKind(params.get("birth"))
      : asCensusKind(params.get("birth")),
  );
  const [passportKind, setPassportKind] = useState<CensusPassportKind>(() =>
    asCensusPassport(params.get("pass")),
  );
  const [arrivalKind, setArrivalKind] = useState<CensusArrivalKind>(() =>
    asCensusArrival(params.get("yoa")),
  );
  /** Year of arrival: the local authority added beside England and Wales and the regions. */
  const [arrivalArea, setArrivalArea] = useState(() => params.get("carea") || "E06000008");
  const [arrivalSel, setArrivalSel] = useState(() => params.get("carea") || "K04000001");
  const [censusPlace, setCensusPlace] = useState<CensusPlace>(() =>
    asCensusPlace(params.get("cplace")),
  );

  const sync = useCallback(
    (next: {
      /** Tab id (VIEWS). */
      view?: string;
      ltper?: LedgerPeriod;
      nat?: MigrationNationality;
      rgroup?: ReasonGroup;
      rflow?: ReasonFlow;
      agroup?: AgeSexGroup;
      asex?: AgeSexSex;
      ngroup?: NationalityGroup;
      nflow?: NationalityFlow;
      nreason?: NationalityReason;
      nperiod?: number;
      hflow?: HistoryFlow;
      hgroup?: string;
      dplace?: string;
      hed?: "old" | "new";
      msrc?: "all" | "ltim" | "home_office";
      /** ISO3 of the selected country; `null` clears it. */
      country?: string | null;
      series?: string;
      place?: InternalPlace;
      kind?: InternalKind;
      iage?: InternalAgeBand;
      isex?: AgeSexSex;
      odest?: string;
      odplace?: OdLevel;
      odir?: FlowDirection;
      iarea?: string;
      route?: AdminKind;
      period?: AdminPeriod;
      vroute?: VisaRoute;
      hobreak?: "totals" | "nationality";
      rm?: ResidentMeasure;
      jlens?: JourneyLens;
      rn?: ResidentNation;
      birth?: ResidentBirthKind;
      pass?: CensusPassportKind;
      yoa?: CensusArrivalKind;
      cplace?: CensusPlace;
      carea?: string;
      /** Region or local authority code for Birthplace top countries; `null` clears it. */
      brg?: string | null;
      /** Where they live: picked end; `null` returns to the largest birthplace. */
      bpick?: ThreadPick | null;
      bthr?: ThreadsShown;
    }) => {
      const tb = next.view ?? tab;
      const lp = next.ltper ?? ledgerPeriod;
      const v = stageView(tb, lp);
      const ln = tabLens(tb);
      const ng = next.ngroup ?? natGroup;
      const nf = next.nflow ?? natFlow;
      // A reason the chosen group does not publish falls back to the total.
      const nr = asNatReason(next.nreason ?? natReason, ng);
      const ny = next.nperiod ?? natYear;
      const cty = "country" in next ? (next.country ?? null) : country;
      const nat = next.nat ?? nationality;
      const rg = next.rgroup ?? reasonGroup;
      const rf = next.rflow ?? reasonFlow;
      const ag = next.agroup ?? ageGroup;
      const ax = next.asex ?? ageSex;
      const ser = next.series ?? dataSeries;
      const vr = next.vroute ?? dataVisaRoute;
      const hb = next.hobreak ?? routeBreak;
      const pl = next.place ?? place;
      const kd = next.kind ?? kind;
      const jl = next.jlens ?? journeyLens;
      const ia = next.iage ?? internalAge;
      const ix = next.isex ?? internalSex;
      const od = next.odest ?? odDest;
      const odp = next.odplace ?? odPlace;
      const odir = next.odir ?? odDir;
      const iarea = next.iarea ?? ageArea;
      const route = routeForTab(tb, next.route ?? adminKind);
      const period = next.period ?? adminPeriod;
      const rm = next.rm ?? residentMeasure;
      // Passport / arrival stay E&W-only; the Birthplace tab maps both nations; Data's table can switch nation.
      let rn = next.rn ?? residentNation;
      if (rm === "passport" || rm === "arrival" || rm === "standout" || rm === "lives" || v === "residents") rn = "england_wales";
      const carea = next.carea ?? arrivalArea;
      // A region code is not a local authority code: changing the place level clears the pick.
      const placeChanged = next.cplace != null && next.cplace !== censusPlace;
      const brg = "brg" in next ? (next.brg ?? null) : placeChanged ? null : birthRegion;
      const birth = v === "residents" ? (next.birth ?? censusKind) : coerceBirthKind(next.birth ?? censusKind, rn);
      const pass = next.pass ?? passportKind;
      const yoa = next.yoa ?? arrivalKind;
      let cplace = next.cplace ?? censusPlace;
      if (rn === "northern_ireland" && cplace === "region") cplace = "la";
      const u = new URLSearchParams(window.location.search);
      u.set("domain", "migration");
      u.set("view", tb);
      u.delete("lens");
      u.delete("nshow");
      if (tb === "ledger" && lp === "survey") u.set("ltper", "survey");
      else u.delete("ltper");
      if (nat !== "all") u.set("nat", nat);
      else u.delete("nat");
      if (v === "nationalities" || (v === "data" && ser === "nationality")) {
        // Defaults stay out of the URL so shared links stay short.
        if (ng !== "non_eu_plus") u.set("ngroup", ng);
        else u.delete("ngroup");
        if (nf !== "immigration") u.set("nflow", nf);
        else u.delete("nflow");
        if (nr !== "all") u.set("nreason", nr);
        else u.delete("nreason");
        if (v === "nationalities" && ny !== NATIONALITY_LATEST_YEAR) u.set("nperiod", String(ny));
        else u.delete("nperiod");
        if (v === "nationalities" && cty) u.set("country", cty);
        else u.delete("country");
      } else {
        u.delete("ngroup");
        u.delete("nflow");
        u.delete("nreason");
        u.delete("nperiod");
        u.delete("country");
      }
      if (v === "ledger" || (v === "data" && (ser === "reason" || ser === "age-sex"))) {
        u.delete("cols");
        if (ln === "reason" || ser === "reason") {
          u.set("rgroup", rg);
          u.set("rflow", rf);
        } else {
          u.delete("rgroup");
          u.delete("rflow");
        }
        if (ln === "age" || ser === "age-sex") {
          u.set("agroup", ag);
          if (ax !== "all") u.set("asex", ax);
          else u.delete("asex");
          if (ln === "age" || ser === "age-sex") u.set("rflow", rf);
        } else {
          u.delete("agroup");
          u.delete("asex");
        }
      } else {
        u.delete("cols");
        u.delete("rgroup");
        u.delete("rflow");
        u.delete("agroup");
        u.delete("asex");
      }
      if (v === "data" && ser === "internal-la-age-sex") {
        u.delete("place");
        u.delete("kind");
        u.delete("jlens");
        u.delete("iage");
        u.delete("odest");
        u.delete("odplace");
        u.delete("odir");
        u.set("iarea", iarea);
        if (ix !== "all") u.set("isex", ix);
        else u.delete("isex");
      } else if (v === "journeys" || (v === "data" && (ser === "internal" || ser === "internal-age" || ser === "internal-od"))) {
        if (v === "journeys" && jl !== "totals") u.set("jlens", jl);
        else u.delete("jlens");
        if (jl === "od" || ser === "internal-od") {
          u.set("odest", od);
          if (odp !== "region") u.set("odplace", odp);
          else u.delete("odplace");
          if (odp === "la" && odir !== "in") u.set("odir", odir);
          else u.delete("odir");
          u.delete("iarea");
          u.delete("place");
          u.delete("kind");
          u.delete("iage");
          u.delete("isex");
        } else if (jl === "age" || ser === "internal-age") {
          u.set("place", pl);
          u.set("kind", kd);
          u.set("iage", ia);
          if (v === "journeys") u.set("iarea", iarea);
          else u.delete("iarea");
          if (v === "journeys" && odir !== "in") u.set("odir", odir);
          else u.delete("odir");
          if (ix !== "all") u.set("isex", ix);
          else u.delete("isex");
          u.delete("odest");
          u.delete("odplace");
        } else {
          u.set("place", pl);
          u.set("kind", kd);
          u.delete("iage");
          u.delete("isex");
          u.delete("odest");
          u.delete("odplace");
          u.delete("odir");
          u.delete("iarea");
        }
      } else {
        u.delete("place");
        u.delete("kind");
        u.delete("jlens");
        u.delete("iage");
        u.delete("isex");
        u.delete("odest");
        u.delete("odplace");
        u.delete("odir");
        u.delete("iarea");
      }
      if (v === "data" && ser === "visas-nationality" && vr !== "work") u.set("vroute", vr);
      else u.delete("vroute");
      if (v === "routes" && hb === "nationality") u.set("hobreak", "nationality");
      else u.delete("hobreak");
      if (v === "routes" || (v === "data" && (ser === "home-office" || ser === "visas-nationality" || ser === "asylum-nationality"))) {
        u.set("route", route);
        u.set("period", period);
      } else {
        u.delete("route");
        u.delete("period");
      }
      if (
        v === "residents" ||
        (v === "data" &&
          (ser === "census-birth" || ser === "census-passports" || ser === "census-arrival"))
      ) {
        if (v === "residents" && rm !== "birth") u.set("rm", rm);
        else u.delete("rm");
        if (
          rn !== "england_wales" &&
          (rm === "birth" || ser === "census-birth") &&
          !(rm === "passport" || ser === "census-passports") &&
          !(rm === "arrival" || ser === "census-arrival")
        ) {
          u.set("rn", rn);
        } else {
          u.delete("rn");
        }
        if (v === "residents" && (rm === "standout" || rm === "lives" || rm === "arrival" || rm === "birth")) u.delete("cplace");
        else u.set("cplace", cplace);
        if (v === "residents" && rm === "arrival") u.set("carea", carea);
        else u.delete("carea");
        if (v === "residents" && (rm === "standout" || rm === "lives")) {
          u.delete("birth");
          u.delete("pass");
          u.delete("yoa");
        } else if (rm === "passport" || ser === "census-passports") {
          u.set("pass", pass);
          u.delete("birth");
          u.delete("yoa");
        } else if (rm === "arrival" || ser === "census-arrival") {
          u.set("yoa", yoa);
          u.delete("birth");
          u.delete("pass");
        } else {
          u.set("birth", birth);
          u.delete("pass");
          u.delete("yoa");
        }
      } else {
        u.delete("rm");
        u.delete("rn");
        u.delete("birth");
        u.delete("pass");
        u.delete("yoa");
        u.delete("cplace");
        u.delete("carea");
      }
      // England-and-Wales birthplace (regions or local authorities) opens one place's top countries of birth;
      // NI and the other measures drop it.
      if (v === "residents" && rm === "birth" && rn !== "northern_ireland" && brg) u.set("brg", brg);
      else u.delete("brg");
      const bpick = "bpick" in next ? (next.bpick ?? null) : bornPick;
      if (v === "residents" && rm === "lives" && bpick) u.set("bpick", threadPickParam(bpick));
      else u.delete("bpick");
      const bthr = next.bthr ?? bornThreads;
      if (v === "residents" && rm === "lives" && bthr === "all") u.set("bthr", "all");
      else u.delete("bthr");
      const hf = next.hflow ?? histFlow;
      const hg = next.hgroup ?? histGroup;
      const dpl = next.dplace ?? dataPlace;
      const hed = next.hed ?? histEdition;
      const msrc = next.msrc ?? matchSource;
      if (((v === "history") || (v === "data" && ser === "ltim-historical")) && hf !== "net") u.set("hflow", hf);
      else u.delete("hflow");
      if (v === "data" && ser === "census-birth-detailed" && dpl !== "K04000001") u.set("dplace", dpl);
      else u.delete("dplace");
      if (v === "data" && ser === "ltim-historical" && hed !== "old") u.set("hed", hed);
      else u.delete("hed");
      if (v === "data" && ser === "name-matches" && msrc !== "all") u.set("msrc", msrc);
      else u.delete("msrc");
      if (v === "history" && hg !== "all") u.set("hgroup", hg);
      else u.delete("hgroup");
      if (v === "data" && ser) u.set("series", ser);
      else u.delete("series");
      window.history.replaceState(null, "", `${pathname}?${u}`);
      if (next.view != null) setTab(next.view);
      if (next.ltper != null) setLedgerPeriod(next.ltper);
      if (next.nat != null) setNationality(next.nat);
      if (next.rgroup != null) setReasonGroup(next.rgroup);
      if (next.rflow != null) setReasonFlow(next.rflow);
      if (next.agroup != null) setAgeGroup(next.agroup);
      if (next.asex != null) setAgeSex(next.asex);
      if (next.ngroup != null) setNatGroup(next.ngroup);
      if (next.nflow != null) setNatFlow(next.nflow);
      if (next.ngroup != null || next.nreason != null) setNatReason(nr);
      if (next.nperiod != null) setNatYear(next.nperiod);
      if (next.hflow != null) setHistFlow(next.hflow);
      if (next.dplace != null) setDataPlace(next.dplace);
      if (next.hed != null) setHistEdition(next.hed);
      if (next.msrc != null) setMatchSource(next.msrc);
      if (next.hgroup != null) setHistGroup(next.hgroup);
      if ("country" in next) setCountry(cty);
      if ("brg" in next || placeChanged) setBirthRegion(brg);
      if ("bpick" in next) setBornPick(next.bpick ?? null);
      if (next.bthr != null) setBornThreads(next.bthr);
      if (next.series != null) setDataSeries(next.series);
      if (next.place != null) setPlace(next.place);
      if (next.kind != null) setKind(next.kind);
      if (next.iage != null) setInternalAge(next.iage);
      if (next.isex != null) setInternalSex(next.isex);
      if (next.odest != null) setOdDest(next.odest);
      if (next.odplace != null) setOdPlace(next.odplace);
      if (next.odir != null) setOdDir(next.odir);
      if (next.iarea != null) setAgeArea(next.iarea);
      if (next.route != null || route !== adminKind) setAdminKind(route);
      if (next.period != null) setAdminPeriod(next.period);
      if (next.vroute != null) setDataVisaRoute(next.vroute);
      if (next.hobreak != null) setRouteBreak(next.hobreak);
      if (next.jlens != null) setJourneyLens(next.jlens);
      if (next.rm != null) setResidentMeasure(next.rm);
      if (next.carea != null) {
        setArrivalArea(next.carea);
        setArrivalSel(next.carea);
      }
      if (next.rn != null) {
        setResidentNation(rn);
      }
      if (next.birth != null || next.rn != null) setCensusKind(birth);
      if (next.pass != null) setPassportKind(next.pass);
      if (next.yoa != null) setArrivalKind(next.yoa);
      if (next.cplace != null || (rn === "northern_ireland" && censusPlace === "region")) {
        setCensusPlace(cplace);
      }
    },
    [
      pathname,
      tab,
      ledgerPeriod,
      dataVisaRoute,
      routeBreak,
      nationality,
      reasonGroup,
      reasonFlow,
      ageGroup,
      ageSex,
      natGroup,
      natFlow,
      natReason,
      natYear,
      histFlow,
      histGroup,
      dataPlace,
      histEdition,
      matchSource,
      country,
      dataSeries,
      place,
      kind,
      journeyLens,
      residentMeasure,
      internalAge,
      internalSex,
      odDest,
      odPlace,
      odDir,
      ageArea,
      adminKind,
      adminPeriod,
      residentNation,
      birthRegion,
      bornPick,
      bornThreads,
      censusKind,
      passportKind,
      arrivalKind,
      censusPlace,
      arrivalArea,
    ],
  );

  const immRows = useMemo(
    () => filterNationality(pack.immigration?.observations ?? [], nationality),
    [pack.immigration, nationality],
  );
  const emiRows = useMemo(
    () => filterNationality(pack.emigration?.observations ?? [], nationality),
    [pack.emigration, nationality],
  );
  const netRows = useMemo(
    () => filterNationality(pack.net?.observations ?? [], nationality),
    [pack.net, nationality],
  );

  const series: ChartSeries[] = useMemo(
    () => [
      { id: "immigration", label: "Immigration", points: yePoints(immRows) },
      { id: "emigration", label: "Emigration", points: yePoints(emiRows) },
      { id: "net", label: "Net migration", points: yePoints(netRows) },
    ],
    [immRows, emiRows, netRows],
  );

  /** Over time › Net migration: ONS Table 2 revision-based 90% interval (YE Jun 2022 onward). */
  const netBand = useMemo(() => {
    const rows = filterNationality(pack.uncertainty?.observations ?? [], nationality).filter(
      (r) => notePart(r.notes, "flow") === "net",
    );
    return {
      lo: yePoints(rows.filter((r) => notePart(r.notes, "bound") === "lower")),
      hi: yePoints(rows.filter((r) => notePart(r.notes, "bound") === "upper")),
    };
  }, [pack.uncertainty, nationality]);

  const ageGrid = useMemo(
    () => ltimAgeGrid(pack.ageSex?.observations ?? [], ageGroup, reasonFlow, ageSex),
    [pack.ageSex, ageGroup, reasonFlow, ageSex],
  );

  const reasonSeries: ChartSeries[] = useMemo(() => {
    const scoped = filterReasonFlow(
      filterReasonGroup(pack.reason?.observations ?? [], reasonGroup),
      reasonFlow,
    );
    return REASON_CHART_KINDS.filter((k) => k.groups.includes(reasonGroup)).map((k) => ({
      id: k.id,
      label: k.label,
      points: yePoints(filterReasonKind(scoped, k.id)),
    }));
  }, [pack.reason, reasonGroup, reasonFlow]);

  const ageSeries: ChartSeries[] = useMemo(() => {
    const scoped = filterAgeSexSex(
      filterAgeSexFlow(filterAgeSexGroup(pack.ageSex?.observations ?? [], ageGroup), reasonFlow),
      ageSex,
    );
    return AGE_BAND_KINDS.map((k) => ({
      id: k.id,
      label: k.label,
      points: yePoints(filterAgeSexAge(scoped, k.id)),
    }));
  }, [pack.ageSex, ageGroup, reasonFlow, ageSex]);

  const latestImm = latestRow(immRows);
  const latestEmi = latestRow(emiRows);
  const latestNet = latestRow(netRows);
  const latestEnd = latestNet?.period_end ?? latestImm?.period_end ?? "";
  const latestLabel = latestEnd
    ? yePeriodLabel(
        (() => {
          const [y, m] = latestEnd.split("-").map(Number);
          return (y ?? 0) + ((m ?? 1) - 1) / 12;
        })(),
      )
    : "—";

  const internalAll = pack.internal?.observations ?? [];
  const ewNet = usableObs(filterInternalLevel(filterInternalKind(internalAll, "net"), "country"))[0];
  const londonNet = usableObs(filterInternalKind(internalAll, "net")).find(
    (r) => r.geography_code === "E12000007",
  );
  const journeyRows = useMemo(() => {
    const levelRows = filterInternalLevel(filterInternalKind(internalAll, kind), place);
    return usableObs(levelRows)
      .slice()
      .sort((a, b) => Math.abs(b.value ?? 0) - Math.abs(a.value ?? 0));
  }, [internalAll, kind, place]);

  const journeyBars = useMemo(
    () =>
      journeyRows.slice(0, place === "la" ? 25 : 12).map((r) => ({
        id: r.geography_code,
        label: r.geography_label,
        v: r.value as number,
      })),
    [journeyRows, place],
  );

  /* ——— Within Britain › Between places (lab 12 / 03) and By age (lab 13) ——— */

  const laIndex = useMemo(() => laFlowIndex(pack.internalLaOd?.by_destination ?? {}), [pack.internalLaOd]);
  const laNames = useMemo(() => {
    const m: Record<string, string> = {};
    for (const [c, n] of Object.entries(pack.internalLaOd?.places ?? {})) m[mapCode(c)] = n;
    for (const r of pack.internal?.observations ?? []) {
      if (notePart(r.notes, "geo_level") === "la") m[mapCode(r.geography_code)] ??= r.geography_label;
    }
    return m;
  }, [pack.internalLaOd, pack.internal]);
  const laCodes = useMemo(() => Object.keys(laNames).filter((c) => /^(E0[6-9]|W06)/.test(c)), [laNames]);
  const laMenu: PrintOption<string>[] = useMemo(
    () => laCodes.map((value) => ({ value, label: laNames[value]! })).sort((a, b) => a.label.localeCompare(b.label)),
    [laCodes, laNames],
  );
  const regionOd = useMemo(() => {
    const m = new Map<string, Map<string, number>>();
    for (const r of usableObs(pack.internalOd?.observations ?? [])) {
      const o = notePart(r.notes, "origin_code");
      const d = notePart(r.notes, "destination_code");
      (m.get(o) ?? m.set(o, new Map()).get(o)!).set(d, r.value!);
    }
    return m;
  }, [pack.internalOd]);
  const londonTiles = useMemo(() => LONDON_TILES.filter((t) => laIndex.has(t.code)), [laIndex]);
  const odFlow = useCallback(
    (o: string, d: string) => (odPlace === "region" ? (regionOd.get(o)?.get(d) ?? 0) : (laIndex.get(d)?.get(o) ?? 0)),
    [odPlace, regionOd, laIndex],
  );
  const odDestOptions: PrintOption<string>[] = useMemo(() => {
    if (odPlace === "la") return laMenu;
    const tiles = odPlace === "london" ? londonTiles : REGION_TILES;
    return tiles.map((t) => ({ value: t.code, label: t.name })).sort((a, b) => a.label.localeCompare(b.label));
  }, [odPlace, laMenu, londonTiles]);
  const defaultDest = (level: OdLevel) => (level === "region" ? "E12000007" : level === "london" ? "E09000012" : "E07000178");
  const placeFlows = useMemo(() => {
    if (odPlace !== "la") return [];
    const m = odDir === "in" ? (laIndex.get(odDest) ?? new Map<string, number>()) : laOutflows(laIndex, odDest);
    return [...m.entries()]
      .map(([id, v]) => ({ id, label: laNames[id] ?? ORIGIN_LABELS[id] ?? id, v }))
      .sort((a, b) => b.v - a.v);
  }, [odPlace, odDir, odDest, laIndex, laNames]);

  /** By age: LA (map code) → age band → people, for the chosen direction and sex (IM2025-T3). */
  const ageByLa = useMemo(() => {
    const kindId = odDir === "in" ? "inflow" : "outflow";
    const out = new Map<string, Map<string, number>>();
    for (const r of usableObs(pack.internalAgeSex?.observations ?? [])) {
      if (notePart(r.notes, "geo_level") !== "la") continue;
      if (notePart(r.notes, "kind") !== kindId || notePart(r.notes, "sex") !== internalSex) continue;
      const c = mapCode(r.geography_code);
      (out.get(c) ?? out.set(c, new Map()).get(c)!).set(notePart(r.notes, "age"), r.value!);
    }
    return out;
  }, [pack.internalAgeSex, odDir, internalSex]);

  /** By age › top places: detailed LA×LA flows, loaded in the browser only while By age is open. */
  /** Journeys › By age and Data › LA by age and sex read the same pack, so it loads once. */
  const agePairs = useInternalAgeSexPack(
    journeyLens === "age" || (view === "data" && dataSeries === "internal-la-age-sex"),
  );
  const agePartners = useMemo(
    () =>
      agePairs.pack ? topPartners(agePairs.pack, ageArea, odDir, internalSex, internalAge) : [],
    [agePairs.pack, ageArea, odDir, internalSex, internalAge],
  );

  /**
   * Home Office visas and asylum by nationality: Visas / Asylum › By nationality, and the two Data
   * series. One slice each, loaded only while one of them is open. The tab board is always all
   * routes; the Data table has its own Route menu.
   */
  const isVisaNationality =
    (view === "routes" && tab === "visas" && routeBreak === "nationality") ||
    (view === "data" && dataSeries === "visas-nationality");
  const isAsylumNationality =
    (view === "routes" && tab === "asylum" && routeBreak === "nationality") ||
    (view === "data" && dataSeries === "asylum-nationality");
  const visaBoardRoute: VisaRoute = view === "routes" ? "all" : dataVisaRoute;
  const visaUnitLabel =
    visaBoardRoute === "all" ? "Visa grants, all routes" : `${visaRouteLabel(visaBoardRoute)} visa grants`;
  const visaSlice = useIndicatorSlice("home-office-visas-by-nationality", visaBoardRoute, isVisaNationality);
  const asylumSlice = useIndicatorSlice("home-office-asylum-claims-by-nationality", "all", isAsylumNationality);
  const visaData = useMemo(
    () => visaBoard(visaSlice.rows, { route: visaBoardRoute, period: adminPeriod }),
    [visaSlice.rows, visaBoardRoute, adminPeriod],
  );
  const asylumData = useMemo(
    () => visaBoard(asylumSlice.rows, { route: "all", period: adminPeriod }),
    [asylumSlice.rows, adminPeriod],
  );
  const ageBands = useMemo(
    () => (agePairs.pack ? bandTotals(agePairs.pack, ageArea, internalSex) : null),
    [agePairs.pack, ageArea, internalSex],
  );

  const adminAll = pack.homeOffice?.observations ?? [];
  const adminScoped = useMemo(
    () => filterAdminPeriod(adminAll, adminPeriod),
    [adminAll, adminPeriod],
  );
  const adminRouteRows = useMemo(
    () => filterAdminKind(adminScoped, adminKind),
    [adminScoped, adminKind],
  );
  const adminSeries: ChartSeries[] = useMemo(
    () => [
      {
        id: adminKind,
        label: adminKindLabel(adminKind),
        points: yePoints(adminRouteRows),
      },
    ],
    [adminKind, adminRouteRows],
  );
  const latestAdmin = latestRow(adminRouteRows);
  const latestWork = latestRow(filterAdminKind(filterAdminPeriod(adminAll, "year_ending"), "work_visa_grants"));
  const latestAsylum = latestRow(
    filterAdminKind(filterAdminPeriod(adminAll, "year_ending"), "asylum_claims"),
  );
  const latestAsylumGrants = latestRow(
    filterAdminKind(filterAdminPeriod(adminAll, "year_ending"), "asylum_grants"),
  );
  const adminLatestLabel =
    latestAdmin?.period_end != null
      ? adminPeriodLabel(
          (() => {
            const [y, m] = latestAdmin.period_end.split("-").map(Number);
            return (y ?? 0) + ((m ?? 1) - 1) / 12;
          })(),
          adminPeriod,
        )
      : "—";

  const censusBirthEwAll = useMemo(() => pack.censusBirth?.observations ?? [], [pack.censusBirth]);
  const censusBirthNiAll = useMemo(() => pack.censusBirthNi?.observations ?? [], [pack.censusBirthNi]);
  const censusPassAll = pack.censusPassports?.observations ?? [];
  const censusArrivalAll = pack.censusArrival?.observations ?? [];
  /** Year of arrival as layers: England and Wales, every region, and one chosen local authority. */
  const arrivalKinds = useMemo(
    () => [
      { id: "before_1951", label: "Before 1951" },
      { id: "1951_1960", label: "1951 to 1960" },
      { id: "1961_1970", label: "1961 to 1970" },
      { id: "1971_1980", label: "1971 to 1980" },
      { id: "1981_1990", label: "1981 to 1990" },
      { id: "1991_2000", label: "1991 to 2000" },
      { id: "2001_2010", label: "2001 to 2010" },
      { id: "2011_2013", label: "2011 to 2013" },
      { id: "2014_2016", label: "2014 to 2016" },
      { id: "2017_2019", label: "2017 to 2019" },
      { id: "2020_2021", label: "2020 to 2021" },
    ],
    [],
  );
  const arrivalByPlace = useMemo(() => {
    const m = new Map<string, { name: string; k: Record<string, number> }>();
    for (const r of usableObs(pack.censusArrival?.observations ?? [])) {
      const e = m.get(r.geography_code) ?? m.set(r.geography_code, { name: r.geography_label, k: {} }).get(r.geography_code)!;
      e.k[notePart(r.notes, "kind")] = r.value!;
    }
    return m;
  }, [pack.censusArrival]);
  const arrivalLaMenu: PrintOption<string>[] = useMemo(
    () =>
      [...arrivalByPlace.entries()]
        .filter(([c]) => /^(E0[6-9]|W06)/.test(c))
        .map(([value, e]) => ({ value, label: e.name }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [arrivalByPlace],
  );
  const arrivalPlaces: ArrivalPlace[] = useMemo(() => {
    const cols = ["K04000001", ...REGION_TILES.filter((t) => /^(E12|W92)/.test(t.code)).map((t) => t.code).sort(), arrivalArea];
    const short = (c: string) =>
      c === "K04000001" ? "E&W" : (REGION_TILES.find((t) => t.code === c)?.short ?? arrivalByPlace.get(c)?.name ?? c);
    return [...new Set(cols)]
      .filter((c) => arrivalByPlace.get(c)?.k.total)
      .map((c) => {
        const e = arrivalByPlace.get(c)!;
        return { code: c, short: short(c), name: e.name, total: e.k.total!, values: arrivalKinds.map((a) => e.k[a.id] ?? 0) };
      });
  }, [arrivalByPlace, arrivalArea, arrivalKinds]);
  const effectiveResidentMeasure: ResidentMeasure =
    view === "data" && dataSeries === "census-passports"
      ? "passport"
      : view === "data" && dataSeries === "census-arrival"
        ? "arrival"
        : view === "data" && dataSeries === "census-birth"
          ? "birth"
          : residentMeasure;
  const effectiveResidentNation: ResidentNation =
    effectiveResidentMeasure === "birth" && view === "data" ? residentNation : "england_wales";
  const isNiBirth = effectiveResidentNation === "northern_ireland";
  const censusBirthAll = isNiBirth ? censusBirthNiAll : censusBirthEwAll;
  const censusAll =
    effectiveResidentMeasure === "passport"
      ? censusPassAll
      : effectiveResidentMeasure === "arrival"
        ? censusArrivalAll
        : censusBirthAll;
  const censusActiveKind =
    effectiveResidentMeasure === "passport"
      ? passportKind
      : effectiveResidentMeasure === "arrival"
        ? arrivalKind
        : coerceBirthKind(censusKind, effectiveResidentNation);
  const effectiveCensusPlace: CensusPlace =
    isNiBirth && censusPlace === "region" ? "la" : censusPlace;
  const ewBirthTotal = usableObs(
    filterCensusLevel(filterCensusKind(censusBirthEwAll, "total"), "country"),
  ).find((r) => r.geography_code === "K04000001");
  const ewNonUk = usableObs(
    filterCensusLevel(filterCensusKind(censusBirthEwAll, "non_uk_born"), "country"),
  ).find((r) => r.geography_code === "K04000001");
  const niBirthTotal = usableObs(
    filterCensusLevel(filterCensusKind(censusBirthNiAll, "total"), "country"),
  ).find((r) => r.geography_code === "N92000002");
  const niNonUk = usableObs(
    filterCensusLevel(filterCensusKind(censusBirthNiAll, "non_uk_born"), "country"),
  ).find((r) => r.geography_code === "N92000002");
  const ewNonUkPass = usableObs(
    filterCensusLevel(filterCensusKind(censusPassAll, "non_uk"), "country"),
  ).find((r) => r.geography_code === "K04000001");
  const ewPassTotal = usableObs(
    filterCensusLevel(filterCensusKind(censusPassAll, "total"), "country"),
  ).find((r) => r.geography_code === "K04000001");
  const ewRecentArrival = usableObs(
    filterCensusLevel(filterCensusKind(censusArrivalAll, "arrived_2017_onwards"), "country"),
  ).find((r) => r.geography_code === "K04000001");
  const londonNonUk = usableObs(filterCensusKind(censusBirthEwAll, "non_uk_born")).find(
    (r) => r.geography_code === "E12000007",
  );
  const ewShare = censusShare(ewNonUk, ewBirthTotal);
  const niShare = censusShare(niNonUk, niBirthTotal);
  const ewPassShare = censusShare(ewNonUkPass, ewPassTotal);
  const censusRows = useMemo(() => {
    return usableObs(
      filterCensusLevel(filterCensusKind(censusAll, censusActiveKind), effectiveCensusPlace),
    )
      .slice()
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  }, [censusAll, censusActiveKind, effectiveCensusPlace]);
  const censusBars = useMemo(
    () =>
      censusRows.slice(0, effectiveCensusPlace === "la" ? 25 : 12).map((r) => ({
        id: r.geography_code,
        label: r.geography_label,
        v: r.value as number,
      })),
    [censusRows, effectiveCensusPlace],
  );
  const censusTop = censusRows[0] ?? null;

  /* Born abroad › Birthplace: one map and one list for England, Wales and Northern Ireland (each its own share). */
  const bornKind = censusKind;
  const bornIsTotal = bornKind === "total";
  const bornMap = useMemo(() => {
    const val = new Map<string, number>();
    const tot = new Map<string, number>();
    const add = (rows: Observation[], into: Map<string, number>) => {
      for (const r of usableObs(rows)) {
        const code = censusMapCode(r.geography_code);
        into.set(code, (into.get(code) ?? 0) + (r.value as number));
      }
    };
    for (const rows of [censusBirthEwAll, censusBirthNiAll]) {
      const la = filterCensusLevel(rows, "la");
      add(filterCensusKind(la, bornKind), val);
      add(filterCensusKind(la, "total"), tot);
    }
    const names = new Map((pack.geometry?.shapes ?? []).map((sh) => [sh.code, sh.name] as const));
    return [...val]
      .filter(([code]) => names.has(code) && (tot.get(code) ?? 0) > 0)
      .map(([code, v]) => ({
        code,
        name: names.get(code)!,
        level: "local" as const,
        values: [bornIsTotal ? v : (100 * v) / tot.get(code)!],
      }));
  }, [censusBirthEwAll, censusBirthNiAll, bornKind, bornIsTotal, pack.geometry]);
  const bornList = useMemo(() => {
    const pick = (rows: Observation[], level: "region" | "country", codes?: string[]) => {
      const at = filterCensusLevel(rows, level).filter((r) => !codes || codes.includes(r.geography_code));
      const totals = new Map(usableObs(filterCensusKind(at, "total")).map((r) => [r.geography_code, r.value as number]));
      return usableObs(filterCensusKind(at, bornKind)).flatMap((r) => {
        const t0 = totals.get(r.geography_code);
        return t0 ? [{ id: r.geography_code, label: r.geography_label, v: bornIsTotal ? (r.value as number) : (100 * (r.value as number)) / t0 }] : [];
      });
    };
    return [...pick(censusBirthEwAll, "region"), ...pick(censusBirthNiAll, "country", ["N92000002"])].sort((a, b) => b.v - a.v);
  }, [censusBirthEwAll, censusBirthNiAll, bornKind, bornIsTotal]);
  const bornTop = bornMap.reduce<(typeof bornMap)[number] | null>((best, a) => (best == null || (a.values[0] ?? 0) > (best.values[0] ?? 0) ? a : best), null);
  const fmtBorn = (v: number) => (bornIsTotal ? fmtPeople(v) : `${v.toFixed(1)}%`);
  const bornKindLabel = BORN_KIND_OPTIONS.find((o) => o.value === bornKind)?.label ?? bornKind;
  /** Birthplace (England and Wales): a chosen local authority is read on demand; regions come with the page. */
  const birthPlacePick = view === "residents" && effectiveResidentMeasure === "birth" && !isNiBirth;
  const birthLa = useBirthPlaceTop(
    birthRegion,
    birthPlacePick && birthRegion != null && !isRegionPick(birthRegion),
  );
  const censusLabel =
    effectiveResidentMeasure === "passport"
      ? censusPassportLabel(passportKind)
      : effectiveResidentMeasure === "arrival"
        ? censusArrivalLabel(arrivalKind)
        : censusKindLabel(censusActiveKind as ResidentBirthKind);
  const nationCoverageLabel = residentNationLabel(effectiveResidentNation);

  const byValue = useMemo(
    () =>
      usableObs(filterInternalLevel(filterInternalKind(internalAll, kind), place))
        .slice()
        .sort((a, b) => (a.value ?? 0) - (b.value ?? 0)),
    [internalAll, kind, place],
  );
  const topLoss = byValue.find((r) => (r.value ?? 0) < 0) ?? null;
  const topGain = [...byValue].reverse().find((r) => (r.value ?? 0) > 0) ?? null;

  const ledgerFigures: ExplorerFigure[] = [
    {
      label: "Immigration",
      value: latestImm?.value != null ? fmtPeopleCompact(latestImm.value) : "—",
      note: latestLabel,
    },
    {
      label: "Emigration",
      value: latestEmi?.value != null ? fmtPeopleCompact(latestEmi.value) : "—",
      note: latestLabel,
    },
    {
      label: "Net migration",
      value: latestNet?.value != null ? fmtPeopleCompact(latestNet.value) : "—",
      note:
        latestNet?.observation_status === "provisional"
          ? `${latestLabel} · provisional`
          : latestLabel,
    },
  ];

  const journeyFigures: ExplorerFigure[] = [
    {
      label: "England & Wales net",
      value: ewNet?.value != null ? fmtPeopleCompact(ewNet.value) : "—",
      note: "YE Jun 2025 · cross-border",
    },
    {
      label: "London net",
      value: londonNet?.value != null ? fmtPeopleCompact(londonNet.value) : "—",
      note: "Internal moves",
    },
    {
      label: kind === "net" ? "Largest gain" : `Largest ${kind}`,
      value: topGain?.value != null ? fmtPeopleCompact(topGain.value) : "—",
      note: topGain?.geography_label ?? "—",
    },
  ];

  const routeFigures: ExplorerFigure[] = [
    {
      label: "Asylum claims",
      value: latestAsylum?.value != null ? fmtPeopleCompact(latestAsylum.value) : "—",
      note: "YE Sep 2026",
    },
    {
      label: "Asylum grants",
      value:
        latestAsylumGrants?.value != null
          ? fmtPeopleCompact(latestAsylumGrants.value)
          : "—",
      note: "Initial decision · YE Sep 2026",
    },
    {
      label: "Work visa grants",
      value: latestWork?.value != null ? fmtPeopleCompact(latestWork.value) : "—",
      note: "YE Sep 2026",
    },
  ];

  /** Born abroad › Birthplace: both nations side by side (never summed), and the map's leading place. */
  const bornFigures: ExplorerFigure[] = [
    {
      label: "Born outside the UK",
      value: ewNonUk?.value != null ? fmtPeopleCompact(ewNonUk.value) : "—",
      note: `England and Wales${ewShare != null ? ` · ${ewShare.toFixed(1)}% of residents` : ""}`,
    },
    {
      label: "Born outside the UK",
      value: niNonUk?.value != null ? fmtPeopleCompact(niNonUk.value) : "—",
      note: `Northern Ireland${niShare != null ? ` · ${niShare.toFixed(1)}% of residents` : ""}`,
    },
    {
      label: bornIsTotal ? "Most residents" : "Highest share",
      value: bornTop?.values[0] != null ? fmtBorn(bornTop.values[0]) : "—",
      note: bornTop ? `${bornTop.name} – ${bornKindLabel.toLowerCase()}` : "—",
    },
  ];

  const residentFigures: ExplorerFigure[] =
    effectiveResidentMeasure === "passport"
      ? [
          {
            label: "Non-UK passport",
            value: ewNonUkPass?.value != null ? fmtPeopleCompact(ewNonUkPass.value) : "—",
            note: "England and Wales · 2021",
          },
          {
            label: "Share of residents",
            value: ewPassShare != null ? `${ewPassShare.toFixed(1)}%` : "—",
            note: "Census Day",
          },
          {
            label: "Largest in list",
            value: censusTop?.value != null ? fmtPeopleCompact(censusTop.value) : "—",
            note: censusTop?.geography_label ?? "—",
          },
        ]
      : effectiveResidentMeasure === "arrival"
        ? [
            {
              label: "Arrived 2017 or later",
              value:
                ewRecentArrival?.value != null
                  ? fmtPeopleCompact(ewRecentArrival.value)
                  : "—",
              note: "England and Wales · 2021",
            },
            {
              label: "Born outside the UK",
              value: ewNonUk?.value != null ? fmtPeopleCompact(ewNonUk.value) : "—",
              note: "Stock on Census Day",
            },
            {
              label: "Largest in list",
              value: censusTop?.value != null ? fmtPeopleCompact(censusTop.value) : "—",
              note: censusTop?.geography_label ?? "—",
            },
          ]
        : isNiBirth
          ? [
              {
                label: "Born outside the UK",
                value: niNonUk?.value != null ? fmtPeopleCompact(niNonUk.value) : "—",
                note: "Northern Ireland · 2021",
              },
              {
                label: "Share of residents",
                value: niShare != null ? `${niShare.toFixed(1)}%` : "—",
                note: "Census Day",
              },
              {
                label: "Largest in list",
                value: censusTop?.value != null ? fmtPeopleCompact(censusTop.value) : "—",
                note: censusTop?.geography_label ?? "—",
              },
            ]
          : [
              {
                label: "Born outside the UK",
                value: ewNonUk?.value != null ? fmtPeopleCompact(ewNonUk.value) : "—",
                note: "England and Wales · 2021",
              },
              {
                label: "Share of residents",
                value: ewShare != null ? `${ewShare.toFixed(1)}%` : "—",
                note: "Census Day",
              },
              {
                label: "London non-UK born",
                value: londonNonUk?.value != null ? fmtPeopleCompact(londonNonUk.value) : "—",
                note: "Region stock",
              },
            ];

  const natLabel = nationalityLabel(nationality);

  // Nationalities › Board: the ten are fixed per table by their YE Jun 2026 rank.
  const natBoard = useMemo(
    () =>
      nationalityBoard(pack.nationality?.observations ?? [], {
        group: natGroup,
        flow: natFlow,
        reason: natReason,
        year: natYear,
      }),
    [pack.nationality, natGroup, natFlow, natReason, natYear],
  );
  const natListed = natBoard.filter((r) => r.value != null);
  const natByValue = [...natListed].sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  const natGroupText = nationalityGroupLabel(natGroup);
  const natFlowText = nationalityFlowLabel(natFlow);
  const natReasonText = nationalityReasonLabel(natReason);
  const natYearText = nationalityYearLabel(natYear, true);
  const natFirstText = nationalityYearLabel(NATIONALITY_FIRST_YEAR);
  const natLatestText = nationalityYearLabel(NATIONALITY_LATEST_YEAR, true);
  const natScopeText =
    natGroup === "eu_settled"
      ? `${natFlowText} – ${natGroupText}`
      : `${natFlowText} – ${natGroupText} – ${natReasonText.toLowerCase()}`;
  const toggleCountry = (id: string) => sync({ country: country === id ? null : id });

  /* ——— Nationalities › Three counts (lab study 10): three measures, never on one axis ——— */
  const countsMenu: PrintOption<string>[] = useMemo(() => {
    const seen = new Map<string, string>();
    for (const r of usableObs(pack.nationality?.observations ?? [])) {
      if (notePart(r.notes, "nationality_group") !== natGroup || notePart(r.notes, "flow") !== "immigration") continue;
      const iso = notePart(r.notes, "iso3");
      if (iso) seen.set(iso, notePart(r.notes, "nationality"));
    }
    return [...seen.entries()].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
  }, [pack.nationality, natGroup]);
  /** Three counts open only for a nationality picked on the board (and named in this group's tables). */
  const countsIso = country && countsMenu.some((o) => o.value === country) ? country : "";
  const countsLtim = useMemo(() => {
    const out = { immigration: [] as { id: string; label: string; v: number; provisional: boolean }[], emigration: [] as { id: string; label: string; v: number; provisional: boolean }[] };
    for (const r of usableObs(pack.nationality?.observations ?? [])) {
      if (notePart(r.notes, "nationality_group") !== natGroup || notePart(r.notes, "iso3") !== countsIso) continue;
      if (notePart(r.notes, "reason") !== "all") continue;
      const flow = notePart(r.notes, "flow") as "immigration" | "emigration";
      const period = notePart(r.notes, "period");
      out[flow]?.push({ id: r.period_end, label: period.replace(/^YE /, "").replace(/ (P|R)( R)?$/, ""), v: r.value!, provisional: /\bP\b/.test(period) });
    }
    for (const list of Object.values(out)) list.sort((a, b) => a.id.localeCompare(b.id));
    return out;
  }, [pack.nationality, natGroup, countsIso]);

  const natFigures: ExplorerFigure[] = [
    {
      label: "Largest",
      value: natByValue[0]?.value != null ? fmtPeopleCompact(natByValue[0].value) : "—",
      note: natByValue[0] ? `${natByValue[0].nationality} · ${natYearText}` : "—",
    },
    {
      label: "Second largest",
      value: natByValue[1]?.value != null ? fmtPeopleCompact(natByValue[1].value) : "—",
      note: natByValue[1] ? `${natByValue[1].nationality} · ${natYearText}` : "—",
    },
    {
      label: "Nationalities listed",
      value: String(natBoard.length),
      note: `Ranked at ${natLatestText.replace(" provisional", "")}`,
    },
  ];
  /* ——— Earlier records (lab study 11) ——— */
  const histOld = useMemo(() => historySeries(pack.historical?.observations ?? [], "old", histFlow, histGroup), [pack.historical, histFlow, histGroup]);
  const histNew = useMemo(() => historySeries(pack.historical?.observations ?? [], "new", histFlow, histGroup), [pack.historical, histFlow, histGroup]);
  const histDomain: [number, number] = useMemo(() => {
    const vals = [histOld, histNew].flatMap((h) => [...h.points, ...h.lo, ...h.hi, ...h.revised].map((p) => p.v));
    return vals.length ? [Math.min(0, ...vals), Math.max(...vals)] : [0, 1];
  }, [histOld, histNew]);
  const histFlowLabel = HISTORY_FLOW_OPTIONS.find((o) => o.value === histFlow)?.label ?? histFlow;
  const histGroupLabel = HISTORY_GROUP_OPTIONS.find((o) => o.value === histGroup)?.label ?? histGroup;
  const histLast = histNew.points.at(-1);
  const histLastCi = histLast ? histNew.hi.find((p) => p.t === histLast.t) : undefined;
  const histFigures: ExplorerFigure[] = [
    { label: "Last year published", value: histLast ? String(histLast.t) : "—", note: "Survey discontinued" },
    {
      label: `${histFlowLabel} – ${histLast?.t ?? ""}`,
      value: histLast ? (histFlow === "net" ? fmtSignedCompact(histLast.v) : fmtPeopleCompact(histLast.v)) : "—",
      note: histLast && histLastCi ? `± ${fmtPeopleCompact(histLastCi.v - histLast.v)} (95%) · ${histGroupLabel}` : histGroupLabel,
    },
    {
      label: "Years covered",
      value: histOld.points[0] && histLast ? `${histOld.points[0].t}–${histLast.t}` : "—",
      note: "Two editions, different groups",
    },
  ];
  const histFoot = (
    <FigureRecord
      source={formatSource("ONS", "Long-term international migration by country of last or next residence (Table 2.02)", "United Kingdom", "1991 to 2019")}
      definition="Long-term international migration estimated from the International Passenger Survey, by the country people last lived in (arrivals) or next lived in (departures), grouped. Published until 2019; the series has ended."
      method={[
        "Two editions with different country groups: the older one covers 1991 to 2015, the newer one 2004 to 2019. They are drawn as two charts because their groups differ; the years they share are not joined.",
        "Only groups both editions name the same way are offered (all countries, European Union, non-EU). Membership of the EU changed over the period; the groups are as published.",
        "The shaded band is the published 95% interval, given by ONS as plus or minus a figure.",
        "For net migration from all countries, the second line is the net revised after the 2011 Census (2001 to 2011). The groups add up to the original estimates, not the revision.",
        "These survey estimates are not joined to the newer admin-based figures (Over time, from 2012); the two methods give different totals for the same years.",
        peopleSource(PEOPLE_SOURCE.ltimHistorical),
      ]}
      terms={peopleTerms("migration", "history")}
      dataHref="/data#people-society"
    />
  );

  /** Three counts: each figure carries its own measure, unit and period so they cannot read as one thing. */
  const countsLastImm = countsLtim.immigration.at(-1);
  const countsVisa = pack.nationalityCounts?.visas?.series[countsIso]?.at(-1);
  const countsBirth = pack.nationalityCounts?.census?.byIso[countsIso];
  const countsFigures: ExplorerFigure[] = [
    {
      label: "Came to live here",
      value: countsLastImm ? fmtPeopleCompact(countsLastImm.v) : "—",
      note: countsLastImm ? `YE ${countsLastImm.label}${countsLastImm.provisional ? " provisional" : ""} · people · ONS` : "Not in the top ten",
    },
    {
      label: "Visas granted",
      value: countsVisa ? fmtPeopleCompact(countsVisa.v) : "—",
      note: countsVisa ? `YE Sep ${countsVisa.label} · grants · Home Office` : "Not published",
    },
    {
      label: "Born there, living here",
      value: countsBirth ? fmtPeopleCompact(countsBirth.n) : "—",
      note: countsBirth ? "Census 2021 · England and Wales" : "Not named in the census table",
    },
  ];

  const natSource = formatSource(
    "ONS",
    "Long-term international migration by nationality (LTIM Tables 3a–3f)",
    "United Kingdom",
    natYearText,
  );
  const natFoot = (
    <FigureRecord
      source={natSource}
      definition="The ten nationalities with the most long-term migrants in each published table, counted in people for the year ending June."
      method={[
        "ONS admin-based LTIM estimates by nationality, Tables 3a–3f (official statistics in development).",
        "The ten are chosen separately for each table by their YE Jun 2026 value, so the immigration and emigration lists can differ. Earlier years show those same ten; they are not re-ranked.",
        "Non-EU+, EU+ visa holders and EU settled status are separate tables and are never added together.",
        "EU settled status is published as a total only, with no split by reason. There is no net by nationality.",
        "There is no map: the tables give the nationality people hold, not a country they travelled from or to, so no country is shaded and no route is drawn.",
        "Three counts shows three different measures for one nationality, each with its own unit and period, never on one axis and never added: people who came to live here (ONS, year ending June), visas granted (Home Office, year ending September — grants, not people; one person can hold several and visitor visas are mostly short trips), and residents of England and Wales born in that country (Census 2021, a stock on Census Day).",
        "The three are matched on country only. Nationality, a visa holder's nationality and country of birth are different things.",
        "Nationality is the citizenship a migrant holds. It is not where they travelled from or to, and it is not their country of birth.",
        "YE Jun 2026 is provisional and revises. Values are rounded by the publisher.",
        peopleSource(PEOPLE_SOURCE.ltimNationality),
        peopleSource(PEOPLE_SOURCE.visasNationality),
        peopleSource(PEOPLE_SOURCE.censusBirthDetailed),
      ]}
      terms={peopleTerms("migration", "nationalities")}
      dataHref="/data#people-society"
    />
  );

  const routeLabel = adminKindLabel(adminKind);
  const periodMenuLabel =
    ADMIN_PERIOD_OPTIONS.find((o) => o.value === adminPeriod)?.label ?? adminPeriod;
  const ledgerSource = formatSource(
    "ONS",
    "Long-term international migration (provisional LTIM)",
    "United Kingdom",
    latestLabel !== "—" ? latestLabel : undefined,
  );
  const journeySource = formatSource(
    "ONS",
    "Internal migration England and Wales",
    "England and Wales · LAD23",
    "YE Jun 2025",
  );
  const routeSource = formatSource(
    "Home Office",
    "Immigration system statistics",
    "United Kingdom",
    adminPeriod === "year_ending" ? "YE Sep 2026" : adminLatestLabel,
  );
  const residentSource = isNiBirth
    ? formatSource(
        "NISRA",
        "Census 2021 country of birth (MS-A16)",
        "Northern Ireland",
        "21 March 2021",
      )
    : formatSource(
        "ONS",
        effectiveResidentMeasure === "passport"
          ? "Census 2021 passports held (TS005)"
          : effectiveResidentMeasure === "arrival"
            ? "Census 2021 year of arrival (TS015)"
            : effectiveResidentMeasure === "lives"
              ? "Census 2021 country of birth, detailed (TS012)"
              : "Census 2021 country of birth (TS004)",
        "England and Wales",
        "21 March 2021",
      );

  const ledgerFoot = (
    <FigureRecord
      source={ledgerSource}
      definition="Long-term international migration: people who change their country of usual residence for at least 12 months. Net is immigration minus emigration."
      method={[
        "ONS admin-based LTIM estimates (official statistics in development).",
        "Rolling year-ending periods; latest periods are provisional and revise.",
        "ONS calculates net on unrounded estimates, then rounds — rounded immigration minus emigration can differ from published net by 1,000.",
        "Nationality groups are British, EU+ and Non-EU+ as published in Table 1 — not country of birth.",
        "Each point is the year ending that quarter, so neighbouring points overlap: a person who arrived in one month counts in four running years.",
        "The shaded band around net migration is the ONS Table 2 revision-based 90% interval (year ending June 2022 onward) — how far the figure has moved when ONS revised it, not a classical sampling confidence interval.",
        "By age prints each published figure once: where ONS has revised a provisional figure, the revised one is shown. Gains are ink, losses Tangerine.",
        "Reason breakdown (Tables 4a/4b) covers EU+ visa holders and non-EU+ nationals only — not British nationals and not all nationalities.",
        "Age and sex (Tables 7a–7d) are published for British, EU+ visa, EU settled and non-EU+ separately from YE Dec 2022.",
        "Historical continuity: LTIM year-ending series revise; latest periods are provisional. Do not splice LTIM onto older IPS-only vintages without labelling the break.",
        "Visa grants and asylum applications are not shown here; they are administrative events, not LTIM.",
        peopleSource(PEOPLE_SOURCE.ltim),
        peopleSource(PEOPLE_SOURCE.ltimUncertainty),
        peopleSource(PEOPLE_SOURCE.ltimReason),
        peopleSource(PEOPLE_SOURCE.ltimAgeSex),
        peopleSource(PEOPLE_SOURCE.components),
      ]}
      terms={peopleTerms("migration", "ledger")}
      dataHref="/data#people-society"
    />
  );

  const journeyFoot = (
    <FigureRecord
      source={journeySource}
      definition="Internal migration: people moving between local authorities or regions within the UK, counted for England and Wales places in the year ending June 2025."
      method={[
        "ONS mid-year internal migration estimates on 2023 local authority boundaries (LAD23).",
        "England and Wales only — not a UK total. Scotland and Northern Ireland are not mapped here.",
        "England and Wales net reflects moves across the border to Scotland or Northern Ireland; within-E&W moves cancel at that total.",
        "By age uses five-year age bands for each local authority (IM2025-T3): the map holds one age band across every place; the columns hold one place across every age band.",
        "By age's top five places use the detailed flows between each pair of local authorities, by sex and five-year age band. Moves to or from Scotland and Northern Ireland are not in those flows.",
        "Between places uses the published region matrix (T6) and the local authority matrix (T2). Each row shows people who came from that place and people who went to it; net is came minus went for that pair.",
        "London boroughs counts moves between boroughs only; moves to and from the rest of Britain are not in those rows.",
        "Scotland and Northern Ireland appear as whole-country rows on the LA matrix — not their local authorities.",
        "The tables keep the old codes for Barnsley and Sheffield; the Exchange matches them to the current codes so both appear on the maps.",
        peopleSource(PEOPLE_SOURCE.internalMigration),
        peopleSource(PEOPLE_SOURCE.internalAgeSex),
        peopleSource(PEOPLE_SOURCE.internalOd),
        peopleSource(PEOPLE_SOURCE.internalLaOd),
        peopleSource(PEOPLE_SOURCE.internalLaOdAgeSex),
        ]}
      terms={peopleTerms("moving", "journeys")}
      dataHref="/data#people-society"
    />
  );

  const routeFoot = (
    <FigureRecord
      source={routeSource}
      definition="Home Office administrative events: entry-clearance visa grants, asylum claims and initial decisions (grants, refusals, awaiting, grant rate), and grants of settlement. These are not long-term international migration estimates."
      method={[
        "Pinned from Immigration system statistics year ending September 2026 (Vis_01, Asy_00a, Se_01).",
        "Visa grants are decisions, not arrivals. Asylum claims are applications, not grants of protection.",
        "Asylum grants and refusals are initial decisions only — later appeal grants are not included here.",
        "Grant rate is the share of initial decisions (main applicants) that granted protection or other leave; withdrawals are excluded.",
        "Settlement is indefinite leave — a stock change event, not an immigration flow.",
        "Calendar years and year-ending September columns are separate series; do not mix them without labelling.",
        "Never treat these counts as substitutes for ONS LTIM on the Ledger.",
        peopleSource(PEOPLE_SOURCE.homeOffice),
      ]}
      terms={peopleTerms("migration", "routes")}
      dataHref="/data#people-society"
    />
  );

  const visasNatFoot = (
    <FigureRecord
      source={formatSource("Home Office", "Entry clearance visa outcomes by nationality (Vis_D02)", "United Kingdom", "YE September 2026")}
      definition="Visa grants: entry clearance visas issued (outcome Issued) by the applicant's nationality and visa route. A grant is a decision, not an arrival, and one person can hold several grants."
      method={[
        "Calendar years and years ending September are separate columns; the Exchange adds up the published quarters.",
        "A nationality with no grants on the chosen route in a period is shown as a dash, not as zero.",
        "Share of total is of all nationalities on the same route and period.",
        peopleSource(PEOPLE_SOURCE.homeOfficeVisasNationality),
      ]}
      terms={peopleTerms("migration", "visas-nationality")}
      dataHref="/data#people-society"
    />
  );

  const asylumNatFoot = (
    <FigureRecord
      source={formatSource("Home Office", "Immigration system statistics – asylum claims by nationality (Data_Asy_D01)", "United Kingdom", "YE September 2026")}
      definition="People claiming asylum: main applicants and their dependants who made an asylum claim in the UK, by the nationality they state. A claim is an application, not a grant of protection."
      method={[
        "Calendar years and years ending September are separate columns; the Exchange adds up the published quarters.",
        "Nationality is the nationality claimed, not country of birth.",
        "A nationality with no claims in a period is shown as a dash, not as zero.",
        "Share of total is of all claims in the same period. Latest periods can be revised in later Home Office releases.",
        peopleSource(PEOPLE_SOURCE.asylumNationality),
      ]}
      terms={peopleTerms("migration", "asylum-nationality")}
      dataHref="/data#people-society"
    />
  );

  const laAgeFoot = (
    <FigureRecord
      source={formatSource("ONS", "Internal migration LA origin–destination by sex and age (IM2025 detailed, 2023 LAs)", "England and Wales", "YE June 2025")}
      definition="Internal migration: people moving between local authorities in England and Wales in the year ending June 2025, by age band and sex. Net is moved in minus moved out."
      method={[
        "Moved in means this place is the destination; moved out means it is the origin.",
        "Moves between Scotland and Northern Ireland are not in these flows; the all-age summary has them.",
        "Moves within the same local authority are not in the source.",
        peopleSource(PEOPLE_SOURCE.internalLaOdAgeSex),
      ]}
      terms={peopleTerms("moving", "age-flows")}
      dataHref="/data#people-society"
    />
  );

  const residentFoot = (
    <FigureRecord
      source={residentSource}
      definition={
        effectiveResidentMeasure === "passport"
          ? "Usual residents of England and Wales on Census Day 2021 by passports held. Stocks — not nationality, birthplace or annual LTIM flows."
          : effectiveResidentMeasure === "arrival"
            ? "Usual residents of England and Wales on Census Day 2021 by year of arrival in the UK (for those not born in the UK). Stocks — not annual immigration flows."
            : isNiBirth
              ? "Usual residents of Northern Ireland on Census Day 2021 by country of birth. Stocks — not annual migration flows, nationality or passports."
              : "Usual residents of England and Wales on Census Day 2021 by country of birth. Stocks — not annual migration flows, nationality or passports."
      }
      method={
        isNiBirth
          ? [
              "NISRA Census 2021 MS-A16 (Northern Ireland country + 11 local government districts).",
              "UK-born and non-UK born are derived from published groups; non-UK born = total − UK-born.",
              "Northern Ireland only — do not add to England and Wales TS004 or Scotland Census 2022 as a UK total without labels.",
              "Scotland Census 2022 birthplace is not loaded yet (open download blocked).",
              "Country of birth ≠ nationality ≠ passport held ≠ year of arrival.",
              peopleSource(PEOPLE_SOURCE.censusBirthNi),
            ]
          : [
              effectiveResidentMeasure === "passport"
                ? "ONS Census 2021 TS005 via Nomis bulk (country, English regions, lower-tier local authorities)."
                : effectiveResidentMeasure === "arrival"
                  ? "ONS Census 2021 TS015 via Nomis bulk (country, English regions, lower-tier local authorities)."
                  : "ONS Census 2021 TS004 via Nomis bulk (country, English regions, lower-tier local authorities).",
              effectiveResidentMeasure === "passport"
                ? "Non-UK passport = total − UK passport − no passport (ONS priority when someone holds more than one)."
                : effectiveResidentMeasure === "arrival"
                  ? "Non-UK born = total − born in the UK; arrived 2011/2017 onwards are sums of published bands."
                  : "Non-UK born is derived as total usual residents minus UK-born.",
              "Passports and year of arrival remain England and Wales only.",
              ...(view === "residents" && effectiveResidentMeasure === "birth"
                ? [
                    "The birthplace map and list put England and Wales (ONS TS004) beside Northern Ireland (NISRA MS-A16, 11 local government districts). Each place is its own share; the two nations are never added into one total.",
                    "Born in the EU is published for England and Wales only; born in Northern Ireland and born in Ireland for Northern Ireland only. The other nation is left blank.",
                    "Shares are Exchange calculations: residents in the group divided by all usual residents of the same place.",
                    "The map uses 2023 council boundaries. Census 2021 districts merged in April 2023 (into Cumberland, Westmorland and Furness, North Yorkshire and Somerset) are added together; those councils do not open countries of birth, as the census has no single table for them.",
                    "Scotland Census 2022 birthplace is not loaded yet.",
                  ]
                : ["The Data table can switch to Northern Ireland (NISRA MS-A16); Scotland Census 2022 is not loaded yet."]),
              "Do not smash nation censuses into one UK stock without labels — years and classifications differ.",
              "Country of birth ≠ nationality ≠ passport held ≠ year of arrival.",
              "Census 2021 local authority boundaries may differ from LAD23 used in Journeys.",
              ...(effectiveResidentMeasure === "birth" && !isNiBirth
                ? [
                    "Countries of birth by place are the named countries in TS012 (leaves only; England, Wales, Scotland and the Other groups are left out). England and Wales shows six; a region or local authority shows three.",
                    "Shares are of people born outside the UK in the place (all usual residents minus UK-born).",
                    peopleSource(PEOPLE_SOURCE.censusBirthDetailed),
                  ]
                : []),
              ...(effectiveResidentMeasure === "lives"
                ? [
                    "Where they live: each line joins a country of birth to a region (or Wales) and stands for the usual residents born in that country who lived there on Census Day. It shows where people live, not when or how they came.",
                    "Countries are every country the census names on its own (leaves only; the Other groups and the UK nations are left out), largest first. Regions show everyone born outside the UK who lives there (all usual residents minus UK-born).",
                    "Threads › All draws every link of at least 1,000 people faintly behind the chosen place's.",
                    "When a country is chosen, each region fills to the share of that country's people living there. When a region is chosen, each country fills to the share of its people living in that region. Shares are worked out by the Exchange from the published counts.",
                    "England and Wales only: Northern Ireland and Scotland ran separate censuses with different birthplace lists.",
                    peopleSource(PEOPLE_SOURCE.censusBirthDetailed),
                  ]
                : []),
              ...(effectiveResidentMeasure === "standout"
                ? [
                    "Birthplace that stands out: for each local authority, among countries the census names, the one whose share of residents there is furthest above its share across England and Wales. Only birthplaces with at least 250 residents in the authority count, so a small group can lead but a handful of people cannot.",
                    "The tone is how many times its England and Wales share it reaches. It shows what is unusual about a place, not its largest group.",
                    "Census 2021 uses the districts in place before April 2023 (for example the old Cumbria, North Yorkshire and Somerset districts).",
                    peopleSource(PEOPLE_SOURCE.censusBirthDetailed),
                  ]
                : []),
              ...(effectiveResidentMeasure === "arrival"
                ? [
                    "Year of arrival as layers: each column is one place's residents born outside the UK, stacked by when they arrived, earliest at the bottom. Every column is the same height, so places compare by share. The figure under each column is the share of all its residents born abroad.",
                  ]
                : []),
              peopleSource(PEOPLE_SOURCE.censusBirth),
              peopleSource(PEOPLE_SOURCE.censusBirthNi),
              peopleSource(PEOPLE_SOURCE.censusPassports),
              peopleSource(PEOPLE_SOURCE.censusArrival),
            ]
      }
      terms={peopleTerms("migration", "residents")}
      dataHref="/data#people-society"
    />
  );

  let controls: ReactNode = null;
  if (view === "ledger") {
    controls = (
      <ControlRow>
        {lens === "nationality" ? (
          <>
            <MenuControl
              label="Period"
              value={ledgerPeriod}
              options={LEDGER_PERIOD_MENU}
              onChange={(v) => sync({ ltper: v as LedgerPeriod })}
            />
            <MenuControl
              label="Nationality"
              value={nationality}
              options={NAT_OPTIONS}
              onChange={(v) => sync({ nat: v as MigrationNationality })}
            />
          </>
        ) : lens === "reason" ? (
          <>
            <MenuControl
              label="Group"
              value={reasonGroup}
              options={REASON_GROUP_MENU}
              onChange={(v) => sync({ rgroup: v as ReasonGroup })}
            />
            <MenuControl
              label="Flow"
              value={reasonFlow}
              options={REASON_FLOW_MENU}
              onChange={(v) => sync({ rflow: v as ReasonFlow })}
            />
          </>
        ) : lens === "age" ? (
          <>
            <MenuControl
              label="Group"
              value={ageGroup}
              options={AGE_GROUP_MENU}
              onChange={(v) => sync({ agroup: v as AgeSexGroup })}
            />
            <MenuControl
              label="Flow"
              value={reasonFlow}
              options={REASON_FLOW_MENU}
              onChange={(v) => sync({ rflow: v as ReasonFlow })}
            />
            <MenuControl
              label="Sex"
              value={ageSex}
              options={AGE_SEX_MENU}
              onChange={(v) => sync({ asex: v as AgeSexSex })}
            />
          </>
        ) : null}
        <ResetButton
          onClick={() =>
            sync({
              view: tab,
              ltper: "admin",
              nat: "all",
              rgroup: "non_eu_plus",
              rflow: "immigration",
              agroup: "non_eu_plus",
              asex: "all",
            })
          }
        />
      </ControlRow>
    );
  } else if (view === "nationalities") {
    controls = (
      <ControlRow>
        <MenuControl
          label="Flow"
          value={natFlow}
          options={NAT_FLOW_MENU}
          onChange={(v) => sync({ nflow: v as NationalityFlow })}
        />
        <MenuControl
          label="Group"
          value={natGroup}
          options={NAT_GROUP_MENU}
          onChange={(v) => sync({ ngroup: v as NationalityGroup, country: null })}
        />
        {natGroup !== "eu_settled" && (
          <MenuControl
            label="Reason"
            value={natReason}
            options={natReasonMenu(natGroup)}
            onChange={(v) => sync({ nreason: v as NationalityReason })}
          />
        )}
        <MenuControl
          label="Period"
          value={String(natYear)}
          options={NAT_YEAR_MENU}
          onChange={(v) => sync({ nperiod: Number(v) })}
        />
        <ResetButton
          onClick={() =>
            sync({
              view: "nationalities",
              ngroup: "non_eu_plus",
              nflow: "immigration",
              nreason: "all",
              nperiod: NATIONALITY_LATEST_YEAR,
              country: null,
            })
          }
        />
      </ControlRow>
    );
  } else if (view === "history") {
    controls = (
      <ControlRow>
        <MenuControl
          label="Period"
          value={ledgerPeriod}
          options={LEDGER_PERIOD_MENU}
          onChange={(v) => sync({ ltper: v as LedgerPeriod })}
        />
        <MenuControl label="Flow" value={histFlow} options={HISTORY_FLOW_OPTIONS} onChange={(v) => sync({ hflow: v as HistoryFlow })} />
        <MenuControl label="Country group" value={histGroup} options={HISTORY_GROUP_OPTIONS} onChange={(v) => sync({ hgroup: v })} />
        <ResetButton onClick={() => sync({ view: "ledger", ltper: "admin", hflow: "net", hgroup: "all" })} />
      </ControlRow>
    );
  } else if (view === "journeys") {
    controls = (
      <ControlRow>
        <MenuControl
          label="View"
          value={journeyLens}
          options={JOURNEY_VIEW_MENU}
          onChange={(v) => sync({ jlens: v as JourneyLens })}
        />
        {journeyLens === "od" ? (
          <>
            <MenuControl
              label="Places"
              value={odPlace}
              options={OD_LEVEL_OPTIONS}
              onChange={(v) => {
                const next = v as OdLevel;
                sync({ odplace: next, odest: defaultDest(next) });
              }}
            />
            <MenuControl
              label="Place"
              value={odDest}
              options={odDestOptions.length ? odDestOptions : [{ value: odDest, label: odDest }]}
              onChange={(v) => sync({ odest: v })}
            />
            {odPlace === "la" ? (
              <MenuControl
                label="Show"
                value={odDir}
                options={FLOW_DIRECTION_OPTIONS}
                onChange={(v) => sync({ odir: v as FlowDirection })}
              />
            ) : null}
          </>
        ) : journeyLens === "age" ? (
          <>
            <MenuControl
              label="Place"
              value={ageArea}
              options={laMenu.length ? laMenu : [{ value: ageArea, label: ageArea }]}
              onChange={(v) => sync({ iarea: v })}
            />
            <MenuControl
              label="Show"
              value={odDir}
              options={FLOW_DIRECTION_OPTIONS}
              onChange={(v) => sync({ odir: v as FlowDirection })}
            />
            <MenuControl
              label="Age"
              value={internalAge}
              options={INTERNAL_AGE_MENU}
              onChange={(v) => sync({ iage: v as InternalAgeBand })}
            />
            <MenuControl
              label="Sex"
              value={internalSex}
              options={INTERNAL_SEX_MENU}
              onChange={(v) => sync({ isex: v as AgeSexSex })}
            />
          </>
        ) : (
          <>
            <MenuControl
              label="Places"
              value={place}
              options={PLACE_OPTIONS}
              onChange={(v) => sync({ place: v as InternalPlace })}
            />
            <MenuControl
              label="Measure"
              value={kind}
              options={KIND_OPTIONS}
              onChange={(v) => sync({ kind: v as InternalKind })}
            />
          </>
        )}
        <ResetButton
          onClick={() =>
            sync({
              view: tab,
              place: "region",
              kind: "net",
              iage: "20_24",
              isex: "all",
              odest: "E12000007",
              odplace: "region",
              odir: "in",
              iarea: "E09000030",
            })
          }
        />
      </ControlRow>
    );
  } else if (view === "routes") {
    controls = (
      <ControlRow>
        <MenuControl
          label={tab === "asylum" ? "Measure" : "Route"}
          value={routeBreak === "nationality" ? BY_NATIONALITY : adminKind}
          options={tab === "asylum" ? ASYLUM_ROUTE_MENU : VISA_ROUTE_MENU}
          onChange={(v) =>
            v === BY_NATIONALITY
              ? sync({ hobreak: "nationality" })
              : sync({ route: v as AdminKind, hobreak: "totals" })
          }
        />
        <MenuControl
          label="Period"
          value={adminPeriod}
          options={ADMIN_PERIOD_MENU}
          onChange={(v) => sync({ period: v as AdminPeriod })}
        />
        <ResetButton
          onClick={() =>
            sync({
              view: tab,
              route: tab === "asylum" ? "asylum_claims" : "work_visa_grants",
              period: "year_ending",
              hobreak: "totals",
            })
          }
        />
      </ControlRow>
    );
  } else if (view === "residents") {
    controls = (
      <ControlRow>
        <MenuControl
          label="View"
          value={residentMeasure}
          options={RESIDENT_VIEW_MENU}
          onChange={(v) => sync({ rm: v as ResidentMeasure })}
        />
        {residentMeasure === "birth" ? (
          <MenuControl
            label="Birthplace"
            value={bornKind}
            options={BORN_KIND_MENU}
            onChange={(v) => sync({ birth: v as ResidentBirthKind })}
          />
        ) : residentMeasure === "lives" ? (
          <MenuControl
            label="Threads"
            value={bornThreads}
            options={THREADS_MENU}
            onChange={(v) => sync({ bthr: v as ThreadsShown })}
          />
        ) : residentMeasure === "passport" ? (
          <>
            <MenuControl
              label="Passport"
              value={passportKind}
              options={CENSUS_PASSPORT_MENU}
              onChange={(v) => sync({ pass: v as CensusPassportKind })}
            />
            <MenuControl
              label="Places"
              value={effectiveCensusPlace}
              options={CENSUS_PLACE_MENU}
              onChange={(v) => sync({ cplace: v as CensusPlace })}
            />
          </>
        ) : residentMeasure === "arrival" ? (
          <MenuControl
            label="Add a place"
            value={arrivalArea}
            options={arrivalLaMenu.length ? arrivalLaMenu : [{ value: arrivalArea, label: arrivalArea }]}
            onChange={(v) => sync({ carea: v })}
          />
        ) : null}
        <ResetButton
          onClick={() =>
            sync({
              view: "residents",
              rm: "birth",
              carea: "E06000008",
              birth: "non_uk_born",
              pass: "non_uk",
              cplace: "region",
              brg: null,
              bpick: null,
              bthr: "pick",
            })
          }
        />
      </ControlRow>
    );
  } else if (view === "data") {
    controls = (
      <ControlRow>
        <MenuControl
          label="Series"
          value={dataSeries}
          options={DATA_SERIES}
          onChange={(v) => sync({ series: v })}
        />
        {dataSeries !== "internal" &&
          dataSeries !== "home-office" &&
          dataSeries !== "census-birth" &&
          dataSeries !== "census-passports" &&
          dataSeries !== "census-arrival" &&
          dataSeries !== "components" &&
          dataSeries !== "reason" &&
          dataSeries !== "age-sex" &&
          dataSeries !== "nationality" &&
          dataSeries !== "census-birth-detailed" &&
          dataSeries !== "ltim-historical" &&
          dataSeries !== "name-matches" &&
          dataSeries !== "visas-nationality" &&
          dataSeries !== "asylum-nationality" &&
          !MOVING_SERIES.has(dataSeries) && (
          <MenuControl
            label="Nationality"
            value={nationality}
            options={NAT_OPTIONS}
            onChange={(v) => sync({ nat: v as MigrationNationality })}
          />
        )}
        {dataSeries === "visas-nationality" && (
          <MenuControl
            label="Route"
            value={dataVisaRoute}
            options={VISA_ROUTE_OPTIONS}
            onChange={(v) => sync({ vroute: v as VisaRoute })}
          />
        )}
        {(dataSeries === "visas-nationality" || dataSeries === "asylum-nationality") && (
          <MenuControl
            label="Period"
            value={adminPeriod}
            options={ADMIN_PERIOD_MENU}
            onChange={(v) => sync({ period: v as AdminPeriod })}
          />
        )}
        {dataSeries === "internal-la-age-sex" && (
          <>
            <MenuControl label="Area" value={ageArea} options={laMenu} onChange={(v) => sync({ iarea: v })} />
            <MenuControl
              label="Sex"
              value={internalSex}
              options={INTERNAL_SEX_MENU}
              onChange={(v) => sync({ isex: v as AgeSexSex })}
            />
          </>
        )}
        {dataSeries === "census-birth-detailed" && (
          <MenuControl label="Place" value={dataPlace} options={DATA_PLACE_MENU} onChange={(v) => sync({ dplace: v })} />
        )}
        {dataSeries === "ltim-historical" && (
          <>
            <MenuControl label="Edition" value={histEdition} options={HIST_EDITION_MENU} onChange={(v) => sync({ hed: v as "old" | "new" })} />
            <MenuControl label="Flow" value={histFlow} options={HISTORY_FLOW_OPTIONS} onChange={(v) => sync({ hflow: v as HistoryFlow })} />
          </>
        )}
        {dataSeries === "name-matches" && (
          <MenuControl
            label="Names from"
            value={matchSource}
            options={MATCH_SOURCE_MENU}
            onChange={(v) => sync({ msrc: v as "all" | "ltim" | "home_office" })}
          />
        )}
        {dataSeries === "nationality" && (
          <>
            <MenuControl
              label="Flow"
              value={natFlow}
              options={NAT_FLOW_MENU}
              onChange={(v) => sync({ nflow: v as NationalityFlow })}
            />
            <MenuControl
              label="Group"
              value={natGroup}
              options={NAT_GROUP_MENU}
              onChange={(v) => sync({ ngroup: v as NationalityGroup })}
            />
            {natGroup !== "eu_settled" && (
              <MenuControl
                label="Reason"
                value={natReason}
                options={natReasonMenu(natGroup)}
                onChange={(v) => sync({ nreason: v as NationalityReason })}
              />
            )}
          </>
        )}
        {dataSeries === "reason" && (
          <>
            <MenuControl
              label="Group"
              value={reasonGroup}
              options={REASON_GROUP_MENU}
              onChange={(v) => sync({ rgroup: v as ReasonGroup })}
            />
            <MenuControl
              label="Flow"
              value={reasonFlow}
              options={REASON_FLOW_MENU}
              onChange={(v) => sync({ rflow: v as ReasonFlow })}
            />
          </>
        )}
        {dataSeries === "age-sex" && (
          <>
            <MenuControl
              label="Group"
              value={ageGroup}
              options={AGE_GROUP_MENU}
              onChange={(v) => sync({ agroup: v as AgeSexGroup })}
            />
            <MenuControl
              label="Flow"
              value={reasonFlow}
              options={REASON_FLOW_MENU}
              onChange={(v) => sync({ rflow: v as ReasonFlow })}
            />
            <MenuControl
              label="Sex"
              value={ageSex}
              options={AGE_SEX_MENU}
              onChange={(v) => sync({ asex: v as AgeSexSex })}
            />
          </>
        )}
        {dataSeries === "internal" && (
          <>
            <MenuControl
              label="Places"
              value={place}
              options={PLACE_OPTIONS}
              onChange={(v) => sync({ place: v as InternalPlace })}
            />
            <MenuControl
              label="Measure"
              value={kind}
              options={KIND_OPTIONS}
              onChange={(v) => sync({ kind: v as InternalKind })}
            />
          </>
        )}
        {dataSeries === "home-office" && (
          <>
            <MenuControl
              label="Route"
              value={adminKind}
              options={ADMIN_KIND_MENU}
              onChange={(v) => sync({ route: v as AdminKind })}
            />
            <MenuControl
              label="Period"
              value={adminPeriod}
              options={ADMIN_PERIOD_MENU}
              onChange={(v) => sync({ period: v as AdminPeriod })}
            />
          </>
        )}
        {dataSeries === "census-birth" && (
          <>
            <MenuControl
              label="Nation"
              value={residentNation}
              options={RESIDENT_NATION_MENU}
              onChange={(v) => sync({ rn: v as ResidentNation, rm: "birth" })}
            />
            <MenuControl
              label="Birthplace"
              value={coerceBirthKind(censusKind, residentNation)}
              options={
                residentNation === "northern_ireland" ? NI_CENSUS_KIND_MENU : CENSUS_KIND_MENU
              }
              onChange={(v) => sync({ birth: v as ResidentBirthKind, rm: "birth" })}
            />
            <MenuControl
              label="Places"
              value={effectiveCensusPlace}
              options={
                residentNation === "northern_ireland" ? NI_CENSUS_PLACE_MENU : CENSUS_PLACE_MENU
              }
              onChange={(v) => sync({ cplace: v as CensusPlace, rm: "birth" })}
            />
          </>
        )}
        {dataSeries === "census-passports" && (
          <>
            <MenuControl
              label="Passport"
              value={passportKind}
              options={CENSUS_PASSPORT_MENU}
              onChange={(v) => sync({ pass: v as CensusPassportKind, rm: "passport" })}
            />
            <MenuControl
              label="Places"
              value={censusPlace}
              options={CENSUS_PLACE_MENU}
              onChange={(v) => sync({ cplace: v as CensusPlace, rm: "passport" })}
            />
          </>
        )}
        {dataSeries === "census-arrival" && (
          <>
            <MenuControl
              label="Arrival"
              value={arrivalKind}
              options={CENSUS_ARRIVAL_MENU}
              onChange={(v) => sync({ yoa: v as CensusArrivalKind, rm: "arrival" })}
            />
            <MenuControl
              label="Places"
              value={censusPlace}
              options={CENSUS_PLACE_MENU}
              onChange={(v) => sync({ cplace: v as CensusPlace, rm: "arrival" })}
            />
          </>
        )}
        <ResetButton
          onClick={() =>
            sync({
              view: "data",
              series: "immigration",
              vroute: "work",
              nat: "all",
              ngroup: "non_eu_plus",
              nflow: "immigration",
              nreason: "all",
              place: "region",
              kind: "net",
              route: "work_visa_grants",
              period: "year_ending",
              rm: "birth",
              birth: "non_uk_born",
              pass: "non_uk",
              yoa: "arrived_2017_onwards",
              cplace: "region",
            })
          }
        />
      </ControlRow>
    );
  }

  const reasonGroupLabelText = reasonGroupLabel(reasonGroup);
  const ageGroupLabelText = ageSexGroupLabel(ageGroup);
  const reasonFlowLabel =
    REASON_FLOW_OPTIONS.find((o) => o.value === reasonFlow)?.label ?? reasonFlow;
  const ageSexLabel =
    AGE_SEX_SEX_OPTIONS.find((o) => o.value === ageSex)?.label ?? ageSex;

  /* Nationalities: a picked nationality opens its three counts under the board (lab study 10). */
  let countsPanels: ReactNode = null;
  if (view === "nationalities" && countsIso) {
    const nat = countsMenu.find((o) => o.value === countsIso)?.label ?? countsIso;
    const visaSeries = pack.nationalityCounts?.visas?.series[countsIso] ?? [];
    const visaRoutes = [...(pack.nationalityCounts?.visas?.routes[countsIso] ?? [])].sort((a, b) => b.v - a.v);
    const birth = pack.nationalityCounts?.census?.byIso[countsIso];
    const lastEmi = countsLtim.emigration.at(-1);
    const groupText = NATIONALITY_GROUP_OPTIONS.find((o) => o.value === natGroup)?.label ?? natGroup;
    countsPanels = (
      <>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            Came to live here – {nat} nationals – {groupText} top ten – United Kingdom – year ending June – people
          </h3>
          {countsLtim.immigration.length ? (
            <LabelledColumns
              columns={countsLtim.immigration}
              format={fmtPeopleCompact}
              label={`${nat} nationals who came to live in the UK, by year`}
              readoutLabel="People"
              height={140}
            />
          ) : (
            <EmptyStage label="Not published">{nat} nationals are not in the immigration top ten for this group.</EmptyStage>
          )}
          {lastEmi ? (
            <p className={t.stageTitle}>
              Left in year ending {lastEmi.label}: {fmtPeople(lastEmi.v)}{lastEmi.provisional ? " (provisional)" : ""}
            </p>
          ) : null}
        </section>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            Visas granted – {nat} nationality – United Kingdom – year ending September – grants
          </h3>
          {visaSeries.length ? (
            <>
              <LabelledColumns
                columns={visaSeries.map((v) => ({ id: v.label, label: v.label, v: v.v }))}
                format={fmtPeopleCompact}
                label={`Visas granted to ${nat} nationals, by year`}
                readoutLabel="Grants"
                height={140}
              />
              {visaRoutes.length ? (
                <RankBars
                  rows={visaRoutes.map((r) => ({ id: r.route, label: ROUTE_LABEL[r.route] ?? r.route, v: r.v }))}
                  format={fmtPeople}
                  label={`Visas granted to ${nat} nationals by route, ${pack.nationalityCounts?.visas?.period ?? ""}`}
                />
              ) : null}
            </>
          ) : (
            <EmptyStage label="Not published">
              {pack.nationalityCounts?.visas ? `The Home Office does not publish visas for ${nat} nationals.` : "Visas by nationality are not loaded from the cloud yet."}
            </EmptyStage>
          )}
        </section>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            Born there, living here – born in {birth?.country ?? nat} – usual residents – England and Wales – Census Day 2021
          </h3>
          {birth ? (
            <ReadoutCard
              placement="inline"
              head={`Born in ${birth.country} – Census 2021`}
              rows={[
                { label: "Residents born there", value: fmtPeople(birth.n) },
                ...(pack.censusTotalEw ? [{ label: "Share of all residents", value: `${((birth.n / pack.censusTotalEw) * 100).toFixed(2)}%` }] : []),
                { label: "Coverage", value: "England and Wales" },
              ]}
            />
          ) : (
            <EmptyStage label="Not published">
              {pack.nationalityCounts?.census ? "Census 2021 does not name this country in its detailed table." : "Census country of birth is not loaded from the cloud yet."}
            </EmptyStage>
          )}
        </section>
      </>
    );
  }

  let body: ReactNode;
  if (view === "ledger") {
    if (lens === "reason") {
      const hasReason = reasonSeries.some((s0) => s0.points.length > 0);
      body = hasReason ? (
        <div className={s.stack}>
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              {reasonFlowLabel} by reason – {reasonGroupLabelText} – United Kingdom – persons
            </h3>
            <TimeChart
              key={`ltim-reason-${reasonGroup}-${reasonFlow}`}
              series={reasonSeries}
              cadence="quarterly"
              format={fmtPeopleCompact}
              periodLabel={yePeriodLabel}
              label={`${reasonFlowLabel} by reason for ${reasonGroupLabelText}`}
              showTable={false}
            />
          </section>
        </div>
      ) : (
        <EmptyStage label="Not available">
          LTIM reason series are not loaded from the cloud yet. Reason is published only for EU+
          visa holders and non-EU+ nationals.
        </EmptyStage>
      );
    } else if (lens === "age") {
      const hasAge = ageSeries.some((s0) => s0.points.length > 0);
      body = hasAge ? (
        <div className={s.stack}>
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              {reasonFlowLabel} by age – {ageGroupLabelText} – {ageSexLabel} – United Kingdom –
              persons
            </h3>
            <ToneGrid
              key={`ltim-age-${ageGroup}-${reasonFlow}-${ageSex}`}
              label={`${reasonFlowLabel} by age band and year for ${ageGroupLabelText}`}
              rowLabel="Age"
              rows={ageGrid.ages.map((a) => ({ key: a.id, label: a.label }))}
              cols={ageGrid.periods.map((p) => ({ key: p.id, label: p.label }))}
              cell={(r, c) => {
                const v = ageGrid.cells[r]?.[c];
                return v == null ? null : { v, provisional: ageGrid.periods[c]!.provisional };
              }}
              thresholds={AGE_GRID_BREAKS}
              format={fmtPeopleCompact}
              cellFormat={reasonFlow === "net" ? fmtSignedCompact : fmtPeopleCompact}
              signed={reasonFlow === "net"}
              legendTitle={`${reasonFlowLabel} – people`}
              keyExtra={[{ mark: "provisional", label: "Provisional" }]}
              describe={(r, c, cell) =>
                `${ageGrid.ages[r]!.label}, ${ageGrid.periods[c]!.id}: ${cell ? fmtPeople(cell.v) : "no figure"}`
              }
              readout={(r, c, cell) => ({
                head: `${ageGroupLabelText} – aged ${ageGrid.ages[r]!.label} – ${ageGrid.periods[c]!.id}`,
                rows: [{ label: reasonFlowLabel, value: cell ? (reasonFlow === "net" ? fmtSignedCompact(cell.v) : fmtPeople(cell.v)) : "No figure" }],
              })}
            />
          </section>
        </div>
      ) : (
        <EmptyStage label="Not available">
          LTIM age and sex series are not loaded from the cloud yet.
        </EmptyStage>
      );
    } else {
      const hasData = series.some((s0) => s0.points.length > 0);
      body = hasData ? (
        <div className={s.stack}>
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Came and left – {natLabel} – United Kingdom – year ending each quarter – persons
            </h3>
            <TimeChart
              key={`came-left-${nationality}`}
              series={series.filter((s0) => s0.id !== "net")}
              cadence="quarterly"
              format={fmtPeopleCompact}
              periodLabel={yePeriodLabel}
              label={`Immigration and emigration for ${natLabel}, year ending each quarter`}
            />
          </section>
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Net migration – {natLabel} – United Kingdom – year ending each quarter – persons
            </h3>
            <TimeChart
              key={`net-${nationality}`}
              series={series.filter((s0) => s0.id === "net")}
              band={
                netBand.lo.length
                  ? { lo: netBand.lo, hi: netBand.hi, loLabel: "90% low", hiLabel: "90% high", label: "90% interval" }
                  : undefined
              }
              cadence="quarterly"
              format={fmtPeopleCompact}
              periodLabel={yePeriodLabel}
              label={`Net migration for ${natLabel}, year ending each quarter, with the published 90% interval`}
            />
          </section>
        </div>
      ) : (
        <EmptyStage label="Not available">
          Long-term international migration series are not loaded from the cloud yet.
        </EmptyStage>
      );
    }
  } else if (view === "nationalities") {
    const changeRows = natBoard.flatMap((r) =>
      r.first != null && r.latest != null
        ? [{ id: r.id, label: r.nationality, from: r.first, to: r.latest }]
        : [],
    );
    body = natListed.length ? (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            {natScopeText} – by nationality, in YE Jun 2026 order – {natYearText} – United Kingdom –
            persons
          </h3>
          <RankBars
            rows={natListed.map((r) => ({
              id: r.id,
              label: r.nationality,
              v: r.value ?? 0,
              active: r.id === country,
            }))}
            format={fmtPeopleCompact}
            onSelect={toggleCountry}
            label={`${natScopeText} by nationality, ${natYearText}`}
          />
        </section>
        {changeRows.length > 0 && (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Change – {natScopeText} – {natFirstText} to {natLatestText} – persons
            </h3>
            {/* A picked nationality keeps its own row; the rest slide shut so its three counts
                sit right under the board. */}
            <ChangeRows
              rows={changeRows}
              focusId={countsIso || null}
              fromLabel={natFirstText}
              toLabel={natLatestText}
              format={fmtPeopleCompact}
              label={`${natScopeText} by nationality, ${natFirstText} to ${natLatestText}`}
            />
          </section>
        )}
        {countsPanels}
      </div>
    ) : (
      <EmptyStage label="Not available">
        LTIM nationality tables are not loaded from the cloud yet, or have no value for this
        choice.
      </EmptyStage>
    );
  } else if (view === "history") {
    const fmt = histFlow === "net" ? fmtSignedCompact : fmtPeopleCompact;
    const chart = (h: typeof histOld, edition: string) => {
      const series: ChartSeries[] = [{ id: `${edition}-${histGroup}-${histFlow}`, label: histGroupLabel, points: h.points }];
      if (h.revised.length) series.push({ id: `${edition}-revised`, label: "Net revised after the 2011 Census", points: h.revised, role: "reference" });
      return (
        <TimeChart
          key={`hist-${edition}-${histFlow}-${histGroup}`}
          series={series}
          band={h.lo.length ? { lo: h.lo, hi: h.hi, loLabel: "95% low", hiLabel: "95% high", label: "95% interval" } : undefined}
          cadence="annual"
          format={fmt}
          label={`${histFlowLabel} – ${histGroupLabel} – survey estimates, ${edition} country groups`}
          sharedTime={[1991, 2019]}
          sharedDomain={histDomain}
          height={240}
        />
      );
    };
    body = histOld.points.length || histNew.points.length ? (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            {histFlowLabel} – {histGroupLabel} – older country groups – United Kingdom – 1991 to 2015 – people
          </h3>
          {chart(histOld, "older")}
        </section>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            {histFlowLabel} – {histGroupLabel} – newer country groups – United Kingdom – 2004 to 2019 – people
          </h3>
          {chart(histNew, "newer")}
        </section>
      </div>
    ) : (
      <HistoryUnavailable pack={pack.historical} />
    );
  } else if (view === "journeys") {
    const placeLabel = place === "la" ? "local authorities" : "English regions and Wales";
    const kindLabel = KIND_OPTIONS.find((o) => o.value === kind)?.label ?? kind;
    if (journeyLens === "od") {
      const destLabel = odDestOptions.find((o) => o.value === odDest)?.label ?? laNames[odDest] ?? odDest;
      if (odPlace !== "la") {
        const tiles = odPlace === "london" ? londonTiles : REGION_TILES;
        const has = odPlace === "london" ? londonTiles.length > 0 : regionOd.size > 0;
        body = has ? (
          <div className={s.stack}>
            <section className={s.panel}>
              <h3 className={t.stageTitle}>
                People moving between {destLabel} and each other {odPlace === "london" ? "borough" : "region or nation"}
                {odPlace === "london" ? " – moves between boroughs only" : ""} – YE Jun 2025 – persons
              </h3>
              <TwoWayLedger
                key={`tw-${odPlace}`}
                tiles={tiles}
                place={odDest}
                onPlace={(code) => sync({ odest: code })}
                flow={odFlow}
                rowHead={odPlace === "london" ? "Borough" : "Region or nation"}
                label={`People who came from and went to each place, for ${destLabel}`}
              />
            </section>
          </div>
        ) : (
          <EmptyStage label="Not available">
            {odPlace === "london"
              ? "The local authority origin–destination pack is not loaded from the cloud yet."
              : "Region origin–destination observations are not loaded from the cloud yet."}
          </EmptyStage>
        );
      } else {
        const verb = odDir === "in" ? "into" : "out of";
        const areas = laCodes.map((code) => ({
          code,
          name: laNames[code]!,
          level: "local" as const,
          values: [code === odDest ? null : (odDir === "in" ? laIndex.get(odDest)?.get(code) : laIndex.get(code)?.get(odDest)) ?? null],
        }));
        body = placeFlows.length && pack.geometry ? (
          <div className={s.stack}>
            <section className={s.panel}>
              <h3 className={t.stageTitle}>
                People who moved {verb} {destLabel}, by {odDir === "in" ? "where they came from" : "where they went"} – local authorities –
                England and Wales – YE Jun 2025 – persons
              </h3>
              <AreaMap
                shapes={pack.geometry.shapes}
                areas={areas}
                month={0}
                measure="migration-od-persons"
                mode="price"
                selected={odDest}
                comparison=""
                onSelect={(code) => code && laNames[code] && sync({ odest: code })}
                compact
                hoverOnly
                coverage="Local authorities – England and Wales"
                mapLabel={`Map of local authorities shaded by people who moved ${verb} ${destLabel}`}
              />
              <MapLegend title="People who moved" thresholds={breaks("migration-od-persons", "price")} format={fmtPeople} />
            </section>
            <section className={s.panel}>
              <h3 className={t.stageTitle}>Every place, largest first – {placeFlows.length} places</h3>
              <FlowTail rows={placeFlows} label={`Every place people moved ${odDir === "in" ? "from" : "to"}, largest first`} valueLabel="People who moved" />
            </section>
            <section className={s.panel}>
              <h3 className={t.stageTitle}>The ten largest</h3>
              <RankBars
                label={`The ten largest flows ${verb} ${destLabel}`}
                rows={placeFlows.slice(0, 10)}
                format={fmtPeople}
                onSelect={(id) => laNames[id] && /^(E0[6-9]|W06)/.test(id) && sync({ odest: id })}
              />
            </section>
          </div>
        ) : (
          <EmptyStage label="Not available">
            The local authority origin–destination pack or local authority boundaries are not loaded from the cloud yet.
          </EmptyStage>
        );
      }
    } else if (journeyLens === "age") {
      const ageLabel = internalAgeLabel(internalAge);
      const sexLabel = INTERNAL_SEX_OPTIONS.find((o) => o.value === internalSex)?.label ?? internalSex;
      const areaName = laNames[ageArea] ?? ageArea;
      const verb = odDir === "in" ? "moved into" : "moved out of";
      const profile = ageByLa.get(ageArea);
      const ranked = [...ageByLa.entries()]
        .map(([id, m]) => ({ id, label: laNames[id] ?? id, v: m.get(internalAge) ?? 0 }))
        .sort((a, b) => b.v - a.v);
      const areas = laCodes.map((code) => ({
        code,
        name: laNames[code]!,
        level: "local" as const,
        values: [ageByLa.get(code)?.get(internalAge) ?? null],
      }));
      body = ageByLa.size && pack.geometry ? (
        <div className={s.stack}>
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              People aged {ageLabel} who {verb} each local authority – {sexLabel} – England and Wales – YE Jun 2025 – persons
            </h3>
            <AreaMap
              shapes={pack.geometry.shapes}
              areas={areas}
              month={0}
              measure="migration-age-persons"
              mode="price"
              selected={ageArea}
              comparison=""
              onSelect={(code) => code && laNames[code] && sync({ iarea: code })}
              compact
              hoverOnly
              coverage="Local authorities – England and Wales"
              mapLabel={`Map of local authorities shaded by people aged ${ageLabel} who ${verb} each`}
            />
            <MapLegend title={`People aged ${ageLabel}`} thresholds={breaks("migration-age-persons", "price")} format={fmtPeople} />
          </section>
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              {areaName} – people who {verb} it, by age – {sexLabel}
            </h3>
            {profile ? (
              <LabelledColumns
                columns={[...INTERNAL_AGE_OPTIONS]
                  .sort((x, y) => parseInt(x.value, 10) - parseInt(y.value, 10))
                  .map((o) => ({ id: o.value, label: o.label, v: profile.get(o.value) ?? 0 }))}
                format={fmtPeopleCompact}
                label={`${areaName}: people who ${verb} it by age band`}
                readoutLabel="People"
                selected={internalAge}
                onSelect={(id) => sync({ iage: id as InternalAgeBand })}
                height={150}
              />
            ) : (
              <EmptyStage label="Not published">No age figures are published for {areaName}.</EmptyStage>
            )}
          </section>
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Top five places people aged {ageLabel} {odDir === "in" ? "came from" : "went to"} – {areaName} – {sexLabel} –
              YE Jun 2025 – persons
            </h3>
            {agePairs.status === "error" ? (
              <EmptyStage label="Not available">The detailed local authority flows are not loaded from the cloud yet.</EmptyStage>
            ) : agePairs.status !== "ready" ? (
              <EmptyStage label="Loading">Loading the detailed local authority flows.</EmptyStage>
            ) : agePartners.length ? (
              <RankBars
                label={`Top five places people aged ${ageLabel} ${verb} ${areaName}`}
                rows={agePartners.map((p) => ({ id: p.id, label: p.label, v: p.persons }))}
                format={fmtPeople}
                onSelect={(id) => laNames[id] && sync({ iarea: id })}
              />
            ) : (
              <EmptyStage label="Not published">No flows are published for {areaName}, this age and this sex.</EmptyStage>
            )}
          </section>
          <section className={s.panel}>
            <h3 className={t.stageTitle}>Aged {ageLabel} – the ten places most people {verb}</h3>
            <RankBars
              label={`Places most people aged ${ageLabel} ${verb}`}
              rows={ranked.slice(0, 10)}
              format={fmtPeople}
              onSelect={(id) => sync({ iarea: id })}
            />
          </section>
        </div>
      ) : (
        <EmptyStage label="Not available">
          Internal migration by age and sex, or local authority boundaries, are not loaded from the cloud yet.
        </EmptyStage>
      );
    } else {
      body = journeyBars.length ? (
        <div className={s.stack}>
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Internal migration {kindLabel.toLowerCase()} – {placeLabel} – YE Jun 2025 – persons
            </h3>
            <RankBars
              label={`Internal migration ${kindLabel.toLowerCase()} by place`}
              rows={journeyBars}
              format={fmtPeople}
            />
          </section>
          {kind === "net" && topLoss ? (
            <p className={t.stageTitle} style={{ marginTop: "0.5rem" }}>
              Largest net loss in this list: {topLoss.geography_label} (
              {fmtPeopleCompact(topLoss.value as number)})
            </p>
          ) : null}
        </div>
      ) : (
        <EmptyStage label="Not available">
          Internal migration observations are not loaded from the cloud yet.
        </EmptyStage>
      );
    }
  } else if (view === "residents" && residentMeasure === "birth") {
    const coverage = bornCoverage(bornKind);
    const measure = BORN_MEASURE[bornKind];
    const unitText = bornIsTotal ? "usual residents" : "share of usual residents";
    const pickedDistrict = birthRegion != null && !isRegionPick(birthRegion);
    const cardPlace =
      birthRegion == null
        ? (pack.birthRegions?.[BIRTH_EW_CODE] ?? null)
        : pickedDistrict
          ? birthLa.place
          : (pack.birthRegions?.[birthRegion] ?? null);
    const cardStatus = pickedDistrict ? birthLa.status : pack.birthRegions ? "ready" : "error";
    body = bornMap.length && pack.geometry ? (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            {bornKindLabel} – {unitText} – local authorities – {coverage} – Census Day 2021
          </h3>
          <AreaMap
            shapes={pack.geometry.shapes}
            areas={bornMap}
            month={0}
            measure={measure}
            mode="price"
            selected={pickedDistrict ? mapCode(birthRegion) : ""}
            comparison=""
            onSelect={(code) => {
              const district = code ? censusDistrictFor(code) : null;
              if (district) sync({ brg: birthRegion === district ? null : district });
            }}
            compact
            hoverOnly
            coverage={`Local authorities – ${coverage}`}
            mapLabel={`Map of local authorities shaded by ${bornKindLabel.toLowerCase()}, ${unitText}`}
          />
          <MapLegend title={bornIsTotal ? "Usual residents" : "Share of usual residents"} thresholds={breaks(measure, "price")} format={fmtBorn} />
        </section>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            {bornKindLabel} – English regions, Wales and Northern Ireland – Census Day 2021 – {unitText}
          </h3>
          <RankBars
            label={`${bornKindLabel} by region and nation`}
            rows={bornList.map((r) => ({ ...r, active: r.id === birthRegion }))}
            format={fmtBorn}
            onSelect={(id) => isRegionPick(id) && sync({ brg: birthRegion === id ? null : id })}
          />
        </section>
        <section className={s.panel}>
          <BirthplaceTopCountries place={cardPlace} status={cardStatus} chosen={birthRegion != null} unit="region or local authority" />
        </section>
      </div>
    ) : (
      <EmptyStage label="Not available">Census country of birth observations are not loaded from the cloud yet.</EmptyStage>
    );
  } else if (view === "residents" && residentMeasure === "lives") {
    const bl = pack.birthLinks;
    if (bl && bl.countries.length && bl.regions.length) {
      const left = bl.countries.map((c) => ({ id: c.iso3 || c.country, label: c.country, total: c.n, shape: countryIconShape(c.iso3) }));
      const right = bl.regions.map((code) => {
        const total = bl.nonUkBorn[code] ?? 0;
        // Map names (East of England), not the census label (East), so the page names places one way.
        const name = [...REGION_SHAPES, ...UK_NATION_SHAPES].find((r) => r.code === code)?.name ?? pack.birthRegions?.[code]?.name ?? code;
        return { id: code, label: name, total, shape: regionIconShape(code), note: `${fmtPeopleCompact(total)} born abroad` };
      });
      const pick: ThreadPick =
        bornPick && (bornPick.side === "left" ? left : right).some((e) => e.id === bornPick.id) ? bornPick : { side: "left", id: left[0]!.id };
      const pi = (pick.side === "left" ? left : right).findIndex((e) => e.id === pick.id);
      const linksFor = (pick.side === "left" ? bl.regions.map((_, j) => ({ j, v: bl.values[pi]?.[j] ?? 0 })) : left.map((_, i) => ({ j: i, v: bl.values[i]?.[pi] ?? 0 })))
        .filter((x) => x.v > 0)
        .sort((a, b) => b.v - a.v);
      const lead = linksFor[0];
      const readout =
        pick.side === "left"
          ? {
              head: `Born in ${left[pi]!.label} – Census 2021`,
              rows: [
                { label: "Living in England and Wales", value: fmtPeople(left[pi]!.total) },
                ...(lead
                  ? [{ label: `Most in ${right[lead.j]!.label}`, value: `${fmtPeople(lead.v)} (${((100 * lead.v) / left[pi]!.total).toFixed(1)}%)` }]
                  : []),
              ],
            }
          : {
              head: `Living in ${right[pi]!.label} – Census 2021`,
              rows: [
                { label: "Born outside the UK", value: fmtPeople(right[pi]!.total) },
                ...(lead ? [{ label: `Largest group – born in ${left[lead.j]!.label}`, value: fmtPeople(lead.v) }] : []),
              ],
            };
      body = (
        <div className={s.stack}>
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Where people born abroad live – country of birth by region – England and Wales – Census Day 2021 – usual residents
            </h3>
            <PlaceThreads
              label="Countries of birth joined to the regions where people born there live, England and Wales, Census 2021"
              heads={["Born in", "Lives in"]}
              left={left}
              right={right}
              value={(i, j) => bl.values[i]?.[j] ?? null}
              thresholds={[1000, 5000, 15000, 40000, 100000, 200000]}
              pick={pick}
              onPick={(p) => sync({ bpick: p })}
              format={fmtPeopleCompact}
              web={bornThreads === "all"}
              readout={(i, j, v) => ({
                head: `Born in ${left[i]!.label} – living in ${right[j]!.label}`,
                rows: [
                  { label: "Usual residents", value: fmtPeople(v) },
                  { label: `Share of all born in ${left[i]!.label}`, value: `${((100 * v) / left[i]!.total).toFixed(1)}%` },
                  { label: `Share of ${right[j]!.label}'s born abroad`, value: `${((100 * v) / (right[j]!.total || 1)).toFixed(1)}%` },
                ],
              })}
            />
            <ReadoutCard placement="inline" head={readout.head} rows={readout.rows} />
          </section>
        </div>
      );
    } else {
      body = <EmptyStage label="Not available">Detailed Census 2021 country of birth is not loaded from the cloud yet.</EmptyStage>;
    }
  } else if (view === "residents" && residentMeasure === "standout") {
    const sb = pack.birthStandout;
    body = sb && sb.places.length ? (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            The country of birth that stands out in each local authority – England and Wales – Census Day 2021 – usual residents
          </h3>
          <BirthplaceSquares pack={sb} />
        </section>
      </div>
    ) : (
      <EmptyStage label="Not available">Detailed Census 2021 country of birth is not loaded from the cloud yet.</EmptyStage>
    );
  } else if (view === "residents" && residentMeasure === "arrival") {
    body = arrivalPlaces.length ? (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            Residents born outside the UK, by year of arrival – England and Wales and its regions – Census Day 2021 – share of those born
            abroad
          </h3>
          <ArrivalLayers kinds={arrivalKinds} places={arrivalPlaces} selected={arrivalSel} onSelect={setArrivalSel} />
        </section>
      </div>
    ) : (
      <EmptyStage label="Not available">Census year of arrival observations are not loaded from the cloud yet.</EmptyStage>
    );
  } else if (view === "residents") {
    const placeLabel = isNiBirth
      ? "local government districts"
      : effectiveCensusPlace === "la"
        ? "local authorities"
        : "English regions and Wales";
    const emptyLabel =
      effectiveResidentMeasure === "passport"
        ? "Census passports held observations are not loaded from the cloud yet."
        : effectiveResidentMeasure === "arrival"
          ? "Census year of arrival observations are not loaded from the cloud yet."
          : isNiBirth
            ? "Northern Ireland census country of birth observations are not loaded from the cloud yet."
            : "Census country of birth observations are not loaded from the cloud yet.";
    // Birthplace (England and Wales) shows England and Wales' six largest countries of birth until a
    // region or local authority is chosen from the bars, then that place's three.
    const placePick = effectiveResidentMeasure === "birth" && !isNiBirth;
    const byLa = effectiveCensusPlace === "la";
    const cardsFromLa = byLa && birthRegion != null;
    const cardPlace = birthRegion == null
      ? (pack.birthRegions?.[BIRTH_EW_CODE] ?? null)
      : byLa
        ? birthLa.place
        : (pack.birthRegions?.[birthRegion] ?? null);
    const cardStatus = cardsFromLa ? birthLa.status : pack.birthRegions ? "ready" : "error";
    body = censusBars.length ? (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            {censusLabel} – {placeLabel} – Census Day 2021 – usual residents
          </h3>
          <RankBars
            label={`${censusLabel} by place`}
            rows={placePick ? censusBars.map((r) => ({ ...r, active: r.id === birthRegion })) : censusBars}
            format={fmtPeople}
            onSelect={placePick ? (id) => sync({ brg: birthRegion === id ? null : id }) : undefined}
          />
        </section>
        {placePick ? (
          <section className={s.panel}>
            <BirthplaceTopCountries
              place={cardPlace}
              status={cardStatus}
              chosen={birthRegion != null}
              unit={byLa ? "local authority" : "region"}
            />
          </section>
        ) : null}
        {censusTop ? (
          <p className={t.stageTitle} style={{ marginTop: "0.5rem" }}>
            Largest in this list: {censusTop.geography_label} (
            {fmtPeopleCompact(censusTop.value as number)})
          </p>
        ) : null}
      </div>
    ) : (
      <EmptyStage label="Not available">{emptyLabel}</EmptyStage>
    );
  } else if (view === "routes" && routeBreak === "nationality") {
    const latestLabel = visaPeriodLabel(adminPeriod, VISA_PERIOD_ENDS[adminPeriod].latest, true);
    const firstLabel = visaPeriodLabel(adminPeriod, VISA_PERIOD_ENDS[adminPeriod].first);
    body =
      tab === "asylum" ? (
        <NationalityBoard
          board={asylumData}
          status={asylumSlice.status}
          unitLabel="Asylum claims"
          unitWord="people claiming asylum"
          latestLabel={latestLabel}
          firstLabel={firstLabel}
          loadingWhat="Home Office asylum claims by nationality"
        />
      ) : (
        <NationalityBoard
          board={visaData}
          status={visaSlice.status}
          unitLabel={visaUnitLabel}
          unitWord="grants"
          latestLabel={latestLabel}
          firstLabel={firstLabel}
          loadingWhat="Home Office visas by nationality"
        />
      );
  } else if (view === "routes") {
    const isGrantRate = adminKind === "asylum_grant_rate";
    body = adminSeries[0]?.points.length ? (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            {routeLabel} – United Kingdom – {periodMenuLabel.toLowerCase()} –{" "}
            {isGrantRate ? "proportion of initial decisions" : "administrative events"}
          </h3>
          <TimeChart
            key={`ho-${adminKind}-${adminPeriod}`}
            series={adminSeries}
            cadence={adminPeriod === "calendar" ? "annual" : "quarterly"}
            format={
              isGrantRate
                ? (v) => `${(100 * v).toFixed(0)}%`
                : fmtPeopleCompact
            }
            periodLabel={(tv) => adminPeriodLabel(tv, adminPeriod)}
            label={`${routeLabel} (${periodMenuLabel})`}
            showTable={false}
          />
        </section>
      </div>
    ) : (
      <EmptyStage label="Not available">
        Home Office immigration system observations are not loaded from the cloud yet.
      </EmptyStage>
    );
  } else if (view === "data" && dataSeries === "census-birth-detailed") {
    body = <BirthDetailedTable pack={pack.birthDetailed} place={dataPlace} titleId={titleId} />;
  } else if (view === "data" && dataSeries === "ltim-historical") {
    body = <HistoricalTable pack={pack.historical} edition={histEdition} flow={histFlow} titleId={titleId} />;
  } else if (view === "data" && dataSeries === "name-matches") {
    body = <NameMatchTable rows={pack.nameMatches} source={matchSource} titleId={titleId} />;
  } else if (view === "data" && dataSeries === "visas-nationality") {
    body = (
      <NationalityBoardTable
        board={visaData}
        status={visaSlice.status}
        titleId={titleId}
        unitLabel={visaUnitLabel}
        latestLabel={visaPeriodLabel(adminPeriod, VISA_PERIOD_ENDS[adminPeriod].latest, true)}
        firstLabel={visaPeriodLabel(adminPeriod, VISA_PERIOD_ENDS[adminPeriod].first)}
        loadingWhat="Home Office visas by nationality"
      />
    );
  } else if (view === "data" && dataSeries === "asylum-nationality") {
    body = (
      <NationalityBoardTable
        board={asylumData}
        status={asylumSlice.status}
        titleId={titleId}
        unitLabel="people claiming asylum"
        latestLabel={visaPeriodLabel(adminPeriod, VISA_PERIOD_ENDS[adminPeriod].latest, true)}
        firstLabel={visaPeriodLabel(adminPeriod, VISA_PERIOD_ENDS[adminPeriod].first)}
        loadingWhat="Home Office asylum claims by nationality"
      />
    );
  } else if (view === "data" && dataSeries === "internal-la-age-sex") {
    body = (
      <AgeBandFlowsTable
        bands={ageBands}
        status={agePairs.status}
        titleId={titleId}
        placeName={laNames[ageArea] ?? ageArea}
        sexLabel={INTERNAL_SEX_OPTIONS.find((o) => o.value === internalSex)?.label ?? internalSex}
        loadingWhat="Internal migration by local authority, age and sex"
      />
    );
  } else {
    body = (
      <MigrationDataTable
        pack={pack}
        series={dataSeries}
        nationality={nationality}
        reasonGroup={reasonGroup}
        reasonFlow={reasonFlow}
        ageGroup={ageGroup}
        ageSex={ageSex}
        natGroup={natGroup}
        natFlow={natFlow}
        natReason={natReason}
        place={place}
        kind={kind}
        adminKind={adminKind}
        adminPeriod={adminPeriod}
        censusKind={censusKind}
        passportKind={passportKind}
        arrivalKind={arrivalKind}
        censusPlace={effectiveCensusPlace}
        residentNation={effectiveResidentNation}
        titleId={titleId}
      />
    );
  }

  const showFigures =
    view === "ledger" ||
    view === "nationalities" ||
    view === "data" ||
    view === "journeys" ||
    view === "routes" ||
    view === "residents" ||
    view === "history";
  const isCensusData =
    dataSeries === "census-birth" ||
    dataSeries === "census-passports" ||
    dataSeries === "census-arrival";
  const isNatData = view === "nationalities" || (view === "data" && dataSeries === "nationality");
  const isInternalData = MOVING_SERIES.has(dataSeries);
  const figures = view === "residents" && residentMeasure === "birth"
    ? bornFigures
    : isVisaNationality || isAsylumNationality
    ? routeFigures
    : view === "data" && dataSeries === "internal-la-age-sex"
    ? journeyFigures
    : view === "history" || (view === "data" && dataSeries === "ltim-historical")
    ? histFigures
    : view === "data" && dataSeries === "census-birth-detailed"
    ? residentFigures
    : view === "data" && dataSeries === "name-matches"
    ? natFigures
    : isNatData
    ? view === "nationalities" && countsIso
      ? countsFigures
      : natFigures
    : view === "journeys" || (view === "data" && isInternalData)
      ? journeyFigures
      : view === "routes" || (view === "data" && dataSeries === "home-office")
        ? routeFigures
        : view === "residents" || (view === "data" && isCensusData)
          ? residentFigures
          : ledgerFigures;
  const foot = isVisaNationality
    ? visasNatFoot
    : isAsylumNationality
    ? asylumNatFoot
    : view === "data" && dataSeries === "internal-la-age-sex"
    ? laAgeFoot
    : view === "history" || (view === "data" && dataSeries === "ltim-historical")
    ? histFoot
    : view === "data" && dataSeries === "name-matches"
    ? natFoot
    : view === "data" && dataSeries === "census-birth-detailed"
    ? residentFoot
    : isNatData
    ? natFoot
    : view === "journeys" || (view === "data" && isInternalData)
      ? journeyFoot
      : view === "routes" || (view === "data" && dataSeries === "home-office")
        ? routeFoot
        : view === "residents" || (view === "data" && isCensusData)
          ? residentFoot
          : ledgerFoot;
  const meta = isVisaNationality
    ? `United Kingdom · ${visaUnitLabel.toLowerCase()} · ${periodMenuLabel}`
    : isAsylumNationality
    ? `United Kingdom · asylum claims · ${periodMenuLabel}`
    : view === "data" && dataSeries === "internal-la-age-sex"
    ? `England and Wales · ${laNames[ageArea] ?? ageArea} · ${INTERNAL_SEX_OPTIONS.find((o) => o.value === internalSex)?.label ?? internalSex}`
    : view === "data" && dataSeries === "census-birth-detailed"
    ? "England and Wales · Census 2021 · detailed country of birth"
    : view === "data" && dataSeries === "name-matches"
    ? "Label matches · not a statistical link"
    : view === "history" || (view === "data" && dataSeries === "ltim-historical")
    ? `Survey estimates · ${histGroupLabel} · United Kingdom · ended 2019`
    : isNatData
    ? `Top ten at YE Jun 2026 · ${natGroupText} · United Kingdom`
    : (view === "ledger" && lens === "reason") || (view === "data" && dataSeries === "reason")
      ? `${reasonGroupLabelText} · ${reasonFlowLabel} · United Kingdom`
      : (view === "ledger" && lens === "age") || (view === "data" && dataSeries === "age-sex")
        ? `${ageGroupLabelText} · ${reasonFlowLabel} · ${ageSexLabel} · United Kingdom`
        : (view === "ledger" && lens === "components") ||
            (view === "data" && dataSeries === "components")
          ? "United Kingdom · mid-year · People 01 Follow"
          : view === "ledger" ||
              (view === "data" &&
                !isInternalData &&
                dataSeries !== "home-office" &&
                !isCensusData &&
                dataSeries !== "reason" &&
                dataSeries !== "age-sex" &&
                dataSeries !== "components")
            ? `${natLabel} · United Kingdom`
          : view === "journeys" || (view === "data" && isInternalData)
            ? "England and Wales · LAD23 · YE Jun 2025"
            : view === "routes" || (view === "data" && dataSeries === "home-office")
              ? `Administrative · ${periodMenuLabel}`
              : view === "residents" || (view === "data" && isCensusData)
                ? view === "residents" && residentMeasure === "birth"
                  ? `${bornCoverage(bornKind)} · Census 2021 · Birthplace`
                  : `${nationCoverageLabel} · Census 2021 · ${residentMeasureLabel(effectiveResidentMeasure)}`
                : undefined;

  return (
    <>
      <ExplorerHead views={views} view={tab} onView={(id) => sync({ view: id })} />
      {showFigures && <FigureStrip figures={figures} />}
      {controls}
      <Stage
        title={views.find((v) => v.id === tab)?.label ?? "Migration"}
        meta={meta}
        foot={foot}
      >
        {body}
      </Stage>
    </>
  );
}

function MigrationDataTable({
  pack,
  series,
  nationality,
  reasonGroup,
  reasonFlow,
  ageGroup,
  ageSex,
  natGroup,
  natFlow,
  natReason,
  place,
  kind,
  adminKind,
  adminPeriod,
  censusKind,
  passportKind,
  arrivalKind,
  censusPlace,
  residentNation,
  titleId,
}: {
  pack: MigrationPack;
  series: string;
  nationality: MigrationNationality;
  reasonGroup: ReasonGroup;
  reasonFlow: ReasonFlow;
  ageGroup: AgeSexGroup;
  ageSex: AgeSexSex;
  natGroup: NationalityGroup;
  natFlow: NationalityFlow;
  natReason: NationalityReason;
  place: InternalPlace;
  kind: InternalKind;
  adminKind: AdminKind;
  adminPeriod: AdminPeriod;
  censusKind: ResidentBirthKind;
  passportKind: CensusPassportKind;
  arrivalKind: CensusArrivalKind;
  censusPlace: CensusPlace;
  residentNation: ResidentNation;
  titleId: string;
}) {
  if (
    series === "census-birth" ||
    series === "census-passports" ||
    series === "census-arrival"
  ) {
    const niBirth = series === "census-birth" && residentNation === "northern_ireland";
    const obs =
      series === "census-passports"
        ? pack.censusPassports?.observations ?? []
        : series === "census-arrival"
          ? pack.censusArrival?.observations ?? []
          : niBirth
            ? pack.censusBirthNi?.observations ?? []
            : pack.censusBirth?.observations ?? [];
    const birthKind = coerceBirthKind(censusKind, residentNation);
    const stockKind =
      series === "census-passports"
        ? passportKind
        : series === "census-arrival"
          ? arrivalKind
          : birthKind;
    const label =
      series === "census-passports"
        ? censusPassportLabel(passportKind)
        : series === "census-arrival"
          ? censusArrivalLabel(arrivalKind)
          : censusKindLabel(birthKind);
    const empty =
      series === "census-passports"
        ? "Census passports held observations are not loaded yet."
        : series === "census-arrival"
          ? "Census year of arrival observations are not loaded yet."
          : niBirth
            ? "Northern Ireland census country of birth observations are not loaded yet."
            : "Census country of birth observations are not loaded yet.";
    const placeLevel = niBirth && censusPlace === "region" ? "la" : censusPlace;
    const rows = usableObs(filterCensusLevel(filterCensusKind(obs, stockKind), placeLevel))
      .slice()
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
    if (!rows.length) {
      return <EmptyStage label="In preparation">{empty}</EmptyStage>;
    }
    const placeLabel = niBirth
      ? "local government districts"
      : placeLevel === "la"
        ? "local authorities"
        : "regions and Wales";
    const tableId = `${titleId}-${series}`;
    return (
      <div className={t.tableGroup}>
        <p className={t.stageTitle} id={tableId}>
          {label} – {placeLabel} – Census Day 2021 – usual residents
        </p>
        <div className={t.tableWrap}>
          <table className={t.table} aria-labelledby={tableId}>
            <thead>
              <tr>
                <th scope="col">Place</th>
                <th scope="col">Code</th>
                <th scope="col">People</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 400).map((r) => (
                <tr key={r.geography_code}>
                  <th scope="row">{r.geography_label}</th>
                  <td>{r.geography_code}</td>
                  <td>{r.value != null ? fmtPeople(r.value) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (series === "components") {
    const uk = filterGeo(pack.components?.observations ?? [], "K02000001");
    const kinds = [
      "international_in",
      "international_out",
      "international_net",
    ] as const;
    const labels: Record<(typeof kinds)[number], string> = {
      international_in: "International in",
      international_out: "International out",
      international_net: "International net",
    };
    const byKind = kinds.flatMap((k) =>
      usableObs(filterKind(uk, k)).map((r) => ({ row: r, kind: k })),
    );
    byKind.sort(
      (a, b) =>
        b.row.period_end.localeCompare(a.row.period_end) ||
        a.kind.localeCompare(b.kind),
    );
    if (!byKind.length) {
      return (
        <EmptyStage label="In preparation">
          Population components of change are not loaded yet (People 01 Follow).
        </EmptyStage>
      );
    }
    return (
      <div className={t.tableGroup}>
        <p className={t.stageTitle} id={`${titleId}-components`}>
          International migration components – United Kingdom – mid-year – persons
        </p>
        <div className={t.tableWrap}>
          <table className={t.table} aria-labelledby={`${titleId}-components`}>
            <thead>
              <tr>
                <th scope="col">Year to mid</th>
                <th scope="col">Component</th>
                <th scope="col">People</th>
              </tr>
            </thead>
            <tbody>
              {byKind.slice(0, 400).map(({ row: r, kind: k }) => (
                <tr key={`${k}-${r.period_end}`}>
                  <th scope="row">{r.period_end.slice(0, 4)}</th>
                  <td>{labels[k]}</td>
                  <td>{r.value != null ? fmtPeople(r.value) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (series === "home-office") {
    const rows = usableObs(
      filterAdminKind(filterAdminPeriod(pack.homeOffice?.observations ?? [], adminPeriod), adminKind),
    )
      .slice()
      .sort((a, b) => b.period_end.localeCompare(a.period_end));
    if (!rows.length) {
      return (
        <EmptyStage label="In preparation">
          Home Office administrative observations are not loaded yet.
        </EmptyStage>
      );
    }
    const routeLabel = adminKindLabel(adminKind);
    const periodLabel =
      ADMIN_PERIOD_OPTIONS.find((o) => o.value === adminPeriod)?.label ?? adminPeriod;
    return (
      <div className={t.tableGroup}>
        <p className={t.stageTitle} id={`${titleId}-home-office`}>
          {routeLabel} – United Kingdom – {periodLabel.toLowerCase()} – administrative events
        </p>
        <div className={t.tableWrap}>
          <table className={t.table} aria-labelledby={`${titleId}-home-office`}>
            <thead>
              <tr>
                <th scope="col">Period</th>
                <th scope="col">Events</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const [y, m] = r.period_end.split("-").map(Number);
                const tVal = (y ?? 0) + ((m ?? 1) - 1) / 12;
                return (
                  <tr key={`${r.period_end}-${adminKind}`}>
                    <th scope="row">{adminPeriodLabel(tVal, adminPeriod)}</th>
                    <td>{r.value != null ? fmtPeople(r.value) : "—"}</td>
                    <td>{r.observation_status}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (series === "internal") {
    const rows = usableObs(
      filterInternalLevel(filterInternalKind(pack.internal?.observations ?? [], kind), place),
    )
      .slice()
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
    if (!rows.length) {
      return (
        <EmptyStage label="In preparation">
          Internal migration observations are not loaded yet.
        </EmptyStage>
      );
    }
    const placeLabel = place === "la" ? "local authorities" : "regions and Wales";
    return (
      <div className={t.tableGroup}>
        <p className={t.stageTitle} id={`${titleId}-internal`}>
          Internal migration {kind} – {placeLabel} – YE Jun 2025 – persons
        </p>
        <div className={t.tableWrap}>
          <table className={t.table} aria-labelledby={`${titleId}-internal`}>
            <thead>
              <tr>
                <th scope="col">Place</th>
                <th scope="col">Code</th>
                <th scope="col">People</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 400).map((r) => (
                <tr key={r.geography_code}>
                  <th scope="row">{r.geography_label}</th>
                  <td>{r.geography_code}</td>
                  <td>{r.value != null ? fmtPeople(r.value) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (series === "uncertainty") {
    const rows = usableObs(filterNationality(pack.uncertainty?.observations ?? [], nationality))
      .slice()
      .sort(
        (a, b) =>
          b.period_end.localeCompare(a.period_end) ||
          notePart(a.notes, "flow").localeCompare(notePart(b.notes, "flow")) ||
          notePart(a.notes, "bound").localeCompare(notePart(b.notes, "bound")),
      );
    if (!rows.length) {
      return (
        <EmptyStage label="In preparation">
          LTIM uncertainty intervals are not loaded yet.
        </EmptyStage>
      );
    }
    const natLabel = nationalityLabel(nationality);
    return (
      <div className={t.tableGroup}>
        <p className={t.stageTitle} id={`${titleId}-uncertainty`}>
          LTIM Table 2 intervals – {natLabel} – United Kingdom – persons
        </p>
        <div className={t.tableWrap}>
          <table className={t.table} aria-labelledby={`${titleId}-uncertainty`}>
            <thead>
              <tr>
                <th scope="col">Year ending</th>
                <th scope="col">Flow</th>
                <th scope="col">Bound</th>
                <th scope="col">People</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 500).map((r) => {
                const [y, m] = r.period_end.split("-").map(Number);
                const tVal = (y ?? 0) + ((m ?? 1) - 1) / 12;
                const flow = notePart(r.notes, "flow");
                const bound = notePart(r.notes, "bound");
                return (
                  <tr key={`${r.period_end}-${flow}-${bound}`}>
                    <th scope="row">{yePeriodLabel(tVal)}</th>
                    <td>{flow}</td>
                    <td>{bound}</td>
                    <td>{r.value != null ? fmtPeople(r.value) : "—"}</td>
                    <td>{r.observation_status}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (series === "reason") {
    const rows = usableObs(
      filterReasonFlow(
        filterReasonGroup(pack.reason?.observations ?? [], reasonGroup),
        reasonFlow,
      ),
    )
      .filter((r) =>
        REASON_CHART_KINDS.some(
          (k) => k.id === notePart(r.notes, "reason") && k.groups.includes(reasonGroup),
        ),
      )
      .slice()
      .sort(
        (a, b) =>
          b.period_end.localeCompare(a.period_end) ||
          notePart(a.notes, "reason").localeCompare(notePart(b.notes, "reason")),
      );
    if (!rows.length) {
      return (
        <EmptyStage label="In preparation">LTIM reason observations are not loaded yet.</EmptyStage>
      );
    }
    const groupLabel = reasonGroupLabel(reasonGroup);
    const flowLabel =
      REASON_FLOW_OPTIONS.find((o) => o.value === reasonFlow)?.label ?? reasonFlow;
    return (
      <div className={t.tableGroup}>
        <p className={t.stageTitle} id={`${titleId}-reason`}>
          {flowLabel} by reason – {groupLabel} – United Kingdom – persons
        </p>
        <div className={t.tableWrap}>
          <table className={t.table} aria-labelledby={`${titleId}-reason`}>
            <thead>
              <tr>
                <th scope="col">Year ending</th>
                <th scope="col">Reason</th>
                <th scope="col">People</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 500).map((r) => {
                const [y, m] = r.period_end.split("-").map(Number);
                const tVal = (y ?? 0) + ((m ?? 1) - 1) / 12;
                const reason = notePart(r.notes, "reason");
                return (
                  <tr key={`${r.period_end}-${reason}`}>
                    <th scope="row">{yePeriodLabel(tVal)}</th>
                    <td>{reason}</td>
                    <td>{r.value != null ? fmtPeople(r.value) : "—"}</td>
                    <td>{r.observation_status}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (series === "nationality") {
    const rows = NATIONALITY_YEARS.flatMap((year) =>
      nationalityBoard(pack.nationality?.observations ?? [], {
        group: natGroup,
        flow: natFlow,
        reason: natReason,
        year,
      })
        .filter((r) => r.value != null)
        .map((r) => ({ year, ...r })),
    );
    if (!rows.length) {
      return (
        <EmptyStage label="In preparation">
          LTIM nationality observations are not loaded yet.
        </EmptyStage>
      );
    }
    const scope =
      natGroup === "eu_settled"
        ? `${nationalityFlowLabel(natFlow)} – ${nationalityGroupLabel(natGroup)}`
        : `${nationalityFlowLabel(natFlow)} – ${nationalityGroupLabel(natGroup)} – ${nationalityReasonLabel(natReason).toLowerCase()}`;
    return (
      <div className={t.tableGroup}>
        <p className={t.stageTitle} id={`${titleId}-nationality`}>
          {scope} – top ten nationalities – United Kingdom – persons
        </p>
        <div className={t.tableWrap}>
          <table className={t.table} aria-labelledby={`${titleId}-nationality`}>
            <thead>
              <tr>
                <th scope="col">Year ending</th>
                <th scope="col">Nationality</th>
                <th scope="col">Country</th>
                <th scope="col">Rank at YE Jun 2026</th>
                <th scope="col">People</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.year}-${r.nationality}`}>
                  <th scope="row">{nationalityYearLabel(r.year)}</th>
                  <td>{r.nationality}</td>
                  <td>{r.country}</td>
                  <td>{r.rank}</td>
                  <td>{r.value != null ? fmtPeople(r.value) : "—"}</td>
                  <td>{r.provisional ? "provisional" : "final"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (series === "age-sex") {
    const rows = usableObs(
      filterAgeSexSex(
        filterAgeSexFlow(
          filterAgeSexGroup(pack.ageSex?.observations ?? [], ageGroup),
          reasonFlow,
        ),
        ageSex,
      ),
    )
      .filter((r) => notePart(r.notes, "age") !== "all")
      .slice()
      .sort(
        (a, b) =>
          b.period_end.localeCompare(a.period_end) ||
          notePart(a.notes, "age").localeCompare(notePart(b.notes, "age")),
      );
    if (!rows.length) {
      return (
        <EmptyStage label="In preparation">
          LTIM age and sex observations are not loaded yet.
        </EmptyStage>
      );
    }
    const groupLabel = ageSexGroupLabel(ageGroup);
    const flowLabel =
      REASON_FLOW_OPTIONS.find((o) => o.value === reasonFlow)?.label ?? reasonFlow;
    const sexLabel = AGE_SEX_SEX_OPTIONS.find((o) => o.value === ageSex)?.label ?? ageSex;
    return (
      <div className={t.tableGroup}>
        <p className={t.stageTitle} id={`${titleId}-age-sex`}>
          {flowLabel} by age – {groupLabel} – {sexLabel} – United Kingdom – persons
        </p>
        <div className={t.tableWrap}>
          <table className={t.table} aria-labelledby={`${titleId}-age-sex`}>
            <thead>
              <tr>
                <th scope="col">Year ending</th>
                <th scope="col">Age</th>
                <th scope="col">People</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 500).map((r) => {
                const [y, m] = r.period_end.split("-").map(Number);
                const tVal = (y ?? 0) + ((m ?? 1) - 1) / 12;
                const age = notePart(r.notes, "age");
                return (
                  <tr key={`${r.period_end}-${age}`}>
                    <th scope="row">{yePeriodLabel(tVal)}</th>
                    <td>{age}</td>
                    <td>{r.value != null ? fmtPeople(r.value) : "—"}</td>
                    <td>{r.observation_status}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const packKey = series === "emigration" ? "emigration" : series === "net" ? "net" : "immigration";
  const label =
    series === "emigration"
      ? "Long-term emigration"
      : series === "net"
        ? "Net migration"
        : "Long-term immigration";
  const rows = usableObs(filterNationality(pack[packKey]?.observations ?? [], nationality))
    .slice()
    .sort((a, b) => b.period_end.localeCompare(a.period_end));

  if (!rows.length) {
    return (
      <EmptyStage label="In preparation">{label} observations are not loaded yet.</EmptyStage>
    );
  }

  const natLabel = nationalityLabel(nationality);
  return (
    <div className={t.tableGroup}>
      <p className={t.stageTitle} id={`${titleId}-${packKey}`}>
        {label} – {natLabel} – United Kingdom – persons
      </p>
      <div className={t.tableWrap}>
        <table className={t.table} aria-labelledby={`${titleId}-${packKey}`}>
          <thead>
            <tr>
              <th scope="col">Year ending</th>
              <th scope="col">People</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const [y, m] = r.period_end.split("-").map(Number);
              const tVal = (y ?? 0) + ((m ?? 1) - 1) / 12;
              return (
                <tr key={`${r.period_end}-${noteNat(r.notes)}`}>
                  <th scope="row">{yePeriodLabel(tVal)}</th>
                  <td>{r.value != null ? fmtPeople(r.value) : "—"}</td>
                  <td>{r.observation_status}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function noteNat(notes: string): string {
  return notePart(notes, "nationality");
}

function notePart(notes: string, key: string): string {
  const prefix = `${key}=`;
  for (const part of notes.split(";")) {
    const chunk = part.trim();
    if (chunk.startsWith(prefix)) return chunk.slice(prefix.length);
  }
  return "";
}

/** Stable labels for T6 origin codes (matrix columns). */
const ORIGIN_LABELS: Record<string, string> = {
  E12000001: "North East",
  E12000002: "North West",
  E12000003: "Yorkshire and The Humber",
  E12000004: "East Midlands",
  E12000005: "West Midlands",
  E12000006: "East",
  E12000007: "London",
  E12000008: "South East",
  E12000009: "South West",
  W92000004: "Wales",
  S92000003: "Scotland",
  N92000002: "Northern Ireland",
};
