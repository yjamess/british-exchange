/**
 * Design lab — homepage composition test.
 *
 * Locked brief:
 * - RIGHT: full-page ASCII map of Britain, with motion
 * - LEFT: brand + headline + quiet copy (Caslon)
 * - Plates: Every perforated silhouette + Nous v9 imprint lanes
 *   (faces are stipple placeholders until you drop in real print art)
 */

import Link from "next/link";
import { LabBritainMap } from "./LabBritainMap";
import { LabImprintPlate } from "./LabImprintPlate";
import styles from "./page.module.css";

const PLATES = [
  {
    label: "Energy",
    href: "/energy",
    lane: "xerox" as const,
    kicker: "Fuel – industry – prices",
    tilt: -6,
  },
  {
    label: "Economy",
    href: "/economy",
    lane: "stipple" as const,
    kicker: "GDP – CPI – labour",
    tilt: 2,
  },
  {
    label: "Housing",
    href: "/housing",
    lane: "manual" as const,
    kicker: "Prices – stock – rent",
    tilt: 7,
  },
] as const;

export default function DesignLabPage() {
  return (
    <div className={styles.page}>
      <LabBritainMap />

      <main className={styles.shell}>
        <p className={styles.kicker}>Design lab – homepage test</p>

        <div className={styles.left}>
          <p className={styles.brand}>Britain Exchange</p>
          <h1 className={styles.title}>How the country lives, works and ages.</h1>
          <p className={styles.lede}>
            Verified UK public data — evidence at every level.
          </p>

          <div className={styles.plates} aria-label="Sector plates">
            {PLATES.map((p) => (
              <LabImprintPlate
                key={p.label}
                label={p.label}
                href={p.href}
                lane={p.lane}
                kicker={p.kicker}
                tilt={p.tilt}
              />
            ))}
          </div>

          <p className={styles.hint}>
            Older homepage sketch (map + imprint plates). The v1 BrandRoot mock is
            at /design-lab/home. Follow / connections chrome: /design-lab/follow.
          </p>

          <Link href="/design-lab/kit" className={styles.back}>
            Component kit: shared charts, maps, instruments →
          </Link>
          <Link href="/design-lab/home" className={styles.back}>
            v1 homepage mock →
          </Link>
          <Link href="/design-lab/follow" className={styles.back}>
            Follow treatments →
          </Link>
          <Link href="/design-lab/palettes" className={styles.back}>
            Colour studies: twelve chart inks →
          </Link>
          <Link href="/design-lab/economy-elevation" className={styles.back}>
            Economy elevation →
          </Link>
          <Link href="/design-lab/dark-moments" className={styles.back}>
            Dark moments: Union, night, film →
          </Link>
          <Link href="/design-lab/beneath" className={styles.back}>
            Beneath the explorer: evidence + reference →
          </Link>
          <Link href="/design-lab/housing-inspo" className={styles.back}>
            Visual lab · Housing inspiration board →
          </Link>
          <Link href="/design-lab/housing-sketchbook" className={styles.back}>
            Visual lab – Housing sketchbook 01 →
          </Link>
          <Link href="/design-lab/people-sketchbook" className={styles.back}>
            Visual lab – People sketchbook 01 →
          </Link>
          <Link href="/design-lab/energy-inspo" className={styles.back}>
            Visual lab · Energy inspiration board →
          </Link>
          <Link href="/design-lab/economy-counted" className={styles.back}>
            Visual lab · Economy, counted not stretched →
          </Link>
          <Link href="/design-lab/economy-anatomy" className={styles.back}>
            Visual lab · Economy, the anatomy of an economy →
          </Link>
          <Link href="/design-lab/migration" className={styles.back}>
            Visual lab · People, migration →
          </Link>
          <Link href="/design-lab/households" className={styles.back}>
            Visual lab · People, households and family life →
          </Link>
          <Link href="/design-lab/health" className={styles.back}>
            Visual lab · People, health and health outcomes →
          </Link>
        </div>
      </main>
    </div>
  );
}
