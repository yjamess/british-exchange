import { BrandRoot } from "@/brand/BrandRoot";
import { loadHousing } from "@/brand/housing/load";
import { loadRentAtlas } from "@/brand/housing/atlas/server";
import { HousingInspo } from "./HousingInspo";
import type { WeekCostRow } from "./Round3";

export const metadata = { title: "Housing inspiration · British Exchange design lab" };

/**
 * Round 3 › I: what a week costs in the latest CORE year, per English region.
 * Social / affordable = CORE mean weekly rent of new general-needs lets by housing associations.
 * Private = ONS PIPR average £/month, mean of the 12 months in the same financial year, × 12 / 52
 * (an Exchange conversion; all current tenancies, not new lets).
 */
async function weekCost(lettingRents: Awaited<ReturnType<typeof loadHousing>>["insecurity"]["lettingRents"]): Promise<{ fy: number | null; rows: WeekCostRow[] }> {
  const pick = (code: string, series: string) =>
    lettingRents.find((g) => g.code === code && g.series === series && g.stat === "mean")?.points ?? [];
  const regions = [...new Map(lettingRents.filter((g) => g.code.startsWith("E12")).map((g) => [g.code, g.name])).entries()];
  const fy = Math.max(...regions.flatMap(([code]) => pick(code, "sr-general-needs-prp").map((p) => p.t)));
  if (!Number.isFinite(fy)) return { fy: null, rows: [] };
  let atlas: Awaited<ReturnType<typeof loadRentAtlas>> | null = null;
  try {
    atlas = await loadRentAtlas("average-rent");
  } catch {
    atlas = null;
  }
  const months = Array.from({ length: 12 }, (_, i) => {
    const y = fy + (i >= 9 ? 1 : 0);
    const m = ((i + 3) % 12) + 1;
    return `${y}-${String(m).padStart(2, "0")}-01`;
  });
  const privateWeek = (code: string): number | null => {
    const area = atlas?.areas.find((a) => a.code === code);
    if (!atlas || !area) return null;
    const vals = months.map((m) => area.values[atlas!.months.indexOf(m)]).filter((v): v is number => v != null && Number.isFinite(v));
    return vals.length === 12 ? (vals.reduce((a, b) => a + b, 0) / 12) * (12 / 52) : null;
  };
  const at = (code: string, series: string) => pick(code, series).find((p) => p.t === fy)?.v ?? null;
  const rows = regions
    .map(([code, name]) => ({
      code,
      name,
      social: at(code, "sr-general-needs-prp"),
      affordable: at(code, "ar-general-needs-prp"),
      private: privateWeek(code),
    }))
    .sort((a, b) => (b.private ?? 0) - (a.private ?? 0));
  return { fy, rows };
}

export default async function Page() {
  const data = await loadHousing("all");
  const cost = await weekCost(data.insecurity.lettingRents);
  return (
    <BrandRoot>
      <HousingInspo lettings={data.insecurity.lettingsBreakdown} waiting={data.insecurity.waitingList} cost={cost} />
    </BrandRoot>
  );
}
