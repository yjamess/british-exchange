import { NextRequest, NextResponse } from "next/server";
import { resolvePeopleDomain } from "@/brand/people/domain-sources";
import { loadPeople } from "@/brand/people/load";
import { packTree } from "@/lib/wire";

export const dynamic = "force-dynamic";

/** One People domain's packs on the wire (`packTree`); `useDomainData` unpacks. Used by rail hops. */
export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("domain") ?? undefined;
  const domain = resolvePeopleDomain(raw);
  if (raw !== undefined && raw !== domain) return NextResponse.json({ error: "Unknown domain" }, { status: 400 });
  try {
    const data = await loadPeople(domain);
    return NextResponse.json(packTree(data), { headers: { "Cache-Control": "private, max-age=60" } });
  } catch {
    return NextResponse.json({ error: "People data is unavailable. Please try again later." }, { status: 503 });
  }
}
