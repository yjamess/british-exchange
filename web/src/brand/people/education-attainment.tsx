/**
 * Education › Attainment: KS2 RWM expected %, GCSE grade 4+ English & maths, Attainment 8.
 * Progress 8 is omitted (unsupported for current years). Provisional KS4 is dotted.
 * Cancelled assessment years are gaps.
 */

import { TimeChart } from "../instrument/TimeChart";
import { FigureRecord, explorerClasses as t, formatSource } from "../template";
import { Term } from "../term";
import s from "../energy/generation.module.css";
import { PEOPLE_SOURCE, peopleSource } from "./citations";
import {
  academicLabel,
  attainmentSeries,
  fmtA8,
  fmtAxisPct,
  fmtPct,
  latestOf,
  spanLabel,
  type AttainmentMeasure,
} from "./education-model";
import { NothingToDraw, gateRows, noPoints, type LoadedRows, type StageParts } from "./education-shared";
import { peopleTerms } from "./terms";

const META: Record<
  AttainmentMeasure,
  { title: string; unit: string; source: string; citation: string; terms: string; definition: string; format: (v: number) => string }
> = {
  ks2: {
    title: "Key stage 2 expected standard",
    unit: "% of pupils",
    source: "Key stage 2 attainment – expected standard in reading, writing and maths",
    citation: PEOPLE_SOURCE.educationKs2,
    terms: "attainment-ks2",
    definition:
      "Share of pupils reaching the expected standard in reading, writing and maths combined at the end of primary school in England.",
    format: fmtPct,
  },
  gcse: {
    title: "GCSE grade 4+ English and maths",
    unit: "% of pupils",
    source: "Key stage 4 performance – grade 4 or above in English and maths",
    citation: PEOPLE_SOURCE.educationGcse,
    terms: "attainment-gcse",
    definition:
      "Share of pupils at the end of key stage 4 achieving grade 4 or above in both English and maths, in state-funded schools in England.",
    format: fmtPct,
  },
  a8: {
    title: "Attainment 8",
    unit: "average points",
    source: "Key stage 4 performance – Attainment 8",
    citation: PEOPLE_SOURCE.educationA8,
    terms: "attainment-a8",
    definition:
      "Average Attainment 8 score for pupils at the end of key stage 4 in state-funded schools in England. Progress 8 is not shown: DfE cannot calculate it for recent years.",
    format: fmtA8,
  },
};

export function attainmentStage({
  measure,
  ks2,
  gcse,
  a8,
}: {
  measure: AttainmentMeasure;
  ks2: LoadedRows;
  gcse: LoadedRows;
  a8: LoadedRows;
}): StageParts {
  const meta = META[measure];
  const data = measure === "ks2" ? ks2 : measure === "gcse" ? gcse : a8;
  const series = attainmentSeries(data.rows);
  const latest = latestOf(series[0]);
  const span = spanLabel(data.rows);
  const first = series[0]?.points[0];

  const figures = [
    {
      label: measure === "a8" ? "Attainment 8" : "Latest",
      value: latest ? meta.format(latest.v) : "—",
      note: latest
        ? `${academicLabel(latest.t)}${latest.provisional ? " – provisional" : ""}`
        : "England",
    },
    {
      label: "First year",
      value: first ? meta.format(first.v) : "—",
      note: first ? academicLabel(first.t) : "",
    },
    {
      label: "Geography",
      value: "England",
      note: "State-funded",
    },
  ];

  const foot = (
    <FigureRecord
      source={formatSource("DfE", meta.source, "England", span)}
      definition={meta.definition}
      method={[
        "England only — not a United Kingdom total.",
        measure === "ks2"
          ? "Years when assessments were cancelled have no published value and appear as gaps."
          : "2025/26 is provisional and is drawn dotted. Centre- or teacher-assessed years stay on the line but are not fully comparable with exam years.",
        "Progress 8 is not shown: DfE cannot calculate it for 2024/25 or 2025/26.",
        peopleSource(meta.citation),
      ]}
      terms={peopleTerms("education", meta.terms)}
      dataHref="/data#people-society"
    />
  );

  const gate = gateRows(data, meta.title);
  if (gate) return { figures, foot, body: gate };
  if (noPoints(series)) {
    return {
      figures,
      foot,
      body: <NothingToDraw>There are no observations for this measure.</NothingToDraw>,
    };
  }

  const title =
    measure === "ks2" ? (
      <>
        <Term slug="key-stage-2">Key stage 2</Term> expected standard – reading, writing and maths – %
      </>
    ) : measure === "gcse" ? (
      <>GCSE grade 4+ English and maths – %</>
    ) : (
      <>
        <Term slug="attainment-8">Attainment 8</Term> – average points
      </>
    );

  return {
    figures,
    foot,
    body: (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>{title}</h3>
          <TimeChart
            key={`attainment-${measure}`}
            series={series}
            cadence="annual"
            format={meta.format}
            axisFormat={measure === "a8" ? fmtA8 : fmtAxisPct}
            periodLabel={academicLabel}
            marks
            label={`${meta.title}, England`}
            showTable={false}
            gapLegend="Years not published"
          />
        </section>
      </div>
    ),
  };
}
