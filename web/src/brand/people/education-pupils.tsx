/**
 * Education › Pupils: headcount by phase, or free school meal eligibility %.
 *
 * Honesty: Total headcount includes independent schools; FSM eligibility does not.
 * England only.
 */

import { TimeChart } from "../instrument/TimeChart";
import { FigureRecord, explorerClasses as t, formatSource } from "../template";
import { Term } from "../term";
import s from "../energy/generation.module.css";
import { PEOPLE_SOURCE, peopleSource } from "./citations";
import {
  FSM_CHART_PHASES,
  HEADCOUNT_CHART_PHASES,
  academicLabel,
  fmtAxisCount,
  fmtAxisPct,
  fmtPct,
  fmtPupilsCompact,
  latestOf,
  phaseSeries,
  spanLabel,
  type PupilsMeasure,
} from "./education-model";
import { NothingToDraw, gateRows, noPoints, type LoadedRows, type StageParts } from "./education-shared";
import { peopleTerms } from "./terms";

export function pupilsStage({
  measure,
  headcount,
  fsm,
}: {
  measure: PupilsMeasure;
  headcount: LoadedRows;
  fsm: LoadedRows;
}): StageParts {
  const data = measure === "headcount" ? headcount : fsm;
  const series = phaseSeries(
    data.rows,
    measure === "headcount" ? HEADCOUNT_CHART_PHASES : FSM_CHART_PHASES,
  );
  const total = series.find((s) => s.id === "Total");
  const latest = latestOf(total);
  const primary = latestOf(series.find((s) => s.id === "State-funded primary"));
  const secondary = latestOf(series.find((s) => s.id === "State-funded secondary"));
  const span = spanLabel(data.rows);
  const fmt = measure === "headcount" ? fmtPupilsCompact : fmtPct;
  const axis = measure === "headcount" ? fmtAxisCount : fmtAxisPct;

  const figures =
    measure === "headcount"
      ? [
          {
            label: "All pupils",
            value: latest ? fmtPupilsCompact(latest.v) : "—",
            note: latest ? academicLabel(latest.t) : "England",
          },
          {
            label: "Primary",
            value: primary ? fmtPupilsCompact(primary.v) : "—",
            note: primary ? academicLabel(primary.t) : "State-funded",
          },
          {
            label: "Secondary",
            value: secondary ? fmtPupilsCompact(secondary.v) : "—",
            note: secondary ? academicLabel(secondary.t) : "State-funded",
          },
        ]
      : [
          {
            label: "Eligible",
            value: latest ? fmtPct(latest.v) : "—",
            note: latest ? academicLabel(latest.t) : "All pupils",
          },
          {
            label: "Primary",
            value: primary ? fmtPct(primary.v) : "—",
            note: primary ? academicLabel(primary.t) : "State-funded",
          },
          {
            label: "Secondary",
            value: secondary ? fmtPct(secondary.v) : "—",
            note: secondary ? academicLabel(secondary.t) : "State-funded",
          },
        ];

  const foot = (
    <FigureRecord
      source={formatSource(
        "DfE",
        measure === "headcount"
          ? "School pupils and their characteristics – pupil headcount"
          : "School pupils and their characteristics – free school meal eligibility",
        "England",
        span,
      )}
      definition={
        measure === "headcount"
          ? "Number of pupils of all ages in schools in England at the January school census, by school type."
          : "Share of pupils known to be eligible for free school meals at the January school census."
      }
      method={[
        "England only — not a United Kingdom total.",
        measure === "headcount"
          ? "The Total includes independent schools. Do not add the phase lines to the Total."
          : "Free school meal eligibility does not include independent schools, so its Total is a different universe from the pupil headcount Total.",
        peopleSource(measure === "headcount" ? PEOPLE_SOURCE.educationPupils : PEOPLE_SOURCE.educationFsm),
      ]}
      terms={peopleTerms("education", measure === "headcount" ? "pupils" : "fsm")}
      dataHref="/data#people-society"
    />
  );

  const gate = gateRows(data, measure === "headcount" ? "Pupil headcount" : "Free school meal eligibility");
  if (gate) return { figures, foot, body: gate };
  if (noPoints(series)) {
    return {
      figures,
      foot,
      body: <NothingToDraw>There are no observations for this measure.</NothingToDraw>,
    };
  }

  return {
    figures,
    foot,
    body: (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            {measure === "headcount" ? (
              <>Pupils by school type – England – headcount</>
            ) : (
              <>
                <Term slug="fsm">Free school meals</Term> – England – % of pupils
              </>
            )}
          </h3>
          <TimeChart
            key={`pupils-${measure}`}
            series={series}
            cadence="annual"
            format={fmt}
            axisFormat={axis}
            periodLabel={academicLabel}
            marks
            label={
              measure === "headcount"
                ? "Pupil headcount by school type, England"
                : "Free school meal eligibility by school type, England"
            }
            showTable={false}
            gapLegend="Years not published"
          />
        </section>
      </div>
    ),
  };
}
