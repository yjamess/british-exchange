import type { Metadata } from "next";
import { BrandRoot } from "@/brand/BrandRoot";
import { KitLab } from "./KitLab";

export const metadata: Metadata = { title: "Component kit – Design lab" };

/** Lab: inventory of shared instruments across Housing, Energy and Economy. Mock data only. */
export default function KitPage() {
  return (
    <BrandRoot>
      <KitLab />
    </BrandRoot>
  );
}
