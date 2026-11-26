"use client";

/**
 * Lab — Household › The Weight of Debt as a weighing scale.
 *
 * Consumer credit outstanding (Bank of England) counted out in £2bn squares that fall onto a
 * platform scale; the platform sinks with the load and a tape in the housing window reads the
 * total under a fixed hairline. A year slider (December each year, latest month for the
 * current year) adds or lifts squares. Solid = credit cards, hatch = other consumer credit —
 * the BlockSquares prints. Reduced motion snaps to the still state.
 *
 * Lab only. Not promoted into the Household canvas until the owner signs it off.
 */

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { FlickerFigure } from "@/brand/motion";
import s from "./weightOfDebt.module.css";

export type CreditYear = {
  year: number;
  month: string;
  /** £ million, seasonally adjusted. */
  cards: number;
  other: number;
  total: number;
  provisional: boolean;
};

/** One square = £2bn (£ million units). */
const PER = 2000;

/* Geometry in viewBox units. */
const W = 720;
const H = 540;
const PITCH = 20;
const SQ = 17;
const CARD_COLS = 8;
const OTHER_COLS = 10;
const CARD_X = 150;
const OTHER_X = CARD_X + CARD_COLS * PITCH + 40;
const PLATFORM_Y = 400; // top surface of the unloaded platform
const SINK_MAX = 20;
const ALOFT = 470; // how far above its seat a square starts its fall
/* Tape: £bn to px inside the window. */
const TAPE_PX = 3;
const WIN_X = 250;
const WIN_W = 220;
const WIN_Y = 462;
const WIN_H = 40;
const HAIR_X = WIN_X + WIN_W / 2;

const fmtBn = (m: number) => `£${(m / 1000).toFixed(1)}bn`;

function seat(i: number, cols: number, x0: number) {
  const col = i % cols;
  const row = Math.floor(i / cols);
  return { x: x0 + col * PITCH, y: PLATFORM_Y - (row + 1) * PITCH + (PITCH - SQ) };
}

/** Stagger for a square that changes state between two counts. */
function delayFor(i: number, n: number, prev: number, step: number): number {
  if (i < n && i >= prev) return (i - prev) * step; // landing: bottom first
  if (i >= n && i < prev) return (prev - 1 - i) * step; // lifting: top first
  return 0;
}

function Pile({
  count,
  prevCount,
  max,
  cols,
  x0,
  print,
  step,
}: {
  count: number;
  prevCount: number;
  max: number;
  cols: number;
  x0: number;
  print: "solid" | "hatch";
  step: number;
}) {
  return (
    <g>
      {Array.from({ length: max }, (_, i) => {
        const { x, y } = seat(i, cols, x0);
        const landed = i < count;
        const d = delayFor(i, count, prevCount, step);
        return (
          <rect
            key={i}
            className={`${s.sq} ${print === "solid" ? s.solid : s.hatch} ${landed ? s.landed : s.aloft}`}
            width={SQ}
            height={SQ}
            x={0}
            y={0}
            style={{
              transform: `translate(${x}px, ${landed ? y : y - ALOFT}px)`,
              transitionDelay: `${d}ms`,
            }}
          />
        );
      })}
    </g>
  );
}

export function WeightOfDebtLab({ years, release }: { years: CreditYear[]; release: string }) {
  const uid = useId();
  const hatchId = `${uid}-hatch`.replace(/:/g, "");
  const last = years.length - 1;
  const [idx, setIdx] = useState(last);
  const [prevIdx, setPrevIdx] = useState<number | null>(null);
  const [ready, setReady] = useState(false); // first paint empty, then the load falls in
  const [playing, setPlaying] = useState(false);
  const timer = useRef<number | null>(null);

  const maxCards = useMemo(() => Math.max(0, ...years.map((y) => Math.round(y.cards / PER))), [years]);
  const maxOther = useMemo(() => Math.max(0, ...years.map((y) => Math.round(y.other / PER))), [years]);
  const maxTotal = useMemo(() => Math.max(1, ...years.map((y) => y.total)), [years]);

  useEffect(() => {
    const r = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(r);
  }, []);

  const go = (next: number) => {
    setPrevIdx(idx);
    setIdx(Math.max(0, Math.min(last, next)));
  };

  useEffect(() => {
    if (!playing) return;
    timer.current = window.setTimeout(() => {
      if (idx >= last) {
        setPlaying(false);
        return;
      }
      go(idx + 1);
    }, 1100);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, idx, last]);

  if (!years.length) {
    return (
      <div className={s.page}>
        <p className="bo-label">Not available</p>
        <p>Consumer credit outstanding is not loaded from the Exchange API right now.</p>
      </div>
    );
  }

  const cur = years[idx]!;
  const prev = prevIdx != null ? years[prevIdx]! : null;
  const nCards = ready ? Math.round(cur.cards / PER) : 0;
  const nOther = ready ? Math.round(cur.other / PER) : 0;
  const pCards = ready && prev ? Math.round(prev.cards / PER) : 0;
  const pOther = ready && prev ? Math.round(prev.other / PER) : 0;
  const changed = Math.abs(nCards - pCards) + Math.abs(nOther - pOther);
  const step = Math.min(22, 900 / Math.max(1, changed));
  const sink = ready ? (SINK_MAX * cur.total) / maxTotal : 0;
  const tapeShift = ready ? (cur.total / 1000) * TAPE_PX : 0;
  const ticks = Array.from({ length: 31 }, (_, i) => i * 10);

  return (
    <div className={s.page}>
      <nav className={s.nav} aria-label="Lab">
        <Link href="/design-lab/economy-elevation">Economy elevation</Link>
        <Link href="/economy?domain=household&view=debt">Live tab: The Weight of Debt</Link>
      </nav>

      <header className={s.header}>
        <p className={s.eyebrow}>Lab – Household › The Weight of Debt</p>
        <h1>The weight of debt</h1>
        <p>
          What Britain owes on credit cards, car finance and personal loans, put on the scales one
          year at a time. Each square is £2bn.
        </p>
      </header>

      <section className={s.panel}>
        <h3 className={s.stageTitle}>
          Consumer credit outstanding – United Kingdom – {cur.month} {cur.year} – £
        </h3>

        <div className={s.readouts}>
          <div className={s.readout}>
            <span className="bo-label">Total owed</span>
            <span className={`bo-fig ${s.big}`}>
              <FlickerFigure value={fmtBn(cur.total)} />
            </span>
            {cur.provisional ? <span className={s.note}>Provisional</span> : null}
          </div>
          <div className={s.readout}>
            <span className={s.key}>
              <i data-print="solid" /> Credit cards
            </span>
            <span className={`bo-fig ${s.small}`}>{fmtBn(cur.cards)}</span>
          </div>
          <div className={s.readout}>
            <span className={s.key}>
              <i data-print="hatch" /> Other consumer credit
            </span>
            <span className={`bo-fig ${s.small}`}>{fmtBn(cur.other)}</span>
          </div>
        </div>

        <svg
          className={s.scale}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Consumer credit outstanding, ${cur.month} ${cur.year}: ${fmtBn(cur.total)} — ${fmtBn(
            cur.cards,
          )} on credit cards and ${fmtBn(cur.other)} in other consumer credit.`}
        >
          <defs>
            <pattern id={hatchId} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="4" height="4" className={s.patPaper} />
              <line x1="0" y1="0" x2="0" y2="4" className={s.patLine} />
            </pattern>
            <clipPath id={`${hatchId}-win`}>
              <rect x={WIN_X} y={WIN_Y} width={WIN_W} height={WIN_H} />
            </clipPath>
          </defs>

          {/* The load and the platform sink together on the spring. */}
          <g className={s.sinker} style={{ transform: `translateY(${sink}px)` }}>
            <g style={{ ["--hatch" as string]: `url(#${hatchId})` }}>
              <Pile count={nCards} prevCount={pCards} max={maxCards} cols={CARD_COLS} x0={CARD_X} print="solid" step={step} />
              <Pile count={nOther} prevCount={pOther} max={maxOther} cols={OTHER_COLS} x0={OTHER_X} print="hatch" step={step} />
            </g>
            <rect className={s.platform} x={120} y={PLATFORM_Y} width={480} height={10} />
            <rect className={s.stem} x={340} y={PLATFORM_Y + 10} width={40} height={40} />
          </g>

          {/* Housing with the tape window. */}
          <rect className={s.housing} x={160} y={446} width={400} height={74} />
          <rect className={s.window} x={WIN_X} y={WIN_Y} width={WIN_W} height={WIN_H} />
          <g clipPath={`url(#${hatchId}-win)`}>
            <g className={s.tape} style={{ transform: `translateX(${HAIR_X - tapeShift}px)` }}>
              {ticks.map((bn) => (
                <g key={bn} transform={`translate(${bn * TAPE_PX} 0)`}>
                  <line
                    className={s.tick}
                    x1={0}
                    x2={0}
                    y1={WIN_Y}
                    y2={WIN_Y + (bn % 50 === 0 ? 14 : 7)}
                  />
                  {bn % 50 === 0 ? (
                    <text className={s.tapeLabel} x={0} y={WIN_Y + 30} textAnchor="middle">
                      £{bn}bn
                    </text>
                  ) : null}
                </g>
              ))}
            </g>
          </g>
          <line className={s.hair} x1={HAIR_X} x2={HAIR_X} y1={WIN_Y - 4} y2={WIN_Y + WIN_H + 4} />
          <rect className={s.feet} x={176} y={520} width={28} height={8} />
          <rect className={s.feet} x={516} y={520} width={28} height={8} />
        </svg>

        <div className={s.controls}>
          <button
            type="button"
            className={s.play}
            onClick={() => {
              if (!playing && idx >= last) go(0);
              setPlaying((p) => !p);
            }}
            aria-pressed={playing}
          >
            {playing ? "Pause" : "Play the years"}
          </button>
          <label className={s.slider} htmlFor={`${uid}-year`}>
            <span className="bo-label">Year</span>
            <input
              id={`${uid}-year`}
              type="range"
              min={0}
              max={last}
              step={1}
              value={idx}
              onChange={(e) => {
                setPlaying(false);
                go(Number(e.target.value));
              }}
              aria-valuetext={`${cur.month} ${cur.year}`}
            />
            <span className={s.ends}>
              <span>{years[0]!.year}</span>
              <span>{years[last]!.year}</span>
            </span>
          </label>
          <output className={`bo-fig ${s.year}`}>{cur.year}</output>
        </div>

        <p className={s.source}>
          Source: Bank of England – Consumer credit outstanding, excluding student loans, seasonally
          adjusted (Bankstats table A5.6). December each year; {years[last]!.month} {years[last]!.year} for
          the latest year{years[last]!.provisional ? ", provisional" : ""}. Squares are rounded to the
          nearest £2bn. {release ? `Release: ${release}. ` : ""}Indicator: consumer-credit-outstanding.
        </p>
      </section>
    </div>
  );
}
