/**
 * People Domain 02 — LTIM helpers.
 * Nationality lives in notes (`nationality=…`); it is not a promoted API dimension yet.
 * Keep provisional points so the latest YE periods remain visible (dotted on TimeChart).
 */

import type { Observation } from "@/lib/api";
import { toT, type Pt } from "../data";
import { fmt } from "../data";

export type MigrationNationality = "all" | "british" | "eu_plus" | "non_eu_plus";

export const NATIONALITY_OPTIONS: { value: MigrationNationality; label: string }[] = [
  { value: "all", label: "All nationalities" },
  { value: "british", label: "British" },
  { value: "eu_plus", label: "EU+" },
  { value: "non_eu_plus", label: "Non-EU+" },
];

export function noteField(notes: string, key: string): string {
  const prefix = `${key}=`;
  for (const part of notes.split(";")) {
    const chunk = part.trim();
    if (chunk.toLowerCase().startsWith(prefix)) {
      return chunk.slice(prefix.length).trim();
    }
  }
  return "";
}

export function filterNationality(
  rows: Observation[],
  nationality: MigrationNationality,
): Observation[] {
  return rows.filter((r) => noteField(r.notes, "nationality") === nationality);
}

export function usableObs(rows: Observation[]): Observation[] {
  return rows.filter((r) => r.value != null && Number.isFinite(r.value));
}

/** Year-ending series: plot at period_end so YE Jun 2026 sits on mid-2026. */
export function yePoints(rows: Observation[]): Pt[] {
  return usableObs(rows)
    .map((r) => ({
      t: toT(r.period_end),
      v: r.value as number,
      provisional: r.observation_status === "provisional",
    }))
    .sort((a, b) => a.t - b.t);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Fractional year → "YE Jun 2026". */
export function yePeriodLabel(t: number): string {
  const y = Math.floor(t + 1e-6);
  const m = Math.round((t - y) * 12);
  return `YE ${MONTHS[m] ?? "?"} ${y}`;
}

export function latestRow(rows: Observation[]): Observation | null {
  const usable = usableObs(rows);
  if (!usable.length) return null;
  return usable.reduce((best, row) => (row.period_end > best.period_end ? row : best));
}

/** England and Wales as one place (TS012 / Census geography code). */
export const BIRTH_EW_CODE = "K04000001";

export function fmtPeople(v: number): string {
  return fmt.count(v);
}

export function fmtPeopleCompact(v: number): string {
  const abs = Math.abs(v);
  const sign = v < 0 ? "−" : "";
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(2)}m`;
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(0)}k`;
  return `${sign}${Math.round(abs).toLocaleString("en-GB")}`;
}

export function nationalityLabel(id: MigrationNationality): string {
  return NATIONALITY_OPTIONS.find((o) => o.value === id)?.label ?? id;
}

/** Table 2 lower/upper points for one flow + nationality (band on TimeChart). */
export function uncertaintyBand(
  rows: Observation[],
  nationality: MigrationNationality,
  flow: "immigration" | "emigration" | "net" = "net",
): { lo: Pt[]; hi: Pt[]; loLabel: string; hiLabel: string; label: string } | null {
  const scoped = rows.filter(
    (r) =>
      noteField(r.notes, "nationality") === nationality &&
      noteField(r.notes, "flow") === flow,
  );
  const lo = yePoints(scoped.filter((r) => noteField(r.notes, "bound") === "lower"));
  const hi = yePoints(scoped.filter((r) => noteField(r.notes, "bound") === "upper"));
  if (!lo.length || !hi.length) return null;
  return {
    lo,
    hi,
    loLabel: "Lower bound",
    hiLabel: "Upper bound",
    label: "90% interval",
  };
}

/* ——— International › the ledger (lab study 08, owner pick 2026-12-01) ——— */

export type LedgerNat = "british" | "eu_plus" | "non_eu_plus";
export const LEDGER_NATS: { id: LedgerNat; label: string }[] = [
  { id: "british", label: "British" },
  { id: "eu_plus", label: "EU+" },
  { id: "non_eu_plus", label: "Non-EU+" },
];

export type LedgerYear = {
  /** "YE Jun 26" — provisional / revised markers stripped. */
  period: string;
  year: number;
  imm: number;
  emi: number;
  net: number;
  provisional: boolean;
  interval: { imm: [number, number]; emi: [number, number]; net: [number, number] } | null;
  /** Table 1 groups, rounded separately (may differ from the total by a thousand or so). */
  groups: Record<LedgerNat, { imm: number; emi: number; net: number }> | null;
};

/**
 * One column per year ending June, so no person is counted twice (the quarterly year-ending
 * series overlap). `nationality` picks whose columns; `all` also carries the group split.
 */
export function ledgerYears(
  imm: Observation[],
  emi: Observation[],
  net: Observation[],
  uncertainty: Observation[],
  nationality: MigrationNationality,
): LedgerYear[] {
  const pick = (rows: Observation[], nat: string) => {
    const m = new Map<string, Observation>();
    for (const r of usableObs(rows)) {
      if (noteField(r.notes, "nationality") !== nat) continue;
      if (!noteField(r.notes, "period").startsWith("YE Jun")) continue;
      m.set(r.period_end.slice(0, 7), r);
    }
    return m;
  };
  const I = pick(imm, nationality);
  const E = pick(emi, nationality);
  const N = pick(net, nationality);
  const g = Object.fromEntries(
    LEDGER_NATS.map((n) => [n.id, { imm: pick(imm, n.id), emi: pick(emi, n.id), net: pick(net, n.id) }]),
  ) as Record<LedgerNat, { imm: Map<string, Observation>; emi: Map<string, Observation>; net: Map<string, Observation> }>;
  const bounds = new Map<string, Record<string, Record<string, number>>>();
  for (const r of usableObs(uncertainty)) {
    if (noteField(r.notes, "nationality") !== nationality) continue;
    const k = r.period_end.slice(0, 7);
    const flow = noteField(r.notes, "flow");
    const bound = noteField(r.notes, "bound");
    const b = bounds.get(k) ?? bounds.set(k, {}).get(k)!;
    (b[flow] ??= {})[bound] = r.value!;
  }
  const out: LedgerYear[] = [];
  for (const [k, ri] of [...I.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const re = E.get(k);
    const rn = N.get(k);
    if (!re || !rn) continue;
    const period = noteField(ri.notes, "period");
    const b = bounds.get(k);
    const pair = (f: string): [number, number] | null =>
      b?.[f]?.lower != null && b[f]!.upper != null ? [b[f]!.lower!, b[f]!.upper!] : null;
    const ii = pair("immigration");
    const ee = pair("emigration");
    const nn = pair("net");
    const groups =
      nationality === "all" && LEDGER_NATS.every((n) => g[n.id].imm.get(k) && g[n.id].emi.get(k) && g[n.id].net.get(k))
        ? (Object.fromEntries(
            LEDGER_NATS.map((n) => [
              n.id,
              { imm: g[n.id].imm.get(k)!.value!, emi: g[n.id].emi.get(k)!.value!, net: g[n.id].net.get(k)!.value! },
            ]),
          ) as LedgerYear["groups"])
        : null;
    out.push({
      period: period.replace(/ (P|R)( R)?$/, ""),
      year: Number(ri.period_end.slice(0, 4)),
      imm: ri.value!,
      emi: re.value!,
      net: rn.value!,
      provisional: ri.observation_status === "provisional" || /\bP\b/.test(period),
      interval: ii && ee && nn ? { imm: ii, emi: ee, net: nn } : null,
      groups,
    });
  }
  return out;
}

/* ——— International › By age as a signed grid (lab study 09) ——— */

export type AgeGrid = {
  periods: { id: string; label: string; provisional: boolean }[];
  ages: { id: string; label: string }[];
  /** [age][period] — the newest version of each figure (revised beats provisional), per cell. */
  cells: (number | null)[][];
};

const periodKey = (p: string) => p.replace(/ (P|R)( R)?$/, "");
const periodOrder = (p: string) => {
  const m = /^YE (\w{3}) (\d{2})/.exec(p);
  return m ? (2000 + Number(m[2])) * 12 + (m[1] === "Jun" ? 6 : m[1] === "Mar" ? 3 : m[1] === "Sep" ? 9 : 12) : 0;
};

export function ltimAgeGrid(rows: Observation[], group: AgeSexGroup, flow: ReasonFlow, sex: AgeSexSex): AgeGrid {
  const scoped = filterAgeSexSex(filterAgeSexFlow(filterAgeSexGroup(usableObs(rows), group), flow), sex);
  const ages = AGE_BAND_KINDS.filter((a) => a.id !== "all");
  const periods = [...new Set(scoped.map((r) => periodKey(noteField(r.notes, "period"))))].sort((a, b) => periodOrder(a) - periodOrder(b));
  const cells: (number | null)[][] = ages.map(() => periods.map(() => null));
  const revised = new Map<string, boolean>();
  const provisional = periods.map(() => false);
  for (const r of scoped) {
    const raw = noteField(r.notes, "period");
    const ai = ages.findIndex((a) => a.id === noteField(r.notes, "age"));
    const pi = periods.indexOf(periodKey(raw));
    if (ai < 0 || pi < 0) continue;
    const id = `${ai}|${pi}`;
    const isRev = /R$/.test(raw);
    if (revised.has(id) && (revised.get(id) || !isRev)) continue;
    revised.set(id, isRev);
    cells[ai]![pi] = r.value!;
    provisional[pi] = /\bP\b/.test(raw);
  }
  return {
    periods: periods.map((p, i) => ({ id: p, label: p.replace("YE ", ""), provisional: provisional[i]! })),
    ages,
    cells,
  };
}

/** Tables 4a/4b — reason only where ONS publishes it. */
export type ReasonGroup = "eu_plus_visa" | "non_eu_plus";
export type ReasonFlow = "immigration" | "emigration" | "net";
export type LedgerLens = "nationality" | "reason" | "age" | "components";
export type AgeSexGroup = "british" | "eu_plus_visa" | "eu_settled" | "non_eu_plus";
export type AgeSexSex = "all" | "male" | "female";

export const REASON_GROUP_OPTIONS: { value: ReasonGroup; label: string }[] = [
  { value: "non_eu_plus", label: "Non-EU+" },
  { value: "eu_plus_visa", label: "EU+ visa holders" },
];

export const REASON_FLOW_OPTIONS: { value: ReasonFlow; label: string }[] = [
  { value: "immigration", label: "Immigration" },
  { value: "emigration", label: "Emigration" },
  { value: "net", label: "Net" },
];

export const LEDGER_LENS_OPTIONS: { value: LedgerLens; label: string }[] = [
  { value: "nationality", label: "By nationality" },
  { value: "reason", label: "By reason" },
  { value: "age", label: "By age" },
  { value: "components", label: "Mid-year change" },
];

export const AGE_SEX_GROUP_OPTIONS: { value: AgeSexGroup; label: string }[] = [
  { value: "non_eu_plus", label: "Non-EU+" },
  { value: "british", label: "British" },
  { value: "eu_plus_visa", label: "EU+ visa holders" },
  { value: "eu_settled", label: "EU settled status" },
];

export const AGE_SEX_SEX_OPTIONS: { value: AgeSexSex; label: string }[] = [
  { value: "all", label: "All people" },
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
];

/** Age bands plotted on International (exclude the All Ages total). */
export const AGE_BAND_KINDS: { id: string; label: string }[] = [
  { id: "under_16", label: "Under 16" },
  { id: "16_24", label: "16–24" },
  { id: "25_34", label: "25–34" },
  { id: "35_44", label: "35–44" },
  { id: "45_54", label: "45–54" },
  { id: "55_64", label: "55–64" },
  { id: "65_plus", label: "65+" },
];

/** Headline reason series shown on the International chart (not main/dependant). */
export const REASON_CHART_KINDS: { id: string; label: string; groups: ReasonGroup[] }[] = [
  { id: "work", label: "Work", groups: ["eu_plus_visa", "non_eu_plus"] },
  { id: "study", label: "Study", groups: ["eu_plus_visa", "non_eu_plus"] },
  { id: "family", label: "Family", groups: ["eu_plus_visa", "non_eu_plus"] },
  { id: "asylum", label: "Asylum", groups: ["eu_plus_visa", "non_eu_plus"] },
  { id: "humanitarian", label: "Humanitarian", groups: ["non_eu_plus"] },
  { id: "other", label: "Other", groups: ["eu_plus_visa", "non_eu_plus"] },
];

export function filterReasonGroup(rows: Observation[], group: ReasonGroup): Observation[] {
  return rows.filter((r) => noteField(r.notes, "nationality_group") === group);
}

export function filterReasonFlow(rows: Observation[], flow: ReasonFlow): Observation[] {
  return rows.filter((r) => noteField(r.notes, "flow") === flow);
}

export function filterReasonKind(rows: Observation[], reason: string): Observation[] {
  return rows.filter((r) => noteField(r.notes, "reason") === reason);
}

export function reasonGroupLabel(id: ReasonGroup): string {
  return REASON_GROUP_OPTIONS.find((o) => o.value === id)?.label ?? id;
}

export function filterAgeSexGroup(rows: Observation[], group: AgeSexGroup): Observation[] {
  return rows.filter((r) => noteField(r.notes, "nationality_group") === group);
}

export function filterAgeSexFlow(rows: Observation[], flow: ReasonFlow): Observation[] {
  return rows.filter((r) => noteField(r.notes, "flow") === flow);
}

export function filterAgeSexSex(rows: Observation[], sex: AgeSexSex): Observation[] {
  return rows.filter((r) => noteField(r.notes, "sex") === sex);
}

export function filterAgeSexAge(rows: Observation[], age: string): Observation[] {
  return rows.filter((r) => noteField(r.notes, "age") === age);
}

export function ageSexGroupLabel(id: AgeSexGroup): string {
  return AGE_SEX_GROUP_OPTIONS.find((o) => o.value === id)?.label ?? id;
}

export type InternalKind = "inflow" | "outflow" | "net";
export type InternalPlace = "region" | "la";
export type JourneyLens = "totals" | "age" | "od";
export type InternalAgeBand =
  | "0_4"
  | "5_9"
  | "10_14"
  | "15_19"
  | "20_24"
  | "25_29"
  | "30_34"
  | "35_39"
  | "40_44"
  | "45_49"
  | "50_54"
  | "55_59"
  | "60_64"
  | "65_69"
  | "70_74"
  | "75_79"
  | "80_84"
  | "85_89"
  | "90_plus";

export const JOURNEY_LENS_OPTIONS: { value: JourneyLens; label: string }[] = [
  { value: "totals", label: "Totals" },
  { value: "age", label: "By age" },
  { value: "od", label: "Between places" },
];

export const INTERNAL_AGE_OPTIONS: { value: InternalAgeBand; label: string }[] = [
  { value: "20_24", label: "20–24" },
  { value: "0_4", label: "0–4" },
  { value: "5_9", label: "5–9" },
  { value: "10_14", label: "10–14" },
  { value: "15_19", label: "15–19" },
  { value: "25_29", label: "25–29" },
  { value: "30_34", label: "30–34" },
  { value: "35_39", label: "35–39" },
  { value: "40_44", label: "40–44" },
  { value: "45_49", label: "45–49" },
  { value: "50_54", label: "50–54" },
  { value: "55_59", label: "55–59" },
  { value: "60_64", label: "60–64" },
  { value: "65_69", label: "65–69" },
  { value: "70_74", label: "70–74" },
  { value: "75_79", label: "75–79" },
  { value: "80_84", label: "80–84" },
  { value: "85_89", label: "85–89" },
  { value: "90_plus", label: "90+" },
];

export const INTERNAL_SEX_OPTIONS: { value: AgeSexSex; label: string }[] = [
  { value: "all", label: "All people" },
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
];

export function filterInternalKind(rows: Observation[], kind: InternalKind): Observation[] {
  return rows.filter((r) => noteField(r.notes, "kind") === kind);
}

export function filterInternalLevel(rows: Observation[], level: InternalPlace | "country"): Observation[] {
  return rows.filter((r) => noteField(r.notes, "geo_level") === level);
}

export function filterInternalAge(rows: Observation[], age: InternalAgeBand): Observation[] {
  return rows.filter((r) => noteField(r.notes, "age") === age);
}

export function filterInternalSex(rows: Observation[], sex: AgeSexSex): Observation[] {
  return rows.filter((r) => noteField(r.notes, "sex") === sex);
}

export function filterOdDestination(rows: Observation[], destination: string): Observation[] {
  return rows.filter((r) => noteField(r.notes, "destination_code") === destination);
}

export function internalAgeLabel(id: InternalAgeBand): string {
  return INTERNAL_AGE_OPTIONS.find((o) => o.value === id)?.label ?? id;
}

/** Home Office administrative route kinds (Vis_01 / Asy_00a / Se_01). */
export type AdminKind =
  | "work_visa_grants"
  | "study_visa_grants"
  | "family_visa_grants"
  | "asylum_claims"
  | "asylum_initial_decisions"
  | "asylum_grants"
  | "asylum_refusals"
  | "asylum_awaiting"
  | "asylum_grant_rate"
  | "settlement_grants";

export type AdminPeriod = "year_ending" | "calendar";

export const ADMIN_KIND_OPTIONS: { value: AdminKind; label: string }[] = [
  { value: "work_visa_grants", label: "Work visa grants" },
  { value: "study_visa_grants", label: "Study visa grants" },
  { value: "family_visa_grants", label: "Family visa grants" },
  { value: "asylum_claims", label: "Asylum claims" },
  { value: "asylum_initial_decisions", label: "Asylum initial decisions" },
  { value: "asylum_grants", label: "Asylum grants" },
  { value: "asylum_refusals", label: "Asylum refusals" },
  { value: "asylum_awaiting", label: "Awaiting asylum decision" },
  { value: "asylum_grant_rate", label: "Asylum grant rate" },
  { value: "settlement_grants", label: "Settlement grants" },
];

export const ADMIN_PERIOD_OPTIONS: { value: AdminPeriod; label: string }[] = [
  { value: "year_ending", label: "Year ending September" },
  { value: "calendar", label: "Calendar year" },
];

export function filterAdminKind(rows: Observation[], kind: AdminKind): Observation[] {
  return rows.filter((r) => noteField(r.notes, "kind") === kind);
}

export function filterAdminPeriod(rows: Observation[], period: AdminPeriod): Observation[] {
  return rows.filter((r) => noteField(r.notes, "period_type") === period);
}

export function adminKindLabel(id: AdminKind): string {
  return ADMIN_KIND_OPTIONS.find((o) => o.value === id)?.label ?? id;
}

/** Calendar years plot at year-end; YE September uses the shared YE label. */
export function adminPeriodLabel(t: number, period: AdminPeriod): string {
  if (period === "calendar") {
    return String(Math.floor(t + 1e-6));
  }
  return yePeriodLabel(t);
}

/** Census 2021 resident-stock measures on the Residents view. */
export type ResidentMeasure = "birth" | "lives" | "standout" | "passport" | "arrival";

export const RESIDENT_MEASURE_OPTIONS: { value: ResidentMeasure; label: string }[] = [
  { value: "birth", label: "Birthplace" },
  { value: "lives", label: "Where they live" },
  { value: "standout", label: "Birthplace that stands out" },
  { value: "passport", label: "Passports" },
  { value: "arrival", label: "Year of arrival" },
];

/**
 * Nation coverage for Residents birthplace stocks.
 * Scotland Census 2022 stays off the menu until a downloadable open table ships.
 * Passport / year-of-arrival remain England and Wales only.
 */
export type ResidentNation = "england_wales" | "northern_ireland";

export const RESIDENT_NATION_OPTIONS: { value: ResidentNation; label: string }[] = [
  { value: "england_wales", label: "England and Wales" },
  { value: "northern_ireland", label: "Northern Ireland" },
];

/** Census 2021 country-of-birth stock kinds (TS004, England and Wales). */
export type CensusBirthKind = "non_uk_born" | "uk_born" | "total" | "eu_born";
/** NISRA MS-A16 kinds used on Residents (Northern Ireland). */
export type NiCensusBirthKind =
  | "non_uk_born"
  | "uk_born"
  | "ni_born"
  | "ireland"
  | "total";
export type ResidentBirthKind = CensusBirthKind | NiCensusBirthKind;
export type CensusPlace = "region" | "la";

export const CENSUS_KIND_OPTIONS: { value: CensusBirthKind; label: string }[] = [
  { value: "non_uk_born", label: "Born outside the UK" },
  { value: "uk_born", label: "Born in the UK" },
  { value: "eu_born", label: "Born in the EU" },
  { value: "total", label: "All usual residents" },
];

export const NI_CENSUS_KIND_OPTIONS: { value: NiCensusBirthKind; label: string }[] = [
  { value: "non_uk_born", label: "Born outside the UK" },
  { value: "uk_born", label: "Born in the UK" },
  { value: "ni_born", label: "Born in Northern Ireland" },
  { value: "ireland", label: "Born in Ireland" },
  { value: "total", label: "All usual residents" },
];

/**
 * Census 2021 passports held kinds (TS005). TS005 also publishes Poland on its own line, but the
 * menu keeps the same level as the other headline groups; Poland is not shown as a separate option.
 */
export type CensusPassportKind = "non_uk" | "uk" | "no_passport" | "eu" | "total";

export const CENSUS_PASSPORT_OPTIONS: { value: CensusPassportKind; label: string }[] = [
  { value: "non_uk", label: "Non-UK passport" },
  { value: "uk", label: "UK passport" },
  { value: "no_passport", label: "No passport" },
  { value: "eu", label: "EU passport" },
  { value: "total", label: "All usual residents" },
];

/** Census 2021 year-of-arrival kinds (TS015). */
export type CensusArrivalKind =
  | "arrived_2017_onwards"
  | "arrived_2011_onwards"
  | "2020_2021"
  | "2017_2019"
  | "2001_2010"
  | "non_uk_born"
  | "born_in_uk"
  | "total";

export const CENSUS_ARRIVAL_OPTIONS: { value: CensusArrivalKind; label: string }[] = [
  { value: "arrived_2017_onwards", label: "Arrived 2017 or later" },
  { value: "arrived_2011_onwards", label: "Arrived 2011 or later" },
  { value: "2020_2021", label: "Arrived 2020 to 2021" },
  { value: "2017_2019", label: "Arrived 2017 to 2019" },
  { value: "2001_2010", label: "Arrived 2001 to 2010" },
  { value: "non_uk_born", label: "Born outside the UK" },
  { value: "born_in_uk", label: "Born in the UK" },
  { value: "total", label: "All usual residents" },
];

/* ——— Born abroad › Birthplace (eleventh/twelfth-domain split, 2026-12-02): one map for both censuses ——— */

/** Birthplace menu across England and Wales (TS004) and Northern Ireland (MS-A16). */
export const BORN_KIND_OPTIONS: { value: ResidentBirthKind; label: string }[] = [
  { value: "non_uk_born", label: "Born outside the UK" },
  { value: "uk_born", label: "Born in the UK" },
  { value: "eu_born", label: "Born in the EU" },
  { value: "ni_born", label: "Born in Northern Ireland" },
  { value: "ireland", label: "Born in Ireland" },
  { value: "total", label: "All usual residents" },
];

/** Published for one nation only; the other is left blank on the map. */
export const BORN_EW_ONLY: ReadonlySet<ResidentBirthKind> = new Set<ResidentBirthKind>(["eu_born"]);
export const BORN_NI_ONLY: ReadonlySet<ResidentBirthKind> = new Set<ResidentBirthKind>(["ni_born", "ireland"]);

/** Map measure (bands in housing/atlas/model.ts): share of usual residents, or residents for the total. */
export const BORN_MEASURE: Record<ResidentBirthKind, string> = {
  non_uk_born: "born-non-uk-share",
  uk_born: "born-uk-share",
  eu_born: "born-eu-share",
  ni_born: "born-ni-share",
  ireland: "born-ireland-share",
  total: "population",
};

export function asBornKind(raw: string | null): ResidentBirthKind {
  return BORN_KIND_OPTIONS.some((o) => o.value === raw) ? (raw as ResidentBirthKind) : "non_uk_born";
}

export function bornCoverage(kind: ResidentBirthKind): string {
  return BORN_EW_ONLY.has(kind)
    ? "England and Wales"
    : BORN_NI_ONLY.has(kind)
      ? "Northern Ireland"
      : "England, Wales and Northern Ireland";
}

/**
 * Census 2021 districts merged into new councils in April 2023 → the council on today's map.
 * Counts add, so the merged council's share stays exact.
 */
const CENSUS_SUCCESSOR: Record<string, string> = {
  E07000026: "E06000063", E07000028: "E06000063", E07000029: "E06000063",
  E07000027: "E06000064", E07000030: "E06000064", E07000031: "E06000064",
  E07000163: "E06000065", E07000164: "E06000065", E07000165: "E06000065", E07000166: "E06000065",
  E07000167: "E06000065", E07000168: "E06000065", E07000169: "E06000065",
  E07000187: "E06000066", E07000188: "E06000066", E07000189: "E06000066", E07000246: "E06000066",
};
const MERGED_COUNCILS = new Set(Object.values(CENSUS_SUCCESSOR));

/** Census 2021 district code → the code drawn on the map (merged councils, Barnsley, Sheffield). */
export function censusMapCode(code: string): string {
  return CENSUS_SUCCESSOR[code] ?? mapCode(code);
}

/**
 * Map code → the one Census 2021 England and Wales district it stands for, or null when there is
 * none (a council merged from several districts, or a Northern Ireland district).
 */
export function censusDistrictFor(mapCodeValue: string): string | null {
  if (MERGED_COUNCILS.has(mapCodeValue) || mapCodeValue.startsWith("N")) return null;
  for (const [old, now] of Object.entries(MAP_CODE)) if (now === mapCodeValue) return old;
  return mapCodeValue;
}

export function filterCensusKind(
  rows: Observation[],
  kind: ResidentBirthKind | CensusPassportKind | CensusArrivalKind,
): Observation[] {
  return rows.filter((r) => noteField(r.notes, "kind") === kind);
}

export function filterCensusLevel(rows: Observation[], level: CensusPlace | "country"): Observation[] {
  return rows.filter((r) => noteField(r.notes, "geo_level") === level);
}

export function censusKindLabel(id: ResidentBirthKind): string {
  return (
    CENSUS_KIND_OPTIONS.find((o) => o.value === id)?.label ??
    NI_CENSUS_KIND_OPTIONS.find((o) => o.value === id)?.label ??
    id
  );
}

export function residentNationLabel(id: ResidentNation): string {
  return RESIDENT_NATION_OPTIONS.find((o) => o.value === id)?.label ?? id;
}

/** Coerce a birthplace kind when switching nation so the menu stays valid. */
export function coerceBirthKind(
  kind: ResidentBirthKind,
  nation: ResidentNation,
): ResidentBirthKind {
  if (nation === "northern_ireland") {
    if (NI_CENSUS_KIND_OPTIONS.some((o) => o.value === kind)) {
      return kind as NiCensusBirthKind;
    }
    return "non_uk_born";
  }
  if (CENSUS_KIND_OPTIONS.some((o) => o.value === kind)) {
    return kind as CensusBirthKind;
  }
  return "non_uk_born";
}

export function censusPassportLabel(id: CensusPassportKind): string {
  return CENSUS_PASSPORT_OPTIONS.find((o) => o.value === id)?.label ?? id;
}

export function censusArrivalLabel(id: CensusArrivalKind): string {
  return CENSUS_ARRIVAL_OPTIONS.find((o) => o.value === id)?.label ?? id;
}

export function residentMeasureLabel(id: ResidentMeasure): string {
  return RESIDENT_MEASURE_OPTIONS.find((o) => o.value === id)?.label ?? id;
}

/** Share of place total (0–100). Requires matching geography rows. */
export function censusShare(
  part: Observation | null | undefined,
  total: Observation | null | undefined,
): number | null {
  if (part?.value == null || total?.value == null || total.value === 0) return null;
  return (100 * part.value) / total.value;
}

/**
 * Tables 3a–3f — top ten nationalities (`ltim-migration-by-nationality`).
 *
 * The ten are chosen **per table** (group + flow) by their YE Jun 2026 value, so
 * the immigration and emigration lists can differ. Rank is therefore per
 * (group, flow). Earlier years show those same ten; nothing is re-ranked.
 * The three groups are separate tables and are never merged.
 */
export type NationalityGroup = "non_eu_plus" | "eu_plus_visa" | "eu_settled";
export type NationalityFlow = "immigration" | "emigration";
export type NationalityReason = "all" | "work" | "study" | "other";

export const NATIONALITY_GROUP_OPTIONS: { value: NationalityGroup; label: string }[] = [
  { value: "non_eu_plus", label: "Non-EU+" },
  { value: "eu_plus_visa", label: "EU+ visa holders" },
  { value: "eu_settled", label: "EU settled status" },
];

export const NATIONALITY_FLOW_OPTIONS: { value: NationalityFlow; label: string }[] = [
  { value: "immigration", label: "Immigration" },
  { value: "emigration", label: "Emigration" },
];

export const NATIONALITY_REASON_OPTIONS: { value: NationalityReason; label: string }[] = [
  { value: "all", label: "All reasons" },
  { value: "work", label: "Work" },
  { value: "study", label: "Study" },
  { value: "other", label: "Other" },
];

/** Year-ending June years published, newest first. 2026 is provisional. */
export const NATIONALITY_YEARS = [2026, 2025, 2024, 2023, 2022] as const;
export type NationalityYear = (typeof NATIONALITY_YEARS)[number];
export const NATIONALITY_FIRST_YEAR: NationalityYear = 2022;
export const NATIONALITY_LATEST_YEAR: NationalityYear = 2026;

/** Reasons the publisher gives for a group. EU settled status is a total only. */
export function nationalityReasonsFor(group: NationalityGroup): NationalityReason[] {
  return group === "eu_settled" ? ["all"] : ["all", "work", "study", "other"];
}

export function nationalityGroupLabel(id: NationalityGroup): string {
  return NATIONALITY_GROUP_OPTIONS.find((o) => o.value === id)?.label ?? id;
}

export function nationalityFlowLabel(id: NationalityFlow): string {
  return NATIONALITY_FLOW_OPTIONS.find((o) => o.value === id)?.label ?? id;
}

export function nationalityReasonLabel(id: NationalityReason): string {
  return NATIONALITY_REASON_OPTIONS.find((o) => o.value === id)?.label ?? id;
}

/** "YE Jun 2026"; the latest year carries its provisional status. */
export function nationalityYearLabel(year: number, withStatus = false): string {
  const base = `YE Jun ${year}`;
  return withStatus && year === NATIONALITY_LATEST_YEAR ? `${base} provisional` : base;
}

/** One nationality in one table: its fixed rank and its values by year. */
export type NationalityBoardRow = {
  /** ISO3 — the map and selection key. */
  id: string;
  country: string;
  nationality: string;
  /** Position in the table's YE Jun 2026 order (1 = largest). */
  rank: number;
  /** Value in the chosen year, or null when not published. */
  value: number | null;
  first: number | null;
  latest: number | null;
  provisional: boolean;
};

function yearOf(periodEnd: string): number {
  return Number(periodEnd.slice(0, 4));
}

/**
 * The board for one table and year, in the table's own fixed order.
 * Rows that have no usable value in any year are dropped; a nationality that
 * is simply absent from this table is absent here (never a zero).
 */
export function nationalityBoard(
  rows: Observation[],
  scope: {
    group: NationalityGroup;
    flow: NationalityFlow;
    reason: NationalityReason;
    year: number;
  },
): NationalityBoardRow[] {
  const byName = new Map<string, NationalityBoardRow>();
  for (const r of rows) {
    const n = {
      group: noteField(r.notes, "nationality_group"),
      flow: noteField(r.notes, "flow"),
      reason: noteField(r.notes, "reason"),
    };
    if (n.group !== scope.group || n.flow !== scope.flow || n.reason !== scope.reason) continue;
    const nationality = noteField(r.notes, "nationality");
    const iso3 = noteField(r.notes, "iso3");
    if (!nationality || !iso3) continue;
    const year = yearOf(r.period_end);
    const entry =
      byName.get(nationality) ??
      ({
        id: iso3,
        country: noteField(r.notes, "country") || nationality,
        nationality,
        rank: Number(noteField(r.notes, "rank_ye_jun_2026")) || 99,
        value: null,
        first: null,
        latest: null,
        provisional: false,
      } satisfies NationalityBoardRow);
    const v = r.value != null && Number.isFinite(r.value) ? r.value : null;
    if (year === scope.year) {
      entry.value = v;
      entry.provisional = r.observation_status === "provisional";
    }
    if (year === NATIONALITY_FIRST_YEAR) entry.first = v;
    if (year === NATIONALITY_LATEST_YEAR) entry.latest = v;
    byName.set(nationality, entry);
  }
  return [...byName.values()].sort((a, b) => a.rank - b.rank);
}

/**
 * Visas and asylum › By nationality (`home-office-visas-by-nationality`).
 *
 * Unit is **visa grants** (entry clearance visas issued), by nationality of the
 * applicant. Periods are pre-computed by the connector, so nothing here sums
 * quarters. Nationalities with no row for a route and period are absent, not
 * zero. Visitor visas are about three quarters of all grants, so they are a
 * route of their own and "All routes" is never the default.
 */
export type VisaRoute = "work" | "study" | "family" | "visitor" | "other" | "all";

export const VISA_ROUTE_OPTIONS: { value: VisaRoute; label: string }[] = [
  { value: "work", label: "Work" },
  { value: "study", label: "Study" },
  { value: "family", label: "Family" },
  { value: "visitor", label: "Visitor" },
  { value: "other", label: "Other" },
  { value: "all", label: "All routes" },
];

export function visaRouteLabel(id: VisaRoute): string {
  return VISA_ROUTE_OPTIONS.find((o) => o.value === id)?.label ?? id;
}

/** First and latest period end per period type — the same four-to-five year frame as the LTIM board. */
export const VISA_PERIOD_ENDS: Record<AdminPeriod, { first: string; latest: string }> = {
  year_ending: { first: "2022-09-30", latest: "2026-09-30" },
  calendar: { first: "2022-12-31", latest: "2025-12-31" },
};

export function visaPeriodLabel(period: AdminPeriod, end: string, withStatus = false): string {
  const year = end.slice(0, 4);
  if (period === "calendar") return year;
  return withStatus && end === VISA_PERIOD_ENDS.year_ending.latest
    ? `YE Sep ${year} provisional`
    : `YE Sep ${year}`;
}

export type VisaBoardRow = {
  /** ISO3 when the nationality is a country on the map, otherwise the published name. */
  id: string;
  /** ISO3 of a country the map can draw; empty for names that are not countries. */
  iso3: string;
  country: string;
  nationality: string;
  value: number;
  /** Value at the first period of the frame, null when the nationality has no row there. */
  first: number | null;
};

export type VisaBoard = {
  /** Every nationality with a grant count in the latest period, largest first. */
  rows: VisaBoardRow[];
  /** All nationalities added up — the Home Office total for this route and period. */
  total: number;
};

/** Board for one route and period type, at the latest period of the frame. */
export function visaBoard(
  rows: Observation[],
  scope: { route: VisaRoute; period: AdminPeriod },
): VisaBoard {
  const ends = VISA_PERIOD_ENDS[scope.period];
  const first = new Map<string, number>();
  const latest: VisaBoardRow[] = [];
  for (const r of rows) {
    if (
      r.value == null ||
      !Number.isFinite(r.value) ||
      noteField(r.notes, "kind") !== scope.route ||
      noteField(r.notes, "period_type") !== scope.period
    ) {
      continue;
    }
    const nationality = noteField(r.notes, "nationality");
    if (r.period_end === ends.first) first.set(nationality, r.value);
    if (r.period_end === ends.latest) {
      const iso3 = noteField(r.notes, "iso3");
      latest.push({
        id: iso3 || nationality,
        iso3,
        country: noteField(r.notes, "country") || nationality,
        nationality,
        value: r.value,
        first: null,
      });
    }
  }
  for (const row of latest) row.first = first.get(row.nationality) ?? null;
  latest.sort((a, b) => b.value - a.value);
  return { rows: latest, total: latest.reduce((sum, r) => sum + r.value, 0) };
}


/* ——— Within Britain › Between places and By age (lab studies 03, 12, 13; owner picks 2026-12-01) ——— */

/**
 * Barnsley and Sheffield changed code with the 2023 boundary update. The internal-migration tables keep
 * the old codes; LA boundaries and the place list use the new ones. Read the tables under the map's codes.
 */
const MAP_CODE: Record<string, string> = { E08000016: "E08000038", E08000019: "E08000039" };
export const mapCode = (code: string) => MAP_CODE[code] ?? code;

export type OdLevel = "region" | "london" | "la";
export const OD_LEVEL_OPTIONS: { value: OdLevel; label: string }[] = [
  { value: "region", label: "Regions and nations" },
  { value: "london", label: "London boroughs" },
  { value: "la", label: "Local authorities" },
];
export type FlowDirection = "in" | "out";
export const FLOW_DIRECTION_OPTIONS: { value: FlowDirection; label: string }[] = [
  { value: "in", label: "Moves into" },
  { value: "out", label: "Moves out of" },
];

/** Equal tiles, roughly where each region or nation sits (England and Wales tables include moves to and from Scotland and NI). */
export const REGION_TILES = [
  { code: "S92000003", short: "SCO", name: "Scotland", col: 2, row: 0 },
  { code: "N92000002", short: "NI", name: "Northern Ireland", col: 0, row: 1 },
  { code: "E12000001", short: "NE", name: "North East", col: 3, row: 1 },
  { code: "E12000002", short: "NW", name: "North West", col: 2, row: 2 },
  { code: "E12000003", short: "YH", name: "Yorkshire and The Humber", col: 3, row: 2 },
  { code: "W92000004", short: "WAL", name: "Wales", col: 1, row: 3 },
  { code: "E12000005", short: "WM", name: "West Midlands", col: 2, row: 3 },
  { code: "E12000004", short: "EM", name: "East Midlands", col: 3, row: 3 },
  { code: "E12000006", short: "EE", name: "East of England", col: 4, row: 3 },
  { code: "E12000009", short: "SW", name: "South West", col: 2, row: 4 },
  { code: "E12000008", short: "SE", name: "South East", col: 3, row: 4 },
  { code: "E12000007", short: "LDN", name: "London", col: 4, row: 4 },
];

/** Squared London: one tile per borough, roughly where it sits. */
export const LONDON_TILES = [
  { code: "E09000010", short: "ENF", name: "Enfield", col: 4, row: 0 },
  { code: "E09000015", short: "HRW", name: "Harrow", col: 2, row: 1 },
  { code: "E09000003", short: "BNT", name: "Barnet", col: 3, row: 1 },
  { code: "E09000014", short: "HGY", name: "Haringey", col: 4, row: 1 },
  { code: "E09000031", short: "WFS", name: "Waltham Forest", col: 5, row: 1 },
  { code: "E09000017", short: "HDN", name: "Hillingdon", col: 0, row: 2 },
  { code: "E09000009", short: "EAL", name: "Ealing", col: 1, row: 2 },
  { code: "E09000005", short: "BRT", name: "Brent", col: 2, row: 2 },
  { code: "E09000007", short: "CMD", name: "Camden", col: 3, row: 2 },
  { code: "E09000019", short: "ISL", name: "Islington", col: 4, row: 2 },
  { code: "E09000012", short: "HCK", name: "Hackney", col: 5, row: 2 },
  { code: "E09000026", short: "RDB", name: "Redbridge", col: 6, row: 2 },
  { code: "E09000016", short: "HAV", name: "Havering", col: 7, row: 2 },
  { code: "E09000018", short: "HNS", name: "Hounslow", col: 0, row: 3 },
  { code: "E09000013", short: "HMF", name: "Hammersmith and Fulham", col: 1, row: 3 },
  { code: "E09000020", short: "KNS", name: "Kensington and Chelsea", col: 2, row: 3 },
  { code: "E09000033", short: "WST", name: "Westminster", col: 3, row: 3 },
  { code: "E09000001", short: "CTY", name: "City of London", col: 4, row: 3 },
  { code: "E09000030", short: "TOW", name: "Tower Hamlets", col: 5, row: 3 },
  { code: "E09000025", short: "NWM", name: "Newham", col: 6, row: 3 },
  { code: "E09000002", short: "BKD", name: "Barking and Dagenham", col: 7, row: 3 },
  { code: "E09000027", short: "RCH", name: "Richmond upon Thames", col: 0, row: 4 },
  { code: "E09000032", short: "WNS", name: "Wandsworth", col: 1, row: 4 },
  { code: "E09000022", short: "LAM", name: "Lambeth", col: 2, row: 4 },
  { code: "E09000028", short: "STH", name: "Southwark", col: 3, row: 4 },
  { code: "E09000023", short: "LSH", name: "Lewisham", col: 4, row: 4 },
  { code: "E09000011", short: "GRN", name: "Greenwich", col: 5, row: 4 },
  { code: "E09000004", short: "BXL", name: "Bexley", col: 6, row: 4 },
  { code: "E09000021", short: "KNG", name: "Kingston upon Thames", col: 1, row: 5 },
  { code: "E09000024", short: "MRT", name: "Merton", col: 2, row: 5 },
  { code: "E09000008", short: "CRD", name: "Croydon", col: 3, row: 5 },
  { code: "E09000006", short: "BRM", name: "Bromley", col: 4, row: 5 },
  { code: "E09000029", short: "STN", name: "Sutton", col: 2, row: 6 },
];

/** LA × LA flows from the IM2025-T2 pack, under map codes: destination → origin → people. */
export function laFlowIndex(byDestination: Record<string, [string, number][]>): Map<string, Map<string, number>> {
  const out = new Map<string, Map<string, number>>();
  for (const [dest, list] of Object.entries(byDestination)) {
    const d = mapCode(dest);
    const m = out.get(d) ?? out.set(d, new Map()).get(d)!;
    for (const [o, v] of list) m.set(mapCode(o), v);
  }
  return out;
}

/** People who moved out of `origin`, by destination (inverts the destination-keyed index). */
export function laOutflows(index: Map<string, Map<string, number>>, origin: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const [dest, m] of index) {
    const v = m.get(origin);
    if (v != null) out.set(dest, v);
  }
  return out;
}


/* ——— Earlier records (lab study 11): LTIM Table 2.02, survey-based, discontinued after 2019 ——— */

export type HistoryFlow = "net" | "immigration" | "emigration";
export const HISTORY_FLOW_OPTIONS: { value: HistoryFlow; label: string }[] = [
  { value: "net", label: "Net" },
  { value: "immigration", label: "Immigration" },
  { value: "emigration", label: "Emigration" },
];
/** Groups both editions publish under the same name. */
export const HISTORY_GROUP_OPTIONS: { value: string; label: string }[] = [
  { value: "all", label: "All countries" },
  { value: "eu", label: "European Union" },
  { value: "non_eu", label: "Non-EU" },
];

export type HistorySeries = {
  /** Central estimates as published (original, not the post-2011-Census revision). */
  points: Pt[];
  /** ± half-width of the published 95% interval, as lo/hi around the central estimate. */
  lo: Pt[];
  hi: Pt[];
  /** Net revised after the 2011 Census (all countries only), 2001–2011. */
  revised: Pt[];
};

/** One edition (`old` 1991–2015 or `new` 2004–2019), UK, one flow and group. Never joined across editions. */
export function historySeries(rows: Observation[], edition: "old" | "new", flow: HistoryFlow, group: string): HistorySeries {
  const central = new Map<number, number>();
  const ci = new Map<number, number>();
  const revised: Pt[] = [];
  for (const r of usableObs(rows)) {
    if (noteField(r.notes, "series") !== `LTIM-2.02-${edition}` || noteField(r.notes, "area") !== "uk") continue;
    if (noteField(r.notes, "flow") !== flow || noteField(r.notes, "kind") !== group) continue;
    const year = Number(r.period_start.slice(0, 4));
    const rev = noteField(r.notes, "revision");
    const bound = noteField(r.notes, "bound");
    if (rev === "census_2011_revised") {
      if (bound === "central") revised.push({ t: year, v: r.value! });
      continue;
    }
    (bound === "central" ? central : ci).set(year, r.value!);
  }
  const years = [...central.keys()].sort((a, b) => a - b);
  const withCi = years.filter((y) => ci.has(y));
  return {
    points: years.map((y) => ({ t: y, v: central.get(y)! })),
    lo: withCi.map((y) => ({ t: y, v: central.get(y)! - ci.get(y)! })),
    hi: withCi.map((y) => ({ t: y, v: central.get(y)! + ci.get(y)! })),
    revised: revised.sort((a, b) => a.t - b.t),
  };
}
