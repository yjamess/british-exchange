"use client";

/**
 * Domain 05 — How stock changes.
 * Plain reading of MHCLG Live Table 118: net additional dwellings over time, and the
 * published components that make up the selected financial year.
 * Place and year controls live in HousingExplorer.
 */

import { useMemo } from "react";
import { EmptyStage, explorerClasses as t } from "../../..";
import { fmt } from "../../../data";
import { RankBars, TimeChart, type ChartSeries } from "../../../instrument/TimeChart";
import type { HousingV1, SupplyLedgerYear } from "../../load";
import gen from "../../../energy/generation.module.css";

export type SupplyMachineState = {
  place: string;
  /** FY start year (2024 = 2024–25); null = latest. */
  year: number | null;
};

type Props = {
  machine: HousingV1["supplyMachine"];
  state: SupplyMachineState;
  onChange: (next: Partial<SupplyMachineState>) => void;
};

const yearOfRow = (r: SupplyLedgerYear) => Math.floor(r.t + 1e-6);

export function supplyPlaceOptions(machine: HousingV1["supplyMachine"]): { value: string; label: string }[] {
  return machine.places.map((p) => ({ value: p.code, label: p.label }));
}

export function supplyYearOptions(
  machine: HousingV1["supplyMachine"],
  place: string,
): { value: string; label: string }[] {
  const rows = machine.byPlace[place] ?? [];
  return [...rows].reverse().map((r) => ({
    value: String(yearOfRow(r)),
    label: r.status === "provisional" ? `${r.fy} provisional` : r.fy,
  }));
}

export function supplyMachineFoot(
  machine: HousingV1["supplyMachine"],
  state: SupplyMachineState,
): {
  definition: string;
  method: string[];
  source: string;
  dataHref: string;
} {
  const place = machine.places.find((p) => p.code === state.place) ?? machine.places[0] ?? null;
  const rows = place ? (machine.byPlace[place.code] ?? []) : [];
  const years = rows.map(yearOfRow);
  const year =
    state.year != null && years.includes(state.year) ? state.year : (years[years.length - 1] ?? null);
  const row = year != null ? (rows.find((r) => yearOfRow(r) === year) ?? null) : null;
  return {
    definition:
      "Net additional dwellings is how the housing stock changed in a financial year — new homes, conversions and changes of use, minus demolitions, plus a Census adjustment when the publisher publishes one.",
    method: [
      "Identity (Live Table 118 note 1): net = new build + net conversions + net change of use + net other gains − demolitions + Census adjustment.",
      "The line is net additions over time. The bars are that year’s published components; demolitions are shown as losses.",
      "Unit = dwellings. New build here is not the same series as quarterly housebuilding completions.",
      row?.status === "provisional" ? `${row.fy} is marked provisional by the publisher.` : "",
    ].filter(Boolean),
    source: row
      ? `MHCLG – Live Table 118 – ${place?.label ?? "England"} – ${row.fy}${row.status === "provisional" ? " – provisional" : ""}`
      : "MHCLG – Live Table 118 – England and English regions",
    dataHref: "/data#net-additional-dwellings",
  };
}

function pts(
  rows: SupplyLedgerYear[],
  field: keyof SupplyLedgerYear,
  sign: 1 | -1 = 1,
): { t: number; v: number; provisional?: boolean }[] {
  return rows.flatMap((r) => {
    const raw = r[field];
    if (typeof raw !== "number") return [];
    return [
      {
        t: yearOfRow(r),
        v: sign * raw,
        provisional: r.status === "provisional" ? true : undefined,
      },
    ];
  });
}

export function SupplyMachine({ machine, state, onChange }: Props) {
  // onChange kept for API parity with HousingExplorer; year/place are set from outer menus.
  void onChange;

  const place = machine.places.find((p) => p.code === state.place) ?? machine.places[0] ?? null;
  const rows = place ? (machine.byPlace[place.code] ?? []) : [];
  const years = rows.map(yearOfRow);
  const year =
    state.year != null && years.includes(state.year) ? state.year : (years[years.length - 1] ?? null);
  const row = year != null ? (rows.find((r) => yearOfRow(r) === year) ?? null) : null;
  const placeLabel = place?.label ?? "England";

  const netSeries: ChartSeries[] = useMemo(() => {
    const points = pts(rows, "net");
    if (points.length === 0) return [];
    return [{ id: "net", label: "Net additions", points }];
  }, [rows]);

  const componentRows = useMemo(() => {
    if (!row) return [];
    const items: { id: string; label: string; v: number }[] = [];
    if (row.newBuild != null) items.push({ id: "new-build", label: "New build", v: row.newBuild });
    if (row.conversions != null) items.push({ id: "conversions", label: "Net conversions", v: row.conversions });
    if (row.changeOfUse != null) {
      items.push({ id: "change-of-use", label: "Net change of use", v: row.changeOfUse });
    }
    if (row.otherGains != null) items.push({ id: "other-gains", label: "Net other gains", v: row.otherGains });
    if (row.demolitions != null) {
      items.push({ id: "demolitions", label: "Demolitions", v: -row.demolitions });
    }
    if (row.census != null) {
      items.push({
        id: "census",
        label: row.censusLabel ?? "Census adjustment",
        v: row.census,
      });
    }
    return items;
  }, [row]);

  if (rows.length === 0) {
    return (
      <EmptyStage label="In preparation">
        Net additional dwellings are not loaded yet. No estimated figures.
      </EmptyStage>
    );
  }

  return (
    <div className={gen.stack}>
      <section className={gen.panel}>
        <h3 className={t.stageTitle}>
          Net additional dwellings – {placeLabel} – over time
        </h3>
        {netSeries[0] && netSeries[0].points.length >= 2 ? (
          <TimeChart
            series={netSeries}
            cadence="annual"
            format={fmt.count}
            axisFormat={fmt.countCompact}
            zero
            height={300}
            label={`Net additional dwellings, ${placeLabel}`}
            showTable={false}
            rules={
              year != null
                ? [{ id: "year", t: year, label: row?.fy ?? String(year), active: true }]
                : undefined
            }
          />
        ) : (
          <EmptyStage label="No history">Not enough years to draw a line.</EmptyStage>
        )}
      </section>

      <section className={gen.panel}>
        <h3 className={t.stageTitle}>
          What made up the change – {placeLabel}
          {row ? ` – ${row.fy}` : ""}
          {row?.status === "provisional" ? " – provisional" : ""}
        </h3>
        {componentRows.length === 0 || row?.net == null ? (
          <EmptyStage label="No components">
            Component figures for this year are not published.
          </EmptyStage>
        ) : (
          <RankBars
            label={`Net additional dwellings components, ${placeLabel}${row ? `, ${row.fy}` : ""}`}
            rows={componentRows}
            format={fmt.count}
            reference={{ label: "Net additions", v: row.net }}
          />
        )}
      </section>
    </div>
  );
}
