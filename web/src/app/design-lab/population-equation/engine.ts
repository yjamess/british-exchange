"use client";

/**
 * Motion engine for the Population Equation lab. Every study is a pure function of time-in-year:
 * draw(ctx, w, h, t) — so pause, scrub, play and reduced motion (one still at the year's end) all
 * fall out of the same code. One ink: sprites are the people glyph masks tinted with --bo-electric;
 * births assemble and deaths break up by an ordered 4×4 Bayer screen (dot density, never opacity).
 */

import { useEffect, useRef, useState } from "react";
import { readInk } from "@/brand/map/ink";

/** One year on screen. Long enough for the Sequence study's acts to land one after another. */
export const YEAR_MS = 13000;
/** Events are spread over this share of the year so the last walkers arrive before it ends. */
export const EMIT = 0.72;
export const END = YEAR_MS + 600;

const WALK = { src: "/brand/plates/f-resident-walk.png", frames: 8, cell: 128, x: 40, y: 30, w: 52, h: 94 };
const STAND = { src: "/brand/plates/f-resident.png", x: 64, y: 49, w: 64, h: 132 };
export const WALK_ASPECT = WALK.w / WALK.h;
export const STAND_ASPECT = STAND.w / STAND.h;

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

export function useSprites(host: React.RefObject<HTMLElement | null>): Sprites | null {
  const [sprites, setSprites] = useState<Sprites | null>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let live = true;
    const ink = readInk(el);
    void Promise.all([load(WALK.src), load(STAND.src)]).then(([w, s]) => {
      if (live) setSprites({ walk: tint(w, ink.ink), stand: tint(s, ink.ink), ink: ink.ink, paper: ink.paper, mix: ink.mix });
    });
    return () => {
      live = false;
    };
  }, [host]);
  return sprites;
}

/**
 * One sprite set per CSS colour token (e.g. "--bo-chart-3"), for studies that tell flows apart by
 * the Electric spectrum — chart-only colours on marks, each matched by a legend swatch.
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
        // "mix:0.4" = the ink mixed toward paper (a solid lighter ink, never opacity).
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

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
let scratch: HTMLCanvasElement | null = null;

export type Pose = { walk: true; phase: number } | { walk: false };

/**
 * Draw one figure with its feet at (x, y), `h` px tall. `screen` 1 = solid; below 1 the figure is
 * knocked back through the Bayer screen (cells of `cell` px), so it builds up or breaks apart in dots.
 * `flip` faces it right (the sprite walks left).
 */
export function drawFigure(
  ctx: CanvasRenderingContext2D,
  sp: Sprites,
  pose: Pose,
  x: number,
  y: number,
  h: number,
  flip = false,
  screen = 1,
  cell = 2,
) {
  if (screen <= 0) return;
  const src = pose.walk ? sp.walk : sp.stand;
  const box = pose.walk ? WALK : STAND;
  const sx = pose.walk ? WALK.cell * (Math.floor(pose.phase * WALK.frames) % WALK.frames) + WALK.x : STAND.x;
  const w = (h * box.w) / box.h;
  const dx = x - w / 2;
  const dy = y - h;
  if (screen >= 1 && !flip) {
    ctx.drawImage(src, sx, box.y, box.w, box.h, dx, dy, w, h);
    return;
  }
  const W = Math.ceil(w) + 1;
  const H = Math.ceil(h) + 1;
  scratch ??= document.createElement("canvas");
  if (scratch.width < W || scratch.height < H) {
    scratch.width = Math.max(scratch.width, W);
    scratch.height = Math.max(scratch.height, H);
  }
  const g = scratch.getContext("2d")!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "source-over";
  g.clearRect(0, 0, W, H);
  if (flip) g.setTransform(-1, 0, 0, 1, w, 0);
  g.drawImage(src, sx, box.y, box.w, box.h, 0, 0, w, h);
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (screen < 1) {
    const k = screen * 16;
    g.globalCompositeOperation = "destination-out";
    g.fillStyle = "#000";
    for (let j = 0; j * cell < H; j += 1) {
      for (let i = 0; i * cell < W; i += 1) {
        if (BAYER[j & 3]![i & 3]! >= k) g.fillRect(i * cell, j * cell, cell, cell);
      }
    }
    g.globalCompositeOperation = "source-over";
  }
  ctx.drawImage(scratch, 0, 0, W, H, dx, dy, W, H);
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

/** n start times spread evenly over the emitting part of the year, with jitter. */
export function times(n: number, r: () => number): number[] {
  return Array.from({ length: n }, (_, i) => ((i + 0.15 + r() * 0.7) / Math.max(1, n)) * EMIT * YEAR_MS);
}

export const ease = (u: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 3);
export const clamp01 = (u: number) => Math.min(1, Math.max(0, u));

/**
 * Canvas stage: DPR ≤ 2, ≤ 24 fps, paused off-screen, one still under reduced motion.
 * `getT` reads the shared year clock; `draw` must be a pure function of (w, h, t).
 */
export function useStage(
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void,
  getT: () => number,
  deps: unknown[],
) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
    const ro = new ResizeObserver(() => paint(still ? END : getT()));
    ro.observe(c);
    if (still) paint(END);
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
