/**
 * Education › Destinations: sustained destination rates after key stage 4.
 * Linked official cohort only. Latest leaver year is provisional.
 */

import { TimeChart } from "../instrument/TimeChart";
import { FigureRecord, explorerClasses as t, formatSource } from "../template";
import { Term } from "../term";
import s from "../energy/generation.module.css";
import { PEOPLE_SOURCE, peopleSource } from "./citations";
import {
  academicLabel,
  destinationSeries,
  filterSeries,
  fmtAxisPct,
  fmtPct,
  latestOf,
  latestValued,
  spanLabel,
  type DestinationShow,
} from "./education-model";
import { NothingToDraw, gateRows, noPoints, type LoadedRows, type StageParts } from "./education-shared";
import { peopleTerms } from "./terms";

export function destinationsStage({
  show,
  data,
}: {
  show: DestinationShow;
  data: LoadedRows;
}): StageParts {
  const series = destinationSeries(data.rows, show);
  const overall = latestOf(
    destinationSeries(data.rows, "overall")[0],
  );
  const education = latestValued(filterSeries(data.rows, "sustained_education"));
  const employment = latestValued(filterSeries(data.rows, "sustained_employment"));
  const span = spanLabel(data.rows);

  const figures = [
    {
      label: "Sustained",
      value: overall ? fmtPct(overall.v) : "—",
      note: overall
        ? `${academicLabel(overall.t)} leavers${overall.provisional ? " – provisional" : ""}`
        : "England",
    },
    {
      label: "Education",
      value: education?.value != null ? fmtPct(education.value) : "—",
      note: education ? academicLabel(Number(education.period_start.slice(0, 4))) : "Route",
    },
    {
      label: "Employment",
      value: employment?.value != null ? fmtPct(employment.value) : "—",
      note: employment ? academicLabel(Number(employment.period_start.slice(0, 4))) : "Route",
    },
  ];

  const foot = (
    <FigureRecord
      source={formatSource(
        "DfE",
        "Key stage 4 destination measures – sustained destinations",
        "England",
        span,
      )}
      definition="Share of pupils who left key stage 4 and were in a sustained education, employment or apprenticeship destination in the following academic year."
      method={[
        "Linked official cohort only — destinations are not built by matching separate headcounts.",
        "The latest leaver year is provisional and is drawn dotted.",
        "Route shares are published components; they are not added up on this page into a new total.",
        "England, state-funded mainstream schools — not a United Kingdom total.",
        peopleSource(PEOPLE_SOURCE.educationDestinations),
      ]}
      terms={peopleTerms("education", "destinations")}
      dataHref="/data#people-society"
    />
  );

  const gate = gateRows(data, "Sustained destinations");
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
            <Term slug="sustained-destination">Sustained destinations</Term> after key stage 4 – %
          </h3>
          <TimeChart
            key={`destinations-${show}`}
            series={series}
            cadence="annual"
            format={fmtPct}
            axisFormat={fmtAxisPct}
            periodLabel={academicLabel}
            marks
            label="Key stage 4 sustained destinations, England"
            showTable={false}
            gapLegend="Years not published"
          />
        </section>
      </div>
    ),
  };
}
