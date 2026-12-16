/**
 * Education › Attendance: overall absence (% of sessions) and persistent absence
 * (% of enrolments). Coverage is autumn and spring terms, not the full academic year.
 * 2019/20 is a published gap.
 */

import { TimeChart } from "../instrument/TimeChart";
import { FigureRecord, explorerClasses as t, formatSource } from "../template";
import { Term } from "../term";
import s from "../energy/generation.module.css";
import { PEOPLE_SOURCE, peopleSource } from "./citations";
import {
  ABSENCE_PHASES,
  academicLabel,
  fmtAxisPct,
  fmtPct,
  latestOf,
  phaseSeries,
  spanLabel,
  type AbsenceMeasure,
} from "./education-model";
import { NothingToDraw, gateRows, noPoints, type LoadedRows, type StageParts } from "./education-shared";
import { peopleTerms } from "./terms";

export function attendanceStage({
  measure,
  overall,
  persistent,
}: {
  measure: AbsenceMeasure;
  overall: LoadedRows;
  persistent: LoadedRows;
}): StageParts {
  const data = measure === "overall" ? overall : persistent;
  const series = phaseSeries(data.rows, ABSENCE_PHASES);
  const total = latestOf(series.find((s) => s.id === "Total"));
  const primary = latestOf(series.find((s) => s.id === "State-funded primary"));
  const secondary = latestOf(series.find((s) => s.id === "State-funded secondary"));
  const span = spanLabel(data.rows);

  const figures = [
    {
      label: measure === "overall" ? "Overall" : "Persistent",
      value: total ? fmtPct(total.v) : "—",
      note: total ? academicLabel(total.t) : "England",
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
        measure === "overall"
          ? "Pupil absence in schools in England – overall absence rate"
          : "Pupil absence in schools in England – persistent absence",
        "England",
        span,
      )}
      definition={
        measure === "overall"
          ? "Sessions missed as a share of sessions possible, in state-funded schools in England."
          : "Enrolments missing 10% or more of possible sessions, as a share of enrolments."
      }
      method={[
        "Coverage is the autumn and spring terms combined — not the full academic year.",
        "2019/20 is not published for these rates and appears as a gap.",
        "An absence rate is not an exclusion rate, and an enrolment is not the same as a pupil headcount.",
        "England only — not a United Kingdom total.",
        peopleSource(measure === "overall" ? PEOPLE_SOURCE.educationAbsence : PEOPLE_SOURCE.educationPersistent),
      ]}
      terms={peopleTerms("education", measure === "overall" ? "attendance" : "persistent")}
      dataHref="/data#people-society"
    />
  );

  const gate = gateRows(data, measure === "overall" ? "Overall absence" : "Persistent absence");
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
            {measure === "overall" ? (
              <>Overall absence – England – % of sessions</>
            ) : (
              <>
                <Term slug="persistent-absence">Persistent absence</Term> – England – % of enrolments
              </>
            )}
          </h3>
          <TimeChart
            key={`attendance-${measure}`}
            series={series}
            cadence="annual"
            format={fmtPct}
            axisFormat={fmtAxisPct}
            periodLabel={academicLabel}
            marks
            label={
              measure === "overall"
                ? "Overall pupil absence by phase, England"
                : "Persistent pupil absence by phase, England"
            }
            showTable={false}
            gapLegend="Years not published"
          />
        </section>
      </div>
    ),
  };
}
