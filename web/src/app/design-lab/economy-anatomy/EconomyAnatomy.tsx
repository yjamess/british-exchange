"use client";

/**
 * Economy — "The anatomy of an economy". Lab only. Round 3 of the Economy visual lab (2026-11-28).
 *
 * Not a new palette, type system or aesthetic: visual techniques borrowed from economic objects,
 * statistical illustration, technical drawing and financial engraving, so more of the halftone
 * plates behave as data. Each study names its register (dense statistical / illustrated stage /
 * quiet analytical) so the page cadence can vary. One ink, squares not circles, every figure live.
 * Winners are rebuilt on the Explorer shell when the owner picks them (lab-to-explorer port).
 */

import Link from "next/link";
import s from "../housing-inspo/inspo.module.css";
import c from "../economy-counted/counted.module.css";
import a from "./anatomy.module.css";
import type { AnatomyData } from "./data";
import { LostYears, HundredPeople, OutsideWorkforce, WorkingWeek, HouseholdShelf } from "./StudiesA";
import { StudiesB } from "./StudiesB";
import { PayCurve } from "./StudiesC";

export function EconomyAnatomy({ data }: { data: AnatomyData }) {
  return (
    <main className={s.page}>
      <nav>
        <Link href="/design-lab">← Design lab</Link>
        <span>Economy · Visual lab · Round 3 · live from the Exchange API</span>
      </nav>
      <header className={s.header}>
        <p className={s.eyebrow}>Economy · Anatomy</p>
        <h1>The anatomy of an economy</h1>
        <p className={a.lede}>
          Studies for the tabs marked for change. Techniques borrowed from economic objects – receipts, gilt
          certificates, wage ladders, ledgers – so the halftone drawings carry numbers instead of sitting beside
          them. Same ink, same type, same shell.
        </p>
      </header>
      <ul className={a.cadence}>
        <li><b>Dense statistical</b> – many values on one grid</li>
        <li><b>Illustrated stage</b> – plates that count</li>
        <li><b>Quiet analytical</b> – one plain instrument</li>
      </ul>

      <p className={c.section}>Wages</p>
      <div className={c.grid}>
        <LostYears data={data} />
        <PayCurve data={data} />
      </div>

      <p className={c.section}>Employment</p>
      <div className={c.grid}>
        <HundredPeople data={data} />
        <OutsideWorkforce data={data} />
        <WorkingWeek data={data} />
      </div>

      <p className={c.section}>Household finances</p>
      <div className={c.grid}>
        <HouseholdShelf data={data} />
      </div>

      <StudiesB data={data} />
    </main>
  );
}
