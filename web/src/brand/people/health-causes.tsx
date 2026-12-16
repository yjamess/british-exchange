/**
 * Health › Deaths › Leading causes of death: the ONS leading causes (LC codes), England and Wales
 * as two separate places, from `deaths-by-cause-ew` (Nomis NM_161_1, ICD-10 underlying cause).
 *
 * Two panels: every leading cause in one registration year (a plain list, largest first, no rank
 * numbers), and the chosen cause over time with England and Wales as two lines. Rules this view
 * carries (docs/handover-people-04-health.md, section 8, item 7):
 *  - LC41 always keeps its published title and is never called "suicides"; no method of death,
 *    no single-code breakdown, no rate under 20 deaths, no ranking language, a neutral support line;
 *  - England and Wales are never added, and the residents-only England and Wales rate is not read;
 *  - registrations, one source per chart: the all-causes row comes from this same series;
 *  - no national death totals from `deaths-registered-ew` appear here.
 */

import { ChangeRows, RankBars, TimeChart, type InspectRow } from "../instrument/TimeChart";
import { FigureRecord, explorerClasses as t, formatSource } from "../template";
import s from "../energy/generation.module.css";
import {
  CAUSE_ALL,
  CAUSE_LC41,
  CAUSE_NATIONS,
  CAUSE_SUPPORT,
  CAUSE_TOP,
  RATE_WITHHELD,
  causeAllValue,
  causeBars,
  causeYears,
  causeCell,
  causeInfo,
  causeLines,
  causeWithheldYears,
  fmtCount,
  sexLabel,
  type CauseNation,
  type CauseCell,
  type CauseUnit,
  type DeathSex,
} from "./health-model";
import { NothingToDraw, gateRows, noPoints, type LoadedRows, type StageParts } from "./health-shared";
import { peopleTerms } from "./terms";

const dash = "—";
/** Rates are small numbers (a few per 100,000 for some causes), so keep one decimal. */
const fmtCauseRate = (v: number) => v.toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmtCauseRateUnit = (v: number) => `${fmtCauseRate(v)} per 100,000`;

export function causesStage({
  unit,
  nation,
  sex,
  year,
  cause,
  onCause,
  data,
  showAll,
  onShowAll,
}: {
  unit: CauseUnit;
  /** The place the list of causes shows (the lines always show both). */
  nation: CauseNation;
  sex: DeathSex;
  year: number;
  /** An LC code, or "all" for all causes, all ages. */
  cause: string;
  onCause: (code: string) => void;
  data: LoadedRows;
  /** Every leading cause, not only the largest ten. */
  showAll: boolean;
  onShowAll: () => void;
}): StageParts {
  const place = CAUSE_NATIONS.find((n) => n.value === nation)!.label;
  const format = unit === "rate" ? fmtCauseRate : fmtCount;
  const formatWithUnit = unit === "rate" ? fmtCauseRateUnit : (v: number) => `${fmtCount(v)} deaths`;
  const info = causeInfo(data.rows, cause);
  const lines = causeLines(data.rows, cause, sex, unit);
  const { bars, withheld } = causeBars(data.rows, nation, sex, unit, year);
  const withheldYears = unit === "rate" ? causeWithheldYears(data.rows, cause, sex) : [];

  // A withheld rate never reaches the strip as a rate: the count stands there, with the reason.
  const fig = (label: string, cell: CauseCell, note: string) => ({
    label,
    value: cell.withheld ? (cell.deaths == null ? dash : `${fmtCount(cell.deaths)} deaths`) : cell.value == null ? dash : formatWithUnit(cell.value),
    note: cell.withheld ? RATE_WITHHELD : note,
  });
  // With all causes chosen, the first tiles already are all causes, so the third names the largest cause.
  const largest = bars[0];
  const figures = [
    ...CAUSE_NATIONS.map((n) => fig(n.label, causeCell(data.rows, n.code, cause, sex, unit, year), String(year))),
    cause === CAUSE_ALL
      ? {
          label: "Largest cause",
          value: largest ? formatWithUnit(largest.v) : dash,
          note: largest ? largest.label : "",
        }
      : fig(`All causes – ${place}`, causeAllValue(data.rows, nation, sex, unit, year), String(year)),
  ];
  // The largest ten, plus the chosen cause when it sits lower down.
  const shown = showAll ? bars : bars.filter((b, i) => i < CAUSE_TOP || b.id === cause);

  // Then and now: each cause shown in the list against its own rate ten years earlier (or the first year published).
  const allYears = causeYears(data.rows);
  const thenYear = allYears.find((y) => y >= year - 10);
  const thenNow =
    unit === "rate" && thenYear != null && thenYear < year
      ? (() => {
          const before = new Map(causeBars(data.rows, nation, sex, unit, thenYear).bars.map((b) => [b.id, b.v]));
          return shown.filter((b) => before.has(b.id)).map((b) => ({ id: b.id, label: b.label, from: before.get(b.id)!, to: b.v }));
        })()
      : [];

  const years = data.rows.map((r) => Number(r.period_end.slice(0, 4))).filter(Number.isFinite);
  const span = years.length ? `${Math.min(...years)} to ${Math.max(...years)}` : "";
  const source = formatSource("ONS", "Deaths by cause", "England and Wales, separately", span);

  const foot = (
    <FigureRecord
      source={source}
      definition={
        unit === "rate"
          ? "Deaths per 100,000 people from each leading cause, adjusted so England, Wales and different years can be compared fairly."
          : "The number of deaths registered from each leading cause."
      }
      method={[
        "Each death is counted once, under the main cause on the death certificate. The causes overlap in meaning, so they are not added up. Coding rules changed in 2020 and 2022, so some changes between years come from coding.",
        "Where fewer than 20 deaths stand behind a rate, or the publisher marks it unreliable, no rate is drawn; the cause is listed under the bars with its number of deaths.",
        "Cancer is one cause here, covering every type. The ONS ranking splits cancers by type, which is why dementia comes first there.",
        `${causeInfo(data.rows, CAUSE_LC41)?.label ?? "Suicide and injury/poisoning of undetermined intent"} is shown under its published title and is not the ONS measure of suicide. Official ONS suicide rates are on Data › Suicides registered, England and Wales. ${CAUSE_SUPPORT}`,
      ]}
      terms={peopleTerms("health", "causes")}
      dataHref="/data#people-society"
    />
  );

  const gate = gateRows(data, "Deaths by cause");
  if (gate) return { figures, foot, body: gate };
  if (bars.length === 0 && withheld.length === 0 && noPoints(lines)) {
    return {
      figures,
      foot,
      body: <NothingToDraw>There are no observations for this selection. Gaps stay visible; the Exchange does not estimate.</NothingToDraw>,
    };
  }

  // A year with no rate point because the rate is withheld says so, with the count that stays visible.
  const inspect = (tt: number): InspectRow[] =>
    withheldYears
      .filter((w) => w.year === tt)
      .map((w) => ({ label: w.place, value: `${RATE_WITHHELD}; ${w.deaths == null ? "count not published" : `${fmtCount(w.deaths)} deaths registered`}` }));

  const unitWords = unit === "rate" ? "per 100,000" : "deaths registered";

  return {
    figures,
    foot,
    body: (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            {unit === "rate" ? "Leading causes of death – per 100,000" : "Leading causes of death – deaths"}
          </h3>
          {bars.length > 0 ? (
            <RankBars
              label={`Leading causes of death, ${place}, ${sexLabel(sex)}, ${year}, ${unitWords}`}
              rows={shown.map((b) => ({ ...b, active: b.id === cause }))}
              format={format}
              onSelect={(id) => onCause(id === cause ? CAUSE_ALL : id)}
              focusId={cause === CAUSE_ALL ? null : cause}
            />
          ) : (
            <NothingToDraw>No leading-cause figures are published for {place} in {year}.</NothingToDraw>
          )}
          {unit === "rate" && withheld.length > 0 ? (
            <p className={t.tableNote}>
              Too few deaths for a rate:{" "}
              {withheld.map((w) => `${w.label} (${w.deaths == null ? "count not published" : `${fmtCount(w.deaths)} deaths`})`).join("; ")}.
            </p>
          ) : null}
          {!showAll && bars.length > shown.length ? (
            <button type="button" className={t.textButton} onClick={onShowAll}>
              Show all {bars.length} causes
            </button>
          ) : null}
          {cause !== CAUSE_ALL ? (
            <button type="button" className={t.textButton} onClick={() => onCause(CAUSE_ALL)}>
              Show every cause
            </button>
          ) : null}
        </section>
        {thenNow.length ? (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Then and now – {thenYear} and {year} – per 100,000
            </h3>
            {/* A picked cause keeps its own row; the rest slide shut (ChangeRows focusId). */}
            <ChangeRows
              key={`causes-then-now-${nation}-${sex}-${year}`}
              rows={thenNow}
              focusId={cause === CAUSE_ALL ? null : cause}
              fromLabel={String(thenYear)}
              toLabel={String(year)}
              format={fmtCauseRate}
              axisFormat={(v) => String(Math.round(v))}
              label={`Death rate by leading cause, ${place}, ${thenYear} and ${year}`}
            />
          </section>
        ) : null}
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            {info?.label ?? "Chosen cause"} – {unit === "rate" ? "per 100,000" : "deaths"}
          </h3>
          {noPoints(lines) ? (
            <NothingToDraw>No figures are published over time for this cause and selection.</NothingToDraw>
          ) : (
            <TimeChart
              key={`causes-${cause}-${sex}-${unit}`}
              series={lines}
              cadence="annual"
              format={formatWithUnit}
              axisFormat={format}
              inspect={inspect}
              marks
              label={`${info?.label ?? "Cause"}, ${sexLabel(sex)}, England and Wales separately, over time`}
              showTable={false}
            />
          )}
          {withheldYears.length > 0 ? (
            <p className={t.tableNote}>
              {RATE_WITHHELD}, so these years have no point:{" "}
              {withheldYears.map((w) => `${w.place} ${w.year} (${w.deaths == null ? "count not published" : `${fmtCount(w.deaths)} deaths`})`).join("; ")}.
            </p>
          ) : null}
          {cause !== CAUSE_ALL ? (
            <button type="button" className={t.textButton} onClick={() => onCause(CAUSE_ALL)}>
              Show all causes
            </button>
          ) : null}
          {cause === CAUSE_LC41 ? <p className={t.tableNote}>{CAUSE_SUPPORT}</p> : null}
        </section>
      </div>
    ),
  };
}
