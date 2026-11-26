import { BrandRoot } from "@/brand/BrandRoot";
import { fetchPackJson } from "@/lib/api";
import { EnergyInspo } from "./EnergyInspo";
import type { GbHalfHourlyPack } from "./halfHourly";
import { loadDecades, type DecadeRow } from "./machines";

export const metadata = { title: "Energy inspiration · British Exchange design lab" };

/**
 * Server-load the NESO half-hourly Storage pack so forms 02–04 never invent
 * figures and never read laptop `data/` — same cloud rule as sector explorers.
 */
export default async function Page() {
  let pack: GbHalfHourlyPack | null = null;
  let packError: string | null = null;
  try {
    pack = await fetchPackJson<GbHalfHourlyPack>("energy.gb-half-hourly");
  } catch (err) {
    packError = err instanceof Error ? err.message : String(err);
  }

  let decades: DecadeRow[] = [];
  try {
    decades = await loadDecades();
  } catch {
    decades = [];
  }

  return (
    <BrandRoot>
      <EnergyInspo pack={pack} packError={packError} decades={decades} />
    </BrandRoot>
  );
}
