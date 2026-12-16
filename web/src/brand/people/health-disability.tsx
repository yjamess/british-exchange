/**
 * Health › Disability: FRS UK prevalence (age, region, impairment types) and Census 2021
 * severity for England and Wales. Impairment shares overlap — never summed.
 */

import { RankBars, TimeChart, type ChartSeries } from "../instrument/TimeChart";
import { LabelledColumns } from "../instrument/LabelledColumns";
import { RegionMap, UK_REGION_SHAPES } from "../map";
import { FigureRecord, explorerClasses as t, formatSource } from "../template";
import { Term } from "../term";
import s from "../energy/generation.module.css";
import {
  censusDisabilityAspRanks,
  fmtAxis,
  frsAgeSeries,
  frsImpairmentRanks,
  frsPrevalenceSeries,
  frsRegionRanks,
  fyLabel,
  fySpan,
  latestOf,
  type DeathSex,
  type DisabilityMeasure,
} from "./health-model";
import { NothingToDraw, gateRows, noPoints, type LoadedRows, type StageParts } from "./health-shared";
import { peopleTerms } from "./terms";

const fmtPct = (v: number) => `${v.toFixed(1)}%`;
/** The survey publishes whole percentages; keep a decimal only when one is published. */
const fmtWhole = (v: number) => (Number.isInteger(v) ? `${v}%` : fmtPct(v));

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
  const everyone = latestOf(frsPrevalenceSeries(data.rows, "all")[0]);
  const female = latestOf(frsPrevalenceSeries(data.rows, "female")[0]);
  const male = latestOf(frsPrevalenceSeries(data.rows, "male")[0]);
  const years = series.flatMap((x) => x.points.map((p) => p.t));
  const span = fySpan(years);

  const figures = [
    { label: "All people", value: everyone ? fmtWhole(everyone.v) : "—", note: everyone ? fyLabel(everyone.t) : "" },
    { label: "Females", value: female ? fmtWhole(female.v) : "—", note: female ? fyLabel(female.t) : "" },
    { label: "Males", value: male ? fmtWhole(male.v) : "—", note: male ? fyLabel(male.t) : "" },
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
            format={fmtWhole}
            periodLabel={fyLabel}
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
  const span = fySpan(years);
  const figures = latest.slice(0, 3).map((x) => ({
    label: x.label,
    value: x.p ? fmtWhole(x.p.v) : "—",
    note: x.p ? fyLabel(x.p.t) : "",
  }));
  const foot = frsFoot(span, ["Share of people in each age group who are disabled. Not age-standardised."]);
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
              format={fmtWhole}
              periodLabel={fyLabel}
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

const MAP_CODES = new Set(UK_REGION_SHAPES.map((sh) => sh.code));

function regionStage(data: LoadedRows): StageParts {
  const ranks = frsRegionRanks(data.rows);
  // The map shows the twelve regions and nations; the UK total is a figure card, not a shape.
  const places = (ranks?.rows ?? []).filter((r) => MAP_CODES.has(r.id));
  const uk = ranks?.rows.find((r) => r.id === "K02000001");
  const top = places[0];
  const bottom = places.at(-1);
  const year = ranks ? fyLabel(ranks.year) : "";
  const figures = [
    { label: "United Kingdom", value: uk ? fmtWhole(uk.v) : "—", note: year },
    { label: "Highest", value: top ? fmtWhole(top.v) : "—", note: top?.label ?? "" },
    { label: "Lowest", value: bottom ? fmtWhole(bottom.v) : "—", note: bottom?.label ?? "" },
  ];
  const foot = frsFoot(year, [
    "Nation and region rates are a single survey year, not a time series. Not age-standardised.",
  ]);
  const gate = gateRows(data, "Disability by region");
  if (gate) return { figures, foot, body: gate };
  return {
    figures,
    foot,
    body: (
      <div className={s.stack}>
        <div className={`${s.atlasLayout} ${s.atlasLayoutMapOnly}`}>
          <div className={s.atlasMap}>
            <h3 className={t.stageTitle}>Disability prevalence – {year || "latest"} – %</h3>
            {places.length ? (
              <RegionMap
                size="wide"
                shapes={UK_REGION_SHAPES}
                data={places.map((r) => ({ code: r.id, value: r.v, display: fmtWhole(r.v) }))}
                selected={null}
                onSelect={() => {}}
                label={`Disability prevalence by UK region and nation, ${year}`}
                legendFormat={(v) => `${Math.round(v)}%`}
                labelSide={{ E12000008: "right" }}
                legendUnit="Disabled people – %"
                values
                still
              />
            ) : (
              <NothingToDraw>No regional values are available.</NothingToDraw>
            )}
          </div>
        </div>
      </div>
    ),
  };
}

function impairmentStage(data: LoadedRows): StageParts {
  const ranks = frsImpairmentRanks(data.rows);
  const figures = [
    { label: "Most reported", value: ranks?.rows[0] ? fmtWhole(ranks.rows[0].v) : "—", note: ranks?.rows[0]?.label ?? "" },
    {
      label: "Second",
      value: ranks?.rows[1] ? fmtWhole(ranks.rows[1].v) : "—",
      note: ranks?.rows[1]?.label ?? "",
    },
    { label: "Types shown", value: ranks ? String(ranks.rows.length) : "—", note: "Among disabled people" },
  ];
  const foot = frsFoot(ranks ? fyLabel(ranks.year) : "", [
    "Share of disabled people reporting each impairment type. People can report more than one, so the bars are never added up.",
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
            Impairment types among disabled people – {ranks ? fyLabel(ranks.year) : "latest"} – percent
          </h3>
          {ranks?.rows.length ? (
            <RankBars
              label={`Impairment types among disabled people, Family Resources Survey, ${fyLabel(ranks.year)} (overlapping)`}
              rows={ranks.rows}
              format={fmtWhole}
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
  // Distinct placeholder labels: the strip keys its cards by label.
  for (const label of ["Limited a lot", "Limited a little", "Not disabled"].slice(figures.length)) {
    figures.push({ label, value: "—", note: "" });
  }

  const foot = (
    <FigureRecord
      source={formatSource("ONS", "Census 2021 disability, age-standardised", placeLabel, "2021")}
      definition="Age-standardised share of usual residents by Equality Act disability category on Census Day 2021."
      method={[
        "England and Wales only. A different measure from the Family Resources Survey, so the two are never compared on one chart.",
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
            <Term slug="disability-equality-act">Census disability</Term> – age-standardised percent
          </h3>
          {ranks?.rows.length ? (
            <LabelledColumns
              columns={ranks.rows.map((r) => ({ id: r.id, label: r.label, v: r.v, head: r.label }))}
              format={fmtPct}
              label={`Census 2021 disability severity, ${placeLabel} (age-standardised %)`}
              readoutLabel="Age-standardised share"
              height={200}
            />
          ) : (
            <NothingToDraw>No figures for this place.</NothingToDraw>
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
      method={method.slice(1)}
      terms={peopleTerms("health", "disability")}
      dataHref="/data#people-society"
    />
  );
}
