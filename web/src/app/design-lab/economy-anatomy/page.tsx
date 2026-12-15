import { BrandRoot } from "@/brand/BrandRoot";
import { EconomyAnatomy } from "./EconomyAnatomy";
import { loadAnatomy } from "./data";

export const metadata = { title: "Economy anatomy · British Exchange design lab" };
export const dynamic = "force-dynamic";

/** Server-load the live series (Exchange API → Supabase); the board never mocks a figure. */
export default async function Page() {
  const data = await loadAnatomy();
  return (
    <BrandRoot>
      <EconomyAnatomy data={data} />
    </BrandRoot>
  );
}
