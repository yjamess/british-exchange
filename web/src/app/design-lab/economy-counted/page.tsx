import { BrandRoot } from "@/brand/BrandRoot";
import { EconomyCounted } from "./EconomyCounted";
import { loadCounted } from "./data";

export const metadata = { title: "Economy counted · British Exchange design lab" };
export const dynamic = "force-dynamic";

/** Server-load the live series (Exchange API → Supabase); the board never mocks a figure. */
export default async function Page() {
  const data = await loadCounted();
  return (
    <BrandRoot>
      <EconomyCounted data={data} />
    </BrandRoot>
  );
}
