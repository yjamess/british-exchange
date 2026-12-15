import { BrandRoot } from "@/brand/BrandRoot";
import { PopulationEquationLab } from "./PopulationEquationLab";
import { loadEquation } from "./data";

export const metadata = { title: "Population Equation motion · British Exchange design lab" };
export const dynamic = "force-dynamic";

/** Server-load the live components (Exchange API → Supabase); the lab never mocks a figure. */
export default async function Page() {
  const data = await loadEquation();
  return (
    <BrandRoot>
      <PopulationEquationLab data={data} />
    </BrandRoot>
  );
}
