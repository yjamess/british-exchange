/**
 * Health › Long-term conditions: QOF recorded disease prevalence, England and NHS regions.
 *
 * Recorded register prevalence only — not true population prevalence. Conditions are never summed.
 * Click a condition to focus it (other rows slide shut), then the region ranks and England over time —
 * same selection pattern as Leading causes of death. No inline readout under the glyph list.
 */

import { RankBars, TimeChart } from "../instrument/TimeChart";
import { GlyphRows, type GlyphKey } from "../instrument/GlyphRows";
import { PEOPLE_GLYPH_PLATES } from "../Plate";
import { FigureRecord, explorerClasses as t, formatSource } from "../template";
import { Term } from "../term";
import s from "../energy/generation.module.css";
import {
  fyLabel,
  qofConditionLabel,
  qofEnglandSeries,
  qofLatestAll,
  qofRegionRanks,
  qofYearGrid,
} from "./health-model";
import { NothingToDraw, gateRows, noPoints, type LoadedRows, type StageParts } from "./health-shared";
import { peopleTerms } from "./terms";

/** Overview: every condition counted; no region or time panel until one is chosen. */
export const QOF_ALL = "all";

const one = (v: number) => v.toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** One patient in 100 on the practice list. */
const PATIENT: GlyphKey = { id: "patient", label: "One patient in 100", src: PEOPLE_GLYPH_PLATES.patient.src };

export function illnessStage({
  condition,
  onCondition,
  data,
}: {
  condition: string;
  /** Clicking a condition's row chooses it; click again returns to every condition. */
  onCondition: (code: string) => void;
  data: LoadedRows;
}): StageParts {
  const focused = condition !== QOF_ALL;
  const label = focused ? qofConditionLabel(condition) : "Long-term conditions";
  const all = qofLatestAll(data.rows);
  const grid = qofYearGrid(data.rows);
  const ranks = focused ? qofRegionRanks(data.rows, condition) : null;
  const series = focused ? qofEnglandSeries(data.rows, condition) : [];
  const chosen = focused ? all.find((r) => r.id === condition) : all[0];
  const span = grid.years.length > 1 ? `${grid.years[0]} to ${grid.years.at(-1)}` : (grid.years[0] ?? "");

  const figures = focused
    ? [
        { label, value: chosen ? `${one(chosen.v)}%` : "—", note: chosen ? `England – ${chosen.year}` : "" },
        {
          label: "Highest region",
          value: ranks?.rows[0] ? `${one(ranks.rows[0].v)}%` : "—",
          note: ranks?.rows[0]?.label ?? "",
        },
        {
          label: "Lowest region",
          value: ranks?.rows.length ? `${one(ranks.rows.at(-1)!.v)}%` : "—",
          note: ranks?.rows.at(-1)?.label ?? "",
        },
      ]
    : [
        {
          label: "Largest register",
          value: chosen ? `${one(chosen.v)}%` : "—",
          note: chosen ? `${chosen.label} – ${chosen.year}` : "",
        },
        { label: "Conditions", value: String(all.length), note: "England GP registers" },
        { label: "Years", value: span || "—", note: "Reporting years" },
      ];

  const foot = (
    <FigureRecord
      source={formatSource("NHS England", "Quality and Outcomes Framework disease prevalence", "England and NHS regions", span)}
      definition="The share of patients on a GP practice list who are on the register for a condition. It counts people diagnosed and recorded by their practice, not everyone who has the condition."
      method={[
        "Each condition is counted out of the patients of the age its register covers, shown on each row (for example 18+ for depression).",
        "A person can be on several registers, so the conditions are not added up.",
      ]}
      terms={peopleTerms("health", "illness")}
      dataHref="/data#people-society"
    />
  );

  const gate = gateRows(data, "Long-term conditions");
  if (gate) return { figures, foot, body: gate };
  if (!all.length) {
    return { figures, foot, body: <NothingToDraw>There are no observations for long-term conditions.</NothingToDraw> };
  }

  return {
    figures,
    foot,
    body: (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            Out of 100 patients – <Term slug="qof-recorded-prevalence">recorded on a GP register</Term> – {all[0]!.year}
          </h3>
          <GlyphRows
            label="Recorded prevalence of each long-term condition, out of 100 patients. Choose a condition to see regions and the England series."
            rows={all.map((r) => ({
              key: r.id,
              label: `${r.label} – ${r.group}`,
              counts: { patient: r.v },
              value: `${one(r.v)} in 100`,
            }))}
            glyphs={[PATIENT]}
            unit="Each figure – one patient in 100"
            size={22}
            labels="name"
            selected={focused ? condition : null}
            focusId={focused ? condition : null}
            onSelect={(id) => onCondition(id === condition ? QOF_ALL : id)}
          />
          {focused ? (
            <button type="button" className={t.textButton} onClick={() => onCondition(QOF_ALL)}>
              Show every condition
            </button>
          ) : null}
        </section>
        {focused ? (
          <>
            <section className={s.panel}>
              <h3 className={t.stageTitle}>
                {label} by NHS region – {ranks ? fyLabel(ranks.year) : "latest"} – %
              </h3>
              {ranks?.rows.length ? (
                <RankBars
                  label={`${label} recorded prevalence by NHS region, ${fyLabel(ranks.year)}`}
                  rows={ranks.rows}
                  format={(v) => `${one(v)}%`}
                />
              ) : (
                <NothingToDraw>No regional values are published for this condition.</NothingToDraw>
              )}
            </section>
            <section className={s.panel}>
              <h3 className={t.stageTitle}>{label} – England – recorded prevalence</h3>
              {noPoints(series) ? (
                <NothingToDraw>No England series is published for this condition.</NothingToDraw>
              ) : (
                <TimeChart
                  key={`qof-illness-${condition}`}
                  series={series}
                  cadence="annual"
                  periodLabel={fyLabel}
                  format={(v) => `${one(v)}%`}
                  axisFormat={(v) => one(v)}
                  marks
                  label={`${label} recorded prevalence, England, over time`}
                  showTable={false}
                />
              )}
            </section>
          </>
        ) : null}
      </div>
    ),
  };
}
