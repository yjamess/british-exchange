"use client";

/**
 * Promise & delivery open panel — Housing is the reference.
 * Pull-quote + Promised | Delivered (when a matching series exists). No Verdict stamp.
 * Sources belong in the Notes / Reference band, not inside this panel.
 * Optional children: published delivery chart, linked records.
 */

import type { ReactNode } from "react";
import s from "./policy.module.css";

export type PromiseVerdictProps = {
  /** Exact words of the pledge, quoted. */
  quote: string;
  /** Who made it, when, and where it applies — short line under the quote. */
  made: string;
  /** Promised figure (already formatted). */
  promised: string;
  /** Unit under the promised figure. */
  unit: string;
  /** Delivered figure when a published series matches; omit when none. */
  delivered?: string | null;
  /** Unit and optional period under Delivered (e.g. "homes – Total 2015 to 2023"). */
  deliveredDetail?: string;
  /** Why it is (or is not) scored, and any period note. */
  finding?: string | null;
  /** Accessible name for the open panel. */
  label?: string;
  children?: ReactNode;
};

/** Drop wrapping ASCII/smart quotes — the blockquote is the mark; keep the measure flush. */
export function unwrapQuote(raw: string) {
  const t = raw.trim();
  const pairs: [string, string][] = [
    ['"', '"'],
    ["\u201c", "\u201d"],
    ["'", "'"],
    ["\u2018", "\u2019"],
  ];
  for (const [a, b] of pairs) {
    if (t.length >= 2 && t.startsWith(a) && t.endsWith(b)) return t.slice(a.length, -b.length).trim();
  }
  return t;
}

export function PromiseVerdict({
  quote,
  made,
  promised,
  unit,
  delivered = null,
  deliveredDetail,
  finding = null,
  label = "Promise and delivery",
  children,
}: PromiseVerdictProps) {
  const hasDelivered = delivered != null && delivered !== "";
  return (
    <div className={s.verdict} role="region" aria-label={label}>
      <blockquote className={s.verdictQuote}>
        <p>{unwrapQuote(quote)}</p>
        <footer className={s.verdictMade}>{made}</footer>
      </blockquote>

      <div
        className={s.verdictGrid}
        data-cols={hasDelivered ? "2" : "1"}
        role="group"
        aria-label="Promised and delivered"
      >
        <div className={s.verdictCell}>
          <p className={s.sec}>Promised</p>
          <p className="bo-fig">{promised}</p>
          <p className={s.verdictValue}>{unit}</p>
        </div>
        {hasDelivered ? (
          <div className={s.verdictCell}>
            <p className={s.sec}>Delivered</p>
            <p className="bo-fig">{delivered}</p>
            <p className={s.verdictValue}>{deliveredDetail ?? unit}</p>
          </div>
        ) : null}
      </div>

      {finding ? <p className={s.verdictFinding}>{finding}</p> : null}

      {/* Caller wraps the delivery chart in `.dossierInstrument`; linked records sit beside it. */}
      {children}
    </div>
  );
}
