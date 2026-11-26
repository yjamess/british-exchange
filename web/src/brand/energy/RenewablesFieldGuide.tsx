"use client";

/**
 * Domain 06 — Energy field guide specimen grid.
 * Matched plates are illustrative forms only; MW / TWh / % sit as labelled measures.
 * Click a specimen to isolate it (Housing Types / Economy jobs pattern); the annotated
 * plate slides up. Part tags open a function gloss — not invented blade lengths or MW.
 */

import { useEffect, useMemo, useRef } from "react";
import gsap from "gsap";
import { ReadoutCard } from "../instrument/ReadoutCard";
import { AnnotatedPlate, type PlatePart } from "../AnnotatedPlate";
import { ENERGY_TECH_ANCHORS, ENERGY_TECH_PLATES, Plate } from "../Plate";
import { HalftoneMotion, type MotionAtlas } from "../motion";
import {
  FIELD_TECHS,
  fmtGw,
  fmtLoadPct,
  fmtTwh,
  plannedMwForTech,
  type FieldTechId,
  type GuideMeasure,
  type PipelineRow,
} from "./renewables-model";
import s from "./generation.module.css";

/** energy-tech-types.py atlases: 20 frames, 4×5, 500px square. Frame 0 = the still plate. */
const techAtlas = (file: string): MotionAtlas => ({
  src: `/brand/plates/${file}-atlas-4x5-500.jpg`,
  cols: 4,
  rows: 5,
  frames: 20,
  frameWidth: 500,
  frameHeight: 500,
});

/** Loop speed per form: rotors and water move, clouds and sea drift slowly. */
const TECH_MOTION: Record<FieldTechId, { atlas: MotionAtlas; fps: number }> = {
  "offshore-wind": { atlas: techAtlas("e-offshore"), fps: 10 },
  "onshore-wind": { atlas: techAtlas("e-onshore"), fps: 10 },
  solar: { atlas: techAtlas("e-solar"), fps: 4 },
  hydro: { atlas: techAtlas("e-hydro"), fps: 8 },
  bioenergy: { atlas: techAtlas("e-bioenergy"), fps: 6 },
  nuclear: { atlas: techAtlas("e-nuclear"), fps: 5 },
};

/** Named parts + function gloss (form language — not Ready statistics). */
const TECH_PARTS: Record<FieldTechId, PlatePart[]> = {
  "offshore-wind": [
    {
      key: "blade-tip",
      label: "Blade",
      gloss: "Catches the wind and turns the hub — the moving surface that starts the machine.",
    },
    {
      key: "hub",
      label: "Hub and nacelle, where the generator sits",
      gloss: "The nacelle holds the gearbox and generator that turn rotation into electricity.",
    },
    {
      key: "tower",
      label: "Tower",
      gloss: "Lifts the rotor into stronger, steadier wind above the waves.",
    },
    {
      key: "transition-piece",
      label: "Transition piece and access platform",
      gloss: "Joins tower to foundation and gives crews a place to step on and off.",
    },
    {
      key: "monopile",
      label: "Monopile driven into the seabed",
      gloss: "The steel tube that anchors the turbine in the sea bed.",
    },
  ],
  "onshore-wind": [
    {
      key: "blade-tip",
      label: "Blade",
      gloss: "Catches the wind and turns the hub — the moving surface that starts the machine.",
    },
    {
      key: "hub",
      label: "Hub and nacelle, where the generator sits",
      gloss: "The nacelle holds the gearbox and generator that turn rotation into electricity.",
    },
    {
      key: "tower",
      label: "Tower",
      gloss: "Lifts the rotor into stronger wind above the ground.",
    },
    {
      key: "hilltop",
      label: "Hilltop site among fields",
      gloss: "Open ridge sites take freer wind than low ground or built-up land.",
    },
    {
      key: "wind-farm",
      label: "More turbines on the ridge",
      gloss: "A farm is many machines sharing a connection — not one giant rotor.",
    },
  ],
  solar: [
    {
      key: "panel-row",
      label: "Row of panels, tilted to the sun",
      gloss: "Photovoltaic modules face the sun to make direct-current electricity.",
    },
    {
      key: "mounting-frame",
      label: "Mounting frame on legs",
      gloss: "Holds the modules at a fixed tilt clear of the ground.",
    },
    {
      key: "next-row",
      label: "Rows spaced so they do not shade each other",
      gloss: "Gaps keep one row from casting shadow on the next through the day.",
    },
    {
      key: "field",
      label: "Grass left between and under the rows",
      gloss: "The land between arrays stays as ground cover, not a second measure of MW.",
    },
  ],
  hydro: [
    {
      key: "reservoir",
      label: "Reservoir held behind the dam",
      gloss: "Stores water height — the potential energy the turbines will use.",
    },
    {
      key: "dam",
      label: "Concrete dam across the glen",
      gloss: "Holds the reservoir and creates the head of water.",
    },
    {
      key: "spillway",
      label: "Spillway for surplus water",
      gloss: "Lets excess water past the dam when the reservoir is full.",
    },
    {
      key: "penstocks",
      label: "Pipes carrying water down to the turbines",
      gloss: "Guided pipes drop water to the power house under pressure.",
    },
    {
      key: "power-house",
      label: "Power house with the turbines",
      gloss: "Where falling water turns the turbines and generators.",
    },
    {
      key: "river",
      label: "River below the dam",
      gloss: "Water returns to the river after it has done its work.",
    },
  ],
  bioenergy: [
    {
      key: "fuel-store",
      label: "Domes storing wood pellets",
      gloss: "Holds the biomass fuel before it goes to the boiler.",
    },
    {
      key: "conveyor",
      label: "Conveyor to the boiler",
      gloss: "Moves fuel from store into the combustion plant.",
    },
    {
      key: "boiler-house",
      label: "Boiler house",
      gloss: "Burns the fuel to raise steam for the turbines.",
    },
    {
      key: "turbine-hall",
      label: "Turbine hall",
      gloss: "Steam drives the turbines that generate electricity.",
    },
    {
      key: "stack",
      label: "Stack",
      gloss: "Flue for combustion gases after the boiler.",
    },
  ],
  nuclear: [
    {
      key: "dome",
      label: "Containment dome over the reactor",
      gloss: "The last engineered barrier over the reactor — a sealed shell around the core.",
    },
    {
      key: "reactor-building",
      label: "Reactor building",
      gloss: "Houses the reactor and the systems that keep it controlled.",
    },
    {
      key: "turbine-hall",
      label: "Turbine hall",
      gloss: "Steam from the nuclear heat turns the turbines that make electricity.",
    },
    {
      key: "vent-stack",
      label: "Vent stack",
      gloss: "A controlled path for plant gases — not a measure of output on its own.",
    },
    {
      key: "shoreline",
      label: "Coastal site, sea water for cooling",
      gloss: "Seawater cools the condensers; coastal siting is about cooling, not capacity.",
    },
  ],
};

export type GuideSlice = {
  id: FieldTechId;
  label: string;
  nuclear: boolean;
  capacityMw: number | null;
  generationTwh: number | null;
  loadPct: number | null;
  plannedMw: number | null;
};

export function buildGuideSlices(
  year: number,
  capacityMw: (id: FieldTechId) => number | null,
  generationTwh: (id: FieldTechId) => number | null,
  loadPct: (id: FieldTechId) => number | null,
  pipelineRows: PipelineRow[],
): GuideSlice[] {
  return FIELD_TECHS.map((ft) => ({
    id: ft.id,
    label: ft.label,
    nuclear: ft.nuclear,
    capacityMw: capacityMw(ft.id),
    generationTwh: generationTwh(ft.id),
    loadPct: loadPct(ft.id),
    plannedMw: plannedMwForTech(pipelineRows, ft.id),
  }));
}

function measureValue(slice: GuideSlice, measure: GuideMeasure): number | null {
  if (measure === "built") return slice.capacityMw;
  if (measure === "generating") return slice.generationTwh;
  return slice.loadPct;
}

function formatMeasure(slice: GuideSlice, measure: GuideMeasure): string {
  const v = measureValue(slice, measure);
  if (v == null) return "—";
  if (measure === "built") return fmtGw(v);
  if (measure === "generating") return fmtTwh(v);
  return fmtLoadPct(v);
}

function measureShareLabel(measure: GuideMeasure): string {
  if (measure === "built") return "of installed capacity shown";
  if (measure === "generating") return "of generation shown";
  return "of load factor (not a share of a total)";
}

/** Comparative footer: share of the positive values on the wall (not for load %). */
function specimenFooter(
  slice: GuideSlice,
  measure: GuideMeasure,
  total: number,
): string {
  const v = measureValue(slice, measure);
  if (v == null || !(v > 0)) return "No figure for this year";
  if (measure === "running") {
    return slice.nuclear ? "Nuclear stations – published load factor" : "Published load factor";
  }
  if (!(total > 0)) return measureShareLabel(measure);
  const pct = (v / total) * 100;
  return `${pct.toFixed(0)}% ${measureShareLabel(measure)}`;
}

export function RenewablesFieldGuide({
  year,
  measure,
  techId,
  slices,
  onSelect,
}: {
  year: number;
  measure: GuideMeasure;
  /** Focused technology, or null when the full wall is showing. */
  techId: FieldTechId | null;
  slices: GuideSlice[];
  onSelect: (id: FieldTechId | null) => void;
}) {
  const panelRef = useRef<HTMLElement>(null);
  const focused = techId && slices.some((x) => x.id === techId) ? techId : null;
  const selected = focused ? slices.find((x) => x.id === focused)! : null;

  const values = slices
    .map((x) => measureValue(x, measure))
    .filter((v): v is number => v != null && v > 0);
  const max = values.length ? Math.max(...values) : 1;
  const shareTotal =
    measure === "running" ? 0 : values.reduce((a, b) => a + b, 0);

  const wallSlices = useMemo(
    () => (focused ? slices.filter((x) => x.id === focused) : slices),
    [focused, slices],
  );

  // Housing Types-style slide when the annotated panel mounts / tech changes.
  useEffect(() => {
    const el = panelRef.current;
    if (!el || !focused) return;
    const mm = gsap.matchMedia();
    mm.add(
      {
        reduce: "(prefers-reduced-motion: reduce)",
        motion: "(prefers-reduced-motion: no-preference)",
      },
      (ctx) => {
        const { reduce } = ctx.conditions as { reduce: boolean };
        if (reduce) {
          gsap.set(el, { autoAlpha: 1, y: 0 });
          return;
        }
        gsap.fromTo(
          el,
          { autoAlpha: 0, y: 40 },
          { autoAlpha: 1, y: 0, duration: 0.55, ease: "power2.out" },
        );
      },
    );
    return () => mm.revert();
  }, [focused]);

  return (
    <div className={s.stack}>
      <section className={s.panel}>
        <ul
          className={s.specimens}
          data-isolated={focused ? "true" : undefined}
          aria-label={
            focused
              ? `${selected?.label ?? "Technology"} – click again to show every technology`
              : `Energy field guide – ${year} – ${measure}`
          }
        >
          {wallSlices.map((slice) => {
            const plate = ENERGY_TECH_PLATES[slice.id];
            const v = measureValue(slice, measure);
            const bar = v != null && v > 0 ? (v / max) * 100 : 0;
            const on = focused === slice.id;
            return (
              <li key={slice.id}>
                <button
                  type="button"
                  className={s.specimen}
                  data-selected={on ? "true" : undefined}
                  data-active={focused == null || on ? "true" : "false"}
                  onClick={() => onSelect(on ? null : slice.id)}
                  aria-pressed={on}
                  aria-label={`${slice.label}: ${formatMeasure(slice, measure)}${
                    on ? ". Click again to show every technology." : ""
                  }`}
                >
                  {plate && on && TECH_MOTION[slice.id] ? (
                    <span className={s.specimenPlate} aria-hidden="true">
                      <HalftoneMotion
                        atlas={TECH_MOTION[slice.id].atlas}
                        fps={TECH_MOTION[slice.id].fps}
                        cell={2.4}
                        fallbackSrc={plate.src}
                      />
                    </span>
                  ) : plate ? (
                    <Plate src={plate.src} fit="contain" className={s.specimenPlate} />
                  ) : (
                    <span className={s.specimenPlate} aria-hidden="true" />
                  )}
                  <span className={`bo-label ${s.specimenName}`}>
                    {slice.nuclear ? `${slice.label} – low-carbon` : slice.label}
                  </span>
                  <span className={`bo-fig ${s.specimenShare}`}>
                    {formatMeasure(slice, measure)}
                  </span>
                  <span className={s.specimenBar} aria-hidden="true">
                    <i style={{ width: `${bar}%` }} />
                  </span>
                  <span className={s.specimenCount}>
                    {specimenFooter(slice, measure, shareTotal)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {selected ? (
        <section ref={panelRef} className={s.panel} aria-label={`${selected.label} – annotated plate`}>
          <button type="button" className={s.clearFocus} onClick={() => onSelect(null)}>
            Show every technology
          </button>
          <AnnotatedPlate
            src={ENERGY_TECH_PLATES[selected.id]?.src ?? ""}
            anchors={ENERGY_TECH_ANCHORS[selected.id]}
            alt={ENERGY_TECH_PLATES[selected.id]?.alt ?? selected.label}
            parts={TECH_PARTS[selected.id] ?? []}
            aside={
              <ReadoutCard
                placement="inline"
                head={`${selected.label}${selected.nuclear ? " – low-carbon" : ""} – ${year}`}
                rows={[
                  {
                    label: "Installed capacity",
                    value: selected.capacityMw != null ? fmtGw(selected.capacityMw) : "—",
                  },
                  {
                    label: "Annual generation",
                    value:
                      selected.generationTwh != null ? fmtTwh(selected.generationTwh) : "—",
                  },
                  {
                    label: selected.nuclear
                      ? "Load factor – nuclear stations"
                      : "Load factor",
                    value: selected.loadPct != null ? fmtLoadPct(selected.loadPct) : "—",
                  },
                  {
                    label: "Active planning – not yet operating",
                    value: selected.nuclear
                      ? "Not in planning data"
                      : selected.plannedMw != null
                        ? fmtGw(selected.plannedMw)
                        : "—",
                  },
                ]}
              />
            }
          />
        </section>
      ) : null}
    </div>
  );
}
