"use client";

/**
 * People › Households › Household type › Graphic — the households field guide (owner-approved 2026-12-09).
 * The Energy field guide pattern (energy/RenewablesFieldGuide.tsx): a specimen wall of every household type,
 * click to isolate, the annotated plate rises with a ReadoutCard of the published split. Same parts and
 * classes: Plate, AnnotatedPlate, SpecimenDetailRise, ReadoutCard, generation.module.css specimens.
 * Census 2021 TS003, England and Wales; the specimens split the published total exactly.
 * Plates are household groups (household-glyphs.py), never a quantity.
 */

import { AnnotatedPlate, type PlatePart } from "../AnnotatedPlate";
import { HOUSEHOLD_PLATES, Plate, type HouseholdPlateId } from "../Plate";
import { ReadoutCard } from "../instrument/ReadoutCard";
import { SpecimenDetailRise } from "../SpecimenDetailRise";
import type { HouseholdGuideSpecimen } from "./households-model";
import s from "../energy/generation.module.css";

const plateOf = (id: string): HouseholdPlateId | null => (id in HOUSEHOLD_PLATES ? (id as HouseholdPlateId) : null);
const anchorsFor = (id: HouseholdPlateId) => `/brand/plates/f-household-${id}.anchors.json`;

const CHILD_GLOSS = "Under 16, or 16 to 18 and in full-time education, living with a parent.";
const FAMILY_HANDS = "Joined hands: one family – a couple, or a parent and their children.";

/**
 * Named figures on each plate — what each one stands for, in plain words. Not statistics.
 * Listed left to right as the figures appear in the image (the scene is mirrored, so scene +x is image left).
 */
const PARTS: Record<HouseholdPlateId, PlatePart[]> = {
  one: [{ key: "person", label: "One person", gloss: "Lives alone: the household is this one person." }],
  couple: [
    { key: "adult-2", label: "Partner", gloss: "Married, in a civil partnership, or living together as a couple." },
    { key: "adult-1", label: "Partner", gloss: "The other half of the couple. No children live with them." },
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
  grown: [
    { key: "adult-3", label: "Grown-up child", gloss: "A son or daughter who is no longer a dependent child, still living at home." },
    { key: "adult-2", label: "Parent", gloss: "A couple, or a lone parent, at the head of the family." },
    { key: "adult-1", label: "Parent", gloss: "The other partner. No dependent children live with them." },
    { key: "hands", label: "Joined hands", gloss: FAMILY_HANDS },
  ],
  older: [
    { key: "adult-2", label: "Aged 66 and over", gloss: "Every member of this family is 66 or older." },
    { key: "adult-1", label: "Aged 66 and over", gloss: "Most of these households are an older couple." },
    { key: "hands", label: "Joined hands", gloss: FAMILY_HANDS },
  ],
  sharers: [
    { key: "adult-3", label: "Adult sharing", gloss: "Shares the home but is not family to the others." },
    { key: "adult-2", label: "Adult sharing", gloss: "Shares the home but is not family to the others." },
    { key: "adult-1", label: "Adult sharing", gloss: "Shares the home but is not family to the others." },
    { key: "apart", label: "Standing apart", gloss: "No family between them: all students, or all aged 66 and over, living together." },
  ],
  generations: [
    { key: "adult-2", label: "Adult", gloss: "One of the adults in the household." },
    { key: "child", label: "Dependent child", gloss: CHILD_GLOSS },
    { key: "adult-1", label: "Adult", gloss: "One of the adults in the household." },
    { key: "elder", label: "Older relative", gloss: "Another generation, or another family, under the same roof." },
    { key: "stick", label: "Walking stick", gloss: "Marks the older generation in the group." },
  ],
  related: [
    { key: "adult-2", label: "Relative", gloss: "Related to the other adult, such as a brother or sister." },
    { key: "adult-1", label: "Relative", gloss: "Related, but not a couple or a parent and child, so not a family." },
  ],
};

const fmtM = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(2)}m` : `${Math.round(v / 1000).toLocaleString("en-GB")}k`);
const fmtN = (v: number) => Math.round(v).toLocaleString("en-GB");
const pct = (v: number, total: number) => `${((100 * v) / total).toFixed(1)}%`;

export function HouseholdsFieldGuide({
  total,
  specimens,
  focus,
  onSelect,
}: {
  total: number;
  specimens: HouseholdGuideSpecimen[];
  /** Isolated type id, or null when the full wall is showing. */
  focus: string | null;
  onSelect: (id: string | null) => void;
}) {
  const selected = focus ? (specimens.find((x) => x.id === focus) ?? null) : null;
  const wall = selected ? [selected] : specimens;
  const max = Math.max(...specimens.map((x) => x.v), 1);
  const plateId = selected ? plateOf(selected.plate) : null;
  const card = selected ? (
    <ReadoutCard
      placement="inline"
      head={`${selected.label} – Census 2021`}
      rows={[
        { label: "Households", value: fmtN(selected.v) },
        { label: "Share of all households", value: pct(selected.v, total) },
        ...(selected.parts.length > 1 ? selected.parts.map((p) => ({ label: p.label, value: fmtN(p.v) })) : []),
      ]}
    />
  ) : null;

  return (
    <div className={s.stack}>
      <section className={s.panel}>
        <ul
          className={s.specimens}
          data-isolated={selected ? "true" : undefined}
          aria-label={selected ? `${selected.label} – click again to show every type` : "Households by type, England and Wales, Census 2021"}
        >
          {wall.map((x) => {
            const plate = plateOf(x.plate);
            const on = focus === x.id;
            return (
              <li key={x.id}>
                <button
                  type="button"
                  className={s.specimen}
                  data-selected={on ? "true" : undefined}
                  data-active={focus == null || on ? "true" : "false"}
                  onClick={() => onSelect(on ? null : x.id)}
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
                  <span className={s.specimenCount}>{pct(x.v, total)} of households</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {selected ? (
        <SpecimenDetailRise replayKey={selected.id}>
          <section className={s.panel} aria-label={`${selected.label} – annotated plate`}>
            <button type="button" className={s.clearFocus} onClick={() => onSelect(null)}>
              Show every type
            </button>
            {plateId ? (
              <AnnotatedPlate
                src={HOUSEHOLD_PLATES[plateId].src}
                anchors={anchorsFor(plateId)}
                alt={HOUSEHOLD_PLATES[plateId].alt}
                parts={PARTS[plateId]}
                aside={card}
              />
            ) : (
              card
            )}
          </section>
        </SpecimenDetailRise>
      ) : null}
    </div>
  );
}
