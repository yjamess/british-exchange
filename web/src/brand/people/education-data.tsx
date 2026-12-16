/**
 * Education › Data: one observation table per Wave A series.
 */

import { FigureRecord, explorerClasses as t, formatSource } from "../template";
import { PEOPLE_SOURCE, peopleSource } from "./citations";
import {
  datasetLines,
  fmtPupils,
  spanLabel,
  type EducationDataset,
} from "./education-model";
import { gateRows, type LoadedRows, type StageParts } from "./education-shared";
import { peopleTerms } from "./terms";

const ROW_CAP = 1000;

const INFO: Record<
  EducationDataset["id"],
  { citation: string; note: string; terms: string; more?: string[] }
> = {
  pupils: {
    citation: PEOPLE_SOURCE.educationPupils,
    note: "January school census headcount by school type. The Total includes independent schools.",
    terms: "data-pupils",
  },
  fsm: {
    citation: PEOPLE_SOURCE.educationFsm,
    note: "Share of pupils eligible for free school meals. Independent schools are not in this series, so its Total differs from the pupil headcount Total.",
    terms: "data-fsm",
  },
  absence: {
    citation: PEOPLE_SOURCE.educationAbsence,
    note: "Overall absence as a share of sessions possible. Autumn and spring terms combined; 2019/20 is not published.",
    terms: "data-absence",
    more: ["An enrolment-based persistent absence rate is a separate series."],
  },
  persistent: {
    citation: PEOPLE_SOURCE.educationPersistent,
    note: "Enrolments missing 10% or more of possible sessions. Autumn and spring terms combined; 2019/20 is not published.",
    terms: "data-persistent",
  },
  ks2: {
    citation: PEOPLE_SOURCE.educationKs2,
    note: "Share reaching the expected standard in reading, writing and maths combined. Cancelled assessment years have no value.",
    terms: "data-ks2",
  },
  gcse: {
    citation: PEOPLE_SOURCE.educationGcse,
    note: "Share achieving grade 4 or above in English and maths at the end of key stage 4. Latest year may be provisional.",
    terms: "data-gcse",
    more: ["Progress 8 is not stored: DfE cannot calculate it for recent years."],
  },
  a8: {
    citation: PEOPLE_SOURCE.educationA8,
    note: "Average Attainment 8 score at the end of key stage 4. Latest year may be provisional.",
    terms: "data-a8",
  },
  destinations: {
    citation: PEOPLE_SOURCE.educationDestinations,
    note: "Sustained education, employment and apprenticeship destinations for key stage 4 leavers. Latest cohort is provisional.",
    terms: "data-destinations",
    more: ["Linked official cohort only — not a stitch of separate headcounts."],
  },
};

export function educationDataStage({
  set,
  data,
  titleId,
  showAll,
  onShowAll,
}: {
  set: EducationDataset;
  data: LoadedRows;
  titleId: string;
  showAll: boolean;
  onShowAll: () => void;
}): StageParts {
  const info = INFO[set.id];
  const lines = datasetLines(set, data.rows);
  const span = spanLabel(data.rows);
  const years = [...new Set(data.rows.map((r) => r.period_start.slice(0, 4)))].sort();

  const figures = [
    { label: "Rows", value: lines.length ? fmtPupils(lines.length) : "—", note: set.basis },
    { label: "Latest year", value: years.length ? `${years[years.length - 1]}/${String(Number(years[years.length - 1]) + 1).slice(-2)}` : "—", note: set.geography },
    { label: "First year", value: years.length ? `${years[0]}/${String(Number(years[0]) + 1).slice(-2)}` : "—", note: set.geography },
  ];

  const foot = (
    <FigureRecord
      source={formatSource("DfE", set.label, set.geography, span)}
      definition="Every observation in the series as published, newest first. Nothing is smoothed, summed or filled in."
      method={[
        info.note,
        ...(info.more ?? []),
        "A blank means the publisher gave no value; it is never read as zero.",
        "England only — not a United Kingdom total.",
        peopleSource(info.citation),
      ]}
      terms={peopleTerms("education", info.terms)}
      dataHref="/data#people-society"
    />
  );

  const gate = gateRows(data, set.label);
  const shown = showAll ? lines : lines.slice(0, ROW_CAP);
  const body =
    gate ??
    (
      <div className={t.tableGroup}>
        <p className={t.stageTitle} id={titleId}>
          {set.label} – {set.geography} – {set.basis}
          {lines.length > shown.length
            ? ` – newest ${fmtPupils(shown.length)} of ${fmtPupils(lines.length)} rows`
            : ""}
        </p>
        <div className={t.tableWrap}>
          <table className={t.table} aria-labelledby={titleId}>
            <thead>
              <tr>
                {set.heads.map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((line) => (
                <tr key={line.key}>
                  {line.cells.map((cell, i) =>
                    i === 0 ? (
                      <th key={i} scope="row">
                        {cell}
                      </th>
                    ) : (
                      <td key={i}>{cell}</td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {lines.length > shown.length ? (
          <button type="button" className={t.textButton} onClick={onShowAll}>
            Show all {fmtPupils(lines.length)} rows
          </button>
        ) : null}
      </div>
    );

  return { figures, foot, body };
}
