/**
 * Households › Partnerships (view id `partnerships`).
 *
 * England and Wales only, three different kinds of source kept apart in titles and notes:
 *  - `marriages-england-wales`: registrations, an administrative count (latest year from the loaded rows).
 *  - `divorces-and-dissolutions`: court records, legal events (not households, not separations).
 *  - `marital-status-living-arrangements` (kind=marital_status): a survey-based stock of adults.
 *  - `marital-status-living-arrangements` (kind=married_partnership): married PEOPLE of all ages, split
 *    into opposite-sex and same-sex marriages (2015 onwards). A count of persons, so it has its own
 *    measure and two panels; it is never plotted with registrations or with the 25-and-over shares.
 * Divorces are never divided by that year's marriages: the published rate has the married
 * population as its denominator.
 */

import { TimeChart, type ChartSeries } from "../instrument/TimeChart";
import type { Pt } from "../data";
import { FigureRecord, explorerClasses as t, formatSource } from "../template";
import s from "../energy/generation.module.css";
import { PEOPLE_SOURCE, peopleSource } from "./citations";
import {
  PARTNERSHIP_OPTIONS,
  PARTNERSHIP_SPLITS,
  civilPartnershipSeries,
  countBand,
  divorceRateSeries,
  divorceSeries,
  fmtOne,
  fmtPct,
  fmtPeopleCompact,
  latestMarriageAge,
  lastYear,
  latestRow,
  maritalStatusShares,
  marriageAgeSeries,
  marriageRateSeries,
  marriageSeries,
  marriedPeopleRows,
  pick,
  spanLabel,
  yearOf,
  yearPoints,
  type PartnershipMeasure,
} from "./households-model";
import { NothingToDraw, gateRows, noPoints, type LoadedRows, type StageParts } from "./households-shared";
import { peopleTerms } from "./terms";

const EW = "England and Wales";

/** One chart on the stage: its own series, and an optional 95% band. */
type Panel = { id: string; name: string; series: ChartSeries[]; band?: { lo: Pt[]; hi: Pt[] } };

export function partnershipsStage({
  measure,
  split,
  marriages,
  divorces,
  marital,
  married,
  civil,
}: {
  measure: PartnershipMeasure;
  /** Second menu value for this measure (already checked against its options). */
  split: string;
  marriages: LoadedRows;
  divorces: LoadedRows;
  /** Only loaded when the measure is "Marital status". */
  marital: LoadedRows;
  /** Only loaded when the measure is "Married people" (the married-partnership rows of the same indicator). */
  married: LoadedRows;
  /** Only loaded when the measure is "Civil partnerships formed" (England and Wales rows). */
  civil: LoadedRows;
}): StageParts {
  const measureLabel = PARTNERSHIP_OPTIONS.find((o) => o.value === measure)?.label ?? measure;
  const splitLabel = PARTNERSHIP_SPLITS[measure]?.options.find((o) => o.value === split)?.label ?? "";

  // ----- figure strip: the latest published year of each source -----
  const lastMarriage = latestRow(pick(marriages.rows, { kind: "marriages", couple_type: "all" }));
  const lastDivorce = latestRow(pick(divorces.rows, { kind: "divorces", partnership: "all", sex: "all" }));
  const age = latestMarriageAge(marriages.rows);
  const figures = [
    {
      label: "Marriages",
      value: lastMarriage?.value != null ? fmtPeopleCompact(lastMarriage.value) : "—",
      note: lastMarriage ? `${EW} – ${yearOf(lastMarriage)}, latest published` : EW,
    },
    {
      label: "Divorces",
      value: lastDivorce?.value != null ? fmtPeopleCompact(lastDivorce.value) : "—",
      note: lastDivorce ? `${EW} – ${yearOf(lastDivorce)}` : EW,
    },
    {
      label: "Median age at marriage",
      value: age ? `${fmtOne(age.men)} / ${fmtOne(age.women)}` : "—",
      note: age ? `Men / women – ${age.year}` : "Men / women",
    },
  ];

  // ----- the chart for the chosen measure -----
  let series: ChartSeries[] = [];
  /** Married people draws two panels, each on its own scale; every other measure draws one. */
  let panels: Panel[] | null = null;
  let title = "";
  let format: (v: number) => string = fmtPeopleCompact;
  let needs: LoadedRows = marriages;
  let what = "Marriage registrations";
  let definition = "";
  let sourceName = "Marriages in England and Wales";
  let sourceKey: string = PEOPLE_SOURCE.marriages;
  const method: string[] = [];

  if (measure === "marriages") {
    series = marriageSeries(marriages.rows, split);
    title = `Marriages – ${EW} – ${spanLabel(series)} – registrations, ${splitLabel.toLowerCase()}`;
    definition = "Marriages registered in England and Wales each calendar year, by type of couple.";
  } else if (measure === "marriage_rate") {
    series = marriageRateSeries(marriages.rows, split);
    format = fmtOne;
    title = `Marriage rate per 1,000 ${splitLabel.toLowerCase()} – ${EW} – ${spanLabel(series)} – opposite-sex couples`;
    definition =
      "Marriages per 1,000 of the stated group each year. The group is the denominator, so rates on different bases are not comparable with each other.";
  } else if (measure === "marriage_age") {
    series = marriageAgeSeries(marriages.rows, split);
    format = fmtOne;
    title = `Median age at marriage – ${splitLabel.toLowerCase()} – ${EW} – ${spanLabel(series)} – opposite-sex couples, years`;
    definition =
      "The age by which half of the men, and half of the women, marrying that year had married (median), for opposite-sex couples.";
  } else if (measure === "civil_partnerships") {
    needs = civil;
    what = "Civil partnership records";
    sourceName = "Civil partnership formations in England and Wales";
    sourceKey = PEOPLE_SOURCE.civilPartnerships;
    series = civilPartnershipSeries(civil.rows, split);
    title = `Civil partnerships formed – ${splitLabel.toLowerCase()} – ${EW} – ${spanLabel(series)} – couples, registrations`;
    definition =
      "Civil partnerships formed (registered) in England and Wales each calendar year, by type of couple. One count is one couple, not one person.";
  } else if (measure === "divorces") {
    needs = divorces;
    what = "Divorce records";
    sourceName = "Divorces and dissolutions in England and Wales";
    sourceKey = PEOPLE_SOURCE.divorces;
    series = divorceSeries(divorces.rows);
    title = `Divorces – ${EW} – ${spanLabel(series)} – court records, legal events`;
    definition =
      "Divorces granted by the courts of England and Wales each year. A count of legal events, not of households or separations.";
  } else if (measure === "divorce_rate") {
    needs = divorces;
    what = "Divorce records";
    sourceName = "Divorces and dissolutions in England and Wales";
    sourceKey = PEOPLE_SOURCE.divorces;
    series = divorceRateSeries(divorces.rows);
    format = fmtOne;
    title = `Divorce rate per 1,000 married people – ${EW} – ${spanLabel(series)} – court records, published rate`;
    definition =
      "Divorces per 1,000 married or civil-partnered people, as published. The denominator is the married population, not that year's marriages.";
  } else if (measure === "married_people") {
    needs = married;
    what = "Married people estimates";
    sourceName = "Population estimates by marital status and living arrangements";
    sourceKey = PEOPLE_SOURCE.maritalLiving;
    format = fmtPeopleCompact;
    const kinds = [
      { partnership: "opposite_sex", name: "opposite-sex" },
      { partnership: "same_sex", name: "same-sex" },
    ] as const;
    panels = kinds.map(({ partnership, name }) => {
      const rows = marriedPeopleRows(married.rows, partnership, split);
      const own = [{ id: partnership, label: `Married people, ${name} marriages`, points: yearPoints(rows) }];
      return { id: partnership, name, series: own, band: countBand(rows) };
    });
    series = panels.flatMap((p) => p.series);
    definition =
      "People who are married, split by whether the marriage is between a man and a woman or between two people of the same sex. Persons of all ages, not marriages registered in a year.";
  } else {
    needs = marital;
    what = "Marital status estimates";
    sourceName = "Population estimates by marital status and living arrangements";
    sourceKey = PEOPLE_SOURCE.maritalLiving;
    series = maritalStatusShares(marital.rows, split);
    format = fmtPct;
    title = `Legal marital status – ${splitLabel.toLowerCase()} aged 25 and over – ${EW} – ${spanLabel(series)} – share of adults, survey-based estimate`;
    definition =
      "How adults aged 25 and over stand in law: never married, married, in a civil partnership, divorced or dissolved, widowed. Legal status is not the same as living together: see Living arrangements.";
  }

  // ----- notes: common lines, then the lines for this source -----
  // The last year is read from the drawn lines, so the notes stay true when ONS publishes a later year.
  const endYear = lastYear(series);
  if (measure === "marriages" || measure === "marriage_rate" || measure === "marriage_age") {
    method.push(
      endYear != null
        ? `The latest published year is ${endYear}; ONS has not published marriages for later years, so every line here ends in ${endYear}.`
        : "ONS has not published marriages for the most recent years yet.",
      "Registrations in England and Wales, including couples not usually resident here. Civil partnership formations are a separate ONS dataset and are not included here: they have their own measure. The minimum age to marry rose to 18 in February 2023.",
      "Before 1841 marriages were counted in years ending 30 June (1837 is a part year), so the charts start at the first full calendar year, 1841. All years are in the Data view with their real dates.",
    );
    if (measure === "marriages") {
      method.push(
        "From 1915 to 1961 counts are published only for 1919, 1924, 1929, 1934, 1952 and 1957. The dashed stretch joins published years; it is not a count of zero. Same-sex counts start in 2014 and are in the Couples menu.",
      );
    } else if (measure === "marriage_rate") {
      method.push(
        "Rates for all marriages are published for every year from 1862; first-marriage and remarriage rates start in 1991. Same-sex rates are in the Data view.",
      );
    } else {
      method.push(
        "Median ages for never-married and widowed people start in 1846 and for divorced people in 1947. None is published for 1849 and 1850, which show as a dashed stretch. Same-sex ages are in the Data view.",
      );
    }
  } else if (measure === "civil_partnerships") {
    method.push(
      "Civil partnerships formed (registered) in England and Wales in each calendar year, from civil registration. One count is one couple. It is not the number of people now in a civil partnership: that is on the Marital status measure.",
      "Same-sex couples could form a civil partnership from 21 December 2005 and opposite-sex couples from 31 December 2019. 2005 and 2019 are part years for those groups, so they are left out of the chart and show as a gap, not as a small number. The All couples line also leaves out 2019, which adds a full year of same-sex partnerships to a single day of opposite-sex ones.",
      `Same-sex marriage has been possible since 29 March 2014, and counts for 2020 and 2021 may have been affected by restrictions on ceremonies during the pandemic (ONS). The series is not adjusted for either.${endYear != null ? ` The latest year published is ${endYear}.` : ""}`,
      "Counts follow where the partnership was formed in England and Wales, including couples not usually resident here. Partnerships formed abroad are not included. Men and women in the same-sex lines mean couples of two men or two women.",
    );
  } else if (measure === "divorces" || measure === "divorce_rate") {
    method.push(
      "The Divorce, Dissolution and Separation Act 2020 introduced no-fault divorce on 6 April 2022, with a 20-week minimum wait; the 2022 fall and the later rebound partly reflect that change, not a change in marriages that ended.",
      "Court backlogs in 2017–19 and 2020–21 also move year-to-year counts, so single-year changes are not a reliable guide to trends.",
      "Divorces are legal events in the courts of England and Wales. They are never divided by that year's marriages: the rate uses the married population. Separations without a court order are not counted.",
      "Rates for men and women are published separately and are shown for all couples; civil partnership dissolutions are in the Data view.",
    );
    if (measure === "divorce_rate") {
      method.push(
        "Rates up to 2024 count people aged 16 and over; from 2025 they count people aged 18 and over, after the minimum age to marry rose to 18 in February 2023. The last point is on a slightly different base from the earlier ones.",
      );
    }
  } else if (measure === "married_people") {
    method.push(
      "Survey-based estimates of the usual resident population of England and Wales (Labour Force Survey with mid-year population estimates), all ages, published from 2015. The shaded band is the 95% interval; the quality class (a is the most precise, d the least) is in the Data view.",
      "These are people, not marriages registered in a year, so they are not set against the Marriages measure. They are not shares of adults aged 25 and over either, so they are not set against Marital status.",
      "People in a civil partnership are counted separately and are in neither panel.",
      "The two panels use different scales: same-sex marriages involve far fewer people, and their estimates are small and carry wide intervals (quality class c or d in most years).",
    );
  } else {
    method.push(
      "Survey-based estimates of the usual resident population of England and Wales (Labour Force Survey with mid-year population estimates). Every figure has a 95% interval and a quality class in the Data view.",
      "Quality class shows how precise an estimate is, as its standard error taken as a share of the estimate: a is 5% or less, b over 5% to 10%, c over 10% to 20% and d over 20%. Class d is unreliable for practical purposes. Figures for civil partnerships are mostly class c or d, so that line is the least precise.",
      "Adults aged 25 and over: the age bands for children and young adults changed in the 2025 release (0–15 became 0–17; 16–19 and 20–24 became 18–24), so only bands that did not change are added up.",
      "Cells too small to publish (civil partnerships, and widowed people in their twenties and early thirties, in some years) are left out of that line's total. Each is a few thousand people at most, but several can be missing in one year. Counting the missing people back in, using ONS's all-ages totals, would move a share by 0.044 points at most (men in civil partnerships, 2013), which can change the last printed digit by 0.1 in some years. Years where any other group is missing are left blank.",
      "Legal marital status is not the same as living with a partner, and not the same as living alone.",
    );
  }
  method.push(peopleSource(sourceKey));

  // Each measure lists only the terms its own title and notes use.
  const termsKey =
    measure === "marriages"
      ? "marriages"
      : measure === "marriage_rate"
        ? "marriage-rate"
        : measure === "marriage_age"
          ? "marriage-age"
          : measure === "civil_partnerships"
            ? "civil-partnerships"
            : measure === "divorces"
            ? "divorces"
            : measure === "divorce_rate"
              ? "divorce-rate"
              : measure === "married_people"
                ? "married"
                : "marital";

  const foot = (
    <FigureRecord
      source={formatSource("ONS", sourceName, EW, spanLabel(series) || undefined)}
      definition={definition}
      method={method}
      terms={peopleTerms("households", termsKey)}
      dataHref="/data#people-society"
    />
  );

  const gate = gateRows(needs, what);
  const drawn: Panel[] = panels ?? [{ id: measure, name: "", series, band: undefined }];
  const body =
    gate ??
    (noPoints(series) ? (
      <NothingToDraw>No figures could be drawn from the loaded rows for this selection.</NothingToDraw>
    ) : (
      <div className={s.stack}>
        {drawn.map((p) => (
          <section key={p.id} className={s.panel}>
            <h3 className={t.stageTitle}>
              {panels
                ? `Married people in ${p.name} marriages – ${splitLabel.toLowerCase()} – ${EW} – ${spanLabel(p.series)} – persons, all ages, survey-based estimate`
                : title}
            </h3>
            <TimeChart
              key={`part-${measure}-${split}-${p.id}`}
              series={p.series}
              band={
                p.band && p.band.lo.length
                  ? { ...p.band, loLabel: "95% low", hiLabel: "95% high", label: "95% interval" }
                  : undefined
              }
              cadence="annual"
              format={format}
              label={panels ? `Married people in ${p.name} marriages over time` : `${measureLabel} over time`}
              // Marriages counts (and median ages) have long unpublished stretches; key the dashed join.
              gapLegend={
                measure === "marriages" || measure === "marriage_age" ? "Years not published" : undefined
              }
              showTable={false}
            />
          </section>
        ))}
      </div>
    ));

  return { figures, foot, body };
}
