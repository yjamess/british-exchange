"use client";

/**
 * People › Migration — numbered visual lab (2026-12-01). Lab only.
 *
 * Eleven studies for the tabs the owner opened for change. Every figure is live from the
 * Exchange API. Honesty rules hold in every study: no international routes or arcs (there is
 * no country-to-country data after 2019, and nationality is not origin); stocks never move;
 * visa grants are never people; the 2.02 survey is never joined to the admin series.
 * Winners are rebuilt on the Explorer shell when the owner picks them (lab-to-explorer port).
 */

import Link from "next/link";
import s from "../housing-inspo/inspo.module.css";
import c from "../economy-counted/counted.module.css";
import a from "../economy-anatomy/anatomy.module.css";
import type { LabData } from "./data";
import { PlaceFlows, TwoWayLedger, AgeProfile } from "./StudiesBritain";
import { UnusualBirthplace, ArrivalLayers } from "./StudiesResidents";
import { BornLiving } from "./StudyBornLiving";
import { BornLivingB } from "./StudyBornLiving14b";
import { BornLivingC } from "./StudyBornLiving14c";
import { MirroredLedger, AgeByPeriod, ThreeCounts, EarlierRecords } from "./StudiesInternational";

export function MigrationLab({ data }: { data: LabData }) {
  return (
    <main className={s.page}>
      <nav>
        <Link href="/design-lab">← Design lab</Link>
        <span>People › Migration · Visual lab · live from the Exchange API</span>
      </nav>
      <header className={s.header}>
        <p className={s.eyebrow}>People · Migration</p>
        <h1>Who moves, and where</h1>
        <p className={a.lede}>
          Round 2 (owner picks, 2026-12-01): 3, 5, 6, 9, 10 and 11 kept; 8 pushed further; 12 and 13 replace the
          matrices (01, 02) and the age grid (04); 07 dropped. Every figure is live. No routes are drawn between countries, and nothing that counts residents moves.
        </p>
      </header>
      {data.failed.length ? (
        <p className={a.missing}>Incomplete load – these API calls failed after retries, so some studies are missing values: {data.failed.join(", ")}.</p>
      ) : null}
      <ul className={a.cadence}>
        <li><b>Dense statistical</b> – many values on one grid</li>
        <li><b>Illustrated stage</b> – a place-shaped picture</li>
        <li><b>Quiet analytical</b> – one plain instrument</li>
      </ul>

      <p className={c.section}>Within Britain</p>
      <div className={c.grid}>
        <TwoWayLedger data={data} />
        <PlaceFlows data={data} />
        <AgeProfile data={data} />
      </div>

      <p className={c.section}>Residents</p>
      <div className={c.grid}>
        <BornLiving data={data} />
        <BornLivingB data={data} />
        <BornLivingC data={data} />
        <UnusualBirthplace data={data} />
        <ArrivalLayers data={data} />
      </div>

      <p className={c.section}>International and Nationalities</p>
      <div className={c.grid}>
        <MirroredLedger data={data} />
        <AgeByPeriod data={data} />
        <ThreeCounts data={data} />
      </div>

      <p className={c.section}>Earlier records</p>
      <div className={c.grid}>
        <EarlierRecords data={data} />
      </div>
    </main>
  );
}
