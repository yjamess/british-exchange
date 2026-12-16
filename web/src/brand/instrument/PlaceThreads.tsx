"use client";

/**
 * PlaceThreads — two ledgers of places joined by threads (e.g. country of birth → region where
 * people live). One ink. Threads are drawn only from the picked place: they leave it in order of
 * the far end (a comb, so none cross where they start), hold together, then fan out. Thread weight
 * is stepped from the value on fixed thresholds.
 *
 * Each place is a `PlaceIcon` outline at one size. The picked place fills solid; each place it
 * links to fills from the bottom to the share of the **left** place's total that the link holds
 * (left picked: share of that place's total in each right place; right picked: share of each left
 * place's total found in the picked one). Selection is the caller's (URL) state.
 *
 * `web` draws every link behind the picked ones as hairlines in the palest tone, so the whole
 * pattern shows while the picked place still reads on top.
 *
 * Hover (pointer): a thread darkens to solid ink and, when `readout` is supplied, the shared
 * ReadoutCard floats beside the pointer (TimeChart / ToneGrid card). Inspection has no motion.
 *
 * Motion (instrument helpers): on each pick, threads draw one after another, largest first, and
 * fills travel to their new share (RETIME_MS). Reduced motion and server render show the end state.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { band } from "../map/model";
import { PlaceIcon, type IconShape } from "../map/PlaceIcon";
import { easeOut, RETIME_MS, setOf, tween, useTweened } from "./motion";
import { ReadoutCard, type ReadoutRow } from "./ReadoutCard";
import s from "./placeThreads.module.css";

export type ThreadEnd = {
  id: string;
  label: string;
  /** The place's own total (left: everyone in the group; right: the place's comparable total). */
  total: number;
  shape: IconShape | undefined;
  /** Printed under or beside the name when no link is shown (defaults to the formatted total). */
  note?: string;
};

export type ThreadPick = { side: "left" | "right"; id: string };

export type ThreadReadout = { head: ReactNode; rows: readonly ReadoutRow[] };

/* Layout, px: rows of the long column, icon boxes, and the gutter between icon and thread. */
const ROW = 24;
const ICON_LEFT = 18;
const ICON_RIGHT = 40;
const GAP = 4;
const PAD_Y = 12;
/** Thread weights for the seven steps of `thresholds` (six breaks). */
const WEIGHTS = [0.5, 0.7, 0.95, 1.25, 1.6, 2, 2.5];

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function PlaceThreads({
  label,
  heads,
  left,
  right,
  value,
  thresholds,
  pick,
  onPick,
  format,
  formatTotal = format,
  formatShare = (v) => `${Math.round(v * 100)}%`,
  web = false,
  readout,
}: {
  /** Accessible name for the figure. */
  label: string;
  /** Column heads, e.g. ["Born in", "Lives in"]. */
  heads: [string, string];
  left: ThreadEnd[];
  right: ThreadEnd[];
  /** The link between left[i] and right[j]; null or 0 draws nothing. */
  value: (i: number, j: number) => number | null;
  /** Six ascending breaks for the stepped thread weight. */
  thresholds: number[];
  pick: ThreadPick;
  onPick: (pick: ThreadPick) => void;
  format: (v: number) => string;
  formatTotal?: (v: number) => string;
  formatShare?: (share: number) => string;
  /** Draw every link (at or above the first threshold) behind the picked place's threads. */
  web?: boolean;
  /** Card for a hovered thread (left[i] → right[j], value v). Omit for no card. */
  readout?: (i: number, j: number, v: number) => ThreadReadout;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(960);
  useIsoLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setWidth(Math.max(320, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pi = pick.side === "left" ? left.findIndex((l) => l.id === pick.id) : right.findIndex((r) => r.id === pick.id);
  const side = pi < 0 ? "left" : pick.side;
  const at = Math.max(0, pi);

  // Columns scale with the width; the long column sets the height.
  const h = PAD_Y * 2 + left.length * ROW;
  const lx = Math.min(Math.max(width * 0.3, 190), 300);
  const rx = width - Math.min(Math.max(width * 0.26, 170), 260);
  const ly = (i: number) => PAD_Y + i * ROW + ROW / 2;
  const rGap = (h - PAD_Y * 2) / Math.max(1, right.length);
  const ry = (j: number) => PAD_Y + j * rGap + rGap / 2;

  const links = useMemo(() => {
    const out: { i: number; j: number; v: number }[] = [];
    if (side === "left") right.forEach((_, j) => { const v = value(at, j); if (v) out.push({ i: at, j, v }); });
    else left.forEach((_, i) => { const v = value(i, at); if (v) out.push({ i, j: at, v }); });
    return out;
  }, [left, right, value, side, at]);

  // Comb: slots along the picked icon's edge, ordered by the far end's row.
  const comb = useMemo(() => {
    const n = links.length;
    const span = side === "left" ? ICON_LEFT - 4 : ICON_RIGHT - 12;
    const m = new Map<string, number>();
    [...links]
      .sort((a, b) => (side === "left" ? a.j - b.j : a.i - b.i))
      .forEach((t, r) => m.set(`${t.i}-${t.j}`, n > 1 ? -span / 2 + (span * r) / (n - 1) : 0));
    return m;
  }, [links, side]);

  const x0 = lx + ICON_LEFT / 2 + GAP;
  const x1 = rx - ICON_RIGHT / 2 - GAP;
  const path = (i: number, j: number) => {
    const c = comb.get(`${i}-${j}`) ?? 0;
    const y0 = ly(i) + (side === "left" ? c : 0);
    const y1 = ry(j) + (side === "right" ? c : 0);
    const dx = x1 - x0;
    // Hold as a bundle near the picked end, fan late toward the far end.
    const [c1, c2] = side === "left" ? [0.62, 0.5] : [0.5, 0.38];
    return `M${x0},${y0} C${x0 + dx * c1},${y0} ${x0 + dx * c2},${y1} ${x1},${y1}`;
  };

  // Fills: picked = 1; linked = share of the left place's total; others 0. They travel on change.
  const target = useMemo(() => {
    const t: Record<string, number> = {};
    left.forEach((l, i) => (t[`l${i}`] = side === "left" ? (i === at ? 1 : 0) : (links.find((x) => x.i === i)?.v ?? 0) / (l.total || 1)));
    right.forEach((_, j) => (t[`r${j}`] = side === "right" ? (j === at ? 1 : 0) : (links.find((x) => x.j === j)?.v ?? 0) / (left[at]?.total || 1)));
    return t;
  }, [left, right, links, side, at]);
  const fills = useTweened(target) ?? target;

  // Threads draw on each pick, largest first.
  const [k, setK] = useState(1);
  const pickKey = `${side}:${at}`;
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setK(1);
    setK(0);
    return tween(RETIME_MS, (x) => x, setK);
  }, [pickKey]);
  const order = useMemo(() => [...links].sort((a, b) => b.v - a.v).map((t) => `${t.i}-${t.j}`), [links]);

  const choose = (p: ThreadPick) => onPick(p);
  const onKey = (e: KeyboardEvent, p: ThreadPick) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(p);
    }
  };
  // Hover: the thread under the pointer, and where its card sits inside the figure.
  const [hot, setHot] = useState<{ i: number; j: number; v: number; x: number; y: number } | null>(null);
  const onThread = (e: PointerEvent, i: number, j: number, v: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    setHot({ i, j, v, x: e.clientX - r.left, y: e.clientY - r.top });
  };
  const hit = (i: number, j: number, v: number, d: string) => (
    <path
      key={`h${i}-${j}`}
      d={d}
      className={s.hitLine}
      onPointerEnter={(e) => onThread(e, i, j, v)}
      onPointerMove={(e) => onThread(e, i, j, v)}
      onPointerLeave={() => setHot(null)}
    />
  );
  const webPath = (i: number, j: number) => {
    const mid = (x0 + x1) / 2;
    return `M${x0},${ly(i)} C${mid},${ly(i)} ${mid},${ry(j)} ${x1},${ry(j)}`;
  };
  const hotPath = hot ? (links.some((t) => t.i === hot.i && t.j === hot.j) ? path(hot.i, hot.j) : webPath(hot.i, hot.j)) : null;
  const card = hot && readout ? readout(hot.i, hot.j, hot.v) : null;
  const CARD_W = 300;

  const linkOf = (sideKey: "left" | "right", idx: number) => links.find((t) => (sideKey === "left" ? t.i === idx : t.j === idx));

  return (
    <div className={s.root} ref={box}>
      <div className={s.heads} style={{ gridTemplateColumns: `${lx}px 1fr ${width - rx}px` }} aria-hidden="true">
        <span className={s.headLeft}>{heads[0]}</span>
        <span />
        <span>{heads[1]}</span>
      </div>
      <svg className={s.svg} width={width} height={h} viewBox={`0 0 ${width} ${h}`} role="group" aria-label={label}>
        {web ? (
          <g className={s.web} aria-hidden="true">
            {left.map((_, i) =>
              right.map((_, j) => {
                const v = value(i, j);
                if (v == null || v < (thresholds[0] ?? 0)) return null;
                return <path key={`w${i}-${j}`} d={webPath(i, j)} strokeWidth={WEIGHTS[band(v, thresholds) ?? 0]! / 2} />;
              }),
            )}
          </g>
        ) : null}
        <g className={s.threads}>
          {links.map((t) => {
            const id = `${t.i}-${t.j}`;
            const drawn = setOf(k, order.indexOf(id), order.length);
            return (
              <path
                key={`${pickKey}-${id}`}
                d={path(t.i, t.j)}
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - easeOut(drawn)}
                strokeWidth={WEIGHTS[band(t.v, thresholds) ?? 0]}
              />
            );
          })}
        </g>
        {hotPath && hot ? <path className={s.hot} d={hotPath} strokeWidth={WEIGHTS[band(hot.v, thresholds) ?? 0]! + 0.75} /> : null}
        <g aria-hidden="true">
          {web
            ? left.flatMap((_, i) =>
                right.map((_, j) => {
                  const v = value(i, j);
                  if (v == null || v < (thresholds[0] ?? 0) || links.some((t) => t.i === i && t.j === j)) return null;
                  return hit(i, j, v, webPath(i, j));
                }),
              )
            : null}
          {links.map((t) => hit(t.i, t.j, t.v, path(t.i, t.j)))}
        </g>

        {left.map((l, i) => {
          const on = side === "left" && i === at;
          const link = side === "right" ? linkOf("left", i) : undefined;
          return (
            <g
              key={l.id}
              className={s.row}
              data-on={on || undefined}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={`${l.label}: ${formatTotal(l.total)}`}
              onClick={() => choose({ side: "left", id: l.id })}
              onKeyDown={(e) => onKey(e, { side: "left", id: l.id })}
            >
              <rect className={s.hit} x={0} y={ly(i) - ROW / 2} width={lx + ICON_LEFT / 2} height={ROW} />
              <rect className={s.rule} x={0} y={ly(i) - ROW / 2 + 3} width={2} height={ROW - 6} />
              <text className={s.fig} x={lx * 0.32} y={ly(i)} textAnchor="end">
                {link ? `${format(link.v)} · ${formatShare(link.v / (l.total || 1))}` : (l.note ?? formatTotal(l.total))}
              </text>
              <text className={s.name} x={lx - ICON_LEFT / 2 - GAP * 2} y={ly(i)} textAnchor="end">
                {l.label}
              </text>
              <PlaceIcon shape={l.shape} x={lx} y={ly(i)} size={ICON_LEFT} fill={fills[`l${i}`] ?? 0} label={l.label} />
            </g>
          );
        })}

        {right.map((r, j) => {
          const on = side === "right" && j === at;
          const link = side === "left" ? linkOf("right", j) : undefined;
          const tx = rx + ICON_RIGHT / 2 + GAP * 3;
          return (
            <g
              key={r.id}
              className={s.row}
              data-on={on || undefined}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={`${r.label}: ${formatTotal(r.total)}`}
              onClick={() => choose({ side: "right", id: r.id })}
              onKeyDown={(e) => onKey(e, { side: "right", id: r.id })}
            >
              <rect className={s.hit} x={rx - ICON_RIGHT / 2 - GAP} y={ry(j) - rGap / 2} width={width - rx + ICON_RIGHT / 2 + GAP} height={rGap} />
              <rect className={s.rule} x={width - 2} y={ry(j) - ICON_RIGHT / 2} width={2} height={ICON_RIGHT} />
              <PlaceIcon shape={r.shape} x={rx} y={ry(j)} size={ICON_RIGHT} fill={fills[`r${j}`] ?? 0} label={r.label} />
              <text className={s.name} x={tx} y={ry(j) - 8}>
                {r.label}
              </text>
              <text className={s.fig} x={tx} y={ry(j) + 9}>
                {link ? `${format(link.v)} · ${formatShare(link.v / (left[at]?.total || 1))}` : (r.note ?? formatTotal(r.total))}
              </text>
            </g>
          );
        })}
      </svg>
      {card && hot ? (
        <ReadoutCard
          head={card.head}
          rows={card.rows}
          style={{ width: CARD_W, top: hot.y + 16, left: Math.max(0, Math.min(width - CARD_W, hot.x - CARD_W / 2)) }}
        />
      ) : null}
    </div>
  );
}
