"use client";

/**
 * Domain 08 — A Temporary Life.
 * Flat stack (Energy grammar): length of stay counted out in squares (BlockSquares), who is
 * living there as RankBars, then one history picked in the outer ControlRow ("Over time").
 * Controls live in HousingExplorer. Table codes (TA2 / TA4) stay out of the UI —
 * they belong in Notes source language only as plain publisher wording.
 */

import { useMemo } from "react";
import { BlockSquares, type SquareBlock, type SquarePrint } from "../../../instrument/BlockSquares";
import { EmptyStage, explorerClasses as t } from "../../..";
import { fmt, type Pt } from "../../../data";
import { RankBars, TimeChart } from "../../../instrument/TimeChart";
import type { HousingV1 } from "../../load";
import gen from "../../../energy/generation.module.css";

type Ins = HousingV1["insecurity"];

export type TemporaryHistory = "households" | "placed" | "net";

export const TEMPORARY_HISTORY_OPTIONS: { value: TemporaryHistory; label: string }[] = [
  { value: "households", label: "Households" },
  { value: "placed", label: "Where they are placed" },
  { value: "net", label: "Change each quarter" },
];

type Props = {
  insecurity: Ins;
  type: string | null;
  history: TemporaryHistory;
};

const PER_SQUARE = 100; // households per square

/** Published stay bands → three prints. The readout keeps every published band. */
const STAY_GROUP: Record<string, SquarePrint> = {
  "5-or-more-years": "solid",
  "2-to-5-years": "hatch",
  "1-to-2-years": "hatch",
  "6-months-to-1-year": "paper",
  "under-6-months": "paper",
};
const GROUP_LABEL: Record<SquarePrint, string> = {
  solid: "Five years or more",
  hatch: "One to five years",
  paper: "Under a year",
};

/** Quarter-to-quarter net stock change (entries − exits). Not separate gross flows. */
function netStockChange(points: Pt[]): Pt[] {
  const sorted = [...points].sort((a, b) => a.t - b.t);
  const out: Pt[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]!;
    const cur = sorted[i]!;
    out.push({ t: cur.t, v: cur.v - prev.v });
  }
  return out;
}

const signedCount = (v: number) =>
  Math.abs(v) < 0.5 ? "0" : `${v < 0 ? "−" : "+"}${fmt.count(Math.abs(v))}`;
const signedCompact = (v: number) =>
  Math.abs(v) < 0.5 ? "0" : `${v < 0 ? "−" : "+"}${fmt.countCompact(Math.abs(v))}`;

export const TEMPORARY_TYPE_OPTIONS_SHORT: Record<string, string> = {
  "all-types": "All types",
  "nightly-paid": "Nightly paid",
  "la-ha-stock": "Council or housing association",
  "private-sector": "Private sector",
  bb: "Bed and breakfast",
  hostels: "Hostels",
  other: "Other",
};

const BAND_LABEL: Record<string, string> = {
  "under-6-months": "Under 6 months",
  "6-months-to-1-year": "6 to 12 months",
  "1-to-2-years": "1 to 2 years",
  "2-to-5-years": "2 to 5 years",
  "5-or-more-years": "5 years or more (open-ended)",
};

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dateLabel = (iso: string) =>
  iso ? `${Number(iso.slice(8, 10))} ${MON[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}` : "the latest date";

export function temporaryTypeOptions(insecurity: Ins): { value: string; label: string }[] {
  return insecurity.taDurationMatrix.map((m) => ({
    value: m.id,
    label: TEMPORARY_TYPE_OPTIONS_SHORT[m.id] ?? m.label,
  }));
}

export function temporaryFoot(insecurity: Ins, type: string | null): {
  definition: string;
  method: string[];
  source: string;
} {
  const row = insecurity.taDurationMatrix.find((m) => m.id === type) ?? insecurity.taDurationMatrix[0];
  const date = dateLabel(insecurity.taDurationDate);
  return {
    definition:
      "How long households in temporary accommodation had already been there on one date — a stock, not how long a stay will last when it ends.",
    method: [
      "Bands are published length-of-stay groups on that date. They are not completed stays.",
      "The squares (one square = 100 households, rounded) group the five published bands into three: under a year, one to five years, five years or more. The readout gives each published band.",
      "Five years or more has no published end date.",
      "A one-day count over-represents long stays compared with everyone who passes through in a year.",
      "Where households are placed: the published accommodation types add up to the total at each quarter end, to rounding. Hostels and any other type share one layer (Exchange grouping). Nightly paid accommodation is published from 2002.",
      "Net change between quarter ends is the published stock this quarter minus the previous quarter — entries minus exits. Separate entry and exit counts are not published in the open live tables.",
      row ? `Accommodation type shown: ${TEMPORARY_TYPE_OPTIONS_SHORT[row.id] ?? row.label}.` : "",
    ].filter(Boolean),
    source: `MHCLG – temporary accommodation length of stay – household stock – England – stock on ${date}`,
  };
}

export function TemporaryLife({ insecurity, type, history }: Props) {
  const matrix = insecurity.taDurationMatrix;
  const row = matrix.find((m) => m.id === type) ?? matrix[0];
  const date = dateLabel(insecurity.taDurationDate);

  const series = useMemo(
    () => [
      { id: "households", label: "Households", points: insecurity.taHouseholds },
      { id: "with-children", label: "Households with children", points: insecurity.taWithChildren },
    ],
    [insecurity.taHouseholds, insecurity.taWithChildren],
  );

  const netSeries = useMemo(() => {
    const households = netStockChange(insecurity.taHouseholds);
    const withChildren = netStockChange(insecurity.taWithChildren);
    return [
      { id: "net-households", label: "Households – net change", points: households },
      ...(withChildren.length
        ? [{ id: "net-with-children", label: "With children – net change", points: withChildren }]
        : []),
    ];
  }, [insecurity.taHouseholds, insecurity.taWithChildren]);

  const stayBlocks = useMemo((): SquareBlock[] => {
    if (!row) return [];
    const order: SquarePrint[] = ["solid", "hatch", "paper"];
    const sum = (print: SquarePrint) =>
      row.bands.filter((b) => STAY_GROUP[b.id] === print).reduce((acc, b) => acc + b.v, 0);
    return [
      {
        id: "stay",
        caption: "Households by how long they have been there so far",
        parts: order.map((print) => ({ id: print, label: GROUP_LABEL[print], v: sum(print), print })),
        readout: [
          ...[...row.bands].reverse().map((b) => ({
            id: b.id,
            label: BAND_LABEL[b.id] ?? b.label,
            value: fmt.count(b.v),
            pattern: STAY_GROUP[b.id] ?? ("paper" as const),
          })),
          { id: "total", label: "All households", value: fmt.count(row.total) },
        ],
      },
    ];
  }, [row]);

  if (!row) {
    return (
      <EmptyStage label="In preparation">
        Length-of-stay figures are not loaded yet. No estimated figures.
      </EmptyStage>
    );
  }

  const whoRows = insecurity.taHouseholdComposition.map((c) => ({
    id: c.id,
    label: c.label,
    v: c.v,
  }));

  const typeLabel = TEMPORARY_TYPE_OPTIONS_SHORT[row.id] ?? row.label;

  return (
    <div className={gen.stack}>
      <section className={gen.panel}>
        <h3 className={t.stageTitle}>
          Length of stay so far – {typeLabel} – England – {date}
        </h3>
        <BlockSquares
          blocks={stayBlocks}
          per={PER_SQUARE}
          unit="100 households"
          head={date}
          label={`Households in temporary accommodation by length of stay so far – ${typeLabel} – ${date}. One square per 100 households.`}
        />
      </section>

      <section className={gen.panel}>
        <h3 className={t.stageTitle}>Who is living there – England – {date}</h3>
        {whoRows.length > 0 ? (
          <RankBars
            label={`Household composition – England – ${date}`}
            rows={whoRows}
            format={fmt.count}
          />
        ) : (
          <EmptyStage label="Not loaded">Household composition is not loaded for this date.</EmptyStage>
        )}
      </section>

      {history === "placed" && insecurity.taByType.some((l) => l.points.length > 0) ? (
        <section className={gen.panel}>
          <h3 className={t.stageTitle}>Over time – where households are placed – share of households – England – each quarter end</h3>
          <TimeChart
            series={insecurity.taByType}
            kind="stack"
            cadence="quarterly"
            format={fmt.count}
            height={300}
            label="Households in temporary accommodation in England by type of accommodation"
          />
        </section>
      ) : history === "net" ? (
        <section className={gen.panel}>
          <h3 className={t.stageTitle}>Over time – change from the previous quarter end – England</h3>
          {netSeries[0] && netSeries[0].points.length > 0 ? (
            <TimeChart
              series={netSeries}
              cadence="quarterly"
              format={signedCount}
              axisFormat={signedCompact}
              zero
              height={300}
              label="Net change in households in temporary accommodation in England between consecutive quarter ends"
            />
          ) : (
            <EmptyStage label="Not loaded">Need at least two quarter-end stocks to show net change.</EmptyStage>
          )}
        </section>
      ) : (
        <section className={gen.panel}>
          <h3 className={t.stageTitle}>Over time – households at each quarter end – England</h3>
          <TimeChart
            series={series}
            cadence="quarterly"
            format={fmt.count}
            axisFormat={fmt.countCompact}
            height={300}
            label="Households in temporary accommodation in England, total and with children"
          />
        </section>
      )}
    </div>
  );
}
