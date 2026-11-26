/**
 * Plain title for glossary rows in Notes / Reference lists.
 *
 * Registry `short` is often an acronym (CCGT, REPD). Those belong in the
 * popover and glossary index — list headings should read as words.
 */
export function termListTitle(t: { short: string; full_name: string }): string {
  const full = t.full_name?.trim();
  if (!full || full === t.short) return t.short;
  if (isCodeShort(t.short)) return full;
  return t.short;
}

/** True when `short` looks like a code or acronym, not a plain phrase. */
export function isCodeShort(short: string): boolean {
  const s = short.trim();
  if (!s) return false;
  // Lowercase hyphenated words stay as reading forms (loan-to-value).
  if (s.includes("-") && s === s.toLowerCase()) return false;
  // Spaced titles that are still codes: "UK HPI", "ET 5.1".
  if (/\s/.test(s)) {
    const parts = s.split(/\s+/);
    return (
      parts.length <= 3 &&
      parts.every((p) => /^[A-Z0-9.]+$/.test(p) && p.length <= 6) &&
      parts.join("").length <= 14
    );
  }
  // Compact token with a capital → scheme / plant code (CCGT, CfD, HHSRS, REPD).
  return s.length <= 12 && /[A-Z]/.test(s) && /^[A-Za-z0-9./&+]+$/.test(s);
}
