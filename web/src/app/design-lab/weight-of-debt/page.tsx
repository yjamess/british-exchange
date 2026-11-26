import type { Metadata } from "next";
import { BrandRoot } from "@/brand/BrandRoot";
import { fetchObservations } from "@/lib/api";
import { WeightOfDebtLab, type CreditYear } from "./WeightOfDebtLab";

export const metadata: Metadata = {
  title: "Weight of debt – Design lab",
  description:
    "Lab: Household › The Weight of Debt as a weighing scale — consumer credit counted out in £2bn squares, by year. Not production.",
};

const ID = "consumer-credit-outstanding";
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** One reading per year: December, or the latest month for the current year. Cloud only. */
async function loadYears(): Promise<{ years: CreditYear[]; release: string } | null> {
  try {
    const { observations } = await fetchObservations(ID, { limit: "10000" });
    const by = new Map<string, { cards?: number; other?: number; total?: number; provisional: boolean }>();
    let release = "";
    for (const r of observations) {
      if (r.value == null || !Number.isFinite(r.value)) continue;
      const series = r.dimensions?.series;
      const key = r.period_start.slice(0, 7);
      const row = by.get(key) ?? { provisional: false };
      if (series === "credit-cards") row.cards = r.value;
      else if (series === "other") row.other = r.value;
      else if (series === "total") row.total = r.value;
      else continue;
      if (r.observation_status === "provisional") row.provisional = true;
      by.set(key, row);
      if (r.source_version) release = r.source_version;
    }
    const months = [...by.keys()]
      .filter((k) => {
        const m = by.get(k)!;
        return m.cards != null && m.other != null && m.total != null;
      })
      .sort();
    const lastByYear = new Map<number, string>();
    for (const k of months) lastByYear.set(Number(k.slice(0, 4)), k);
    const years: CreditYear[] = [...lastByYear.entries()]
      .filter(([, k]) => k.endsWith("-12") || k === months.at(-1))
      .map(([year, k]) => {
        const m = by.get(k)!;
        return {
          year,
          month: MONTHS[Number(k.slice(5, 7)) - 1]!,
          cards: m.cards!,
          other: m.other!,
          total: m.total!,
          provisional: m.provisional,
        };
      });
    return years.length ? { years, release } : null;
  } catch (err) {
    console.error("weight-of-debt lab: consumer credit failed to load", err);
    return null;
  }
}

export default async function Page() {
  const data = await loadYears();
  return (
    <BrandRoot>
      <WeightOfDebtLab years={data?.years ?? []} release={data?.release ?? ""} />
    </BrandRoot>
  );
}
