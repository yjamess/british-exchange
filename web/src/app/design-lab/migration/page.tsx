import { BrandRoot } from "@/brand/BrandRoot";
import { MigrationLab } from "./MigrationLab";
import { loadMigrationLab } from "./data";

export const metadata = { title: "Migration · British Exchange design lab" };
export const dynamic = "force-dynamic";

/** Server-load the live series (Exchange API → Supabase); the lab never mocks a figure. */
export default async function Page() {
  const data = await loadMigrationLab();
  return (
    <BrandRoot>
      <MigrationLab data={data} />
    </BrandRoot>
  );
}
