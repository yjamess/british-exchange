"use client";

/**
 * Economy Domain 03 — Employment & Labour Market.
 * Flagship: The British Workforce — Britain in 100 people, then composition over time.
 * Outside the Workforce uses INAC reason levels. Working week: 168-hour squares,
 * hours calendar, FT/PT, one pressure chart (Show: want more hours | no full-time).
 * Vacancies – workforce jobs are Ready. Geography links Regions HI00 rates (no Economy
 * fork) — map-first wide choropleth with ranks below (Energy / Wages shape; never
 * geoSplit). Industry uses JOBS02 section levels. Discouraged workers join Outside
 * the Workforce (LFL8). British firms (enterprises, demography, insolvencies) moved
 * here from Trade.
 */

import { useCallback, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Term } from "../term";
import { EconomyStageFollow } from "../connections";
import { ReadoutCard } from "../instrument/ReadoutCard";
import { ChangeRows, RankBars, TimeChart } from "../instrument/TimeChart";
import { GlyphRows, type GlyphKey, type GlyphRow } from "../instrument/GlyphRows";
import { LabelledColumns } from "../instrument/LabelledColumns";
import { RegionMap, type RegionDatum } from "../map";
import { fmtT } from "../data";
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
  type ExplorerFigure,
  type ExplorerView,
} from "../template";
import s from "../energy/generation.module.css";
import { PEOPLE_GLYPH_PLATES, Plate, WORK_PLATES } from "../Plate";
import { PeopleHundred } from "./PeopleHundred";
import { HoursWeek } from "./HoursWeek";
import { HalftoneMotion, type MotionAtlas } from "../motion";
import { ECONOMY_SOURCE, economyPeriod, economySource } from "./citations";
import { num, signed, span } from "./format";
import { SpecimenDetailRise } from "../SpecimenDetailRise";
import type { EmploymentPack, SeriesPack } from "./types";
import type { Observation } from "@/lib/api";

/** work-sections.py atlases: 20 frames, 4×5, 500px square. Frame 0 = the still plate. */
const workAtlas = (file: string): MotionAtlas => ({
  src: `/brand/plates/w-${file}-atlas-4x5-500.jpg`,
  cols: 4,
  rows: 5,
  frames: 20,
  frameWidth: 500,
  frameHeight: 500,
});

/** Sections whose kit moves (SIC letter → loop). The rest stay still plates. */
const WORK_MOTION: Partial<Record<keyof typeof WORK_PLATES, { atlas: MotionAtlas; fps: number }>> = {
  A: { atlas: workAtlas("farming"), fps: 8 },
  B: { atlas: workAtlas("mining"), fps: 6 },
  C: { atlas: workAtlas("factory"), fps: 6 },
  F: { atlas: workAtlas("construction"), fps: 5 },
  H: { atlas: workAtlas("transport"), fps: 8 },
  I: { atlas: workAtlas("hospitality"), fps: 6 },
  K: { atlas: workAtlas("finance"), fps: 5 },
  N: { atlas: workAtlas("admin"), fps: 5 },
  Q: { atlas: workAtlas("health"), fps: 4 },
  S: { atlas: workAtlas("services"), fps: 8 },
};
import {
  asRegionalLabourMeasure,
  asWorkforceShow,
  compositionSeries,
  finalObs,
  fmtPeopleShort,
  fmtPeopleThousands,
  fmtRate,
  fmtSharePct,
  industryJobsFacts,
  industryJobsPoints,
  latestIndustryJobRanks,
  latestReasonSlice,
  latestOccupationSlice,
  latestRegionalRanks,
  latestUnderemploymentRate,
  latestWorkforceSlice,
  monthlyPoints,
  underemploymentRatePoints,
  windowLabel,
  rateSeries,
  reasonSeries,
  shareRows,
  workforceParts,
  type RegionalLabourMeasure,
  type WorkforceShow,
} from "./workforce-model";
import { coerceFromYear, fromYearOptions, pointsFrom } from "./series-window";
import {
  annualPoints,
  displayLabel,
  filterNotes,
  fmtCount,
  isInsolvencyHeadline,
  isUkEnterpriseGeo,
  latestValue,
  notePart,
  pointsFrom as firmObsPoints,
} from "./investment-model";

const VIEWS: ExplorerView[] = [
  { id: "workforce", label: "The British workforce" },
  { id: "rates", label: "Employment rates" },
  { id: "inactive", label: "Outside the workforce" },
  { id: "industry", label: "What Britain does for work" },
  { id: "hours", label: "The working week" },
  { id: "vacancies", label: "Job vacancies" },
  { id: "firms", label: "British firms" },
  { id: "geography", label: "Map" },
  { id: "data", label: "Data" },
];

const SHOW_OPTIONS: PrintOption<WorkforceShow>[] = [
  { value: "share", label: "Share of working age" },
  { value: "people", label: "People" },
];

/** Working week: which “not enough hours” series the pressure chart shows. */
type HoursPressure = "want-hours" | "no-full-time";

const PRESSURE_OPTIONS: PrintOption<HoursPressure>[] = [
  { value: "want-hours", label: "Want more hours" },
  { value: "no-full-time", label: "Could not find full-time" },
];

function asHoursPressure(raw: string | null): HoursPressure {
  return raw === "no-full-time" ? "no-full-time" : "want-hours";
}

const GEO_MEASURE_OPTIONS: PrintOption<RegionalLabourMeasure>[] = [
  { value: "employment", label: "Employment rate" },
  { value: "unemployment", label: "Unemployment rate" },
  { value: "inactivity", label: "Inactivity rate" },
];

const GEO_MEASURE_TITLE: Record<RegionalLabourMeasure, string> = {
  employment: "Employment rate",
  unemployment: "Unemployment rate",
  inactivity: "Inactivity rate",
};

/** ONS English ITL1 regions — the shapes RegionMap can draw. */
const ENGLISH_REGION = /^E1200000[1-9]$/;
/** UK country rows in HI00 (not drawn on the English-region map). */
const NATION_CODES = new Set(["E92000001", "W92000004", "S92000003", "N92000002"]);

function asView(raw: string | null): string {
  return VIEWS.some((v) => v.id === raw) ? (raw as string) : "workforce";
}

function viewLabel(id: string): string {
  return VIEWS.find((v) => v.id === id)?.label ?? "Employment";
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Three-month window starting at month index (0-based from year 0): "May–Jul 2026", "Dec 2025–Feb 2026". */
function lfsWindow(y: number, m0: number): string {
  const startY = y + Math.floor(m0 / 12);
  const startM = ((m0 % 12) + 12) % 12;
  const endIdx = m0 + 2;
  const endY = y + Math.floor(endIdx / 12);
  const endM = ((endIdx % 12) + 12) % 12;
  return startY === endY
    ? `${MON[startM]}–${MON[endM]} ${endY}`
    : `${MON[startM]} ${startY}–${MON[endM]} ${endY}`;
}

/** LMS monthly rows (LFS and vacancies) are three-month averages stored at the middle month. */
function labelMonth(iso: string): string {
  return lfsWindow(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 2);
}

/** Regional LFS rows are stored at the first month of the three-month window. */
function labelWindowFrom(iso: string): string {
  return lfsWindow(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1);
}

/** A single calendar month (insolvencies). */
function labelCalMonth(iso: string): string {
  return fmtT(Number(iso.slice(0, 4)) + (Number(iso.slice(5, 7)) - 1) / 12, "monthly");
}

/** Quarterly rows (workforce jobs): "Q2 2026". */
function labelQuarter(iso: string): string {
  return `Q${Math.floor((Number(iso.slice(5, 7)) - 1) / 3) + 1} ${iso.slice(0, 4)}`;
}

export function EmploymentCanvas({ pack }: { pack: EmploymentPack }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [view, setView] = useState(() => asView(searchParams.get("view")));
  const [show, setShow] = useState<WorkforceShow>(() =>
    asWorkforceShow(searchParams.get("show")),
  );
  const [pressure, setPressure] = useState<HoursPressure>(() =>
    asHoursPressure(searchParams.get("pressure")),
  );
  const [industryRaw, setIndustry] = useState(() => searchParams.get("industry") ?? "all");
  /** Specimen under the pointer or keyboard focus: its plate plays its loop (one at a time). */
  const [hoverIndustry, setHoverIndustry] = useState<string | null>(null);
  const [geoMeasure, setGeoMeasure] = useState<RegionalLabourMeasure>(() =>
    asRegionalLabourMeasure(searchParams.get("measure")),
  );
  const [fromRaw, setFrom] = useState(() => searchParams.get("from") ?? "");
  /** Outside the workforce: the year the reason rows are compared with. */
  const [sinceRaw, setSince] = useState(() => searchParams.get("since") ?? "");
  const [dataSeries, setDataSeries] = useState(() => searchParams.get("series") ?? "");
  /** Selected English region on the Geography map / list (local; not a URL key yet). */
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);

  const sync = useCallback(
    (next: {
      view?: string;
      show?: WorkforceShow;
      pressure?: HoursPressure;
      measure?: RegionalLabourMeasure;
      industry?: string;
      from?: string;
      since?: string;
      series?: string;
    }) => {
      const v = next.view ?? view;
      const sh = next.show ?? show;
      const pr = next.pressure ?? pressure;
      const since = next.since ?? sinceRaw;
      const measure = next.measure ?? geoMeasure;
      const ind = next.industry ?? industryRaw;
      const fr = next.from ?? fromRaw;
      const ser = next.series ?? dataSeries;
      const u = new URLSearchParams(window.location.search);
      u.set("domain", "employment");
      u.set("view", v);
      if (v === "workforce") {
        u.set("show", sh);
      } else {
        u.delete("show");
      }
      u.delete("compare");
      if (v === "hours") u.set("pressure", pr);
      else u.delete("pressure");
      if (v === "geography") u.set("measure", measure);
      else u.delete("measure");
      if (v === "industry" && ind && ind !== "all") u.set("industry", ind);
      else u.delete("industry");
      if (v === "rates" || v === "inactive" || v === "hours" || v === "vacancies") {
        if (fr) u.set("from", fr);
        else u.delete("from");
      } else u.delete("from");
      if (v === "inactive" && since) u.set("since", since);
      else u.delete("since");
      if (v === "data" && ser) u.set("series", ser);
      else u.delete("series");
      window.history.replaceState(null, "", `${pathname}?${u}`);
      if (next.view != null) setView(next.view);
      if (next.since != null) setSince(next.since);
      if (next.show != null) setShow(next.show);
      if (next.pressure != null) setPressure(next.pressure);
      if (next.industry != null) setIndustry(next.industry);
      if (next.from != null) setFrom(next.from);
      if (next.series != null) setDataSeries(next.series);
      if (next.measure != null) {
        setGeoMeasure(next.measure);
        setSelectedRegion(null);
      }
    },
    [pathname, view, show, pressure, geoMeasure, industryRaw, fromRaw, sinceRaw, dataSeries],
  );

  const toggleRegion = useCallback((code: string) => {
    setSelectedRegion((cur) => (cur === code ? null : code));
  }, []);

  const geoPack =
    geoMeasure === "unemployment"
      ? pack.regionalUnemploymentRate
      : geoMeasure === "inactivity"
        ? pack.regionalInactivityRate
        : pack.regionalEmploymentRate;

  const geoRanks = useMemo(
    () => latestRegionalRanks(geoPack?.observations ?? []),
    [geoPack],
  );

  const industryRanks = useMemo(
    () => latestIndustryJobRanks(pack.workforceJobsByIndustry?.observations ?? []),
    [pack.workforceJobsByIndustry],
  );
  const occupationTop = useMemo(() => {
    const occ = latestOccupationSlice(pack.employmentByOccupation?.observations ?? []);
    const top = occ?.ranks[0];
    return occ && top ? { window: occ.window, top } : null;
  }, [pack.employmentByOccupation]);

  const enterpriseRows = useMemo(
    () => (pack.enterprises?.observations ?? []).filter(isUkEnterpriseGeo),
    [pack.enterprises],
  );
  const enterpriseYear = useMemo(() => {
    const years = enterpriseRows.map((r) => r.period_start.slice(0, 4)).sort();
    return years.at(-1) ?? null;
  }, [enterpriseRows]);
  const enterpriseRanks = useMemo(() => {
    const ranked: { id: string; label: string; v: number }[] = [];
    for (const r of enterpriseRows) {
      const cat = notePart(r.notes ?? "", "category");
      if (!cat || cat === "total") continue;
      if (r.value == null || !Number.isFinite(r.value)) continue;
      ranked.push({ id: cat, label: displayLabel(r.notes ?? "", cat), v: r.value });
    }
    ranked.sort((a, b) => b.v - a.v);
    return ranked.slice(0, 12);
  }, [enterpriseRows]);
  const enterpriseTotal = useMemo(() => {
    const total = enterpriseRows.find((r) => notePart(r.notes ?? "", "category") === "total");
    return total?.value != null && Number.isFinite(total.value) ? (total.value as number) : null;
  }, [enterpriseRows]);
  const demogBirths = useMemo(
    () =>
      filterNotes(pack.demography?.observations ?? [], (n) => notePart(n, "category") === "births"),
    [pack.demography],
  );
  const demogDeaths = useMemo(
    () =>
      filterNotes(pack.demography?.observations ?? [], (n) => notePart(n, "category") === "deaths"),
    [pack.demography],
  );
  const insolvencyPts = useMemo(
    () =>
      firmObsPoints(
        (pack.insolvencies?.observations ?? []).filter(isInsolvencyHeadline),
      ),
    [pack.insolvencies],
  );
  const industryOptions = useMemo<PrintOption<string>[]>(
    () => [
      { value: "all", label: "All industries" },
      ...(industryRanks?.ranks ?? []).map((r) => ({ value: r.id, label: r.label })),
    ],
    [industryRanks],
  );
  const industry =
    industryRaw !== "all" && industryRanks?.ranks.some((r) => r.id === industryRaw)
      ? industryRaw
      : "all";
  const selectedIndustry = industry === "all" ? null : industryRanks?.ranks.find((r) => r.id === industry) ?? null;

  const chooseIndustry = useCallback(
    (id: string) => {
      sync({ industry: id === industry ? "all" : id });
    },
    [sync, industry],
  );

  const slice = useMemo(
    () =>
      latestWorkforceSlice(
        pack.employmentLevel?.observations ?? [],
        pack.unemploymentLevel?.observations ?? [],
        pack.inactivityLevel?.observations ?? [],
      ),
    [pack.employmentLevel, pack.unemploymentLevel, pack.inactivityLevel],
  );
  const stackSeries = useMemo(
    () =>
      compositionSeries(
        pack.employmentLevel?.observations ?? [],
        pack.unemploymentLevel?.observations ?? [],
        pack.inactivityLevel?.observations ?? [],
      ),
    [pack.employmentLevel, pack.unemploymentLevel, pack.inactivityLevel],
  );
  const linesAll = useMemo(
    () =>
      rateSeries(
        pack.employmentRate?.observations ?? [],
        pack.inactivityRate?.observations ?? [],
        pack.unemploymentRate?.observations ?? [],
      ),
    [pack.employmentRate, pack.inactivityRate, pack.unemploymentRate],
  );
  const fromSourcePts = useMemo(() => {
    if (view === "hours") return monthlyPoints(pack.averageHours?.observations ?? []);
    if (view === "vacancies") return monthlyPoints(pack.vacancies?.observations ?? []);
    if (view === "inactive") {
      const reason = reasonSeries({
        reasonStudents: pack.reasonStudents?.observations ?? [],
        reasonFamilyHome: pack.reasonFamilyHome?.observations ?? [],
        reasonTempSick: pack.reasonTempSick?.observations ?? [],
        reasonLongTermSick: pack.reasonLongTermSick?.observations ?? [],
        reasonRetired: pack.reasonRetired?.observations ?? [],
        reasonOther: pack.reasonOther?.observations ?? [],
        reasonDiscouraged: pack.reasonDiscouraged?.observations ?? [],
      });
      return reason[0]?.points ?? [];
    }
    return linesAll[0]?.points ?? [];
  }, [view, pack, linesAll]);
  const fromOpts = useMemo(() => fromYearOptions(fromSourcePts), [fromSourcePts]);
  const fromYear = coerceFromYear(fromRaw || null, fromSourcePts);
  const lines = useMemo(
    () =>
      linesAll.map((sr) => ({
        ...sr,
        points: pointsFrom(sr.points, fromYear),
      })),
    [linesAll, fromYear],
  );
  const dataSeriesOptions = useMemo(() => employmentDataSeriesOptions(pack), [pack]);
  const activeDataSeries =
    dataSeriesOptions.find((o) => o.value === dataSeries)?.value ??
    dataSeriesOptions[0]?.value ??
    "";

  const latestEmpRate = finalObs(pack.employmentRate?.observations ?? []).at(-1);
  const latestInactRate = finalObs(pack.inactivityRate?.observations ?? []).at(-1);
  const latestUnempRate = finalObs(pack.unemploymentRate?.observations ?? []).at(-1);
  const latestLabel = slice ? labelMonth(slice.periodStart) : null;

  /* Outside the workforce: one reason slice per year (July preferred), for the Compare with menu. */
  const reasonYears = useMemo(
    () =>
      reasonYearSlices({
        reasonStudents: pack.reasonStudents?.observations ?? [],
        reasonFamilyHome: pack.reasonFamilyHome?.observations ?? [],
        reasonTempSick: pack.reasonTempSick?.observations ?? [],
        reasonLongTermSick: pack.reasonLongTermSick?.observations ?? [],
        reasonRetired: pack.reasonRetired?.observations ?? [],
        reasonOther: pack.reasonOther?.observations ?? [],
        reasonDiscouraged: pack.reasonDiscouraged?.observations ?? [],
      }),
    [pack],
  );
  const sinceOptions: PrintOption<string>[] = useMemo(
    () => reasonYears.slice(0, -1).map((r) => ({ value: r.period, label: r.period.slice(0, 4) })),
    [reasonYears],
  );
  const sincePeriod = sinceOptions.some((o) => o.value === sinceRaw) ? sinceRaw : (sinceOptions[0]?.value ?? "");

  const figures: ExplorerFigure[] = useMemo(() => {
    if (view === "rates") {
      return [
        {
          label: "Employment rate",
          value: latestEmpRate?.value != null ? fmtRate(latestEmpRate.value) : "—",
          note: latestEmpRate ? `Share of people aged 16 to 64 in work – ${labelMonth(latestEmpRate.period_start)}` : "Share of people aged 16 to 64 in work",
        },
        {
          label: "Unemployment rate",
          value: latestUnempRate?.value != null ? fmtRate(latestUnempRate.value) : "—",
          note: latestUnempRate ? `Share of economically active people aged 16 to 64 – ${labelMonth(latestUnempRate.period_start)}` : "Share of economically active people aged 16 to 64",
        },
        {
          label: "Inactivity rate",
          value: latestInactRate?.value != null ? fmtRate(latestInactRate.value) : "—",
          note: latestInactRate ? `Share of people aged 16 to 64 outside the labour force – ${labelMonth(latestInactRate.period_start)}` : "Share of people aged 16 to 64 outside the labour force",
        },
      ];
    }
    if (view === "workforce" && slice) {
      if (show === "people") {
        return [
          {
            label: "In work",
            value: fmtPeopleShort(slice.employed),
            note: latestLabel ?? "—",
          },
          {
            label: "Unemployed",
            value: fmtPeopleShort(slice.unemployed),
            note: "Looking for work",
          },
          {
            label: "Outside the labour force",
            value: fmtPeopleShort(slice.inactive),
            note: "Not working and not looking",
          },
        ];
      }
      const shares = shareRows(slice);
      return shares.map((row) => ({
        label: row.label,
        value: fmtSharePct(row.v),
        // Shares of everyone aged 16 to 64, so "Unemployed" here is not the unemployment rate.
        note: latestLabel ? `Share of people aged 16 to 64 – ${latestLabel}` : "Share of people aged 16 to 64",
      }));
    }
    if (view === "inactive") {
      const reasonPacks = {
        reasonStudents: pack.reasonStudents?.observations ?? [],
        reasonFamilyHome: pack.reasonFamilyHome?.observations ?? [],
        reasonTempSick: pack.reasonTempSick?.observations ?? [],
        reasonLongTermSick: pack.reasonLongTermSick?.observations ?? [],
        reasonRetired: pack.reasonRetired?.observations ?? [],
        reasonOther: pack.reasonOther?.observations ?? [],
        reasonDiscouraged: pack.reasonDiscouraged?.observations ?? [],
      };
      const reasonSlice = latestReasonSlice(reasonPacks);
      if (!reasonSlice) return [];
      const top = [...reasonSlice.parts].sort((a, b) => b.v - a.v).slice(0, 3);
      return top.map((p) => ({
        label: p.label,
        value: fmtPeopleShort(p.v),
        note: labelMonth(reasonSlice.periodStart),
      }));
    }
    if (view === "hours") {
      const h = (pack.averageHours?.observations ?? [])
        .filter((r) => r.value != null && Number.isFinite(r.value))
        .sort((a, b) => a.period_start.localeCompare(b.period_start))
        .at(-1);
      const pt = finalObs(pack.employmentPartTime?.observations ?? []).at(-1);
      const under = latestUnderemploymentRate(pack.underemployment?.observations ?? []);
      return [
        {
          label: "Average hours",
          value: h?.value != null ? `${num(h.value as number, 1)} hours` : "—",
          note: h
            ? `A week – ${labelMonth(h.period_start)}${h.observation_status === "provisional" ? " – provisional" : ""}`
            : "Hours a week",
        },
        {
          label: "Part-time",
          value: pt?.value != null ? fmtPeopleShort(pt.value as number) : "—",
          note: pt ? `Aged 16 and over – ${labelMonth(pt.period_start)}` : "Aged 16 and over",
        },
        {
          label: "Want more hours",
          value: under?.value != null ? fmtRate(under.value as number) : "—",
          note: under
            ? `Of people in employment – ${fmtT(Number(under.period_start.slice(0, 4)) + (Number(under.period_start.slice(5, 7)) - 1) / 12, "quarterly")}`
            : "Of people in employment",
        },
      ];
    }
    if (view === "vacancies") {
      const vRows = finalObs(pack.vacancies?.observations ?? []).filter((r) => r.value != null);
      const v = vRows.at(-1);
      const yearAgoIso = v ? `${Number(v.period_start.slice(0, 4)) - 1}${v.period_start.slice(4)}` : null;
      const yearAgo = yearAgoIso ? vRows.find((r) => r.period_start === yearAgoIso) : undefined;
      const fromRow = vRows.find((r) => Number(r.period_start.slice(0, 4)) >= fromYear);
      const change = (was: Observation | undefined) =>
        v?.value != null && was?.value != null ? `${signed((v.value as number) - (was.value as number), 0)}k` : "—";
      return [
        {
          label: "Vacancies",
          value: v?.value != null ? fmtPeopleShort(v.value as number) : "—",
          note: v ? labelMonth(v.period_start) : "United Kingdom",
        },
        {
          label: "Change on a year",
          value: change(yearAgo),
          note: yearAgo ? `Since ${labelMonth(yearAgo.period_start)}` : "Latest available",
        },
        {
          label: `Change since ${fromYear}`,
          value: fromRow && fromRow !== v ? change(fromRow) : "—",
          note: fromRow && fromRow !== v ? `Since ${labelMonth(fromRow.period_start)}` : "Latest available",
        },
      ];
    }
    if (view === "industry") {
      const industry = industryRanks;
      const j = finalObs(pack.workforceJobs?.observations ?? []).at(-1);
      const top = selectedIndustry ?? industry?.ranks[0];
      return [
        {
          label: "Workforce jobs",
          value:
            industry?.total != null
              ? fmtPeopleShort(industry.total)
              : j?.value != null
                ? fmtPeopleShort(j.value as number)
                : "—",
          note: industry
            ? labelQuarter(industry.periodStart)
            : j
              ? labelQuarter(j.period_start)
              : "United Kingdom",
        },
        {
          label: selectedIndustry ? "Selected industry" : "Largest industry",
          value: top != null ? fmtPeopleShort(top.v) : "—",
          note: top != null && industry ? `${top.label} – ${labelQuarter(industry.periodStart)}` : "By industry",
        },
        {
          label: "Largest occupation",
          value: occupationTop ? fmtSharePct(occupationTop.top.v) : "—",
          note: occupationTop
            ? `${occupationTop.top.label} – ${windowLabel(occupationTop.window)} – % of people in work`
            : "Of people in work",
        },
      ];
    }
    if (view === "geography" && geoRanks?.ranks.length) {
      /* England is the sum of its regions – rank regions, Wales, Scotland and Northern Ireland only. */
      const placed = [...geoRanks.ranks.filter((r) => r.id !== "E92000001")].sort((a, b) => b.v - a.v);
      const high = placed[0] ?? geoRanks.ranks[0]!;
      const low = placed[placed.length - 1] ?? geoRanks.ranks[geoRanks.ranks.length - 1]!;
      const win = labelWindowFrom(geoRanks.periodStart);
      return [
        {
          label: "Highest",
          value: fmtRate(high.v),
          note: `${high.label} – ${win}`,
        },
        {
          label: "Lowest",
          value: fmtRate(low.v),
          note: `${low.label} – ${win}`,
        },
        {
          label: "Gap",
          value: `${num(high.v - low.v, 1)} points`,
          note: `Highest minus lowest – English regions and the other nations – ${win}`,
        },
      ];
    }
    if (view === "firms") {
      const births = latestValue(demogBirths);
      const deaths = latestValue(demogDeaths);
      const birthYear = annualPoints(demogBirths).at(-1)?.t;
      const deathYear = annualPoints(demogDeaths).at(-1)?.t;
      return [
        {
          label: "Registered enterprises",
          value: enterpriseTotal != null ? fmtCount(enterpriseTotal) : "—",
          note: enterpriseYear ? `United Kingdom – VAT / PAYE register – ${enterpriseYear}` : "United Kingdom – VAT / PAYE register",
        },
        {
          label: "Business births",
          value: births != null ? fmtCount(births) : "—",
          note: birthYear != null ? `United Kingdom – ${fmtT(birthYear, "annual")}` : "United Kingdom",
        },
        {
          label: "Business deaths",
          value: deaths != null ? fmtCount(deaths) : "—",
          note: deathYear != null ? `United Kingdom – ${fmtT(deathYear, "annual")}` : "United Kingdom",
        },
      ];
    }
    return [];
  }, [
    view,
    pack,
    show,
    slice,
    latestLabel,
    latestEmpRate,
    latestUnempRate,
    latestInactRate,
    geoRanks,
    industryRanks,
    selectedIndustry,
    occupationTop,
    fromYear,
    enterpriseTotal,
    enterpriseYear,
    demogBirths,
    demogDeaths,
  ]);

  let foot: React.ReactNode;
  let body: React.ReactNode;

  if (view === "workforce") {
    foot = (
      <FigureRecord terms={["lfs", "unemployment", "economic-inactivity"]}
        source={economySource(
          ECONOMY_SOURCE.labourForce,
          "United Kingdom",
          economyPeriod("monthly", latestLabel),
        )}
        definition={[
          "People aged 16 to 64 in the United Kingdom, split into those in work, those unemployed, and those outside the labour force.",
          "Unemployed means without a job, available to start, and looking for work. Outside the labour force includes students, people looking after family, people who are long-term sick, and others who are not looking for work.",
        ]}
        method={[
          "Both panels use official headcounts for the same age group, geography and seasonally adjusted basis. Employment, inactivity and unemployment rates are not added together to make this picture.",
          "Each month is a rolling three-month average, labelled at the middle month (for example Jun–Aug appears as July).",
          "The figures share out 100 people across the groups, one figure for each person in a hundred, rounded so they add to exactly 100. A figure's pose shows the group; its size never measures anything. Outside the labour force is split by main reason for the same month; temporarily sick and discouraged workers, under one in a hundred together, are counted in Other reasons.",
          "The history chart is the same three groups over time. Show switches between share of working age and people.",
          "The Labour Force Survey revises. Small month-to-month moves are noisy. Claimant counts are a different measure and are not shown here.",
        ]}
      />
    );
    body = !slice || !stackSeries.every((sr) => sr.points.length) ? (
      <EmptyStage label="Not available">
        Working-age labour-force counts are not loaded from the Exchange API right now.
      </EmptyStage>
    ) : (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            Britain in 100 people – people aged 16 to 64 – {latestLabel}
          </h3>
          <PeopleHundred
            key={`workforce-people-${slice.periodStart}`}
            label={`Working-age population by labour-force status, ${latestLabel}`}
            parts={workforceParts(
              slice,
              latestReasonSlice({
                reasonStudents: pack.reasonStudents?.observations ?? [],
                reasonFamilyHome: pack.reasonFamilyHome?.observations ?? [],
                reasonTempSick: pack.reasonTempSick?.observations ?? [],
                reasonLongTermSick: pack.reasonLongTermSick?.observations ?? [],
                reasonRetired: pack.reasonRetired?.observations ?? [],
                reasonOther: pack.reasonOther?.observations ?? [],
                reasonDiscouraged: pack.reasonDiscouraged?.observations ?? [],
              }),
            )}
          />
        </section>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            Working-age population – United Kingdom –{" "}
            {show === "share" ? "share of people aged 16 to 64" : "people"}
          </h3>
          <TimeChart
            key={`workforce-${show}`}
            label="Working-age labour force composition"
            series={stackSeries}
            cadence="monthly"
            kind={show === "share" ? "stack" : "line"}
            showTable={false}
            format={fmtPeopleShort}
            periodLabel={(tt) => fmtT(tt, "monthly")}
          />
        </section>
      </div>
    );
  } else if (view === "rates") {
    foot = (
      <FigureRecord terms={["employment-rate", "unemployment-rate", "economic-inactivity"]}
        source={economySource(
          ECONOMY_SOURCE.labourForceRates,
          "United Kingdom",
          economyPeriod(
            "monthly",
            latestEmpRate ? labelMonth(latestEmpRate.period_start) : null,
          ),
        )}
        definition={[
          "The employment rate and the inactivity rate are shares of everyone aged 16 to 64.",
          "The unemployment rate is a share of people who are economically active (in work or looking for work) – not of the whole working-age population.",
        ]}
        method={[
          "These three rates do not add up to 100%. Do not treat them as a single pie.",
          "Each month is a rolling three-month average. The Labour Force Survey revises; small moves are noisy.",
          "This is the United Kingdom. Average weekly earnings on Wages cover Great Britain only.",
        ]}
      />
    );
    body = !lines.every((sr) => sr.points.length) ? (
      <EmptyStage label="Not available">
        Labour-force rates are not loaded from the Exchange API right now.
      </EmptyStage>
    ) : (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            <Term slug="employment-rate">Employment</Term>, <Term slug="unemployment-rate">unemployment</Term> and{" "}
            <Term slug="economic-inactivity">inactivity</Term> rates – United Kingdom – %
          </h3>
          <TimeChart
            key={`workforce-rates-${fromYear}`}
            label="Labour-force rates"
            series={lines}
            cadence="monthly"
            kind="line"
            showTable={false}
            format={fmtRate}
            periodLabel={(tt) => fmtT(tt, "monthly")}
          />
        </section>
      </div>
    );
  } else if (view === "inactive") {
    const reasonPacks = {
      reasonStudents: pack.reasonStudents?.observations ?? [],
      reasonFamilyHome: pack.reasonFamilyHome?.observations ?? [],
      reasonTempSick: pack.reasonTempSick?.observations ?? [],
      reasonLongTermSick: pack.reasonLongTermSick?.observations ?? [],
      reasonRetired: pack.reasonRetired?.observations ?? [],
      reasonOther: pack.reasonOther?.observations ?? [],
      reasonDiscouraged: pack.reasonDiscouraged?.observations ?? [],
    };
    const reasonSlice = latestReasonSlice(reasonPacks);
    const reasonLines = reasonSeries(reasonPacks).map((sr) => ({
      ...sr,
      points: pointsFrom(sr.points, fromYear),
    }));
    const reasonLabel = reasonSlice ? labelMonth(reasonSlice.periodStart) : null;
    foot = (
      <FigureRecord terms={["economic-inactivity", "seasonally-adjusted"]}
        source={economySource(
          ECONOMY_SOURCE.inactivityReasons,
          "United Kingdom",
          economyPeriod("monthly", reasonLabel),
        )}
        definition={[
          "People aged 16 to 64 who are outside the labour force, by their main reason – not in work and not looking for work.",
          "Being outside the labour force is not the same as being unemployed. Discouraged workers are people who want a job but are not looking because they believe none are available.",
        ]}
        method={[
          "Official seasonally adjusted levels in thousands from the Labour Force Survey. The seven published reasons together differ from the published total outside the labour force by about one thousand people.",
          "Discouraged workers are the published count of discouraged people – not worked out from a percentage of everyone outside the labour force, and not limited to those who say they want a job.",
          "Charts use final months only. These are principal-reason categories, not observed person-by-person flows between reasons.",
          "Each figure stands for 100,000 people; a row is read by counting, and the last figure is cut at the exact value. The pose shows the reason; figure size never measures anything. Hover a row for the level and the change since the year chosen in Compare with.",
        ]}
      />
    );
    body = !reasonSlice || !reasonLines.some((s) => s.points.length) ? (
      <EmptyStage label="Not available">
        Reasons for being outside the labour force are not loaded from the Exchange API right now.
      </EmptyStage>
    ) : (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            Outside the labour force by reason – {reasonLabel} – each figure 100,000 people
          </h3>
          <GlyphRows
            label="People aged 16 to 64 outside the labour force, by reason"
            labels="name"
            size={24}
            unit="Each figure – 100,000 people"
            glyphs={INACTIVE_GLYPHS}
            rows={[...reasonSlice.parts]
              .sort((p, q) => q.v - p.v)
              .map((p): GlyphRow => {
                const was = reasonYears.find((r) => r.period === sincePeriod)?.parts[p.id];
                return {
                  key: p.id,
                  label: p.label,
                  counts: { [p.id]: p.v / 100 },
                  value: fmtPeopleShort(p.v),
                  detail: [
                    { label: reasonLabel ?? "Latest", value: fmtPeopleThousands(p.v) },
                    ...(was != null
                      ? [
                          { label: labelMonth(sincePeriod), value: fmtPeopleThousands(was) },
                          { label: "Change", value: `${p.v - was >= 0 ? "+" : "−"}${fmtPeopleThousands(Math.abs(p.v - was))}` },
                        ]
                      : []),
                  ],
                };
              })}
          />
        </section>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            Reasons over time –{" "}
            {fmtT(reasonLines[0]!.points[0]!.t)}–
            {fmtT(reasonLines[0]!.points[reasonLines[0]!.points.length - 1]!.t)} – % of people outside the labour force
          </h3>
          <TimeChart
            key={`inactivity-reasons-${fromYear}`}
            label="Economic inactivity by reason"
            series={reasonLines}
            cadence="monthly"
            kind="stack"
            showTable={false}
            format={fmtPeopleShort}
            periodLabel={(tt) => fmtT(tt, "monthly")}
          />
        </section>
      </div>
    );
  } else if (view === "industry") {
    const allPts = monthlyPoints(pack.workforceJobs?.observations ?? []);
    const industryRows = pack.workforceJobsByIndustry?.observations ?? [];
    const sectionPts = selectedIndustry ? industryJobsPoints(industryRows, selectedIndustry.id) : [];
    const jobsPts = selectedIndustry ? sectionPts : allPts;
    const industryLabel = industryRanks ? labelQuarter(industryRanks.periodStart) : null;
    const ranks = industryRanks?.ranks ?? [];
    const maxJobs = Math.max(...ranks.map((r) => r.v), 1e-6);
    const total = industryRanks?.total ?? null;
    const facts = selectedIndustry ? industryJobsFacts(sectionPts) : null;
    const occupation = latestOccupationSlice(pack.employmentByOccupation?.observations ?? []);
    foot = (
      <FigureRecord terms={["workforce-jobs", "seasonally-adjusted"]}
        source={economySource(
          `${ECONOMY_SOURCE.workforceJobsByIndustry}; ${ECONOMY_SOURCE.employmentByOccupation.replace(/^ONS via Nomis – /, "")}`,
          "United Kingdom",
          economyPeriod("quarterly", industryLabel),
        )}
        definition={[
          "Workforce jobs by industry – the national count of jobs in each industry group, not the number of people in work.",
        ]}
        method={[
          "Seasonally adjusted workforce jobs, in thousands. Each industry's share is its published jobs divided by the published all-jobs total.",
          "Jobs are not the same as employed people (Labour Force Survey levels). Manufacturing is the same published series as Energy › Jobs – Follow there for the manufacturing cut; this tab does not fork it.",
          "The drawings are specimens of the kit each kind of work is done with; their size is not jobs or share. Pick an industry from the wall or the menu. Charts use final quarters only.",
          "Employment by occupation counts people, not jobs, from the Annual Population Survey over the twelve months ending in the quarter shown, aged 16 and over. The nine groups leave a small remainder whose occupation is not classified.",
          "Change over ten years, change since the series began and the peak quarter are read from the published quarterly levels for the chosen industry – worked out here, not an ONS statistic.",
        ]}
      />
    );
    body = !allPts.length && !ranks.length ? (
      <EmptyStage label="Not available">
        Workforce jobs by industry are not loaded from the Exchange API right now.
      </EmptyStage>
    ) : (
      <div className={s.stack}>
        {ranks.length ? (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              {selectedIndustry
                ? `${selectedIndustry.label} – United Kingdom – ${industryLabel} – thousands of jobs`
                : `Workforce jobs by industry – United Kingdom – ${industryLabel} – thousands of jobs`}
            </h3>
            <ul
              className={s.specimens}
              data-isolated={selectedIndustry ? "true" : undefined}
              aria-label={
                selectedIndustry
                  ? `${selectedIndustry.label} – click again to show every industry`
                  : `Workforce jobs by industry – ${industryLabel}`
              }
            >
              {(selectedIndustry
                ? ranks.filter((r) => r.id === selectedIndustry.id)
                : ranks
              ).map((r) => {
                const plate = WORK_PLATES[r.id as keyof typeof WORK_PLATES];
                const motion = WORK_MOTION[r.id as keyof typeof WORK_PLATES];
                const share = total ? (r.v / total) * 100 : null;
                const on = selectedIndustry?.id === r.id;
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      className={s.specimen}
                      data-selected={on ? "true" : undefined}
                      aria-pressed={on}
                      aria-label={`${r.label}: ${fmtPeopleThousands(r.v)} jobs in ${industryLabel}${
                        share != null ? `, ${share.toFixed(1)}% of all jobs` : ""
                      }${on ? ". Click again to show every industry." : ""}`}
                      onClick={() => chooseIndustry(r.id)}
                      onPointerEnter={() => setHoverIndustry(r.id)}
                      onPointerLeave={() => setHoverIndustry((h) => (h === r.id ? null : h))}
                      onFocus={() => setHoverIndustry(r.id)}
                      onBlur={() => setHoverIndustry((h) => (h === r.id ? null : h))}
                    >
                      {plate && motion && (on || hoverIndustry === r.id) ? (
                        <span className={s.specimenPlate} aria-hidden="true">
                          <HalftoneMotion
                            atlas={motion.atlas}
                            fps={motion.fps}
                            cell={2.4}
                            fallbackSrc={plate.src}
                          />
                        </span>
                      ) : plate ? (
                        <Plate src={plate.src} fit="contain" className={s.specimenPlate} />
                      ) : (
                        <span className={s.specimenPlate} aria-hidden="true" />
                      )}
                      <span className={`bo-label ${s.specimenName}`}>{r.label}</span>
                      <span className={`bo-fig ${s.specimenShare}`}>{fmtPeopleShort(r.v)}</span>
                      <span className={s.specimenBar} aria-hidden="true">
                        <i style={{ width: `${(r.v / maxJobs) * 100}%` }} />
                      </span>
                      <span className={s.specimenCount}>
                        {share != null ? `${share.toFixed(1)}% of all jobs` : "jobs"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
        {selectedIndustry ? (
          <SpecimenDetailRise replayKey={selectedIndustry.id}>
            {facts ? (
              <section className={s.panel}>
                <h3 className={t.stageTitle}>
                  {selectedIndustry.label} – change – thousands of jobs
                </h3>
                <ChangeRows
                  key={`industry-change-${selectedIndustry.id}`}
                  label={`${selectedIndustry.label} jobs change`}
                  rows={[
                    ...(facts.tenYears
                      ? [
                          {
                            id: "ten-years",
                            label: "Ten years",
                            from: facts.tenYears.v,
                            to: facts.latest.v,
                          },
                        ]
                      : []),
                    {
                      id: "since-start",
                      label: `Since ${fmtT(facts.first.t, "quarterly")}`,
                      from: facts.first.v,
                      to: facts.latest.v,
                    },
                    ...(facts.peak.t !== facts.latest.t
                      ? [
                          {
                            id: "from-peak",
                            label: `From peak – ${fmtT(facts.peak.t, "quarterly")}`,
                            from: facts.peak.v,
                            to: facts.latest.v,
                          },
                        ]
                      : []),
                  ]}
                  fromLabel="Then"
                  toLabel={fmtT(facts.latest.t, "quarterly")}
                  format={fmtPeopleThousands}
                />
              </section>
            ) : null}
            {jobsPts.length ? (
              <section className={s.panel}>
                <h3 className={t.stageTitle}>
                  {selectedIndustry.label} – {fmtT(jobsPts[0]!.t, "quarterly")}–
                  {fmtT(jobsPts[jobsPts.length - 1]!.t, "quarterly")} – thousands
                </h3>
                <TimeChart
                  key={`workforce-jobs-${selectedIndustry.id}`}
                  label={`${selectedIndustry.label} jobs`}
                  series={[
                    {
                      id: `jobs-${selectedIndustry.id}`,
                      label: selectedIndustry.label,
                      points: jobsPts,
                    },
                  ]}
                  cadence="quarterly"
                  kind="line"
                  showTable={false}
                  format={fmtPeopleThousands}
                  axisFormat={fmtPeopleShort}
                  periodLabel={(tt) => fmtT(tt, "quarterly")}
                />
              </section>
            ) : (
              <EmptyStage label="Not available">
                The quarterly series for this industry is not loaded right now.
              </EmptyStage>
            )}
          </SpecimenDetailRise>
        ) : (
          <>
            {jobsPts.length ? (
              <section className={s.panel}>
                <h3 className={t.stageTitle}>
                  All workforce jobs – {fmtT(jobsPts[0]!.t, "quarterly")}–
                  {fmtT(jobsPts[jobsPts.length - 1]!.t, "quarterly")} – thousands
                </h3>
                <TimeChart
                  key="workforce-jobs-all"
                  label="Workforce jobs"
                  series={[
                    {
                      id: "workforce-jobs",
                      label: "Workforce jobs",
                      points: jobsPts,
                    },
                  ]}
                  cadence="quarterly"
                  kind="line"
                  showTable={false}
                  format={fmtPeopleThousands}
                  axisFormat={fmtPeopleShort}
                  periodLabel={(tt) => fmtT(tt, "quarterly")}
                />
              </section>
            ) : null}
            {occupation ? (
              <section className={s.panel}>
                <h3 className={t.stageTitle}>
                  Employment by occupation – United Kingdom – {windowLabel(occupation.window)} – % of
                  people in employment
                </h3>
                <RankBars
                  label={`Employment by occupation – ${windowLabel(occupation.window)}`}
                  rows={occupation.ranks.map((r) => ({ id: r.id, label: r.label, v: r.v }))}
                  format={(v) => `${v.toFixed(1)}%`}
                />
              </section>
            ) : null}
          </>
        )}
      </div>
    );
  } else if (view === "hours") {
    const hoursRows = pack.averageHours?.observations ?? [];
    const ftPts = pointsFrom(monthlyPoints(pack.employmentFullTime?.observations ?? []), fromYear);
    const ptPts = pointsFrom(monthlyPoints(pack.employmentPartTime?.observations ?? []), fromYear);
    const hoursLatest = finalObs(hoursRows).at(-1);
    const underPts = pointsFrom(
      underemploymentRatePoints(pack.underemployment?.observations ?? []),
      fromYear,
    );
    const involPts = pointsFrom(
      monthlyPoints(pack.involuntaryPartTime?.observations ?? []),
      fromYear,
    );
    const pressurePts = pressure === "want-hours" ? underPts : involPts;
    const pressureCadence = pressure === "want-hours" ? "quarterly" : "monthly";
    foot = (
      <FigureRecord terms={["seasonally-adjusted"]}
        source={economySource(
          `${ECONOMY_SOURCE.averageHours} – ${[
            ECONOMY_SOURCE.employmentFullPartTime,
            ECONOMY_SOURCE.underemployment,
            ECONOMY_SOURCE.involuntaryPartTime,
          ]
            .map((x) => x.replace(/^ONS – /, ""))
            .join(" – ")}`,
          "United Kingdom",
          economyPeriod("monthly", hoursLatest ? labelMonth(hoursLatest.period_start) : null),
        )}
        definition={[
          "Average actual weekly hours worked, the split between full-time and part-time employment, and whether people have enough hours – those who want more, or who work part-time because they could not find a full-time job.",
        ]}
        method={[
          "The week's 168 hours count out the latest average actual weekly hours in squares, one square an hour, against the first published month; it is a count, not a timetable of which hours are worked. The calendar shades every month by average hours in seven steps; months not yet published are blank and the latest month is provisional.",
          "Full-time and part-time employment levels are for people aged 16 and over – not the same age span as the working-age workforce composition (16 to 64).",
          "Show switches the pressure chart. Want more hours is the ONS underemployment rate: people aged 16 and over who want more hours and could start within two weeks, as a share of everyone in employment. It is quarterly and not seasonally adjusted, so compare the same quarter across years.",
          "Could not find full-time is a published seasonally adjusted count of people in part-time work because no full-time job could be found – not a share of part-time work and not the same as underemployment. Charts use final periods only.",
        ]}
      />
    );
    body = !hoursRows.length && !ftPts.length ? (
      <EmptyStage label="Not available">
        Hours and full-time / part-time employment are not loaded from the Exchange API right now.
      </EmptyStage>
    ) : (
      <div className={s.stack}>
        <HoursWeek rows={hoursRows} panelClass={s.panel} />
        {ftPts.length && ptPts.length ? (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Full-time and part-time employment – aged 16 and over – thousands
            </h3>
            <TimeChart
              key={`ft-pt-${fromYear}`}
              label="Full-time and part-time employment"
              series={[
                { id: "employment-full-time", label: "Full-time", points: ftPts },
                { id: "employment-part-time", label: "Part-time", points: ptPts },
              ]}
              cadence="monthly"
              kind="line"
              showTable={false}
              format={fmtPeopleShort}
              periodLabel={(tt) => fmtT(tt, "monthly")}
            />
          </section>
        ) : null}
        {pressurePts.length ? (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              {pressure === "want-hours"
                ? `People who want more hours – aged 16 and over – ${fmtT(pressurePts[0]!.t, "quarterly")}–${fmtT(pressurePts[pressurePts.length - 1]!.t, "quarterly")} – % of people in employment`
                : `Part-time because no full-time job could be found – ${fmtT(pressurePts[0]!.t)}–${fmtT(pressurePts[pressurePts.length - 1]!.t)} – thousands`}
            </h3>
            <TimeChart
              key={`pressure-${pressure}-${fromYear}`}
              label={
                pressure === "want-hours"
                  ? "Underemployment rate"
                  : "Part-time because no full-time job could be found"
              }
              series={[
                {
                  id: pressure === "want-hours" ? "underemployment-rate" : "involuntary-part-time",
                  label:
                    pressure === "want-hours" ? "Want more hours" : "Could not find full-time job",
                  points: pressurePts,
                },
              ]}
              cadence={pressureCadence}
              kind="line"
              showTable={false}
              format={pressure === "want-hours" ? fmtRate : fmtPeopleShort}
              periodLabel={(tt) => fmtT(tt, pressureCadence)}
            />
          </section>
        ) : null}
      </div>
    );
  } else if (view === "vacancies") {
    const vacPts = pointsFrom(monthlyPoints(pack.vacancies?.observations ?? []), fromYear);
    const vacLatest = finalObs(pack.vacancies?.observations ?? []).at(-1);
    foot = (
      <FigureRecord terms={["seasonally-adjusted", "unemployment"]}
        source={economySource(
          ECONOMY_SOURCE.vacancies,
          "United Kingdom",
          economyPeriod("monthly", vacLatest ? labelMonth(vacLatest.period_start) : null),
        )}
        definition={[
          "Job vacancies in the United Kingdom – open posts reported by employers, not hires or individual job offers.",
        ]}
        method={[
          "Vacancy Survey three-month average, seasonally adjusted, in thousands. Not the same as unemployment, and not a local occupational map.",
          "Change on a year compares the latest three months with the same three months a year earlier; the change since the year chosen in From compares with the first three months shown. Both are worked out here from the published levels.",
        ]}
      />
    );
    body = !vacPts.length ? (
      <EmptyStage label="Not available">
        Vacancy figures are not loaded from the Exchange API right now.
      </EmptyStage>
    ) : (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            Vacancies – {fmtT(vacPts[0]!.t)}–{fmtT(vacPts[vacPts.length - 1]!.t)} – thousands
          </h3>
          <TimeChart
            key={`uk-vacancies-${fromYear}`}
            label="Vacancies"
            series={[{ id: "uk-vacancies", label: "Vacancies", points: vacPts }]}
            cadence="monthly"
            kind="line"
            showTable={false}
            format={fmtPeopleThousands}
            periodLabel={(tt) => fmtT(tt, "monthly")}
          />
        </section>
      </div>
    );
  } else if (view === "geography") {
    const measureTitle = GEO_MEASURE_TITLE[geoMeasure];
    const geoLabel = geoRanks ? labelWindowFrom(geoRanks.periodStart) : null;
    const regionRanks = geoRanks?.ranks.filter((r) => ENGLISH_REGION.test(r.id)) ?? [];
    const nationRanks = geoRanks?.ranks.filter((r) => NATION_CODES.has(r.id)) ?? [];
    const geoMapData: RegionDatum[] = regionRanks.map((r) => ({
      code: r.id,
      value: r.v,
      display: fmtRate(r.v),
    }));
    const changeRows =
      geoRanks?.priorPeriodStart && geoRanks.priorRanks.length
        ? [...regionRanks, ...nationRanks]
            .map((r) => {
              const prior = geoRanks.priorRanks.find((p) => p.id === r.id);
              return prior
                ? { id: r.id, label: r.label, from: prior.v, to: r.v }
                : null;
            })
            .filter((r): r is NonNullable<typeof r> => r != null)
        : [];
    const rateUnit =
      geoMeasure === "unemployment"
        ? "% of people aged 16 and over who are economically active"
        : "% of people aged 16 to 64";
    foot = (
      <FigureRecord
        terms={[
          "lfs",
          geoMeasure === "unemployment"
            ? "unemployment-rate"
            : geoMeasure === "inactivity"
              ? "economic-inactivity"
              : "employment-rate",
        ]}
        source={economySource(
          ECONOMY_SOURCE.regionalLabour,
          "UK countries and English regions",
          economyPeriod("monthly", geoLabel),
        )}
        definition={[
          "Labour Force Survey rates by UK country and English region – employment, unemployment and economic inactivity for resident people.",
          "These are headline regional rates, not Claimant Count and not employee jobs.",
        ]}
        method={[
          "Official regional rates for all persons, seasonally adjusted, each a rolling three-month period. The same figures appear under Regions & Places; this tab reads them and does not keep a separate copy.",
          "The map draws English regions; select a region for its reading. England, Wales, Scotland and Northern Ireland sit in the nations list – the shared region map does not shade whole countries. The change rows list every place once, earlier period to latest.",
          "Highest, lowest and the gap compare the nine English regions with Wales, Scotland and Northern Ireland; England as a whole is left out because it is made up of its regions.",
          "The regional release has no United Kingdom or Great Britain figure. Do not add regions together. National UK rates on the Rates tab are a different geography.",
          "Employment and inactivity rates are for people aged 16 to 64. The regional unemployment rate is published for people aged 16 and over who are economically active. Claimant counts are not shown.",
        ]}
      />
    );
    body = !geoRanks?.ranks.length ? (
      <EmptyStage label="Not available">
        Regional labour-force rates are not loaded from the Exchange API right now.
      </EmptyStage>
    ) : (
      <div className={s.stack}>
        {regionRanks.length ? (
          <>
            <div className={`${s.atlasLayout} ${selectedRegion ? "" : s.atlasLayoutMapOnly}`}>
              <div className={s.atlasMap}>
                <h3 className={t.stageTitle}>
                  English regions – {measureTitle.toLowerCase()} – {geoLabel} – {rateUnit}
                </h3>
                <RegionMap
                  size="wide"
                  data={geoMapData}
                  selected={selectedRegion}
                  onSelect={toggleRegion}
                  label={`${measureTitle} by English region`}
                  legendFormat={fmtRate}
                  legendUnit="Rate"
                />
              </div>
              {selectedRegion ? (
                <aside className={s.geoPanel} aria-label="Region reading">
                  <div className={s.geoPanelHead}>
                    <p className="bo-label">Region</p>
                    <button type="button" className={t.textButton} onClick={() => toggleRegion(selectedRegion)}>
                      Clear
                    </button>
                  </div>
                  {(() => {
                    const row =
                      regionRanks.find((r) => r.id === selectedRegion) ??
                      nationRanks.find((r) => r.id === selectedRegion);
                    if (!row) {
                      return <p className={s.links}>No figure for this place.</p>;
                    }
                    const onMap = regionRanks.some((r) => r.id === selectedRegion);
                    return (
                      <>
                        <ReadoutCard
                          placement="inline"
                          head={`${row.label} – ${geoLabel}`}
                          rows={[{ label: measureTitle, value: fmtRate(row.v) }]}
                        />
                        {!onMap ? (
                          <p className={s.links}>
                            Not drawn on the English map – use the ranked list for nations.
                          </p>
                        ) : null}
                      </>
                    );
                  })()}
                </aside>
              ) : null}
            </div>
          </>
        ) : null}
        {nationRanks.length ? (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Nations – {measureTitle.toLowerCase()} – {geoLabel} – {rateUnit}
            </h3>
            <RankBars
              key={`regional-nations-${geoMeasure}-${geoRanks.periodStart}`}
              label={`${measureTitle} by nation`}
              rows={[...nationRanks]
                .sort((a, b) => b.v - a.v)
                .map((r) => ({
                  id: r.id,
                  label: r.label,
                  v: r.v,
                  active: selectedRegion === r.id,
                }))}
              format={fmtRate}
              onSelect={toggleRegion}
            />
          </section>
        ) : null}
        {changeRows.length ? (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Regions and nations – {measureTitle.toLowerCase()} – {labelWindowFrom(geoRanks.priorPeriodStart!)} to {geoLabel} –
              %
            </h3>
            <ChangeRows
              key={`regional-change-${geoMeasure}`}
              label={`${measureTitle} change by place`}
              rows={changeRows}
              fromLabel={labelWindowFrom(geoRanks.priorPeriodStart!)}
              toLabel={geoLabel ?? ""}
              format={fmtRate}
            />
          </section>
        ) : null}
      </div>
    );
  } else if (view === "firms") {
    const demogYears = [...annualPoints(demogBirths), ...annualPoints(demogDeaths)].map((p) => p.t);
    const demogSpan = demogYears.length
      ? span(fmtT(Math.min(...demogYears), "annual"), fmtT(Math.max(...demogYears), "annual"))
      : null;
    const insolvencySpan = insolvencyPts.length
      ? span(fmtT(insolvencyPts[0]!.t), fmtT(insolvencyPts[insolvencyPts.length - 1]!.t))
      : null;
    foot = (
      <FigureRecord
        source={economySource(
          `${ECONOMY_SOURCE.ukBusiness} – ${ECONOMY_SOURCE.businessDemography.replace(/^ONS – /, "")} – ${ECONOMY_SOURCE.insolvencies}`,
          "United Kingdom",
          economyPeriod("annual"),
        )}
        definition={[
          "Registered enterprises on the VAT and PAYE register, business births and deaths from demography, and company insolvencies as a separate legal register.",
          "Enterprises are firms, not people in work. Firm births are not hiring.",
        ]}
        method={[
          "UK business counts are registered enterprises – not every company filing.",
          "Company insolvencies are a different register from business births and deaths, so they are context for the business deaths chart, not part of it.",
          "Company insolvencies are seasonally adjusted. The newest month is provisional and is drawn dotted.",
          "Industry ranks use the latest UK total geography rows; demography is annual.",
          "Firms gained is worked out as business births minus business deaths in the same year. A negative year means more firms closed than started. Demography is published for the UK as a whole, not by industry, so births and deaths cannot be split by industry here.",
        ]}
      />
    );
    body = (
      <div className={s.stack}>
        
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            Business births and deaths – United Kingdom{demogSpan ? ` – ${demogSpan}` : ""} – enterprises
          </h3>
          {annualPoints(demogBirths).length < 2 && annualPoints(demogDeaths).length < 2 ? (
            <EmptyStage label="Demography empty">Business births and deaths are not loaded right now.</EmptyStage>
          ) : (
            <TimeChart
              label="Business births and deaths"
              cadence="annual"
              format={fmtCount}
              series={[
                { id: "births", label: "Births", points: annualPoints(demogBirths) },
                { id: "deaths", label: "Deaths", points: annualPoints(demogDeaths) },
              ]}
              showTable={false}
            />
          )}
        </section>
        {(() => {
          const births = new Map(annualPoints(demogBirths).map((p) => [p.t, p.v]));
          const cols = annualPoints(demogDeaths)
            .filter((p) => births.has(p.t))
            .map((p) => ({ id: String(p.t), label: String(Math.round(p.t)), v: births.get(p.t)! - p.v }));
          return cols.length ? (
            <section className={s.panel}>
              <h3 className={t.stageTitle}>
                Firms gained – births minus deaths – United Kingdom
                {cols.length > 1 ? ` – ${span(cols[0]!.label, cols[cols.length - 1]!.label)}` : ""} – enterprises
              </h3>
              <LabelledColumns
                label="Business births minus business deaths, each year"
                columns={cols}
                format={(v) => `${v >= 0 ? "+" : "−"}${fmtCount(Math.abs(v))}`}
                readoutLabel="Births minus deaths"
                height={140}
              />
            </section>
          ) : null;
        })()}
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            Registered enterprises by industry – United Kingdom{enterpriseYear ? ` – ${enterpriseYear}` : ""} – enterprises
          </h3>
          {enterpriseRanks.length === 0 ? (
            <EmptyStage label="Enterprise ranks empty">Registered enterprises are not loaded right now.</EmptyStage>
          ) : (
            <RankBars
              label="Enterprises by industry"
              format={fmtCount}
              rows={enterpriseRanks}
            />
          )}
        </section>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            Company insolvencies – England and Wales{insolvencySpan ? ` – ${insolvencySpan}` : ""} – companies a month
          </h3>
          {insolvencyPts.length < 2 ? (
            <EmptyStage label="Insolvencies empty">Company insolvencies are not loaded right now.</EmptyStage>
          ) : (
            <TimeChart
              label="Company insolvencies England and Wales"
              cadence="monthly"
              format={fmtCount}
              series={[
                {
                  id: "insolv",
                  label: "Company insolvencies",
                  points: insolvencyPts,
                },
              ]}
              showTable={false}
            />
          )}
        </section>
      </div>
    );
  } else {
    foot = (
      <FigureRecord terms={["lfs"]}
        source={economySource(
          ECONOMY_SOURCE.labourForce,
          "United Kingdom",
          economyPeriod("monthly", latestLabel),
        )}
        definition={[
          "Observation tables for the Ready United Kingdom labour-force series used in this domain.",
        ]}
        method={[
          "Tables list final periods only; the newest provisional period is left out. Labour Force Survey figures are three-month averages.",
        ]}
      />
    );
    body = <EmploymentData pack={pack} seriesId={activeDataSeries} />;
  }

  return (
    <>
      <ExplorerHead views={VIEWS} view={view} onView={(id) => sync({ view: id })} />
      {figures.length ? <FigureStrip figures={figures} /> : null}
      <ControlRow>
        {view === "workforce" ? (
          <MenuControl
            label="Show"
            value={show}
            options={SHOW_OPTIONS}
            onChange={(id) => sync({ show: id as WorkforceShow })}
          />
        ) : null}
        {(view === "rates" || view === "inactive" || view === "hours" || view === "vacancies") &&
        fromOpts.length ? (
          <MenuControl
            label="From"
            value={String(fromYear)}
            options={fromOpts}
            onChange={(id) => sync({ from: id })}
          />
        ) : null}
        {view === "hours" ? (
          <MenuControl
            label="Show"
            value={pressure}
            options={PRESSURE_OPTIONS}
            onChange={(id) => sync({ pressure: id as HoursPressure })}
          />
        ) : null}
        {view === "inactive" && sinceOptions.length ? (
          <MenuControl
            label="Compare with"
            value={sincePeriod}
            options={sinceOptions}
            onChange={(id) => sync({ since: id })}
          />
        ) : null}
        {view === "industry" && industryOptions.length > 1 ? (
          <MenuControl
            label="Industry"
            value={industry}
            options={industryOptions}
            onChange={(id) => (id === "all" ? sync({ industry: "all" }) : chooseIndustry(id))}
          />
        ) : null}
        {view === "geography" ? (
          <MenuControl
            label="Measure"
            value={geoMeasure}
            options={GEO_MEASURE_OPTIONS}
            onChange={(id) => sync({ measure: id as RegionalLabourMeasure })}
          />
        ) : null}
        {view === "data" && dataSeriesOptions.length ? (
          <MenuControl
            label="Series"
            value={activeDataSeries}
            options={dataSeriesOptions}
            onChange={(id) => sync({ series: id })}
          />
        ) : null}
        <ResetButton
          onClick={() => {
            setSelectedRegion(null);
            sync({
              show: "share",
              pressure: "want-hours",
              industry: "all",
              measure: "employment",
              from: "",
              since: "",
              series: "",
            });
          }}
        />
      </ControlRow>
      <Stage
        title={viewLabel(view)}
        size={view === "geography" ? "wide" : "normal"}
        follow={
          <EconomyStageFollow
            domain="employment"
            view={view}
            label={`Employment – ${viewLabel(view)}`}
          />
        }
        foot={foot}
      >
        {body}
      </Stage>
    </>
  );
}

/** Outside the workforce reason → people glyph (Isotype rows; a figure is 100,000 people). */
const INACTIVE_GLYPHS: GlyphKey[] = [
  { id: "students", label: "Students", src: PEOPLE_GLYPH_PLATES.student.src },
  { id: "long-term-sick", label: "Long-term sick", src: PEOPLE_GLYPH_PLATES.longsick.src },
  { id: "family-home", label: "Looking after family or home", src: PEOPLE_GLYPH_PLATES.family.src },
  { id: "retired", label: "Retired", src: PEOPLE_GLYPH_PLATES.retired.src },
  { id: "other", label: "Other", src: PEOPLE_GLYPH_PLATES.other.src },
  { id: "temp-sick", label: "Temporarily sick", src: PEOPLE_GLYPH_PLATES.tempsick.src },
  { id: "discouraged", label: "Discouraged workers", src: PEOPLE_GLYPH_PLATES.discouraged.src },
];

type ReasonPacks = Parameters<typeof latestReasonSlice>[0];

/** One reason slice per calendar year (July preferred), months shared by every reason series. */
function reasonYearSlices(packs: ReasonPacks): { period: string; parts: Record<string, number> }[] {
  const ids = ["students", "long-term-sick", "family-home", "retired", "other", "temp-sick", "discouraged"] as const;
  const keys = ["reasonStudents", "reasonLongTermSick", "reasonFamilyHome", "reasonRetired", "reasonOther", "reasonTempSick", "reasonDiscouraged"] as const;
  const maps = keys.map((k) => new Map(finalObs(packs[k]).map((r) => [r.period_start, r.value as number])));
  if (maps.some((m) => m.size === 0)) return [];
  const periods = [...maps[0]!.keys()].filter((p) => maps.every((m) => m.has(p))).sort();
  const byYear = new Map<string, string>();
  for (const p of periods) {
    const y = p.slice(0, 4);
    const cur = byYear.get(y);
    if (!cur || p.slice(5, 7) === "07" || (cur.slice(5, 7) !== "07" && p > cur)) byYear.set(y, p);
  }
  return [...byYear.values()].sort().map((period) => ({
    period,
    parts: Object.fromEntries(ids.map((id, k) => [id, maps[k]!.get(period)!])),
  }));
}

type EmploymentDataTable = {
  id: string;
  title: string;
  pack: SeriesPack | null;
  fmt: (v: number) => string;
  /** Keep only these rows (multi-series packs). */
  filter?: (r: Observation) => boolean;
  /** Period column label and formatter; default "Three months" (LMS middle-month windows). */
  periodHeader?: string;
  period?: (r: Observation) => string;
  /** Optional middle column (e.g. occupation group). */
  extra?: { header: string; value: (r: Observation) => string };
};

function seriesNote(r: Observation, key: string): string {
  const notes = r.notes ?? "";
  const marker = `${key}=`;
  const at = notes.indexOf(marker);
  if (at < 0) return "";
  return notes.slice(at + marker.length).split(";")[0]?.trim() ?? "";
}

function employmentDataTables(pack: EmploymentPack): EmploymentDataTable[] {
  return [
    {
      id: "employment-level",
      title: "In work – people aged 16 to 64 – thousands",
      pack: pack.employmentLevel,
      fmt: fmtPeopleThousands,
    },
    {
      id: "unemployment-level",
      title: "Unemployed – people aged 16 to 64 – thousands",
      pack: pack.unemploymentLevel,
      fmt: fmtPeopleThousands,
    },
    {
      id: "economic-inactivity-level",
      title: "Outside the labour force – people aged 16 to 64 – thousands",
      pack: pack.inactivityLevel,
      fmt: fmtPeopleThousands,
    },
    {
      id: "inactivity-reason-long-term-sick",
      title: "Outside the labour force – long-term sick – thousands",
      pack: pack.reasonLongTermSick,
      fmt: fmtPeopleThousands,
    },
    {
      id: "inactivity-reason-discouraged",
      title: "Outside the labour force – discouraged workers – thousands",
      pack: pack.reasonDiscouraged,
      fmt: fmtPeopleThousands,
    },
    {
      id: "inactivity-reason-students",
      title: "Outside the labour force – students – thousands",
      pack: pack.reasonStudents,
      fmt: fmtPeopleThousands,
    },
    {
      id: "workforce-jobs-by-industry",
      title: "Workforce jobs by industry – thousands of jobs",
      pack: pack.workforceJobsByIndustry,
      fmt: fmtPeopleThousands,
      periodHeader: "Quarter",
      period: (r) => labelQuarter(r.period_start),
      extra: { header: "Industry", value: (r) => seriesNote(r, "section_name") || "—" },
    },
    {
      id: "uk-vacancies",
      title: "Vacancies – thousands",
      pack: pack.vacancies,
      fmt: fmtPeopleThousands,
    },
    {
      id: "average-actual-weekly-hours",
      title: "Average actual weekly hours – hours a week",
      pack: pack.averageHours,
      fmt: (v: number) => num(v, 1),
    },
    {
      id: "underemployment",
      title: "People who want more hours – % of people in employment (aged 16 and over)",
      pack: pack.underemployment,
      fmt: fmtRate,
      filter: (r) => seriesNote(r, "series") === "underemployment_rate",
      periodHeader: "Quarter",
      period: (r) => fmtT(Number(r.period_start.slice(0, 4)) + (Number(r.period_start.slice(5, 7)) - 1) / 12, "quarterly"),
    },
    {
      id: "involuntary-part-time",
      title: "Part-time because no full-time job could be found – thousands",
      pack: pack.involuntaryPartTime,
      fmt: fmtPeopleThousands,
    },
    {
      id: "employment-by-occupation",
      title: "Employment by occupation – % of people in employment (aged 16 and over)",
      pack: pack.employmentByOccupation,
      fmt: fmtRate,
      filter: (r) => seriesNote(r, "series") === "share",
      periodHeader: "Twelve months",
      period: (r) => seriesNote(r, "window").replace("-", " to "),
      extra: { header: "Occupation", value: (r) => seriesNote(r, "occupation") },
    },
    {
      id: "workforce-jobs",
      title: "Workforce jobs – thousands",
      pack: pack.workforceJobs,
      fmt: fmtPeopleThousands,
      periodHeader: "Quarter",
      period: (r) => labelQuarter(r.period_start),
    },
    {
      id: "employment-rate",
      title: "Employment rate – % of people aged 16 to 64",
      pack: pack.employmentRate,
      fmt: fmtRate,
    },
    {
      id: "unemployment-rate",
      title: "Unemployment rate – % of economically active people aged 16 to 64",
      pack: pack.unemploymentRate,
      fmt: fmtRate,
    },
    {
      id: "economic-inactivity-rate",
      title: "Inactivity rate – % of people aged 16 to 64",
      pack: pack.inactivityRate,
      fmt: fmtRate,
    },
    {
      id: "employment-rate-by-region",
      title: "Employment rate by region – % of people aged 16 to 64",
      pack: pack.regionalEmploymentRate,
      fmt: fmtRate,
      periodHeader: "Three months",
      period: (r) => labelWindowFrom(r.period_start),
      extra: { header: "Region", value: (r) => r.geography_label || "—" },
    },
    {
      id: "unemployment-rate-by-region",
      title: "Unemployment rate by region – % of economically active people aged 16 and over",
      pack: pack.regionalUnemploymentRate,
      fmt: fmtRate,
      periodHeader: "Three months",
      period: (r) => labelWindowFrom(r.period_start),
      extra: { header: "Region", value: (r) => r.geography_label || "—" },
    },
    {
      id: "economic-inactivity-rate-by-region",
      title: "Inactivity rate by region – % of people aged 16 to 64",
      pack: pack.regionalInactivityRate,
      fmt: fmtRate,
      periodHeader: "Three months",
      period: (r) => labelWindowFrom(r.period_start),
      extra: { header: "Region", value: (r) => r.geography_label || "—" },
    },
    {
      id: "uk-business-enterprises",
      title: "UK business enterprises by industry – count",
      pack: pack.enterprises,
      fmt: fmtCount,
      filter: isUkEnterpriseGeo,
      periodHeader: "Period",
      period: (r) => r.period_start.slice(0, 4),
      extra: {
        header: "Industry",
        value: (r) => displayLabel(r.notes ?? "", "—"),
      },
    },
    {
      id: "business-demography",
      title: "Business demography – births and deaths",
      pack: pack.demography,
      fmt: fmtCount,
      filter: (r) => {
        const cat = notePart(r.notes ?? "", "category");
        return cat === "births" || cat === "deaths";
      },
      periodHeader: "Year",
      period: (r) => r.period_start.slice(0, 4),
      extra: {
        header: "Series",
        value: (r) => displayLabel(r.notes ?? "", "Series"),
      },
    },
    {
      id: "company-insolvencies",
      title: "Company insolvencies – England and Wales – seasonally adjusted",
      pack: pack.insolvencies,
      fmt: fmtCount,
      filter: isInsolvencyHeadline,
      periodHeader: "Month",
      period: (r) => labelCalMonth(r.period_start),
    },
  ];
}

function tableRows(tbl: EmploymentDataTable): Observation[] {
  const rows = finalObs(tbl.pack?.observations ?? []);
  return tbl.filter ? rows.filter(tbl.filter) : rows;
}

function employmentDataSeriesOptions(pack: EmploymentPack): PrintOption<string>[] {
  const tables = employmentDataTables(pack).filter((tbl) => tableRows(tbl).length > 0);
  const head = (tbl: EmploymentDataTable) => tbl.title.split(" – ")[0] ?? tbl.title;
  const seen = new Map<string, number>();
  for (const tbl of tables) seen.set(head(tbl), (seen.get(head(tbl)) ?? 0) + 1);
  // Titles sharing a first part ("Outside the labour force – …") keep their second part too.
  return tables.map((tbl) => ({
    value: tbl.id,
    label: (seen.get(head(tbl)) ?? 0) > 1 ? tbl.title.split(" – ").slice(0, 2).join(" – ") : head(tbl),
  }));
}

function EmploymentData({ pack, seriesId }: { pack: EmploymentPack; seriesId: string }) {
  const tables = employmentDataTables(pack);
  const tbl =
    tables.find((x) => x.id === seriesId) ??
    tables.find((x) => tableRows(x).length > 0);
  if (!tbl) {
    return (
      <EmptyStage label="In preparation">
        Labour-force series are not loaded yet. No estimated figures.
      </EmptyStage>
    );
  }
  const rows = tableRows(tbl).slice().reverse();
  if (!rows.length) {
    return (
      <EmptyStage label="In preparation">
        This series is not loaded yet. No estimated figures.
      </EmptyStage>
    );
  }
  return (
    <div className={s.stack}>
      <div className={t.tableGroup}>
        <p className={t.stageTitle}>{tbl.title}</p>
        <div className={t.tableWrap}>
          <table className={t.table}>
            <thead>
              <tr>
                <th scope="col">{tbl.periodHeader ?? "Three months"}</th>
                {tbl.extra ? <th scope="col">{tbl.extra.header}</th> : null}
                <th scope="col">Value</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${tbl.id}-${r.period_start}-${r.notes ?? ""}`}>
                  <td>{tbl.period ? tbl.period(r) : labelMonth(r.period_start)}</td>
                  {tbl.extra ? <td>{tbl.extra.value(r)}</td> : null}
                  <td>{tbl.fmt(r.value as number)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
