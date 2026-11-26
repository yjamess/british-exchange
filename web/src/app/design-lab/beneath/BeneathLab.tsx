"use client";

import { useState } from "react";
import {
  ControlRow,
  Explorer,
  ExplorerHead,
  FigureRecord,
  FigureStrip,
  MenuControl,
  Stage,
  TimeChart,
  type ExplorerDomain,
} from "@/brand";
import { REF_ICON_PLATES } from "@/brand/Plate";
import { PERIODS, PLACES, payFor, placeLabel, within, type PeriodId, type PlaceId } from "./data";
import { Constellation, SharedClock, Spread, type Context } from "./Evidence";
import { Reference } from "./Reference";
import s from "./beneath.module.css";

const DOMAINS: ExplorerDomain[] = [
  { id: "inflation", title: "Inflation and prices", question: "", plate: REF_ICON_PLATES.economyInflation, status: "ready" },
  { id: "wages", title: "Wages and earnings", question: "What is a week’s work worth?", plate: REF_ICON_PLATES.economyWages, status: "ready" },
  { id: "employment", title: "Employment", question: "", plate: REF_ICON_PLATES.economyEmployment, status: "ready" },
  { id: "household", title: "Household finances", question: "", plate: REF_ICON_PLATES.economyHousehold, status: "ready" },
  { id: "growth", title: "Growth", question: "", plate: REF_ICON_PLATES.economyGrowth, status: "preparation" },
];

const DIRECTIONS = [
  { id: "clock", label: "A – Shared clock" },
  { id: "spread", label: "B – Spread" },
  { id: "constellation", label: "C – Constellation" },
] as const;
type Direction = (typeof DIRECTIONS)[number]["id"];

const gbp = (v: number) => `£${Math.round(v)}`;

export function BeneathLab() {
  const [place, setPlace] = useState<PlaceId>("man");
  const [period, setPeriod] = useState<PeriodId>("2010");
  const [direction, setDirection] = useState<Direction>("clock");
  const ctx: Context = { place, period };
  const t0 = PERIODS.find((p) => p.value === period)!.t0;
  const pay = payFor(place);
  const nominal = within(pay.nominal, t0);
  const real = within(pay.real, t0);
  const last = nominal[nominal.length - 1];

  return (
    <div className={s.page}>
      <div className={s.labBar}>
        <span className="bo-label">Lab – beneath the explorer – placeholder data</span>
        <span className={s.labSwitch} role="group" aria-label="Evidence direction">
          {DIRECTIONS.map((d) => (
            <button key={d.id} aria-pressed={direction === d.id} onClick={() => setDirection(d.id)}>
              {d.label}
            </button>
          ))}
        </span>
      </div>

      <Explorer sector="Economy & Public Finance" indexLabel="Economy index" domains={DOMAINS} active="wages" onSelectDomain={() => {}}>
        <ExplorerHead views={[{ id: "history", label: "History" }, { id: "spread", label: "Spread of pay" }, { id: "data", label: "Data" }]} view="history" />
        <FigureStrip
          figures={[
            { label: "Median weekly pay", value: gbp(last.v), note: `${placeLabel(place)}, April ${last.t}` },
            { label: "Change in a year", value: "+3.9%", note: "Before prices" },
            { label: "In real terms", value: "+0.8%", note: "After prices" },
          ]}
        />
        <ControlRow>
          <MenuControl label="Place" value={place} options={PLACES.map((p) => ({ value: p.value, label: p.label }))} onChange={setPlace} />
          <MenuControl label="Period" value={period} options={PERIODS.map((p) => ({ value: p.value, label: p.label }))} onChange={setPeriod} />
        </ControlRow>
        <Stage
          title={`Median weekly pay, full-time employees – ${placeLabel(place)} – ${PERIODS.find((p) => p.value === period)!.label}`}
          foot={
            <FigureRecord
              source="ONS – Annual Survey of Hours and Earnings – Table 1 – placeholder"
              definition="Middle weekly pay of full-time employee jobs, before tax."
              method="Real terms restated in 2025 prices using CPIH."
            />
          }
        >
          <TimeChart
            series={[
              { id: "nominal", label: "Pay", points: nominal },
              { id: "real", label: "Pay in 2025 prices", points: real },
            ]}
            cadence="annual"
            format={gbp}
            label="Median weekly pay"
            showTable={false}
          />
        </Stage>
      </Explorer>

      <section className={s.evidence} aria-labelledby="evidence-title">
        <header className={s.evHead}>
          <span className="bo-label">Around this figure</span>
          <h2 id="evidence-title" className={s.evTitle}>What else moves with pay</h2>
          <p className={s.evContext}>
            Following <b>{placeLabel(place)}</b> <b>{PERIODS.find((p) => p.value === period)!.label}</b>
          </p>
        </header>
        {direction === "clock" && <SharedClock ctx={ctx} />}
        {direction === "spread" && <Spread ctx={ctx} />}
        {direction === "constellation" && <Constellation ctx={ctx} primary="Median pay" />}
      </section>

      <Reference />
    </div>
  );
}
