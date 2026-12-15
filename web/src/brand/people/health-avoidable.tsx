/**
 * Health › Avoidable deaths: avoidable mortality rates by deprivation (ages 0–74) from
 * ONS avoidable-mortality-by-deprivation-ew. England (IMD) and Wales (WIMD) stay separate.
 *
 * Three panels: every tenth in the latest year, most/least deprived rates over time, and the
 * published slope index in deaths per 100,000. A line is never joined across an index change.
 */

import { shortLabels } from "../instrument/labels";
import { RankBars, TimeChart, type ChartSeries, type InspectRow } from "../instrument/TimeChart";
import { FigureRecord, explorerClasses as t, formatSource } from "../template";
import { Term } from "../term";
import s from "../energy/generation.module.css";
import {
  AVOIDABLE_GROUPS,
  GAP_PLACES,
  avoidableGroupName,
  avoidableGroupSegments,
  avoidableGroupValues,
  avoidableIndexVintages,
  avoidableSiiSegments,
  breakRules,
  fmtRate,
  fmtRateAxis,
  formatSexesLabel,
  GAP_SEX_TONES,
  sexLabel,
  sexSeriesTones,
  type AvoidableQuery,
  type GapPlace,
  type LifeSex,
} from "./health-model";
import { NothingToDraw, gateRows, noPoints, type LoadedRows, type StageParts } from "./health-shared";
import { peopleTerms } from "./terms";

const sexWord = (sex: LifeSex) => (sex === "female" ? "Females" : "Males");

export function avoidableStage({
  place,
  sexes,
  data,
}: {
  place: GapPlace;
  sexes: LifeSex[];
  data: LoadedRows;
}): StageParts {
  const info = GAP_PLACES[place];
  const rows = data.rows;
  const who = formatSexesLabel(sexes);
  const queries = sexes.map((sex): AvoidableQuery => ({ place, sex }));

  const vintages = avoidableIndexVintages(rows, queries[0]!);
  const latest = vintages.at(-1);
  const lastYear = latest?.last;

  const mostBySex = queries.map((q) => avoidableGroupSegments(rows, q, 1));
  const leastBySex = queries.map((q) => avoidableGroupSegments(rows, q, AVOIDABLE_GROUPS));
  const siiBySex = queries.map((q) => avoidableSiiSegments(rows, q));
  const groupsBySex = queries.map((q) =>
    latest && lastYear != null ? avoidableGroupValues(rows, q, latest.index, lastYear) : [],
  );

  const context = latest && lastYear != null ? `${lastYear} – ${latest.index}` : info.label;
  const when = lastYear != null ? String(lastYear) : "";
  const stripFigures =
    sexes.length === 1
      ? (() => {
          const groups = groupsBySex[0]!;
          const most = groups.find((g) => g.group === 1);
          const least = groups.find((g) => g.group === AVOIDABLE_GROUPS);
          return [
            {
              label: avoidableGroupName(1),
              value: most ? fmtRate(most.value) : "—",
              note: when,
            },
            {
              label: avoidableGroupName(AVOIDABLE_GROUPS),
              value: least ? fmtRate(least.value) : "—",
              note: when,
            },
            {
              label: "Gap",
              value: most && least ? fmtRate(most.value - least.value) : "—",
              note: when ? `${when} – derived` : "Derived",
            },
          ];
        })()
      : [
          ...sexes.map((sex, i) => {
            const most = groupsBySex[i]!.find((g) => g.group === 1);
            return {
              label: `Most deprived – ${sexWord(sex)}`,
              value: most ? fmtRate(most.value) : "—",
              note: when,
            };
          }),
          (() => {
            const i = sexes.indexOf("female");
            const least = i >= 0 ? groupsBySex[i]!.find((g) => g.group === AVOIDABLE_GROUPS) : undefined;
            return {
              label: "Least deprived (females)",
              value: least ? fmtRate(least.value) : "—",
              note: when,
            };
          })(),
        ];

  const allYears = [...mostBySex, ...leastBySex].flat().flatMap((x) => x.points.map((p) => p.t));
  const span = allYears.length ? `${Math.min(...allYears)} to ${Math.max(...allYears)}` : "";
  const termKey = place === "wales" ? "avoidable-wales" : "avoidable";

  const foot = (
    <FigureRecord
      source={formatSource(
        "ONS",
        "Socioeconomic inequalities in avoidable mortality in England and Wales",
        info.label,
        span,
      )}
      definition="Deaths under 75 from causes that could mostly be prevented or treated, per 100,000 people, in each tenth of areas from the most to the least deprived."
      method={[
        "England and Wales measure deprivation in different ways, so the two are not compared.",
        ...(vintages.length > 1 ? ["The deprivation index changed during the period, so lines break where it changes."] : []),
        "Avoidable is the ONS grouping of causes, not a judgement about any one death.",
      ]}
      terms={peopleTerms("health", termKey)}
      dataHref="/data#people-society"
    />
  );

  const gate = gateRows(data, "Avoidable mortality by deprivation");
  if (gate) return { figures: stripFigures, foot, body: gate };
  if (mostBySex.every(noPoints) && leastBySex.every(noPoints)) {
    return {
      figures: stripFigures,
      foot,
      body: <NothingToDraw>There are no observations for this selection. Gaps stay visible; the Exchange does not estimate.</NothingToDraw>,
    };
  }

  const rateSeries: ChartSeries[] = [];
  const rateTones: string[] = [];
  const rateLimits = new Map<string, [number, number]>();
  sexes.forEach((sex, i) => {
    for (const seg of mostBySex[i]!) {
      rateSeries.push({ id: `most|${sex}|${seg.index}`, label: `Most deprived – ${sexWord(sex)} (${seg.index})`, points: seg.points });
      rateTones.push(GAP_SEX_TONES[sex][0]);
      for (const [tt, lim] of seg.limits) rateLimits.set(`most|${sex}|${seg.index}|${tt}`, lim);
    }
    for (const seg of leastBySex[i]!) {
      rateSeries.push({ id: `least|${sex}|${seg.index}`, label: `Least deprived – ${sexWord(sex)} (${seg.index})`, points: seg.points });
      rateTones.push(GAP_SEX_TONES[sex][1]);
      for (const [tt, lim] of seg.limits) rateLimits.set(`least|${sex}|${seg.index}|${tt}`, lim);
    }
  });
  rateSeries.splice(0, rateSeries.length, ...shortLabels(rateSeries));
  const rateInspect = (tt: number): InspectRow[] =>
    rateSeries.flatMap((x) => {
      const lim = rateLimits.get(`${x.id}|${tt}`);
      return lim ? [{ label: `${x.label} – 95% interval`, value: `${lim[0].toFixed(1)} to ${lim[1].toFixed(1)} per 100,000` }] : [];
    });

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
  const siiToneList = sexes.length > 1 ? sexSeriesTones(siiSeries) : siiTones;
  siiSeries.splice(0, siiSeries.length, ...shortLabels(siiSeries));
  const siiInspect = (tt: number): InspectRow[] =>
    siiSeries.flatMap((x) => {
      const lim = siiLimits.get(`${x.id}|${tt}`);
      return lim ? [{ label: `${x.label} – 95% interval`, value: `${lim[0].toFixed(1)} to ${lim[1].toFixed(1)} per 100,000` }] : [];
    });

  const sexKey = sexes.join("-");
  const yearLabel = (y: number) => String(y);

  return {
    figures: stripFigures,
    foot,
    body: (
      <div className={s.stack}>
        {sexes.map((sex, i) => {
          const groups = groupsBySex[i]!;
          return (
            <section className={s.panel} key={`avoid-rank-${sex}`}>
              <h3 className={t.stageTitle}>
                {sexWord(sex)}, most to least deprived – {when} – per 100,000
              </h3>
              {groups.length > 0 ? (
                <RankBars
                  label={`Avoidable mortality ages 0–74 in each tenth, ${sexLabel(sex)}, ${info.label}, ${context}`}
                  rows={groups.map((g) => ({ id: String(g.group), label: avoidableGroupName(g.group), v: g.value }))}
                  format={(v) => fmtRate(v)}
                />
              ) : (
                <NothingToDraw>No group values are published for the latest year.</NothingToDraw>
              )}
            </section>
          );
        })}
        <section className={s.panel}>
          <h3 className={t.stageTitle}>Most and least deprived – per 100,000</h3>
          {noPoints(rateSeries) ? (
            <NothingToDraw>No rates are available for this selection.</NothingToDraw>
          ) : (
            <TimeChart
              key={`avoid-rate-${place}-${sexKey}`}
              series={rateSeries}
              cadence="annual"
              format={fmtRate}
              axisFormat={fmtRateAxis}
              periodLabel={yearLabel}
              rules={breakRules(vintages.length > 1 ? [...mostBySex, ...leastBySex].flat() : [])}
              seriesTones={rateTones}
              inspect={rateInspect}
              marks
              label={`Avoidable mortality ages 0–74 in the most and least deprived tenths, ${who}, ${info.label}`}
              showTable={false}
            />
          )}
        </section>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            <Term slug="slope-index-of-inequality">Slope index of inequality</Term> – per 100,000
          </h3>
          {noPoints(siiSeries) ? (
            <NothingToDraw>No slope index is published for this selection.</NothingToDraw>
          ) : (
            <TimeChart
              key={`avoid-sii-${place}-${sexKey}`}
              series={siiSeries}
              cadence="annual"
              format={fmtRate}
              axisFormat={fmtRateAxis}
              periodLabel={yearLabel}
              rules={breakRules(siiBySex.flat().length > 1 ? siiBySex.flat() : [])}
              seriesTones={siiToneList}
              inspect={siiInspect}
              marks
              label={`Slope index of inequality in avoidable mortality ages 0–74, ${who}, ${info.label}`}
              showTable={false}
            />
          )}
        </section>
      </div>
    ),
  };
}
