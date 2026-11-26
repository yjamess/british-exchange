"use client";

/**
 * Energy Prices & Costs – Data tab.
 * Observation tables for series already drawn on Bill, Map, Shock, Afford and Wholesale.
 * Catalogue links stay in the Stage Notes foot — not as the Data body.
 */

import { EmptyStage, explorerClasses as t } from "../template";
import { AnnualSeriesTable } from "./SeriesDataTables";
import {
  BILL_FUEL_LABEL,
  BILL_KWH,
  DOMESTIC_BILLS_ID,
  DOMESTIC_ECONOMY7_ID,
  DOMESTIC_GAS_BILLS_ID,
  INDUSTRIAL_PRICES_ID,
  MPP_FUEL_PRICES_ID,
  MPP_MEASURE_LABEL,
  OFGEM_CAP_REGIONAL_ID,
  OFGEM_MEASURE_LABEL,
  domesticBillSeries,
  industrialPriceSeries,
  mppFuelSeries,
  ofgemRegionalPeriods,
  ofgemRegionalRanks,
  regionalBillRanks,
  yearsOf,
  type BillFuel,
  type IndustrialBand,
  type MppMeasure,
  type OfgemMeasure,
  type PaymentId,
  type PricesPack,
  type RegionSource,
  type TariffId,
} from "./prices-model";
import s from "./generation.module.css";

export type PricesDataSeries =
  | "domestic"
  | "industrial"
  | "wholesale"
  | "regions";

export const PRICES_DATA_SERIES: { id: PricesDataSeries; label: string }[] = [
  { id: "domestic", label: "Domestic bills" },
  { id: "industrial", label: "Industrial electricity" },
  { id: "wholesale", label: "Wholesale fuels" },
  { id: "regions", label: "Regional bills" },
];

export function PricesData({
  pack,
  series,
  billFuel,
  payment,
  tariff,
  band,
  mppMeasure,
  regionSource,
  capMeasure,
  year,
}: {
  pack: PricesPack;
  series: PricesDataSeries;
  billFuel: BillFuel;
  payment: PaymentId;
  tariff: TariffId;
  band: IndustrialBand;
  mppMeasure: MppMeasure;
  regionSource: RegionSource;
  capMeasure: OfgemMeasure;
  year: number;
}) {
  const electricityRows = pack.domestic?.observations ?? [];
  const gasRows = pack.gas?.observations ?? [];
  const economy7Rows = pack.economy7?.observations ?? [];
  const industrialRows = pack.industrial?.observations ?? [];
  const wholesaleRows = pack.wholesale?.observations ?? [];
  const elecLayers = pack.layers?.observations ?? [];
  const gasLayers = pack.gasLayers?.observations ?? [];
  const ofgemRegional = pack.ofgemRegional?.observations ?? [];

  const billRows =
    billFuel === "gas" ? gasRows : billFuel === "economy7" ? economy7Rows : electricityRows;
  const billSeries = domesticBillSeries(billRows, payment, tariff);
  const industrialSeries = industrialPriceSeries(industrialRows, band);
  const wholesaleSeries = mppFuelSeries(wholesaleRows, mppMeasure);

  const record =
    series === "domestic"
      ? billFuel === "gas"
        ? DOMESTIC_GAS_BILLS_ID
        : billFuel === "economy7"
          ? DOMESTIC_ECONOMY7_ID
          : DOMESTIC_BILLS_ID
      : series === "industrial"
        ? INDUSTRIAL_PRICES_ID
        : series === "wholesale"
          ? MPP_FUEL_PRICES_ID
          : regionSource === "ofgem"
            ? OFGEM_CAP_REGIONAL_ID
            : billFuel === "gas"
              ? "domestic-gas-unit-standing"
              : "domestic-electricity-unit-standing";

  if (series === "domestic") {
    if (!billSeries.points.length) {
      return (
        <EmptyStage label="Domestic bills unavailable">
          Domestic bill figures are not available for this fuel right now.
        </EmptyStage>
      );
    }
    return (
      <div className={s.stack}>
        <AnnualSeriesTable
          title={`${BILL_FUEL_LABEL[billFuel]} – ${payment} – ${tariff} – UK`}
          unit="£ a year"
          points={billSeries.points}
          format={(v) =>
            v.toLocaleString("en-GB", { maximumFractionDigits: 0, style: "currency", currency: "GBP" })
          }
          emptyLabel="Domestic bills unavailable"
        />
        <p className={s.links}>
          <a href={`/api/data/${record}`}>Download full CSV</a>
        </p>
      </div>
    );
  }

  if (series === "industrial") {
    if (!industrialSeries.points.length) {
      return (
        <EmptyStage label="Industrial prices unavailable">
          Industrial electricity prices are not available right now.
        </EmptyStage>
      );
    }
    return (
      <div className={s.stack}>
        <AnnualSeriesTable
          title={`Industrial electricity – ${band} – Great Britain`}
          unit="p/kWh"
          points={industrialSeries.points}
          cadence="quarterly"
          format={(v) => `${v.toFixed(2)}`}
          emptyLabel="Industrial prices unavailable"
        />
        <p className={s.links}>
          <a href={`/api/data/${record}`}>Download full CSV</a>
        </p>
      </div>
    );
  }

  if (series === "wholesale") {
    if (!wholesaleSeries.points.length) {
      return (
        <EmptyStage label="Wholesale fuel prices unavailable">
          Prices paid by major power producers are not available for this fuel.
        </EmptyStage>
      );
    }
    return (
      <div className={s.stack}>
        <AnnualSeriesTable
          title={`${MPP_MEASURE_LABEL[mppMeasure]} – major power producers`}
          unit="p/kWh"
          points={wholesaleSeries.points}
          cadence="quarterly"
          format={(v) => `${v.toFixed(2)}`}
          emptyLabel="Wholesale fuel prices unavailable"
        />
        <p className={s.links}>
          <a href={`/api/data/${record}`}>Download full CSV</a>
        </p>
      </div>
    );
  }

  // Regional snapshot for the selected year / period — one row per published area.
  if (regionSource === "ofgem") {
    const periods = ofgemRegionalPeriods(ofgemRegional);
    const period = periods.at(-1) ?? "";
    const ranks = period ? ofgemRegionalRanks(ofgemRegional, period, capMeasure).rows : [];
    if (!ranks.length) {
      return (
        <EmptyStage label="Regional price cap unavailable">
          Ofgem regional caps are not available right now.
        </EmptyStage>
      );
    }
    const periodLabel = new Date(`${period}T00:00:00Z`).toLocaleDateString("en-GB", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
    return (
      <div className={s.stack}>
        <div className={t.tableGroup}>
          <p className={t.stageTitle}>
            Ofgem price cap by region – {OFGEM_MEASURE_LABEL[capMeasure]} – {periodLabel} – £ a year
          </p>
          <div className={t.tableWrap}>
            <table className={t.table}>
              <thead>
                <tr>
                  <th scope="col">Region</th>
                  <th scope="col">£ a year</th>
                </tr>
              </thead>
              <tbody>
                {ranks.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">{r.label}</th>
                    <td>
                      {r.v.toLocaleString("en-GB", {
                        maximumFractionDigits: 0,
                        style: "currency",
                        currency: "GBP",
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <p className={s.links}>
          <a href={`/api/data/${record}`}>Download full CSV</a>
        </p>
      </div>
    );
  }

  const layerRows = billFuel === "gas" ? gasLayers : elecLayers;
  const kwh = BILL_KWH[billFuel === "economy7" ? "electricity" : billFuel];
  const y = yearsOf(layerRows).includes(year)
    ? year
    : (yearsOf(layerRows).at(-1) ?? year);
  const ranks = regionalBillRanks(layerRows, y, payment, kwh);
  if (!ranks.rows.length) {
    return (
      <EmptyStage label="Regional bills unavailable">
        Regional reconstructed bills are not available for this fuel and year.
      </EmptyStage>
    );
  }
  return (
    <div className={s.stack}>
      <div className={t.tableGroup}>
        <p className={t.stageTitle}>
          Bill by region – DESNZ – {BILL_FUEL_LABEL[billFuel === "economy7" ? "electricity" : billFuel]} –{" "}
          {payment} – {y} – £ a year
        </p>
        <div className={t.tableWrap}>
          <table className={t.table}>
            <thead>
              <tr>
                <th scope="col">Region</th>
                <th scope="col">£ a year</th>
              </tr>
            </thead>
            <tbody>
              {ranks.reference ? (
                <tr key="uk-ref">
                  <th scope="row">{ranks.reference.label}</th>
                  <td>
                    {ranks.reference.v.toLocaleString("en-GB", {
                      maximumFractionDigits: 0,
                      style: "currency",
                      currency: "GBP",
                    })}
                  </td>
                </tr>
              ) : null}
              {ranks.rows.map((r) => (
                <tr key={r.id}>
                  <th scope="row">{r.label}</th>
                  <td>
                    {r.v.toLocaleString("en-GB", {
                      maximumFractionDigits: 0,
                      style: "currency",
                      currency: "GBP",
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className={s.links}>
        <a href={`/api/data/${record}`}>Download full CSV</a>
      </p>
    </div>
  );
}
