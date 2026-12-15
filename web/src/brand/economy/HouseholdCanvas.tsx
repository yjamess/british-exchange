"use client";

/**
 * Economy Domain 04 — Household Finances & Living Standards.
 * Ready: RHDI, saving ratio, Family spending, WAS financial wealth, BoE consumer credit.
 * Ledger shows LCF spending beside ETB tax shares — never as one household budget.
 */

import { useCallback, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { Observation } from "@/lib/api";
import { EconomyStageFollow } from "../connections";
import { RankBars, TimeChart } from "../instrument/TimeChart";
import { LabelledColumns } from "../instrument/LabelledColumns";
import { HouseholdShelf } from "./HouseholdShelf";
import { ReceiptRolls } from "./ReceiptRolls";
import { fmtT } from "../data";
import type { PrintOption } from "../PrintSelect";
import { Term } from "../term";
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
import {
  PRE_PANDEMIC_LABEL,
  PRE_PANDEMIC_Q4,
  REF_YEAR,
  asHouseholdMeasure,
  finiteObs,
  fmtPct1,
  fmtPerHead,
  fmtPoints,
  fmtRatio,
  fmtRhdiM,
  latestObs,
  periodPoints,
  qoqPoints,
  sincePct,
  sincePoints,
  troughSince,
  type HouseholdMeasure,
} from "./household-model";
import {
  CREDIT_SERIES_LABEL,
  ESSENTIAL_GROUPS,
  WAS_ROUND8_LABEL,
  asCostMeasure,
  asCreditMeasure,
  asLedgerMeasure,
  asSpendCategory,
  creditNoteLabel,
  parseNotes,
  creditSeriesPoints,
  fmtCreditM,
  fmtShare1,
  fmtWealthGbp,
  fmtWeekGbp,
  incomeQuintileRanks,
  incomeShareHit,
  incomeTotalByQuintile,
  labelSpendPeriod,
  labelSpendT,
  latestCredit,
  latestSpendPeriod,
  spendCategoryOptions,
  spendCategoryRanks,
  spendGroupAt,
  spendHistory,
  spendCalendarSpan,
  spendNoteLabel,
  spendPriceBase,
  spendTotal,
  wasAnyFormal,
  wasBandRanks,
  FIFTH_OPTIONS,
  quintileLabel,
  asFifth,
  spendPartsForBand,
  wasDecileMedianRanks,
  wasHighBandShare,
  wasPercentile,
  wealthNoteLabel,
  type CostMeasure,
  type CreditMeasure,
  type LedgerMeasure,
} from "./household-living-model";
import { coerceFromYear, fromYearOptions, pointsFrom } from "./series-window";
import { gbp, pct, prov, span } from "./format";
import { burdenRanks, fmtBurdenShare } from "./tax-burden-model";
import type { HouseholdPack, SeriesPack } from "./types";

const VIEWS: ExplorerView[] = [
  { id: "better-off", label: "Are we better off?" },
  { id: "cost", label: "The cost of living" },
  { id: "ledger", label: "Weekly spending" },
  { id: "saving", label: "Saving" },
  { id: "buffer", label: "Britain's financial buffer" },
  { id: "debt", label: "The weight of debt" },
  { id: "data", label: "Data" },
];

const MEASURE_OPTIONS: PrintOption<HouseholdMeasure>[] = [
  { value: "total", label: "Total (all households)" },
  { value: "per-head", label: "Per person" },
];

const COST_MEASURE_OPTIONS: PrintOption<CostMeasure>[] = [
  { value: "weekly", label: "Pounds a week" },
  { value: "share", label: "Share of spending" },
];

const CREDIT_MEASURE_OPTIONS: PrintOption<CreditMeasure>[] = [
  { value: "total", label: "Total excluding student loans" },
  { value: "credit-cards", label: "Credit cards" },
  { value: "other", label: "Other consumer credit" },
  { value: "all", label: "Total, cards and other" },
];

function asView(raw: string | null): string {
  return VIEWS.some((v) => v.id === raw) ? (raw as string) : "better-off";
}

function viewLabel(id: string): string {
  return VIEWS.find((v) => v.id === id)?.label ?? "Households";
}

function labelQuarter(iso: string): string {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  return fmtT(y + (m - 1) / 12, "quarterly");
}

function labelMonth(iso: string): string {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  return fmtT(y + (m - 1) / 12, "monthly");
}

/** Axis labels for the wealth bands (full names in the readout). */
const WEALTH_BAND_SHORT: Record<string, string> = {
  "less-than-minus-5000": "< −£5k",
  "minus-5000-to-minus-500": "−£5k to −£500",
  "minus-500-to-minus-0": "−£500 to £0",
  "0-to-500": "£0 to £500",
  "500-to-5000": "£500 to £5k",
  "5000-to-12500": "£5k to £12.5k",
  "12500-to-25000": "£12.5k to £25k",
  "25000-to-50000": "£25k to £50k",
  "50000-to-100000": "£50k to £100k",
  "100000-or-more": "£100k +",
};

/** Stable empty list so `?? []` does not rebuild memo deps every render. */
const EMPTY_OBS: Observation[] = [];

/** "Year to March 2025" → "year to March 2025" for use mid-sentence. */
function lcFirst(text: string): string {
  return text ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

export function HouseholdCanvas({ pack }: { pack: HouseholdPack }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [view, setView] = useState(() => asView(searchParams.get("view")));
  const [measure, setMeasure] = useState<HouseholdMeasure>(() =>
    asHouseholdMeasure(searchParams.get("measure")),
  );
  const [costMeasure, setCostMeasure] = useState<CostMeasure>(() =>
    asCostMeasure(searchParams.get("measure")),
  );
  const [ledgerMeasure, setLedgerMeasure] = useState<LedgerMeasure>(() =>
    asLedgerMeasure(searchParams.get("measure")),
  );
  const [creditMeasure, setCreditMeasure] = useState<CreditMeasure>(() =>
    asCreditMeasure(searchParams.get("measure")),
  );
  const [fromRaw, setFrom] = useState(() => searchParams.get("start") ?? "");
  const [categoryRaw, setCategory] = useState(() => searchParams.get("category") ?? "");
  const [fifth, setFifth] = useState(() => asFifth(searchParams.get("fifth")));
  const [dataSeries, setDataSeries] = useState(() => searchParams.get("series") ?? "");

  const sync = useCallback(
    (next: {
      view?: string;
      measure?: HouseholdMeasure;
      costMeasure?: CostMeasure;
      ledgerMeasure?: LedgerMeasure;
      creditMeasure?: CreditMeasure;
      start?: string;
      category?: string;
      fifth?: string;
      series?: string;
    }) => {
      const v = next.view ?? view;
      const m = next.measure ?? measure;
      const cm = next.costMeasure ?? costMeasure;
      const dm = next.creditMeasure ?? creditMeasure;
      const st = next.start ?? fromRaw;
      const cat = next.category ?? categoryRaw;
      const fi = next.fifth ?? fifth;
      const ser = next.series ?? dataSeries;
      const u = new URLSearchParams(window.location.search);
      u.set("domain", "household");
      u.set("view", v);
      u.delete("measure");
      if (v === "better-off") u.set("measure", m);
      if (v === "cost") u.set("measure", cm);
      if (v === "debt") u.set("measure", dm);
      if ((v === "better-off" || v === "saving" || v === "cost" || v === "debt") && st) {
        u.set("start", st);
      } else u.delete("start");
      if (v === "cost" && cat) u.set("category", cat);
      else u.delete("category");
      if ((v === "ledger" || (v === "cost" && cm === "weekly")) && fi !== "all") u.set("fifth", fi);
      else u.delete("fifth");
      if (v === "data" && ser) u.set("series", ser);
      else u.delete("series");
      window.history.replaceState(null, "", `${pathname}?${u}`);
      if (next.view != null) setView(next.view);
      if (next.measure != null) setMeasure(next.measure);
      if (next.costMeasure != null) setCostMeasure(next.costMeasure);
      if (next.ledgerMeasure != null) setLedgerMeasure(next.ledgerMeasure);
      if (next.creditMeasure != null) setCreditMeasure(next.creditMeasure);
      if (next.start != null) setFrom(next.start);
      if (next.category != null) setCategory(next.category);
      if (next.fifth != null) setFifth(asFifth(next.fifth));
      if (next.series != null) setDataSeries(next.series);
    },
    [
      pathname,
      view,
      measure,
      costMeasure,
      creditMeasure,
      fromRaw,
      categoryRaw,
      fifth,
      dataSeries,
    ],
  );

  const rhdiRows = pack.rhdi?.observations;
  const headRows = pack.rhdiPerHead?.observations;
  const saveRows = pack.savingRatio?.observations;
  const catRows = pack.familySpendingByCategory?.observations ?? EMPTY_OBS;
  const incRows = pack.familySpendingByIncome?.observations ?? EMPTY_OBS;
  const wealthRows = pack.householdFinancialWealth?.observations ?? EMPTY_OBS;
  const creditRows = pack.consumerCredit?.observations ?? EMPTY_OBS;
  const etbRows = pack.taxBenefits?.observations ?? EMPTY_OBS;

  const ptsAll = useMemo(
    () => periodPoints((measure === "per-head" ? headRows : rhdiRows) ?? []),
    [measure, headRows, rhdiRows],
  );
  const savePtsAll = useMemo(() => periodPoints(saveRows ?? []), [saveRows]);
  const spendPeriod = useMemo(() => latestSpendPeriod(catRows), [catRows]);
  const categoryOpts = useMemo(() => spendCategoryOptions(catRows), [catRows]);
  const essentialOpts = useMemo((): PrintOption<string>[] => {
    const out: PrintOption<string>[] = [];
    for (const id of ESSENTIAL_GROUPS) {
      const slice = incomeQuintileRanks(incRows, id, "share_pct");
      if (slice) out.push({ value: id, label: slice.label });
    }
    return out;
  }, [incRows]);
  const categoryChoices = costMeasure === "share" ? essentialOpts : categoryOpts;
  const activeCategory = asSpendCategory(categoryRaw, categoryChoices);

  const spendRanks = useMemo(
    () => (spendPeriod ? spendCategoryRanks(catRows, spendPeriod) : []),
    [catRows, spendPeriod],
  );
  const spendAll = spendPeriod ? spendTotal(catRows, spendPeriod) : null;
  const history = useMemo(
    () => spendHistory(catRows, activeCategory),
    [catRows, activeCategory],
  );
  const shareSlice = useMemo(
    () => incomeQuintileRanks(incRows, activeCategory, "share_pct"),
    [incRows, activeCategory],
  );
  const quintileTotals = useMemo(() => incomeTotalByQuintile(incRows), [incRows]);
  const burdenSlice = useMemo(() => burdenRanks(etbRows, "all_gross"), [etbRows]);
  const fifthSpend = useMemo(() => spendPartsForBand(incRows, fifth), [incRows, fifth]);
  const bandRanks = useMemo(() => wasBandRanks(wealthRows), [wealthRows]);
  const decileRanks = useMemo(() => wasDecileMedianRanks(wealthRows), [wealthRows]);

  const creditPtsAll = useMemo(() => {
    if (creditMeasure === "all") return creditSeriesPoints(creditRows, "total");
    return creditSeriesPoints(creditRows, creditMeasure);
  }, [creditRows, creditMeasure]);
  const creditFromOpts = useMemo(() => fromYearOptions(creditPtsAll), [creditPtsAll]);
  const historyFromOpts = useMemo(() => fromYearOptions(history.points), [history.points]);
  const fromOpts = useMemo(() => {
    if (view === "saving") return fromYearOptions(savePtsAll);
    if (view === "cost") return historyFromOpts;
    if (view === "debt") return creditFromOpts;
    return fromYearOptions(ptsAll);
  }, [view, savePtsAll, ptsAll, historyFromOpts, creditFromOpts]);
  const fromYear = coerceFromYear(
    fromRaw || null,
    view === "saving"
      ? savePtsAll
      : view === "cost"
        ? history.points
        : view === "debt"
          ? creditPtsAll
          : ptsAll,
  );
  const pts = useMemo(() => pointsFrom(ptsAll, fromYear), [ptsAll, fromYear]);
  const savePts = useMemo(() => pointsFrom(savePtsAll, fromYear), [savePtsAll, fromYear]);
  const historyPts = useMemo(() => pointsFrom(history.points, fromYear), [history.points, fromYear]);
  const creditPts = useMemo(() => pointsFrom(creditPtsAll, fromYear), [creditPtsAll, fromYear]);
  const cardsPts = useMemo(
    () => pointsFrom(creditSeriesPoints(creditRows, "credit-cards"), fromYear),
    [creditRows, fromYear],
  );
  const otherPts = useMemo(
    () => pointsFrom(creditSeriesPoints(creditRows, "other"), fromYear),
    [creditRows, fromYear],
  );

  const latestTotal = useMemo(() => latestObs(rhdiRows ?? []), [rhdiRows]);
  const latestHead = useMemo(() => latestObs(headRows ?? []), [headRows]);
  const latestSave = useMemo(() => latestObs(saveRows ?? []), [saveRows]);
  const saveSince = sincePoints(saveRows ?? [], PRE_PANDEMIC_Q4);
  const activeSince = sincePct(
    (measure === "per-head" ? headRows : rhdiRows) ?? [],
    PRE_PANDEMIC_Q4,
  );
  const trough = useMemo(
    () => troughSince((measure === "per-head" ? headRows : rhdiRows) ?? [], PRE_PANDEMIC_Q4),
    [measure, headRows, rhdiRows],
  );
  const troughPct = trough
    ? sincePct((measure === "per-head" ? headRows : rhdiRows) ?? [], trough.period)
    : null;

  const dataSeriesOptions = useMemo(() => householdDataSeriesOptions(pack), [pack]);
  const activeDataSeries =
    dataSeriesOptions.find((o) => o.value === dataSeries)?.value ??
    dataSeriesOptions[0]?.value ??
    "";

  const label = measure === "per-head" ? "Income per person" : "Total household income";
  const unit =
    measure === "per-head"
      ? `£ per person a quarter – ${REF_YEAR} prices`
      : `£ a quarter – ${REF_YEAR} prices`;
  const sourceLine = measure === "per-head" ? ECONOMY_SOURCE.rhdiPerHead : ECONOMY_SOURCE.rhdi;
  const fmt = measure === "per-head" ? fmtPerHead : fmtRhdiM;
  const indicatorId =
    measure === "per-head"
      ? "real-household-disposable-income-per-head"
      : "real-household-disposable-income";

  const priceBase = useMemo(() => spendPriceBase(catRows), [catRows]);
  const calendarSpan = useMemo(() => spendCalendarSpan(history.points), [history.points]);
  // Cost strip follows the Households and Group menus.
  const groupWeek =
    fifth === "all"
      ? spendPeriod
        ? (spendGroupAt(catRows, spendPeriod, activeCategory)?.value ?? null)
        : null
      : (fifthSpend?.parts.find((p) => p.id === activeCategory)?.v ?? null);
  const groupShare = incomeShareHit(incRows, activeCategory, fifth);
  const medianWealth = wasPercentile(wealthRows, "median");
  const p25Wealth = wasPercentile(wealthRows, "p25");
  const p75Wealth = wasPercentile(wealthRows, "p75");
  const anyFormal = wasAnyFormal(wealthRows);
  const highBand = wasHighBandShare(wealthRows);
  const latestCreditTotal = latestCredit(creditRows, "total");
  const latestCards = latestCredit(creditRows, "credit-cards");
  const latestOther = latestCredit(creditRows, "other");

  const figures: ExplorerFigure[] = useMemo(() => {
    if (view === "saving") {
      const note = latestSave
        ? `${labelQuarter(latestSave.period_start)}${
            latestSave.observation_status === "provisional" ? " – provisional" : ""
          }`
        : "Not loaded";
      const saveQoq = qoqPoints(saveRows ?? []);
      return [
        {
          label: "Saving ratio – latest",
          value: latestSave?.value != null ? fmtRatio(latestSave.value) : "—",
          note,
        },
        {
          label: `Since ${PRE_PANDEMIC_LABEL}`,
          value: saveSince != null ? fmtPoints(saveSince) : "—",
          note: latestSave ? `To ${labelQuarter(latestSave.period_start)}` : "Not loaded",
        },
        {
          label: "On the quarter before",
          value: saveQoq != null ? fmtPoints(saveQoq) : "—",
          note: "Change in the ratio, in percentage points — not a typical buffer",
        },
      ];
    }
    if (view === "cost") {
      const when = spendPeriod ? labelSpendPeriod(spendPeriod) : "Not loaded";
      if (costMeasure === "share") {
        const shareWhen = shareSlice ? labelSpendPeriod(shareSlice.periodStart) : "Not loaded";
        const low = shareSlice?.ranks.find((r) => r.id === "lowest");
        const high = shareSlice?.ranks.find((r) => r.id === "highest");
        const name = shareSlice?.label ?? history.label;
        return [
          {
            label: `${name} – all households`,
            value: shareSlice?.all != null ? fmtShare1(shareSlice.all) : "—",
            note: `Share of spending – ${lcFirst(shareWhen)}`,
          },
          {
            label: `${name} – lowest-income fifth`,
            value: low ? fmtShare1(low.v) : "—",
            note: `Share of spending – ${lcFirst(shareWhen)}`,
          },
          {
            label: `${name} – highest-income fifth`,
            value: high ? fmtShare1(high.v) : "—",
            note: `Share of spending – ${lcFirst(shareWhen)}`,
          },
        ];
      }
      const who = quintileLabel(fifth);
      const fifthWhen =
        fifth === "all" ? when : fifthSpend ? labelSpendPeriod(fifthSpend.periodStart) : "Not loaded";
      const weekTotal = fifth === "all" ? spendAll : (fifthSpend?.total ?? null);
      return [
        {
          label: `${who} – a week`,
          value: weekTotal != null ? fmtWeekGbp(weekTotal) : "—",
          note: fifthWhen,
        },
        {
          label: `${history.label} – a week`,
          value: groupWeek != null ? fmtWeekGbp(groupWeek) : "—",
          note: `${who} – ${lcFirst(fifthWhen)}`,
        },
        {
          label: `${history.label} – share of spending`,
          value: groupShare != null ? fmtShare1(groupShare) : "—",
          note: `${who} – ${lcFirst(fifthWhen)}`,
        },
      ];
    }
    if (view === "ledger") {
      const ledgerWhen = spendPeriod ? lcFirst(labelSpendPeriod(spendPeriod)) : "latest available year";
      const low = quintileTotals?.ranks.find((r) => r.id === "lowest");
      const high = quintileTotals?.ranks.find((r) => r.id === "highest");
      return [
        {
          label: "Lowest-income fifth – a week",
          value: low ? fmtWeekGbp(low.v) : "—",
          note: `Group average – ${ledgerWhen}`,
        },
        {
          label: "Highest-income fifth – a week",
          value: high ? fmtWeekGbp(high.v) : "—",
          note: `Group average – ${ledgerWhen}`,
        },
        {
          label: "All households – a week",
          value: quintileTotals?.all != null ? fmtWeekGbp(quintileTotals.all) : "—",
          note: "Not a household budget",
        },
      ];
    }
    if (view === "buffer") {
      return [
        {
          label: "Median net financial wealth",
          value: medianWealth != null ? fmtWealthGbp(medianWealth) : "—",
          note: `${WAS_ROUND8_LABEL} – accreditation suspended`,
        },
        {
          label: "Lower to upper quarter",
          value:
            p25Wealth != null && p75Wealth != null
              ? `${fmtWealthGbp(p25Wealth)} – ${fmtWealthGbp(p75Wealth)}`
              : "—",
          note: `All households – Great Britain – ${WAS_ROUND8_LABEL}`,
        },
        {
          label: "Any formal financial assets",
          value: anyFormal != null ? pct(anyFormal, 0) : "—",
          note:
            highBand != null
              ? `${pct(highBand, 0)} have £100,000 or more – ${WAS_ROUND8_LABEL}`
              : `Share of households – ${WAS_ROUND8_LABEL}`,
        },
      ];
    }
    if (view === "debt") {
      return [
        {
          label: "Total outstanding",
          value: latestCreditTotal?.value != null ? fmtCreditM(latestCreditTotal.value) : "—",
          note: latestCreditTotal
            ? `${labelMonth(latestCreditTotal.period_start)}${
                latestCreditTotal.observation_status === "provisional" ? " – provisional" : ""
              }`
            : "Not loaded",
        },
        {
          label: "Credit cards",
          value: latestCards?.value != null ? fmtCreditM(latestCards.value) : "—",
          note: latestCards
            ? `Outstanding – ${labelMonth(latestCards.period_start)}${prov(latestCards)}`
            : "Not loaded",
        },
        {
          label: "Other consumer credit",
          value: latestOther?.value != null ? fmtCreditM(latestOther.value) : "—",
          note: latestOther
            ? `Excludes student loans – ${labelMonth(latestOther.period_start)}${prov(latestOther)}`
            : "Not loaded",
        },
      ];
    }
    if (view === "data") {
      return [
        {
          label: "Spending rows",
          value: (() => {
            const n = finiteObs(catRows).length + finiteObs(incRows).length;
            return n ? String(n) : "—";
          })(),
          note: "Family spending tables",
        },
        {
          label: "Wealth rows",
          value: finiteObs(wealthRows).length ? String(finiteObs(wealthRows).length) : "—",
          note: "Financial wealth survey",
        },
        {
          label: "Credit rows",
          value: finiteObs(creditRows).length ? String(finiteObs(creditRows).length) : "—",
          note: "Monthly stocks",
        },
      ];
    }
    const latest = measure === "per-head" ? latestHead : latestTotal;
    const troughNote =
      trough && trough.period !== PRE_PANDEMIC_Q4
        ? `Lowest since ${PRE_PANDEMIC_LABEL}: ${labelQuarter(trough.period)}`
        : `${PRE_PANDEMIC_LABEL} is the documented base`;
    return [
      {
        label: measure === "per-head" ? "Per person – a quarter" : "All households – a quarter",
        value: latest?.value != null ? fmt(latest.value) : "—",
        note: latest
          ? `${labelQuarter(latest.period_start)}${
              latest.observation_status === "provisional" ? " – provisional" : ""
            }`
          : "Not loaded",
      },
      {
        label: `Since ${PRE_PANDEMIC_LABEL}`,
        value: activeSince != null ? fmtPct1(activeSince) : "—",
        note: latest ? `To ${labelQuarter(latest.period_start)}` : "Not loaded",
      },
      {
        label: "Since the low point",
        value: troughPct != null ? fmtPct1(troughPct) : "—",
        note: troughNote,
      },
    ];
  }, [
    view,
    measure,
    costMeasure,
    latestTotal,
    latestHead,
    latestSave,
    saveSince,
    activeSince,
    trough,
    troughPct,
    saveRows,
    fmt,
    spendAll,
    spendPeriod,
    fifth,
    fifthSpend,
    shareSlice,
    history.label,
    groupWeek,
    groupShare,
    quintileTotals,
    medianWealth,
    p25Wealth,
    p75Wealth,
    anyFormal,
    highBand,
    latestCreditTotal,
    latestCards,
    latestOther,
    catRows,
    incRows,
    wealthRows,
    creditRows,
  ]);

  let foot: React.ReactNode;
  let body: React.ReactNode;

  if (view === "data") {
    const dataSource = dataSourceLine(activeDataSeries);
    foot = (
      <FigureRecord terms={["disposable-income", "rhdi", "saving-ratio", "lcf", "net-financial-wealth", "consumer-credit"]}
        source={economySource(dataSource, "United Kingdom", economyPeriod("annual"))}
        definition="The published figures behind this domain, latest first."
        method={dataMethod(activeDataSeries)}
      />
    );
    body = <HouseholdData pack={pack} seriesId={activeDataSeries} />;
  } else if (view === "saving") {
    foot = (
      <FigureRecord terms={["saving-ratio"]}
        source={economySource(
          ECONOMY_SOURCE.householdSavingRatio,
          "United Kingdom",
          economyPeriod(
            "quarterly",
            savePts.length ? fmtT(savePts[savePts.length - 1]!.t, "quarterly") : null,
          ),
        )}
        definition="The share of household-sector resources left after spending, in the national accounts — a leftover, not what a typical household has in the bank."
        method={[
          "Seasonally adjusted. This is not Britain's financial buffer and not a survey of rainy-day savings.",
          "The 2020 spike is the lockdown leftover in these accounts. It does not mean every household saved more.",
          "The latest quarter is provisional (dotted).",
        ]}
      />
    );
    body = !savePts.length ? (
      <EmptyStage label="Not available">
        The household saving ratio is not loaded from the Exchange API right now.
      </EmptyStage>
    ) : (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            Household saving ratio – {fmtT(savePts[0]!.t, "quarterly")}–
            {fmtT(savePts[savePts.length - 1]!.t, "quarterly")} – % of resources
          </h3>
          <TimeChart
            key={`household-saving-${fromYear}`}
            label="Household saving ratio"
            series={[
              {
                id: "household-saving-ratio",
                label: "Saving ratio",
                points: savePts,
              },
            ]}
            cadence="quarterly"
            kind="line"
            zero={false}
            showTable={false}
            format={fmtRatio}
          />
        </section>
      </div>
    );
  } else if (view === "cost") {
    const when = spendPeriod ? labelSpendPeriod(spendPeriod) : "";
    foot = (
      <FigureRecord terms={["lcf", "income-fifths"]}
        source={economySource(
          costMeasure === "share"
            ? ECONOMY_SOURCE.familySpendingByIncome
            : ECONOMY_SOURCE.familySpendingByCategory,
          "United Kingdom",
          economyPeriod("annual", when || null),
        )}
        definition="How private households spent, on average, across published spending groups — not the consumer-price basket, and not a typical household's shop."
        method={[
          `Living Costs and Food Survey, Family spending, ${lcFirst(when)}. Housing (net), fuel and power excludes mortgage interest and Council Tax; those sit in other expenditure items.`,
          `Shares by income group use the published two-adult ranking. No extras basket is built here.${priceBase ? ` Pounds a week are in ${priceBase}.` : ""}`,
          `The shelf shows each spending group with what a week of it costs and its share of the week, largest first; the drawings name the group and never measure anything. The Households menu switches the price tags to an income fifth, same year. The change since the first published year is shown for all households only, the only group with a long run${priceBase ? `, in ${priceBase}` : ""}.`,
          ...(calendarSpan
            ? [
                `The long run counts years to March, except ${span(calendarSpan[0], calendarSpan[1])}, which the survey published as calendar years.`,
              ]
            : []),
        ]}
      />
    );
    const costEmpty =
      costMeasure === "share" ? !shareSlice : !spendRanks.length && !historyPts.length;
    body = costEmpty ? (
      <EmptyStage label="Not available">
        Family spending figures are not loaded from the Exchange API right now.
      </EmptyStage>
    ) : (
      <div className={s.stack}>
        {costMeasure === "weekly" && spendRanks.length ? (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Spending by group – {quintileLabel(fifth)} – {when} – £ a week
            </h3>
            {(() => {
              const parts = fifth === "all" ? spendRanks : (fifthSpend?.parts ?? []);
              const total = fifth === "all" ? spendAll : (fifthSpend?.total ?? null);
              let since: string | null = null;
              const items = parts.map((p) => {
                const pts = spendHistory(catRows, p.id).points;
                const first = pts[0];
                const last = pts.at(-1);
                if (fifth === "all" && first && !since) since = labelSpendT(first.t);
                // The long run is published for all households only; a single fifth shows no change.
                const change = fifth === "all" && first && last && last !== first ? last.v - first.v : null;
                return { id: p.id, label: p.label, v: p.v, change };
              });
              return (
                <HouseholdShelf
                  key={`cost-shelf-${fifth}`}
                  label={`Weekly spending by group, ${quintileLabel(fifth)}, ${when}`}
                  items={items}
                  total={total}
                  since={since}
                />
              );
            })()}
          </section>
        ) : null}
        {costMeasure === "share" && shareSlice ? (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              {shareSlice.label} as a share of spending – income{" "}
              <Term slug="income-fifths">fifths</Term> – {labelSpendPeriod(shareSlice.periodStart)} – %
            </h3>
            <RankBars
              key={`cost-share-${activeCategory}`}
              label={`${shareSlice.label} share of spending`}
              rows={shareSlice.ranks}
              reference={
                shareSlice.all != null ? { label: "All households", v: shareSlice.all } : undefined
              }
              format={fmtShare1}
            />
          </section>
        ) : null}
        {costMeasure === "weekly" && historyPts.length ? (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              {history.label} – {labelSpendT(historyPts[0]!.t)} to{" "}
              {lcFirst(labelSpendT(historyPts[historyPts.length - 1]!.t))}{" "}
              – £ a week{priceBase ? ` – ${priceBase}` : ""}
            </h3>
            <TimeChart
              key={`cost-history-${activeCategory}-${fromYear}`}
              label={history.label}
              series={[{ id: activeCategory, label: history.label, points: historyPts }]}
              cadence="annual"
              kind="line"
              zero={false}
              showTable={false}
              format={fmtWeekGbp}
              periodLabel={labelSpendT}
            />
          </section>
        ) : null}
      </div>
    );
  } else if (view === "ledger") {
    foot = (
      <FigureRecord terms={["lcf", "income-fifths", "disposable-income", "saving-ratio"]}
        source={economySource(
          ledgerSourceLine("quintile", Boolean(burdenSlice)),
          "United Kingdom",
          economyPeriod("annual", spendPeriod ? labelSpendPeriod(spendPeriod) : null),
        )}
        definition="Average weekly spending from the Living Costs and Food Survey, split into its published groups, which add up to total spending. Taxes beside it come from a different survey and do not add to it — this is not a household budget."
        method={[
          `Spending is ${spendPeriod ? lcFirst(labelSpendPeriod(spendPeriod)) : "the latest available year"}, private households, two-adult ranking.${burdenSlice ? ` Taxes are Effects of taxes and benefits, ${lcFirst(burdenSlice.periodLabel)}.` : ""} Different years, different groups, different pounds.`,
          "Do not add these figures to household disposable income or to the national saving ratio. They are adjacent statistics, not one ledger.",
          "Each receipt is one income fifth (and all households). Every line is as tall as the pounds it records, on one scale shared by all six, so a longer receipt means more spent a week. The Income group menu marks one receipt.",
        ]}
      />
    );
    const whole =
      ledgerMeasure === "quintile"
        ? fifthSpend
          ? { parts: fifthSpend.parts, total: fifthSpend.total, who: quintileLabel(fifth), period: labelSpendPeriod(fifthSpend.periodStart) }
          : null
        : spendRanks.length
          ? {
              parts: spendRanks,
              total: spendAll,
              who: "All households",
              period: spendPeriod ? labelSpendPeriod(spendPeriod) : "",
            }
          : null;
    body = !whole ? (
      <EmptyStage label="Not available">
        Family spending figures are not loaded from the Exchange API right now.
      </EmptyStage>
    ) : (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            A week&apos;s spending by income fifth – printed to scale – {whole.period} – £ a week
          </h3>
          <ReceiptRolls
            period={whole.period}
            selected={fifth}
            order={(spendPartsForBand(incRows, "all")?.parts ?? whole.parts).map((p) => p.id)}
            rolls={["lowest", "2nd", "3rd", "4th", "highest", "all"].flatMap((band) => {
              const b = spendPartsForBand(incRows, band);
              return b ? [{ id: band, label: quintileLabel(band), parts: b.parts, total: b.total }] : [];
            })}
          />
        </section>
        {burdenSlice ? (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              All taxes as a share of gross income – {burdenSlice.periodLabel} – %
            </h3>
            <RankBars
              key="ledger-etb"
              label="Taxes as a share of gross income"
              rows={burdenSlice.ranks}
              reference={
                burdenSlice.all != null ? { label: "All households", v: burdenSlice.all } : undefined
              }
              format={fmtBurdenShare}
            />
          </section>
        ) : null}
      </div>
    );
  } else if (view === "buffer") {
    foot = (
      <FigureRecord terms={["net-financial-wealth", "was", "saving-ratio"]}
        source={economySource(
          ECONOMY_SOURCE.householdFinancialWealth,
          "Great Britain",
          WAS_ROUND8_LABEL,
        )}
        definition="How net financial wealth — savings, investments and financial debts, not homes — is spread across households in Great Britain."
        method={[
          "Wealth and Assets Survey, April 2020 to March 2022. Accreditation for this round is suspended. Figures are pounds of the day, Great Britain, not the United Kingdom.",
          "This is not the national saving ratio. Property wealth lives on Housing. Do not add the two.",
          "The columns run from households whose financial debts outweigh their savings by more than £5,000 on the left to those with £100,000 or more on the right, each the published share of all households. Shares are rounded as published and may not add to exactly 100.",
        ]}
      />
    );
    body = !bandRanks.length && !decileRanks.length ? (
      <EmptyStage label="Not available">
        Household financial wealth is not loaded from the Exchange API right now.
      </EmptyStage>
    ) : (
      <div className={s.stack}>
        {bandRanks.length ? (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Households by net financial wealth – from most in debt to most saved – Great Britain – {WAS_ROUND8_LABEL} – % of households
            </h3>
            <LabelledColumns
              label={`Share of households in each band of net financial wealth, Great Britain, ${WAS_ROUND8_LABEL}`}
              columns={bandRanks.map((b) => ({ id: b.id, label: WEALTH_BAND_SHORT[b.id] ?? b.label, head: b.label, v: b.v }))}
              format={(v) => pct(v, 0)}
              readoutLabel="Share of households"
              height={200}
            />
          </section>
        ) : null}
        {decileRanks.length ? (
          <section className={s.panel}>
            <h3 className={t.stageTitle}>
              Median net financial wealth by income tenth – Great Britain – {WAS_ROUND8_LABEL} – £
            </h3>
            <RankBars
              key="buffer-deciles"
              label="Median net financial wealth by income tenth"
              rows={decileRanks}
              format={fmtWealthGbp}
            />
          </section>
        ) : null}
      </div>
    );
  } else if (view === "debt") {
    const through = creditPts.length ? fmtT(creditPts[creditPts.length - 1]!.t, "monthly") : null;
    foot = (
      <FigureRecord terms={["consumer-credit"]}
        source={economySource(
          ECONOMY_SOURCE.consumerCredit,
          "United Kingdom",
          economyPeriod("monthly", through),
        )}
        definition="What lenders report as outstanding consumer credit in the United Kingdom — a stock of lending, not what a household is paying back."
        method={[
          "Seasonally adjusted, excluding student loans. Credit cards plus other equals the total in this series. The latest month is provisional (dotted).",
          "This is not the Housing mortgage book, and a quoted two-year fixed mortgage rate is not a repayment burden.",
        ]}
      />
    );
    const lines =
      creditMeasure === "all"
        ? [
            { id: "total", label: CREDIT_SERIES_LABEL.total, points: creditPts },
            { id: "credit-cards", label: CREDIT_SERIES_LABEL["credit-cards"], points: cardsPts },
            { id: "other", label: CREDIT_SERIES_LABEL.other, points: otherPts },
          ].filter((sr) => sr.points.length)
        : [{ id: creditMeasure, label: CREDIT_SERIES_LABEL[creditMeasure], points: creditPts }];
    body = !lines.some((sr) => sr.points.length) ? (
      <EmptyStage label="Not available">
        Consumer credit outstanding is not loaded from the Exchange API right now.
      </EmptyStage>
    ) : (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            Consumer credit outstanding – United Kingdom – {fmtT(lines[0]!.points[0]!.t, "monthly")}–
            {fmtT(lines[0]!.points[lines[0]!.points.length - 1]!.t, "monthly")} – £
          </h3>
          <TimeChart
            key={`credit-${creditMeasure}-${fromYear}`}
            label="Consumer credit outstanding"
            series={lines}
            cadence="monthly"
            kind="line"
            zero={false}
            showTable={false}
            format={fmtCreditM}
            periodLabel={(tt) => fmtT(tt, "monthly")}
          />
        </section>
      </div>
    );
  } else {
    foot = (
      <FigureRecord terms={["disposable-income", "rhdi"]}
        source={economySource(
          sourceLine,
          "United Kingdom",
          economyPeriod(
            "quarterly",
            pts.length ? fmtT(pts[pts.length - 1]!.t, "quarterly") : null,
          ),
        )}
        definition={
          measure === "per-head"
            ? "Real household disposable income divided by population — a mean per person, not what a typical household receives."
            : "Real household disposable income for the household sector as a whole — not the median household, and not take-home pay."
        }
        method={[
          `Chained-volume measures in ${REF_YEAR} prices, seasonally adjusted, United Kingdom.`,
          "Households here means the national-accounts household sector, not charities. Per person is a companion mean; the Office for National Statistics title for that series does not print the sector code.",
          `Figures are income received in one quarter. Change is measured from ${PRE_PANDEMIC_LABEL}. The low-point figure is the lowest quarter on or after that date in this series — not a typical household's worst year.`,
          "The latest quarter is provisional (dotted) until the next accounts round.",
        ]}
      />
    );
    body = !pts.length ? (
      <EmptyStage label="Not available">
        This household income series is not loaded from the Exchange API right now.
      </EmptyStage>
    ) : (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            {label} – {fmtT(pts[0]!.t, "quarterly")}–{fmtT(pts[pts.length - 1]!.t, "quarterly")} –{" "}
            {unit}
          </h3>
          <TimeChart
            key={`household-${measure}-${fromYear}`}
            label={label}
            series={[{ id: indicatorId, label, points: pts }]}
            cadence="quarterly"
            kind="line"
            zero={false}
            showTable={false}
            format={fmt}
          />
        </section>
      </div>
    );
  }

  const showFrom =
    (view === "better-off" || view === "saving" || view === "cost" || view === "debt") &&
    fromOpts.length &&
    (view !== "cost" || costMeasure === "weekly");
  const showCategory =
    view === "cost" && categoryChoices.length && (costMeasure === "weekly" || costMeasure === "share");

  return (
    <>
      <ExplorerHead views={VIEWS} view={view} onView={(id) => sync({ view: id })} />
      <FigureStrip figures={figures} />
      <ControlRow label="Household controls">
        {view === "better-off" ? (
          <MenuControl
            label="Measure"
            value={measure}
            options={MEASURE_OPTIONS}
            onChange={(id) => sync({ measure: id as HouseholdMeasure })}
          />
        ) : null}
        {view === "cost" ? (
          <MenuControl
            label="Measure"
            value={costMeasure}
            options={COST_MEASURE_OPTIONS}
            onChange={(id) => sync({ costMeasure: id as CostMeasure })}
          />
        ) : null}
        {view === "debt" ? (
          <MenuControl
            label="Measure"
            value={creditMeasure}
            options={CREDIT_MEASURE_OPTIONS}
            onChange={(id) => sync({ creditMeasure: id as CreditMeasure })}
          />
        ) : null}
        {showCategory ? (
          <MenuControl
            label="Group"
            value={activeCategory}
            options={categoryChoices}
            onChange={(id) => sync({ category: id })}
          />
        ) : null}
        {view === "cost" && costMeasure === "weekly" ? (
          <MenuControl
            label="Households"
            value={fifth}
            options={FIFTH_OPTIONS}
            onChange={(id) => sync({ fifth: id })}
          />
        ) : null}
        {view === "ledger" ? (
          <MenuControl
            label="Income group"
            value={fifth}
            options={FIFTH_OPTIONS}
            onChange={(id) => sync({ fifth: id })}
          />
        ) : null}
        {showFrom ? (
          <MenuControl
            label="From"
            value={String(fromYear)}
            options={fromOpts}
            onChange={(id) => sync({ start: id })}
          />
        ) : null}
        {view === "data" && dataSeriesOptions.length ? (
          <MenuControl
            label="Series"
            value={activeDataSeries}
            options={dataSeriesOptions}
            onChange={(id) => sync({ series: id })}
          />
        ) : null}
        <ResetButton
          onClick={() =>
            sync({
              measure: "total",
              costMeasure: "weekly",
              ledgerMeasure: "category",
              creditMeasure: "total",
              start: "",
              category: "",
              fifth: "all",
              series: "",
            })
          }
        />
      </ControlRow>
      <Stage
        title={viewLabel(view)}
        follow={
          <EconomyStageFollow
            domain="household"
            view={view}
            label={`Households – ${viewLabel(view)}`}
          />
        }
        foot={foot}
      >
        {body}
      </Stage>
    </>
  );
}

function ledgerSourceLine(measure: LedgerMeasure, showTax: boolean): string {
  const spend =
    measure === "quintile"
      ? ECONOMY_SOURCE.familySpendingByIncome
      : ECONOMY_SOURCE.familySpendingByCategory;
  return showTax ? `${spend} and Effects of taxes and benefits` : spend;
}

function dataMethod(seriesId: string): string[] {
  const together =
    "Each Series menu item is one published table. These publications sit beside each other — they are not added together.";
  if (seriesId === "family-spending-by-category" || seriesId === "family-spending-by-income") {
    return [
      together,
      "Family spending is a survey of how private households spent, not the consumer-price basket, and not a household budget.",
    ];
  }
  if (seriesId === "household-financial-wealth") {
    return [
      together,
      "Financial wealth is Great Britain, not the United Kingdom. Accreditation for April 2020 to March 2022 is suspended. This is not the national saving ratio.",
    ];
  }
  if (seriesId === "consumer-credit-outstanding") {
    return [
      together,
      "Outstanding consumer credit excludes student loans. It is a stock of lending, not a repayment, and not the Housing mortgage book.",
    ];
  }
  if (seriesId === "effects-of-taxes-and-benefits") {
    return [
      together,
      "Taxes and benefits are a different survey and year from family spending. Do not treat the two as one household ledger.",
    ];
  }
  return [
    together,
    "The latest income and credit periods are marked provisional where the publisher has not yet treated them as final.",
  ];
}

function dataSourceLine(seriesId: string): string {
  if (seriesId === "real-household-disposable-income-per-head") return ECONOMY_SOURCE.rhdiPerHead;
  if (seriesId === "household-saving-ratio") return ECONOMY_SOURCE.householdSavingRatio;
  if (seriesId === "family-spending-by-category") return ECONOMY_SOURCE.familySpendingByCategory;
  if (seriesId === "family-spending-by-income") return ECONOMY_SOURCE.familySpendingByIncome;
  if (seriesId === "household-financial-wealth") return ECONOMY_SOURCE.householdFinancialWealth;
  if (seriesId === "consumer-credit-outstanding") return ECONOMY_SOURCE.consumerCredit;
  if (seriesId === "effects-of-taxes-and-benefits") return ECONOMY_SOURCE.taxBurden;
  return ECONOMY_SOURCE.rhdi;
}

function etbNoteLabel(row: Observation): string {
  const n = parseNotes(row.notes);
  const band =
    n.band_label === "Bottom"
      ? "Lowest-income fifth"
      : n.band_label === "Top"
        ? "Highest-income fifth"
        : n.band_label || n.band || "";
  return [n.tax_label || n.tax || "", band].filter(Boolean).join(" – ");
}

function observationStatusLabel(row: Observation): string {
  if (parseNotes(row.notes).accreditation === "suspended") return "Accreditation suspended";
  if (row.observation_status === "provisional") return "Provisional";
  return "Final";
}

type DataTable = {
  id: string;
  title: string;
  pack: SeriesPack | null;
  fmt: (v: number, row: Observation) => string;
  period?: (row: Observation) => string;
  extra?: { header: string; value: (row: Observation) => string };
};

function householdDataTables(pack: HouseholdPack): DataTable[] {
  const catObs = pack.familySpendingByCategory?.observations ?? EMPTY_OBS;
  const incObs = finiteObs(pack.familySpendingByIncome?.observations ?? EMPTY_OBS);
  const priceBase = spendPriceBase(catObs);
  const incLatest = incObs.reduce<string>((a, r) => (r.period_start > a ? r.period_start : a), "");
  const incWhen = incLatest ? labelSpendPeriod(incLatest) : "";
  return [
    {
      id: "real-household-disposable-income",
      title: `Total household income – £ a quarter – ${REF_YEAR} prices – seasonally adjusted`,
      pack: pack.rhdi,
      fmt: fmtRhdiM,
    },
    {
      id: "real-household-disposable-income-per-head",
      title: `Income per person – £ a quarter – ${REF_YEAR} prices – seasonally adjusted`,
      pack: pack.rhdiPerHead,
      fmt: fmtPerHead,
    },
    {
      id: "household-saving-ratio",
      title: "Household saving ratio – % of household resources – seasonally adjusted",
      pack: pack.savingRatio,
      fmt: fmtRatio,
    },
    {
      id: "family-spending-by-category",
      title: `Family spending by group – £ a week${priceBase ? ` – ${priceBase}` : ""}`,
      pack: pack.familySpendingByCategory,
      fmt: fmtWeekGbp,
      period: (r) => labelSpendPeriod(r.period_start),
      extra: { header: "Group", value: spendNoteLabel },
    },
    {
      id: "family-spending-by-income",
      title: `Family spending by income group${incWhen ? ` – ${lcFirst(incWhen)}` : ""}`,
      pack: pack.familySpendingByIncome,
      fmt: (v, r) => {
        const m = parseNotes(r.notes).measure;
        return m === "share_pct" || m === "share_of_total_expenditure" ? fmtShare1(v) : fmtWeekGbp(v);
      },
      period: (r) => labelSpendPeriod(r.period_start),
      extra: { header: "Detail", value: spendNoteLabel },
    },
    {
      id: "effects-of-taxes-and-benefits",
      title: "Taxes as a share of income – adjacent, not a household budget",
      pack: pack.taxBenefits,
      fmt: fmtBurdenShare,
      period: (r) => labelSpendPeriod(r.period_start),
      extra: { header: "Detail", value: etbNoteLabel },
    },
    {
      id: "household-financial-wealth",
      title: "Household financial wealth – Great Britain – accreditation suspended on April 2020 to March 2022",
      pack: pack.householdFinancialWealth,
      fmt: (v, r) => {
        const n = parseNotes(r.notes);
        if (n.table === "5.12") return gbp(v, 0, "bn");
        if (n.table === "5.1" || n.table === "5.11" || n.series === "coverage") return pct(v, 0);
        return fmtWealthGbp(v);
      },
      period: (r) => `${labelMonth(r.period_start)} to ${labelMonth(r.period_end)}`,
      extra: { header: "Detail", value: wealthNoteLabel },
    },
    {
      id: "consumer-credit-outstanding",
      title: "Consumer credit outstanding excluding student loans – £ – seasonally adjusted",
      pack: pack.consumerCredit,
      fmt: fmtCreditM,
      period: (r) => labelMonth(r.period_start),
      extra: { header: "Series", value: creditNoteLabel },
    },
  ];
}

function householdDataSeriesOptions(pack: HouseholdPack): PrintOption<string>[] {
  return householdDataTables(pack)
    .filter((tbl) => finiteObs(tbl.pack?.observations ?? []).length > 0)
    .map((tbl) => ({ value: tbl.id, label: tbl.title.split(" – ")[0] ?? tbl.title }));
}

function HouseholdData({ pack, seriesId }: { pack: HouseholdPack; seriesId: string }) {
  const tables = householdDataTables(pack);
  const tbl =
    tables.find((x) => x.id === seriesId) ??
    tables.find((x) => finiteObs(x.pack?.observations ?? []).length > 0);
  if (!tbl) {
    return (
      <EmptyStage label="In preparation">
        Household series are not loaded yet. No estimated figures.
      </EmptyStage>
    );
  }
  const rows = finiteObs(tbl.pack?.observations ?? []).slice().reverse();
  if (!rows.length) {
    return (
      <EmptyStage label="Not available">This series is not available right now.</EmptyStage>
    );
  }
  const isQuarter =
    tbl.id.startsWith("real-household") || tbl.id === "household-saving-ratio";
  return (
    <div className={s.stack}>
      <div className={t.tableGroup}>
        <p className={t.stageTitle}>{tbl.title}</p>
        <div className={t.tableWrap}>
          <table className={t.table}>
            <thead>
              <tr>
                <th scope="col">Period</th>
                {tbl.extra ? <th scope="col">{tbl.extra.header}</th> : null}
                <th scope="col">Value</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${tbl.id}-${r.period_start}-${r.notes ?? ""}`}>
                  <td>
                    {tbl.period
                      ? tbl.period(r)
                      : isQuarter
                        ? labelQuarter(r.period_start)
                        : labelMonth(r.period_start)}
                  </td>
                  {tbl.extra ? <td>{tbl.extra.value(r)}</td> : null}
                  <td>{tbl.fmt(r.value as number, r)}</td>
                  <td>{observationStatusLabel(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
