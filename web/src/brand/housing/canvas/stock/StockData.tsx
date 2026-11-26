"use client";

/**
 * Stock → Data.
 * Observation tables for tenure, accommodation type, vacancy and second homes.
 */

import { useId } from "react";
import { EmptyStage, explorerClasses as t, formatSource } from "../../..";
import { fmt, fmtT, type Pt } from "../../../data";
import type { HousingV1 } from "../../load";
import gen from "../../../energy/generation.module.css";

function byYear(points: Pt[]): Map<number, number> {
  return new Map(points.map((p) => [Math.floor(p.t + 1e-6), p.v]));
}

function count(v: number | undefined): string {
  return v == null ? "—" : fmt.count(v);
}

function share(part: number, whole: number): string {
  return whole > 0 ? fmt.pct((part / whole) * 100, 1) : "—";
}

export function stockDataFoot(): {
  definition: string;
  method: string[];
  source: string;
  dataHref: string;
} {
  return {
    definition:
      "Each table is a series already used on this domain. Dwellings and households are not the same count.",
    method: [
      "Second homes are the Council Taxbase series, not the vacant count.",
      "Geography steps through each 31 March; the district list on that tab stays on the latest Table 100 year.",
    ],
    source: formatSource(
      "MHCLG and ONS",
      "Live Tables 104, 109, 100 and 615; Council Taxbase Table 4; Census 2021 TS044",
      "England",
    ),
    dataHref: "/data#dwelling-stock-by-tenure",
  };
}

export function StockData({ data }: { data: HousingV1 }) {
  const tenure = data.tenure;
  const vacants = byYear(data.vacancy.all);
  const longTerm = byYear(data.vacancy.longTerm);
  const stock = byYear(data.allDwellings);
  const vacancyYears = [...new Set([...vacants.keys(), ...longTerm.keys()])].sort((a, b) => b - a);
  const titleId = useId();

  const geo = data.stockGeography;
  const geoLatest = geo.byYear.at(-1) ?? null;

  if (
    tenure.years.length === 0 &&
    data.dwellingTypes.places.length === 0 &&
    vacancyYears.length === 0 &&
    geo.years.length === 0
  ) {
    return (
      <EmptyStage label="In preparation">
        Stock series are not loaded yet. No estimated figures.
      </EmptyStage>
    );
  }

  return (
    <div className={gen.stack}>
      {geoLatest && (
        <section className={gen.panel}>
          <h3 className={t.stageTitle} id={`${titleId}-geo`}>
            English regions – dwelling stock – 31 March {geoLatest.year}
          </h3>
          <div className={t.tableWrap}>
            <table className={t.table} aria-labelledby={`${titleId}-geo`}>
              <thead>
                <tr>
                  <th scope="col">Region</th>
                  <th scope="col">Owner-occupied</th>
                  <th scope="col">Private rented</th>
                  <th scope="col">Social rented</th>
                  <th scope="col">All dwellings</th>
                </tr>
              </thead>
              <tbody>
                {[...geoLatest.regions]
                  .sort((a, b) => b.total - a.total)
                  .map((row) => (
                    <tr key={row.id}>
                      <th scope="row">{row.label}</th>
                      <td>{count(row.owner)}</td>
                      <td>{count(row.privateRented)}</td>
                      <td>{count(row.social)}</td>
                      <td>{count(row.total)}</td>
                    </tr>
                  ))}
                {geoLatest.england && (
                  <tr>
                    <th scope="row">England</th>
                    <td>{count(geoLatest.england.owner)}</td>
                    <td>{count(geoLatest.england.privateRented)}</td>
                    <td>{count(geoLatest.england.social)}</td>
                    <td>{count(geoLatest.england.total)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {geo.districtTotals.length > 0 && (
        <section className={gen.panel}>
          <h3 className={t.stageTitle} id={`${titleId}-districts`}>
            Largest local authorities by total dwellings
            {geo.districtYear != null ? ` – 31 March ${geo.districtYear}` : ""}
          </h3>
          <div className={t.tableWrap}>
            <table className={t.table} aria-labelledby={`${titleId}-districts`}>
              <thead>
                <tr>
                  <th scope="col">Local authority</th>
                  <th scope="col">All dwellings</th>
                </tr>
              </thead>
              <tbody>
                {geo.districtTotals.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">{row.label}</th>
                    <td>{count(row.v)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tenure.years.length > 0 && (
        <section className={gen.panel}>
          <h3 className={t.stageTitle} id={`${titleId}-tenure`}>
            Dwelling tenure – England
          </h3>
          <div className={t.tableWrap}>
            <table className={t.table} aria-labelledby={`${titleId}-tenure`}>
              <thead>
                <tr>
                  <th scope="col">31 March</th>
                  <th scope="col">Owner-occupied</th>
                  <th scope="col">Private rented</th>
                  <th scope="col">Social rented</th>
                  <th scope="col">Three-group total</th>
                  <th scope="col">All dwellings</th>
                </tr>
              </thead>
              <tbody>
                {[...tenure.years].reverse().map((year, rev) => {
                  const i = tenure.years.length - 1 - rev;
                  const owner = tenure.owner[i];
                  const rented = tenure.privateRented[i];
                  const social = tenure.social[i];
                  const parts =
                    owner != null && rented != null && social != null ? owner + rented + social : undefined;
                  return (
                    <tr key={year}>
                      <th scope="row">{year}</th>
                      <td>{count(owner)}</td>
                      <td>{count(rented)}</td>
                      <td>{count(social)}</td>
                      <td>{count(parts)}</td>
                      <td>{count(tenure.total[i])}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {data.dwellingTypes.places.length > 0 && (
        <section className={gen.panel}>
          <h3 className={t.stageTitle} id={`${titleId}-types`}>
            Accommodation type – Census 2021 households
          </h3>
          <div className={t.tableWrap}>
            <table className={t.table} aria-labelledby={`${titleId}-types`}>
              <thead>
                <tr>
                  <th scope="col">Place</th>
                  <th scope="col">Type</th>
                  <th scope="col">Households</th>
                  <th scope="col">Share of that place</th>
                </tr>
              </thead>
              <tbody>
                {data.dwellingTypes.places.flatMap((place) => {
                  const whole = place.parts.reduce((sum, part) => sum + part.count, 0);
                  return place.parts.map((part) => (
                    <tr key={`${place.id}-${part.id}`}>
                      <th scope="row">{place.label}</th>
                      <td>{part.label}</td>
                      <td>{fmt.count(part.count)}</td>
                      <td>{share(part.count, whole)}</td>
                    </tr>
                  ));
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {vacancyYears.length > 0 && (
        <section className={gen.panel}>
          <h3 className={t.stageTitle} id={`${titleId}-vacant`}>
            Vacant dwellings – England
          </h3>
          <div className={t.tableWrap}>
            <table className={t.table} aria-labelledby={`${titleId}-vacant`}>
              <thead>
                <tr>
                  <th scope="col">Year</th>
                  <th scope="col">All vacants – October</th>
                  <th scope="col">Long-term – October</th>
                  <th scope="col">All dwellings – 31 March</th>
                  <th scope="col">Vacancy rate</th>
                </tr>
              </thead>
              <tbody>
                {vacancyYears.map((year) => {
                  const vacant = vacants.get(year);
                  const homes = stock.get(year);
                  const rate = vacant != null && homes != null && homes > 0 ? (vacant / homes) * 100 : null;
                  return (
                    <tr key={year}>
                      <th scope="row">{year}</th>
                      <td>{count(vacant)}</td>
                      <td>{count(longTerm.get(year))}</td>
                      <td>{count(homes)}</td>
                      <td>{rate == null ? "—" : fmt.pct(rate, 2)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {data.secondHomes.total.length > 0 && (
        <section className={gen.panel}>
          <h3 className={t.stageTitle} id={`${titleId}-second`}>
            Second homes – England
          </h3>
          <div className={t.tableWrap}>
            <table className={t.table} aria-labelledby={`${titleId}-second`}>
              <thead>
                <tr>
                  <th scope="col">October</th>
                  <th scope="col">Total</th>
                  <th scope="col">No discount or premium</th>
                  <th scope="col">Subject to a discount</th>
                  <th scope="col">Charged a premium</th>
                </tr>
              </thead>
              <tbody>
                {[...data.secondHomes.total].reverse().map((point) => {
                  const year = Math.floor(point.t + 1e-6);
                  const at = (points: Pt[]) => points.find((p) => Math.floor(p.t + 1e-6) === year)?.v;
                  return (
                    <tr key={year}>
                      <th scope="row">{fmtT(point.t)}</th>
                      <td>{count(point.v)}</td>
                      <td>{count(at(data.secondHomes.noDiscountOrPremium))}</td>
                      <td>{count(at(data.secondHomes.subjectToDiscount))}</td>
                      <td>{count(at(data.secondHomes.chargedPremium))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
