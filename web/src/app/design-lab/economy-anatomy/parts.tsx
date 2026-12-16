"use client";

/** Shared pieces for the Economy "Anatomy" lab: study tile, toggle, glyph mask, formatters. Lab only. */

import type { CSSProperties, ReactNode } from "react";
import s from "../housing-inspo/inspo.module.css";
import c from "../economy-counted/counted.module.css";
import a from "./anatomy.module.css";

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const month = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
export const fy = (id: string) => id.replace("-", "–");
export const bn = (v: number, dp = 1) => `£${v.toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp })}bn`;
export const gbp = (v: number, dp = 0) => `£${v.toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp })}`;
export const millions = (thousands: number) => `${(thousands / 1000).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} million`;

/** Register of a study: where it sits in the page cadence. */
export type Register = "dense" | "illustrated" | "quiet";
const REGISTER_LABEL: Record<Register, string> = {
  dense: "Dense statistical",
  illustrated: "Illustrated stage",
  quiet: "Quiet analytical",
};

export function Study({
  n,
  tab,
  title,
  register,
  from,
  wide = true,
  children,
}: {
  n: string;
  tab: string;
  title: string;
  register: Register;
  /** Owner note: source + what the study tries. Lab chrome only — never ported as UI copy. */
  from: ReactNode;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <article className={c.tile} data-wide={wide || undefined}>
      <header className={c.tileHead}>
        <span className={s.n}>{n}</span>
        <span className={s.for}>
          {tab} · {REGISTER_LABEL[register]}
        </span>
      </header>
      <h2 className={c.title}>{title}</h2>
      <div className={s.art}>{children}</div>
      <p className={s.from}>{from}</p>
    </article>
  );
}

export function Missing({ what }: { what: string }) {
  return <p className={a.missing}>{what} is not loaded from the Exchange API right now.</p>;
}

/** Joined square choice (house selection mark). Lab stand-in for the Explorer's outer MenuControl. */
export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className={a.choice} role="group" aria-label={label}>
      <span className={a.choiceLabel}>{label}</span>
      <div className={a.choiceRow}>
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** A plate mask printed in the one ink at a fixed box (glyphs never encode size). */
export function Glyph({ src, size, label, style }: { src: string; size: number; label?: string; style?: CSSProperties }) {
  return (
    <i
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={a.glyph}
      style={{ width: size, height: size, maskImage: `url(${src})`, WebkitMaskImage: `url(${src})`, ...style }}
    />
  );
}

/** Largest-remainder rounding to a whole (e.g. 100 people). */
export function apportion(parts: { id: string; v: number }[], whole: number): Record<string, number> {
  const sum = parts.reduce((t, p) => t + p.v, 0) || 1;
  const raw = parts.map((p) => ({ id: p.id, x: (p.v / sum) * whole }));
  const out: Record<string, number> = Object.fromEntries(raw.map((r) => [r.id, Math.floor(r.x)]));
  let left = whole - Object.values(out).reduce((t, v) => t + v, 0);
  for (const r of [...raw].sort((p, q) => (q.x % 1) - (p.x % 1))) {
    if (left <= 0) break;
    out[r.id]! += 1;
    left -= 1;
  }
  return out;
}

/** People glyph plates (people-glyphs.py → web/public/brand/plates/f-<id>.png). */
export const PERSON = (id: string) => `/brand/plates/f-${id}.png`;
