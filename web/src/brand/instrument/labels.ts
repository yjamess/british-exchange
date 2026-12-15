/**
 * Say it once: drop the label parts every row shares.
 *
 * Labels are built as parts joined by " – " (`United Kingdom – Females`). When every row carries
 * the same part (the place or sex the reader already chose in the controls), that part is dropped,
 * so legends, line labels and readout rows name only what tells the rows apart.
 * One row, or rows with nothing in common, keep their labels. docs/visual-identity.md › Say it once.
 */
const SEP = " – ";

export function shortLabels<T extends { label: string }>(rows: T[]): T[] {
  if (rows.length < 2) return rows;
  const parts = rows.map((r) => r.label.split(SEP));
  const shared = parts[0]!.filter((p) => parts.every((ps) => ps.includes(p)));
  if (shared.length === 0) return rows;
  return rows.map((r, j) => {
    const kept = parts[j]!.filter((p) => !shared.includes(p));
    return kept.length > 0 ? { ...r, label: kept.join(SEP) } : r;
  });
}
