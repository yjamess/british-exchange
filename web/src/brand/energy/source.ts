import { formatSource } from "../template";
import type { Pt } from "../data";
import { viewSpec } from "./views";
import type { EnergyDomainId } from "./domain-sources";

/**
 * Notes source row: `Publisher – series – geography – period`.
 *
 * `at` carries what the stage actually shows, worked out at runtime from the plotted data
 * (e.g. `{ period: "1998–2025" }`, `{ geography: "Great Britain" }`). It wins over the view's
 * static evidence. The static `evidence.period` is only a fallback and must itself be a period
 * ("Quarterly 1998–2026", "As of 5 November 2026"), never a method sentence.
 */
export function energySource(
  domain: EnergyDomainId,
  view: string,
  source: string,
  at?: { period?: string | null; geography?: string | null },
): string {
  const evidence = viewSpec(domain, view)?.evidence;
  return formatSource(source, at?.geography ?? evidence?.geography, at?.period ?? evidence?.period);
}

/** "1998–2025" from plotted points or years; a single year prints once; empty → null. */
export function spanLabel(input: readonly (Pt | number)[]): string | null {
  const ts = input.map((p) => (typeof p === "number" ? p : p.t)).filter((t) => Number.isFinite(t));
  if (!ts.length) return null;
  const a = Math.floor(Math.min(...ts) + 1e-6);
  const b = Math.floor(Math.max(...ts) + 1e-6);
  return a === b ? String(a) : `${a}–${b}`;
}

/** " – provisional" when the point is provisional, else "". Append to figure notes and titles. */
export const prov = (pt: { provisional?: boolean } | null | undefined): string =>
  pt?.provisional ? " – provisional" : "";

/** Fixed decimals with a true minus (U+2212) — use instead of bare `toFixed` for anything that can go negative. */
export function signed(v: number, dp = 1, opts: { plus?: boolean } = {}): string {
  const body = Math.abs(v).toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp });
  if (v < 0 && Number(body.replace(/,/g, "")) !== 0) return `−${body}`;
  return v > 0 && opts.plus ? `+${body}` : body;
}
