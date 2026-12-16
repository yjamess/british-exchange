"use client";

/**
 * Three motion studies of the same year of flows (ONS MYEB5), one figure per 10,000 people.
 * 01 Doorway – a ground line: abroad is a door on the left; births build up out of the screen,
 *    deaths break apart into it; the rest of the UK is the right edge when a nation is chosen.
 * 02 Coastline – Britain's outline: arrivals walk in from the sea to real figure spots,
 *    emigrants walk out to sea, births and deaths happen where people live.
 * 03 Lanes – four running lanes into and out of one box; the box holds the year's net change.
 * Every study is draw(ctx, w, h, t): a pure function of time-in-year.
 */

import { useMemo, useRef } from "react";
import nations from "@/brand/map/uk-nations-display.json";
import type { EquationData, Flows, PlaceId } from "./data";
import { PLACES } from "./data";
import {
  END,
  YEAR_MS,
  clamp01,
  drawFigure,
  ease,
  rng,
  seedOf,
  times,
  useSprites,
  useStage,
  type Sprites,
} from "./engine";
import l from "./lab.module.css";

export type Kind = "birth" | "death" | "in" | "out" | "ukIn" | "ukOut";
export type Ev = { kind: Kind; t0: number; r: number; r2: number; r3: number };

export const KIND_LABEL: Record<Kind, string> = {
  birth: "Born",
  death: "Died",
  in: "Arrived from abroad",
  out: "Left for abroad",
  ukIn: "Moved in from the rest of the UK",
  ukOut: "Moved out to the rest of the UK",
};

export function figureCounts(f: Flows, per: number, uk: boolean): Record<Kind, number> {
  const n = (v: number) => Math.round(v / per);
  return {
    birth: n(f.births),
    death: n(f.deaths),
    in: n(f.intIn),
    out: n(f.intOut),
    ukIn: uk ? 0 : n(f.ukIn),
    ukOut: uk ? 0 : n(f.ukOut),
  };
}

export function buildEvents(f: Flows, per: number, place: PlaceId, study: string): Ev[] {
  const r = rng(seedOf(place, f.year, study));
  const counts = figureCounts(f, per, place === "K02000001");
  return (Object.keys(counts) as Kind[]).flatMap((kind) =>
    times(counts[kind], r).map((t0) => ({ kind, t0, r: r(), r2: r(), r3: r() })),
  );
}

const joins = (k: Kind) => k === "birth" || k === "in" || k === "ukIn";

function font(el: HTMLElement | null, px: number) {
  const fam = el ? getComputedStyle(el).getPropertyValue("--bo-f-data").trim() : "";
  return `500 ${px}px ${fam || "ui-monospace, monospace"}`;
}

const WALK_CADENCE = 1.7; // strides per second
const phaseAt = (ms: number) => ((ms / 1000) * WALK_CADENCE) % 1;

type StudyProps = {
  flows: Flows;
  data: EquationData;
  place: PlaceId;
  getT: () => number;
};

/* ───────────────────────── 01 Doorway ───────────────────────── */
export function Doorway({ flows, data, place, getT }: StudyProps) {
  const host = useRef<HTMLDivElement>(null);
  const sp = useSprites(host);
  const evs = useMemo(() => buildEvents(flows, data.perFigure, place, "door"), [flows, data.perFigure, place]);
  const uk = place === "K02000001";
  const ref = useStage(
    (ctx, w, h, t) => {
      if (!sp) return;
      const ground = h - 34;
      const door = Math.max(64, w * 0.09);
      const z0 = door + 46;
      const z1 = w - (uk ? 28 : 96);
      const speed = Math.max(140, w * 0.16);
      ctx.strokeStyle = sp.mix(0.25);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, ground + 0.5);
      ctx.lineTo(w, ground + 0.5);
      ctx.stroke();
      // The door: a frame on the ground line, drawn in hairline.
      ctx.strokeStyle = sp.ink;
      ctx.beginPath();
      ctx.moveTo(door, ground);
      ctx.lineTo(door, ground - 120);
      ctx.lineTo(door + 26, ground - 132);
      ctx.lineTo(door + 26, ground - 12);
      ctx.stroke();
      ctx.fillStyle = sp.ink;
      ctx.font = font(host.current, 10);
      ctx.fillText("ABROAD", 10, ground + 22);
      if (!uk) {
        ctx.textAlign = "right";
        ctx.fillText("REST OF THE UK", w - 10, ground + 22);
        ctx.textAlign = "left";
      }
      const marks: { y: number; fn: () => void }[] = [];
      for (const e of evs) {
        const d = e.r2;
        const y = ground - 8 - d * (h * 0.5);
        const fh = 42 * (1 - 0.5 * d);
        const sx = z0 + e.r * (z1 - z0);
        const u = t - e.t0;
        const push = (fn: () => void) => marks.push({ y, fn });
        if (e.kind === "in" || e.kind === "ukIn") {
          const from = e.kind === "in" ? -24 : w + 24;
          const dur = (Math.abs(sx - from) / speed) * 1000;
          if (u < 0) continue;
          if (u < dur) {
            const x = from + (sx - from) * (u / dur);
            push(() => drawFigure(ctx, sp, { walk: true, phase: phaseAt(u + e.r3 * 900) }, x, y, fh, e.kind === "in"));
          } else push(() => drawFigure(ctx, sp, { walk: false }, sx, y, fh));
        } else if (e.kind === "out" || e.kind === "ukOut") {
          const to = e.kind === "out" ? -24 : w + 24;
          const dur = (Math.abs(sx - to) / speed) * 1000;
          if (u < 0) push(() => drawFigure(ctx, sp, { walk: false }, sx, y, fh));
          else if (u < dur) {
            const x = sx + (to - sx) * (u / dur);
            push(() => drawFigure(ctx, sp, { walk: true, phase: phaseAt(u + e.r3 * 900) }, x, y, fh, e.kind === "ukOut"));
          }
        } else if (e.kind === "birth") {
          if (u < 0) continue;
          const s = ease(u / 800);
          push(() => drawFigure(ctx, sp, { walk: false }, sx, y, fh, false, s));
        } else {
          if (u < 0) push(() => drawFigure(ctx, sp, { walk: false }, sx, y, fh));
          else if (u < 1100) {
            const k = ease(u / 1100);
            push(() => drawFigure(ctx, sp, { walk: false }, sx, y + k * 6, fh, false, 1 - k));
          }
        }
      }
      marks.sort((a, b) => a.y - b.y).forEach((m) => m.fn());
    },
    getT,
    [sp, evs, uk],
  );
  return (
    <div ref={host}>
      <canvas ref={ref} className={`${l.canvas} ${l.doorway}`} aria-label={`Doorway: people born, dying, arriving and leaving – year to mid-${flows.year}`} />
    </div>
  );
}

/* ───────────────────────── 02 Coastline ───────────────────────── */
type Shape = { code: string; path: string; bounds: number[] };
const SHAPES = (nations as { shapes: Shape[] }).shapes;
const VIEW = { w: 760, h: 880 };

export function Coastline({ flows, data, place, getT }: StudyProps) {
  const host = useRef<HTMLDivElement>(null);
  const sp = useSprites(host);
  const prefix = PLACES.find((p) => p.id === place)?.prefix ?? "";
  const evs = useMemo(() => buildEvents(flows, data.perFigure, place, "coast"), [flows, data.perFigure, place]);
  const pathsRef = useRef<{ code: string; p: Path2D }[] | null>(null);
  const { home, away, cx, cy } = useMemo(() => {
    const home = prefix ? data.spots.filter((s) => s.n === prefix) : data.spots;
    const away = prefix ? data.spots.filter((s) => s.n !== prefix) : [];
    const cx = home.reduce((t, s) => t + s.x, 0) / Math.max(1, home.length);
    const cy = home.reduce((t, s) => t + s.y, 0) / Math.max(1, home.length);
    return { home, away, cx, cy };
  }, [data.spots, prefix]);

  const ref = useStage(
    (ctx, w, h, t) => {
      if (!sp || home.length === 0) return;
      pathsRef.current ??= SHAPES.map((x) => ({ code: x.code, p: new Path2D(x.path) }));
      const paths = pathsRef.current;
      const k = Math.min(w / VIEW.w, h / VIEW.h);
      const ox = (w - VIEW.w * k) / 2;
      const oy = (h - VIEW.h * k) / 2;
      // Sea: engraved hairlines, as the house maps draw water.
      ctx.strokeStyle = sp.mix(0.14);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let y = 3; y < h; y += 6) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(w, y + 0.5);
      }
      ctx.stroke();
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(k, k);
      for (const s of paths) {
        ctx.fillStyle = sp.paper;
        ctx.fill(s.p);
      }
      for (const s of paths) {
        const on = !prefix || s.code[0] === prefix;
        ctx.strokeStyle = on ? sp.ink : sp.mix(0.4);
        ctx.lineWidth = (on ? 1.1 : 0.7) / k;
        ctx.stroke(s.p);
      }
      ctx.restore();
      const P = (x: number, y: number) => ({ x: ox + x * k, y: oy + y * k });
      const fh = Math.max(14, 19 * Math.min(1.2, k * 1.3));
      const reach = 230; // display units walked to or from the sea
      const speed = 95; // display units per second
      const marks: { y: number; fn: () => void }[] = [];
      for (const e of evs) {
        const s = home[Math.floor(e.r * home.length)]!;
        let dx = s.x - cx;
        let dy = s.y - cy;
        const len = Math.hypot(dx, dy) || 1;
        dx /= len;
        dy /= len;
        // Spread walkers a little so they do not share one ray.
        const a = (e.r3 - 0.5) * 0.5;
        const ddx = dx * Math.cos(a) - dy * Math.sin(a);
        const ddy = dx * Math.sin(a) + dy * Math.cos(a);
        const u = t - e.t0;
        const at = P(s.x, s.y);
        const push = (y: number, fn: () => void) => marks.push({ y, fn });
        const walk = (from: { x: number; y: number }, to: { x: number; y: number }, dur: number, uu: number) => {
          const f = clamp01(uu / dur);
          const p = P(from.x + (to.x - from.x) * f, from.y + (to.y - from.y) * f);
          push(p.y, () => drawFigure(ctx, sp, { walk: true, phase: phaseAt(uu + e.r2 * 900) }, p.x, p.y, fh, to.x > from.x));
        };
        if (e.kind === "in") {
          const from = { x: s.x + ddx * reach, y: s.y + ddy * reach };
          const dur = (reach / speed) * 1000;
          if (u < 0) continue;
          if (u < dur) walk(from, s, dur, u);
          else push(at.y, () => drawFigure(ctx, sp, { walk: false }, at.x, at.y, fh));
        } else if (e.kind === "out") {
          const to = { x: s.x + ddx * reach, y: s.y + ddy * reach };
          const dur = (reach / speed) * 1000;
          if (u < 0) push(at.y, () => drawFigure(ctx, sp, { walk: false }, at.x, at.y, fh));
          else if (u < dur) walk(s, to, dur, u);
        } else if (e.kind === "ukIn" || e.kind === "ukOut") {
          const o = away[Math.floor(e.r2 * away.length)];
          if (!o) continue;
          const [from, to] = e.kind === "ukIn" ? [o, s] : [s, o];
          const dur = (Math.hypot(to.x - from.x, to.y - from.y) / (speed * 1.4)) * 1000;
          const f0 = P(from.x, from.y);
          const t1 = P(to.x, to.y);
          if (u < 0) {
            if (e.kind === "ukOut") push(f0.y, () => drawFigure(ctx, sp, { walk: false }, f0.x, f0.y, fh));
          } else if (u < dur) walk(from, to, dur, u);
          // Arrived elsewhere in the UK: printed lighter (sparser screen) — outside the chosen nation.
          else push(t1.y, () => drawFigure(ctx, sp, { walk: false }, t1.x, t1.y, fh, false, e.kind === "ukIn" ? 1 : 0.35));
        } else if (e.kind === "birth") {
          if (u < 0) continue;
          push(at.y, () => drawFigure(ctx, sp, { walk: false }, at.x, at.y, fh, false, ease(u / 800)));
        } else {
          if (u < 0) push(at.y, () => drawFigure(ctx, sp, { walk: false }, at.x, at.y, fh));
          else if (u < 1100) {
            const q = ease(u / 1100);
            push(at.y, () => drawFigure(ctx, sp, { walk: false }, at.x, at.y + q * 4, fh, false, 1 - q));
          }
        }
      }
      marks.sort((a, b) => a.y - b.y).forEach((m) => m.fn());
    },
    getT,
    [sp, evs, home, away, cx, cy, prefix],
  );
  return (
    <div ref={host}>
      <canvas ref={ref} className={`${l.canvas} ${l.coast}`} aria-label={`Coastline: people arriving from the sea, leaving, born and dying – year to mid-${flows.year}`} />
    </div>
  );
}

/* ───────────────────────── 03 Lanes ───────────────────────── */
type Lane = { kind: Kind; side: "left" | "right" };

export function Lanes({ flows, data, place, getT }: StudyProps) {
  const host = useRef<HTMLDivElement>(null);
  const sp = useSprites(host);
  const uk = place === "K02000001";
  const label = PLACES.find((p) => p.id === place)?.label ?? "";
  const evs = useMemo(() => buildEvents(flows, data.perFigure, place, "lanes"), [flows, data.perFigure, place]);
  const lanes: Lane[] = useMemo(
    () => [
      { kind: "in", side: "left" },
      { kind: "out", side: "left" },
      ...(uk ? [] : ([{ kind: "ukIn", side: "left" }, { kind: "ukOut", side: "left" }] as Lane[])),
      { kind: "birth", side: "right" },
      { kind: "death", side: "right" },
    ],
    [uk],
  );

  const ref = useStage(
    (ctx, w, h, t) => {
      if (!sp) return;
      const bx0 = w * 0.42;
      const bx1 = w * 0.58;
      const top = 44;
      const bottom = h - 26;
      const fh = 30;
      const speed = Math.max(150, w * 0.17);
      const byLane = (side: "left" | "right") => lanes.filter((x) => x.side === side);
      const laneY = (ln: Lane) => {
        const list = byLane(ln.side);
        const i = list.indexOf(ln);
        return top + 34 + ((bottom - top - 34) * (i + 0.5)) / list.length + fh / 2;
      };
      ctx.font = font(host.current, 10);
      // Lanes: hairline ground lines with the flow named at the outer end.
      for (const ln of lanes) {
        const y = laneY(ln);
        ctx.strokeStyle = sp.mix(0.22);
        ctx.beginPath();
        if (ln.side === "left") {
          ctx.moveTo(0, y + 0.5);
          ctx.lineTo(bx0, y + 0.5);
        } else {
          ctx.moveTo(bx1, y + 0.5);
          ctx.lineTo(w, y + 0.5);
        }
        ctx.stroke();
        ctx.fillStyle = sp.ink;
        ctx.textAlign = ln.side === "left" ? "left" : "right";
        ctx.fillText(KIND_LABEL[ln.kind].toUpperCase(), ln.side === "left" ? 8 : w - 8, y + 16);
      }
      ctx.textAlign = "left";
      // Where each walker starts and ends on its lane.
      const ends = (ln: Lane) => {
        if (ln.side === "left") return joins(ln.kind) ? [-24, bx0 - 6] : [bx0 - 6, -24];
        return joins(ln.kind) ? [w - 60, bx1 + 6] : [bx1 + 6, w - 60];
      };
      let net = 0;
      let peak = 1;
      // Net inside the box at time t, and the year's largest |net| so the box grid never overflows.
      const arrivals: number[] = [];
      const departures: number[] = [];
      // Every flow crosses the box edge at its scheduled time t0.
      for (const e of evs) {
        if (joins(e.kind)) arrivals.push(e.t0);
        else departures.push(e.t0);
      }
      const tl = [...arrivals.map((x) => [x, 1]), ...departures.map((x) => [x, -1])].sort((p, q) => p[0]! - q[0]!);
      let run = 0;
      for (const [x, d] of tl) {
        run += d!;
        peak = Math.max(peak, Math.abs(run));
        if (x! <= t) net = run;
      }
      // Walkers.
      for (const e of evs) {
        const ln = lanes.find((x) => x.kind === e.kind)!;
        const y = laneY(ln);
        const [a, b] = ends(ln);
        const dur = (Math.abs(b - a) / speed) * 1000;
        // Joiners cross into the box at t0, so they set off (or are born) before it.
        const u = t - (joins(e.kind) ? e.t0 - dur - (e.kind === "birth" ? 700 : 0) : e.t0);
        const flip = b! > a!;
        if (e.kind === "birth") {
          if (u < 0) continue;
          if (u < 700) drawFigure(ctx, sp, { walk: false }, a!, y, fh, false, ease(u / 700));
          else if (u - 700 < dur) drawFigure(ctx, sp, { walk: true, phase: phaseAt(u) }, a! + (b! - a!) * ((u - 700) / dur), y, fh, flip);
        } else if (e.kind === "death") {
          if (u < 0) continue;
          if (u < dur) drawFigure(ctx, sp, { walk: true, phase: phaseAt(u) }, a! + (b! - a!) * (u / dur), y, fh, flip);
          else if (u - dur < 1000) drawFigure(ctx, sp, { walk: false }, b!, y, fh, false, 1 - ease((u - dur) / 1000));
        } else if (u >= 0 && u < dur) {
          drawFigure(ctx, sp, { walk: true, phase: phaseAt(u + e.r3 * 900) }, a! + (b! - a!) * (u / dur), y, fh, flip);
        }
      }
      // The box: the place, holding the year's net change as standing figures.
      ctx.fillStyle = sp.paper;
      ctx.fillRect(bx0, top, bx1 - bx0, bottom - top);
      ctx.strokeStyle = sp.ink;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx0 + 0.5, top + 0.5, bx1 - bx0 - 1, bottom - top - 1);
      ctx.lineWidth = 1;
      ctx.fillStyle = sp.ink;
      ctx.font = font(host.current, 10);
      ctx.fillText(label.toUpperCase(), bx0 + 8, top + 16);
      const innerW = bx1 - bx0 - 16;
      const innerH = bottom - top - 40;
      // Largest figure height whose grid still holds the peak.
      let gh = 34;
      for (; gh > 6; gh -= 1) {
        const cw = gh * 0.55 + 2;
        const cols = Math.max(1, Math.floor(innerW / cw));
        if (Math.ceil(peak / cols) * (gh + 3) <= innerH) break;
      }
      const cw = gh * 0.55 + 2;
      const cols = Math.max(1, Math.floor(innerW / cw));
      const count = Math.abs(net);
      for (let i = 0; i < count; i += 1) {
        const cx = bx0 + 8 + (i % cols) * cw + cw / 2;
        const cy = bottom - 8 - Math.floor(i / cols) * (gh + 3);
        // Fewer people than at the start of the year: the same figure on a sparse screen.
        drawFigure(ctx, sp, { walk: false }, cx, cy, gh, false, net < 0 ? 0.3 : 1, 1);
      }
    },
    getT,
    [sp, evs, lanes, label],
  );
  return (
    <div ref={host}>
      <canvas ref={ref} className={`${l.canvas} ${l.lanes}`} aria-label={`Lanes: flows into and out of ${label} – year to mid-${flows.year}`} />
    </div>
  );
}

export { END, YEAR_MS };
export type { Sprites };
