/**
 * Health › Rich and poor areas (chart surface): life expectancy and healthy life expectancy by
 * area deprivation, England (IMD tenths) and Wales (WIMD fifths), from ONS hle-by-deprivation-ew.
 *
 * Three panels: every group in the latest window, the published range over time, and the published
 * slope index (years). A line is never joined across an index change. Avoidable mortality lives on
 * its own tab (`health-avoidable.tsx`); the Map surface is `health-map.tsx`.
 *
 * Sex is multi-select (females / males, default both). When both are on, each chart merges
 * place×sex series with the sex in the label.
 */

import { shortLabels } from "../instrument/labels";
import { RankBars, TimeChart, type ChartSeries, type InspectRow } from "../instrument/TimeChart";
import { FigureRecord, explorerClasses as t, formatSource } from "../template";
import { Term } from "../term";
import s from "../energy/generation.module.css";
import {
  GAP_PLACES,
  ageLabel,
  breakRules,
  fmtAxis,
  fmtYears,
  formatSexesLabel,
  GAP_SEX_TONES,
  groupName,
  groupSegments,
  groupValues,
  indexVintages,
  publishedRange,
  rangeSegments,
  sexLabel,
  sexSeriesTones,
  siiSegments,
  windowLabel,
  type DepQuery,
  type GapLifeMeasure,
  type GapPlace,
  type LifeAge,
  type LifeSex,
} from "./health-model";
import { NothingToDraw, gateRows, noPoints, type LoadedRows, type StageParts } from "./health-shared";
import { peopleTerms } from "./terms";

const measureWord = (m: GapLifeMeasure) => (m === "healthy" ? "Healthy life expectancy" : "Life expectancy");
const sexWord = (sex: LifeSex) => (sex === "female" ? "Females" : "Males");

export function gapsStage({
  place,
  measure,
  sexes,
  age,
  data,
}: {
  place: GapPlace;
  measure: GapLifeMeasure;
  sexes: LifeSex[];
  age: LifeAge;
  data: LoadedRows;
}): StageParts {
  const info = GAP_PLACES[place];
  const rows = data.rows;
  const who = formatSexesLabel(sexes);
  const queries = sexes.map((sex): DepQuery => ({ place, measure, sex, age }));

  // Vintages and latest window from the first selected sex (same index calendar for both).
  const vintages = indexVintages(rows, queries[0]!);
  const latest = vintages.at(-1);
  const lastWindow = latest?.last;

  const mostBySex = queries.map((q) => groupSegments(rows, q, 1));
  const leastBySex = queries.map((q) => groupSegments(rows, q, info.groups));
  const siiBySex = queries.map((q) => siiSegments(rows, q));
  const rangeSegsBySex = queries.map((q) => rangeSegments(rows, q));

  const groupsBySex = queries.map((q) =>
    latest && lastWindow != null ? groupValues(rows, q, latest.index, lastWindow) : [],
  );
  const rangeBySex = queries.map((q) =>
    latest && lastWindow != null ? publishedRange(rows, q, latest.index, lastWindow) : null,
  );
  const context = latest && lastWindow != null ? `${windowLabel(lastWindow)} – ${latest.index}` : info.label;
  const when = lastWindow != null ? windowLabel(lastWindow) : "";

  // Strip: most deprived for each selected sex, then published range for the first sex
  // (or both ranges when only one sex is on — keep three useful figures).
  const figures =
    sexes.length === 1
      ? (() => {
          const groups = groupsBySex[0]!;
          const figureOf = (group: number) => groups.find((g) => g.group === group);
          return [
            {
              label: groupName(place, 1),
              value: figureOf(1) ? fmtYears(figureOf(1)!.value) : "—",
              note: when,
            },
            {
              label: groupName(place, info.groups),
              value: figureOf(info.groups) ? fmtYears(figureOf(info.groups)!.value) : "—",
              note: when,
            },
            {
              label: "Gap",
              value: rangeBySex[0] != null ? fmtYears(rangeBySex[0]!) : "—",
              note: when,
            },
          ];
        })()
      : sexes.map((sex, i) => {
          const groups = groupsBySex[i]!;
          const most = groups.find((g) => g.group === 1);
          return {
            label: `Most deprived – ${sexWord(sex)}`,
            value: most ? fmtYears(most.value) : "—",
            note: when,
          };
        }).concat([
          {
            label: "Gap – Females",
            value: rangeBySex[sexes.indexOf("female")] != null ? fmtYears(rangeBySex[sexes.indexOf("female")]!) : "—",
            note: when,
          },
        ]);

  const allWindows = [...mostBySex, ...leastBySex].flat().flatMap((x) => x.points.map((p) => p.t));
  const span = allWindows.length ? `${windowLabel(Math.min(...allWindows))} to ${windowLabel(Math.max(...allWindows))}` : "";
  const termKey = `gaps${measure === "life" ? "-life" : ""}${place === "wales" ? "-wales" : ""}`;

  const foot = (
    <FigureRecord
      source={formatSource(
        "ONS",
        "Healthy life expectancy by national area deprivation, England and Wales",
        info.label,
        span,
      )}
      definition={`${measureWord(measure)} for people living in each ${info.groupWord} of areas, from the most to the least deprived.${measure === "healthy" ? " It is based on how people rate their own health in a survey." : ""}`}
      method={[
        "England and Wales measure deprivation in different ways, so the two are not compared.",
        ...(vintages.length > 1 ? ["The deprivation index changed during the period, so lines break where it changes."] : []),
        "Each point covers three years, so neighbouring points overlap by two.",
      ]}
      terms={peopleTerms("health", termKey)}
      dataHref="/data#people-society"
    />
  );

  const gate = gateRows(data, "Life expectancy by deprivation");
  if (gate) return { figures, foot, body: gate };
  if (mostBySex.every(noPoints) && leastBySex.every(noPoints)) {
    return {
      figures,
      foot,
      body: <NothingToDraw>There are no observations for this selection. Gaps stay visible; the Exchange does not estimate.</NothingToDraw>,
    };
  }

  // ---- gap over time: the published range per sex, one stretch per index ----
  const rangeSeries: ChartSeries[] = [];
  const rangeTones: string[] = [];
  const rangeLimits = new Map<string, [number, number]>();
  sexes.forEach((sex, i) => {
    for (const seg of rangeSegsBySex[i]!) {
      rangeSeries.push({ id: `range|${sex}|${seg.index}`, label: `${sexWord(sex)} (${seg.index})`, points: seg.points });
      rangeTones.push(GAP_SEX_TONES[sex][0]);
      for (const [tt, lim] of seg.limits) rangeLimits.set(`range|${sex}|${seg.index}|${tt}`, lim);
    }
  });
  rangeSeries.splice(0, rangeSeries.length, ...shortLabels(rangeSeries));
  const rangeInspect = (tt: number): InspectRow[] =>
    rangeSeries.flatMap((x) => {
      const lim = rangeLimits.get(`${x.id}|${tt}`);
      return lim ? [{ label: `${x.label} – 95% interval`, value: `${lim[0].toFixed(1)} to ${lim[1].toFixed(1)} years` }] : [];
    });

  // ---- panel 3: slope index per sex ----
  const siiSeries: ChartSeries[] = [];
  const siiTones: string[] = [];
  const siiLimits = new Map<string, [number, number]>();
  sexes.forEach((sex, i) => {
    for (const seg of siiBySex[i]!) {
      siiSeries.push({
        id: `sii|${sex}|${seg.index}`,
        label: `${sexWord(sex)} (${seg.index})`,
        points: seg.points,
      });
      siiTones.push(GAP_SEX_TONES[sex][0]);
      for (const [tt, lim] of seg.limits) siiLimits.set(`sii|${sex}|${seg.index}|${tt}`, lim);
    }
  });
  // Prefer sexSeriesTones when both sexes share one chart so legend swatches stay sex-coded.
  const siiToneList = sexes.length > 1 ? sexSeriesTones(siiSeries) : siiTones;
  siiSeries.splice(0, siiSeries.length, ...shortLabels(siiSeries));
  const siiInspect = (tt: number): InspectRow[] =>
    siiSeries.flatMap((x) => {
      const lim = siiLimits.get(`${x.id}|${tt}`);
      return lim ? [{ label: `${x.label} – 95% interval`, value: `${lim[0].toFixed(1)} to ${lim[1].toFixed(1)} years` }] : [];
    });

  const sexKey = sexes.join("-");

  return {
    figures,
    foot,
    body: (
      <div className={s.stack}>
        {sexes.map((sex, i) => {
          const groups = groupsBySex[i]!;
          return (
            <section className={s.panel} key={`rank-${sex}`}>
              <h3 className={t.stageTitle}>
                {sexWord(sex)}, most to least deprived – {when} – years
              </h3>
              {groups.length > 0 ? (
                <RankBars
                  label={`${measureWord(measure)} ${ageLabel(age)} in each ${info.groupWord}, ${sexLabel(sex)}, ${info.label}, ${context}`}
                  rows={groups.map((g) => ({ id: String(g.group), label: groupName(place, g.group), v: g.value }))}
                  format={fmtYears}
                />
              ) : (
                <NothingToDraw>No group values are published for the latest window.</NothingToDraw>
              )}
            </section>
          );
        })}
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            Gap between the most and least deprived – years
          </h3>
          {noPoints(rangeSeries) ? (
            <NothingToDraw>No published gap is available for this selection.</NothingToDraw>
          ) : (
            <TimeChart
              key={`gaps-range-${place}-${measure}-${sexKey}-${age}`}
              series={rangeSeries}
              cadence="annual"
              format={fmtYears}
              axisFormat={fmtAxis}
              periodLabel={windowLabel}
              rules={breakRules(vintages.length > 1 ? rangeSegsBySex.flat() : [])}
              seriesTones={rangeTones}
              inspect={rangeInspect}
              marks
              label={`Published gap in ${measureWord(measure).toLowerCase()} ${ageLabel(age)} between the most and least deprived ${info.groupWord}, ${who}, ${info.label}`}
              showTable={false}
            />
          )}
        </section>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            <Term slug="slope-index-of-inequality">Slope index of inequality</Term> – years
          </h3>
          <TimeChart
            key={`gaps-sii-${place}-${measure}-${sexKey}-${age}`}
            series={siiSeries}
            cadence="annual"
            format={fmtYears}
            axisFormat={fmtAxis}
            periodLabel={windowLabel}
            rules={breakRules(siiBySex.flat().length > 1 ? siiBySex.flat() : [])}
            seriesTones={siiToneList}
            inspect={siiInspect}
            marks
            label={`Slope index of inequality in ${measureWord(measure).toLowerCase()} ${ageLabel(age)}, ${who}, ${info.label}`}
            showTable={false}
          />
        </section>
      </div>
    ),
  };
}
