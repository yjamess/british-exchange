"use client";

/**
 * Changing Current — Britain's electricity mix, 1920–2025.
 *
 * All fuels: every fuel as a labelled line on one scale; the year follows the pointer.
 * One fuel: the shared TimeChart + primary Follow step.
 */

import { TimeChart, type ChartSeries } from "../instrument/TimeChart";
import { SeriesSurface, type SurfaceRead } from "../template";
import type { YearFuel } from "./generation-model";
import {
  LONG_FUELS,
  hasFuelValue,
  fmtPct,
  fmtTWh,
  longFuel,
  value,
  type Coverage,
  type Layout,
  type LongFuelId,
  type LongYear,
  type Measure,
} from "./long-run";
import { MixLines } from "./MixViews";
import s from "./changing.module.css";

export type CurrentState = {
  measure: Measure;
  layout: Layout;
  year: number;
  group: LongFuelId | null;
  reading: string | null;
};

const fmtV = (measure: Measure) => (measure === "share" ? fmtPct : fmtTWh);

const FUEL_CHART_H = 280;

const MIX_ORDER: LongFuelId[] = ["coal", "oil", "gas", "nuclear", "renewables", "other", "storage", "unallocated"];

export function ChangingCurrent({
  mix,
  state,
  onChange,
  read = "chart",
}: {
  mix: LongYear[];
  detail?: YearFuel[];
  related: Record<string, Coverage>;
  state: CurrentState;
  onChange: (patch: Partial<CurrentState>) => void;
  read?: SurfaceRead;
}) {
  const fuel = state.group ? longFuel(state.group) : null;
  const format = fmtV(state.measure);

  if (fuel) {
    const series: ChartSeries[] = [
      {
        id: fuel.id,
        label: fuel.label,
        points: mix.filter((row) => hasFuelValue(row, fuel.id)).map((row) => ({
          t: row.year,
          v: value(row, fuel.id, state.measure),
        })),
      },
    ];
    return (
      <div className={s.root}>
        <SeriesSurface read={read} series={series} cadence="annual" format={format}>
          <TimeChart
            showTable={false}
            label={`${fuel.label}: UK electricity generation over time`}
            series={series}
            cadence="annual"
            zero
            height={FUEL_CHART_H}
            format={format}
            periodLabel={(t) => String(Math.round(t))}
            rules={[{ id: "selected-year", t: state.year, label: String(state.year), active: true }]}
          />
        </SeriesSurface>
      </div>
    );
  }

  const fuels = MIX_ORDER.map((id) => LONG_FUELS.find((f) => f.id === id)!).filter((f) =>
    mix.some((r) => r.v[f.id] > 0),
  );
  const series: ChartSeries[] = fuels.map((f) => ({
    id: f.id,
    label: f.label,
    points: mix.filter((row) => hasFuelValue(row, f.id)).map((row) => ({ t: row.year, v: value(row, f.id, state.measure) })),
  }));

  return (
    <div className={s.root}>
      <SeriesSurface read={read} series={series} cadence="annual" format={format}>
        <MixLines
          mix={mix}
          measure={state.measure}
          year={state.year}
          onYear={(year) => onChange({ year })}
        />
      </SeriesSurface>
    </div>
  );
}
