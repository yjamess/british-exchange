"use client";

/**
 * Tax › Data — observation tables over the domain's Ready packs (close audit 2026-11-28).
 * One table at a time, chosen by the Table menu in the canvas ControlRow. The worked
 * income tax and National Insurance steps live here (moved off the Rates and thresholds stage).
 */

import type { ReactNode } from "react";
import type { Observation } from "@/lib/api";
import { EmptyStage, explorerClasses as t } from "../template";
import { ECONOMY_SOURCE } from "./citations";
import { finalObs } from "./debt-model";
import { fy, gbp, num, pct } from "./format";
import { ANATOMY_CATEGORIES, ANATOMY_CG_CATEGORIES } from "./tax-anatomy-model";
import { formatGbp, type TaxMachineResult } from "./tax-machine-model";
import type { TaxPack } from "./types";

export type TaxDataTableId =
  | "receipts"
  | "composition"
  | "cg-composition"
  | "burden"
  | "gap"
  | "rates"
  | "steps";

export const TAX_DATA_OPTIONS: { value: TaxDataTableId; label: string }[] = [
  { value: "receipts", label: "Taxes and National Insurance – each month" },
  { value: "composition", label: "Where receipts come from – each month" },
  { value: "cg-composition", label: "Central government taxes by kind – each month" },
  { value: "burden", label: "Taxes by income fifth" },
  { value: "gap", label: "Tax gap" },
  { value: "rates", label: "Income tax bands by tax year" },
  { value: "steps", label: "Worked steps for one income" },
];

export function asTaxDataTable(raw: string | null): TaxDataTableId {
  return TAX_DATA_OPTIONS.some((o) => o.value === raw) ? (raw as TaxDataTableId) : "receipts";
}

type Table = {
  title: string;
  head: string[];
  rows: ReactNode[][];
  source: string;
  definition: string;
  method: string[];
  /** Rows shown and the newest period label, for the figure strip. */
  count: number;
  latest: string | null;
};

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const month = (iso: string) => `${MON[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

function note(r: Observation, key: string): string {
  const m = (r.notes ?? "").match(new RegExp(`(?:^|;\\s*)${key}=([^;]*)`));
  return m ? m[1]!.trim() : "";
}

const bn = (m: number) => gbp(m / 1000, 1, "bn");

/** Last `n` final months, newest first, for monthly component packs. */
function monthlyComponents(
  rows: Observation[],
  heads: { id: string; label: string }[],
  n = 12,
): { rows: ReactNode[][]; latest: string | null } {
  const finals = finalObs(rows).filter((r) => heads.some((h) => h.id === note(r, "category")));
  const months = [...new Set(finals.map((r) => r.period_start))].sort().slice(-n).reverse();
  const out: ReactNode[][] = [];
  for (const p of months) {
    for (const h of heads) {
      const r = finals.find((x) => x.period_start === p && note(x, "category") === h.id);
      out.push([month(p), h.label, r?.value != null ? bn(r.value) : "—"]);
    }
  }
  return { rows: out, latest: months[0] ? month(months[0]) : null };
}

export function buildTaxTable(
  pack: TaxPack,
  id: TaxDataTableId,
  steps: { result: TaxMachineResult | null; title: string },
): Table | null {
  if (id === "receipts") {
    const rows = finalObs(pack.taxReceipts?.observations ?? []).slice().reverse().slice(0, 24);
    if (!rows.length) return null;
    return {
      title: "Taxes and National Insurance – United Kingdom – each month – £ billion",
      head: ["Month", "£ billion"],
      rows: rows.map((r) => [month(r.period_start), bn(r.value as number)]),
      source: ECONOMY_SOURCE.taxReceipts,
      definition: "Monthly taxes and National Insurance received by the public sector.",
      method: ["The table lists the last 24 final months; the newest provisional month is left out.", "Not HMRC cash receipts."],
      count: rows.length,
      latest: month(rows[0]!.period_start),
    };
  }
  if (id === "composition" || id === "cg-composition") {
    const cg = id === "cg-composition";
    const src = (cg ? pack.taxCgComposition : pack.taxComposition)?.observations ?? [];
    const built = monthlyComponents(src, cg ? ANATOMY_CG_CATEGORIES : ANATOMY_CATEGORIES);
    if (!built.rows.length) return null;
    return {
      title: cg
        ? "Central government taxes by kind – United Kingdom – each month – £ billion"
        : "Where taxes and National Insurance come from – United Kingdom – each month – £ billion",
      head: ["Month", "Part", "£ billion"],
      rows: built.rows,
      source: cg ? ECONOMY_SOURCE.taxReceiptsCgComposition : ECONOMY_SOURCE.taxReceiptsComposition,
      definition: cg
        ? "Central government taxes split into taxes on production, taxes on income and wealth, and other taxes."
        : "Public-sector receipts split into central government taxes, social contributions, council tax and other local taxes.",
      method: ["The parts add up to the published total for each month.", "The last 12 final months are listed; the newest provisional month is left out."],
      count: built.rows.length,
      latest: built.latest,
    };
  }
  if (id === "burden") {
    const rows = (pack.taxBurden?.observations ?? []).filter((r) => r.value != null);
    if (!rows.length) return null;
    const out = rows
      .slice()
      .sort((a, b) => note(a, "band").localeCompare(note(b, "band")) || note(a, "tax").localeCompare(note(b, "tax")))
      .map((r) => {
        const share = note(r, "measure").includes("share");
        return [
          fy(Number(r.period_start.slice(0, 4))),
          note(r, "band_label") || "—",
          note(r, "tax_label") || "—",
          share ? pct(r.value as number, 1) : gbp(r.value as number, 0),
          share ? "% of gross income" : "£ a year",
        ];
      });
    return {
      title: "Taxes by income fifth – United Kingdom – households",
      head: ["Financial year", "Income fifth", "Tax", "Value", "Measure"],
      rows: out,
      source: ECONOMY_SOURCE.taxBurden,
      definition: "Direct, indirect and all taxes paid by households in each fifth of the income distribution.",
      method: ["Households are ranked by income after taxes and benefits, adjusted for household size."],
      count: out.length,
      latest: out[0] ? String(out[0][0]) : null,
    };
  }
  if (id === "gap") {
    const rows = (pack.taxGap?.observations ?? []).filter(
      (r) => r.value != null && note(r, "measure") === "gap-gbp-bn",
    );
    if (!rows.length) return null;
    const out = rows
      .slice()
      .sort((a, b) => b.period_start.localeCompare(a.period_start))
      .map((r) => [
        `${fy(note(r, "tax_year") || r.period_start.slice(0, 4))}${r.observation_status === "provisional" ? " – provisional" : ""}`,
        note(r, "behaviour_label") || note(r, "tax_label") || note(r, "component_label") || "—",
        gbp(r.value as number, 1, "bn"),
      ]);
    return {
      title: "Tax gap – United Kingdom – each tax year – £ billion",
      head: ["Tax year", "Part", "£ billion"],
      rows: out,
      source: ECONOMY_SOURCE.taxGap,
      definition: "HMRC's estimate of tax that should have been paid but was not.",
      method: ["These are estimates, not cash. The newest years are provisional and are revised in later editions."],
      count: out.length,
      latest: out[0] ? String(out[0][0]) : null,
    };
  }
  if (id === "rates") {
    const rows = (pack.taxTimeMachine?.observations ?? []).filter(
      (r) => r.value != null && note(r, "kind") === "income_tax_band",
    );
    if (!rows.length) return null;
    const money = (raw: string) => (raw === "open" ? "No upper limit" : raw ? gbp(Number(raw), 0) : "—");
    const out = rows
      .slice()
      .sort((a, b) => b.period_start.localeCompare(a.period_start) || (a.value as number) - (b.value as number))
      .map((r) => [
        fy(note(r, "tax_year") || r.period_start.slice(0, 4)),
        note(r, "label") || "—",
        `${num(r.value as number, 0)}%`,
        money(note(r, "lower_after_allowance")),
        money(note(r, "upper_after_allowance")),
      ]);
    return {
      title: "Income tax bands by tax year – rates and band edges above the personal allowance",
      head: ["Tax year", "Band", "Rate", "From", "To"],
      rows: out,
      source: ECONOMY_SOURCE.taxTimeMachine,
      definition: "Income tax rates and band edges for each tax year, measured from the top of the personal allowance.",
      method: ["Band edges are taxable income above the personal allowance, as published."],
      count: out.length,
      latest: out[0] ? String(out[0][0]) : null,
    };
  }
  // Worked steps for the chosen tax year, place and income.
  const r = steps.result;
  if (!r) return null;
  const stepRows: ReactNode[][] = [
    ...r.incomeTaxSteps.map((s) => ["Income tax", s.detail, formatGbp(s.amount)]),
    ...r.nicsSteps.map((s) => ["Employee National Insurance", s.detail, formatGbp(s.amount)]),
  ];
  return {
    title: steps.title,
    head: ["Tax", "Step", "Amount"],
    rows: stepRows,
    source: ECONOMY_SOURCE.taxMachineRules,
    definition: "Each step of the income tax and employee National Insurance sums for one gross income, from the published rates and thresholds.",
    method: ["An educational example for an employee with no other income or reliefs, not a tax calculation for any person."],
    count: stepRows.length,
    latest: null,
  };
}

export function TaxDataTable({ table }: { table: Table | null }) {
  if (!table) {
    return <EmptyStage label="Not available">This table is not available right now.</EmptyStage>;
  }
  return (
    <div className={t.tableGroup}>
      <p className={t.stageTitle}>{table.title}</p>
      <div className={t.tableWrap}>
        <table className={t.table}>
          <thead>
            <tr>
              {table.head.map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
