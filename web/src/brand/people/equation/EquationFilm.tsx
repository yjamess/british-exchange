"use client";

/**
 * The Population Equation — one year as a short film (owner pick: lab study 06 "Counted sequence",
 * 2026-12-01). Shows the finished year as a still by default; Play runs the acts one at a time:
 * the block of people already living here rises, arrivals walk in from the left, departures walk
 * out to the right, deaths sink into the ground, births rise out of it, the block settles.
 *
 * Left: counting rows in act order — swatch, label and the exact published value in the brand
 * figure face (HTML, so the real tokens apply), with the figures drawn under each header.
 * Right: the stage (figures only — copy never sits in the canvas). Result line underneath.
 * One figure per 10,000 people (rounded per flow). Electric-spectrum colours on marks and swatches;
 * text in brand inks. ONS MYEB5 only — no residual invented.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PEOPLE_GLYPH_PLATES } from "../../Plate";
import tl from "../../housing/canvas/pricesMap.module.css";
import g from "../../instrument/glyphRows.module.css";
import { drawFigure, ease, rng, seedOf, useStage, useTokenSprites } from "./figures";
import f from "./equationFilm.module.css";

const RESIDENT_SRC = PEOPLE_GLYPH_PLATES.resident.src;
/** Ink bounds of the 192px glyph plate — same crop as the Changing Population map key. */
const GLYPH_BOX = { x: 64, y: 49, w: 64, h: 132 };
const GLYPH_H = 16;

export type EquationFlows = {
  year: number;
  opening: number;
  closing: number;
  births: number;
  deaths: number;
  intIn: number;
  intOut: number;
  /** Moves between the four nations; 0 for the UK. */
  ukIn: number;
  ukOut: number;
  other: number;
};

export type Kind = "in" | "ukIn" | "out" | "ukOut" | "death" | "birth";
export const KIND_LABEL: Record<Kind, string> = {
  in: "Arrived from abroad",
  ukIn: "Moved in – rest of the UK",
  out: "Left for abroad",
  ukOut: "Moved out – rest of the UK",
  death: "Died",
  birth: "Born",
};
export const FLOW_TOKEN: Record<Kind, string> = {
  in: "--bo-chart-1",
  out: "--bo-chart-2",
  birth: "--bo-chart-3",
  death: "--bo-chart-4",
  ukIn: "--bo-chart-6",
  ukOut: "--bo-chart-7",
};
const NEUTRAL = "mix:0.42";
const FEWER = "mix:0.3";
const TOKENS = [...Object.values(FLOW_TOKEN), "--bo-union", NEUTRAL, FEWER];

/** One year on screen, and its acts as shares of it. */
export const YEAR_MS = 8000;
const STILL = YEAR_MS + 400;
const ACT = {
  quiet: [0.0, 0.08],
  arrive: [0.09, 0.31],
  leave: [0.33, 0.51],
  die: [0.53, 0.67],
  born: [0.69, 0.83],
  settle: [0.85, 0.95],
} as const;
const at = (k: keyof typeof ACT, i = 0) => ACT[k][i] * YEAR_MS;
const WALK_MS = 950;
const RISE_MS = 450;
const SINK_MS = 550;
const ACT_OF: Record<Kind, keyof typeof ACT> = { in: "arrive", ukIn: "arrive", out: "leave", ukOut: "leave", death: "die", birth: "born" };

const n0 = (v: number) => Math.round(v).toLocaleString("en-GB");
const signed = (v: number) => `${v >= 0 ? "+" : "−"}${n0(Math.abs(v))}`;

type Person = {
  slot: number;
  /** Index once the block has settled, or -1 if gone by the end of the year. */
  final: number;
  role: "here" | "in" | "out" | "death" | "birth";
  kind: Kind | "here";
  token: string;
  t0: number;
};

/** When a person's action is complete (they count in their row from then). */
const doneAt = (p: Person) => p.t0 + (p.role === "in" || p.role === "out" ? WALK_MS : p.role === "death" ? SINK_MS : RISE_MS);

const HEAD = 46; // px of each counting row taken by its HTML header

export function EquationFilm({
  flows,
  all,
  place,
  label,
  per = 10_000,
  onYear,
  years,
}: {
  flows: EquationFlows;
  /** Every year for this place — fixes the size of the opening block so years compare. */
  all: EquationFlows[];
  place: string;
  label: string;
  per?: number;
  /** Play every year: called with the next year when one finishes. */
  onYear: (year: number) => void;
  years: number[];
}) {
  const host = useRef<HTMLDivElement>(null);
  const sets = useTokenSprites(host, TOKENS);
  const uk = place === "K02000001";

  // Clock. A chosen year opens as a still (the finished year); Play runs it.
  const clock = useRef<{ start: number; pausedAt: number | null }>({ start: -STILL, pausedAt: 0 });
  const getT = useCallback(() => {
    const k = clock.current;
    return (k.pausedAt ?? performance.now()) - k.start;
  }, []);
  const [playing, setPlaying] = useState(false);
  const [through, setThrough] = useState(false);
  /** Clock time for the HTML copy, refreshed on each play tick (canvases read the clock directly). */
  const [tNow, setTNow] = useState(STILL);
  const throughRef = useRef(through);
  throughRef.current = through;
  useEffect(() => {
    const now = performance.now();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (throughRef.current && !reduced) {
      clock.current = { start: now, pausedAt: null };
      setPlaying(true);
    } else {
      clock.current = { start: now - STILL, pausedAt: now };
      setPlaying(false);
    }
    setTNow(getT());
  }, [flows.year, place, getT]);
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      const now = getT();
      setTNow(now);
      if (now < YEAR_MS + 500) return;
      const next = years[years.indexOf(flows.year) + 1];
      if (throughRef.current && next != null) onYear(next);
      else {
        const end = performance.now();
        clock.current = { start: end - STILL, pausedAt: end };
        setTNow(STILL);
        setPlaying(false);
        setThrough(false);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [playing, years, flows.year, onYear, getT]);

  const cast = useMemo(() => {
    const n = (v: number) => Math.round(v / per);
    const intIn = n(flows.intIn);
    const intOut = n(flows.intOut);
    const ins = intIn + (uk ? 0 : n(flows.ukIn));
    const outs = intOut + (uk ? 0 : n(flows.ukOut));
    const deaths = n(flows.deaths);
    const births = n(flows.births);
    const leaveMax = Math.max(...all.map((x) => n(x.deaths) + n(x.intOut) + (uk ? 0 : n(x.ukOut))), outs + deaths);
    const here = Math.ceil(leaveMax * 1.2);
    const r = rng(seedOf(place, flows.year, "equation"));
    const order = Array.from({ length: here }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i -= 1) {
      const j = Math.floor(r() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    const outSet = new Map(order.slice(0, outs).map((s, i) => [s, i]));
    const deathSet = new Map(order.slice(outs, outs + deaths).map((s, i) => [s, i]));
    const span = (k: keyof typeof ACT) => at(k, 1) - at(k, 0);
    const people: Person[] = [];
    for (let s = 0; s < here; s += 1) {
      const oi = outSet.get(s);
      const di = deathSet.get(s);
      if (oi != null) {
        const kind: Kind = oi >= intOut ? "ukOut" : "out";
        people.push({ slot: s, final: -1, role: "out", kind, token: FLOW_TOKEN[kind], t0: at("leave") + (oi / Math.max(1, outs)) * (span("leave") - WALK_MS) });
      } else if (di != null) {
        people.push({ slot: s, final: -1, role: "death", kind: "death", token: FLOW_TOKEN.death, t0: at("die") + (di / Math.max(1, deaths)) * (span("die") - SINK_MS) });
      } else people.push({ slot: s, final: 0, role: "here", kind: "here", token: NEUTRAL, t0: 0 });
    }
    for (let i = 0; i < ins; i += 1) {
      const kind: Kind = i >= intIn ? "ukIn" : "in";
      people.push({ slot: here + i, final: 0, role: "in", kind, token: FLOW_TOKEN[kind], t0: at("arrive") + (i / Math.max(1, ins)) * (span("arrive") - WALK_MS) });
    }
    for (let i = 0; i < births; i += 1) {
      people.push({ slot: here + ins + i, final: 0, role: "birth", kind: "birth", token: FLOW_TOKEN.birth, t0: at("born") + (i / Math.max(1, births)) * (span("born") - RISE_MS) });
    }
    let k = 0;
    for (const p of people) if (p.final === 0) p.final = k++;
    return { people, here, slots: here + ins + births, settled: k };
  }, [flows, all, per, place, uk]);

  const kinds: Kind[] = uk ? ["in", "out", "death", "birth"] : ["in", "ukIn", "out", "ukOut", "death", "birth"];
  const rows: (Kind | "net")[] = [...kinds, "net"];
  const byKind = useMemo(() => {
    const out = {} as Record<Kind, Person[]>;
    for (const k of ["in", "ukIn", "out", "ukOut", "death", "birth"] as Kind[]) out[k] = cast.people.filter((p) => p.kind === k);
    return out;
  }, [cast]);
  const exact: Record<Kind, string> = {
    in: `+${n0(flows.intIn)}`,
    ukIn: `+${n0(flows.ukIn)}`,
    out: `−${n0(flows.intOut)}`,
    ukOut: `−${n0(flows.ukOut)}`,
    death: `−${n0(flows.deaths)}`,
    birth: `+${n0(flows.births)}`,
  };
  const grew = flows.closing - flows.opening;
  const netAt = (t: number) => {
    let net = 0;
    for (const p of cast.people) {
      if (p.role === "here" || t < doneAt(p)) continue;
      net += p.role === "in" || p.role === "birth" ? 1 : -1;
    }
    return net;
  };

  /* ── Counting-row figures (canvas under the HTML headers) ── */
  const rowsRef = useStage(
    (ctx, w, h, t) => {
      if (!sets) return;
      const band = h / rows.length;
      const biggest = Math.max(1, ...kinds.map((k) => byKind[k].length));
      let gh = 17;
      let gw = 0;
      let perLine = 1;
      for (; gh > 6; gh -= 0.5) {
        gw = gh * 0.56 + 1.5;
        perLine = Math.max(1, Math.floor(w / gw));
        if (Math.ceil(biggest / perLine) * (gh + 2) <= band - HEAD - 6) break;
      }
      const net = netAt(t);
      rows.forEach((row, ri) => {
        const y0 = ri * band + HEAD;
        const done = row === "net" ? [] : byKind[row].filter((p) => t >= doneAt(p));
        const count = row === "net" ? Math.abs(net) : done.length;
        const sp = sets[row === "net" ? (net < 0 ? FEWER : "--bo-union") : FLOW_TOKEN[row]]!;
        for (let i = 0; i < count; i += 1) {
          const x = (i % perLine) * gw + gw / 2;
          const y = y0 + gh + Math.floor(i / perLine) * (gh + 2);
          // Each figure rises into its row as its person's action completes.
          const rise = row === "net" ? 1 : ease((t - doneAt(done[i]!)) / 300);
          drawFigure(ctx, sp, { walk: false }, x, y, gh, false, rise);
        }
      });
    },
    getT,
    STILL,
    [sets, cast, byKind, uk],
  );

  /* ── Stage: the people only ── */
  const stageRef = useStage(
    (ctx, w, h, t) => {
      if (!sets) return;
      const side = Math.min(64, w * 0.08);
      const bx0 = side;
      const bx1 = w - side;
      const top = 8;
      const bottom = h - 8;
      const bw = bx1 - bx0;
      const bh = bottom - top;
      let fh = 40;
      let cols = 1;
      let cw = 0;
      for (; fh > 7; fh -= 1) {
        cw = fh * 0.55 + 3;
        cols = Math.max(1, Math.floor(bw / cw));
        if (Math.ceil(cast.slots / cols) * (fh + 5) <= bh) break;
      }
      const gridW = Math.min(cols, cast.slots) * cw;
      const gx0 = bx0 + (bw - gridW) / 2;
      const pos = (i: number, count: number) => {
        const rws = Math.ceil(count / cols);
        const gy0 = top + (bh - rws * (fh + 5)) / 2;
        return { x: gx0 + (i % cols) * cw + cw / 2, y: gy0 + Math.floor(i / cols) * (fh + 5) + fh };
      };
      const laneY = top + bh / 2;
      const settleF = ease((t - at("settle")) / (at("settle", 1) - at("settle")));
      const quiet = (slot: number) => ease((t - (slot / Math.max(1, cast.here)) * at("quiet", 1) * 0.7) / RISE_MS);
      const neutral = sets[NEUTRAL]!;
      const phase = (u: number) => ((u / 1000) * 2) % 1;
      for (const p of cast.people) {
        const sp = sets[p.token]!;
        const slot = pos(p.slot, cast.slots);
        const settled = (q: { x: number; y: number }) => {
          if (p.final < 0 || settleF <= 0) return q;
          const g = pos(p.final, cast.settled);
          return { x: q.x + (g.x - q.x) * settleF, y: q.y + (g.y - q.y) * settleF };
        };
        const u = t - p.t0;
        if (p.role === "here") {
          const q = settled(slot);
          drawFigure(ctx, neutral, { walk: false }, q.x, q.y, fh, false, quiet(p.slot));
        } else if (p.role === "in") {
          if (u < 0) continue;
          if (u < WALK_MS) {
            const g = ease(u / WALK_MS);
            drawFigure(ctx, sp, { walk: true, phase: phase(u) }, -20 + (slot.x + 20) * g, laneY + (slot.y - laneY) * g, fh, true);
          } else {
            const q = settled(slot);
            drawFigure(ctx, sp, { walk: false }, q.x, q.y, fh);
          }
        } else if (p.role === "out" || p.role === "death") {
          const act = p.role === "out" ? at("leave") : at("die");
          if (t < act) drawFigure(ctx, neutral, { walk: false }, slot.x, slot.y, fh, false, quiet(p.slot));
          else if (u < 0) drawFigure(ctx, sp, { walk: false }, slot.x, slot.y, fh);
          else if (p.role === "out" && u < WALK_MS) {
            const g = u / WALK_MS;
            drawFigure(ctx, sp, { walk: true, phase: phase(u) }, slot.x + (w + 20 - slot.x) * g * g, slot.y + (laneY - slot.y) * ease(g), fh, true);
          } else if (p.role === "death" && u < SINK_MS) drawFigure(ctx, sp, { walk: false }, slot.x, slot.y, fh, false, 1 - ease(u / SINK_MS));
        } else if (u >= 0) {
          const q = settled(slot);
          drawFigure(ctx, sp, { walk: false }, q.x, q.y, fh, false, ease(u / RISE_MS));
        }
      }
    },
    getT,
    STILL,
    [sets, cast],
  );

  // HTML copy follows the same clock via state, so it re-renders with each tick.
  const t = tNow;
  const net = netAt(t);
  const settledNow = t >= at("settle", 1) - 150;
  const i = years.indexOf(flows.year);

  return (
    <div ref={host} className={f.film}>
      <div className={f.body}>
        <div className={f.rows} style={{ gridTemplateRows: `repeat(${rows.length}, 1fr)` }}>
          <canvas ref={rowsRef} className={f.rowsCanvas} aria-hidden="true" />
          {rows.map((row) => {
            const total = row === "net" ? 0 : byKind[row].length;
            const done = row === "net" ? 0 : byKind[row].filter((p) => t >= doneAt(p)).length;
            const value = row === "net" ? (settledNow ? signed(grew) : "") : t >= at(ACT_OF[row]) ? exact[row] : "";
            return (
              <div key={row} className={f.row}>
                <span className={f.label}>
                  {row !== "net" && <i className={f.swatch} style={{ background: `var(${FLOW_TOKEN[row]})` }} aria-hidden="true" />}
                  {row === "net" ? "Grew by" : KIND_LABEL[row]}
                </span>
                <span className={f.value}>{value || " "}</span>
                <span className={f.count}>
                  {row === "net" ? `${net >= 0 ? "+" : "−"}${Math.abs(net)} figures` : `${done} of ${total} figures`}
                </span>
              </div>
            );
          })}
        </div>
        <div className={f.stage}>
          <p className={f.already}>
            Already living here – {n0(flows.opening)} at mid-{flows.year - 1} – block not to scale
          </p>
          <div className={f.stageBox}>
          <canvas
            ref={stageRef}
            className={f.stageCanvas}
            aria-label={`${label}, year to mid-${flows.year}: ${n0(flows.births)} born, ${n0(flows.deaths)} died, ${n0(flows.intIn)} arrived from abroad, ${n0(flows.intOut)} left for abroad; ${grew >= 0 ? "grew" : "shrank"} by ${n0(Math.abs(grew))}`}
          />
          </div>
          <div className={f.result} data-on={settledNow || undefined}>
            <p className={f.headline}>
              {label} {grew >= 0 ? "grew" : "shrank"} by{" "}
              <span className={f.change}>{n0(Math.abs(grew))}</span>
            </p>
            <dl className={f.totals}>
              <div>
                <dt>Mid-{flows.year - 1}</dt>
                <dd>{n0(flows.opening)}</dd>
              </div>
              <div>
                <dt>Mid-{flows.year}</dt>
                <dd>{n0(flows.closing)}</dd>
              </div>
            </dl>
            <p className={f.key}>
              <i
                aria-hidden="true"
                className={g.cell}
                style={{ width: 9, height: GLYPH_H, position: "relative" }}
              >
                <i
                  className={g.glyph}
                  style={{
                    position: "absolute",
                    left: -GLYPH_BOX.x * (GLYPH_H / GLYPH_BOX.h),
                    top: -GLYPH_BOX.y * (GLYPH_H / GLYPH_BOX.h),
                    width: 192 * (GLYPH_H / GLYPH_BOX.h),
                    height: 192 * (GLYPH_H / GLYPH_BOX.h),
                    maskImage: `url(${RESIDENT_SRC})`,
                    WebkitMaskImage: `url(${RESIDENT_SRC})`,
                  }}
                />
              </i>
              <span>= {n0(per)} people</span>
            </p>
          </div>
        </div>
      </div>
      <div className={tl.timeline} role="group" aria-label="Play the year">
        <div className={tl.timelineControls}>
          <button
            type="button"
            aria-label={playing ? "Pause" : "Play this year"}
            onClick={() => {
              const now = performance.now();
              const k = clock.current;
              if (playing) {
                clock.current = { start: k.start, pausedAt: now };
                setTNow(now - k.start);
                setPlaying(false);
                return;
              }
              if (k.pausedAt != null && k.pausedAt - k.start < YEAR_MS) clock.current = { start: k.start + (now - k.pausedAt), pausedAt: null };
              else {
                clock.current = { start: now, pausedAt: null };
                setTNow(0);
              }
              setPlaying(true);
            }}
          >
            {playing ? "Ⅱ" : "▷"}
          </button>
          <button
            type="button"
            aria-pressed={through}
            onClick={() => {
              if (through) {
                setThrough(false);
                return;
              }
              setThrough(true);
              if (i >= years.length - 1) onYear(years[0]!);
              else {
                clock.current = { start: performance.now(), pausedAt: null };
                setTNow(0);
                setPlaying(true);
              }
            }}
          >
            Play every year
          </button>
          <output>Year to mid-{flows.year}</output>
        </div>
      </div>
    </div>
  );
}
