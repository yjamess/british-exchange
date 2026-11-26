"use client";

import { ChangeRows } from "../instrument/TimeChart";
import { explorerClasses as t, type SurfaceRead } from "../template";
import { LONG_FUELS, fmtChange, fmtPct, fmtTWh, value, type LongYear, type Measure } from "./long-run";

/** One comparison, on one scale. No second depiction or nested story navigation. */
export function CompareFlow({
  mix,
  from,
  to,
  measure,
  read = "chart",
}: {
  mix: LongYear[];
  from: number;
  to: number;
  measure: Measure;
  read?: SurfaceRead;
}) {
  const a = mix.find((row) => row.year === from) ?? mix[0];
  const b = mix.find((row) => row.year === to) ?? mix.at(-1);
  if (!a || !b) return null;
  const format = measure === "share" ? fmtPct : fmtTWh;
  const rows = LONG_FUELS.filter((f) => a.v[f.id] > 0 || b.v[f.id] > 0).map((f) => ({
    id: f.id,
    label: f.label,
    from: value(a, f.id, measure),
    to: value(b, f.id, measure),
  }));
  // Table: from / to / change — RankSurface is one column; use an explicit compare table.
  if (read === "table") {
    return (
      <div className={t.tableWrap}>
        <table className={t.table}>
          <thead>
            <tr>
              <th scope="col">Fuel</th>
              <th scope="col">{a.year}</th>
              <th scope="col">{b.year}</th>
              <th scope="col">Change</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">{row.label}</th>
                <td>{format(row.from)}</td>
                <td>{format(row.to)}</td>
                <td>{fmtChange(row.to - row.from, measure)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return (
    <ChangeRows
      label={`UK generation by fuel, ${a.year} to ${b.year}${measure === "share" ? "; share differences are percentage points" : ""}`}
      rows={rows}
      fromLabel={String(a.year)}
      toLabel={String(b.year)}
      format={format}
      reference={measure === "absolute" ? { label: "All generation", from: a.total, to: b.total } : undefined}
    />
  );
}
