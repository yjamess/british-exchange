/**
 * Health › Avoidable deaths: deaths under 75 that timely prevention or treatment could mostly have
 * avoided, by deprivation, from ONS avoidable-mortality-by-deprivation-ew. England (IMD) and Wales
 * (WIMD) stay separate. One sex at a time.
 *
 * Three panels, each answering its own question:
 *   1. How much higher in deprived areas? Every tenth in the latest year, each bar split into its
 *      published preventable (solid) and treatable (hatched) parts, which add up to the bar.
 *   2. From what? Each cause: the least deprived group's rate solid, the extra in the most deprived
 *      group hatched on top (tenths in England, fifths in Wales).
 *   3. Has the gap moved? A ribbon from the least to the most deprived tenth each year, the tenths
 *      between as hairlines. Nothing joins across a deprivation-index change: lines are keyed pieces
 *      and the ribbon starts again at each change.
 *   4. How many people? Avoidable deaths counted each year as plain labelled columns (no hatch —
 *      the other panels already use solid/hatch splits). Counts add up across tenths and do not
 *      depend on how areas are ranked, so they run unbroken.
 */

import { RankBars, TimeChart, type ChartSeries, type InspectRow } from "../instrument/TimeChart";
import { LabelledColumns } from "../instrument/LabelledColumns";
import { FigureRecord, explorerClasses as t, formatSource } from "../template";
import { Term } from "../term";
import s from "../energy/generation.module.css";
import {
  AVOIDABLE_GROUPS,
  GAP_PLACES,
  avoidableCauses,
  avoidableCounts,
  avoidableGroupName,
  avoidableGroupSegments,
  avoidableIndexVintages,
  avoidableSplit,
  breakRules,
  fmtRate,
  fmtRateAxis,
  type GapPlace,
  type LifeSex,
} from "./health-model";
import { NothingToDraw, gateRows, noPoints, type LoadedRows, type StageParts } from "./health-shared";
import { peopleTerms } from "./terms";

export function avoidableStage({ place, sex, data }: { place: GapPlace; sex: LifeSex; data: LoadedRows }): StageParts {
  const info = GAP_PLACES[place];
  const rows = data.rows;
  const q = { place, sex };

  const vintages = avoidableIndexVintages(rows, q);
  const latest = vintages.at(-1);
  const year = latest?.last;
  const when = year != null ? String(year) : "";

  const split = latest && year != null ? avoidableSplit(rows, q, latest.index, year) : [];
  const most = split.find((g) => g.group === 1);
  const least = split.find((g) => g.group === AVOIDABLE_GROUPS);
  const times = most && least && least.avoidable > 0 ? most.avoidable / least.avoidable : null;
  const hasSplit = split.some((g) => g.preventable != null);

  const causes = avoidableCauses(rows, q);

  const mostSegs = avoidableGroupSegments(rows, q, 1);
  const leastSegs = avoidableGroupSegments(rows, q, AVOIDABLE_GROUPS);
  const middleSegs = Array.from({ length: AVOIDABLE_GROUPS - 2 }, (_, i) => ({
    group: i + 2,
    segs: avoidableGroupSegments(rows, q, i + 2),
  }));
  const counts = avoidableCounts(rows, q);
  const whole = (v: number) => Math.round(v).toLocaleString("en-GB");

  const indexWord = place === "england" ? "Index of Multiple Deprivation" : "Welsh Index of Multiple Deprivation";
  const figures = [
    { label: "Most deprived tenth", value: most ? fmtRate(most.avoidable) : "—", note: when ? `${when} – of areas` : "Of areas" },
    { label: "Least deprived tenth", value: least ? fmtRate(least.avoidable) : "—", note: when ? `${when} – of areas` : "Of areas" },
    { label: "Times as high", value: times ? `${times.toFixed(1)}×` : "—", note: "Most against least deprived areas" },
  ];

  const allYears = [...mostSegs, ...leastSegs].flatMap((x) => x.points.map((p) => p.t));
  const span = allYears.length ? `${Math.min(...allYears)} to ${Math.max(...allYears)}` : "";

  const foot = (
    <FigureRecord
      source={formatSource("ONS", "Socioeconomic inequalities in avoidable mortality in England and Wales", info.label, span)}
      definition="Deaths before age 75 from causes that should not cause death with timely and effective prevention or healthcare, per 100,000 people, age-standardised so groups with different age profiles compare fairly."
      method={[
        `A tenth is one of ten equal groups of small areas (neighbourhoods), not of people, ranked by the ${indexWord}: the most deprived tenth is the poorest-ranked 10% of areas.${place === "wales" ? " Wales publishes causes by fifths, so the causes panel compares fifths." : ""} Someone living in a deprived area is not necessarily deprived themselves.`,
        "Preventable deaths could mostly be avoided by public health and prevention, for example action on smoking, alcohol and vaccination. Treatable deaths could mostly be avoided by timely, effective healthcare. Together they make up the avoidable rate.",
        `Times as high is worked out here: the most deprived tenth's rate divided by the least deprived tenth's. England and Wales measure deprivation in different ways, so the two are not compared.${vintages.length > 1 ? " The index was updated during the period, so the lines break where it changes." : ""}`,
        "Avoidable is the ONS grouping of causes, not a judgement about any one death.",
      ]}
      terms={peopleTerms("health", place === "wales" ? "avoidable-wales" : "avoidable")}
      dataHref="/data#people-society"
    />
  );

  const gate = gateRows(data, "Avoidable mortality by deprivation");
  if (gate) return { figures, foot, body: gate };
  if (!split.length && noPoints(mostSegs) && noPoints(leastSegs)) {
    return { figures, foot, body: <NothingToDraw>There are no observations for this selection.</NothingToDraw> };
  }

  // Each index is its own piece of the line, so a line never joins across an index change. The tenths
  // between come first so the band and hairlines sit under the two edge lines.
  const lineSeries: ChartSeries[] = [
    ...middleSegs.flatMap(({ group, segs }) =>
      segs.map((seg) => ({
        id: `g${group}|${seg.index}`,
        key: `g${group}`,
        role: "context" as const,
        label: avoidableGroupName(group),
        points: seg.points,
      })),
    ),
    ...mostSegs.map((seg) => ({ id: `most|${seg.index}`, key: "most", label: avoidableGroupName(1), points: seg.points })),
    ...leastSegs.map((seg) => ({
      id: `least|${seg.index}`,
      key: "least",
      label: avoidableGroupName(AVOIDABLE_GROUPS),
      points: seg.points,
    })),
  ];
  const band = {
    lo: leastSegs.flatMap((seg) => seg.points),
    hi: mostSegs.flatMap((seg) => seg.points),
    loLabel: avoidableGroupName(AVOIDABLE_GROUPS),
    hiLabel: avoidableGroupName(1),
    label: "Gap between them",
    breaks: mostSegs.slice(1).map((seg) => seg.points[0]!.t),
    readout: false,
  };
  const indexAt = new Map<number, string>();
  for (const seg of mostSegs) for (const p of seg.points) indexAt.set(p.t, seg.index);
  const lo = new Map(band.lo.map((p) => [p.t, p.v]));
  const hi = new Map(band.hi.map((p) => [p.t, p.v]));
  const lineInspect = (tt: number): InspectRow[] => {
    const a = hi.get(tt);
    const b = lo.get(tt);
    const index = indexAt.get(tt);
    return [
      ...(a != null && b != null ? [{ label: "Gap", value: fmtRate(a - b) }] : []),
      ...(index ? [{ label: "Deprivation index", value: index }] : []),
    ];
  };
  // Hairlines only: the ribbon's breaks and the Notes carry the meaning, so no labels pile up over the plot.
  const rules = breakRules(vintages.length > 1 ? mostSegs : []).map((r) => ({ ...r, active: false }));

  return {
    figures,
    foot,
    body: (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            Avoidable deaths before 75, most to least deprived{" "}
            <Term slug="deprivation-decile">tenth of areas</Term> – {when} – per 100,000
          </h3>
          {split.length ? (
            <RankBars
              label={`Avoidable deaths before 75 in each tenth of areas, ${info.label}, ${when}`}
              rows={split.map((g) => ({
                id: String(g.group),
                label: avoidableGroupName(g.group),
                v: g.avoidable,
                ...(g.preventable != null ? { part: g.preventable } : {}),
              }))}
              format={(v) => fmtRate(v)}
              {...(hasSplit ? { partKey: { part: "Preventable", rest: "Treatable" } } : {})}
            />
          ) : (
            <NothingToDraw>No values are published for the latest year.</NothingToDraw>
          )}
        </section>
        {causes ? (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>Causes – {causes.year} – per 100,000</h3>
            <RankBars
              label={`Avoidable deaths before 75 by cause in the least and most deprived ${causes.groupWord}, ${info.label}, ${causes.year}`}
              rows={causes.rows.map((c) => ({
                id: c.id,
                label: c.label,
                v: Math.max(c.most, c.least),
                part: Math.min(c.least, c.most),
                // Two rates in words — not "46 + 126", which looked like a sum to work out.
                sub: `${Math.round(c.least)} in the least deprived, ${Math.round(c.most)} in the most deprived`,
              }))}
              format={(v) => fmtRate(v)}
              partKey={{
                part: `Least deprived ${causes.groupWord} of areas`,
                rest: `Extra in the most deprived ${causes.groupWord} of areas`,
              }}
            />
          </section>
        ) : null}
        <section className={s.panel}>
          <h3 className={t.stageTitle}>Each tenth of areas over time – per 100,000</h3>
          {noPoints(lineSeries) ? (
            <NothingToDraw>No rates are available for this selection.</NothingToDraw>
          ) : (
            <TimeChart
              key={`avoid-${place}-${sex}`}
              series={lineSeries}
              cadence="annual"
              format={fmtRate}
              axisFormat={fmtRateAxis}
              periodLabel={(y) => String(y)}
              rules={rules}
              band={band}
              inspect={lineInspect}
              label={`Avoidable deaths before 75 in each tenth of areas over time, ${info.label}`}
            />
          )}
        </section>
        {counts.length ? (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>Avoidable deaths each year – deaths</h3>
            <LabelledColumns
              columns={counts.map((c) => ({
                id: String(c.year),
                label: String(c.year),
                v: c.total,
                part: c.most,
                head: String(c.year),
              }))}
              format={whole}
              label={`Avoidable deaths before 75 each year, ${info.label}`}
              readoutLabel="All areas"
              readoutAlways
              partMark={false}
              partKey={{ part: avoidableGroupName(1), rest: "Other nine tenths" }}
              height={200}
            />
          </section>
        ) : null}
      </div>
    ),
  };
}
