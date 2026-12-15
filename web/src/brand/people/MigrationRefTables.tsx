"use client";

/**
 * Migration › Data — observation tables for the detailed census birthplace (TS012), the earlier survey
 * records (LTIM Table 2.02) and the nationality name matches. Housing Land Data pattern: one table per
 * dataset, `tableGroup` + `stageTitle` + `tableWrap` / `table`; EmptyStage "In preparation" when not loaded.
 */

import { EmptyStage, explorerClasses as t } from "../template";
import { fmtPeople, noteField, usableObs } from "./migration-model";
import type { BirthDetailedPack, NameMatch, SeriesPack } from "./types";

/**
 * Why Earlier records has nothing to draw. Three different things used to share one line,
 * "not loaded from the cloud yet": the request failed (`pack` is null), the cloud holds no rows,
 * or the rows exist but not for the chosen flow and country group. Say which, so a slow or failed
 * request is not mistaken for missing data.
 */
export function HistoryUnavailable({ pack }: { pack: SeriesPack | null }) {
  if (pack == null) {
    return (
      <EmptyStage label="Could not load">
        Earlier survey records could not be reached just now. This is a loading problem, not missing data. Reload the page to try again.
      </EmptyStage>
    );
  }
  if (pack.observations.length === 0) {
    return <EmptyStage label="In preparation">Earlier survey records are not in the cloud yet.</EmptyStage>;
  }
  return <EmptyStage label="Not available">The survey has no estimate for this country group and flow.</EmptyStage>;
}

export function BirthDetailedTable({ pack, place, titleId }: { pack: BirthDetailedPack | null; place: string; titleId: string }) {
  const p = pack?.places.find((x) => x.code === place);
  if (!p) {
    return <EmptyStage label="In preparation">Detailed Census 2021 country of birth is not loaded from the cloud yet.</EmptyStage>;
  }
  // Tree order: each group, then what sits inside it (the API returns rows alphabetically).
  const children = new Map<string, typeof p.rows>();
  for (const r of p.rows) (children.get(r.parent) ?? children.set(r.parent, []).get(r.parent)!).push(r);
  const ordered: typeof p.rows = [];
  const seen = new Set<string>();
  const walk = (parent: string) => {
    const kids = [...(children.get(parent) ?? [])].sort((a, b) => Number(a.leaf) - Number(b.leaf) || a.birthplace.localeCompare(b.birthplace));
    for (const r of kids) {
      if (seen.has(r.kind)) continue;
      seen.add(r.kind);
      ordered.push(r);
      walk(r.birthplace);
    }
  };
  walk("");
  for (const r of p.rows) if (!seen.has(r.kind)) ordered.push(r);
  return (
    <div className={t.tableGroup}>
      <p className={t.stageTitle} id={`${titleId}-ts012`}>
        Country of birth, detailed – {p.name} – Census Day 2021 – usual residents
      </p>
      <div className={t.tableWrap}>
        <table className={t.table} aria-labelledby={`${titleId}-ts012`}>
          <thead>
            <tr>
              <th scope="col">Country of birth</th>
              <th scope="col">Part of</th>
              <th scope="col">Named country</th>
              <th scope="col">Residents</th>
              <th scope="col">Share of residents</th>
            </tr>
          </thead>
          <tbody>
            {p.total != null ? (
              <tr>
                <th scope="row">All usual residents</th>
                <td>—</td>
                <td>—</td>
                <td>{fmtPeople(p.total)}</td>
                <td>100%</td>
              </tr>
            ) : null}
            {ordered.map((r) => (
              <tr key={r.kind}>
                <th scope="row" style={{ paddingLeft: `${Math.max(0, r.level - 1) * 0.75}rem`, fontWeight: r.leaf ? undefined : 500 }}>
                  {r.birthplace}
                </th>
                <td>{r.parent || "—"}</td>
                <td>{r.named ? "Yes" : "No"}</td>
                <td>{fmtPeople(r.n)}</td>
                <td>{p.total ? `${((r.n / p.total) * 100).toFixed(2)}%` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const VERSION: Record<string, string> = {
  as_published: "As published",
  original: "Original",
  census_2011_revised: "Revised after the 2011 Census",
};
const FLOW: Record<string, string> = { net: "Net", immigration: "Immigration", emigration: "Emigration" };

export function HistoricalTable({
  pack,
  edition,
  flow,
  titleId,
}: {
  pack: SeriesPack | null;
  edition: "old" | "new";
  flow: string;
  titleId: string;
}) {
  type Row = { year: number; group: string; parent: string; level: number; version: string; central: number | null; ci: number | null };
  const rows = new Map<string, Row>();
  for (const r of usableObs(pack?.observations ?? [])) {
    if (noteField(r.notes, "series") !== `LTIM-2.02-${edition}` || noteField(r.notes, "area") !== "uk") continue;
    if (noteField(r.notes, "flow") !== flow) continue;
    const year = Number(r.period_start.slice(0, 4));
    const version = noteField(r.notes, "revision");
    const key = `${year}|${noteField(r.notes, "kind")}|${version}`;
    const row =
      rows.get(key) ??
      rows
        .set(key, {
          year,
          group: noteField(r.notes, "label"),
          parent: noteField(r.notes, "parent"),
          level: Number(noteField(r.notes, "level")) || 0,
          version,
          central: null,
          ci: null,
        })
        .get(key)!;
    if (noteField(r.notes, "bound") === "ci95") row.ci = r.value!;
    else row.central = r.value!;
  }
  const labelOf = new Map<string, string>();
  for (const r of usableObs(pack?.observations ?? [])) {
    if (noteField(r.notes, "series") === `LTIM-2.02-${edition}`) labelOf.set(noteField(r.notes, "kind"), noteField(r.notes, "label"));
  }
  const list = [...rows.values()].sort((a, b) => a.year - b.year || a.level - b.level || a.group.localeCompare(b.group) || a.version.localeCompare(b.version));
  if (!list.length) {
    return <HistoryUnavailable pack={pack} />;
  }
  const span = edition === "old" ? "1991 to 2015" : "2004 to 2019";
  return (
    <div className={t.tableGroup}>
      <p className={t.stageTitle} id={`${titleId}-202`}>
        {FLOW[flow] ?? flow} by country of last or next residence – {edition === "old" ? "older" : "newer"} country groups – United Kingdom – {span} – people
      </p>
      <div className={t.tableWrap}>
        <table className={t.table} aria-labelledby={`${titleId}-202`}>
          <thead>
            <tr>
              <th scope="col">Year</th>
              <th scope="col">Country group</th>
              <th scope="col">Part of</th>
              <th scope="col">Estimate</th>
              <th scope="col">95% interval (±)</th>
              <th scope="col">Version</th>
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <tr key={`${r.year}-${r.group}-${r.version}`}>
                <th scope="row">{r.year}</th>
                <td style={{ paddingLeft: `${r.level * 0.75}rem` }}>{r.group}</td>
                <td>{r.parent ? (labelOf.get(r.parent) ?? r.parent) : "—"}</td>
                <td>{r.central != null ? fmtPeople(r.central) : "—"}</td>
                <td>{r.ci != null ? fmtPeople(r.ci) : "—"}</td>
                <td>{VERSION[r.version] ?? r.version}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const SOURCE: Record<string, string> = { ltim: "ONS nationality (LTIM)", home_office: "Home Office nationality (visas)" };

export function NameMatchTable({ rows, source, titleId }: { rows: NameMatch[] | null; source: "all" | "ltim" | "home_office"; titleId: string }) {
  if (!rows) {
    return <EmptyStage label="In preparation">The nationality name matches are not loaded from the cloud yet.</EmptyStage>;
  }
  const list = rows
    .filter((r) => source === "all" || r.source === source)
    .sort((a, b) => a.source.localeCompare(b.source) || a.name.localeCompare(b.name));
  return (
    <div className={t.tableGroup}>
      <p className={t.stageTitle} id={`${titleId}-names`}>
        Nationality names matched to census country of birth – {list.length} names
      </p>
      <div className={t.tableWrap}>
        <table className={t.table} aria-labelledby={`${titleId}-names`}>
          <thead>
            <tr>
              <th scope="col">Name as published</th>
              <th scope="col">Published by</th>
              <th scope="col">Country</th>
              <th scope="col">Country code</th>
              <th scope="col">Census country of birth</th>
              <th scope="col">Note</th>
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <tr key={`${r.source}-${r.name}`}>
                <th scope="row">{r.name}</th>
                <td>{SOURCE[r.source] ?? r.source}</td>
                <td>{r.country}</td>
                <td>{r.iso3}</td>
                <td>{r.census ?? "Not named"}</td>
                <td>{r.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
