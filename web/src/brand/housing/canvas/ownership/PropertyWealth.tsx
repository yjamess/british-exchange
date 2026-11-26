"use client";

/**
 * Domain 09 — The distribution of property wealth.
 * Age filter lives in HousingExplorer. Notes carry method.
 */

import { EmptyStage, explorerClasses as t } from "../../..";
import { fmt, type Pt } from "../../../data";
import { RankBars, TimeChart } from "../../../instrument/TimeChart";
import type { HousingV1 } from "../../load";
import gen from "../../../energy/generation.module.css";

type Own = HousingV1["ownership"];

const BANDS: { id: string; label: string }[] = [
  { id: "do-not-own", label: "Do not own" },
  { id: "under-50", label: "Under £50,000" },
  { id: "50-to-125", label: "£50,000 to £125,000" },
  { id: "125-to-250", label: "£125,000 to £250,000" },
  { id: "250-to-375", label: "£250,000 to £375,000" },
  { id: "375-to-500", label: "£375,000 to £500,000" },
  { id: "500-or-more", label: "£500,000 or more" },
];

function pounds(v: number): string {
  return fmt.gbp(v);
}

function fromMillions(v: number): string {
  return `£${(v / 1000).toLocaleString("en-GB", { maximumFractionDigits: 1 })}bn`;
}

function billions(v: number): string {
  return `£${Math.round(v).toLocaleString("en-GB")}bn`;
}

export function wealthAgeOptions(ownership: Own): { value: string; label: string }[] {
  return ownership.ageDistribution.map((row) => ({ value: row.id, label: row.label }));
}

export function wealthFoot(ownership: Own, ageId: string): {
  definition: string;
  method: string[];
  source: string;
  dataHref: string;
} {
  const age =
    ownership.ageDistribution.find((row) => row.id === ageId) ??
    ownership.ageDistribution.find((row) => row.id === "age-all-persons") ??
    ownership.ageDistribution[0];
  return {
    definition:
      "Net property wealth is a household’s self-valuation of property, minus mortgage debt. Each bar is the share of people in that wealth band.",
    method: [
      "Children are included because the survey classifies everyone by the household.",
      age ? `Age band shown: ${age.label}.` : "",
      "Accreditation of the April 2020 to March 2022 round was suspended on 13 June 2025. Percentages can miss 100 because of rounding.",
      "ONS ran July to June survey waves until 2016 and April to March rounds from 2014. The two overlap in 2014 to 2016, so they are drawn separately and never joined.",
      "The lower percentile line sits on £0 for every round: households without property are in the distribution. A dashed join is a gap between two-year windows, not an observed month.",
      "Property passing on death is HMRC's total value of UK homes and other residential buildings in estates reported for Inheritance Tax, before mortgages are deducted, by tax year of death. It is a national total, not the inheritance of any one home.",
      "From 1 January 2022, estates below the tax threshold stopped reporting their assets to HMRC. Years up to 2020-21 include those estates and years from 2022-23 do not, so the two are separate lines and the fall between them is not a fall in property passing on death. 2021-22 mixes both and is only in the Data tab.",
      "The aggregate is a stock of self-valued equity in £ billion. It is not the FCA loan book, and it is not a record of gifts, inheritance or a property changing hands.",
    ].filter(Boolean),
    source:
      "ONS – Wealth and Assets Survey – Tables 3.19 and 3.9 – Great Britain – HMRC – Inheritance Tax Table 12.3 – UK",
    dataHref: "/data#household-net-property-wealth",
  };
}

export function PropertyWealth({ ownership, ageId }: { ownership: Own; ageId: string }) {
  const rows = ownership.ageDistribution;
  const age =
    rows.find((row) => row.id === ageId) ?? rows.find((row) => row.id === "age-all-persons") ?? rows[0];

  // ONS ran July–June waves to 2016, then April–March rounds from 2014. The two overlap
  // in 2014–16, so each basis is its own line; joining them would draw a false step.
  const wave = (p: Pt) => Math.abs((p.t % 1) - 0.5) < 0.01;
  const basis = (pick: (p: Pt) => boolean) => [
    { id: "p25", label: "25th percentile", points: ownership.p25AllHouseholds.filter(pick) },
    { id: "p50", label: "Median", points: ownership.medianAllHouseholds.filter(pick) },
    { id: "p75", label: "75th percentile", points: ownership.p75AllHouseholds.filter(pick) },
  ];
  const waveSeries = basis(wave);
  const roundSeries = basis((p) => !wave(p));

  if (rows.length === 0 || !age) {
    return (
      <EmptyStage label="In preparation">
        The Wealth and Assets Survey table is not loaded. No estimated figures.
      </EmptyStage>
    );
  }

  return (
    <div className={gen.stack}>
      <section className={gen.panel}>
        <h3 className={t.stageTitle}>
          Share of {age.label.toLowerCase()} by household net property wealth – Great Britain
          {ownership.wealthWindow ? ` – ${ownership.wealthWindow}` : ""}
        </h3>
        <RankBars
          label={`Share of ${age.label.toLowerCase()} by household net property wealth, ${ownership.wealthWindow || "latest survey"}`}
          format={(v) => fmt.pct(v, 0)}
          rows={BANDS.map((item) => ({
            id: item.id,
            label: item.label,
            v: age.bands.find((part) => part.id === item.id)?.v ?? 0,
          }))}
        />
      </section>

      {roundSeries[1]!.points.length > 0 && (
        <section className={gen.panel}>
          <h3 className={t.stageTitle}>All households – April to March survey rounds, from 2014</h3>
          <TimeChart
            cadence="annual"
            gaps="dashed"
            format={pounds}
            zero
            label="Net property wealth percentiles, all households, April to March survey rounds"
            series={roundSeries}
          />
        </section>
      )}

      {waveSeries[1]!.points.length > 0 && (
        <section className={gen.panel}>
          <h3 className={t.stageTitle}>All households – July to June survey waves, 2006 to 2016</h3>
          <TimeChart
            cadence="annual"
            gaps="dashed"
            format={pounds}
            zero
            label="Net property wealth percentiles, all households, July to June survey waves"
            series={waveSeries}
          />
        </section>
      )}

      {ownership.aggregateNet.length > 0 && (
        <section className={gen.panel}>
          <h3 className={t.stageTitle}>Survey aggregate</h3>
          <TimeChart
            cadence="annual"
            gaps="dashed"
            format={billions}
            label="Aggregate household net property wealth"
            series={[
              { id: "rounds", label: "April to March rounds", points: ownership.aggregateNet.filter((p) => !wave(p)) },
              { id: "waves", label: "July to June waves", points: ownership.aggregateNet.filter(wave) },
            ]}
          />
        </section>
      )}

      {(ownership.estates.residentialBefore.length > 0 || ownership.estates.residentialFull.length > 0) && (
        <section className={gen.panel}>
          <h3 className={t.stageTitle}>Residential property passing on death – UK – by tax year of death</h3>
          <TimeChart
            cadence="annual"
            gaps="dashed"
            format={fromMillions}
            zero
            label="Value of UK residential property in estates reported to HMRC, by tax year of death"
            series={[
              { id: "before", label: "All estates that reported assets, to 2020-21", points: ownership.estates.residentialBefore },
              { id: "full", label: "Estates on full returns only, from 2022-23", points: ownership.estates.residentialFull },
            ]}
          />
        </section>
      )}
    </div>
  );
}
