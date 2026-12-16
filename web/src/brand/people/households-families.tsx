/**
 * Households › Families (view id `formation`).
 *
 * Reads two UK Labour Force Survey sources, both survey estimates (every figure has a 95% interval):
 *  - `families-and-households` (already in the page pack): family type as a share of all families.
 *  - `families-dependent-children` (loaded when this tab opens): families with dependent children,
 *    the children in them, children per family, and families by number of children.
 * Family ≠ household ≠ dwelling, and families ≠ children: counts of the two are never added.
 */

import type { Observation } from "@/lib/api";
import { TimeChart, type ChartSeries } from "../instrument/TimeChart";
import { FigureRecord, explorerClasses as t, formatSource } from "../template";
import s from "../energy/generation.module.css";
import { PEOPLE_SOURCE, peopleSource } from "./citations";
import {
  FAMILY_MEASURE_OPTIONS,
  FAMILY_SPLIT_OPTIONS,
  childCountShares,
  childrenPerFamily,
  familyChildSeries,
  familyTypeShares,
  fmtPct,
  fmtPeopleCompact,
  latestFamilyRow,
  spanLabel,
  yearOf,
  type FamilyMeasure,
} from "./households-model";
import { NothingToDraw, gateRows, noPoints, type LoadedRows, type StageParts } from "./households-shared";
import { peopleTerms } from "./terms";

export function familiesStage({
  measure,
  split,
  lfsRows,
  childRows,
}: {
  measure: FamilyMeasure;
  /** Family type for "Number of children": all, married_couple, cohabiting_opposite_sex, lone_parent. */
  split: string;
  /** Rows of `families-and-households`, from the page pack. */
  lfsRows: Observation[];
  /** Rows of `families-dependent-children`, loaded on demand. */
  childRows: LoadedRows;
}): StageParts {
  const measureLabel = FAMILY_MEASURE_OPTIONS.find((o) => o.value === measure)?.label ?? measure;
  const splitLabel = FAMILY_SPLIT_OPTIONS.find((o) => o.value === split)?.label ?? "All families";

  // ----- figure strip: latest year, for the family type the chart is drawn for -----
  // Only "Number of children" has a Family type menu; every other measure is drawn for all families.
  // The strip reads that same choice (not a fixed "all families"), and says which one in its notes.
  const familyType = measure === "child_count" ? split : "all";
  const typeName = familyType === "all" ? "all families" : `${splitLabel.toLowerCase()} families`;
  const fam = latestFamilyRow(childRows.rows, "families_with_children", familyType);
  const kids = latestFamilyRow(childRows.rows, "dependent_children", familyType);
  const year = fam ? yearOf(fam) : null;
  const perFamily =
    fam?.value != null && kids?.value != null && fam.value > 0 ? (kids.value / fam.value).toFixed(2) : "—";
  const place = `United Kingdom${year ? ` – ${year}` : ""}, ${typeName}`;
  const figures = [
    { label: "Families with children", value: fam?.value != null ? fmtPeopleCompact(fam.value) : "—", note: place },
    { label: "Dependent children", value: kids?.value != null ? fmtPeopleCompact(kids.value) : "—", note: place },
    { label: "Children per family", value: perFamily, note: place },
  ];

  // ----- the chart for the chosen measure -----
  let series: ChartSeries[] = [];
  let title = "";
  let format = fmtPeopleCompact;
  let gate: ReturnType<typeof gateRows> = null;
  let definition = "";
  if (measure === "type_share") {
    series = familyTypeShares(lfsRows);
    format = fmtPct;
    title = `Family type – United Kingdom – ${spanLabel(series)} – share of all families, LFS estimate`;
    definition =
      "Each type of family as a share of all families in the United Kingdom. A family is a couple, with or without children, or a lone parent with children. Survey estimates, not a census count.";
  } else {
    gate = gateRows(childRows, "Families with dependent children");
    if (measure === "with_children") {
      series = familyChildSeries(childRows.rows, "families_with_children");
      title = `Families with dependent children – United Kingdom – ${spanLabel(series)} – families, LFS estimate`;
      definition =
        "Families that include at least one dependent child, by type of family. A dependent child is under 16, or 16 to 18 and in full-time education, living with a parent.";
    } else if (measure === "children") {
      series = familyChildSeries(childRows.rows, "dependent_children");
      title = `Dependent children – United Kingdom – ${spanLabel(series)} – children, LFS estimate`;
      definition =
        "Dependent children living in each type of family. These are children, not families: the two counts are never added together.";
    } else if (measure === "per_family") {
      series = childrenPerFamily(childRows.rows);
      format = (v) => v.toFixed(2);
      title = `Children per family – United Kingdom – ${spanLabel(series)} – dependent children ÷ families with children, derived`;
      definition =
        "The average number of dependent children in a family that has any, worked out by dividing the published count of dependent children by the published count of families with dependent children.";
    } else {
      series = childCountShares(childRows.rows, split);
      format = fmtPct;
      title = `Number of children – ${splitLabel.toLowerCase()} – United Kingdom – ${spanLabel(series)} – share of families with children, LFS estimate`;
      definition =
        "Families with dependent children, split by whether they have one, two, or three or more children. Shares add to 100% within each family type.";
    }
  }

  const source = formatSource(
    "ONS",
    measure === "type_share" ? "Families and households in the UK (LFS)" : "Families and households in the UK, families with dependent children (LFS)",
    "United Kingdom",
    spanLabel(series) || undefined,
  );
  const foot = (
    <FigureRecord
      source={source}
      definition={definition}
      method={[
        "Labour Force Survey estimates for the United Kingdom, second quarter of each year. Every figure carries sampling uncertainty; the published 95% interval and quality class (a is the most precise, d the least) are in the Data view.",
        "Civil-partner couples and same-sex cohabiting couples are small and often class d, and they have no split by number of children, so the charts about children leave them out.",
        "A year the publisher could not estimate is left blank and drawn as a gap, never as zero.",
        "Family is not household or dwelling: a household can hold more than one family. Households are on the Households view.",
        "Survey estimates are not Census Day stocks; the two are not joined into one line.",
        peopleSource(measure === "type_share" ? PEOPLE_SOURCE.familiesHouseholds : PEOPLE_SOURCE.familiesChildren),
      ]}
      terms={peopleTerms("households", measure === "type_share" ? "families-type" : "families")}
      dataHref="/data#people-society"
    />
  );

  const body = gate ?? (
    noPoints(series) ? (
      <NothingToDraw>No family figures could be drawn from the loaded rows.</NothingToDraw>
    ) : (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>{title}</h3>
          <TimeChart
            key={`fam-${measure}-${split}`}
            series={series}
            cadence="annual"
            format={format}
            label={`${measureLabel} over time`}
            showTable={false}
          />
        </section>
      </div>
    )
  );
  return { figures, foot, body };
}
