import { BrandRoot } from "@/brand/BrandRoot";
import { EconomyLeads } from "./EconomyLeads";
import { loadLeads } from "./data";

export const metadata = { title: "Economy leads · British Exchange design lab" };
export const dynamic = "force-dynamic";

/** Server-load the live series (Exchange API → Supabase); the board never mocks a figure. */
export default async function Page() {
  const data = await loadLeads();
  return (
    <BrandRoot>
      <EconomyLeads data={data} />
    </BrandRoot>
  );
}
