"use client";

/**
 * People Domain 01 — Population & Demography (owner visual review).
 * Notion experiences as view tabs. Ready charts: Changing Population, Shape of Britain,
 * Where Britain Is Growing. Equation / Generations / Futures use EmptyStage until ingest.
 */

import { useCallback, useId, useMemo, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { RankBars, TimeChart } from "../instrument/TimeChart";
import { ReadoutCard } from "../instrument/ReadoutCard";
import { MapLegend } from "../map";
import { fmt } from "../data";
import type { ChartSeries } from "../instrument/TimeChart";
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
import { AreaMap } from "../housing/atlas/AreaMap";
import { breaks } from "../housing/atlas/model";
import insecurity from "../housing/canvas/insecurity/insecurity.module.css";
import { PEOPLE_SOURCE, peopleSource } from "./citations";
import {
  AGE_BANDS,
  BAND_LABELS,
  NATION_CODES,
  annualPoints,
  atlasAreas,
  atlasRankRows,
  filterBand,
  filterGeo,
  filterSex,
  fmtChangePct,
  fmtPeople,
  fmtPeopleCompact,
  growingValue,
  latestRow,
  sinceStartPct,
  usableObs,
  yoyPct,
  type GrowingMeasure,
} from "./population-model";
import type { PopulationPack } from "./types";
import { coerceFromYear, fromYearOptions, pointsFrom } from "../economy/series-window";

const VIEWS: ExplorerView[] = [
  { id: "changing", label: "The Changing Population" },
  { id: "shape", label: "The Shape of Britain" },
  { id: "equation", label: "The Population Equation" },
  { id: "generations", label: "Generations of Britain" },
  { id: "growing", label: "Where Britain Is Growing" },
  { id: "futures", label: "Britain's Possible Futures" },
  { id: "data", label: "Data" },
];

const SCOPE_OPTIONS: PrintOption<string>[] = [
  { value: "uk", label: "United Kingdom" },
  { value: "nations", label: "Four nations" },
];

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
];

function asView(raw: string | null): string {
  return VIEWS.some((v) => v.id === raw) ? (raw as string) : "changing";
}

function viewLabel(id: string): string {
  return VIEWS.find((v) => v.id === id)?.label ?? "Population";
}

function asGrowingMeasure(raw: string | null): GrowingMeasure {
  if (raw === "yoy" || raw === "since-2011" || raw === "level") return raw;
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
  const [fromRaw, setFrom] = useState(() => searchParams.get("from") ?? "");
  const [geo, setGeo] = useState(() => searchParams.get("geo") ?? "K02000001");
  const [sex, setSex] = useState(() => searchParams.get("sex") ?? "all");
  const [yearRaw, setYear] = useState(() => searchParams.get("year") ?? "");
  const [growingMeasure, setGrowingMeasure] = useState<GrowingMeasure>(() =>
    asGrowingMeasure(searchParams.get("measure")),
  );
  const [area, setArea] = useState(() => searchParams.get("area") ?? "");
  const [dataSeries, setDataSeries] = useState(() => searchParams.get("series") ?? "uk");

  const sync = useCallback(
    (next: {
      view?: string;
      scope?: string;
      from?: string;
      geo?: string;
      sex?: string;
      year?: string;
      measure?: GrowingMeasure;
      area?: string;
      series?: string;
    }) => {
      const v = next.view ?? view;
      const sc = next.scope ?? scope;
      const fr = next.from ?? fromRaw;
      const g = next.geo ?? geo;
      const sx = next.sex ?? sex;
      const yr = next.year ?? yearRaw;
      const m = next.measure ?? growingMeasure;
      const ar = next.area ?? area;
      const ser = next.series ?? dataSeries;
      const u = new URLSearchParams(window.location.search);
      u.set("domain", "population");
      u.set("view", v);
      if (v === "changing") {
        u.set("scope", sc);
        if (fr) u.set("from", fr);
        else u.delete("from");
      } else {
        u.delete("scope");
        u.delete("from");
      }
      if (v === "shape") {
        u.set("geo", g);
        u.set("sex", sx);
        if (yr) u.set("year", yr);
        else u.delete("year");
      } else {
        u.delete("geo");
        u.delete("sex");
        if (v !== "growing") u.delete("year");
      }
      if (v === "growing") {
        u.set("measure", m);
        if (yr) u.set("year", yr);
        else u.delete("year");
        if (ar) u.set("area", ar);
        else u.delete("area");
      } else {
        u.delete("measure");
        u.delete("area");
      }
      if (v === "data" && ser) u.set("series", ser);
      else u.delete("series");
      window.history.replaceState(null, "", `${pathname}?${u}`);
      if (next.view != null) setView(next.view);
      if (next.scope != null) setScope(next.scope);
      if (next.from != null) setFrom(next.from);
      if (next.geo != null) setGeo(next.geo);
      if (next.sex != null) setSex(next.sex);
      if (next.year != null) setYear(next.year);
      if (next.measure != null) setGrowingMeasure(next.measure);
      if (next.area != null) setArea(next.area);
      if (next.series != null) setDataSeries(next.series);
    },
    [pathname, view, scope, fromRaw, geo, sex, yearRaw, growingMeasure, area, dataSeries],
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

  const changingSourcePts = scope === "nations" ? (nationSeries[0]?.points ?? []) : ukPts;
  const fromOpts = useMemo(() => fromYearOptions(changingSourcePts), [changingSourcePts]);
  const fromYear = coerceFromYear(fromRaw || null, changingSourcePts);
  const ukPtsW = useMemo(() => pointsFrom(ukPts, fromYear), [ukPts, fromYear]);
  const nationSeriesW = useMemo(
    () =>
      nationSeries.map((s0) => ({
        ...s0,
        points: pointsFrom(s0.points, fromYear),
      })),
    [nationSeries, fromYear],
  );

  const latestUk = latestRow(pack.uk?.observations ?? []);
  const ukYoy = yoyPct(ukPts);
  const ukSince = sinceStartPct(ukPts);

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

  const atlasYears = pack.atlas?.years ?? [];
  const growingYear = useMemo(() => {
    const n = Number(yearRaw);
    if (atlasYears.includes(n)) return n;
    return atlasYears[atlasYears.length - 1] ?? 2025;
  }, [yearRaw, atlasYears]);

  const areas = useMemo(
    () => (pack.atlas ? atlasAreas(pack.atlas, growingYear, growingMeasure) : []),
    [pack.atlas, growingYear, growingMeasure],
  );
  const ranked = useMemo(
    () => (pack.atlas ? atlasRankRows(pack.atlas, growingYear, growingMeasure) : []),
    [pack.atlas, growingYear, growingMeasure],
  );
  const geometry = pack.geometry;
  const selectedPlace = pack.atlas?.places.find((p) => p.code === area) ?? null;
  const selectedRank = selectedPlace ? ranked.findIndex((r) => r.id === selectedPlace.code) + 1 : 0;
  const selectedValue = selectedPlace
    ? growingValue(selectedPlace.population, growingYear, growingMeasure)
    : null;

  const atlasMeasureId = growingMeasure === "level" ? "population" : "annual-change";
  const growingFormat = (v: number) =>
    growingMeasure === "level" ? fmtPeople(v) : fmtChangePct(v);
  const growingFormatCompact = (v: number) =>
    growingMeasure === "level" ? fmtPeopleCompact(v) : fmtChangePct(v);

  const figures: ExplorerFigure[] = useMemo(() => {
    if (view === "shape") {
      const geoLabel = NATION_CODES.find((n) => n.code === geo)?.label ?? "United Kingdom";
      const share65 = bandTotal > 0 ? bandBars.find((b) => b.id === "65+") : null;
      return [
        {
          label: `${geoLabel} – ${shapeYear}`,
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
          label: "Sex",
          value: SEX_OPTIONS.find((o) => o.value === sex)?.label ?? "All people",
          note: "filter",
        },
      ];
    }
    if (view === "growing") {
      const top = ranked[0];
      return [
        {
          label: `Mid-${growingYear}`,
          value: growingMeasure === "level" ? "Population" : "Growth",
          note:
            growingMeasure === "yoy"
              ? "on previous year"
              : growingMeasure === "since-2011"
                ? "since 2011"
                : "level",
        },
        {
          label: "Fastest rise",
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
    return [
      {
        label: latestUk ? `Mid-${labelYear(latestUk.period_start)}` : "Latest",
        value: latestUk?.value != null ? fmtPeopleCompact(latestUk.value) : "—",
        note: "people – UK",
      },
      {
        label: "On previous year",
        value: ukYoy != null ? fmtChangePct(ukYoy) : "—",
        note: "change",
      },
      {
        label: ukPts.length ? `Since ${Math.floor(ukPts[0]!.t)}` : "Since start",
        value: ukSince != null ? fmtChangePct(ukSince) : "—",
        note: "change",
      },
    ];
  }, [
    view,
    latestUk,
    ukYoy,
    ukSince,
    ukPts,
    geo,
    shapeYear,
    bandBars,
    bandTotal,
    sex,
    ranked,
    growingYear,
    growingMeasure,
    growingFormatCompact,
  ]);

  const yearOptions: PrintOption<string>[] = useMemo(() => {
    const yrs = view === "growing" ? atlasYears : ageYears;
    return yrs.map((y) => ({ value: String(y), label: String(y) }));
  }, [view, atlasYears, ageYears]);

  const dataSeriesOptions: PrintOption<string>[] = [
    { value: "uk", label: "UK population" },
    { value: "nations", label: "Nations" },
    { value: "age", label: "Age structure" },
  ];

  let controls: ReactNode = null;
  if (view === "changing") {
    controls = (
      <ControlRow>
        <MenuControl
          label="Show"
          value={scope}
          options={SCOPE_OPTIONS}
          onChange={(v) => sync({ scope: v })}
        />
        {fromOpts.length > 0 && (
          <MenuControl
            label="From"
            value={String(fromYear)}
            options={fromOpts}
            onChange={(v) => sync({ from: v })}
          />
        )}
        <ResetButton onClick={() => sync({ view: "changing", scope: "uk", from: "" })} />
      </ControlRow>
    );
  } else if (view === "shape") {
    controls = (
      <ControlRow>
        <MenuControl label="Place" value={geo} options={GEO_OPTIONS} onChange={(v) => sync({ geo: v })} />
        <MenuControl label="Sex" value={sex} options={SEX_OPTIONS} onChange={(v) => sync({ sex: v })} />
        {yearOptions.length > 0 && (
          <MenuControl
            label="Year"
            value={String(shapeYear)}
            options={yearOptions}
            onChange={(v) => sync({ year: v })}
          />
        )}
        <ResetButton onClick={() => sync({ view: "shape", geo: "K02000001", sex: "all", year: "" })} />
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
        {yearOptions.length > 0 && (
          <MenuControl
            label="Year"
            value={String(growingYear)}
            options={yearOptions}
            onChange={(v) => sync({ year: v })}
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
      "Mid-year usually resident population. Counts people living in the UK on 30 June each year.",
    method: [
      "UK series is ONS UKPOP. Nations are ONS pop.csv country totals (England, Wales, Scotland, Northern Ireland).",
      latestUk?.observation_status === "provisional"
        ? `Latest UK point (mid-${labelYear(latestUk.period_start)}) is provisional.`
        : "Latest points follow the published observation status.",
      "LAD25 Barnsley / Sheffield codes are not in this national view.",
    ],
    source: peopleSource(
      scope === "nations" ? PEOPLE_SOURCE.nations : PEOPLE_SOURCE.ukPopulation,
    ),
    dataHref: "/data#uk-population-estimate",
  };

  const footShape = {
    definition:
      "Broad age bands from ONS MYEB1: ages 0–15, 16–64 and 65 and over, by sex.",
    method: [
      "Bands are summed from local-authority single-year-of-age × sex (April 2023 LA codes).",
      "UK band totals can differ from UKPOP by a few tens of people because of LA rounding.",
      "Single-year-of-age pyramids are not drawn yet — bands only for this review.",
    ],
    source: formatSource(PEOPLE_SOURCE.ageStructure, "Boundaries: ONS LAD23", NATION_CODES.find((n) => n.code === geo)?.label, `Mid-${shapeYear}`),
    dataHref: "/data#population-age-structure",
  };

  const footGrowing = {
    definition:
      "Local-authority mid-year population. Growth is a percentage of the earlier estimate — never an invented residual.",
    method: [
      "Source pack people.population from ONS MYE / MYEB (April 2023 LA boundaries).",
      "Barnsley and Sheffield still use predecessor codes E08000016 / E08000019 — LAD25 E08000038 / E08000039 are not invented.",
      "Unavailable areas stay missing on the map, not zero.",
    ],
    source: formatSource(PEOPLE_SOURCE.subnational, "Boundaries: ONS LAD23", "Local authorities – UK", `Mid-${growingYear}`),
    dataHref: "/data#subnational-population-estimate",
  };

  const footEmpty = (label: string, need: string) => ({
    definition: label,
    method: [need, "Empty stages stay empty until a validated Ready series exists."],
    source: peopleSource("ONS – population statistics"),
    dataHref: "/data#people-society",
  });

  let body: ReactNode;
  let foot = footChanging;

  if (view === "changing") {
    foot = footChanging;
    const series = scope === "nations" ? nationSeriesW : ukSeries.map((s0) => ({ ...s0, points: ukPtsW }));
    const has = series.some((s0) => s0.points.length > 0);
    body = has ? (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            Mid-year population – {scope === "nations" ? "four nations" : "United Kingdom"} – persons
          </h3>
          <TimeChart
            series={series}
            cadence="annual"
            format={fmtPeopleCompact}
            showTable={false}
            ariaLabel="Mid-year population over time"
          />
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
              Age bands – {NATION_CODES.find((n) => n.code === geo)?.label} – mid-{shapeYear} – persons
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
              ariaLabel="Age band population over time"
            />
          </section>
        </div>
      ) : (
        <EmptyStage label="Not available">
          Age-structure observations are not loaded for this place and sex.
        </EmptyStage>
      );
  } else if (view === "equation") {
    foot = footEmpty(
      "The population equation reconciles opening and closing mid-year estimates with births, deaths and migration.",
      "Needs official components of change (population-components-of-change) before any waterfall is drawn.",
    );
    body = (
      <EmptyStage label="In preparation">
        Official components of change are not ingested yet. No residual is invented to close the accounts.
      </EmptyStage>
    );
  } else if (view === "generations") {
    foot = footEmpty(
      "Generations covers fertility, births and ageing with shared denominators.",
      "Needs vital statistics plus age-structure denominators before charts ship.",
    );
    body = (
      <EmptyStage label="In preparation">
        Fertility and vital statistics are still in scoping. Age bands alone are not enough for this tab.
      </EmptyStage>
    );
  } else if (view === "growing") {
    foot = footGrowing;
    body =
      pack.atlas && ranked.length > 0 ? (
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
          The local-authority population pack is not loaded from cloud storage yet.
        </EmptyStage>
      );
  } else if (view === "futures") {
    foot = footEmpty(
      "Published population projections stay separate from measured history.",
      "Needs national-population-projections (principal and variants) before scenario lines are drawn.",
    );
    body = (
      <EmptyStage label="In preparation">
        National and subnational projections are not ingested. Observed history is never spliced into a forecast here.
      </EmptyStage>
    );
  } else {
    foot = {
      definition: "Observation tables for the Ready population series drawn on this domain.",
      method: [
        "Each table is one indicator. UKPOP, nations and age bands are separate series.",
        "Subnational atlas values live in Storage pack people.population — open the catalogue for LA downloads.",
      ],
      source: peopleSource(PEOPLE_SOURCE.ukPopulation),
      dataHref: "/data#people-society",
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
    measure === "level" ? "Population" : measure === "yoy" ? "Change on previous year" : "Change since 2011";
  const top = ranked.slice(0, 12);

  return (
    <div className={s.stack}>
      <section className={s.panel}>
        <h3 className={t.stageTitle}>
          Local authorities – {measureLabel.toLowerCase()} – mid-{year}
        </h3>
        <div className={insecurity.mapGrid}>
          <div className={insecurity.mapCol}>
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
                coverage="Local authorities – UK – LAD23"
                mapLabel={`Map of UK local authorities, shaded by ${measureLabel.toLowerCase()}.`}
              />
            ) : (
              <EmptyStage label="Map unavailable">
                Local-authority boundaries did not load with this domain pack. Refresh the page, or open
                Housing › Prices to confirm shared tiles are reachable.
              </EmptyStage>
            )}
          </div>
          <aside className={insecurity.readout} aria-live="polite" aria-label="Place record">
            <p className="bo-label">In focus</p>
            {selectedPlace ? (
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
                  {
                    label: "Boundaries",
                    value: "ONS LAD23",
                  },
                ]}
              />
            ) : (
              <p className={insecurity.readoutMeta}>Select a local authority on the map.</p>
            )}
            <MapLegend
              title={measureLabel}
              thresholds={breaks(measureId === "annual-change" ? "annual-change" : "population", "price")}
              format={(v) => formatCompact(v)}
            />
          </aside>
        </div>
      </section>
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
              {rows.slice(0, 200).map((r) => (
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
                  <td>{r.dimensions?.category ?? "—"}</td>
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
