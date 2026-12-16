/**
 * Health › Life and health: period life expectancy, healthy life expectancy and the derived
 * years in poor health, for the United Kingdom and the four nations, over time.
 *
 * A plain function that returns the figures, foot and body of one stage. The canvas keeps the frame.
 * Rules: docs/handover-people-04-health.md "Explorer display rules for Wave A".
 *
 * Sex is multi-select (females / males, default both). When both are on, each place gets one line
 * per sex (`place:sex`), so the legend reads e.g. "England – Females".
 */

import { ChangeRows, RankBars, TimeChart, type ChartSeries, type InspectRow } from "../instrument/TimeChart";
import { shortLabels } from "../instrument/labels";
import { FigureRecord, explorerClasses as t, formatSource } from "../template";
import s from "../energy/generation.module.css";
import type { Observation } from "@/lib/api";
import {
  ageLabel,
  fmtAxis,
  fmtYears,
  formatSexesLabel,
  hleLimits,
  hleSeries,
  latestOf,
  lifePlacesLabel,
  lifeSeries,
  poorHealthSeries,
  sexSeriesTones,
  spanOfWindows,
  windowLabel,
  withSexLabel,
  type LifeAge,
  type LifeMeasure,
  type LifePlaces,
  type LifeSex,
} from "./health-model";
import { NothingToDraw, noPoints, type StageParts } from "./health-shared";
import { peopleTerms } from "./terms";

const UK = "K02000001";

/** Build the active measure for every selected sex, tagged so both can share one chart. */
function measureSeries(
  measure: LifeMeasure,
  sexes: LifeSex[],
  atBirth: Observation[],
  nations: Observation[],
  hle: Observation[],
  age: LifeAge,
  places: LifePlaces,
): ChartSeries[] {
  const out: ChartSeries[] = [];
  for (const sex of sexes) {
    const life = lifeSeries(atBirth, nations, sex, age);
    const healthy = hleSeries(hle, sex, age);
    const poor = poorHealthSeries(life, healthy);
    const base = measure === "life" ? life : measure === "healthy" ? healthy : poor;
    out.push(...withSexLabel(places === "uk" ? base.filter((x) => x.id === UK) : base, sex));
  }
  return shortLabels(out);
}

/**
 * One split bar per place and sex at the newest window both series share: the whole bar is life
 * expectancy, the solid part healthy life expectancy, the hatched rest the years in poor health.
 */
function splitRows(
  sexes: LifeSex[],
  atBirth: Observation[],
  nations: Observation[],
  hle: Observation[],
  age: LifeAge,
  places: LifePlaces,
) {
  const rows: { id: string; label: string; v: number; part: number; sub: string; t: number }[] = [];
  let window: number | null = null;
  for (const sex of sexes) {
    const life = lifeSeries(atBirth, nations, sex, age);
    const healthy = hleSeries(hle, sex, age);
    for (const le of life) {
      if (places === "uk" && le.id !== UK) continue;
      const h = healthy.find((x) => x.id === le.id);
      if (!h) continue;
      const hByT = new Map(h.points.map((p) => [p.t, p.v]));
      const shared = [...le.points].reverse().find((p) => hByT.has(p.t));
      if (!shared) continue;
      const good = hByT.get(shared.t)!;
      window = window == null ? shared.t : Math.max(window, shared.t);
      rows.push({
        id: `${le.id}:${sex}`,
        label: `${le.label} – ${sex === "female" ? "Females" : "Males"}`,
        v: shared.v,
        part: good,
        sub: `${good.toFixed(1)} healthy – ${(shared.v - good).toFixed(1)} poor`,
        t: shared.t,
      });
    }
  }
  // Keep only rows of the newest shared window, so every bar is the same three years.
  return {
    window,
    rows: shortLabels(rows.filter((r) => r.t === window).map((r) => ({ id: r.id, label: r.label, v: r.v, part: r.part, sub: r.sub }))),
  };
}

export function lifeStage({
  measure,
  sexes,
  age,
  atBirth,
  nations,
  hle,
  places,
}: {
  measure: LifeMeasure;
  sexes: LifeSex[];
  age: LifeAge;
  atBirth: Observation[];
  nations: Observation[];
  hle: Observation[];
  places: LifePlaces;
}): StageParts {
  const who = formatSexesLabel(sexes);
  const where = lifePlacesLabel(places);
  const series = measureSeries(measure, sexes, atBirth, nations, hle, age, places);
  const split = splitRows(sexes, atBirth, nations, hle, age, places);
  const span = spanOfWindows(series);

  // Strip: UK latest for females and males of the active measure, plus the male − female gap
  // when both sexes are drawn (honest and useful; no inventing a third measure).
  const ukOf = (sex: LifeSex) => {
    const life = lifeSeries(atBirth, nations, sex, age);
    const healthy = hleSeries(hle, sex, age);
    const poor = poorHealthSeries(life, healthy);
    const from = measure === "life" ? life : measure === "healthy" ? healthy : poor;
    return latestOf(from.find((x) => x.id === UK));
  };
  const female = ukOf("female");
  const male = ukOf("male");
  const both = sexes.includes("female") && sexes.includes("male");
  // Figure notes say only the period (and that the figure is the UK when nations are drawn).
  const noteOf = (p: { t: number } | null) => {
    const when = p ? windowLabel(p.t) : "";
    return places === "nations" ? (when ? `United Kingdom – ${when}` : "United Kingdom") : when;
  };
  const figures = both
    ? [
        { label: "Females", value: female ? fmtYears(female.v) : "—", note: noteOf(female) },
        { label: "Males", value: male ? fmtYears(male.v) : "—", note: noteOf(male) },
        {
          label: "Gap",
          value: female && male && female.t === male.t ? fmtYears(Math.abs(female.v - male.v)) : "—",
          note:
            female && male && female.t === male.t
              ? female.v === male.v
                ? "No gap"
                : female.v > male.v
                  ? "Females ahead"
                  : "Males ahead"
              : "",
        },
      ]
    : (() => {
        const sex = sexes[0]!;
        const p = ukOf(sex);
        const label =
          measure === "life" ? "Life expectancy" : measure === "healthy" ? "Healthy life expectancy" : "Years in poor health";
        const other =
          measure === "life"
            ? latestOf(hleSeries(hle, sex, age).find((x) => x.id === UK))
            : latestOf(lifeSeries(atBirth, nations, sex, age).find((x) => x.id === UK));
        const life = lifeSeries(atBirth, nations, sex, age);
        const pPoor = latestOf(poorHealthSeries(life, hleSeries(hle, sex, age)).find((x) => x.id === UK));
        return [
          { label, value: p ? fmtYears(p.v) : "—", note: noteOf(p) },
          {
            label: measure === "life" ? "Healthy life expectancy" : "Life expectancy",
            value: other ? fmtYears(other.v) : "—",
            note: noteOf(other),
          },
          { label: "Years in poor health", value: pPoor ? fmtYears(pPoor.v) : "—", note: noteOf(pPoor) },
        ];
      })();

  // Life expectancy also draws the healthy/poor split bars, and years in poor health is worked out from
  // both ONS series, so those sources name both publications.
  const source =
    measure === "healthy"
      ? formatSource("ONS", "Healthy life expectancy, UK", where, span)
      : formatSource(
          "ONS",
          measure === "life"
            ? "National life tables; Healthy life expectancy, UK"
            : "National life tables; Healthy life expectancy, UK; years in poor health worked out by British Exchange",
          where,
          span,
        );

  const overlap = "Each point covers three years, so neighbouring points overlap by two.";
  const hleCaution =
    "Healthy life expectancy is based on how people rate their own health in a survey. A method change in December 2024 revised the whole series, so it can't be compared with earlier releases.";
  const hleInterval =
    "The 95% interval on each point is the uncertainty around the survey estimate, not a best/worst case for an individual. Hover or arrow through a point to read it.";
  const poorNoInterval =
    "No interval is shown: subtracting the two published ranges would invent a false one.";
  const foot = (
    <FigureRecord
      source={source}
      definition={
        measure === "life"
          ? "Life expectancy is how long a person of this age would live if today's death rates stayed the same. It is not a forecast."
          : measure === "healthy"
            ? "Healthy life expectancy is the average years a person of this age would spend in good health if today's death rates and self-rated health stayed the same. It is not a forecast for one person."
            : "Years in poor health is life expectancy minus healthy life expectancy. British Exchange works it out; ONS does not publish it."
      }
      method={[
        overlap,
        ...(measure === "life" && split.rows.length > 0
          ? ["In the bars, years in poor health is life expectancy minus healthy life expectancy, worked out by British Exchange."]
          : []),
        ...(measure === "healthy" ? [hleInterval] : []),
        ...(measure === "poor" ? [poorNoInterval] : []),
        ...(measure !== "life" || split.rows.length > 0 ? [hleCaution] : []),
      ]}
      terms={peopleTerms("health", measure === "life" ? "life" : measure === "healthy" ? "healthy" : "poor")}
      dataHref="/data#people-society"
    />
  );

  if (series.length === 0 || noPoints(series)) {
    return {
      figures,
      foot,
      body: (
        <NothingToDraw>
          {measure === "life"
            ? "Life expectancy is not loaded from the cloud yet."
            : measure === "healthy"
              ? "Healthy life expectancy is not loaded from the cloud yet."
              : "Years in poor health needs both life expectancy and healthy life expectancy, and one of them is not loaded from the cloud yet."}
        </NothingToDraw>
      ),
    };
  }

  // Limits keyed by place|year per sex; series ids are place:sex.
  const limitsBySex = new Map(sexes.map((sex) => [sex, hleLimits(hle, sex, age)] as const));
  const inspect = (tt: number): InspectRow[] =>
    measure === "healthy"
      ? series.flatMap((x) => {
          const colon = x.id.lastIndexOf(":");
          const place = colon >= 0 ? x.id.slice(0, colon) : x.id;
          const sex = (colon >= 0 ? x.id.slice(colon + 1) : sexes[0]) as LifeSex;
          const lim = limitsBySex.get(sex)?.get(`${place}|${tt}`);
          return lim ? [{ label: `${x.label} – 95% interval`, value: `${lim[0].toFixed(1)} to ${lim[1].toFixed(1)} years` }] : [];
        })
      : measure === "poor"
        ? [{ label: "Derived by British Exchange", value: "No interval" }]
        : [];

  const sexKey = sexes.join("-");
  // Then and now: each drawn line's first window against its newest, only where every line shares both.
  const thenNow = (() => {
    const ends = series.map((x) => ({ x, a: x.points[0], b: x.points.at(-1) }));
    const a = ends[0]?.a?.t;
    const b = ends[0]?.b?.t;
    if (a == null || b == null || a === b || ends.some((e) => e.a?.t !== a || e.b?.t !== b)) return null;
    return {
      from: windowLabel(a),
      to: windowLabel(b),
      rows: ends.map((e) => ({ id: e.x.id, label: e.x.label, from: e.a!.v, to: e.b!.v })),
    };
  })();
  const title =
    measure === "life" ? "Life expectancy – years" : measure === "healthy" ? "Healthy life expectancy – years" : "Years in poor health";

  return {
    figures,
    foot,
    body: (
      <div className={s.stack}>
        {measure === "life" && split.window != null && split.rows.length > 0 ? (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Years in good and poor health – {windowLabel(split.window)}
            </h3>
            <RankBars
              key={`split-${sexKey}-${age}-${places}`}
              rows={split.rows}
              partKey={{ part: "Healthy life expectancy", rest: "Years in poor health" }}
              format={fmtYears}
              label={`Life expectancy ${ageLabel(age)} split into years in good and poor health, ${who}, ${where}, ${windowLabel(split.window)}`}
            />
          </section>
        ) : null}
        <section className={s.panel}>
          <h3 className={t.stageTitle}>{title}</h3>
          <TimeChart
            key={`life-${measure}-${sexKey}-${age}`}
            series={series}
            cadence="annual"
            format={fmtYears}
            axisFormat={fmtAxis}
            periodLabel={windowLabel}
            seriesTones={sexSeriesTones(series)}
            inspect={inspect}
            marks
            label={`${measure === "life" ? "Life expectancy" : measure === "healthy" ? "Healthy life expectancy" : "Years in poor health"} ${ageLabel(age)}, ${who}, over time`}
            showTable={false}
          />
        </section>
        {measure === "life" && thenNow ? (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Then and now – {thenNow.from} and {thenNow.to} – years
            </h3>
            <ChangeRows
              key={`then-now-${sexKey}-${age}-${places}`}
              rows={thenNow.rows}
              fromLabel={thenNow.from}
              toLabel={thenNow.to}
              format={fmtYears}
              axisFormat={fmtAxis}
              label={`Life expectancy ${ageLabel(age)} in ${thenNow.from} and ${thenNow.to}, ${who}, ${where}`}
            />
          </section>
        ) : null}
      </div>
    ),
  };
}
