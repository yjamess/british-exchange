"use client";

/**
 * 04 Counted coastline — the owner's combination (2026-12-01): Lanes' clean counting, Coastline's
 * places. Left: one counting row per flow that fills with figures as the year plays, plus the net.
 * Right: the outline; arrivals fly in from the sea on an arc and land at a figure spot, emigrants
 * take off and fly out; births build up and deaths break apart at the spots. Each flow has one
 * Electric-spectrum chart colour, on the figures and on its row's swatch (visual-identity › Colour).
 * Text stays in the brand inks. Pure function of time-in-year, like the other studies.
 */

import { useMemo, useRef } from "react";
import nations from "@/brand/map/uk-nations-display.json";
import type { EquationData, Flows, PlaceId } from "./data";
import { PLACES } from "./data";
import { clamp01, drawFigure, ease, useStage, useTokenSprites, type Sprites } from "./engine";
import { KIND_LABEL, buildEvents, figureCounts, type Kind } from "./Studies";
import l from "./lab.module.css";

export const FLOW_TOKEN: Record<Kind, string> = {
  in: "--bo-chart-1",
  out: "--bo-chart-2",
  birth: "--bo-chart-3",
  death: "--bo-chart-4",
  ukIn: "--bo-chart-6",
  ukOut: "--bo-chart-7",
};
const TOKENS = [...Object.values(FLOW_TOKEN), "--bo-electric", "--bo-union"];
const joins = (k: Kind) => k === "birth" || k === "in" || k === "ukIn";

type Shape = { code: string; path: string };
const SHAPES = (nations as { shapes: Shape[] }).shapes;
const VIEW = { w: 760, h: 880 };
const FLIGHT_MS = 1500;

function fontOf(el: HTMLElement | null, token: string, px: number, weight = 500) {
  const fam = el ? getComputedStyle(el).getPropertyValue(token).trim() : "";
  return `${weight} ${px}px ${fam || "ui-monospace, monospace"}`;
}

/** Quadratic arc from a to b, bowed upwards — a flight, not a road. */
function arc(a: { x: number; y: number }, b: { x: number; y: number }) {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len;
  let ny = dx / len;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  const c = { x: mx + nx * len * 0.32, y: my + ny * len * 0.32 };
  return (f: number) => ({
    x: (1 - f) * (1 - f) * a.x + 2 * (1 - f) * f * c.x + f * f * b.x,
    y: (1 - f) * (1 - f) * a.y + 2 * (1 - f) * f * c.y + f * f * b.y,
  });
}

export function CountedCoastline({
  flows,
  data,
  place,
  getT,
}: {
  flows: Flows;
  data: EquationData;
  place: PlaceId;
  getT: () => number;
}) {
  const host = useRef<HTMLDivElement>(null);
  const sets = useTokenSprites(host, TOKENS);
  const uk = place === "K02000001";
  const prefix = PLACES.find((p) => p.id === place)?.prefix ?? "";
  const evs = useMemo(() => buildEvents(flows, data.perFigure, place, "counted"), [flows, data.perFigure, place]);
  const counts = useMemo(() => figureCounts(flows, data.perFigure, uk), [flows, data.perFigure, uk]);
  const kinds: Kind[] = uk ? ["birth", "death", "in", "out"] : ["birth", "death", "in", "out", "ukIn", "ukOut"];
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
      if (!sets || home.length === 0) return;
      const ink = sets["--bo-electric"]!;
      const el = host.current;
      const narrow = w < 760;
      const tw = narrow ? w : Math.min(520, w * 0.4);
      const rowsH = narrow ? Math.min(h * 0.42, 300) : h;

      /* ── Counting rows ── */
      const rows: (Kind | "net")[] = [...kinds, "net"];
      const rowH = (rowsH - 12) / rows.length;
      const gh = Math.max(10, Math.min(18, rowH * 0.3));
      const gw = gh * 0.56 + 1.5;
      // Keep clear of the count printed at the row's right end.
      const perLine = Math.max(1, Math.floor((tw - 64) / gw));
      let joined = 0;
      let left = 0;
      for (const e of evs) {
        if (e.t0 > t) continue;
        if (joins(e.kind)) joined += 1;
        else left += 1;
      }
      rows.forEach((row, ri) => {
        const y0 = 6 + ri * rowH;
        ctx.strokeStyle = ink.mix(0.18);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, y0 + rowH - 0.5);
        ctx.lineTo(tw, y0 + rowH - 0.5);
        ctx.stroke();
        const done = row === "net" ? joined - left : evs.filter((e) => e.kind === row && e.t0 <= t).length;
        const total = row === "net" ? null : counts[row];
        // Swatch (chart colour) + label (brand ink).
        if (row !== "net") {
          ctx.fillStyle = sets[FLOW_TOKEN[row]]!.ink;
          ctx.fillRect(0, y0 + 6, 9, 9);
        }
        ctx.fillStyle = ink.ink;
        ctx.font = fontOf(el, "--bo-f-data", 10);
        ctx.fillText((row === "net" ? "GREW BY" : KIND_LABEL[row].toUpperCase()), row === "net" ? 0 : 15, y0 + 14);
        ctx.textAlign = "right";
        ctx.font = fontOf(el, "--bo-f-fig", 20, 300);
        ctx.fillText(row === "net" ? `${done >= 0 ? "+" : "−"}${Math.abs(done)}` : `${done}`, tw - 4, y0 + 18);
        if (total != null) {
          ctx.font = fontOf(el, "--bo-f-data", 10);
          ctx.fillText(`of ${total}`, tw - 4, y0 + 31);
        }
        ctx.textAlign = "left";
        // The net is not a flow: printed in Union (brand text ink), not a chart colour.
        const sp: Sprites = row === "net" ? sets["--bo-union"]! : sets[FLOW_TOKEN[row]]!;
        const n = Math.abs(Math.min(done, total ?? done));
        for (let i = 0; i < n; i += 1) {
          const x = 2 + (i % perLine) * gw + gw / 2;
          const y = y0 + 22 + gh + Math.floor(i / perLine) * (gh + 3);
          drawFigure(ctx, sp, { walk: false }, x, y, gh, false, row === "net" && done < 0 ? 0.3 : 1, 1);
        }
      });

      /* ── Map ── */
      const mx0 = narrow ? 0 : tw + 24;
      const my0 = narrow ? rowsH + 8 : 0;
      const mw = w - mx0;
      const mh = h - my0;
      const k = Math.min(mw / VIEW.w, mh / VIEW.h);
      const ox = mx0 + (mw - VIEW.w * k) / 2;
      const oy = my0 + (mh - VIEW.h * k) / 2;
      ctx.save();
      ctx.beginPath();
      ctx.rect(mx0, my0, mw, mh);
      ctx.clip();
      ctx.strokeStyle = ink.mix(0.12);
      ctx.beginPath();
      for (let y = my0 + 3; y < h; y += 6) {
        ctx.moveTo(mx0, y + 0.5);
        ctx.lineTo(w, y + 0.5);
      }
      ctx.stroke();
      pathsRef.current ??= SHAPES.map((x) => ({ code: x.code, p: new Path2D(x.path) }));
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(k, k);
      for (const s of pathsRef.current) {
        ctx.fillStyle = ink.paper;
        ctx.fill(s.p);
      }
      for (const s of pathsRef.current) {
        const on = !prefix || s.code[0] === prefix;
        ctx.strokeStyle = on ? ink.ink : ink.mix(0.4);
        ctx.lineWidth = (on ? 1.1 : 0.7) / k;
        ctx.stroke(s.p);
      }
      ctx.restore();

      const P = (x: number, y: number) => ({ x: ox + x * k, y: oy + y * k });
      const fh = Math.max(13, 18 * Math.min(1.2, k * 1.3));
      const reach = 250;
      const marks: { y: number; fn: () => void }[] = [];
      const trails: (() => void)[] = [];
      for (const e of evs) {
        const sp = sets[FLOW_TOKEN[e.kind]]!;
        const s = home[Math.floor(e.r * home.length)]!;
        let dx = s.x - cx;
        let dy = s.y - cy;
        const len = Math.hypot(dx, dy) || 1;
        const a = (e.r3 - 0.5) * 0.6;
        dx /= len;
        dy /= len;
        const sea = { x: s.x + (dx * Math.cos(a) - dy * Math.sin(a)) * reach, y: s.y + (dx * Math.sin(a) + dy * Math.cos(a)) * reach };
        const at = P(s.x, s.y);
        const stand = (p: { x: number; y: number }, screen = 1) =>
          marks.push({ y: p.y, fn: () => drawFigure(ctx, sp, { walk: false }, p.x, p.y, fh, false, screen) });
        const fly = (from: { x: number; y: number }, to: { x: number; y: number }, f: number) => {
          const path = arc(P(from.x, from.y), P(to.x, to.y));
          const p = path(f);
          trails.push(() => {
            ctx.strokeStyle = sp.ink;
            ctx.lineWidth = 1;
            ctx.setLineDash([2, 3]);
            ctx.beginPath();
            for (let q = 0; q <= 16; q += 1) {
              const pt = path((q / 16) * f);
              if (q === 0) ctx.moveTo(pt.x, pt.y);
              else ctx.lineTo(pt.x, pt.y);
            }
            ctx.stroke();
            ctx.setLineDash([]);
          });
          // Airborne figures sit a little smaller, above the line they draw.
          marks.push({ y: p.y + 1e4, fn: () => drawFigure(ctx, sp, { walk: false }, p.x, p.y, fh * 0.9) });
        };
        const u = t - e.t0;
        if (e.kind === "in" || e.kind === "ukIn") {
          const from = e.kind === "in" ? sea : away[Math.floor(e.r2 * away.length)];
          if (!from) continue;
          if (u < -FLIGHT_MS) continue;
          if (u < 0) fly(from, s, clamp01(1 + u / FLIGHT_MS));
          else stand(at);
        } else if (e.kind === "out" || e.kind === "ukOut") {
          const to = e.kind === "out" ? sea : away[Math.floor(e.r2 * away.length)];
          if (!to) continue;
          if (u < 0) stand(at);
          else if (u < FLIGHT_MS) fly(s, to, u / FLIGHT_MS);
        } else if (e.kind === "birth") {
          if (u >= 0) stand(at, ease(u / 800));
        } else {
          if (u < 0) stand(at);
          else if (u < 1100) stand({ x: at.x, y: at.y + ease(u / 1100) * 4 }, 1 - ease(u / 1100));
        }
      }
      trails.forEach((fn) => fn());
      marks.sort((p, q) => p.y - q.y).forEach((m) => m.fn());
      ctx.restore();
    },
    getT,
    [sets, evs, counts, home, away, cx, cy, prefix, uk],
  );
  return (
    <div ref={host}>
      <canvas
        ref={ref}
        className={`${l.canvas} ${l.coast}`}
        aria-label={`Counted coastline: people born, dying, arriving and leaving – year to mid-${flows.year}`}
      />
    </div>
  );
}
