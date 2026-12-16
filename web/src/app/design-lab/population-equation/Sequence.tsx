"use client";

/**
 * 05 Sequence — the population equation as a short film (owner brief 2026-12-01: "the screen becomes
 * quiet, people start arriving, others disappear, new figures emerge, and eventually the population
 * settles into its new composition"). Composition after the owner's reference: arrivals on the left
 * arrow, births above, deaths below, departures on the right arrow, the result underneath.
 *
 * Acts, one after another (never all at once):
 *   0 quiet      the block of people already living here builds up out of the screen (not to scale)
 *   1 arrive     arrivals walk in along the left arrow and take new places
 *   2 leave      departures are picked out of the block, turn their colour, walk out right
 *   3 die        deaths are picked out and break apart into the screen
 *   4 born       births build up in new places
 *   5 settle     the block closes its gaps; the result is set
 * Flows are one figure per 10,000 people (rounded). Only the starting block is illustrative.
 * Pure function of time-in-year, like the other studies.
 */

import { useMemo, useRef } from "react";
import type { EquationData, Flows, PlaceId } from "./data";
import { PLACES } from "./data";
import { YEAR_MS, clamp01, drawFigure, ease, rng, seedOf, useStage, useTokenSprites, type Sprites } from "./engine";
import { FLOW_TOKEN } from "./CountedCoastline";
import { KIND_LABEL, type Kind } from "./Studies";
import l from "./lab.module.css";

const NEUTRAL = "mix:0.42";
const TOKENS = [...Object.values(FLOW_TOKEN), "--bo-electric", "--bo-union", NEUTRAL];

/** Act windows as shares of the year. */
const ACT = {
  quiet: [0.0, 0.09],
  arrive: [0.1, 0.32],
  leave: [0.34, 0.52],
  die: [0.54, 0.68],
  born: [0.7, 0.84],
  settle: [0.86, 0.95],
} as const;
const at = (k: keyof typeof ACT, i = 0) => ACT[k][i] * YEAR_MS;
const WALK_MS = 1300;

const n0 = (v: number) => Math.round(v).toLocaleString("en-GB");

function font(el: HTMLElement | null, token: string, px: number, weight = 500) {
  const fam = el ? getComputedStyle(el).getPropertyValue(token).trim() : "";
  return `${weight} ${px}px ${fam || "ui-monospace, monospace"}`;
}

type Person = {
  /** Slot in the pre-settle grid. */
  slot: number;
  /** Index in the settled grid, or -1 if gone by the end of the year. */
  final: number;
  token: string;
  role: "here" | "in" | "out" | "death" | "birth";
  /** Which counted flow this person belongs to. */
  kind: Kind | "here";
  /** Start of this person's own action. */
  t0: number;
};

export function Sequence({
  flows,
  all,
  data,
  place,
  getT,
  rows = false,
}: {
  /** 06: counting rows on the left (exact value + figures) instead of captions on the stage. */
  rows?: boolean;
  flows: Flows;
  all: Flows[];
  data: EquationData;
  place: PlaceId;
  getT: () => number;
}) {
  const host = useRef<HTMLDivElement>(null);
  const sets = useTokenSprites(host, TOKENS);
  const uk = place === "K02000001";
  const label = PLACES.find((p) => p.id === place)?.label ?? "";
  const per = data.perFigure;

  const cast = useMemo(() => {
    const n = (v: number) => Math.round(v / per);
    const ins = n(flows.intIn) + (uk ? 0 : n(flows.ukIn));
    const outs = n(flows.intOut) + (uk ? 0 : n(flows.ukOut));
    const deaths = n(flows.deaths);
    const births = n(flows.births);
    // The block of people already here: one size for every year of this place, so years compare.
    const leaveMax = Math.max(...all.map((f) => n(f.deaths) + n(f.intOut) + (uk ? 0 : n(f.ukOut))));
    const here = Math.ceil(leaveMax * 1.2);
    const r = rng(seedOf(place, flows.year, "sequence"));
    const order = Array.from({ length: here }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i -= 1) {
      const j = Math.floor(r() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    const outSet = new Map(order.slice(0, outs).map((s, i) => [s, i]));
    const deathSet = new Map(order.slice(outs, outs + deaths).map((s, i) => [s, i]));
    const people: Person[] = [];
    const span = (k: keyof typeof ACT) => at(k, 1) - at(k, 0);
    for (let s = 0; s < here; s += 1) {
      const oi = outSet.get(s);
      const di = deathSet.get(s);
      if (oi != null) {
        const ukMove = !uk && oi >= n(flows.intOut);
        people.push({ slot: s, final: -1, role: "out", kind: ukMove ? "ukOut" : "out", token: ukMove ? FLOW_TOKEN.ukOut : FLOW_TOKEN.out, t0: at("leave") + (oi / Math.max(1, outs)) * (span("leave") - WALK_MS) });
      } else if (di != null) {
        people.push({ slot: s, final: -1, role: "death", kind: "death", token: FLOW_TOKEN.death, t0: at("die") + (di / Math.max(1, deaths)) * (span("die") - 800) });
      } else people.push({ slot: s, final: 0, role: "here", kind: "here", token: NEUTRAL, t0: 0 });
    }
    for (let i = 0; i < ins; i += 1) {
      const ukMove = !uk && i >= n(flows.intIn);
      people.push({ slot: here + i, final: 0, role: "in", kind: ukMove ? "ukIn" : "in", token: ukMove ? FLOW_TOKEN.ukIn : FLOW_TOKEN.in, t0: at("arrive") + (i / Math.max(1, ins)) * (span("arrive") - WALK_MS) });
    }
    for (let i = 0; i < births; i += 1) {
      people.push({ slot: here + ins + i, final: 0, role: "birth", kind: "birth", token: FLOW_TOKEN.birth, t0: at("born") + (i / Math.max(1, births)) * (span("born") - 700) });
    }
    let k = 0;
    for (const p of people) if (p.final === 0) p.final = k++;
    return { people, here, ins, outs, deaths, births, slots: here + ins + births, settled: k };
  }, [flows, all, per, place, uk]);

  const ref = useStage(
    (ctx, w, h, t) => {
      if (!sets) return;
      const el = host.current;
      const ink = sets["--bo-electric"]!;
      const narrow = w < 760;
      const panel = rows && !narrow ? Math.min(470, w * 0.37) : 0;
      const side = narrow ? 0 : rows ? 64 : Math.max(170, w * 0.2);
      const bx0 = panel + side + 24;
      const bx1 = w - side - 24;
      const top = 92;
      const bottom = h - 150;
      const bw = bx1 - bx0;
      const bh = bottom - top;
      // Largest figure whose grid holds every slot.
      let fh = 40;
      let cols = 1;
      let cw = 0;
      for (; fh > 7; fh -= 1) {
        cw = fh * 0.55 + 3;
        cols = Math.max(1, Math.floor(bw / cw));
        if (Math.ceil(cast.slots / cols) * (fh + 5) <= bh) break;
      }
      const rowsAt = (count: number) => Math.ceil(count / cols);
      const gridW = Math.min(cols, cast.slots) * cw;
      const gx0 = bx0 + (bw - gridW) / 2;
      const pos = (i: number, count: number) => {
        const rows = rowsAt(count);
        const gy0 = top + (bh - rows * (fh + 5)) / 2;
        return { x: gx0 + (i % cols) * cw + cw / 2, y: gy0 + Math.floor(i / cols) * (fh + 5) + fh };
      };
      const laneY = top + bh / 2;

      // ── Copy: each label is printed when its act begins and never moves. ──
      const show = (k: keyof typeof ACT) => t >= at(k);
      ctx.fillStyle = ink.ink;
      ctx.strokeStyle = ink.ink;
      ctx.lineWidth = 1.5;
      const caption = (x: number, y: number, title: string, value: string, token: string, align: CanvasTextAlign) => {
        ctx.textAlign = align;
        ctx.font = font(el, "--bo-f-data", 11);
        const tw = ctx.measureText(title).width;
        const sx = align === "center" ? x - tw / 2 - 15 : align === "right" ? x - tw - 15 : x;
        ctx.fillStyle = sets[token]!.ink;
        ctx.fillRect(sx, y - 9, 9, 9);
        ctx.fillStyle = ink.ink;
        ctx.fillText(title, align === "left" ? x + 15 : x, y);
        ctx.font = font(el, "--bo-f-fig", 30, 300);
        ctx.fillText(value, x, y + 32);
        ctx.textAlign = "left";
      };
      const arrow = (x0: number, x1: number, y: number) => {
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x1, y);
        ctx.moveTo(x1 - 9, y - 6);
        ctx.lineTo(x1, y);
        ctx.lineTo(x1 - 9, y + 6);
        ctx.stroke();
      };
      ctx.font = font(el, "--bo-f-data", 10);
      ctx.fillStyle = ink.mix(0.7);
      ctx.fillText(`ALREADY LIVING IN ${label.toUpperCase()} – ${n0(flows.opening)} AT MID-${flows.year - 1} – BLOCK NOT TO SCALE`, panel ? panel + 24 : 0, 14);
      if (rows) {
        if (!narrow && show("arrive")) arrow(panel + 12, bx0 - 12, laneY + 10);
        if (!narrow && show("leave")) arrow(bx1 + 12, w - 10, laneY + 30);
      }
      if (rows && panel > 0) {
        // ── Counting rows, in act order. Each person counts once their action is complete. ──
        const kinds: Kind[] = uk ? ["in", "out", "death", "birth"] : ["in", "ukIn", "out", "ukOut", "death", "birth"];
        const exact: Record<Kind, string> = {
          in: `+${n0(flows.intIn)}`,
          ukIn: `+${n0(flows.ukIn)}`,
          out: `−${n0(flows.intOut)}`,
          ukOut: `−${n0(flows.ukOut)}`,
          death: `−${n0(flows.deaths)}`,
          birth: `+${n0(flows.births)}`,
        };
        const done = (p: Person) =>
          t >= p.t0 + (p.role === "in" || p.role === "out" ? WALK_MS : p.role === "death" ? 800 : 700);
        const list: (Kind | "net")[] = [...kinds, "net"];
        const rowH = (h - 8) / list.length;
        const gh = Math.max(10, Math.min(17, rowH * 0.24));
        const gw = gh * 0.56 + 1.5;
        const perLine = Math.max(1, Math.floor((panel - 130) / gw));
        let joined = 0;
        let gone = 0;
        for (const p of cast.people) {
          if (p.role === "here" || !done(p)) continue;
          if (p.role === "in" || p.role === "birth") joined += 1;
          else gone += 1;
        }
        list.forEach((row, ri) => {
          const y0 = 4 + ri * rowH;
          ctx.strokeStyle = ink.mix(0.18);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, y0 + rowH - 0.5);
          ctx.lineTo(panel, y0 + rowH - 0.5);
          ctx.stroke();
          const net = joined - gone;
          const n = row === "net" ? Math.abs(net) : cast.people.filter((p) => p.kind === row && done(p)).length;
          const total = row === "net" ? null : cast.people.filter((p) => p.kind === row).length;
          if (row !== "net") {
            ctx.fillStyle = sets[FLOW_TOKEN[row]]!.ink;
            ctx.fillRect(0, y0 + 7, 9, 9);
          }
          ctx.fillStyle = ink.ink;
          ctx.font = font(el, "--bo-f-data", 10);
          ctx.fillText(row === "net" ? "GREW BY" : KIND_LABEL[row].toUpperCase(), row === "net" ? 0 : 15, y0 + 15);
          ctx.textAlign = "right";
          ctx.font = font(el, "--bo-f-fig", 22, 300);
          // The exact published value is shown once this flow's act begins; the net once the year settles.
          const actOf: Record<Kind, keyof typeof ACT> = { in: "arrive", ukIn: "arrive", out: "leave", ukOut: "leave", death: "die", birth: "born" };
          const grew = flows.closing - flows.opening;
          const value = row === "net" ? (t >= at("settle", 1) - 200 ? `${grew >= 0 ? "+" : "−"}${n0(Math.abs(grew))}` : "") : show(actOf[row]) ? exact[row] : "";
          ctx.fillText(value, panel - 4, y0 + 20);
          ctx.font = font(el, "--bo-f-data", 10);
          ctx.fillText(row === "net" ? `${net >= 0 ? "+" : "−"}${n} figures` : `${n} of ${total} figures`, panel - 4, y0 + 34);
          ctx.textAlign = "left";
          const sp: Sprites = row === "net" ? sets["--bo-union"]! : sets[FLOW_TOKEN[row]]!;
          for (let i = 0; i < n; i += 1) {
            const x = (i % perLine) * gw + gw / 2;
            const y = y0 + 24 + gh + Math.floor(i / perLine) * (gh + 3);
            drawFigure(ctx, sp, { walk: false }, x, y, gh, false, row === "net" && net < 0 ? 0.3 : 1, 1);
          }
        });
        ctx.strokeStyle = ink.mix(0.18);
        ctx.beginPath();
        ctx.moveTo(panel + 12.5, 0);
        ctx.lineTo(panel + 12.5, h);
        ctx.stroke();
      }
      if (!rows && !narrow && show("arrive")) {
        caption(10, laneY - 70, uk ? "ARRIVED FROM ABROAD" : "ARRIVED", `+${n0(flows.intIn + (uk ? 0 : flows.ukIn))}`, FLOW_TOKEN.in, "left");
        arrow(10, bx0 - 12, laneY + 10);
      }
      if (!rows && !narrow && show("leave")) {
        caption(w - 10, laneY + 54, uk ? "LEFT FOR ABROAD" : "LEFT", `−${n0(flows.intOut + (uk ? 0 : flows.ukOut))}`, FLOW_TOKEN.out, "right");
        arrow(bx1 + 12, w - 10, laneY + 30);
      }
      if (!rows && show("die")) caption((bx0 + bx1) / 2, bottom + 30, "DIED", `−${n0(flows.deaths)}`, FLOW_TOKEN.death, "center");
      if (!rows && show("born")) caption((bx0 + bx1) / 2, 46, "BORN", `+${n0(flows.births)}`, FLOW_TOKEN.birth, "center");

      // ── People (clipped to the stage, so arrivals step out from behind the rows) ──
      ctx.save();
      ctx.beginPath();
      ctx.rect(panel + 13, 0, w - panel - 13, h);
      ctx.clip();
      const settleF = ease((t - at("settle")) / (at("settle", 1) - at("settle")));
      const quietF = clamp01(t / at("quiet", 1));
      for (const p of cast.people) {
        const sp: Sprites = sets[p.token]!;
        const neutral = sets[NEUTRAL]!;
        const slot = pos(p.slot, cast.slots);
        const place = (q: { x: number; y: number }) => {
          if (p.final < 0 || settleF <= 0) return q;
          const f = pos(p.final, cast.settled);
          return { x: q.x + (f.x - q.x) * settleF, y: q.y + (f.y - q.y) * settleF };
        };
        const u = t - p.t0;
        if (p.role === "here") {
          const q = place(slot);
          // The quiet open: the block builds up in reading order.
          const s = clamp01(quietF * 1.6 - (p.slot / cast.here) * 0.6);
          drawFigure(ctx, neutral, { walk: false }, q.x, q.y, fh, false, s);
        } else if (p.role === "in") {
          if (u < 0) continue;
          if (u < WALK_MS) {
            const f = u / WALK_MS;
            const x = panel - 20 + (slot.x - panel + 20) * f;
            const y = laneY + 10 + (slot.y - laneY - 10) * ease(f);
            drawFigure(ctx, sp, { walk: true, phase: ((u / 1000) * 1.7) % 1 }, x, y, fh, true);
          } else {
            const q = place(slot);
            drawFigure(ctx, sp, { walk: false }, q.x, q.y, fh);
          }
        } else if (p.role === "out") {
          if (t < at("leave")) {
            const s = clamp01(quietF * 1.6 - (p.slot / cast.here) * 0.6);
            drawFigure(ctx, neutral, { walk: false }, slot.x, slot.y, fh, false, s);
          } else if (u < 0) drawFigure(ctx, sp, { walk: false }, slot.x, slot.y, fh);
          else if (u < WALK_MS) {
            const f = u / WALK_MS;
            const x = slot.x + (w + 20 - slot.x) * f;
            const y = slot.y + (laneY + 30 - slot.y) * ease(f);
            drawFigure(ctx, sp, { walk: true, phase: ((u / 1000) * 1.7) % 1 }, x, y, fh, true);
          }
        } else if (p.role === "death") {
          if (t < at("die")) {
            const s = clamp01(quietF * 1.6 - (p.slot / cast.here) * 0.6);
            drawFigure(ctx, neutral, { walk: false }, slot.x, slot.y, fh, false, s);
          } else if (u < 0) drawFigure(ctx, sp, { walk: false }, slot.x, slot.y, fh);
          else if (u < 800) drawFigure(ctx, sp, { walk: false }, slot.x, slot.y + ease(u / 800) * 5, fh, false, 1 - ease(u / 800));
        } else if (u >= 0) {
          const q = place(slot);
          drawFigure(ctx, sp, { walk: false }, q.x, q.y, fh, false, ease(u / 700));
        }
      }

      ctx.restore();

      // ── The result, set once the block has settled ──
      if (t >= at("settle", 1) - 200) {
        const grew = flows.closing - flows.opening;
        ctx.strokeStyle = ink.mix(0.3);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bx0 + bw * 0.2, h - 74);
        ctx.lineTo(bx1 - bw * 0.2, h - 74);
        ctx.stroke();
        ctx.textAlign = "center";
        ctx.fillStyle = ink.ink;
        ctx.font = font(el, "--bo-f-head", Math.min(40, w * 0.04), 400);
        const mid = (panel + w) / 2;
        ctx.fillText(`${label} ${grew >= 0 ? "grew" : "shrank"} by ${n0(Math.abs(grew))}`, mid, h - 34);
        ctx.font = font(el, "--bo-f-data", 10);
        ctx.fillText(`${n0(flows.opening)} → ${n0(flows.closing)}  ·  ONE FIGURE = ${n0(per)} PEOPLE`, mid, h - 12);
        ctx.textAlign = "left";
      }
    },
    getT,
    [sets, cast, flows, label, uk, per, rows],
  );
  return (
    <div ref={host}>
      <canvas
        ref={ref}
        className={`${l.canvas} ${l.sequence}`}
        aria-label={`The population equation, year to mid-${flows.year}: ${label} grew by ${n0(flows.closing - flows.opening)}`}
      />
    </div>
  );
}

