"use client";

/**
 * Domain 09 — Mortgages.
 * Loan book (stock) and one quarter's advances (flow) counted out in squares at one £bn scale,
 * then the purpose split and one history chart picked in the outer ControlRow ("Over time").
 * Never add stock to flow. Affordability’s repayment scenario is not plotted here.
 */

import { useMemo, type ReactNode } from "react";
import { EmptyStage, explorerClasses as t, formatSource } from "../../..";
import { Term } from "../../../term";
import { fmt, fmtT, type Pt } from "../../../data";
import { RankBars, TimeChart } from "../../../instrument/TimeChart";
import type { HousingV1 } from "../../load";
import { BlockSquares, type SquareBlock } from "../../../instrument/BlockSquares";
import gen from "../../../energy/generation.module.css";

type Own = HousingV1["ownership"];

export type MortgageHistory = "book" | "arrears" | "lending" | "purpose" | "ltv" | "approvals" | "rate";

/** "Over time" menu: only histories that have observations. */
export function mortgageHistoryOptions(o: Own, mortgageRate: Pt[]): { value: MortgageHistory; label: string }[] {
  const has = (series: { points: Pt[] }[]) => series.some((x) => x.points.length > 0);
  return [
    o.balancesOutstanding.length > 0 && { value: "book" as const, label: "Loan book" },
    o.arrearsBalances.length > 0 && { value: "arrears" as const, label: "Arrears" },
    o.grossAdvances.length > 0 && { value: "lending" as const, label: "New lending" },
    has(o.purposeHistory) && { value: "purpose" as const, label: "What lending was for" },
    has(o.ltvHistory) && { value: "ltv" as const, label: "Loan-to-value" },
    (o.housePurchaseApprovals.length > 0 || o.remortgageApprovals.length > 0) && {
      value: "approvals" as const,
      label: "Approvals",
    },
    mortgageRate.length > 0 && { value: "rate" as const, label: "Quoted rate" },
  ].filter(Boolean) as { value: MortgageHistory; label: string }[];
}

type Props = {
  ownership: Own;
  mortgageRate: Pt[];
  history: MortgageHistory;
};

const PER_SQUARE_M = 1000; // £ million → one square = £1 billion

function billion(v: number): string {
  return `£${(v / 1000).toLocaleString("en-GB", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}bn`;
}

function chartBillion(v: number): string {
  return `£${(v / 1000).toLocaleString("en-GB", { maximumFractionDigits: 0 })}bn`;
}

function latestSharedQuarter(stock: Pt[], flow: Pt[]): number | null {
  const flows = new Set(flow.map((p) => p.t));
  const shared = stock.map((p) => p.t).filter((t) => flows.has(t)).sort((a, b) => a - b);
  return shared.length ? shared[shared.length - 1]! : null;
}

/** Latest month across monthly series, or null. */
function latestMonth(...series: Pt[][]): string | null {
  const ts = series.flatMap((pts) => pts.map((p) => p.t));
  return ts.length ? fmtT(Math.max(...ts), "monthly") : null;
}

export function mortgageFoot(ownership: Own, history: MortgageHistory = "book", mortgageRate: Pt[] = []): {
  definition: string;
  method: string[];
  source: string;
  dataHref: string;
} {
  const t = latestSharedQuarter(ownership.balancesOutstanding, ownership.grossAdvances);
  const period = t != null ? fmtT(t, "quarterly") : null;
  const source =
    history === "approvals"
      ? formatSource(
          "Bank of England",
          "mortgage approvals for house purchase and remortgaging",
          "UK",
          latestMonth(ownership.housePurchaseApprovals, ownership.remortgageApprovals),
        )
      : history === "rate"
        ? formatSource(
            "Bank of England",
            "quoted mortgage rates – 2-year fixed, 75% loan-to-value",
            "UK",
            latestMonth(mortgageRate),
          )
        : formatSource("FCA and PRA", "mortgage lending statistics – residential mortgages", "UK", period);
  return {
    definition:
      "The loan book is money still owed at quarter end. Gross advances are new lending during the quarter. They measure different things.",
    method: [
      "The loan book and the quarter's new lending are counted out at the same scale (one square = £1 billion, rounded) so their sizes can be compared. They are never added together.",
      "Arrears are part of the stock, not a second loan book.",
      "House purchase and remortgage are shares of the advance flow. First-time buyers and buy to let are both part of house purchase, so these are drawn as lines, never a stack, and never added to house purchase.",
      "Loan-to-value bands do sum to 100 percent of each quarter's advances, so they are stacked.",
      "Approvals are counts of loans agreed, not pounds. The quoted rate is an advertised rate, not the rate on the outstanding stock.",
    ],
    source,
    dataHref: "/data#residential-mortgage-book",
  };
}

export function MortgageMachine({ ownership, mortgageRate, history }: Props) {
  const o = ownership;
  const tShared = useMemo(
    () => latestSharedQuarter(o.balancesOutstanding, o.grossAdvances),
    [o.balancesOutstanding, o.grossAdvances],
  );
  const stockPt = tShared != null ? o.balancesOutstanding.find((p) => p.t === tShared) ?? null : null;
  const advancePt = tShared != null ? o.grossAdvances.find((p) => p.t === tShared) ?? null : null;
  const arrearsPt = tShared != null ? o.arrearsBalances.find((p) => p.t === tShared) ?? null : null;
  const commitmentsPt = tShared != null ? o.newCommitments.find((p) => p.t === tShared) ?? null : null;
  const period = tShared != null ? fmtT(tShared, "quarterly") : "";

  const blocks = useMemo((): SquareBlock[] => {
    if (stockPt == null || advancePt == null) return [];
    const stock = stockPt.v;
    const arrears = arrearsPt?.v ?? null;
    const current = arrears != null ? Math.max(0, stock - arrears) : stock;
    return [
      {
        id: "book",
        caption: `Loan book – owed at the end of ${period}`,
        parts:
          arrears != null
            ? [
                { id: "current", label: "Loan book – not in arrears", v: current, print: "solid" },
                { id: "arrears", label: "Loan book – in arrears", v: arrears, print: "hatch" },
              ]
            : [{ id: "current", label: "Loan book", v: stock, print: "solid" }],
        readout: [
          ...(arrears != null
            ? [
                { id: "current", label: "Not in arrears", value: billion(current), pattern: "solid" as const },
                { id: "arrears", label: "In arrears", value: billion(arrears), pattern: "hatch" as const },
              ]
            : []),
          { id: "stock", label: "Loan book", value: billion(stock) },
        ],
      },
      {
        id: "advances",
        caption: `New lending – during ${period}`,
        parts: [{ id: "advances", label: "New lending in the quarter", v: advancePt.v, print: "paper" }],
        readout: [
          { id: "advances", label: "Gross advances", value: billion(advancePt.v), pattern: "paper" },
          ...(commitmentsPt != null
            ? [{ id: "commitments", label: "New commitments", value: billion(commitmentsPt.v) }]
            : []),
        ],
      },
    ];
  }, [stockPt, advancePt, arrearsPt, commitmentsPt, period]);

  if (tShared == null || stockPt == null || advancePt == null) {
    return (
      <EmptyStage label="In preparation">
        Outstanding balances and gross advances are not loaded for a matching quarter yet. No estimated figures.
      </EmptyStage>
    );
  }

  return (
    <div className={gen.stack}>
      <section className={gen.panel}>
        <h3 className={t.stageTitle}>Owed and newly lent – UK – {period}</h3>
        <BlockSquares
          blocks={blocks}
          per={PER_SQUARE_M}
          unit="£1 billion"
          head={period}
          label={`Loan book ${billion(stockPt.v)} at the end of ${period}; new lending ${billion(advancePt.v)} during ${period}. One square per £1 billion.`}
        />
      </section>

      {o.advanceShares.length > 0 && (
        <section className={gen.panel}>
          <h3 className={t.stageTitle}>What new lending was for – UK – {period} – % of new lending</h3>
          <RankBars
            label={`Purpose shares of gross advances, ${period}`}
            format={(v) => fmt.pct(v, 1)}
            rows={o.advanceShares.map((row) => ({ id: row.id, label: row.label, v: row.v }))}
          />
        </section>
      )}

      <HistoryPanel o={o} mortgageRate={mortgageRate} history={history} />
    </div>
  );
}

function HistoryPanel({ o, mortgageRate, history }: { o: Own; mortgageRate: Pt[]; history: MortgageHistory }) {
  const panel = (title: ReactNode, chart: ReactNode) => (
    <section className={gen.panel}>
      <h3 className={t.stageTitle}>{title}</h3>
      {chart}
    </section>
  );
  switch (history) {
    case "arrears":
      return panel(
        "Over time – loan book in arrears – UK",
        <TimeChart
          series={[{ id: "arrears", label: "Arrears balances", points: o.arrearsBalances }]}
          cadence="quarterly"
          format={billion}
          height={300}
          zero
          label="Residential mortgage balances in arrears"
        />,
      );
    case "lending":
      return panel(
        "Over time – new lending in each quarter – UK",
        <TimeChart
          series={[
            { id: "advances", label: "Gross advances", points: o.grossAdvances },
            { id: "commitments", label: "New commitments", points: o.newCommitments },
          ]}
          cadence="quarterly"
          format={chartBillion}
          height={300}
          label="Gross advances and new commitments"
        />,
      );
    case "purpose":
      return panel(
        "Over time – what new lending was for – UK – % of new lending",
        <TimeChart
          series={o.purposeHistory}
          cadence="quarterly"
          format={(v) => fmt.pct(v, 1)}
          height={300}
          label="House purchase, first-time buyer, remortgage and buy-to-let shares of gross advances"
        />,
      );
    case "ltv":
      return panel(
        <>
          Over time – new lending by <Term slug="ltv">loan-to-value</Term> – UK – % of new lending
        </>,
        <TimeChart
          series={o.ltvHistory}
          kind="stack"
          cadence="quarterly"
          format={(v) => fmt.pct(v, 0)}
          height={300}
          label="Gross advances by loan-to-value band, share of each quarter"
        />,
      );
    case "approvals":
      return panel(
        "Over time – loans approved each month – UK",
        <TimeChart
          series={[
            { id: "purchase", label: "House purchase", points: o.housePurchaseApprovals },
            { id: "remortgage", label: "Remortgage, different lender", points: o.remortgageApprovals },
          ]}
          cadence="monthly"
          format={fmt.count}
          height={300}
          label="House-purchase and remortgage approvals"
        />,
      );
    case "rate":
      return panel(
        <>
          Over time – quoted rate – 2-year fixed, 75% <Term slug="ltv">loan-to-value</Term> – UK
        </>,
        <TimeChart
          series={[{ id: "rate", label: "2-year fixed, 75% loan-to-value", points: mortgageRate }]}
          cadence="monthly"
          format={(v) => fmt.pct(v, 2)}
          height={300}
          label="Quoted 2-year fixed mortgage rate, 75 percent loan to value"
        />,
      );
    default:
      return panel(
        "Over time – loan book owed at quarter end – UK",
        <TimeChart
          series={[{ id: "balances", label: "Balances outstanding", points: o.balancesOutstanding }]}
          cadence="quarterly"
          format={chartBillion}
          height={300}
          label="Outstanding residential mortgage balances"
        />,
      );
  }
}
