"use client";

/**
 * Figure engine for the Population Equation film (ported from /design-lab/population-equation).
 * The film is a pure function of time-in-year: draw(ctx, w, h, t). Sprites are the round-headed
 * resident glyph (standing) and its 8-frame walk cycle, tinted per Electric-spectrum token.
 *
 * Appear and disappear are wipes against the figure's own ground line, never opacity or a dot
 * screen (owner, 2026-12-01: no flicker): `rise` 0→1 lifts a figure up out of the ground, 1→0
 * sinks it back in. Motion: ≤ 24 fps, DPR ≤ 2, paused off-screen, one still under reduced motion.
 */

import { useEffect, useRef, useState } from "react";
import { readInk } from "../../map/ink";

const WALK = { src: "/brand/plates/f-resident-walk.png", frames: 8, cell: 128, x: 40, y: 30, w: 52, h: 94 };
const STAND = { src: "/brand/plates/f-resident.png", x: 64, y: 49, w: 64, h: 132 };

export type Sprites = { walk: HTMLCanvasElement; stand: HTMLCanvasElement; ink: string; paper: string; mix: (t: number) => string };

function load(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = src;
  });
}

function tint(im: HTMLImageElement, ink: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = im.width;
  c.height = im.height;
  const g = c.getContext("2d")!;
  g.drawImage(im, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = ink;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

/**
 * One sprite set per CSS colour token. "mix:0.42" = the brand ink mixed toward paper — a solid
 * lighter ink, never opacity.
 */
export function useTokenSprites(host: React.RefObject<HTMLElement | null>, tokens: string[]): Record<string, Sprites> | null {
  const [sets, setSets] = useState<Record<string, Sprites> | null>(null);
  const key = tokens.join(",");
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let live = true;
    const base = readInk(el);
    const cs = getComputedStyle(el);
    void Promise.all([load(WALK.src), load(STAND.src)]).then(([w, s]) => {
      if (!live) return;
      const out: Record<string, Sprites> = {};
      for (const tk of key.split(",")) {
        const col = tk.startsWith("mix:") ? base.mix(Number(tk.slice(4))) : cs.getPropertyValue(tk).trim() || base.ink;
        out[tk] = { walk: tint(w, col), stand: tint(s, col), ink: col, paper: base.paper, mix: base.mix };
      }
      setSets(out);
    });
    return () => {
      live = false;
    };
  }, [host, key]);
  return sets;
}

export type Pose = { walk: true; phase: number } | { walk: false };

/**
 * One figure, feet at (x, y), `h` px tall; `flip` faces it right (the walk sprite faces left).
 * `rise` < 1 draws it partly below its ground line and clips there, so it grows up out of the
 * ground (births, the opening block) or sinks into it (deaths).
 */
export function drawFigure(
  ctx: CanvasRenderingContext2D,
  sp: Sprites,
  pose: Pose,
  x: number,
  y: number,
  h: number,
  flip = false,
  rise = 1,
) {
  if (rise <= 0) return;
  const src = pose.walk ? sp.walk : sp.stand;
  const box = pose.walk ? WALK : STAND;
  const sx = pose.walk ? WALK.cell * (Math.floor(pose.phase * WALK.frames) % WALK.frames) + WALK.x : STAND.x;
  const w = (h * box.w) / box.h;
  const drop = (1 - Math.min(1, rise)) * h;
  ctx.save();
  if (drop > 0) {
    ctx.beginPath();
    ctx.rect(x - w, y - h - 2, w * 2, h + 3);
    ctx.clip();
  }
  if (flip) {
    ctx.translate(x, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(src, sx, box.y, box.w, box.h, -w / 2, y - h + drop, w, h);
  } else {
    ctx.drawImage(src, sx, box.y, box.w, box.h, x - w / 2, y - h + drop, w, h);
  }
  ctx.restore();
}

/** Seeded PRNG (mulberry32) so a year always plays the same way. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const seedOf = (...parts: (string | number)[]) =>
  parts.join("|").split("").reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** House easing, close to --bo-ease cubic-bezier(0.2, 0.8, 0.2, 1). Nothing bouncy. */
export const ease = (u: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 3);
export const clamp01 = (u: number) => Math.min(1, Math.max(0, u));

/**
 * Canvas stage: DPR ≤ 2, ≤ 24 fps, paused off-screen, one still (`still`) under reduced motion.
 * `draw` must be a pure function of (w, h, t).
 */
export function useStage(
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void,
  getT: () => number,
  still: number,
  deps: unknown[],
) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let visible = true;
    let raf = 0;
    let last = 0;
    const paint = (t: number) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = c.clientWidth;
      const h = c.clientHeight;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      drawRef.current(ctx, w, h, t);
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || now - last < 1000 / 24) return;
      last = now;
      paint(getT());
    };
    const io = new IntersectionObserver(([e]) => {
      visible = Boolean(e?.isIntersecting);
    });
    io.observe(c);
    const ro = new ResizeObserver(() => paint(reduced ? still : getT()));
    ro.observe(c);
    if (reduced) paint(still);
    else raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}
