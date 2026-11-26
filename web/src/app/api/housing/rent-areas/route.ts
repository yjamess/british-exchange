import { NextResponse } from "next/server";
import { loadRentAreas } from "@/brand/housing/canvas/renting/areas.server";

/** Renting › Regional change: one month per year from the PIPR rent atlas pack. */
export async function GET() {
  try {
    const payload = await loadRentAreas();
    return NextResponse.json(payload, { headers: { "Cache-Control": "public, max-age=600" } });
  } catch (err) {
    console.error("[rent-areas] failed", err);
    return NextResponse.json({ error: "Private rents by area are not available right now." }, { status: 502 });
  }
}
