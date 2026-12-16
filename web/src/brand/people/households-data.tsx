/**
 * Households › Data: one observation table per dataset (Energy Data pattern).
 *
 * The households table (LFS anatomy) lives in the canvas as before. Every other dataset is read
 * the same way: the rows as published, newest first, with the 95% interval and quality class for
 * survey series. A dataset the cloud does not hold yet shows "Not available", not an empty table.
 */

import { FigureRecord, explorerClasses as t, formatSource } from "../template";
import s from "../energy/generation.module.css";
import { PEOPLE_SOURCE, peopleSource } from "./citations";
import {
  datasetHeads,
  datasetLines,
  fmtPeople,
  yearsDesc,
  type Dataset,
  type DatasetId,
} from "./households-model";
import { gateRows, type LoadedRows, type StageParts } from "./households-shared";
import { ScotlandOutputAreasDownload } from "./ScotlandOutputAreasDownload";
import { peopleTerms } from "./terms";

/**
 * Rows drawn at first, newest first. A long table is slow to draw, so the rest wait behind
 * "Show all rows": every row stays reachable from this page (the 1837 to 1841 marriage rows, for one).
 */
const ROW_CAP = 1000;

/** `publisher` is only given where it is not ONS (the source line names the real publisher). */
const SOURCE: Record<Exclude<DatasetId, "households">, { name: string; citation: string; note: string; publisher?: string }> = {
  household_size: {
    name: "Census 2021 household size (TS017)",
    citation: PEOPLE_SOURCE.censusHouseholdSize,
    note: "Households by number of usual residents on Census Day, 21 March 2021, for England and Wales, its countries and regions. Local authorities are on the Map. The top band is eight or more people, so no average size is worked out from it.",
  },
  families_children: {
    name: "Families and households in the UK, families with dependent children (LFS)",
    citation: PEOPLE_SOURCE.familiesChildren,
    note: "Families with dependent children, and the dependent children in them, by family type and number of children. Families and children are different units. Blank values were not estimated.",
  },
  young_adults: {
    name: "Young adults living with their parents (LFS)",
    citation: PEOPLE_SOURCE.youngAdults,
    note: "Persons living with their parents and the population of the same age and sex, by single year of age and for 15 to 34 and 20 to 34. Shares are worked out from the two counts on the Living arrangements view.",
  },
  living_alone: {
    name: "Families and households in the UK, living alone (LFS)",
    citation: PEOPLE_SOURCE.livingAlone,
    note: "People aged 16 and over living alone, by age and sex. The published 65 and over is the total of 65 to 74 and 75 and over: do not add them together. These are people, not households.",
  },
  marriages: {
    name: "Marriages in England and Wales",
    citation: PEOPLE_SOURCE.marriages,
    note: "Marriage registrations, marriage rates and median age at marriage. 1837 is a part year and 1838 to 1841 are years ending 30 June, so those rows show their dates. Civil partnership formations are a separate dataset and are not here.",
  },
  divorces: {
    name: "Divorces and dissolutions in England and Wales",
    citation: PEOPLE_SOURCE.divorces,
    note: "Divorces and civil partnership dissolutions (legal events), published rates per 1,000 married or civil-partnered people, and median duration in years. No-fault divorce began on 6 April 2022; court backlogs in 2017–19 and 2020–21 distort single-year changes.",
  },
  marital_status: {
    name: "Population estimates by marital status and living arrangements",
    citation: PEOPLE_SOURCE.maritalLiving,
    note: "Legal marital status by age band and sex, England and Wales. The age bands for children and young adults changed in 2025. Legal status is not the same as living with a partner.",
  },
  married_people: {
    name: "Population estimates by marital status and living arrangements",
    citation: PEOPLE_SOURCE.maritalLiving,
    note: "People who are married, split into opposite-sex and same-sex marriages, for all ages and by sex, from 2015. These are people, not marriages registered in a year. People in a civil partnership are counted separately. Same-sex figures are small and carry wide intervals.",
  },
  living_arrangements: {
    name: "Population estimates by marital status and living arrangements",
    citation: PEOPLE_SOURCE.maritalLiving,
    note: "Living arrangement by age band and sex, England and Wales. The age bands for children and young adults changed in 2025. Not in a couple is not the same as living alone.",
  },
  civil_partnerships: {
    name: "Civil partnership formations in England and Wales",
    citation: PEOPLE_SOURCE.civilPartnerships,
    note: "Civil partnerships formed (registered) each calendar year, by type of couple, for England and Wales, its countries and the English regions. One count is one couple, not one person. 2005 and 2019 are part years for some groups, marked in the source.",
  },
  lfs_regional: {
    name: "Households and families by region (LFS)",
    citation: PEOPLE_SOURCE.lfsRegional,
    note: "Households by size and families by type for the English regions, England, Wales and Scotland, 2015 onwards. There is no United Kingdom total and no Northern Ireland. A regional estimate rests on a smaller sample than a United Kingdom one.",
  },
  census_composition: {
    name: "Census 2021 household composition by family type and children (TS003)",
    citation: PEOPLE_SOURCE.censusCompositionExtended,
    note: "Households on Census Day, 21 March 2021, by family type and whether the family has dependent children, for England and Wales, its countries and regions. Councils are on the Map. Two other tables in the same release, household type by the age of the youngest child and multi-generational households, are not shown here.",
  },
  dependent_children: {
    name: "Households containing dependent children, Census 2021",
    citation: PEOPLE_SOURCE.censusDependentChildren,
    note: "Households by household type and number of dependent children, for each local authority in England and Wales on Census Day, 21 March 2021. ONS rounds each count to the nearest 5 and withholds some small cells, which show as a blank.",
  },
  scotland_census: {
    publisher: "National Records of Scotland",
    name: "Scotland's Census 2022 household size and composition (UV406 and UV113)",
    citation: PEOPLE_SOURCE.scotlandCensusHouseholds,
    note: "Households by number of usual residents, and by household and family type, on Census Day, 20 March 2022. The table shows Scotland totals derived by summing output areas (about 0.03% below the published nation total — treat as approximate). The download is every output-area row from the same release (1,622,705 rows in cloud storage; not loaded into the table). A dash in the source is read as zero pending written confirmation from National Records of Scotland.",
  },
  ni_census: {
    publisher: "NISRA",
    name: "Census 2021 household size and composition, Northern Ireland (MS-E02 and MS-A26)",
    citation: PEOPLE_SOURCE.niCensusHouseholds,
    note: "Households by number of usual residents, and by household and family type, on Census Day, 21 March 2021, for Northern Ireland as a whole. The two tables differ by four households in their totals. The settlement and ward tables behind them are not shown here. The top size band is six or more people.",
  },
};

export function datasetStage({
  set,
  data,
  titleId,
  showAll,
  onShowAll,
}: {
  set: Dataset;
  data: LoadedRows;
  titleId: string;
  /** True once the reader has asked for every row. */
  showAll: boolean;
  onShowAll: () => void;
}): StageParts {
  const info = SOURCE[set.id as Exclude<DatasetId, "households">];
  const lines = datasetLines(set, data.rows);
  const years = yearsDesc(data.rows);

  const figures = [
    { label: "Rows", value: lines.length ? fmtPeople(lines.length) : "—", note: set.basis },
    { label: "Latest year", value: years[0] != null ? String(years[0]) : "—", note: set.geography },
    { label: "First year", value: years.length ? String(years[years.length - 1]) : "—", note: set.geography },
  ];

  // Each dataset lists only the terms its own notes use.
  const termsKey =
    set.id === "household_size" ||
    set.id === "census_composition" ||
    set.id === "dependent_children" ||
    set.id === "scotland_census" ||
    set.id === "ni_census"
      ? "data-census"
      : set.id === "marriages"
        ? "data-marriages"
        : set.id === "divorces"
          ? "data-divorces"
          : set.id === "civil_partnerships"
            ? "data-civil-partnerships"
            : "data";

  const foot = (
    <FigureRecord
      source={formatSource(info.publisher ?? "ONS", info.name, set.geography)}
      definition="Every observation in the series as published, newest first. Nothing is smoothed, summed or filled in."
      method={[
        info.note,
        // Only survey series have an interval and a quality class, so only they get the line.
        ...(set.survey
          ? [
              "Survey series show the 95% interval and the quality class (a is the most precise, d the least); a blank means the publisher gave none.",
            ]
          : []),
        peopleSource(info.citation),
      ]}
      terms={peopleTerms("households", termsKey)}
      dataHref="/data#people-society"
    />
  );

  const gate = gateRows(data, set.label);
  const shown = showAll ? lines : lines.slice(0, ROW_CAP);
  const heads = datasetHeads(set);
  const table =
    gate ??
    (
      <div className={t.tableGroup}>
        <p className={t.stageTitle} id={titleId}>
          {set.label} – {set.geography} – {set.basis}
          {lines.length > shown.length ? ` – newest ${fmtPeople(shown.length)} of ${fmtPeople(lines.length)} rows` : ""}
        </p>
        <div className={t.tableWrap}>
          <table className={t.table} aria-labelledby={titleId}>
            <thead>
              <tr>
                {heads.map((h) => (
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
            Show all {fmtPeople(lines.length)} rows
          </button>
        ) : null}
      </div>
    );
  // Scotland: nation totals in the table; every output area is a signed Storage download (not in Postgres).
  // Keep the download visible even while the 35 derived rows are still loading.
  const body =
    set.id === "scotland_census" ? (
      <div className={s.stack}>
        {table}
        <ScotlandOutputAreasDownload />
      </div>
    ) : (
      table
    );
  return { figures, foot, body };
}
