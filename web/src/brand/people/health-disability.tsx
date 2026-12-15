/**
 * Health › Disability: FRS UK prevalence (age, region, impairment types) and Census 2021
 * severity for England and Wales. Impairment shares overlap — never summed.
 */

import { RankBars, TimeChart, type ChartSeries } from "../instrument/TimeChart";
import { FigureRecord, explorerClasses as t, formatSource } from "../template";
import { Term } from "../term";
import s from "../energy/generation.module.css";
import { PEOPLE_SOURCE, peopleSource } from "./citations";
import {
  censusDisabilityAspRanks,
  fmtAxis,
  frsAgeSeries,
  frsImpairmentRanks,
  frsPrevalenceSeries,
  frsRegionRanks,
  latestOf,
  type DeathSex,
  type DisabilityMeasure,
} from "./health-model";
import { NothingToDraw, gateRows, noPoints, type LoadedRows, type StageParts } from "./health-shared";
import { peopleTerms } from "./terms";

const fmtPct = (v: number) => `${v.toFixed(1)}%`;

export function disabilityStage({
  measure,
  sex,
  censusPlace,
  frs,
  census,
}: {
  measure: DisabilityMeasure;
  sex: DeathSex;
  censusPlace: "E92000001" | "W92000004";
  frs: LoadedRows;
  census: LoadedRows;
}): StageParts {
  if (measure === "census") return censusSeverityStage({ censusPlace, census });
  if (measure === "age") return ageStage(frs);
  if (measure === "region") return regionStage(frs);
  if (measure === "impairment") return impairmentStage(frs);
  return prevalenceStage({ sex, data: frs });
}

function prevalenceStage({ sex, data }: { sex: DeathSex; data: LoadedRows }): StageParts {
  const series: ChartSeries[] =
    sex === "all"
      ? [
          ...frsPrevalenceSeries(data.rows, "all"),
          ...frsPrevalenceSeries(data.rows, "female"),
          ...frsPrevalenceSeries(data.rows, "male"),
        ]
      : frsPrevalenceSeries(data.rows, sex);
  const headline = frsPrevalenceSeries(data.rows, sex === "all" ? "all" : sex)[0];
  const latest = latestOf(headline);
  const female = latestOf(frsPrevalenceSeries(data.rows, "female")[0]);
  const male = latestOf(frsPrevalenceSeries(data.rows, "male")[0]);
  const years = series.flatMap((x) => x.points.map((p) => p.t));
  const span = years.length
    ? Math.min(...years) === Math.max(...years)
      ? String(years[0])
      : `${Math.min(...years)} to ${Math.max(...years)}`
    : "";

  const figures = [
    {
      label: sex === "all" ? "All people" : sex === "female" ? "Females" : "Males",
      value: latest ? fmtPct(latest.v) : "—",
      note: latest ? String(latest.t) : "United Kingdom",
    },
    { label: "Females", value: female ? fmtPct(female.v) : "—", note: female ? String(female.t) : "" },
    { label: "Males", value: male ? fmtPct(male.v) : "—", note: male ? String(male.t) : "" },
  ];

  const foot = frsFoot(span, [
    "Share of people classified as disabled under the Equality Act core definition used by the Family Resources Survey. Survey estimates for private households; not age-standardised.",
  ]);
  const gate = gateRows(data, "Disability prevalence");
  if (gate) return { figures, foot, body: gate };
  if (noPoints(series)) {
    return { figures, foot, body: <NothingToDraw>There are no observations for this selection.</NothingToDraw> };
  }
  return {
    figures,
    foot,
    body: (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            <Term slug="frs-disability">Disability prevalence</Term> – United Kingdom – percent
          </h3>
          <TimeChart
            key={`frs-prev-${sex}`}
            series={series}
            cadence="annual"
            format={fmtPct}
            axisFormat={fmtAxis}
            marks
            label="Disability prevalence, Family Resources Survey, United Kingdom"
            showTable={false}
          />
        </section>
      </div>
    ),
  };
}

function ageStage(data: LoadedRows): StageParts {
  const series = frsAgeSeries(data.rows);
  const latest = series.map((x) => ({ label: x.label, p: latestOf(x) }));
  const years = series.flatMap((x) => x.points.map((p) => p.t));
  const span = years.length ? `${Math.min(...years)} to ${Math.max(...years)}` : "";
  const figures = latest.slice(0, 3).map((x) => ({
    label: x.label,
    value: x.p ? fmtPct(x.p.v) : "—",
    note: x.p ? String(x.p.t) : "",
  }));
  const foot = frsFoot(span, ["Prevalence by age group as published in FRS table 4.1. Not age-standardised."]);
  const gate = gateRows(data, "Disability by age");
  if (gate) return { figures, foot, body: gate };
  return {
    figures,
    foot,
    body: (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>Disability prevalence by age group – United Kingdom – percent</h3>
          {noPoints(series) ? (
            <NothingToDraw>No age-group series is available.</NothingToDraw>
          ) : (
            <TimeChart
              key="frs-age"
              series={series}
              cadence="annual"
              format={fmtPct}
              axisFormat={fmtAxis}
              marks
              label="Disability prevalence by age group, Family Resources Survey"
              showTable={false}
            />
          )}
        </section>
      </div>
    ),
  };
}

function regionStage(data: LoadedRows): StageParts {
  const ranks = frsRegionRanks(data.rows);
  const figures = [
    { label: "Highest", value: ranks?.rows[0] ? fmtPct(ranks.rows[0].v) : "—", note: ranks?.rows[0]?.label ?? "" },
    {
      label: "Lowest",
      value: ranks?.rows.length ? fmtPct(ranks.rows[ranks.rows.length - 1]!.v) : "—",
      note: ranks?.rows.length ? ranks.rows[ranks.rows.length - 1]!.label : "",
    },
    { label: "Places", value: ranks ? String(ranks.rows.length) : "—", note: ranks ? String(ranks.year) : "" },
  ];
  const foot = frsFoot(ranks ? String(ranks.year) : "", [
    "Nation and region rates are a single survey year, not a time series. Not age-standardised.",
  ]);
  const gate = gateRows(data, "Disability by region");
  if (gate) return { figures, foot, body: gate };
  return {
    figures,
    foot,
    body: (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            Disability prevalence – nations and regions – {ranks ? String(ranks.year) : "latest"} – percent
          </h3>
          {ranks?.rows.length ? (
            <RankBars
              label={`Disability prevalence by nation and region, Family Resources Survey, ${ranks.year}`}
              rows={ranks.rows}
              format={fmtPct}
            />
          ) : (
            <NothingToDraw>No regional values are available.</NothingToDraw>
          )}
        </section>
      </div>
    ),
  };
}

function impairmentStage(data: LoadedRows): StageParts {
  const ranks = frsImpairmentRanks(data.rows);
  const figures = [
    { label: "Most reported", value: ranks?.rows[0] ? fmtPct(ranks.rows[0].v) : "—", note: ranks?.rows[0]?.label ?? "" },
    {
      label: "Second",
      value: ranks?.rows[1] ? fmtPct(ranks.rows[1].v) : "—",
      note: ranks?.rows[1]?.label ?? "",
    },
    { label: "Types shown", value: ranks ? String(ranks.rows.length) : "—", note: "Among disabled people" },
  ];
  const foot = frsFoot(ranks ? String(ranks.year) : "", [
    "Share of disabled people reporting each impairment type (FRS tables 4.5b). Types overlap — people can report more than one, so the bars must not be added up.",
  ]);
  const gate = gateRows(data, "Impairment types");
  if (gate) return { figures, foot, body: gate };
  return {
    figures,
    foot,
    body: (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            Impairment types among disabled people – {ranks ? String(ranks.year) : "latest"} – percent
          </h3>
          {ranks?.rows.length ? (
            <RankBars
              label={`Impairment types among disabled people, Family Resources Survey, ${ranks.year} (overlapping)`}
              rows={ranks.rows}
              format={fmtPct}
            />
          ) : (
            <NothingToDraw>No impairment-type values are available.</NothingToDraw>
          )}
        </section>
      </div>
    ),
  };
}

function censusSeverityStage({
  censusPlace,
  census,
}: {
  censusPlace: "E92000001" | "W92000004";
  census: LoadedRows;
}): StageParts {
  const placeLabel = censusPlace === "E92000001" ? "England" : "Wales";
  const ranks = censusDisabilityAspRanks(census.rows, censusPlace);
  const figures = (ranks?.rows ?? []).slice(0, 3).map((r) => ({
    label: r.label,
    value: fmtPct(r.v),
    note: "Census Day 2021",
  }));
  while (figures.length < 3) figures.push({ label: "—", value: "—", note: "" });

  const foot = (
    <FigureRecord
      source={formatSource("ONS", "Census 2021 disability (TS038ASP)", placeLabel, "2021")}
      definition="Age-standardised share of usual residents by Equality Act disability category on Census Day 2021."
      method={[
        "England and Wales only. Not the Family Resources Survey — do not plot Census rates against FRS rates.",
        peopleSource(PEOPLE_SOURCE.healthCensusDisability),
      ]}
      terms={peopleTerms("health", "disability-census")}
      dataHref="/data#people-society"
    />
  );
  const gate = gateRows(census, "Census disability");
  if (gate) return { figures, foot, body: gate };
  return {
    figures,
    foot,
    body: (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            <Term slug="disability-equality-act">Census disability</Term> – {placeLabel} – age-standardised percent
          </h3>
          {ranks?.rows.length ? (
            <RankBars
              label={`Census 2021 disability severity, ${placeLabel} (age-standardised %)`}
              rows={ranks.rows}
              format={fmtPct}
            />
          ) : (
            <NothingToDraw>No Census age-standardised percentages are available for this place.</NothingToDraw>
          )}
        </section>
      </div>
    ),
  };
}

function frsFoot(span: string, method: string[]) {
  return (
    <FigureRecord
      source={formatSource("DWP", "Family Resources Survey disability chapter", "United Kingdom", span)}
      definition={method[0]!}
      method={[...method.slice(1), peopleSource(PEOPLE_SOURCE.healthFrsDisability)]}
      terms={peopleTerms("health", "disability")}
      dataHref="/data#people-society"
    />
  );
}
