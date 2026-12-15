/**
 * Health › Long-term conditions: QOF recorded disease prevalence, England and NHS regions.
 *
 * Recorded register prevalence only — not true population prevalence. Conditions are never summed.
 */

import { RankBars, TimeChart } from "../instrument/TimeChart";
import { GlyphRows, type GlyphKey } from "../instrument/GlyphRows";
import { ToneGrid } from "../instrument/ToneGrid";
import { PEOPLE_GLYPH_PLATES } from "../Plate";
import { FigureRecord, explorerClasses as t, formatSource } from "../template";
import { Term } from "../term";
import s from "../energy/generation.module.css";
import { PEOPLE_SOURCE, peopleSource } from "./citations";
import {
  fmtAxis,
  latestOf,
  qofConditionLabel,
  qofEnglandSeries,
  qofLatestAll,
  qofYearGrid,
  qofRegionRanks,
} from "./health-model";
import { NothingToDraw, gateRows, noPoints, type LoadedRows, type StageParts } from "./health-shared";
import { peopleTerms } from "./terms";

const fmtPct = (v: number) => `${v.toFixed(2)}%`;
const one = (v: number) => v.toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** One patient in 100 on the practice list (standing-person plate until a patient plate is drawn). */
const PATIENT: GlyphKey = { id: "patient", label: "One patient in 100", src: PEOPLE_GLYPH_PLATES.resident.src };

export function illnessStage({
  condition,
  data,
}: {
  condition: string;
  data: LoadedRows;
}): StageParts {
  const label = qofConditionLabel(condition);
  const series = qofEnglandSeries(data.rows, condition);
  const ranks = qofRegionRanks(data.rows, condition);
  const latest = latestOf(series[0]);
  const years = series.flatMap((x) => x.points.map((p) => p.t));
  const span = years.length
    ? Math.min(...years) === Math.max(...years)
      ? String(years[0])
      : `${Math.min(...years)} to ${Math.max(...years)}`
    : "";

  const figures = [
    { label: "England", value: latest ? fmtPct(latest.v) : "—", note: latest ? String(latest.t) : "Recorded prevalence" },
    {
      label: "Highest region",
      value: ranks?.rows[0] ? fmtPct(ranks.rows[0].v) : "—",
      note: ranks ? `${ranks.year} – ${ranks.rows[0]?.label ?? ""}` : "",
    },
    {
      label: "Lowest region",
      value: ranks?.rows.length ? fmtPct(ranks.rows[ranks.rows.length - 1]!.v) : "—",
      note: ranks?.rows.length ? `${ranks.year} – ${ranks.rows[ranks.rows.length - 1]!.label}` : "",
    },
  ];

  const foot = (
    <FigureRecord
      source={formatSource("NHS England", "Quality and Outcomes Framework disease prevalence", "England and NHS regions", span)}
      definition="Share of a GP practice list on the published clinical register for this condition. It is diagnosed and recorded prevalence in participating English practices, not true population prevalence."
      method={[
        "Never sum conditions across registers: people can appear on more than one.",
        "Some registers use an age-specific list-size denominator; the Data tab names the one published for each condition.",
        peopleSource(PEOPLE_SOURCE.healthQof),
      ]}
      terms={peopleTerms("health", "illness")}
      dataHref="/data#people-society"
    />
  );

  const gate = gateRows(data, "QOF recorded prevalence");
  if (gate) return { figures, foot, body: gate };
  if (noPoints(series) && !ranks?.rows.length) {
    return {
      figures,
      foot,
      body: <NothingToDraw>There are no observations for this condition.</NothingToDraw>,
    };
  }

  const all = qofLatestAll(data.rows);
  const grid = qofYearGrid(data.rows);

  return {
    figures,
    foot,
    body: (
      <div className={s.stack}>
        {all.length ? (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>Out of 100 patients – {all[0]!.year}</h3>
            <GlyphRows
              label="Recorded prevalence of each long-term condition, out of 100 patients"
              rows={all.map((r) => ({
                key: r.id,
                label: `${r.label} – ${r.group}`,
                counts: { patient: r.v },
                value: `${one(r.v)} in 100`,
                detail: [
                  { label: "Recorded prevalence", value: `${one(r.v)}%` },
                  { label: "Out of patients aged", value: r.group },
                ],
              }))}
              glyphs={[PATIENT]}
              unit="Each figure – one patient in 100"
              size={22}
              labels="name"
            />
          </section>
        ) : null}
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            <Term slug="qof-recorded-prevalence">{label}</Term> – England – recorded prevalence
          </h3>
          {noPoints(series) ? (
            <NothingToDraw>No England series is available for this condition.</NothingToDraw>
          ) : (
            <TimeChart
              key={`qof-${condition}`}
              series={series}
              cadence="annual"
              format={fmtPct}
              axisFormat={(v) => fmtAxis(v)}
              marks
              label={`${label} recorded prevalence, England`}
              showTable={false}
            />
          )}
        </section>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            NHS regions – {ranks ? String(ranks.year) : "latest year"} – recorded prevalence
          </h3>
          {ranks?.rows.length ? (
            <RankBars
              label={`${label} recorded prevalence by NHS commissioning region, ${ranks.year}`}
              rows={ranks.rows}
              format={fmtPct}
            />
          ) : (
            <NothingToDraw>No regional values are published for this condition.</NothingToDraw>
          )}
        </section>
        {grid.rows.length && grid.years.length ? (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>Recorded prevalence by year – %</h3>
            <ToneGrid
              label="Recorded prevalence by condition and year, England"
              rowLabel="Condition"
              rows={grid.rows.map((r) => ({ key: r.id, label: r.label }))}
              cols={grid.years.map((y) => ({ key: y, label: y }))}
              cell={(r, c) => {
                const v = grid.rows[r]!.byYear[grid.years[c]!];
                return v == null ? null : { v };
              }}
              thresholds={[1, 2, 4, 6, 9, 12]}
              format={(v) => `${one(v)}%`}
              cellFormat={one}
              legendTitle="Recorded prevalence – % of patients"
              describe={(r, c, cell) => `${grid.rows[r]!.label} – ${grid.years[c]} – ${cell ? `${one(cell.v)}%` : "no figure"}`}
              readout={(r, c, cell) =>
                cell ? { head: `${grid.rows[r]!.label} – ${grid.years[c]}`, rows: [{ label: "Recorded prevalence", value: `${one(cell.v)}%` }] } : null
              }
            />
          </section>
        ) : null}
      </div>
    ),
  };
}
