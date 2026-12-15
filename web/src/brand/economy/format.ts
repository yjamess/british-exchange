/**
 * Shared number primitives for Economy explorers (close audit 2026-11-28).
 * Every Economy formatter builds on these so all domains print the same way:
 * thousands separators, a true minus "−" (U+2212) before the £ sign, fixed decimals.
 */

export const MINUS = "−";

/** Absolute value with en-GB separators and fixed decimals: 2981.2 → "2,981", 0 dp. */
export function digits(v: number, dp = 0): string {
  return Math.abs(v).toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp });
}

/** Signed number: −1,234.5 (no plus sign). */
export function num(v: number, dp = 0): string {
  if (!Number.isFinite(v)) return "—";
  const body = digits(v, dp);
  return Number(body.replace(/,/g, "")) !== 0 && v < 0 ? `${MINUS}${body}` : body;
}

/** Signed with an explicit plus: +1.3, −0.7, 0.0. */
export function signed(v: number, dp = 1): string {
  if (!Number.isFinite(v)) return "—";
  const body = digits(v, dp);
  if (Number(body.replace(/,/g, "")) === 0) return body;
  return `${v > 0 ? "+" : MINUS}${body}`;
}

/** Money with the minus before the £: −£4.8bn, £2,981bn. `suffix` is "bn", "m" or "". */
export function gbp(v: number, dp = 0, suffix = ""): string {
  if (!Number.isFinite(v)) return "—";
  const body = digits(v, dp);
  const neg = v < 0 && Number(body.replace(/,/g, "")) !== 0;
  return `${neg ? MINUS : ""}£${body}${suffix}`;
}

/** Percent: 3.1%, −0.1%. */
export function pct(v: number, dp = 1): string {
  return Number.isFinite(v) ? `${num(v, dp)}%` : "—";
}

/** Percent change with explicit sign: +3.7%, −0.2%. */
export function pctSigned(v: number, dp = 1): string {
  return Number.isFinite(v) ? `${signed(v, dp)}%` : "—";
}

/** " – provisional" when an observation (or a flag) is not final. */
export function prov(x: { observation_status?: string | null } | boolean | null | undefined): string {
  const isProv = typeof x === "boolean" ? x : x?.observation_status === "provisional";
  return isProv ? " – provisional" : "";
}

/**
 * Financial / tax year label with an en dash: "2025-26", "2025/26", 2025 → "2025–26".
 * Accepts the start year as a number or any "YYYY?YY" string.
 */
export function fy(raw: string | number): string {
  if (typeof raw === "number") return `${raw}–${String((raw + 1) % 100).padStart(2, "0")}`;
  const m = raw.match(/^(\d{4})\s*[-/–]\s*(\d{2,4})$/);
  if (!m) return raw;
  return `${m[1]}–${m[2]!.slice(-2)}`;
}

/** Span between two labels that may themselves contain dashes: "2010–11 to 2026–27". */
export function span(from: string, to: string): string {
  if (from === to) return from;
  return /[–-]/.test(from) || /[–-]/.test(to) ? `${from} to ${to}` : `${from}–${to}`;
}
