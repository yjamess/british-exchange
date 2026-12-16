/**
 * Health › Data: one observation table per dataset (Energy and Households Data pattern).
 *
 * Every dataset is read the same way: the rows as published, newest first, with the 95% interval
 * and reliability flag where there is one. A dataset the cloud does not hold shows "Not available",
 * never an empty table. Rows beyond the first thousand wait behind "Show all rows".
 */

import { FigureRecord, explorerClasses as t, formatSource } from "../template";
import { PEOPLE_SOURCE, peopleSource } from "./citations";
import { datasetLines, fmtCount, periodText, type HealthDataset, type HealthDatasetId } from "./health-model";
import { gateRows, type LoadedRows, type StageParts } from "./health-shared";
import { peopleTerms } from "./terms";

/** Rows drawn at first, newest first. A long table is slow to draw, so the rest wait behind "Show all rows". */
const ROW_CAP = 1000;

const INFO: Record<
  HealthDatasetId,
  { name: string; citation: string; note: string; terms: string; publisher?: string; more?: string[] }
> = {
  life_uk: {
    name: "National life tables, United Kingdom (period life expectancy at birth)",
    citation: PEOPLE_SOURCE.healthLifeAtBirth,
    note: "Period life expectancy at birth for the United Kingdom, by sex, for three-year windows. Neighbouring windows share two years. No interval is published with these tables.",
    terms: "data-life",
  },
  life_nations: {
    name: "Period expectation of life by single year of age (UK and constituent countries)",
    citation: PEOPLE_SOURCE.healthLifeNations,
    note: "Period life expectancy at birth and at 65 for the United Kingdom, England, Wales, Scotland and Northern Ireland. Each place is its own series; none is added up from the others.",
    terms: "data-life",
  },
  hle: {
    name: "Healthy life expectancy, UK",
    citation: PEOPLE_SOURCE.healthHle,
    note: "Survey-based healthy life expectancy at birth and at 65, with the published 95% interval. Official statistics in development; the December 2024 method change revised the whole series.",
    terms: "data-hle",
  },
  life_local: {
    name: "Life expectancy for local areas of the UK",
    citation: PEOPLE_SOURCE.healthLocalLe,
    note: "Abridged period life tables for local areas, by sex, for three-year windows. Neighbouring windows share two years. Drawn separately from the national single-year-of-age tables; the two forms differ by about 0.1 year and are never spliced.",
    terms: "data-life-local",
  },
  deaths_rate: {
    name: "Deaths registered in England and Wales (age-standardised rates)",
    citation: PEOPLE_SOURCE.healthDeaths,
    note: "Deaths registered each year per 100,000 people, standardised to the 2013 European Standard Population, for England and Wales, its nations, English regions and local authorities. Cornwall and the Isles of Scilly are published as one area. A flag marks rates ONS considers low in reliability.",
    terms: "data-deaths-rate",
  },
  deaths_count: {
    name: "Deaths registered in England and Wales (counts)",
    citation: PEOPLE_SOURCE.healthDeaths,
    note: "The number of deaths registered each year by area of usual residence. A death counts in the year it was registered, not the year it happened. Cornwall and the Isles of Scilly are published as one area.",
    terms: "data-deaths-count",
  },
  deaths_age: {
    name: "Deaths registered in England and Wales (age-specific rates)",
    citation: PEOPLE_SOURCE.healthDeaths,
    note: "Deaths registered each year per 1,000 people of one age group, for females, males and all people, with the published 95% interval.",
    terms: "data-deaths-age",
  },
  deaths_cause: {
    name: "Deaths by cause, England and Wales",
    citation: PEOPLE_SOURCE.healthDeathsByCause,
    note: "Deaths registered each year by the ONS leading causes (underlying cause of death), as counts and as age-standardised rates per 100,000, with an all-causes row for context. England and Wales are separate; the England and Wales combined rows are counts only and include people who live outside both countries.",
    terms: "data-deaths-cause",
    more: [
      "Suicide and injury or poisoning of undetermined intent covers all ages, so it is not the ONS definition of suicide. No method of death is shown. Samaritans: 116 123, free to call at any time.",
      "COVID-19 here includes one code that the ONS annual deaths tables leave out, so it can differ slightly from them.",
      "Where the publisher marks a rate unreliable, or fewer than 20 deaths stand behind it, no rate is drawn; the count stays visible.",
    ],
  },
  deaths_scotland: {
    name: "Age-standardised death rates, Scotland",
    citation: PEOPLE_SOURCE.healthDeathsScotland,
    publisher: "NRS",
    note: "NRS age-standardised death rates for Scotland, NHS boards and council areas. Scotland is never added to England and Wales totals on this page.",
    terms: "data-deaths-scotland",
  },
  deaths_ni: {
    name: "Deaths registered, Northern Ireland",
    citation: PEOPLE_SOURCE.healthDeathsNi,
    publisher: "NISRA",
    note: "NISRA Registrar General deaths for Northern Ireland and local government districts. Age-standardised rates are shown where published. Northern Ireland is never added to Great Britain totals on this page.",
    terms: "data-deaths-ni",
  },
  avoidable: {
    name: "Socioeconomic inequalities in avoidable mortality, England and Wales",
    citation: PEOPLE_SOURCE.healthAvoidable,
    note: "Age-standardised rates and death counts for avoidable, preventable and treatable mortality by deprivation group, ages 0–74, plus the published slope index in rate units. England and Wales measure deprivation differently and are kept separate; neither is a UK figure. The grouping is the ONS list of causes, not a judgement on any one death.",
    terms: "data-avoidable",
    more: [
      "The slope index here is in deaths per 100,000, not years of life expectancy.",
      "Tenths and fifths are both published and are never added together. Some cause rows are marked low reliability.",
    ],
  },
  census_health: {
    name: "Census 2021 general health, England and Wales",
    citation: PEOPLE_SOURCE.healthCensusGeneral,
    note: "Usual residents on Census Day 2021 by self-reported general health. Counts, and age-standardised percentages used to compare places. England and Wales only — not the UK. Counts and age-standardised percentages are never plotted against each other.",
    terms: "data-census-health",
  },
  census_disability: {
    name: "Census 2021 disability, England and Wales",
    citation: PEOPLE_SOURCE.healthCensusDisability,
    note: "Usual residents on Census Day 2021 by disability under the Equality Act two-stage question. Counts (including the published disabled and not-disabled totals), and age-standardised percentages for limited a lot, limited a little, and not disabled. No age-standardised disabled percentage is derived here.",
    terms: "data-census-disability",
    more: [
      "Scotland and Northern Ireland used a different question, so their disability rates are not comparable with these rows.",
    ],
  },
  qof: {
    name: "Quality and Outcomes Framework disease prevalence, England",
    citation: PEOPLE_SOURCE.healthQof,
    publisher: "NHS England",
    note: "Recorded prevalence from clinical registers in participating English GP practices: patients on the register divided by the published list size. England and seven NHS regions for 2018–19 to 2025–26.",
    terms: "data-qof",
    more: [
      "Recorded prevalence is not true prevalence: people undiagnosed or not on a register are missing. Never sum conditions across registers (people have comorbidities).",
      "Some registers use age-specific denominators (for example asthma 6+, diabetes 17+, osteoporosis 50+). The Age denominator column names the one published for that condition.",
    ],
  },
  frs_disability: {
    name: "Disability prevalence, Family Resources Survey, United Kingdom",
    citation: PEOPLE_SOURCE.healthFrsDisability,
    publisher: "DWP",
    note: "Share and number of people classified as disabled under the Equality Act core definition used by the Family Resources Survey. Survey estimates for private households; not age-standardised. United Kingdom scope as published. Includes age, region and overlapping impairment-type shares.",
    terms: "data-frs-disability",
    more: [
      "A different measure from Census 2021 disability; the two are never compared on one chart.",
      "Region figures are a single year, not a time series. 2020/21 has a reduced sample.",
      "People can report more than one impairment type, so the shares are never added up.",
    ],
  },
  suicides: {
    name: "Suicides in England and Wales (registrations)",
    citation: PEOPLE_SOURCE.healthSuicides,
    note: "Deaths registered as suicide under the ONS National Statistics definition: intentional self-harm at ages 10 and over, plus injury or poisoning of undetermined intent at ages 15 and over. Counts and age-standardised rates. Method and place of death are not shown.",
    terms: "data-suicides",
    more: [
      "England and Wales only; Scotland and Northern Ireland publish their own figures. The combined England and Wales rows include non-residents.",
      "Suicide is not a measure of overall mental health. Samaritans: 116 123, free to call at any time.",
      "The deaths-by-cause group for suicide and undetermined intent uses a different, all-ages definition.",
    ],
  },
  apms_cmhc: {
    name: "Adult Psychiatric Morbidity Survey, common mental health conditions, England",
    citation: PEOPLE_SOURCE.healthApms,
    publisher: "NHS England",
    note: "Past-week prevalence of common mental health conditions among adults in England from the Adult Psychiatric Morbidity Survey 2023/4.",
    terms: "data-apms",
    more: [
      "One person can have more than one condition, so the named conditions are never added up. Any common condition gives the overall share.",
      "A survey of adults in England, not GP records.",
    ],
  },
};

export function dataStage({
  set,
  data,
  titleId,
  showAll,
  onShowAll,
}: {
  set: HealthDataset;
  data: LoadedRows;
  titleId: string;
  /** True once the reader has asked for every row. */
  showAll: boolean;
  onShowAll: () => void;
}): StageParts {
  const info = INFO[set.id];
  const lines = datasetLines(set, data.rows);
  // First and latest period as the publisher gave them: a three-year window reads "2022–24", not "2024".
  const dated = [...data.rows].sort((a, b) => a.period_end.localeCompare(b.period_end));
  const first = dated[0] ? periodText(dated[0]) : "";
  const latest = dated.length ? periodText(dated[dated.length - 1]!) : "";

  const figures = [
    { label: "Rows", value: lines.length ? fmtCount(lines.length) : "—", note: set.basis },
    { label: "Latest period", value: latest || "—", note: set.geography },
    { label: "First period", value: first || "—", note: set.geography },
  ];

  const foot = (
    <FigureRecord
      source={formatSource(
        info.publisher ?? "ONS",
        info.name,
        set.geography,
        first && latest ? (first === latest ? first : `${first} to ${latest}`) : "",
      )}
      definition={`${info.note} Every row is as published, newest first; nothing is smoothed, summed or filled in, and a dash means no value was published.`}
      method={[...(info.more ?? []), peopleSource(info.citation)]}
      terms={peopleTerms("health", info.terms)}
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
          {lines.length > shown.length ? ` – newest ${fmtCount(shown.length)} of ${fmtCount(lines.length)} rows` : ""}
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
            Show all {fmtCount(lines.length)} rows
          </button>
        ) : null}
      </div>
    );
  return { figures, foot, body };
}
