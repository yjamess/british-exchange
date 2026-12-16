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
    name: "Deaths by cause, England and Wales (Nomis NM_161_1)",
    citation: PEOPLE_SOURCE.healthDeathsByCause,
    note: "Deaths registered each year by the ONS leading causes (ICD-10 underlying cause), as counts and as age-standardised rates per 100,000, with an all-causes row for context. England and Wales are separate; the England and Wales combined rows are counts only and include people who live outside both countries. Manifest id: deaths-by-cause-ew.",
    terms: "data-deaths-cause",
    more: [
      "LC41, Suicide and injury/poisoning of undetermined intent, is ICD-10 X60–X84 and Y10–Y34 at all ages combined. It is not the ONS definition of suicide. No method of death is shown. Samaritans: 116 123, free to call at any time.",
      "LC47, COVID-19, is ICD-10 U07.1, U07.2, U10.9 and U12.9. ONS Series DR 2025 Table_4 omits U12.9, so LC47 here can differ from Series DR on that code.",
      "Where the publisher marks a rate unreliable (flag u), or fewer than 20 deaths stand behind it, no rate is drawn; the count stays visible.",
    ],
  },
  dep_england: {
    name: "Healthy life expectancy by national area deprivation, England",
    citation: PEOPLE_SOURCE.healthDeprivation,
    note: "Life expectancy and healthy life expectancy by tenth of the Index of Multiple Deprivation, with the published slope index and range. The index changes over the period; the Index column names the one each row used.",
    terms: "data-gaps",
  },
  dep_wales: {
    name: "Healthy life expectancy by national area deprivation, Wales",
    citation: PEOPLE_SOURCE.healthDeprivation,
    note: "Life expectancy and healthy life expectancy by fifth of the Welsh Index of Multiple Deprivation, with the published slope index and range. The index changes over the period; the Index column names the one each row used.",
    terms: "data-gaps-wales",
  },
  deaths_scotland: {
    name: "Age-standardised death rates, Scotland",
    citation: PEOPLE_SOURCE.healthDeathsScotland,
    publisher: "NRS",
    note: "NRS age-standardised death rates (ESP 2013) for Scotland, NHS boards and council areas. Scotland is never added to England and Wales totals on this page.",
    terms: "data-deaths-scotland",
  },
  deaths_ni: {
    name: "Deaths registered, Northern Ireland",
    citation: PEOPLE_SOURCE.healthDeathsNi,
    publisher: "NISRA",
    note: "NISRA Registrar General deaths for Northern Ireland and local government districts. Age-standardised rates use ESP 2013 where published. Northern Ireland is never added to Great Britain totals on this page.",
    terms: "data-deaths-ni",
  },
  avoidable: {
    name: "Socioeconomic inequalities in avoidable mortality, England and Wales",
    citation: PEOPLE_SOURCE.healthAvoidable,
    note: "Age-standardised rates and death counts for avoidable, preventable and treatable mortality by deprivation group, ages 0–74, plus the published slope index in rate units. England (IMD) and Wales (WIMD) are separate; neither is a UK figure. The classification is the ONS ICD-10 list, not a judgement on any one death.",
    terms: "data-avoidable",
    more: [
      "The slope index here is in deaths per 100,000, not years of life expectancy. It is not the life-expectancy SII on Gaps or in the Fingertips England file.",
      "Deciles and quintiles are both published; do not add them. Cause-group rows can carry a low-reliability flag (u).",
    ],
  },
  sii_england: {
    name: "Slope index of inequality in life expectancy and healthy life expectancy, England (Fingertips)",
    citation: PEOPLE_SOURCE.healthInequalitiesSii,
    publisher: "OHID",
    note: "OHID Fingertips SII for England only. 90825 republishes the ONS England healthy-life-expectancy slope at birth. 92901 and 93190 are within-area LSOA slopes; 92031 is a five-year within-area MSOA healthy-life slope with no England row. Relative index of inequality is not in these files.",
    terms: "data-sii-england",
    more: [
      "Do not plot against ONS hle-by-deprivation-ew unless both source and method are labelled. Index vintages change inside the series.",
    ],
  },
  census_health: {
    name: "Census 2021 general health (TS037 / TS037ASP), England and Wales",
    citation: PEOPLE_SOURCE.healthCensusGeneral,
    note: "Usual residents on Census Day 2021 by self-reported general health. TS037 is the count; TS037ASP is the age-standardised percentage (ESP 2013) used to compare places. England and Wales only — not the UK. Counts and age-standardised percentages are never plotted against each other.",
    terms: "data-census-health",
  },
  census_disability: {
    name: "Census 2021 disability (TS038 / TS038ASP), England and Wales",
    citation: PEOPLE_SOURCE.healthCensusDisability,
    note: "Usual residents on Census Day 2021 by disability under the Equality Act two-stage question. TS038 is the count (including published disabled and not-disabled totals); TS038ASP is the age-standardised percentage for limited a lot, limited a little, and not disabled. No age-standardised disabled percentage is derived here.",
    terms: "data-census-disability",
    more: [
      "Scotland and Northern Ireland used a different question, so their disability rates are not comparable with these rows.",
    ],
  },
  qof: {
    name: "Quality and Outcomes Framework disease prevalence, England",
    citation: PEOPLE_SOURCE.healthQof,
    publisher: "NHS England",
    note: "Recorded prevalence from QOF clinical registers in participating English GP practices: register size divided by the published list-size denominator. England and seven NHS commissioning regions for 2018–19 to 2025–26. Achievement scores and PCA are not stored.",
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
    note: "Share and number of people classified as disabled under the Equality Act core definition used by the Family Resources Survey. Survey estimates for private households; not age-standardised. United Kingdom scope as published. Includes age, region and overlapping impairment-type shares (tables 4.5–4.6).",
    terms: "data-frs-disability",
    more: [
      "Not Census 2021 disability (TS038). Do not plot FRS rates against Census disability rates.",
      "Region figures are a single year, not a time series. 2020/21 has a reduced sample.",
      "Impairment types overlap — people can report more than one, so shares must not be added up.",
    ],
  },
  suicides: {
    name: "Suicides in England and Wales (registrations)",
    citation: PEOPLE_SOURCE.healthSuicides,
    note: "Deaths registered as suicide under the ONS National Statistics definition: intentional self-harm at ages 10 and over, plus injury or poisoning of undetermined intent at ages 15 and over. Counts and age-standardised rates (ESP 2013). Table 1 only — method and place-of-death tables are not stored.",
    terms: "data-suicides",
    more: [
      "Not a UK series: Scotland and Northern Ireland are not in this workbook. England and Wales combined includes non-residents; England and Wales separately do not.",
      "Suicide is not a proxy for overall mental health. No method of death is shown. Samaritans: 116 123, free to call at any time.",
      "LC41 on Deaths by cause uses a different all-ages definition and must not be labelled suicides.",
    ],
  },
  apms_cmhc: {
    name: "APMS common mental health conditions, England",
    citation: PEOPLE_SOURCE.healthApms,
    publisher: "NHS England",
    note: "Past-week prevalence of common mental health conditions among adults in England from the Adult Psychiatric Morbidity Survey 2023/4 (CIS-R). Table 1.3 only.",
    terms: "data-apms",
    more: [
      "Named conditions can co-occur — never add GAD, depression and the others into a total. Use Any CMHC for overall prevalence.",
      "Survey assessment for England adults — not QOF GP registers and not suicide registrations.",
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
      definition="Every observation in the series as published, newest first. Nothing is smoothed, summed or filled in. Periods show the window or year the publisher gave."
      method={[
        info.note,
        ...(info.more ?? []),
        "A blank or dash means the publisher gave no value; it is never read as zero.",
        peopleSource(info.citation),
      ]}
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
