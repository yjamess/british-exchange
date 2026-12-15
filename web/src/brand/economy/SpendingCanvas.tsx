"use client";

/**
 * Economy Domain 07 — Public Spending & Services. Four tabs (2026-11-26 consolidation):
 * What the state spends — ONS EBFT Total Managed Expenditure (monthly).
 * Where spending goes — Years: recent (HMT Table 5.4, capital split + services→total bridge),
 *   since 2003–04 (Table 4.2, or 4.3 at 2025–26 prices), since 1995 (ONS ESA Table 11, calendar).
 * Set budgets and demand — HMT Table 1.1 DEL / AME (Table 1.2 at 2025–26 prices).
 * Old ?view=real|services|esa links fold into these tabs (fromUrl).
 */

import { useCallback, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { EconomyStageFollow } from "../connections";
import { RankBars, TimeChart } from "../instrument/TimeChart";
import { PublicEstate } from "./PublicEstate";
import { TileBridge } from "../instrument/TileBridge";
import { Term } from "../term";
import { fmtT } from "../data";
import {
  ControlRow,
  EmptyStage,
  ExplorerHead,
  FigureRecord,
  FigureStrip,
  MenuControl,
  ResetButton,
  Stage,
  explorerClasses as t,
  type ExplorerFigure,
  type ExplorerView,
} from "../template";
import s from "../energy/generation.module.css";
import { ECONOMY_SOURCE, economyPeriod, economySource } from "./citations";
import { finalObs, fmtFlowBn, periodPoints, rolling12mSum } from "./debt-model";
import {
  calendarYearLabel,
  delAmeFinancialYears,
  delAmeLatestFinalYear,
  delAmeRanks,
  delAmeStack,
  esaCalendarYears,
  esaFunctionRanks,
  esaFunctionStack,
  esaLatestYear,
  fmtSpendingBn,
  fmtSpendingShare,
  SPENDING_MEASURE_OPTIONS,
  SPENDING_PART_OPTIONS,
  tesFinancialYears,
  tesFunctionRanks,
  tesFunctionStack,
  tesLatestFinalYear,
  tesServicesBridge,
  type SpendingMeasure,
  type SpendingPart,
} from "./spending-function-model";
import type { SpendingPack } from "./types";
import { fy, pctSigned, span as spanText } from "./format";

const VIEWS: ExplorerView[] = [
  { id: "spends", label: "What the state spends" },
  { id: "function", label: "Where spending goes" },
  { id: "delame", label: "Budgets and demand-led" },
  { id: "data", label: "Data" },
];

/** Recent = Table 5.4; long = Table 4.2 (or 4.3 at 2025–26 prices); ons = ESA Table 11, calendar years. */
type FunctionSpan = "recent" | "long" | "ons";
type Prices = "cash" | "real";

const SPAN_OPTIONS: { value: FunctionSpan; label: string }[] = [
  { value: "recent", label: "Recent years" },
  { value: "long", label: "Since 2003–04" },
  { value: "ons", label: "Since 1995 – calendar years" },
];

const PRICE_OPTIONS: { value: Prices; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "real", label: "2025–26 prices" },
];

/** Plain names for the Treasury control totals (DEL and AME are explained in the Notes). */
const DEL_AME_LABEL: Record<string, string> = {
  "total-del": "Department budgets",
  "departmental-ame": "Demand-led – departments",
  "other-ame": "Demand-led – other",
};

function asFunctionSpan(raw: string | null): FunctionSpan {
  return raw === "long" || raw === "ons" ? raw : "recent";
}

function asPrices(raw: string | null): Prices {
  return raw === "real" ? "real" : "cash";
}

function fyLabel(tt: number): string {
  return fy(Math.floor(tt));
}

/** "2024-25" from the data → "2024–25"; calendar years ("2024") pass through. */
function fyText(y: string): string {
  return fy(y);
}

/**
 * Read the URL, folding the retired tabs into the ones that now hold their charts so old
 * links keep working: Real terms → Prices, Services and the total → Where spending goes,
 * ESA functions → Years "Since 1995".
 */
function fromUrl(q: URLSearchParams): { view: string; span: FunctionSpan; prices: Prices } {
  const raw = q.get("view");
  const span = asFunctionSpan(q.get("span"));
  const prices = asPrices(q.get("prices"));
  if (raw === "real") {
    return q.get("ri") === "function"
      ? { view: "function", span: span === "ons" ? "long" : span, prices: "real" }
      : { view: "delame", span, prices: "real" };
  }
  if (raw === "services") return { view: "function", span: "recent", prices: "cash" };
  if (raw === "esa") return { view: "function", span: "ons", prices: "cash" };
  return { view: VIEWS.some((v) => v.id === raw) ? (raw as string) : "spends", span, prices };
}

function viewLabel(id: string): string {
  return VIEWS.find((v) => v.id === id)?.label ?? "Spending";
}

function labelMonth(iso: string): string {
  return fmtT(Number(iso.slice(0, 4)) + (Number(iso.slice(5, 7)) - 1) / 12, "monthly");
}

function asPart(raw: string | null): SpendingPart {
  return raw === "capital" ? "capital" : "all";
}

function asMeasure(raw: string | null): SpendingMeasure {
  return raw === "share" ? "share" : "absolute";
}

export function SpendingCanvas({ pack }: { pack: SpendingPack }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [init] = useState(() => fromUrl(new URLSearchParams(searchParams.toString())));
  const [view, setView] = useState(init.view);
  const [measure, setMeasure] = useState<SpendingMeasure>(() => asMeasure(searchParams.get("measure")));
  const [fy, setFy] = useState<string | null>(() => searchParams.get("fy"));
  const [span, setSpan] = useState<FunctionSpan>(init.span);
  const [prices, setPrices] = useState<Prices>(init.prices);
  const [part, setPart] = useState<SpendingPart>(() => asPart(searchParams.get("part")));

  const sync = useCallback(
    (next: {
      view?: string;
      measure?: SpendingMeasure;
      fy?: string | null;
      span?: FunctionSpan;
      prices?: Prices;
      part?: SpendingPart;
    }) => {
      const v = next.view ?? view;
      const m = next.measure ?? measure;
      const year = next.fy !== undefined ? next.fy : fy;
      const sp = next.span ?? span;
      const pr = next.prices ?? prices;
      const pt = next.part ?? part;
      const u = new URLSearchParams(window.location.search);
      u.set("domain", "spending");
      u.set("view", v);
      u.delete("ri");
      const fn = v === "function";
      if (fn || v === "delame") {
        u.set("measure", m);
        if (year) u.set("fy", year);
        else u.delete("fy");
      } else {
        u.delete("measure");
        u.delete("fy");
      }
      if (fn) u.set("span", sp);
      else u.delete("span");
      if ((fn && sp !== "ons" && pr === "real") || (v === "delame" && pr === "real")) u.set("prices", pr);
      else u.delete("prices");
      if (fn && sp === "recent" && pr === "cash" && pt === "capital") u.set("part", pt);
      else u.delete("part");
      window.history.replaceState(null, "", `${pathname}?${u}`);
      if (next.view != null) setView(next.view);
      if (next.measure != null) setMeasure(next.measure);
      if (next.fy !== undefined) setFy(next.fy);
      if (next.span != null) setSpan(next.span);
      if (next.prices != null) setPrices(next.prices);
      if (next.part != null) setPart(next.part);
    },
    [pathname, view, measure, fy, span, prices, part],
  );

  const rows = pack.totalManagedExpenditure?.observations ?? [];
  const tesRows = pack.tesByFunction?.observations ?? [];
  const tesLongRows = pack.tesByFunctionLongRun?.observations ?? [];
  const delRows = pack.tmeDelAme?.observations ?? [];
  const delRealRows = pack.tmeDelAmeReal?.observations ?? [];
  const tesRealRows = pack.tesByFunctionReal?.observations ?? [];
  const esaRows = pack.esaGgByFunction?.observations ?? [];

  const monthPts = useMemo(() => periodPoints(rows), [rows]);
  const rollPts = useMemo(() => rolling12mSum(rows), [rows]);
  const latest = finalObs(rows).at(-1);
  const latestRoll = rollPts.at(-1);
  const yoy =
    latest && finalObs(rows).length >= 13
      ? (() => {
          const ok = finalObs(rows);
          const now = ok[ok.length - 1]!;
          const prior = ok[ok.length - 13];
          if (!prior?.value || !now.value) return null;
          return ((now.value as number) / (prior.value as number) - 1) * 100;
        })()
      : null;

  /* ——— Where spending goes: one of four published tables, picked by Years and Prices ——— */
  const ons = span === "ons" && esaRows.length > 0;
  const real = !ons && prices === "real" && tesRealRows.length > 0;
  const functionLong = !ons && !real && span === "long" && tesLongRows.length > 0;
  const functionRecent = !ons && !real && !functionLong;
  const functionRows = ons ? esaRows : real ? tesRealRows : functionLong ? tesLongRows : tesRows;
  const functionUnit = functionRecent ? "million" : "billion";
  // Only the recent cash table splits capital from day-to-day spending.
  const functionPart: SpendingPart = functionRecent ? part : "all";
  const capital = functionPart === "capital";

  const tesYears = useMemo(() => tesFinancialYears(tesRows), [tesRows]);
  const esaYears = useMemo(() => esaCalendarYears(esaRows), [esaRows]);
  // At 2025–26 prices the table runs from 2003–04; Recent years keeps the recent window.
  const recentFrom = Number(tesYears[0]?.slice(0, 4) ?? 0);
  const functionYears = useMemo(() => {
    if (ons) return esaYears;
    const all = tesFinancialYears(functionRows);
    return real && span === "recent" ? all.filter((y) => Number(y.slice(0, 4)) >= recentFrom) : all;
  }, [ons, esaYears, functionRows, real, span, recentFrom]);
  const tesFy =
    fy && functionYears.includes(fy)
      ? fy
      : ons
        ? (esaLatestYear(esaRows) ?? null)
        : ([tesLatestFinalYear(functionRows)].find((y) => y && functionYears.includes(y)) ??
          functionYears.at(-1) ??
          null);

  const tesLatest = useMemo(() => {
    if (!tesFy) return null;
    if (ons) {
      const e = esaFunctionRanks(esaRows, tesFy, measure);
      return e ? { ranks: [...e.ranks].sort((a, b) => b.v - a.v), tesM: e.totalM, adjustmentsM: 0, tableTmeM: 0 } : null;
    }
    return tesFunctionRanks(functionRows, tesFy, measure, functionUnit, functionPart);
  }, [ons, esaRows, functionRows, tesFy, measure, functionUnit, functionPart]);
  const tesAll = useMemo(
    () => (tesFy && capital ? tesFunctionRanks(functionRows, tesFy, "absolute", functionUnit, "all") : null),
    [functionRows, tesFy, functionUnit, capital],
  );
  const tesStack = useMemo(() => {
    if (ons) return esaFunctionStack(esaRows, measure);
    const st = tesFunctionStack(functionRows, measure, functionUnit, functionPart);
    return real && span === "recent"
      ? st.map((sr) => ({ ...sr, points: sr.points.filter((p) => Math.floor(p.t) >= recentFrom) }))
      : st;
  }, [ons, esaRows, functionRows, measure, functionUnit, functionPart, real, span, recentFrom]);
  const servicesBridge = useMemo(
    () => (functionRecent && !capital && tesFy ? tesServicesBridge(tesRows, tesFy) : null),
    [functionRecent, capital, tesRows, tesFy],
  );

  /* ——— Set budgets and demand: Table 1.1, or 1.2 at 2025–26 prices ——— */
  const delReal = prices === "real" && delRealRows.length > 0;
  const delSrc = delReal ? delRealRows : delRows;
  const delYears = useMemo(() => delAmeFinancialYears(delSrc), [delSrc]);
  const delFy =
    fy && delYears.includes(fy) ? fy : (delAmeLatestFinalYear(delSrc) ?? delYears.at(-1) ?? null);
  const delLatest = useMemo(() => {
    const r = delFy ? delAmeRanks(delSrc, delFy, measure) : null;
    return r ? { ...r, ranks: r.ranks.map((x) => ({ ...x, label: DEL_AME_LABEL[x.id] ?? x.label })) } : null;
  }, [delSrc, delFy, measure]);
  const delStack = useMemo(
    () => delAmeStack(delSrc, measure).map((sr) => ({ ...sr, label: DEL_AME_LABEL[sr.id] ?? sr.label })),
    [delSrc, measure],
  );

  const priceWord = real ? "2025–26 prices" : "cash";

  const figures: ExplorerFigure[] = useMemo(() => {
    if (view === "spends") {
      return [
        {
          label: "Latest month",
          value: latest?.value != null ? fmtFlowBn(latest.value as number) : "—",
          note: latest ? labelMonth(latest.period_start) : "Total managed expenditure",
        },
        {
          label: "12-month sum",
          value: latestRoll != null ? fmtFlowBn(latestRoll.v) : "—",
          note: latest ? `12 months to ${labelMonth(latest.period_start)}` : "Sum of 12 months",
        },
        {
          label: "Change on a year",
          value:
            yoy != null ? pctSigned(yoy) : "—",
          note: latest ? `${labelMonth(latest.period_start)} on a year earlier` : "Same month a year earlier",
        },
      ];
    }
    if (view === "function" && tesLatest && tesFy) {
      const top = tesLatest.ranks[0];
      const total = (m: number) => (functionUnit === "million" ? fmtFlowBn(m) : fmtSpendingBn(m));
      const topValue =
        measure === "share"
          ? fmtSpendingShare(top?.v ?? NaN)
          : top
            ? fmtSpendingBn(top.v)
            : "—";
      if (ons) {
        return [
          { label: "Government spending", value: fmtFlowBn(tesLatest.tesM), note: `${tesFy} – central and local government` },
          { label: top ? top.label : "Largest function", value: topValue, note: `${tesFy} – ${measure === "share" ? "share of the total" : "largest function"}` },
          { label: "Years", value: `${esaYears[0]}–${esaYears.at(-1)}`, note: "Calendar years" },
        ];
      }
      return [
        {
          label: capital ? "Capital on services" : "Services total",
          value: total(tesLatest.tesM),
          note: `${fyText(tesFy)} – ${capital ? "building and equipment" : priceWord}`,
        },
        {
          label: top ? top.label : "Largest function",
          value: topValue,
          note: `${fyText(tesFy)} – ${measure === "share" ? "share of services total" : "largest function"}`,
        },
        capital
          ? {
              label: "Of all services spending",
              value: tesAll?.tesM ? fmtSpendingShare((tesLatest.tesM / tesAll.tesM) * 100) : "—",
              note: `${fyText(tesFy)} – capital share`,
            }
          : {
              label: "Adjustments to the full total",
              value: total(tesLatest.adjustmentsM),
              note: `${fyText(tesFy)} – ${priceWord}`,
            },
      ];
    }
    if (view === "delame" && delLatest && delFy) {
      const del = delLatest.ranks.find((r) => r.id === "total-del");
      const demand = delLatest.ranks.filter((r) => r.id !== "total-del").reduce((a, r) => a + r.v, 0);
      const val = (v: number) => (measure === "share" ? fmtSpendingShare(v) : fmtFlowBn(v * 1000));
      return [
        {
          label: "Total managed spending",
          value: fmtFlowBn(delLatest.tableTmeM),
          note: `${fyText(delFy)} – ${delReal ? "2025–26 prices" : "cash"}`,
        },
        { label: "Department budgets", value: del ? val(del.v) : "—", note: `${fyText(delFy)} – set in advance` },
        { label: "Demand-led", value: val(demand), note: `${fyText(delFy)} – benefits, pensions, debt interest and more` },
      ];
    }
    return [];
  }, [
    view,
    latest,
    latestRoll,
    yoy,
    tesLatest,
    tesFy,
    functionUnit,
    ons,
    esaYears,
    capital,
    tesAll,
    priceWord,
    delLatest,
    delFy,
    delReal,
    measure,
  ]);

  let foot: React.ReactNode;
  let body: React.ReactNode;
  const share = measure === "share";
  const fmt = share ? fmtSpendingShare : fmtSpendingBn;

  if (view === "spends") {
    foot = (
      <FigureRecord terms={["tme"]}
        source={economySource(
          ECONOMY_SOURCE.totalManagedExpenditure,
          "United Kingdom",
          economyPeriod("monthly", latest ? labelMonth(latest.period_start) : null),
        )}
        definition={[
          "Total managed expenditure — what the public sector spends each month, in current pounds.",
          "This is the Office for National Statistics National Accounts aggregate, not a departmental cash outturn table.",
        ]}
        method={[
          "Figures are seasonally unadjusted. Months swing with the spending calendar. The 12-month sum is worked out here to show the trend.",
          "These are month levels, not financial-year-to-date totals. The latest month in each release is provisional and is left off the chart.",
          "Treasury budgeting splits managed expenditure into department budgets and demand-led spending — those totals are on the Budgets and demand-led tab, from a separate Treasury table.",
          "This total is not the same as spending on services by function (Treasury figures on Where spending goes). Do not treat receipts minus spending as borrowing on this page.",
        ]}
      />
    );
    body = !monthPts.length ? (
      <EmptyStage label="Not available">
        Total managed expenditure is not loaded from the Exchange API right now.
      </EmptyStage>
    ) : (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            <Term slug="tme">Public spending</Term> – month and 12-month sum –{" "}
            {fmtT(monthPts[0]!.t)}–{fmtT(monthPts[monthPts.length - 1]!.t)} – £bn
          </h3>
          <TimeChart
            key="tme-spends"
            label="Public-sector total managed expenditure"
            series={[
              ...(rollPts.length
                ? [{ id: "tme-12m", label: "12-month sum", points: rollPts }]
                : []),
              {
                id: "total-managed-expenditure",
                label: "Month",
                points: monthPts,
                role: "reference" as const,
              },
            ]}
            cadence="monthly"
            kind="line"
            zero
            showTable={false}
            format={fmtFlowBn}
            periodLabel={(tt) => fmtT(tt, "monthly")}
          />
        </section>
      </div>
    );
  } else if (view === "function") {
    const method = ons
      ? [
          "Office for National Statistics general government expenditure by function, £ million, calendar year. Charts use the published general-government total as the share denominator.",
          "General government (central and local) is narrower than the public sector the Treasury years count, and calendar years are not financial years. Do not set these figures against the Treasury ones.",
        ]
      : real
        ? [
            "HM Treasury Public Spending Statistics, spending by function in 2025–26 prices, £ billion. Functions are published totals; day-to-day and capital are not split at these prices.",
            "Prices are adjusted with ONS GDP deflators. In 2025–26, real equals cash. Shares within a year are the same as in cash.",
          ]
        : functionLong
          ? [
              "HM Treasury Public Spending Statistics, spending by function since 2003–04, £ billion, financial year. Published function totals (current and capital already summed).",
              "Rounding can leave gaps of about £0.1–0.2 billion versus the published services total. The published total is used. EU transactions sit outside the ten functions.",
            ]
          : [
              "HM Treasury Public Spending Statistics, spending on services by function, £ million, financial year. Each function is current plus capital, or capital alone when Capital only is chosen. Charts use the published services total as the share denominator.",
              "Level-1 functions can miss the published services total by up to about £2 million; the published total is used. EU transactions sit inside services but outside the ten functions.",
              "Accounting adjustments take spending on services to this table’s managed-expenditure total — they are not a function. That total is not the same as the monthly ONS series.",
              "2025–26 is a first outturn estimate. Do not treat receipts minus spending as borrowing on this page.",
            ];
    foot = (
      <FigureRecord
        terms={
          ons
            ? ["function-of-government", "general-government"]
            : real
              ? ["function-of-government", "tes", "gdp-deflator", "financial-year"]
              : functionLong
                ? ["function-of-government", "tes", "financial-year"]
                : ["function-of-government", "tes", "current-spending", "capital-spending", "financial-year", "outturn"]
        }
        source={economySource(
          ons
            ? ECONOMY_SOURCE.esaGgByFunction
            : real
              ? ECONOMY_SOURCE.tesByFunctionReal
              : functionLong
                ? ECONOMY_SOURCE.tesByFunctionLongRun
                : ECONOMY_SOURCE.tesByFunction,
          ons ? "United Kingdom general government" : "United Kingdom public sector",
          economyPeriod("annual", tesFy),
        )}
        definition={[
          ons
            ? "How central and local government spent, by United Nations function of government — health, education, social protection and others — in calendar years since 1995."
            : "Where public-sector spending on services goes, by United Nations function of government — health, education, social protection and others.",
          ons
            ? "This is the Office for National Statistics count, not Treasury Total Expenditure on Services."
            : "This is the Treasury's total spending on services, by function, not a split of the monthly managed-expenditure line on What the state spends.",
          "Each function's area is its share of the year's total. The pictures stand for each function; their size does not measure anything.",
        ]}
        method={method}
      />
    );
    const unitWord = share ? "%" : real ? "£bn, 2025–26 prices" : "£bn";
    body = !tesLatest || !tesStack.length || !tesFy ? (
      <EmptyStage label="Not available">
        Function-of-government series are not loaded from the Exchange API right now.
      </EmptyStage>
    ) : (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            {ons ? (
              <>
                <Term slug="general-government">Government</Term> spending
              </>
            ) : capital ? (
              <>
                <Term slug="capital-spending">Capital spending</Term> on services
              </>
            ) : (
              <>
                Spending on <Term slug="tes">services</Term>
              </>
            )}{" "}
            – <Term slug="function-of-government">by function</Term> – {fyText(tesFy)} – {unitWord}
          </h3>
          <PublicEstate
            key={`tes-estate-${span}-${prices}-${functionPart}`}
            label={`${capital ? "Capital spending" : "Spending"} by function, ${fyText(tesFy)}`}
            head={fyText(tesFy)}
            parts={tesLatest.ranks.map((r) => ({
              id: r.id,
              label: r.label,
              v: r.v,
              value: fmt(r.v),
              readout: [
                {
                  label: share ? "Share of the total" : capital ? "Capital spending" : real ? "Spending, 2025–26 prices" : "Spending",
                  value: fmt(r.v),
                },
              ],
            }))}
          />
        </section>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            {capital ? "Capital – " : ""}
            {share ? "Share of the total – " : "Each function – "}
            {spanText(fyText(functionYears[0] ?? ""), fyText(functionYears[functionYears.length - 1] ?? ""))} – {unitWord}
          </h3>
          <TimeChart
            key={`tes-stack-${span}-${prices}-${measure}`}
            label="Spending by function over time"
            series={tesStack}
            cadence="annual"
            kind={share ? "stack" : "line"}
            zero
            showTable={false}
            format={fmt}
            periodLabel={ons ? calendarYearLabel : fyLabel}
          />
        </section>
        {servicesBridge ? (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              From spending on services to the full total – {fyText(tesFy)} – £bn
            </h3>
            <RankBars
              key={`services-bridge-${tesFy}`}
              label="Spending on services, accounting adjustments and the table total"
              rows={servicesBridge.ranks.map((r) => ({
                id: r.id,
                label:
                  r.id === "tes-total"
                    ? "Spending on services"
                    : r.id === "table-tme"
                      ? "Total managed spending in this table"
                      : r.label,
                v: r.v,
              }))}
              format={fmtSpendingBn}
            />
          </section>
        ) : null}
      </div>
    );
  } else if (view === "delame") {
    foot = (
      <FigureRecord terms={delReal ? ["del", "ame", "tme", "gdp-deflator", "financial-year", "outturn"] : ["del", "ame", "tme", "financial-year", "outturn"]}
        source={economySource(
          delReal ? ECONOMY_SOURCE.tmeDelAmeReal : ECONOMY_SOURCE.tmeDelAme,
          "United Kingdom",
          economyPeriod("annual", delFy),
        )}
        definition={[
          "How the Treasury controls spending: department budgets set in advance (DEL, departmental expenditure limits), and spending that follows demand, such as benefits, state pensions and debt interest (AME, annually managed expenditure).",
          "Demand-led spending is published in two parts — inside departments, and other. The three add to this table’s managed-expenditure total, which is not the monthly ONS line.",
        ]}
        method={[
          delReal
            ? "HM Treasury Public Spending Statistics, budgets and demand-led spending in 2025–26 prices (adjusted with ONS GDP deflators), £ million. In 2025–26, real equals cash."
            : "HM Treasury Public Spending Statistics, budgets and demand-led spending, £ million, financial year.",
          "Department budgets are the published Total DEL row, not rebuilt from resource and capital budgets.",
          "2025–26 is a first outturn estimate. Do not invent a residual with tax receipts or monthly managed expenditure on this page.",
        ]}
      />
    );
    const unitWord = share ? "share of the total" : delReal ? "£bn, 2025–26 prices" : "£bn";
    body = !delLatest || !delStack.length || !delFy ? (
      <EmptyStage label="Not available">
        Budget and demand-led spending totals are not loaded from the Exchange API right now.
      </EmptyStage>
    ) : (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            <Term slug="del">Department budgets</Term> and <Term slug="ame">demand-led spending</Term> add up to the total – {fyText(delFy)} –{" "}
            {delReal && !share ? (
              <>
                £bn, <Term slug="gdp-deflator">2025–26 prices</Term>
              </>
            ) : (
              unitWord
            )}
          </h3>
          <TileBridge
            key={`del-bridge-${delFy}-${measure}-${prices}`}
            label="Department budgets and demand-led spending add up to total managed spending"
            head={fyText(delFy)}
            format={(v) => fmt(v)}
            rows={[
              ...delLatest.ranks.map((r, k) => ({
                id: r.id,
                label: r.label,
                v: r.v,
                kind: (k === 0 ? "total" : "step") as "total" | "step",
              })),
              {
                id: "table-tme",
                label: "Total managed spending",
                v: share ? 100 : delLatest.tableTmeM / 1000,
                kind: "total" as const,
              },
            ]}
          />
        </section>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            {share ? "Share of the total – " : "Each total – "}
            {spanText(fyText(delYears[0] ?? ""), fyText(delYears[delYears.length - 1] ?? ""))} – {share ? "%" : unitWord}
          </h3>
          <TimeChart
            key={`del-stack-${measure}-${prices}`}
            label="Department budgets and demand-led spending over time"
            series={delStack}
            cadence="annual"
            kind={share ? "stack" : "line"}
            zero
            showTable={false}
            format={fmt}
            periodLabel={fyLabel}
          />
        </section>
      </div>
    );
  } else {
    foot = (
      <FigureRecord terms={["tme", "function-of-government", "del", "ame", "general-government", "financial-year"]}
        source={economySource(
          ECONOMY_SOURCE.totalManagedExpenditure,
          "United Kingdom",
          economyPeriod("monthly", latest ? labelMonth(latest.period_start) : null),
        )}
        definition={[
          "Observation tables for monthly managed expenditure, spending by function (recent and long-run), department budgets and demand-led spending, the 2025–26 price tables, and the ONS calendar-year count.",
        ]}
        method={[
          "Latest month on the monthly series is provisional. Function and budget tables are financial-year outturn; 2025–26 is estimated. The ONS count is calendar year.",
          "Spending by function, budget totals, the price-adjusted tables and the ONS count are not slices of the monthly managed-expenditure total.",
        ]}
      />
    );
    body = <SpendingData pack={pack} />;
  }

  const yearOptions =
    view === "function"
      ? functionYears.map((y) => ({ value: y, label: fyText(y) }))
      : view === "delame"
        ? delYears.map((y) => ({ value: y, label: fyText(y) }))
        : [];
  const activeFy = view === "function" ? tesFy : view === "delame" ? delFy : null;
  const yearControlLabel = view === "function" && ons ? "Calendar year" : "Financial year";

  return (
    <>
      <ExplorerHead views={VIEWS} view={view} onView={(id) => sync({ view: id })} />
      {figures.length ? <FigureStrip figures={figures} /> : null}
      <ControlRow>
        {view === "function" || view === "delame" ? (
          <>
            {view === "function" ? (
              <MenuControl
                label="Years"
                value={span}
                options={SPAN_OPTIONS.filter(
                  (o) =>
                    o.value === "recent" ||
                    (o.value === "long" && (tesLongRows.length > 0 || tesRealRows.length > 0)) ||
                    (o.value === "ons" && esaRows.length > 0),
                )}
                onChange={(v) => sync({ span: asFunctionSpan(v), fy: null })}
              />
            ) : null}
            {(view === "function" && !ons && tesRealRows.length > 0) ||
            (view === "delame" && delRealRows.length > 0) ? (
              <MenuControl
                label="Prices"
                value={prices}
                options={PRICE_OPTIONS}
                onChange={(v) => sync({ prices: asPrices(v), fy: null })}
              />
            ) : null}
            {view === "function" && functionRecent ? (
              <MenuControl
                label="Spending"
                value={part}
                options={SPENDING_PART_OPTIONS}
                onChange={(v) => sync({ part: asPart(v) })}
              />
            ) : null}
            <MenuControl
              label="Measure"
              value={measure}
              options={SPENDING_MEASURE_OPTIONS}
              onChange={(v) => sync({ measure: asMeasure(v) })}
            />
            {yearOptions.length && activeFy ? (
              <MenuControl
                label={yearControlLabel}
                value={activeFy}
                options={[...yearOptions].reverse()}
                onChange={(v) => sync({ fy: v })}
              />
            ) : null}
            <ResetButton
              onClick={() =>
                sync({
                  measure: "absolute",
                  fy: null,
                  span: "recent",
                  prices: "cash",
                  part: "all",
                })
              }
            />
          </>
        ) : null}
      </ControlRow>
      <Stage
        title={viewLabel(view)}
        follow={
          <EconomyStageFollow
            domain="spending"
            view={view}
            label={`Spending – ${viewLabel(view)}`}
          />
        }
        foot={foot}
      >
        {body}
      </Stage>
    </>
  );
}

function SpendingData({ pack }: { pack: SpendingPack }) {
  const rows = finalObs(pack.totalManagedExpenditure?.observations ?? [])
    .slice()
    .reverse()
    .slice(0, 24);
  const tesFy = tesLatestFinalYear(pack.tesByFunction?.observations ?? []);
  const tes = tesFy
    ? tesFunctionRanks(pack.tesByFunction?.observations ?? [], tesFy, "absolute")
    : null;
  const tesLongFy = tesLatestFinalYear(pack.tesByFunctionLongRun?.observations ?? []);
  const tesLong = tesLongFy
    ? tesFunctionRanks(
        pack.tesByFunctionLongRun?.observations ?? [],
        tesLongFy,
        "absolute",
        "billion",
      )
    : null;
  const delFy = delAmeLatestFinalYear(pack.tmeDelAme?.observations ?? []);
  const del = delFy
    ? delAmeRanks(pack.tmeDelAme?.observations ?? [], delFy, "absolute")
    : null;
  const esaY = esaLatestYear(pack.esaGgByFunction?.observations ?? []);
  const esa = esaY
    ? esaFunctionRanks(pack.esaGgByFunction?.observations ?? [], esaY, "absolute")
    : null;

  if (!rows.length && !tes && !tesLong && !del && !esa) {
    return (
      <EmptyStage label="In preparation">
        Spending series are not loaded yet. No estimated figures.
      </EmptyStage>
    );
  }
  return (
    <div className={s.stack}>
      {rows.length ? (
        <div className={t.tableGroup}>
          <p className={t.stageTitle}>Total managed expenditure – £ billion</p>
          <div className={t.tableWrap}>
            <table className={t.table}>
              <thead>
                <tr>
                  <th scope="col">Month</th>
                  <th scope="col">Value</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.period_start}>
                    <td>{labelMonth(r.period_start)}</td>
                    <td>{fmtFlowBn(r.value as number)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
      {tes && tesFy ? (
        <div className={t.tableGroup}>
          <p className={t.stageTitle}>
            Expenditure on services by function – {fyText(tesFy)} – £ billion
          </p>
          <div className={t.tableWrap}>
            <table className={t.table}>
              <thead>
                <tr>
                  <th scope="col">Function</th>
                  <th scope="col">Value</th>
                </tr>
              </thead>
              <tbody>
                {tes.ranks.map((r) => (
                  <tr key={r.id}>
                    <td>{r.label}</td>
                    <td>{fmtFlowBn(r.v * 1000)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
      {tesLong && tesLongFy ? (
        <div className={t.tableGroup}>
          <p className={t.stageTitle}>
            Long-run services by function – {fyText(tesLongFy)} – £ billion
          </p>
          <div className={t.tableWrap}>
            <table className={t.table}>
              <thead>
                <tr>
                  <th scope="col">Function</th>
                  <th scope="col">Value</th>
                </tr>
              </thead>
              <tbody>
                {tesLong.ranks.map((r) => (
                  <tr key={r.id}>
                    <td>{r.label}</td>
                    <td>{fmtSpendingBn(r.v)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
      {del && delFy ? (
        <div className={t.tableGroup}>
          <p className={t.stageTitle}>Department budgets and demand-led spending – {fyText(delFy)} – £ billion</p>
          <div className={t.tableWrap}>
            <table className={t.table}>
              <thead>
                <tr>
                  <th scope="col">Control total</th>
                  <th scope="col">Value</th>
                </tr>
              </thead>
              <tbody>
                {del.ranks.map((r) => (
                  <tr key={r.id}>
                    <td>{r.label}</td>
                    <td>{fmtFlowBn(r.v * 1000)}</td>
                  </tr>
                ))}
                <tr>
                  <td>This table’s total</td>
                  <td>{fmtFlowBn(del.tableTmeM)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
      {esa && esaY ? (
        <div className={t.tableGroup}>
          <p className={t.stageTitle}>
            General government spending by function – {esaY} – £ billion
          </p>
          <div className={t.tableWrap}>
            <table className={t.table}>
              <thead>
                <tr>
                  <th scope="col">Function</th>
                  <th scope="col">Value</th>
                </tr>
              </thead>
              <tbody>
                {esa.ranks.map((r) => (
                  <tr key={r.id}>
                    <td>{r.label}</td>
                    <td>{fmtFlowBn(r.v * 1000)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
