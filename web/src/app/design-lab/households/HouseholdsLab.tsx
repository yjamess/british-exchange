"use client";

/**
 * People › Households & family life — numbered visual lab (2026-12-06). Lab only.
 *
 * Seven studies drawn from the validated series (releases 361, 376–382, 391). Honesty rules hold in every study:
 * no simulated households or invented relationships; every square, room or cell is a share of a named
 * whole printed beside it; survey estimates are never joined to census counts; unpublished years stay
 * visible as gaps. Winners are rebuilt on the Explorer shell when the owner picks them (lab-to-explorer port).
 */

import Link from "next/link";
import s from "../housing-inspo/inspo.module.css";
import c from "../economy-counted/counted.module.css";
import a from "../economy-anatomy/anatomy.module.css";
import type { LabData } from "./data";
import { DoorAndPerson, HouseholdSection, HundredChildren, ParentsByAge } from "./StudiesA";
import { AloneMirror, RegionSizes, VowCalendar } from "./StudiesB";
import { PlatesBoard } from "./PlatesBoard";
import { ChildrenRows, FullHome, FullHomeRows, SizeGrid } from "./StudiesC";
import { HouseholdsFieldGuide } from "./HouseholdsFieldGuide";

export function HouseholdsLab({ data }: { data: LabData }) {
  return (
    <main className={s.page}>
      <nav>
        <Link href="/design-lab">← Design lab</Link>
        <span>People › Households & family life · Visual lab · live from the Exchange API</span>
      </nav>
      <header className={s.header}>
        <p className={s.eyebrow}>People · Households & family life</p>
        <h1>Who lives together</h1>
        <p className={a.lede}>Plates for household and family life, designed with the owner. Chart studies from 2026-12-06 are set aside below.</p>
      </header>
      <PlatesBoard />
      <p className={c.section}>Round 2 · Households as a whole · 2026-12-09</p>
      <div className={c.grid}>
        <HouseholdsFieldGuide data={data} />
        <FullHome data={data} />
        <FullHomeRows data={data} />
        <ChildrenRows data={data} />
        <SizeGrid data={data} />
      </div>
      <p className={c.section}>Set aside · chart studies, 2026-12-06</p>
      {data.failed.length ? (
        <p className={a.missing}>Incomplete load – these API calls failed after retries, so some studies are missing values: {data.failed.join(", ")}.</p>
      ) : null}
      <ul className={a.cadence}>
        <li><b>Dense statistical</b> – many values on one grid</li>
        <li><b>Illustrated stage</b> – a picture measured from the data</li>
        <li><b>Quiet analytical</b> – one plain instrument</li>
      </ul>

      <p className={c.section}>Households</p>
      <div className={c.grid}>
        <DoorAndPerson data={data} />
        <RegionSizes data={data} />
      </div>

      <p className={c.section}>Living arrangements</p>
      <div className={c.grid}>
        <HouseholdSection data={data} />
        <ParentsByAge data={data} />
        <AloneMirror data={data} />
      </div>

      <p className={c.section}>Families</p>
      <div className={c.grid}>
        <HundredChildren data={data} />
      </div>

      <p className={c.section}>Partnerships</p>
      <div className={c.grid}>
        <VowCalendar data={data} />
      </div>
    </main>
  );
}
