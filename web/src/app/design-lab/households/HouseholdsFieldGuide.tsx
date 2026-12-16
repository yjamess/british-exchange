"use client";

/**
 * Study 12 — Households field guide (2026-12-09, lab). Owner asked for the Energy field guide pattern
 * (brand/energy/RenewablesFieldGuide.tsx): a specimen wall, click to isolate, the annotated plate rises
 * with a ReadoutCard. Same parts and classes: Plate, AnnotatedPlate, SpecimenDetailRise, ReadoutCard,
 * generation.module.css specimens. Every household in England and Wales, Census 2021 TS003; the nine
 * specimens split the published total exactly. Plates are household groups, never a quantity.
 */

import { useState } from "react";
import { AnnotatedPlate, type PlatePart } from "@/brand/AnnotatedPlate";
import { HOUSEHOLD_PLATES, Plate, type HouseholdPlateId } from "@/brand/Plate";
import { ReadoutCard } from "@/brand/instrument/ReadoutCard";
import { SpecimenDetailRise } from "@/brand/SpecimenDetailRise";
import s from "@/brand/energy/generation.module.css";
import { Missing, Study } from "../economy-anatomy/parts";
import type { LabData } from "./data";

/** Specimen → drawn plate. Types without one show the empty specimen box until a plate is approved. */
const PLATE: Partial<Record<string, HouseholdPlateId>> = {
  one: "one",
  couple: "couple",
  children: "children",
  lone: "lone",
  generations: "generations",
  sharers: "sharers",
};
const anchorsFor = (id: HouseholdPlateId) => `/brand/plates/f-household-${id}.anchors.json`;

const CHILD_GLOSS = "Under 16, or 16 to 18 and in full-time education, living with a parent.";
const FAMILY_HANDS = "Joined hands: one family – a couple, or a parent and their children.";

/**
 * Named figures on each plate — what each one stands for, in plain words. Not statistics.
 * Listed left to right as the figures appear in the image (the scene is mirrored, so scene +x is image left).
 */
const PARTS: Partial<Record<HouseholdPlateId, PlatePart[]>> = {
  one: [{ key: "person", label: "One person", gloss: "Lives alone: the household is this one person." }],
  couple: [
    { key: "adult-1", label: "Partner", gloss: "Married, in a civil partnership, or living together as a couple." },
    { key: "adult-2", label: "Partner", gloss: "The other half of the couple. No children live with them." },
    { key: "hands", label: "Joined hands", gloss: FAMILY_HANDS },
  ],
  children: [
    { key: "adult-2", label: "Parent", gloss: "One of the couple at the head of the family." },
    { key: "child-2", label: "Dependent child", gloss: CHILD_GLOSS },
    { key: "child-1", label: "Dependent child", gloss: CHILD_GLOSS },
    { key: "adult-1", label: "Parent", gloss: "The other partner in the couple." },
    { key: "hands", label: "Joined hands", gloss: FAMILY_HANDS },
  ],
  lone: [
    { key: "child", label: "Dependent child", gloss: CHILD_GLOSS },
    { key: "parent", label: "Lone parent", gloss: "A mother or father with no partner living in the home." },
    { key: "hands", label: "Joined hands", gloss: FAMILY_HANDS },
  ],
  sharers: [
    { key: "adult-1", label: "Adult sharing", gloss: "Shares the home but is not family to the others." },
    { key: "adult-2", label: "Adult sharing", gloss: "Shares the home but is not family to the others." },
    { key: "adult-3", label: "Adult sharing", gloss: "Shares the home but is not family to the others." },
    { key: "apart", label: "Standing apart", gloss: "No family between them: all students, or all aged 66 and over, living together." },
  ],
  generations: [
    { key: "adult-2", label: "Adult", gloss: "One of the adults in the household." },
    { key: "child", label: "Dependent child", gloss: CHILD_GLOSS },
    { key: "adult-1", label: "Adult", gloss: "One of the adults in the household." },
    { key: "elder", label: "Older relative", gloss: "Another generation, or another family, under the same roof." },
    { key: "stick", label: "Walking stick", gloss: "Marks the older generation in the group." },
  ],
};

const fmtM = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(2)}m` : `${Math.round(v / 1000).toLocaleString("en-GB")}k`);
const fmtN = (v: number) => Math.round(v).toLocaleString("en-GB");

export function HouseholdsFieldGuide({ data }: { data: LabData }) {
  const [focus, setFocus] = useState<string | null>(null);
  const g = data.guide;
  if (!g) return <Missing what="Census 2021 household composition for England and Wales" />;
  const max = Math.max(...g.specimens.map((x) => x.v));
  const selected = focus ? g.specimens.find((x) => x.id === focus) ?? null : null;
  const wall = selected ? [selected] : g.specimens;
  const plateId = selected ? PLATE[selected.id] : undefined;

  return (
    <Study
      n="12"
      tab="Households › Household type"
      title="Households field guide – England and Wales – Census 2021 – households by type"
      register="illustrated"
      from={
        <>
          The Energy field guide pattern for households: nine specimens that split all 24.78 million households exactly (TS003 cells, some summed,
          e.g. married + cohabiting). Click a specimen to isolate it; its plate rises with numbered figures and the published split. Three types have no
          plate yet (grown-up children only, all aged 66+, other related adults) — empty boxes until those plates are approved. Census only; England and
          Wales (Scotland and Northern Ireland publish different tables).
        </>
      }
    >
      <div className={s.stack}>
        <section className={s.panel}>
          <ul
            className={s.specimens}
            data-isolated={selected ? "true" : undefined}
            aria-label={selected ? `${selected.label} – click again to show every type` : "Households by type, England and Wales, Census 2021"}
          >
            {wall.map((x) => {
              const plate = PLATE[x.id];
              const on = focus === x.id;
              return (
                <li key={x.id}>
                  <button
                    type="button"
                    className={s.specimen}
                    data-selected={on ? "true" : undefined}
                    data-active={focus == null || on ? "true" : "false"}
                    onClick={() => setFocus(on ? null : x.id)}
                    aria-pressed={on}
                    aria-label={`${x.label}: ${fmtN(x.v)} households${on ? ". Click again to show every type." : ""}`}
                  >
                    {plate ? (
                      <Plate src={HOUSEHOLD_PLATES[plate].src} fit="contain" className={s.specimenPlate} />
                    ) : (
                      <span className={s.specimenPlate} aria-hidden="true" />
                    )}
                    <span className={`bo-label ${s.specimenName}`}>{x.label}</span>
                    <span className={`bo-fig ${s.specimenShare}`}>{fmtM(x.v)}</span>
                    <span className={s.specimenBar} aria-hidden="true">
                      <i style={{ width: `${(x.v / max) * 100}%` }} />
                    </span>
                    <span className={s.specimenCount}>{((100 * x.v) / g.total).toFixed(1)}% of households</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {selected ? (
          <SpecimenDetailRise replayKey={selected.id}>
            <section className={s.panel} aria-label={`${selected.label} – annotated plate`}>
              <button type="button" className={s.clearFocus} onClick={() => setFocus(null)}>
                Show every type
              </button>
              {(() => {
                const card = (
                  <ReadoutCard
                    placement="inline"
                    head={`${selected.label} – Census 2021`}
                    rows={[
                      { label: "Households", value: fmtN(selected.v) },
                      { label: "Share of all households", value: `${((100 * selected.v) / g.total).toFixed(1)}%` },
                      ...(selected.parts.length > 1 ? selected.parts.map((p) => ({ label: p.label, value: fmtN(p.v) })) : []),
                    ]}
                  />
                );
                return plateId ? (
                  <AnnotatedPlate
                    src={HOUSEHOLD_PLATES[plateId].src}
                    anchors={anchorsFor(plateId)}
                    alt={HOUSEHOLD_PLATES[plateId].alt}
                    parts={PARTS[plateId] ?? []}
                    aside={card}
                  />
                ) : (
                  card
                );
              })()}
            </section>
          </SpecimenDetailRise>
        ) : null}
      </div>
    </Study>
  );
}
