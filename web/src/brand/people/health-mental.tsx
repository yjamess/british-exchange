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
import { PEOPLE_SOURCE, peopleSource } from "./citations";
import {
  CAUSE_SUPPORT,
  apmsCmhcRanks,
  fmtAxis,
  fmtCount,
  fmtRate,
  latestOf,
  qofConditionLabel,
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
  const latest = latestOf(series[0]);
  const female = latestOf(suicideRateSeries(data.rows, place, "female")[0]);
  const male = latestOf(suicideRateSeries(data.rows, place, "male")[0]);
  const years = series.flatMap((x) => x.points.map((p) => p.t));
  const span = years.length
    ? Math.min(...years) === Math.max(...years)
      ? String(years[0])
      : `${Math.min(...years)} to ${Math.max(...years)}`
    : "";

  const figures = [
    {
      label: sex === "all" ? "All people" : sex === "female" ? "Females" : "Males",
      value: latest ? fmtRate(latest.v) : "—",
      note: latest ? String(latest.t) : placeLabel,
    },
    { label: "Females", value: female ? fmtRate(female.v) : "—", note: female ? String(female.t) : "" },
    { label: "Males", value: male ? fmtRate(male.v) : "—", note: male ? String(male.t) : "" },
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
            <Term slug="ons-suicide">Suicide rate</Term> – {placeLabel} – per 100,000
          </h3>
          <TimeChart
            key={`suicide-rate-${place}-${sex}`}
            series={series}
            cadence="annual"
            format={fmtRate}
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
  const latest = latestOf(series[0]);
  const female = latestOf(suicideCountSeries(data.rows, place, "female")[0]);
  const male = latestOf(suicideCountSeries(data.rows, place, "male")[0]);
  const years = series.flatMap((x) => x.points.map((p) => p.t));
  const span = years.length
    ? Math.min(...years) === Math.max(...years)
      ? String(years[0])
      : `${Math.min(...years)} to ${Math.max(...years)}`
    : "";

  const figures = [
    {
      label: sex === "all" ? "All people" : sex === "female" ? "Females" : "Males",
      value: latest ? fmtCount(latest.v) : "—",
      note: latest ? String(latest.t) : placeLabel,
    },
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
          <h3 className={t.stageTitle}>Suicides registered – {placeLabel} – deaths</h3>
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
    { label: "Any CMHC", value: any ? fmtPct(any.v) : "—", note: "Past week – England" },
    { label: "GAD", value: gad ? fmtPct(gad.v) : "—", note: "Past week" },
    { label: "Depressive episode", value: dep ? fmtPct(dep.v) : "—", note: "Past week" },
  ];

  const foot = (
    <FigureRecord
      source={formatSource(
        "NHS England",
        "Adult Psychiatric Morbidity Survey 2023/4 common mental health conditions",
        "England",
        "2023/4",
      )}
      definition="Past-week prevalence of common mental health conditions among adults in England, assessed with the Clinical Interview Schedule – Revised (CIS-R)."
      method={[
        "Named conditions can co-occur — never add GAD, depression and the others into a total. Use Any CMHC for overall prevalence.",
        "Survey assessment for England adults — not QOF GP registers and not suicide registrations.",
        peopleSource(PEOPLE_SOURCE.healthApms),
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
              label={`Common mental health conditions (CIS-R), England, APMS 2023/4 (${sex === "all" ? "all adults" : sex})`}
              rows={ranks.rows}
              format={fmtPct}
            />
          ) : (
            <NothingToDraw>No APMS condition values are available for this selection.</NothingToDraw>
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
  const years = series.flatMap((x) => x.points.map((p) => p.t));
  const span = years.length
    ? Math.min(...years) === Math.max(...years)
      ? String(years[0])
      : `${Math.min(...years)} to ${Math.max(...years)}`
    : "";
  const figures = [
    { label: "England", value: latest ? `${latest.v.toFixed(2)}%` : "—", note: latest ? String(latest.t) : "Recorded prevalence" },
    { label: "Condition", value: label, note: "QOF register" },
    { label: "Basis", value: "Recorded", note: "Not survey prevalence" },
  ];

  const foot = (
    <FigureRecord
      source={formatSource("NHS England", "Quality and Outcomes Framework disease prevalence", "England", span)}
      definition="Share of a GP practice list on the published clinical register for this condition. Recorded prevalence in participating English practices, not APMS survey prevalence."
      method={[
        "Not a substitute for APMS common mental conditions. Never sum QOF registers.",
        peopleSource(PEOPLE_SOURCE.healthQof),
      ]}
      terms={peopleTerms("health", "mental-qof")}
      dataHref="/data#people-society"
    />
  );
  const gate = gateRows(data, "QOF mental registers");
  if (gate) return { figures, foot, body: gate };
  return {
    figures,
    foot,
    body: (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            <Term slug="qof-recorded-prevalence">{label}</Term> – England – recorded prevalence
          </h3>
          {noPoints(series) ? (
            <NothingToDraw>No England QOF series is available for this condition.</NothingToDraw>
          ) : (
            <TimeChart
              key={`qof-mental-${condition}`}
              series={series}
              cadence="annual"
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
          ? "Deaths registered as suicide under the ONS National Statistics definition, as an age-standardised rate per 100,000 (ESP 2013)."
          : "Number of deaths registered as suicide under the ONS National Statistics definition."
      }
      method={[
        "Not a UK series: Scotland and Northern Ireland are not in this workbook.",
        "Suicide is not a proxy for overall mental health. No method of death is shown.",
        "For survey conditions see Common mental conditions (APMS); for GP registers see GP registers (QOF).",
        CAUSE_SUPPORT,
        peopleSource(PEOPLE_SOURCE.healthSuicides),
      ]}
      terms={peopleTerms("health", "mental")}
      dataHref="/data#people-society"
    />
  );
}
