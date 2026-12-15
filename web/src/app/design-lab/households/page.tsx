import { BrandRoot } from "@/brand/BrandRoot";
import { HouseholdsLab } from "./HouseholdsLab";
import { loadHouseholdsLab } from "./data";

export const metadata = { title: "Households · British Exchange design lab" };
export const dynamic = "force-dynamic";

/** Server-load the live series (Exchange API → Supabase); the lab never mocks a figure. */
export default async function Page() {
  const data = await loadHouseholdsLab();
  return (
    <BrandRoot>
      <HouseholdsLab data={data} />
    </BrandRoot>
  );
}
