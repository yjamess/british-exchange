"use client";

/**
 * Energy Domain 09 — Jobs & Productivity.
 * Flagship: The Labour Landscape (national).
 * Productivity: official per-hour / per-job index + hours worked.
 * Regional employee jobs live on Manufacturing › Map (legacy `view=atlas` redirects there —
 * see legacy-views.ts); this domain only keeps the regional table on Data.
 * Never IoP÷jobs; employee jobs ≠ workforce jobs.
 */

import { energyTerms } from "./terms";
import { useCallback, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useEnergyNavigation } from "./navigation";
import { RankBars, TimeChart } from "../instrument/TimeChart";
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
import {
  ASHE_EARNINGS_ID,
  EMPLOYMENT_ID,
  OUTPUT_PER_HOUR_ID,
  OUTPUT_PER_JOB_ID,
  PAY_MEASURES,
  PAY_SHEETS,
  PRODUCTIVITY_MEASURES,
  asheDivisionChangeRanks,
  asheDivisionRanks,
  asheLabel,
  ashePayRows,
  asheYear,
  asheSectionChange,
  asheSectionMedian,
  bresRankForYear,
  bresYearsOf,
  employmentSeries,
  employmentYearMean,
  fmtBresThousands,
  fmtGbp,
  fmtIndex,
  fmtJobsThousands,
  fmtPctChange,
  indexBaseYear,
  outputIndexSeries,
  outputIndexYearMean,
  outputPerJobSeries,
  outputPerJobYearMean,
  productivityHoursSeries,
  productivityHoursYearMean,
  productivitySeries,
  productivityYearMean,
  completeMonthlyYears,
  completeQuarterlyYears,
  pctChange,
  yearMeanRows,
  type JobsPack,
  type PayMeasure,
  type PaySheet,
  type ProductivityMeasure,
} from "./jobs-model";
import s from "./generation.module.css";
import { INDUSTRIAL_WORK_VIEWS } from "./views";

const VIEWS: ExplorerView[] = [...INDUSTRIAL_WORK_VIEWS];

function clampYear(n: number, years: number[], fallback: number): number {
  if (!Number.isFinite(n) || years.length === 0) return fallback;
  if (years.includes(n)) return n;
  return years.reduce((best, y) => (Math.abs(y - n) < Math.abs(best - n) ? y : best), years[0]!);
}

export function JobsCanvas({ pack }: { pack: JobsPack }) {
  const searchParams = useSearchParams();
  const { sync: writeUrl } = useEnergyNavigation("industrial-work");
  const read = asSurfaceRead(searchParams.get("read"));
  const setRead = (next: SurfaceRead) => writeUrl({ read: next === "table" ? "table" : null });
  const employmentRows = pack.employment?.observations ?? [];
  const outputRows = pack.output?.observations ?? [];
  const productivityRows = pack.productivity?.observations ?? [];
  const perJobRows = pack.outputPerJob?.observations ?? [];
  const hoursRows = pack.productivityHours?.observations ?? [];
  const asheRows = useMemo(() => pack.asheEarnings?.observations ?? [], [pack.asheEarnings?.observations]);
  const bresRows = useMemo(() => pack.bresByRegion?.observations ?? [], [pack.bresByRegion?.observations]);

  const jobsLine = employmentSeries(employmentRows);
  const outputSeries = outputIndexSeries(outputRows);
  const prodLine = productivitySeries(productivityRows);
  const perJobLine = outputPerJobSeries(perJobRows);
  const hoursLine = productivityHoursSeries(hoursRows);
  /** Title span from the plotted (final) points, not every row — provisional and empty rows are not drawn. */
  const spanOf = (pts: { t: number }[]) =>
    pts.length ? `${Math.floor(pts[0]!.t + 1e-6)}–${Math.floor(pts.at(-1)!.t + 1e-6)}` : "—";

  const outputBase = indexBaseYear(outputRows, 12);
  const prodBase = indexBaseYear(productivityRows, 4);
  const perJobBase = indexBaseYear(perJobRows, 4);
  const hoursBase = indexBaseYear(hoursRows, 4);
  const baseText = (b: number | null) => (b != null ? `${b} = 100` : "index");
  const payYear = useMemo(() => asheYear(asheRows), [asheRows]);
  const payYearText = payYear != null ? String(payYear) : "—";

  const jobYears = completeQuarterlyYears(employmentRows);
  const outputYears = completeMonthlyYears(outputRows);
  const bresYearsAll = useMemo(() => bresYearsOf(bresRows), [bresRows]);
  const landscapeYears = jobYears.filter((yy) => outputYears.includes(yy));
  const latestNational = landscapeYears.at(-1) ?? 2025;

  const [view, setView] = useState(() => {
    const v = searchParams.get("view");
    if (v === "jobs-output") return "landscape";
    return VIEWS.some((x) => x.id === v) ? v! : "landscape";
  });
  const [year, setYear] = useState(() => Number(searchParams.get("year") || latestNational));
  const [measure, setMeasure] = useState<ProductivityMeasure>(() =>
    PRODUCTIVITY_MEASURES.includes(searchParams.get("measure") as ProductivityMeasure)
      ? (searchParams.get("measure") as ProductivityMeasure)
      : "hour",
  );
  const [payMeasure, setPayMeasure] = useState<PayMeasure>(() =>
    PAY_MEASURES.includes(searchParams.get("pay_measure") as PayMeasure)
      ? (searchParams.get("pay_measure") as PayMeasure)
      : "weekly_gross",
  );
  const [paySheet, setPaySheet] = useState<PaySheet>(() =>
    PAY_SHEETS.includes(searchParams.get("sheet") as PaySheet)
      ? (searchParams.get("sheet") as PaySheet)
      : "Full-Time",
  );

  const sync = useCallback(
    (
      patch: Partial<{
        view: string;
        year: number;
        measure: ProductivityMeasure;
        pay_measure: PayMeasure;
        sheet: PaySheet;
      }>,
    ) => {
      const next = {
        view,
        year,
        measure,
        pay_measure: payMeasure,
        sheet: paySheet,
        ...patch,
      };
      const nextView = next.view === "jobs-output" ? "landscape" : next.view;
      setView(nextView);
      setYear(next.year);
      setMeasure(next.measure);
      setPayMeasure(next.pay_measure);
      setPaySheet(next.sheet);
      writeUrl({
        view: nextView,
        year: nextView === "pay" ? null : next.year,
        measure: nextView === "productivity" ? next.measure : null,
        pay_measure: nextView === "pay" ? next.pay_measure : null,
        sheet: nextView === "pay" ? next.sheet : null,
      });
    },
    [view, year, measure, payMeasure, paySheet, writeUrl],
  );

  const activeView = view === "jobs-output" ? "landscape" : view;

  const productivityYears = completeQuarterlyYears(measure === "job" ? perJobRows : productivityRows);
  const activeYears = activeView === "productivity" ? productivityYears : landscapeYears;
  const latest = activeYears.at(-1) ?? latestNational;
  const y = clampYear(year, activeYears, latest);
  const bresTableYear = bresYearsAll.includes(y) ? y : (bresYearsAll.at(-1) ?? y);
  const bresTableRows = bresRows.filter((r) => r.period_start.startsWith(String(bresTableYear)));
  const bresTableProvisional = bresTableRows.some((r) => r.observation_status === "provisional");
  const bresTableNoNi = bresTableRows.length > 0 && !bresTableRows.some((r) => r.geography_code?.startsWith("N92"));

  const yearJobs = employmentYearMean(employmentRows, y);
  const yearOutput = outputIndexYearMean(outputRows, y);
  const yearProd = productivityYearMean(productivityRows, y);
  const yearPerJob = outputPerJobYearMean(perJobRows, y);
  const yearHours = productivityHoursYearMean(hoursRows, y);
  const activeProd = measure === "job" ? yearPerJob : yearProd;
  const activeBase = measure === "job" ? perJobBase : prodBase;
  const prevJobs = employmentYearMean(employmentRows, y - 1);
  const jobsCh = prevJobs != null && yearJobs != null ? pctChange(prevJobs, yearJobs) : null;
  const prevProd = measure === "job" ? outputPerJobYearMean(perJobRows, y - 1) : productivityYearMean(productivityRows, y - 1);
  const prodCh = prevProd != null && activeProd != null ? pctChange(prevProd, activeProd) : null;
  const activeProdLine = measure === "job" ? perJobLine : prodLine;
  const sourcePeriod =
    activeView === "pay"
      ? payYear != null
        ? `April ${payYear}`
        : null
      : activeView === "productivity"
        ? spanLabel([...activeProdLine.points, ...hoursLine.points])
        : activeView === "data"
          ? spanLabel([
              ...jobsLine.points,
              ...outputSeries.points,
              ...prodLine.points,
              ...perJobLine.points,
              ...hoursLine.points,
              ...bresYearsAll,
              ...(payYear != null ? [payYear] : []),
            ])
          : spanLabel([...jobsLine.points, ...outputSeries.points]);

  const jobsReady = Boolean(pack.employment?.observations.length);
  const outputReady = Boolean(pack.output?.observations.length);
  const prodReady = Boolean(pack.productivity?.observations.length);
  const perJobReady = Boolean(pack.outputPerJob?.observations.length);
  const hoursReady = Boolean(pack.productivityHours?.observations.length);
  const asheReady = Boolean(pack.asheEarnings?.observations.length);
  const bresReady = Boolean(pack.bresByRegion?.observations.length);

  const payCut = useMemo(
    () => ashePayRows(asheRows, payMeasure, paySheet),
    [asheRows, payMeasure, paySheet],
  );
  const paySection = asheSectionMedian(payCut);
  const paySectionCh = asheSectionChange(payCut);
  const payRanks = useMemo(() => asheDivisionRanks(payCut), [payCut]);
  const payChanges = useMemo(() => asheDivisionChangeRanks(payCut), [payCut]);
  const sheetText = paySheet === "Full-Time" ? "full-time" : "all employees";

  const figures: ExplorerFigure[] =
    activeView === "pay"
      ? [
          {
            label: payMeasure === "hourly_ex_ot" ? "Manufacturing median hourly" : "Manufacturing median weekly",
            value: paySection != null ? fmtGbp(paySection, payMeasure) : "—",
            note: `${paySheet === "Full-Time" ? "Full-time" : "All employees"} – all manufacturing – cash – ${payYearText}`,
          },
          {
            label: "Year-on-year",
            value: paySectionCh != null ? fmtPctChange(paySectionCh) : "—",
            note: payYear != null ? `${payYear - 1} to ${payYear} – as published` : "As published",
          },
          {
            label: "Branches shown",
            value: String(payRanks.length || "—"),
            note: "Industries with a published median",
          },
        ]
      : activeView === "productivity"
      ? [
          {
            label: measure === "job" ? `${y} output per job` : `${y} output per hour`,
            value: activeProd != null ? fmtIndex(activeProd) : "—",
            note: `${baseText(activeBase)} – seasonally adjusted – mean of quarters`,
          },
          {
            label: `${y} hours worked`,
            value: yearHours != null ? fmtIndex(yearHours) : "—",
            note: `Index ${baseText(hoursBase)} – mean of quarters`,
          },
          {
            label: measure === "job" ? "Output per job change" : "Output per hour change",
            value: prodCh != null ? fmtPctChange(prodCh) : "—",
            note: `${y - 1} to ${y} – mean of quarters`,
          },
        ]
      : [
          {
            label: `${y} workforce jobs`,
            value: yearJobs != null ? fmtJobsThousands(yearJobs) : "—",
            note: "Thousands – seasonally adjusted – mean of quarters",
          },
          {
            label: `${y} volume index`,
            value: yearOutput != null ? fmtIndex(yearOutput) : "—",
            note: `Index of Production – ${baseText(outputBase)} – mean of months`,
          },
          {
            label: "Jobs change",
            value: jobsCh != null ? fmtPctChange(jobsCh) : "—",
            note: `${y - 1} to ${y} – mean of quarters`,
          },
        ];

  const yearOptions = activeYears.map((yy) => ({ value: String(yy), label: String(yy) }));

  const dirty =
    read === "table" ||
    (activeView !== "pay" && y !== latest) ||
    (activeView === "productivity" && measure !== "hour") ||
    (activeView === "pay" && (payMeasure !== "weekly_gross" || paySheet !== "Full-Time"));
  const chartableView = activeView !== "data";

  return (
    <>
      <ExplorerHead views={VIEWS} view={activeView} onView={(id) => sync({ view: id })} />
      {activeView !== "data" && <FigureStrip figures={figures} />}

      {activeView !== "data" && (
        <ControlRow>
          {chartableView && <ChartTableControl value={read} onChange={setRead} />}
          {activeView === "productivity" && (
            <MenuControl
              label="Measure"
              value={measure}
              options={[
                { value: "hour", label: "Output per hour" },
                { value: "job", label: "Output per job" },
              ]}
              onChange={(v) => sync({ measure: v as ProductivityMeasure })}
            />
          )}
          {activeView === "pay" && asheReady && (
            <>
              <MenuControl
                label="Pay"
                value={payMeasure}
                options={[
                  { value: "weekly_gross", label: "Weekly – gross" },
                  { value: "hourly_ex_ot", label: "Hourly – excluding overtime" },
                ]}
                onChange={(v) => sync({ pay_measure: v as PayMeasure })}
              />
              <MenuControl
                label="Employees"
                value={paySheet}
                options={[
                  { value: "Full-Time", label: "Full-time" },
                  { value: "All", label: "All employees" },
                ]}
                onChange={(v) => sync({ sheet: v as PaySheet })}
              />
            </>
          )}
          {activeView !== "pay" && yearOptions.length > 1 ? (
            <MenuControl
              label="Year"
              value={String(y)}
              options={yearOptions}
              onChange={(v) => sync({ year: Number(v) })}
            />
          ) : null}
          {dirty ? (
            <ResetButton
              onClick={() => {
                sync({
                  year: latest,
                  measure: "hour",
                  pay_measure: "weekly_gross",
                  sheet: "Full-Time",
                });
                if (read === "table") setRead("chart");
              }}
            />
          ) : null}
        </ControlRow>
      )}

      <Stage
        title={
          activeView === "data"
            ? "Data – industrial work"
            : activeView === "productivity"
              ? `${measure === "job" ? "Output per job" : "Output per hour"} and hours worked – ${y}`
              : activeView === "pay"
                ? `Manufacturing pay – ${payYearText} – ${paySheet === "Full-Time" ? "full-time" : "all employees"}`
                : `The labour landscape – ${y}`
        }
        meta={
          activeView === "productivity"
            ? `UK – index ${baseText(activeBase)} – seasonally adjusted`
            : activeView === "pay"
              ? payMeasure === "hourly_ex_ot"
                ? "UK – median hourly pay excluding overtime – cash pounds"
                : "UK – median weekly gross pay – cash pounds"
              : activeView === "data"
                ? "Observation tables – ONS"
                : "UK – manufacturing – jobs and output volume"
        }
        follow={
          <EnergyStageFollow
            domain="industrial-work"
            view={activeView}
            selection={{ year: y }}
            label={`Jobs – ${activeView}`}
          />
        }
        foot={
          <FigureRecord
            source={energySource(
              "industrial-work",
              activeView,
              activeView === "productivity"
                ? ENERGY_SOURCE.jobsProductivity
                : activeView === "pay"
                  ? ENERGY_SOURCE.jobsPay
                  : activeView === "data"
                    ? ENERGY_SOURCE.jobsData
                    : ENERGY_SOURCE.jobsLandscape,
              { period: sourcePeriod },
            )}
            definition={
              activeView === "productivity"
                ? [
                    "Official manufacturing output per hour or output per job index, with hours worked.",
                    "Hours worked are not reconstructed from workforce jobs. Whole-economy labour productivity sits in Economy.",
                  ]
                : activeView === "pay"
                    ? [
                        "Median earnings for manufacturing as a whole and by industry – cash pounds for one April pay period.",
                        "Median is the preferred average. Full-time and all-employee figures are different populations.",
                      ]
                  : activeView === "data"
                    ? [
                        "Tables for manufacturing workforce jobs, volume, productivity indexes, hours, pay and regional employee jobs.",
                      ]
                    : [
                        "National manufacturing jobs set beside output volume – two separate ONS series.",
                        "Place ranks live on Manufacturing › Map. Job losses do not prove output losses.",
                      ]
            }
            method={
              activeView === "productivity"
                ? [
                    `Quarterly indexes, ${baseText(activeBase)}, seasonally adjusted; the year figure is the mean of four quarters.`,
                    "Output per hour and per job are published by ONS directly, not worked out as output divided by jobs. Hours worked is the official hours index, not workforce jobs.",
                  ]
                : activeView === "pay"
                    ? [
                        `Annual Survey of Hours and Earnings, April ${payYearText}. Weekly pay is gross; hourly pay excludes overtime. Year-on-year change is the percentage ONS publishes.`,
                        "Industries whose figures are withheld are left out. Cash pounds, not adjusted for inflation; one survey year only.",
                      ]
                  : activeView === "data"
                    ? [
                        "Year figures for quarterly series are means of quarters; volume uses means of months. Years that include provisional figures are marked.",
                        "Regional jobs come from the Business Register and Employment Survey; pay is the median from the Annual Survey of Hours and Earnings.",
                      ]
                    : [
                        "Jobs: ONS workforce jobs, quarterly seasonally adjusted thousands; year = mean of quarters. Volume: Index of Production, monthly; year = mean of months.",
                        "Jobs and output are separate surveys; output is not divided by jobs here.",
                      ]
            }
            dataHref={
              activeView === "data"
                ? "/data"
                : activeView === "productivity"
                  ? measure === "job"
                    ? `/data?record=${OUTPUT_PER_JOB_ID}`
                    : `/data?record=${OUTPUT_PER_HOUR_ID}`
                  : activeView === "pay"
                    ? `/data?record=${ASHE_EARNINGS_ID}`
                    : `/data?record=${EMPLOYMENT_ID}`
            }
            terms={energyTerms("industrial-work", view)}
          />
        }
      >
        {activeView === "data" ? (
          !jobsReady && !outputReady && !prodReady && !bresReady && !asheReady ? (
            <EmptyStage label="Jobs series unavailable">
              Manufacturing employment figures are not available right now.
            </EmptyStage>
          ) : (
            <div className={s.stack}>
              {jobsReady ? (
                <div className={t.tableGroup}>
                  <p className={t.stageTitle}>Workforce jobs – thousands – seasonally adjusted – year means</p>
                  <div className={t.tableWrap}>
                    <table className={t.table}>
                      <thead>
                        <tr>
                          <th scope="col">Year</th>
                          <th scope="col">Jobs</th>
                        </tr>
                      </thead>
                      <tbody>
                        {jobYears.map((yy) => {
                          const v = employmentYearMean(employmentRows, yy);
                          return (
                            <tr key={yy}>
                              <th scope="row">{yy}</th>
                              <td>{v != null ? fmtJobsThousands(v) : "—"}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
              {outputReady ? (
                <div className={t.tableGroup}>
                  <p className={t.stageTitle}>Volume index – {baseText(outputBase)} – year means</p>
                  <div className={t.tableWrap}>
                    <table className={t.table}>
                      <thead>
                        <tr>
                          <th scope="col">Year</th>
                          <th scope="col">Index</th>
                        </tr>
                      </thead>
                      <tbody>
                        {outputYears.map((yy) => {
                          const v = outputIndexYearMean(outputRows, yy);
                          return (
                            <tr key={yy}>
                              <th scope="row">{yy}</th>
                              <td>{v != null ? fmtIndex(v) : "—"}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
              {prodReady ? (
                <div className={t.tableGroup}>
                  <p className={t.stageTitle}>Output per hour – {baseText(prodBase)} – year means</p>
                  <div className={t.tableWrap}>
                    <table className={t.table}>
                      <thead>
                        <tr>
                          <th scope="col">Year</th>
                          <th scope="col">Index</th>
                          <th scope="col">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {yearMeanRows(productivityRows, 4).map((r) => (
                          <tr key={r.year}>
                            <th scope="row">{r.year}</th>
                            <td>{r.v != null ? fmtIndex(r.v) : "—"}</td>
                            <td>{r.provisional ? "Provisional" : "Final"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
              {perJobReady ? (
                <div className={t.tableGroup}>
                  <p className={t.stageTitle}>Output per job – {baseText(perJobBase)} – year means</p>
                  <div className={t.tableWrap}>
                    <table className={t.table}>
                      <thead>
                        <tr>
                          <th scope="col">Year</th>
                          <th scope="col">Index</th>
                          <th scope="col">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {yearMeanRows(perJobRows, 4).map((r) => (
                          <tr key={r.year}>
                            <th scope="row">{r.year}</th>
                            <td>{r.v != null ? fmtIndex(r.v) : "—"}</td>
                            <td>{r.provisional ? "Provisional" : "Final"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
              {hoursReady ? (
                <div className={t.tableGroup}>
                  <p className={t.stageTitle}>Hours worked – {baseText(hoursBase)} – year means</p>
                  <div className={t.tableWrap}>
                    <table className={t.table}>
                      <thead>
                        <tr>
                          <th scope="col">Year</th>
                          <th scope="col">Index</th>
                          <th scope="col">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {yearMeanRows(hoursRows, 4).map((r) => (
                          <tr key={r.year}>
                            <th scope="row">{r.year}</th>
                            <td>{r.v != null ? fmtIndex(r.v) : "—"}</td>
                            <td>{r.provisional ? "Provisional" : "Final"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
              {bresReady ? (
                <div className={t.tableGroup}>
                  <p className={t.stageTitle}>
                    Employee jobs by region – thousands –{" "}
                    {bresTableYear}
                    {bresTableProvisional ? " – provisional" : ""}
                    {bresTableNoNi ? " – Great Britain only" : ""}
                  </p>
                  <div className={t.tableWrap}>
                    <table className={t.table}>
                      <thead>
                        <tr>
                          <th scope="col">Region</th>
                          <th scope="col">Jobs</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bresRankForYear(bresRows, bresTableYear).map((r) => (
                          <tr key={r.id}>
                            <th scope="row">{r.label}</th>
                            <td>{fmtBresThousands(r.v)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
              {asheReady ? (
                <div className={t.tableGroup}>
                  <p className={t.stageTitle}>
                    Median pay – full-time – weekly gross – {payYearText}
                  </p>
                  <div className={t.tableWrap}>
                    <table className={t.table}>
                      <thead>
                        <tr>
                          <th scope="col">Industry</th>
                          <th scope="col">Median £</th>
                          <th scope="col">Year-on-year</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ashePayRows(asheRows, "weekly_gross", "Full-Time").map((r) => (
                          <tr key={r.sic}>
                            <th scope="row">{asheLabel(r)}</th>
                            <td>{fmtGbp(r.median, "weekly_gross")}</td>
                            <td>
                              {r.annualPctChange != null ? fmtPctChange(r.annualPctChange) : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </div>
          )
        ) : activeView === "pay" ? (
          !asheReady || payCut.length === 0 ? (
            <EmptyStage label="Manufacturing pay unavailable">
              Manufacturing earnings figures are not available right now.
            </EmptyStage>
          ) : (
            <div className={s.stack}>
              <section className={s.panel}>
                <h3 className={t.stageTitle}>
                  Median pay by manufacturing branch –{" "}
                  {payMeasure === "hourly_ex_ot" ? "hourly" : "weekly"} – {payYearText}
                </h3>
                {payRanks.length === 0 ? (
                  <EmptyStage label="No branch medians for this cut">
                    Try Full-time or another pay measure.
                  </EmptyStage>
                ) : (
                  <RankSurface read={read} rows={payRanks} format={(v) => fmtGbp(v, payMeasure)}>
                    <RankBars
                      label={
                        payMeasure === "hourly_ex_ot"
                          ? `Median hourly pay – ${sheetText} – ${payYearText}`
                          : `Median weekly pay – ${sheetText} – ${payYearText}`
                      }
                      rows={payRanks}
                      format={(v) => fmtGbp(v, payMeasure)}
                    />
                  </RankSurface>
                )}
              </section>
              <section className={s.panel}>
                <h3 className={t.stageTitle}>
                  Year-on-year change in the median –{" "}
                  {payYear != null ? `${payYear - 1} to ${payYear}` : "—"}
                </h3>
                {payChanges.length === 0 ? (
                  <EmptyStage label="No published annual changes">
                    Suppressed or missing percentage changes for this cut.
                  </EmptyStage>
                ) : (
                  <RankSurface read={read} rows={payChanges} format={fmtPctChange} valueHeader="Change">
                    <RankBars
                      label={`Median pay – annual change – ${sheetText} – ${payYear != null ? `${payYear - 1} to ${payYear}` : "—"}`}
                      rows={payChanges}
                      format={fmtPctChange}
                    />
                  </RankSurface>
                )}
              </section>
            </div>
          )
        ) : activeView === "productivity" ? (
          <div className={s.stack}>
            <section className={s.panel}>
              <h3 className={t.stageTitle}>
                {measure === "job" ? "Output per job" : "Output per hour"} –{" "}
                {measure === "job" ? spanOf(perJobLine.points) : spanOf(prodLine.points)}
              </h3>
              {measure === "job" ? (
                !perJobReady || perJobLine.points.length === 0 ? (
                  <EmptyStage label="Output per job unavailable">
                    Manufacturing output per job is not available right now.
                  </EmptyStage>
                ) : (
                  <SeriesSurface read={read} series={[perJobLine]} cadence="quarterly" format={fmtIndex}>
                    <TimeChart
                      label="Manufacturing output per job"
                      series={[perJobLine]}
                      cadence="quarterly"
                      kind="line"
                      showTable={false}
                      format={(v) => fmtIndex(v)}
                      rules={[{ id: "year", t: y, label: String(y), active: true }]}
                    />
                  </SeriesSurface>
                )
              ) : !prodReady || prodLine.points.length === 0 ? (
                <EmptyStage label="Productivity series unavailable">
                  Manufacturing output per hour is not available right now.
                </EmptyStage>
              ) : (
                <SeriesSurface read={read} series={[prodLine]} cadence="quarterly" format={fmtIndex}>
                  <TimeChart
                    label="Manufacturing output per hour"
                    series={[prodLine]}
                    cadence="quarterly"
                    kind="line"
                    showTable={false}
                    format={(v) => fmtIndex(v)}
                    rules={[{ id: "year", t: y, label: String(y), active: true }]}
                  />
                </SeriesSurface>
              )}
            </section>
            <section className={s.panel}>
              <h3 className={t.stageTitle}>
                Hours worked – index {baseText(hoursBase)} –{" "}
                {spanOf(hoursLine.points)}
              </h3>
              {!hoursReady || hoursLine.points.length === 0 ? (
                <EmptyStage label="Hours series unavailable">
                  Manufacturing hours worked are not available right now.
                </EmptyStage>
              ) : (
                <SeriesSurface read={read} series={[hoursLine]} cadence="quarterly" format={fmtIndex}>
                  <TimeChart
                    label="Manufacturing hours worked"
                    series={[hoursLine]}
                    cadence="quarterly"
                    kind="line"
                    showTable={false}
                    format={(v) => fmtIndex(v)}
                    rules={[{ id: "year", t: y, label: String(y), active: true }]}
                  />
                </SeriesSurface>
              )}
            </section>
          </div>
        ) : !jobsReady && !outputReady ? (
          <EmptyStage label="Jobs series unavailable">
            Manufacturing employment and output figures are not available right now.
          </EmptyStage>
        ) : (
          <div className={s.stack}>
            <section className={s.panel}>
              <h3 className={t.stageTitle}>
                Jobs – thousands – seasonally adjusted – {spanOf(jobsLine.points)}
              </h3>
              {!jobsReady || jobsLine.points.length === 0 ? (
                <EmptyStage label="Employment series unavailable">
                  Manufacturing employment is not available right now.
                </EmptyStage>
              ) : (
                <SeriesSurface read={read} series={[jobsLine]} cadence="quarterly" format={fmtJobsThousands}>
                  <TimeChart
                    label="Manufacturing workforce jobs"
                    series={[jobsLine]}
                    cadence="quarterly"
                    kind="line"
                    showTable={false}
                    format={(v) => fmtJobsThousands(v)}
                    rules={[{ id: "year", t: y, label: String(y), active: true }]}
                  />
                </SeriesSurface>
              )}
            </section>

            <section className={s.panel}>
              <h3 className={t.stageTitle}>
                Output – production index, {baseText(outputBase)} – {spanOf(outputSeries.points)}
              </h3>
              {!outputReady || outputSeries.points.length === 0 ? (
                <EmptyStage label="Output index unavailable">
                  Manufacturing output is not available right now.
                </EmptyStage>
              ) : (
                <SeriesSurface read={read} series={[outputSeries]} cadence="monthly" format={fmtIndex}>
                  <TimeChart
                    label="Manufacturing output index"
                    series={[outputSeries]}
                    cadence="monthly"
                    kind="line"
                    showTable={false}
                    format={(v) => fmtIndex(v)}
                    rules={[{ id: "year", t: y, label: String(y), active: true }]}
                  />
                </SeriesSurface>
              )}
            </section>
          </div>
        )}
      </Stage>
    </>
  );
}
