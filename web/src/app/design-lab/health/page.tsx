import { BrandRoot } from "@/brand/BrandRoot";
import { HealthLab } from "./HealthLab";
import { loadHealthLab } from "./data";

export const metadata = { title: "Health · British Exchange design lab" };
export const dynamic = "force-dynamic";

/** Server-load the live series (Exchange API → Supabase); the lab never mocks a figure. */
export default async function Page() {
  const data = await loadHealthLab();
  return (
    <BrandRoot>
      <HealthLab data={data} />
    </BrandRoot>
  );
}
