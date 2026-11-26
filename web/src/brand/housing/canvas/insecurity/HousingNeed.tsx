"use client";

/**
 * Domain 08 — Waiting for a Home.
 * Register (stock) and lettings (flow) counted out in squares at one scale, then history charts.
 * Year control lives in HousingExplorer. Never imply a waiting time from register ÷ lettings.
 */

import { useMemo } from "react";
import { BlockSquares, type SquareBlock } from "../../../instrument/BlockSquares";
import { EmptyStage, explorerClasses as t } from "../../..";
import { fmt, fmtFY } from "../../../data";
import { TimeChart } from "../../../instrument/TimeChart";
import type { HousingV1 } from "../../load";
import { fyLabel } from "./periods";
import gen from "../../../energy/generation.module.css";

type Ins = HousingV1["insecurity"];

type Props = {
  insecurity: Ins;
  year: number | null;
};

const PER_SQUARE = 1000; // households per square

export function needYearOptions(insecurity: Ins): { value: string; label: string; year: number }[] {
  const registerByYear = new Map(insecurity.waitingList.map((p) => [Math.floor(p.t + 1e-6), p.v]));
  return insecurity.lettingsBreakdown
    .map((l) => l.t + 1)
    .filter((y) => registerByYear.has(y))
    .sort((a, b) => b - a)
    .map((y) => ({
      value: String(y),
      label: `31 Mar ${y} – lettings ${fyLabel(y - 1)}`,
      year: y,
    }));
}

export function needFoot(insecurity: Ins, year: number | null): {
  definition: string;
  method: string[];
  source: string;
} {
  const opts = needYearOptions(insecurity);
  const latest = opts[0]?.year ?? null;
  const y = year != null && opts.some((o) => o.year === year) ? year : latest;
  const concealed = insecurity.headlines.concealedFamilies;
  return {
    definition:
      "Housing registers are a stock on 31 March. New social lettings are a flow over the financial year ending that day. They measure different things.",
    method: [
      "Registers and lettings are counted out at the same scale (one square = 1,000 households, rounded) so their sizes can be compared. One is never divided by the other to make a waiting time.",
      "Register changes partly reflect who councils allow onto lists.",
      "Some lettings go to existing social tenants; some go to households never on a register.",
      concealed != null
        ? `Census 2021 recorded ${fmt.count(concealed)} concealed families in England — need outside both counts.`
        : "",
    ].filter(Boolean),
    source:
      y != null
        ? `MHCLG – housing registers – social housing lettings – England – 31 March ${y}`
        : "MHCLG – housing registers – social housing lettings – England",
  };
}

export function HousingNeed({ insecurity, year }: Props) {
  const registerByYear = useMemo(
    () => new Map(insecurity.waitingList.map((p) => [Math.floor(p.t + 1e-6), p.v])),
    [insecurity.waitingList],
  );
  const years = useMemo(
    () =>
      insecurity.lettingsBreakdown
        .map((l) => l.t + 1)
        .filter((yr) => registerByYear.has(yr))
        .sort((a, b) => a - b),
    [insecurity.lettingsBreakdown, registerByYear],
  );
  const latest = years[years.length - 1] ?? null;
  const y = year != null && years.includes(year) ? year : latest;
  const register = y != null ? (registerByYear.get(y) ?? null) : null;
  const lets = y != null ? insecurity.lettingsBreakdown.find((l) => l.t === y - 1) ?? null : null;

  const registerSeries = useMemo(
    () => [{ id: "register", label: "Households on registers", points: insecurity.waitingList }],
    [insecurity.waitingList],
  );
  const blocks = useMemo((): SquareBlock[] => {
    if (y == null || register == null || !lets) return [];
    const fy = fyLabel(y - 1);
    return [
      {
        id: "register",
        caption: `On housing registers – 31 March ${y}`,
        head: `31 Mar ${y}`,
        parts: [{ id: "register", label: "On housing registers", v: register, print: "solid" }],
        readout: [{ id: "register", label: "Households on registers", value: fmt.count(register), pattern: "solid" }],
      },
      {
        id: "lettings",
        caption: `New social lettings – ${fy}`,
        head: fy,
        parts: [
          { id: "social", label: "Let at social rent", v: lets.social, print: "solid" },
          { id: "affordable", label: "Let at affordable rent", v: lets.affordable, print: "hatch" },
          { id: "intermediate", label: "Let at intermediate rent", v: lets.intermediate, print: "paper" },
        ],
        readout: [
          { id: "social", label: "Social rent", value: fmt.count(lets.social), pattern: "solid" },
          { id: "affordable", label: "Affordable rent", value: fmt.count(lets.affordable), pattern: "hatch" },
          { id: "intermediate", label: "Intermediate rent", value: fmt.count(lets.intermediate), pattern: "paper" },
          { id: "total", label: "All new lettings", value: fmt.count(lets.total) },
          { id: "general", label: "Of which general needs", value: fmt.count(lets.generalNeeds) },
          { id: "supported", label: "Of which supported housing", value: fmt.count(lets.supported) },
        ],
      },
    ];
  }, [y, register, lets]);
  const lettingsSeries = useMemo(
    () => [{ id: "lettings", label: "New social lettings", points: insecurity.lettings }],
    [insecurity.lettings],
  );

  if (y == null || register == null || !lets) {
    return (
      <EmptyStage label="In preparation">
        Housing register and lettings figures are not loaded for a matching year yet. No estimated figures.
      </EmptyStage>
    );
  }

  return (
    <div className={gen.stack}>
      <section className={gen.panel}>
        <h3 className={t.stageTitle}>Waiting and newly let – England – {y}</h3>
        <BlockSquares
          blocks={blocks}
          per={PER_SQUARE}
          unit="1,000 households"
          head={String(y)}
          label={`${fmt.count(register)} households on housing registers on 31 March ${y}; ${fmt.count(lets.total)} new social lettings in ${fyLabel(y - 1)}. One square per 1,000.`}
        />
      </section>

      <section className={gen.panel}>
        <h3 className={t.stageTitle}>Registers over time – stock on 31 March</h3>
        <TimeChart
          series={registerSeries}
          cadence="annual"
          format={fmt.count}
          axisFormat={fmt.countCompact}
          height={220}
          label="Households on local authority housing registers in England"
        />
      </section>

      <section className={gen.panel}>
        <h3 className={t.stageTitle}>Lettings over time – financial years</h3>
        <TimeChart
          series={lettingsSeries}
          cadence="annual"
          periodLabel={fmtFY}
          format={fmt.count}
          axisFormat={fmt.countCompact}
          height={220}
          label="New social housing lettings in England, financial years"
        />
      </section>
    </div>
  );
}
