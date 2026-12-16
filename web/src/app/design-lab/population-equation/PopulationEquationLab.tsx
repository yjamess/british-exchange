"use client";

/**
 * People — The Population Equation, motion lab (2026-12-01). Three ways to watch one year of
 * comings and goings: one figure per 10,000 people, the round-headed resident glyph walking,
 * building up out of the screen (births) and breaking apart into it (deaths). Figures never travel
 * between two named places inside the UK unless the data is a move between nations. Lab only:
 * the owner picks a study, then it is rebuilt on the Explorer shell.
 */

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import s from "../housing-inspo/inspo.module.css";
import c from "../economy-counted/counted.module.css";
import a from "../economy-anatomy/anatomy.module.css";
import { Choice, Study } from "../economy-anatomy/parts";
import type { EquationData, PlaceId } from "./data";
import { PLACES } from "./data";
import { END, YEAR_MS } from "./engine";
import { Coastline, Doorway, KIND_LABEL, Lanes, buildEvents, figureCounts, type Kind } from "./Studies";
import { CountedCoastline, FLOW_TOKEN } from "./CountedCoastline";
import { Sequence } from "./Sequence";
import l from "./lab.module.css";

const n0 = (v: number) => Math.round(v).toLocaleString("en-GB");
const signed = (v: number) => `${v >= 0 ? "+" : "−"}${n0(Math.abs(v))}`;

export function PopulationEquationLab({ data }: { data: EquationData }) {
  const places = PLACES.filter((p) => data.flows[p.id]?.length);
  const [place, setPlace] = useState<PlaceId>("K02000001");
  const list = data.flows[place] ?? [];
  const [yi, setYi] = useState(() => Math.max(0, (data.flows.K02000001?.length ?? 1) - 1));
  const i = Math.min(yi, list.length - 1);
  const flows = list[i];
  const [playing, setPlaying] = useState(false);
  const [, setTick] = useState(0);

  // Shared year clock: every study reads t from here. Paused = frozen at pausedAt.
  const clock = useRef({ start: 0, pausedAt: 0 as number | null });
  const getT = useCallback(() => {
    const k = clock.current;
    return (k.pausedAt ?? performance.now()) - k.start;
  }, []);
  const show = useCallback((idx: number, play: boolean) => {
    const now = performance.now();
    // Paused jumps show the finished year; playing starts it from the first walker.
    clock.current = play ? { start: now, pausedAt: null } : { start: now - END, pausedAt: now };
    setYi(idx);
  }, []);

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const now = performance.now();
    if (still) clock.current = { start: now - END, pausedAt: now };
    else {
      // Open on the latest year, playing once.
      clock.current = { start: now, pausedAt: null };
      setPlaying(true);
    }
  }, []);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setTick((x) => x + 1);
      if (getT() > YEAR_MS + 900) {
        if (i < list.length - 1) show(i + 1, true);
        else {
          setPlaying(false);
          const now = performance.now();
          clock.current = { start: now - END, pausedAt: now };
        }
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [playing, i, list.length, getT, show]);

  const evs = useMemo(() => (flows ? buildEvents(flows, data.perFigure, place, "door") : []), [flows, data.perFigure, place]);
  if (!flows) {
    return (
      <main className={s.page}>
        <p>Components of change are not loaded from the Exchange API right now.</p>
      </main>
    );
  }
  const uk = place === "K02000001";
  const counts = figureCounts(flows, data.perFigure, uk);
  const t = getT();
  const sofar = (k: Kind) => evs.filter((e) => e.kind === k && e.t0 <= t).length;
  const value: Record<Kind, number> = {
    birth: flows.births,
    death: flows.deaths,
    in: flows.intIn,
    out: flows.intOut,
    ukIn: flows.ukIn,
    ukOut: flows.ukOut,
  };
  const kinds: Kind[] = uk ? ["birth", "death", "in", "out"] : ["birth", "death", "in", "out", "ukIn", "ukOut"];
  const grew = flows.closing - flows.opening;
  const label = places.find((p) => p.id === place)?.label ?? "";

  const studyFrom = (what: string) => (
    <>
      {what} One figure per {n0(data.perFigure)} people, rounded to whole figures. Source: {data.source}.
    </>
  );

  return (
    <main className={s.page}>
      <nav>
        <Link href="/design-lab">← Design lab</Link>
        <span>People · Population Equation · Motion lab · live from the Exchange API</span>
      </nav>
      <header className={s.header}>
        <p className={s.eyebrow}>People · The Population Equation</p>
        <h1>Who came, who went</h1>
        <p className={a.lede}>
          Three ways to watch one year of Britain’s population change. The same people every time: births build up out
          of the screen, deaths break apart into it, and people arriving or leaving walk. Pick a place and a year, or
          press play to run through every year since 2012.
        </p>
      </header>

      <div className={l.bar}>
        <Choice<PlaceId>
          label="Place"
          value={place}
          options={places.map((p) => ({ value: p.id, label: p.label }))}
          onChange={(v) => {
            setPlace(v);
            show(Math.min(i, (data.flows[v]?.length ?? 1) - 1), playing);
          }}
        />
        <div className={l.time}>
          <label htmlFor="eq-year">Year to mid</label>
          <div className={l.timeRow}>
            <button
              type="button"
              aria-label={playing ? "Pause" : "Play through the years"}
              onClick={() => {
                if (playing) {
                  const now = performance.now();
                  clock.current = { start: clock.current.start, pausedAt: now };
                  setPlaying(false);
                } else {
                  const k = clock.current;
                  if (k.pausedAt != null && k.pausedAt - k.start < YEAR_MS) {
                    // Resume mid-year.
                    clock.current = { start: k.start + (performance.now() - k.pausedAt), pausedAt: null };
                  } else show(i >= list.length - 1 ? 0 : i + (getT() > YEAR_MS ? 1 : 0), true);
                  setPlaying(true);
                }
              }}
            >
              {playing ? "Ⅱ" : "▷"}
            </button>
            <button type="button" aria-label="Replay this year" onClick={() => (show(i, true), setPlaying(true))}>
              ↺
            </button>
            <span className={l.year}>{flows.year}</span>
            <input
              id="eq-year"
              type="range"
              min={0}
              max={list.length - 1}
              value={i}
              aria-valuetext={`Year to mid-${flows.year}`}
              onChange={(e) => {
                setPlaying(false);
                show(Number(e.target.value), false);
              }}
            />
          </div>
        </div>
      </div>

      <ul className={l.card} aria-label={`${label} – year to mid-${flows.year}`}>
        {kinds.map((k) => (
          <li key={k}>
            <b>
              <span
                aria-hidden="true"
                style={{ display: "inline-block", width: 9, height: 9, marginRight: 6, background: `var(${FLOW_TOKEN[k]})` }}
              />
              {KIND_LABEL[k]}
            </b>
            <span>{n0(value[k])}</span>
            <i>
              {Math.min(sofar(k), counts[k])} of {counts[k]} figures
            </i>
          </li>
        ))}
        {Math.abs(flows.other) >= 1 && (
          <li>
            <b>Other changes</b>
            <span>{signed(flows.other)}</span>
            <i>too small for a figure</i>
          </li>
        )}
        <li data-total>
          <b>Grew by</b>
          <span>{signed(grew)}</span>
          <i>
            {n0(flows.opening)} → {n0(flows.closing)}
          </i>
        </li>
      </ul>

      <p className={c.section}>Studies</p>
      <div className={c.grid}>
        <Study
          n="06"
          tab="The Population Equation"
          title="Counted sequence"
          register="illustrated"
          from={studyFrom(
            "05’s film with 04’s counting rows. Rows run in act order – arrived, left, died, born – each printing its exact published value when its act begins and filling with figures as each person’s action completes; Grew by keeps the running net and prints the published change once the block settles. The stage keeps only the arrows, the block and the result line, so every number sits in one place.",
          )}
        >
          <Sequence rows flows={flows} all={list} data={data} place={place} getT={getT} />
        </Study>
        <Study
          n="05"
          tab="The Population Equation"
          title="Sequence"
          register="illustrated"
          from={studyFrom(
            "The equation as a short film, after the owner’s reference: the screen is quiet, then people arrive along the left arrow, people leaving are picked out and walk off right, deaths break apart, births build up, and the block settles into its new size before the result is set. One act at a time, never all at once. The starting block (people already living here) is illustrative and not to scale – the same size every year for a place, so years compare; every flow is to scale.",
          )}
        >
          <Sequence flows={flows} all={list} data={data} place={place} getT={getT} />
        </Study>
        <Study
          n="04"
          tab="The Population Equation"
          title="Counted coastline"
          register="illustrated"
          from={studyFrom(
            "The combination: Lanes’ counting rows on the left – each fills with figures as the year plays, and Grew by keeps the running net – and the outline on the right. People arriving fly in from the sea on an arc and land at a figure spot; people emigrating take off and fly out. Births build up and deaths break apart where people live. Each flow keeps one chart colour (Electric spectrum) on its figures and its swatch; text stays in the brand inks. With a nation chosen, moves to and from the rest of the UK fly across the border.",
          )}
        >
          <CountedCoastline flows={flows} data={data} place={place} getT={getT} />
        </Study>
        <Study
          n="01"
          tab="The Population Equation"
          title="Doorway"
          register="illustrated"
          from={studyFrom(
            "A ground line with a door to abroad on the left. People arriving walk in through it and stand; people emigrating turn and walk out. Births build up out of the dot screen where they stand; deaths break apart into it. With a nation chosen, the right edge is the rest of the UK.",
          )}
        >
          <Doorway flows={flows} data={data} place={place} getT={getT} />
        </Study>
        <Study
          n="02"
          tab="The Population Equation"
          title="Coastline"
          register="illustrated"
          from={studyFrom(
            "Britain’s outline. People arriving walk in from the sea to one of the population map’s figure spots; people emigrating walk out to sea. Births and deaths happen at the spots, so they cluster where people live. A spot is illustrative – not where anyone lives. With a nation chosen, moves to and from the rest of the UK walk across the border; people who moved away print lighter.",
          )}
        >
          <Coastline flows={flows} data={data} place={place} getT={getT} />
        </Study>
        <Study
          n="03"
          tab="The Population Equation"
          title="Lanes"
          register="illustrated"
          from={studyFrom(
            "Running lanes into and out of one box. Abroad is on the left, births and deaths on the right. The box holds the change so far this year as standing figures – it ends the year at the net change. A sparser screen would mean fewer people than at the start of the year.",
          )}
        >
          <Lanes flows={flows} data={data} place={place} getT={getT} />
        </Study>
      </div>
    </main>
  );
}
