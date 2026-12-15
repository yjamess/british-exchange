/**
 * Health › Deaths: age-standardised death rates, registered deaths by region and age-group
 * death rates from ONS Series DR (England and Wales), over time.
 *
 * Registrations, not occurrences. National all-cause death totals are not drawn: People ›
 * Population holds total deaths on a mid-year basis, and the two bases never share a chart.
 */

import { TimeChart, type ChartSeries, type InspectRow } from "../instrument/TimeChart";
import { shortLabels } from "../instrument/labels";
import { ToneGrid } from "../instrument/ToneGrid";
import { FigureRecord, explorerClasses as t, formatSource } from "../template";
import { Term } from "../term";
import s from "../energy/generation.module.css";
import {
  ageRateGrid,
  ASMR,
  DEATH_NATIONS,
  deathLimits,
  fmtPer1000,
  fmtPlain,
  fmtRate,
  latestOf,
  niRateSeries,
  noteField,
  rateSeries,
  scotlandRateSeries,
  sexLabel,
  type AgeReading,
  type DeathMeasure,
  type DeathPlaces,
  type DeathSex,
} from "./health-model";
import { NothingToDraw, gateRows, noPoints, type LoadedRows, type StageParts } from "./health-shared";
import { peopleTerms } from "./terms";

const sexWords = (sex: DeathSex) => sexLabel(sex);
const spanOf = (series: ChartSeries[]) => {
  const ts = series.flatMap((x) => x.points.map((p) => p.t));
  return ts.length ? (Math.min(...ts) === Math.max(...ts) ? String(ts[0]) : `${Math.min(...ts)} to ${Math.max(...ts)}`) : "";
};

export function deathsStage({
  measure,
  places,
  sex,
  ageReading = "rate",
  data,
  scotland,
  northernIreland,
}: {
  measure: Exclude<DeathMeasure, "causes">;
  places: DeathPlaces;
  sex: DeathSex;
  /** Age grid: the published rate, or each age group against its own first year (derived). */
  ageReading?: AgeReading;
  /** Rows for the chosen measure (the canvas asks the API for exactly these). */
  data: LoadedRows;
  /** Wave B: Scotland ASDR (optional; drawn beside E&W, never summed). */
  scotland?: LoadedRows;
  /** Wave B: Northern Ireland ASDR (optional; drawn beside E&W, never summed). */
  northernIreland?: LoadedRows;
}): StageParts {

  // ---- series and figures for the chosen measure ----
  let series: ChartSeries[] = [];
  let figures: { label: string; value: string; note: string }[] = [];
  const dash = "—";

  if (measure === "rate") {
    series = rateSeries(data.rows, sex, places);
    const scot = places === "nations" && scotland ? scotlandRateSeries(scotland.rows, sex) : [];
    const ni = places === "nations" && northernIreland ? niRateSeries(northernIreland.rows, sex) : [];
    if (places === "nations") series = [...series, ...scot, ...ni];
    // The three England and Wales rows are always the headline; regions add highest and lowest.
    const nation = rateSeries(data.rows, sex, "nations");
    const regions = rateSeries(data.rows, sex, "regions");
    const fig = (label: string, x: ChartSeries | undefined, note: string) => {
      const p = latestOf(x);
      return { label, value: p ? fmtRate(p.v) : dash, note: p ? String(p.t) : note };
    };
    if (places === "nations") {
      figures = [
        fig("England and Wales", nation.find((x) => x.id === DEATH_NATIONS[0]!.code), ""),
        fig("Scotland", scot[0], ""),
        fig("Northern Ireland", ni[0], ""),
      ];
    } else {
      const lastYear = Math.max(...regions.map((r) => latestOf(r)?.t ?? 0), 0);
      const atLast = regions
        .map((r) => ({ label: r.label, p: r.points.find((p) => p.t === lastYear) }))
        .filter((r): r is { label: string; p: { t: number; v: number } } => r.p != null)
        .sort((a, b) => b.p.v - a.p.v);
      const hi = atLast[0];
      const lo = atLast.at(-1);
      figures = [
        { label: "Highest region", value: hi ? fmtRate(hi.p.v) : dash, note: hi ? `${hi.label} – ${lastYear}` : "" },
        { label: "Lowest region", value: lo ? fmtRate(lo.p.v) : dash, note: lo ? `${lo.label} – ${lastYear}` : "" },
        fig("England and Wales", nation.find((x) => x.id === DEATH_NATIONS[0]!.code), ""),
      ];
    }
  } else {
    // Three published age groups across a life, newest year, all people.
    const g = ageRateGrid(data.rows, "all");
    const last = g.years.at(-1);
    figures = (["Under 1", "65 to 69", "90 and over"] as const).map((b) => {
      const v = last != null ? g.rate[b]?.[last] : undefined;
      return { label: b === "Under 1" ? "Under 1" : `Ages ${b}`, value: v != null ? fmtPer1000(v) : dash, note: last != null ? String(last) : "" };
    });
  }

  // ---- notes foot ----
  const span = spanOf(series);
  const ukNations = measure === "rate" && places === "nations";
  const geography = measure === "age" ? "England and Wales" : places === "regions" ? "English regions" : ukNations ? "England and Wales, Scotland and Northern Ireland" : "England and Wales";
  const tableNote =
    measure === "rate" && places === "nations"
      ? "Table 1"
      : measure === "age"
        ? "Table 10"
        : "Table 2";
  const source = formatSource(
    ukNations ? "ONS, NRS and NISRA" : "ONS",
    measure === "rate"
      ? ukNations
        ? "Age-standardised death rates (ESP2013), nations side by side"
        : `Deaths registered in England and Wales (${tableNote}), age-standardised rate`
      : "Deaths registered in England and Wales (Table 10), age-specific rate",
    geography,
    span,
  );
  const termKey = measure === "rate" ? "rate" : "age";
  const foot = (
    <FigureRecord
      source={source}
      definition={
        measure === "rate"
          ? "Deaths per 100,000 people, adjusted so places and years with older or younger populations can be compared fairly."
          : "Deaths per 1,000 people in each age group, for all people."
      }
      method={[
        "Deaths are counted in the year they were registered, which can be later than the year they happened.",
        ...(ukNations
          ? ["England and Wales together includes people who lived elsewhere, so it is not England plus Wales. The four nations are not added into a UK total."]
          : []),
        ...(measure === "rate"
          ? ["Rates are revised each year with new population estimates, so older editions can differ."]
          : []),
        ...(measure === "age" && ageReading === "change"
          ? ["Against the first year divides each age group's rate by its own rate in the first year shown. British Exchange works this out."]
          : []),
      ]}
      terms={peopleTerms("health", termKey)}
      dataHref="/data#people-society"
    />
  );

  // ---- body ----
  const gate = gateRows(data, "Deaths registered");
  if (gate) return { figures, foot, body: gate };
  if (measure === "rate" && noPoints(series)) {
    return { figures, foot, body: <NothingToDraw>There are no observations for this selection. Gaps stay visible; the Exchange does not estimate.</NothingToDraw> };
  }

  // The published 95% limits, for the lines that have a handful of series (countries and age groups).
  const inspect = (tt: number): InspectRow[] => {
    if (measure === "rate" && places === "nations") {
      const lim = deathLimits(
        data.rows,
        (r) => noteField(r.notes, "series") === ASMR && noteField(r.notes, "sex") === sex && noteField(r.notes, "table") === "Table_1",
        (r) => r.geography_code,
      );
      return series.flatMap((x) => {
        const l = lim.get(`${x.id}|${tt}`);
        return l ? [{ label: `${x.label} – 95% interval`, value: `${fmtPlain(l[0])} to ${fmtPlain(l[1])}` }] : [];
      });
    }
    return [];
  };

  const title =
    measure === "rate" ? (
      <>
        <Term slug="age-standardised-rate">Age-standardised death rate</Term> – per 100,000
      </>
    ) : (
      "Death rate by age – per 1,000"
    );
  series = shortLabels(series);

  // Age × year grid (all people): every age group at once.
  const grid = measure === "age" ? ageRateGrid(data.rows, "all") : null;
  const gridFirst = grid?.years[0];
  const gridValue = (b: string, y: number): number | null => {
    const v = grid?.rate[b]?.[y];
    if (v == null) return null;
    if (ageReading === "rate") return v;
    const f = gridFirst != null ? grid!.rate[b]?.[gridFirst] : undefined;
    return f ? (v / f) * 100 : null;
  };
  const gridFormat = ageReading === "rate" ? (v: number) => (v < 1 ? v.toFixed(2) : v.toFixed(1)) : (v: number) => `${Math.round(v)}%`;

  return {
    figures,
    foot,
    body: (
      <div className={s.stack}>
        {grid && grid.bands.length && grid.years.length ? (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              {ageReading === "rate" ? "Death rate by age and year – per 1,000" : `Death rate by age and year – against ${gridFirst}`}
            </h3>
            <ToneGrid
              key={`age-grid-${ageReading}`}
              label="Death rate by age group and year, all people"
              rowLabel="Age"
              rows={grid.bands.map((b) => ({ key: b, label: b }))}
              cols={grid.years.map((y) => ({ key: String(y), label: String(y) }))}
              cell={(r, c) => {
                const v = gridValue(grid.bands[r]!, grid.years[c]!);
                return v == null ? null : { v };
              }}
              thresholds={ageReading === "rate" ? [0.2, 0.5, 1, 5, 20, 60] : [80, 88, 95, 100, 105, 112]}
              format={gridFormat}
              printValues={false}
              legendTitle={ageReading === "rate" ? "Deaths per 1,000 people" : `Rate as a share of the ${gridFirst} rate`}
              describe={(r, c, cell) => `${grid.bands[r]} – ${grid.years[c]} – ${cell ? gridFormat(cell.v) : "no figure"}`}
              readout={(r, c, cell) =>
                cell
                  ? {
                      head: `${grid.bands[r]} – ${grid.years[c]}`,
                      rows: [
                        { label: "Deaths per 1,000", value: fmtPer1000(grid.rate[grid.bands[r]!]![grid.years[c]!]!) },
                        ...(ageReading === "change" ? [{ label: `Against ${gridFirst}`, value: gridFormat(cell.v) }] : []),
                      ],
                    }
                  : null
              }
            />
          </section>
        ) : null}
        {measure === "rate" ? (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>{title}</h3>
            <TimeChart
              key={`deaths-${measure}-${places}-${sex}`}
              series={series}
              cadence="annual"
              format={fmtRate}
              axisFormat={fmtPlain}
              inspect={inspect}
              marks
              label={`Age-standardised death rate, ${sexWords(sex)}, over time`}
              showTable={false}
            />
          </section>
        ) : grid && grid.bands.length && grid.years.length ? null : (
          <NothingToDraw>There are no observations for this selection.</NothingToDraw>
        )}
      </div>
    ),
  };
}
