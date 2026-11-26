import { loadRentAtlas } from "../../atlas/server";

/**
 * Renting › Regional change, from the PIPR rent atlas pack (Supabase Storage,
 * `housing.rent-atlas`). One month per year — the calendar month of the latest release —
 * so every year compares like with like. Local rents are loaded only to order the region rows.
 */
export type RentAreasPayload = {
  /** Calendar month used for every year, e.g. "September". */
  month: string;
  years: number[];
  /** English regions and the devolved nations: publisher's annual change (%), one value per year. */
  regions: { code: string; name: string; v: (number | null)[] }[];
  source: { publisher: string; url: string; release: string };
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const ENGLAND = "E92000001";
const ROW_CODES = ["E12", "W92", "S92", "N92"]; // English regions and the devolved nations

export async function loadRentAreas(): Promise<RentAreasPayload> {
  const [rent, change] = await Promise.all([loadRentAtlas("average-rent"), loadRentAtlas("annual-change")]);
  const uk = rent.areas.find((a) => a.level === "uk");
  // Latest month with a UK figure sets the calendar month for every year.
  let last = rent.months.length - 1;
  while (last > 0 && (uk?.values[last] == null)) last--;
  const mm = rent.months[last]!.slice(5, 7);
  const firstYear = Number(rent.months[0]!.slice(0, 4));
  const lastYear = Number(rent.months[last]!.slice(0, 4));
  const years: number[] = [];
  const idx: number[] = [];
  for (let y = firstYear; y <= lastYear; y++) {
    const i = rent.months.indexOf(`${y}-${mm}-01`);
    if (i >= 0) { years.push(y); idx.push(i); }
  }
  const pick = (values: (number | null)[]) => idx.map((i) => {
    const v = values[i];
    return v == null || !Number.isFinite(v) ? null : Math.round(v * 10) / 10;
  });
  const latestRent = new Map(rent.areas.map((a) => [a.code, a.values[last] ?? 0]));
  // England is the reference row on top; regions and nations follow by latest average rent.
  const england = change.areas.find((a) => a.code === ENGLAND);
  const regions = [
    ...(england ? [{ code: england.code, name: england.name, v: pick(england.values) }] : []),
    ...change.areas
      .filter((a) => (a.level === "region" || a.level === "nation") && ROW_CODES.some((p) => a.code.startsWith(p)))
      .map((a) => ({ code: a.code, name: a.name, v: pick(a.values) }))
      .sort((a, b) => (latestRent.get(b.code) ?? 0) - (latestRent.get(a.code) ?? 0)),
  ];
  return {
    month: MONTHS[Number(mm) - 1]!,
    years,
    regions,
    source: { publisher: rent.source.publisher, url: rent.source.url, release: rent.source.release },
  };
}
