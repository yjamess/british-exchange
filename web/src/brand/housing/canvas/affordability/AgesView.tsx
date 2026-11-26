"use client";

/**
 * Ages: one chart at a time. Breakdown + Chart | Table live in HousingExplorer’s
 * ControlRow (same grammar as Pathways). Exact values also on Affordability › Data.
 */

import { EmptyStage, explorerClasses as t } from "../../..";
import { ChangeRows, RankBars } from "../../../instrument/TimeChart";
import type { EhsHousingCostsByAge, EhsMortgageByAge } from "../../load";
import gen from "../../../energy/generation.module.css";
import s from "./affordability.module.css";

export type AgesDisplay = "share" | "place" | "mortgage";
export type AgesSurface = "chart" | "table";

export const AGES_BREAKDOWN_OPTIONS: { value: AgesDisplay; label: string }[] = [
  { value: "share", label: "Income share" },
  { value: "place", label: "Private rent by region" },
  { value: "mortgage", label: "Mortgage" },
];

const AGE_LABEL: Record<string, string> = {
  "16 to 24": "16–24",
  "16 to 34": "16–34",
  "25 to 34": "25–34",
  "35 to 44": "35–44",
  "45 to 54": "45–54",
  "55 to 64": "55–64",
  "65 and over": "65 and over",
  all: "All ages",
};

const REGIONS = [
  "North East",
  "North West",
  "Yorkshire and the Humber",
  "East Midlands",
  "West Midlands",
  "East",
  "London",
  "South East",
  "South West",
] as const;

const pct = (value: number | null) => (value == null ? "—" : `${value.toFixed(1)}%`);
const whole = (value: number | null) =>
  value == null ? "—" : value.toLocaleString("en-GB");

const READING: Record<AgesDisplay, string> = {
  share:
    "Mean share of gross household income spent on the mortgage or the rent, for households in England that pay one. The open square is 2014–15 and the solid square is 2024–25. The survey publishes ages 16–34 and 65 or over.",
  place:
    "Mean private rent as a share of income for households aged 16–34, by English region, against England as a whole.",
  mortgage:
    "Mortgage payment as a share of household income for owners buying with a mortgage. This series includes ages 35–64. Ages 16–24 rest on a small sample.",
};

export function agesFoot(display: AgesDisplay): {
  definition: string;
  method: string[];
  source: string;
  dataHref: string;
} {
  return {
    definition: READING[display],
    method: [
      "A mean is the average share and a median is the middle household.",
      display === "mortgage"
        ? "The mortgage table includes ages 35–64; the income-share chart does not always."
        : "Exact values for this reading are under View › Table. Wider place coverage is on Data.",
    ],
    source:
      display === "mortgage"
        ? "MHCLG – English Housing Survey – mortgage payment by age – England"
        : "MHCLG – English Housing Survey – housing costs by age – England",
    dataHref: display === "mortgage" ? "/data#ehs-mortgage-by-age" : "/data#ehs-housing-costs-by-age",
  };
}

export function AgesView({
  display,
  surface,
  costs,
  mortgage,
}: {
  display: AgesDisplay;
  surface: AgesSurface;
  costs: EhsHousingCostsByAge | null;
  mortgage: EhsMortgageByAge | null;
}) {
  const latestMortgage = mortgage?.years.at(-1);

  const title =
    display === "share"
      ? "Income share by age · England"
      : display === "place"
        ? "Private rent · ages 16–34 · by region"
        : "Mortgage payment by age · England";

  return (
    <div className={gen.stack}>
      <section className={gen.panel}>
        <h3 className={t.stageTitle}>{title}</h3>
        {surface === "chart" ? (
          <>
            {display === "share" && <ShareChart costs={costs} />}
            {display === "place" && <PlaceChart costs={costs} />}
            {display === "mortgage" && <MortgageChart mortgage={mortgage} />}
          </>
        ) : (
          <div className={s.agesData}>
            {display === "share" && <ShareTable costs={costs} />}
            {display === "place" && <PlaceTable costs={costs} />}
            {display === "mortgage" && (
              <MortgageTable year={latestMortgage?.year} rows={latestMortgage?.rows ?? []} />
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function ShareChart({ costs }: { costs: EhsHousingCostsByAge | null }) {
  const rows =
    costs?.cohorts.flatMap((cohort) => {
      const england = cohort.rows.find((row) => row.place === "all households");
      if (!england) return [];
      return england.tenures.flatMap((tenure) => {
        const from = tenure.earlier.mean;
        const to = tenure.latest.mean;
        if (from == null || to == null) return [];
        return [
          {
            id: `${cohort.age}-${tenure.id}`,
            label: `${AGE_LABEL[cohort.age] ?? cohort.age} · ${tenure.label.toLowerCase()}`,
            from,
            to,
          },
        ];
      });
    }) ?? [];
  rows.sort((a, b) => b.to - a.to);
  if (!costs || rows.length === 0) {
    return (
      <EmptyStage label="In preparation">The age-cohort tables are not loaded. No estimated figures.</EmptyStage>
    );
  }
  return (
    <ChangeRows
      label={`Mean housing cost as a share of gross household income, England, ${costs.earlierYear} and ${costs.latestYear}`}
      rows={rows}
      fromLabel={costs.earlierYear}
      toLabel={`${costs.latestYear} · latest`}
      format={pct}
      axisFormat={(value) => `${value.toFixed(0)}%`}
    />
  );
}

function PlaceChart({ costs }: { costs: EhsHousingCostsByAge | null }) {
  const young = costs?.cohorts.find((cohort) => cohort.age === "16 to 34");
  const mean = (place: string) =>
    young?.rows
      .find((row) => row.place === place)
      ?.tenures.find((tenure) => tenure.id === "private-rent")?.latest.mean;
  const rows = REGIONS.flatMap((place) => {
    const v = mean(place);
    return v == null ? [] : [{ id: place, label: place === "East" ? "East of England" : place, v }];
  }).sort((a, b) => b.v - a.v);
  const england = mean("all households");
  if (!costs || rows.length === 0) {
    return (
      <EmptyStage label="In preparation">The private-rent rows are not loaded. No estimated figures.</EmptyStage>
    );
  }
  return (
    <RankBars
      label={`Mean private rent as a share of income, ages 16 to 34, by region, ${costs.latestYear}`}
      rows={rows}
      reference={england == null ? undefined : { label: "England", v: england }}
      format={pct}
    />
  );
}

function MortgageChart({ mortgage }: { mortgage: EhsMortgageByAge | null }) {
  const latest = mortgage?.years.at(-1);
  const rows = (latest?.rows ?? []).flatMap((row) =>
    row.incomeRatio == null
      ? []
      : [{ id: row.age, label: AGE_LABEL[row.age] ?? row.age, v: row.incomeRatio }],
  );
  if (!latest || rows.length === 0) {
    return (
      <EmptyStage label="In preparation">The mortgage age table is not loaded. No estimated figures.</EmptyStage>
    );
  }
  return (
    <RankBars
      label={`Mortgage payment as a share of household income by age, England, ${latest.year}`}
      rows={rows}
      format={(value) => `${value.toFixed(0)}%`}
    />
  );
}

function ShareTable({ costs }: { costs: EhsHousingCostsByAge | null }) {
  if (!costs) {
    return (
      <EmptyStage label="In preparation">The age-cohort tables are not loaded. No estimated figures.</EmptyStage>
    );
  }
  return (
    <div className={t.tableWrap}>
      <table
        className={t.table}
        aria-label={`Housing cost as a share of income, England, ${costs.earlierYear} and ${costs.latestYear}`}
      >
        <thead>
          <tr>
            <th scope="col">Age</th>
            <th scope="col">Housing cost</th>
            <th scope="col">Mean {costs.latestYear}</th>
            <th scope="col">Median {costs.latestYear}</th>
            <th scope="col">Mean {costs.earlierYear}</th>
            <th scope="col">Sample {costs.latestYear}</th>
          </tr>
        </thead>
        <tbody>
          {costs.cohorts.flatMap((cohort) => {
            const england = cohort.rows.find((row) => row.place === "all households");
            if (!england) return [];
            return england.tenures.map((tenure) => (
              <tr key={`${cohort.age}-${tenure.id}`}>
                <th scope="row">{AGE_LABEL[cohort.age] ?? cohort.age}</th>
                <td>{tenure.label}</td>
                <td>{pct(tenure.latest.mean)}</td>
                <td>{pct(tenure.latest.median)}</td>
                <td>{pct(tenure.earlier.mean)}</td>
                <td>{whole(tenure.latest.sample)}</td>
              </tr>
            ));
          })}
        </tbody>
      </table>
    </div>
  );
}

function PlaceTable({ costs }: { costs: EhsHousingCostsByAge | null }) {
  const young = costs?.cohorts.find((cohort) => cohort.age === "16 to 34");
  const cells = (place: string) =>
    young?.rows
      .find((row) => row.place === place)
      ?.tenures.find((tenure) => tenure.id === "private-rent");
  const places = ["all households", ...REGIONS] as const;
  if (!costs || !young) {
    return (
      <EmptyStage label="In preparation">The private-rent rows are not loaded. No estimated figures.</EmptyStage>
    );
  }
  return (
    <div className={t.tableWrap}>
      <table
        className={t.table}
        aria-label={`Mean private rent as a share of income, ages 16 to 34, by region, ${costs.latestYear}`}
      >
        <thead>
          <tr>
            <th scope="col">Place</th>
            <th scope="col">Mean {costs.latestYear}</th>
            <th scope="col">Median {costs.latestYear}</th>
            <th scope="col">Mean {costs.earlierYear}</th>
            <th scope="col">Sample {costs.latestYear}</th>
          </tr>
        </thead>
        <tbody>
          {places.map((place) => {
            const tenure = cells(place);
            if (!tenure) return null;
            return (
              <tr key={place}>
                <th scope="row">
                  {place === "all households" ? "England" : place === "East" ? "East of England" : place}
                </th>
                <td>{pct(tenure.latest.mean)}</td>
                <td>{pct(tenure.latest.median)}</td>
                <td>{pct(tenure.earlier.mean)}</td>
                <td>{whole(tenure.latest.sample)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function MortgageTable({
  year,
  rows,
}: {
  year: string | undefined;
  rows: NonNullable<EhsMortgageByAge["years"][number]["rows"]>;
}) {
  if (rows.length === 0) {
    return (
      <EmptyStage label="In preparation">The mortgage age table is not loaded. No estimated figures.</EmptyStage>
    );
  }
  return (
    <div className={t.tableWrap}>
      <table className={t.table} aria-label={`Mortgage payment by age, England, ${year}`}>
        <thead>
          <tr>
            <th scope="col">Age</th>
            <th scope="col">Mortgage as % of income</th>
            <th scope="col">Mean payment · £ / week</th>
            <th scope="col">Households · thousands</th>
            <th scope="col">Sample</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.age}>
              <th scope="row">{AGE_LABEL[row.age] ?? row.age}</th>
              <td>{row.incomeRatio == null ? "—" : `${row.incomeRatio.toFixed(0)}%`}</td>
              <td>{whole(row.meanWeekly)}</td>
              <td>{whole(row.householdsThousands)}</td>
              <td>{whole(row.sample)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
