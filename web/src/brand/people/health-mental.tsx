/**
 * Health › Mental health: ONS suicides (rate and counts), APMS common mental conditions by type,
 * and QOF GP registers for depression / severe mental health / dementia.
 *
 * Suicide is not a proxy for overall mental health. APMS ≠ QOF. Method of death is never shown.
 * Samaritans: 116 123.
 */

import { RankBars, TimeChart, type InspectRow } from "../instrument/TimeChart";
import { FigureRecord, explorerClasses as t, formatSource } from "../template";
import { Term } from "../term";
import s from "../energy/generation.module.css";
import {
  CAUSE_SUPPORT,
  apmsCmhcRanks,
  fmtAxis,
  fmtCount,
  fyLabel,
  fySpan,
  latestOf,
  qofConditionLabel,
  qofLatestAll,
  qofEnglandSeries,
  SUICIDE_PLACE_OPTIONS,
  suicideCountSeries,
  suicideLimits,
  suicideRateSeries,
  type DeathSex,
  type MentalMeasure,
} from "./health-model";
import { NothingToDraw, gateRows, noPoints, type LoadedRows, type StageParts } from "./health-shared";
import { peopleTerms } from "./terms";

const fmtPct = (v: number) => `${v.toFixed(1)}%`;
/** Suicide rates are published to one decimal (England 11.1); whole numbers would hide real differences. */
const fmtRate1 = (v: number) => `${v.toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} per 100,000`;

export function mentalStage({
  measure,
  place,
  sex,
  qofCondition,
  suicides,
  apms,
  qof,
}: {
  measure: MentalMeasure;
  place: string;
  sex: DeathSex;
  qofCondition: string;
  suicides: LoadedRows;
  apms: LoadedRows;
  qof: LoadedRows;
}): StageParts {
  if (measure === "cmhc") return cmhcStage({ sex, data: apms });
  if (measure === "qof") return qofMentalStage({ condition: qofCondition, data: qof });
  if (measure === "suicide_count") return suicideCountStage({ place, sex, data: suicides });
  return suicideRateStage({ place, sex, data: suicides });
}

function suicideRateStage({
  place,
  sex,
  data,
}: {
  place: string;
  sex: DeathSex;
  data: LoadedRows;
}): StageParts {
  const placeLabel = SUICIDE_PLACE_OPTIONS.find((o) => o.value === place)?.label ?? place;
  const series = suicideRateSeries(data.rows, place, sex);
  const limits = suicideLimits(data.rows, place, sex);
  const everyone = latestOf(suicideRateSeries(data.rows, place, "all")[0]);
  const female = latestOf(suicideRateSeries(data.rows, place, "female")[0]);
  const male = latestOf(suicideRateSeries(data.rows, place, "male")[0]);
  const years = series.flatMap((x) => x.points.map((p) => p.t));
  const span = years.length
    ? Math.min(...years) === Math.max(...years)
      ? String(years[0])
      : `${Math.min(...years)} to ${Math.max(...years)}`
    : "";

  const figures = [
    { label: "All people", value: everyone ? fmtRate1(everyone.v) : "—", note: everyone ? String(everyone.t) : "" },
    { label: "Females", value: female ? fmtRate1(female.v) : "—", note: female ? String(female.t) : "" },
    { label: "Males", value: male ? fmtRate1(male.v) : "—", note: male ? String(male.t) : "" },
  ];

  const inspect = (tt: number): InspectRow[] => {
    const lim = limits.get(tt);
    return lim
      ? [{ label: "95% interval", value: `${lim[0].toFixed(1)} to ${lim[1].toFixed(1)} per 100,000` }]
      : [];
  };

  const foot = suicideFoot(placeLabel, span, "rate");
  const gate = gateRows(data, "Suicides");
  if (gate) return { figures, foot, body: gate };
  if (noPoints(series)) {
    return { figures, foot, body: <NothingToDraw>There are no observations for this selection.</NothingToDraw> };
  }
  return {
    figures,
    foot,
    body: (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            <Term slug="ons-suicide">Suicide rate</Term> – per 100,000
          </h3>
          <TimeChart
            key={`suicide-rate-${place}-${sex}`}
            series={series}
            cadence="annual"
            format={fmtRate1}
            axisFormat={fmtAxis}
            inspect={inspect}
            marks
            label={`Age-standardised suicide rate, ${placeLabel}`}
            showTable={false}
          />
        </section>
      </div>
    ),
  };
}

function suicideCountStage({
  place,
  sex,
  data,
}: {
  place: string;
  sex: DeathSex;
  data: LoadedRows;
}): StageParts {
  const placeLabel = SUICIDE_PLACE_OPTIONS.find((o) => o.value === place)?.label ?? place;
  const series = suicideCountSeries(data.rows, place, sex);
  const everyone = latestOf(suicideCountSeries(data.rows, place, "all")[0]);
  const female = latestOf(suicideCountSeries(data.rows, place, "female")[0]);
  const male = latestOf(suicideCountSeries(data.rows, place, "male")[0]);
  const years = series.flatMap((x) => x.points.map((p) => p.t));
  const span = years.length
    ? Math.min(...years) === Math.max(...years)
      ? String(years[0])
      : `${Math.min(...years)} to ${Math.max(...years)}`
    : "";

  const figures = [
    { label: "All people", value: everyone ? fmtCount(everyone.v) : "—", note: everyone ? String(everyone.t) : "" },
    { label: "Females", value: female ? fmtCount(female.v) : "—", note: female ? String(female.t) : "" },
    { label: "Males", value: male ? fmtCount(male.v) : "—", note: male ? String(male.t) : "" },
  ];

  const foot = suicideFoot(placeLabel, span, "count");
  const gate = gateRows(data, "Suicides registered");
  if (gate) return { figures, foot, body: gate };
  if (noPoints(series)) {
    return { figures, foot, body: <NothingToDraw>There are no observations for this selection.</NothingToDraw> };
  }
  return {
    figures,
    foot,
    body: (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>Suicides registered – deaths</h3>
          <TimeChart
            key={`suicide-count-${place}-${sex}`}
            series={series}
            cadence="annual"
            format={fmtCount}
            axisFormat={(v) => fmtCount(v)}
            marks
            label={`Suicides registered, ${placeLabel}`}
            showTable={false}
          />
        </section>
      </div>
    ),
  };
}

function cmhcStage({ sex, data }: { sex: DeathSex; data: LoadedRows }): StageParts {
  const ranks = apmsCmhcRanks(data.rows, sex);
  const any = ranks?.rows.find((r) => r.id === "any_cmhc");
  const gad = ranks?.rows.find((r) => r.id === "gad");
  const dep = ranks?.rows.find((r) => r.id === "depression");
  const figures = [
    { label: "Any common condition", value: any ? fmtPct(any.v) : "—", note: "Past week – England" },
    { label: "Generalised anxiety", value: gad ? fmtPct(gad.v) : "—", note: "Past week" },
    { label: "Depressive episode", value: dep ? fmtPct(dep.v) : "—", note: "Past week" },
  ];

  const foot = (
    <FigureRecord
      source={formatSource(
        "NHS England",
        "Adult Psychiatric Morbidity Survey",
        "England",
        "2023/4",
      )}
      definition="Past-week prevalence of common mental health conditions among adults in England, assessed in a structured interview."
      method={[
        "One person can have more than one condition, so the named conditions are never added up. Any common condition gives the overall share.",
        "A survey of adults in England, not GP records.",
      ]}
      terms={peopleTerms("health", "mental-cmhc")}
      dataHref="/data#people-society"
    />
  );
  const gate = gateRows(data, "Common mental conditions");
  if (gate) return { figures, foot, body: gate };
  return {
    figures,
    foot,
    body: (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            <Term slug="apms-cmhc">Common mental conditions</Term> – England – past week – percent
          </h3>
          {ranks?.rows.length ? (
            <RankBars
              label={`Common mental health conditions, England, 2023/4 (${sex === "all" ? "all adults" : sex})`}
              rows={ranks.rows}
              format={fmtPct}
            />
          ) : (
            <NothingToDraw>No figures for this selection.</NothingToDraw>
          )}
        </section>
      </div>
    ),
  };
}

function qofMentalStage({ condition, data }: { condition: string; data: LoadedRows }): StageParts {
  const label = qofConditionLabel(condition);
  const series = qofEnglandSeries(data.rows, condition);
  const latest = latestOf(series[0]);
  const first = series[0]?.points[0];
  const years = series.flatMap((x) => x.points.map((p) => p.t));
  const span = fySpan(years);
  // Each register counts patients of its own age group (depression: 18+); the title names it.
  const group = qofLatestAll(data.rows).find((r) => r.id === condition)?.group;
  const figures = [
    { label: "England", value: latest ? `${latest.v.toFixed(2)}%` : "—", note: latest ? fyLabel(latest.t) : "Recorded prevalence" },
    { label: "Earliest", value: first ? `${first.v.toFixed(2)}%` : "—", note: first ? fyLabel(first.t) : "" },
    { label: "Years", value: String(new Set(years).size), note: "Reporting years" },
  ];

  const foot = (
    <FigureRecord
      source={formatSource("NHS England", "Quality and Outcomes Framework disease prevalence", "England", span)}
      definition="Share of a GP practice list on the published clinical register for this condition. Recorded in participating English practices; not a survey estimate."
      method={[
        "Counts people with a diagnosis on a GP register, so it differs from survey estimates of common mental conditions.",
        "Each register is shown on its own; registers are never added together.",
      ]}
      terms={peopleTerms("health", "mental-qof")}
      dataHref="/data#people-society"
    />
  );
  const gate = gateRows(data, "GP registers");
  if (gate) return { figures, foot, body: gate };
  return {
    figures,
    foot,
    body: (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            <Term slug="qof-recorded-prevalence">{label}</Term> – {group === "all ages" || !group ? "patients of all ages" : `patients aged ${group}`} – %
          </h3>
          {noPoints(series) ? (
            <NothingToDraw>No figures for this condition.</NothingToDraw>
          ) : (
            <TimeChart
              key={`qof-mental-${condition}`}
              series={series}
              cadence="annual"
              periodLabel={fyLabel}
              format={(v) => `${v.toFixed(2)}%`}
              axisFormat={fmtAxis}
              marks
              label={`${label} recorded prevalence, England`}
              showTable={false}
            />
          )}
        </section>
      </div>
    ),
  };
}

function suicideFoot(placeLabel: string, span: string, kind: "rate" | "count") {
  return (
    <FigureRecord
      source={formatSource("ONS", "Suicides in England and Wales (registrations)", placeLabel, span)}
      definition={
        kind === "rate"
          ? "Deaths registered as suicide under the ONS definition, as an age-standardised rate per 100,000."
          : "Number of deaths registered as suicide under the ONS National Statistics definition."
      }
      method={[
        "England and Wales only; Scotland and Northern Ireland publish their own figures.",
        "Suicide is not a measure of overall mental health. No method of death is shown.",
        CAUSE_SUPPORT,
      ]}
      terms={peopleTerms("health", "mental")}
      dataHref="/data#people-society"
    />
  );
}
