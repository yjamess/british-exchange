"use client";

/**
 * What does £1 buy? — told in real change (exchange-domain-view §4: one custom instrument).
 * Two titled cards side by side (stacked on phones): £1 today in the chosen year's money, and
 * £1 of the chosen year in today's money. Coins are halftone specimens of the current reverses at
 * true relative size (COIN_PLATES.mm); the change is the fewest coins that make the amount,
 * rounded to the nearest penny.
 *
 * Motion: coins drop onto the card like loose change (transform only — no opacity on plates).
 * GSAP matchMedia: https://gsap.com/docs/v3/GSAP/gsap.matchMedia/
 */

import { useLayoutEffect, useRef, type CSSProperties } from "react";
import gsap from "gsap";
import { COIN_PLATES, Plate, type CoinName } from "../Plate";
import { fmtT } from "../data";
import { explorerClasses as t } from "../template";
import { fmtPence, fmtPounds, type PoundWorth } from "./inflation-model";
import s from "./poundBuys.module.css";

const ORDER = Object.keys(COIN_PLATES) as CoinName[];

/** Fewest UK coins that make `pence` (greedy is optimal for 200/100/50/20/10/5/2/1). */
export function makeChange(pence: number): CoinName[] {
  let left = Math.max(0, Math.round(pence));
  const out: CoinName[] = [];
  for (const id of ORDER) {
    const v = COIN_PLATES[id].pence;
    while (left >= v) {
      out.push(id);
      left -= v;
    }
  }
  return out;
}

/** Deterministic rest tilt so a pile reads as change on a table, not a perfect row. */
function restTilt(i: number): number {
  return ((i * 13) % 7) - 3;
}

function startTilt(i: number): number {
  return ((i * 17) % 11) - 5;
}

function Coins({
  ids,
  replayKey,
  delay = 0,
}: {
  ids: CoinName[];
  /** Bump when year / measure / amount changes so the drop replays. */
  replayKey: string;
  /** Seconds before this pile starts (left lands, then the change). */
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const coins = root.querySelectorAll<HTMLElement>(`.${s.coin}`);
    if (!coins.length) return;

    // Measured drop — power2.out, no bounce (exchange-motion / visual-identity).
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      coins.forEach((el, i) => {
        gsap.set(el, {
          y: -(32 + (i % 3) * 6),
          rotation: startTilt(i) * 1.5,
        });
      });
      const tl = gsap.timeline({ delay });
      tl.to(coins, {
        y: 0,
        rotation: (i: number) => restTilt(i),
        duration: 0.48,
        stagger: 0.055,
        ease: "power2.out",
      });
      return () => {
        tl.kill();
      };
    });
    mm.add("(prefers-reduced-motion: reduce)", () => {
      gsap.set(coins, { clearProps: "transform" });
    });

    return () => mm.revert();
  }, [replayKey, delay, ids.join("|")]);

  return (
    <div ref={ref} className={s.coins}>
      {ids.map((id, i) => (
        <Plate
          key={`${id}-${i}`}
          src={COIN_PLATES[id].src}
          fit="contain"
          className={s.coin}
          style={{ ["--d" as string]: COIN_PLATES[id].mm } as CSSProperties}
        />
      ))}
    </div>
  );
}

function Card({
  title,
  summary,
  left,
  right,
  replayKey,
}: {
  title: string;
  summary: string;
  left: { label: string };
  right: { value: string; label: string; coins: CoinName[] };
  replayKey: string;
}) {
  return (
    <section className={s.card} aria-label={summary}>
      <h3 className={t.stageTitle}>{title}</h3>
      <div className={s.equation} aria-hidden="true">
        <div className={s.side}>
          <p className="bo-label">{left.label}</p>
          <p className={`bo-fig ${s.value}`}>£1</p>
          <Coins ids={["1pound"]} replayKey={replayKey} delay={0} />
        </div>
        <p className={`bo-fig ${s.equals}`}>=</p>
        <div className={s.side}>
          <p className="bo-label">{right.label}</p>
          <p className={`bo-fig ${s.value}`}>{right.value}</p>
          <Coins ids={right.coins} replayKey={replayKey} delay={0.12} />
        </div>
      </div>
    </section>
  );
}

export function PoundBuys({ worth, measure }: { worth: PoundWorth; measure: string }) {
  const now = fmtT(worth.latestT);
  const thenPence = Math.round(100 / worth.ratio);
  const nowPence = Math.round(100 * worth.ratio);
  const then = fmtPence(thenPence / 100);
  const today = fmtPounds(nowPence / 100);
  // One key per card so changing Year or Measure replays the drop.
  const thenKey = `${worth.year}-${measure}-then-${thenPence}`;
  const nowKey = `${worth.year}-${measure}-now-${nowPence}`;
  return (
    <div className={s.cards}>
      <Card
        title={`£1 today, in ${worth.year} money – ${measure}`}
        summary={`£1 in ${now} would have bought what ${then} bought in ${worth.year}.`}
        left={{ label: now }}
        right={{ value: then, label: `${worth.year} money`, coins: makeChange(thenPence) }}
        replayKey={thenKey}
      />
      <Card
        title={`£1 in ${worth.year}, in today's money – ${measure}`}
        summary={`What £1 bought in ${worth.year} costs ${today} in ${now}.`}
        left={{ label: String(worth.year) }}
        right={{ value: today, label: `${now} money`, coins: makeChange(nowPence) }}
        replayKey={nowKey}
      />
    </div>
  );
}
