/** Browser client for the Britain Exchange FastAPI. */

export type ChartMeta = {
  indicator_id: string;
  display_title: string;
  series_id: string;
  publisher: string;
  source_url: string;
  geography: string;
  frequency: string;
  frequency_normalized: string;
  unit: string;
  caveats: string;
  definition: string;
  measure_family: string;
  england_only: boolean;
  is_cpi: boolean;
  is_cpih: boolean;
  is_gva_cvm_weight: boolean;
  is_rail_ppm: boolean;
  allows_industry_aggregate: boolean | null;
  chart_kind?: string;
  compatibility_warnings?: string[];
};

export type IndicatorMeta = {
  indicator_id: string;
  title: string;
  sector: string;
  publisher: string;
  source_url: string;
  series_id: string;
  geography: string;
  frequency: string;
  unit: string;
  definition: string;
  licence: string;
  caveats: string;
  revision_notes: string;
  notion_registry_url: string;
  chart?: ChartMeta;
};

export type ObservationDimensions = {
  fuel: string;
  water_company: string;
  water_company_name: string;
  demographic: string;
  series: string;
  category: string;
};

export type Observation = {
  indicator_id: string;
  period_start: string;
  period_end: string;
  geography_code: string;
  geography_label: string;
  value: number | null;
  unit: string;
  observation_status: string;
  source_version: string;
  notes: string;
  aggregation_role?: string;
  dimensions?: ObservationDimensions;
  release_id?: number;
};

export type ObservationsResponse = {
  indicator_id: string;
  source_url: string;
  unit: string;
  frequency: string;
  count: number;
  returned: number;
  excluded_aggregate_rows: number;
  aggregate_fuels: string[];
  available_dimensions: Record<string, unknown>;
  chart: ChartMeta;
  observations: Observation[];
};

/** One row of `GET /indicators` — the catalogue listing. */
export type IndicatorListItem = {
  indicator_id: string;
  title: string;
  sector: string;
  publisher: string;
  unit: string;
  frequency: string;
  geography: string;
  series_id: string;
  caveats: string;
  source_url: string;
  notion_registry_url: string;
  agent_owner: string;
  licence: string;
  definition: string;
  /** Earliest period_start (ISO date), "" when empty. */
  coverage_start: string;
  /** Latest period_end (ISO date), "" when empty. */
  coverage_end: string;
  observation_count: number;
  /** Series in the dataset: one place × one breakdown, observed over time (Postgres; 0 on the files store). */
  series_count?: number;
  /** The publisher's update cadence, registry wording. */
  update_cadence?: string;
  /** One plain sentence when the series is finished, a one-off, pinned or dated into the future. */
  status_note?: string;
  /** Size of the series CSV in bytes (files store); absent from the Postgres listing. */
  csv_bytes?: number | null;
  /** Latest official release date among pinned raw evidence (ISO date). */
  release_date: string;
  /** Latest retrieval timestamp among pinned raw evidence (ISO). */
  retrieved_at: string;
};

export async function fetchIndicators(): Promise<IndicatorListItem[]> {
  const res = await fetch(`${apiBase()}/indicators`, apiInit());
  if (!res.ok) {
    throw new Error(`Failed to load indicators: ${res.status}`);
  }
  return res.json() as Promise<IndicatorListItem[]>;
}

/** The site's one download link for a series' CSV (proxied, so it works off this machine). */
export const csvHref = (indicatorId: string) => `/api/data/${indicatorId}`;

export function apiBase(): string {
  return process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";
}

/**
 * Fail when the local API is down or wedged.
 * Housing loads dozens of indicators at once. A short limit aborts the largest
 * series (regional prices, UK HPI) while the rest are still in flight, and
 * Next logs that abort as "Failed to set fetch cache". One request alone is
 * well under a second; the limit has to cover the whole parallel burst.
 */
const API_TIMEOUT_MS = 120_000;

export function apiInit(init: RequestInit = {}): RequestInit {
  return {
    ...init,
    cache: "no-store",
    signal: init.signal ?? AbortSignal.timeout(API_TIMEOUT_MS),
  };
}

export async function fetchIndicator(id: string): Promise<IndicatorMeta> {
  const res = await fetch(`${apiBase()}/indicators/${id}`, apiInit());
  if (!res.ok) {
    throw new Error(`Failed to load indicator ${id}: ${res.status}`);
  }
  return res.json() as Promise<IndicatorMeta>;
}

export async function fetchObservations(
  id: string,
  params: Record<string, string> = {},
): Promise<ObservationsResponse> {
  const qs = new URLSearchParams(params);
  const url = `${apiBase()}/indicators/${id}/observations${qs.size ? `?${qs}` : ""}`;
  const res = await fetch(url, apiInit());
  if (!res.ok) {
    throw new Error(`Failed to load observations for ${id}: ${res.status}`);
  }
  return res.json() as Promise<ObservationsResponse>;
}

/**
 * Curated explorer packs (atlas, stations, geography, …) from the Exchange API.
 * Served from local disk in dev or Supabase Storage in deploy — never from Next.js node:fs.
 */
export async function fetchPackJson<T>(packId: string): Promise<T> {
  const res = await fetch(`${apiBase()}/packs/${packId}`, apiInit());
  if (!res.ok) {
    throw new Error(`Failed to load pack ${packId}: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function fetchPackText(packId: string): Promise<string> {
  const res = await fetch(`${apiBase()}/packs/${packId}`, apiInit());
  if (!res.ok) {
    throw new Error(`Failed to load pack ${packId}: ${res.status}`);
  }
  return res.text();
}

/** Allowlisted curated path under data/ (e.g. housing/planning-layers/curated/E09000033.json). */
export async function fetchPackRelText(relPath: string): Promise<string> {
  const cleaned = relPath.replace(/^\/+/, "").replace(/^data\//, "");
  const res = await fetch(`${apiBase()}/packs/rel/${cleaned}`, apiInit());
  if (!res.ok) {
    throw new Error(`Failed to load pack path ${cleaned}: ${res.status}`);
  }
  return res.text();
}

export async function fetchPackRelJson<T>(relPath: string): Promise<T> {
  return JSON.parse(await fetchPackRelText(relPath)) as T;
}

/**
 * Short-lived signed download for a private Storage output-area file
 * (`GET /storage/{indicator_id}/output-areas`). Too big for Postgres / the CSV proxy.
 */
export type OutputAreasLink = {
  url: string;
  expires_in: number;
  sha256: string;
  bytes: number;
  compression: string;
  columns: string[];
};

export async function fetchOutputAreasLink(indicatorId: string): Promise<OutputAreasLink> {
  const res = await fetch(`${apiBase()}/storage/${encodeURIComponent(indicatorId)}/output-areas`, apiInit());
  if (!res.ok) {
    let message = `Download link failed (${res.status}).`;
    try {
      const body = (await res.json()) as { detail?: string };
      if (typeof body.detail === "string" && body.detail) message = body.detail;
    } catch {
      /* keep status message */
    }
    throw new Error(message);
  }
  return res.json() as Promise<OutputAreasLink>;
}

/* ——— Shared terms registry (the Term marker reads this) ——— */
export type GlossaryTerm = {
  slug: string;
  short: string;
  full_name: string;
  definition: string;
  note: string;
  sector: string;
  group: string;
  related_indicator_ids: string[];
  source_url: string;
};

export async function fetchGlossary(sector?: string): Promise<GlossaryTerm[]> {
  const q = sector ? `?sector=${encodeURIComponent(sector)}` : "";
  const res = await fetch(`${apiBase()}/glossary${q}`, apiInit());
  if (!res.ok) throw new Error(`Failed to load glossary: ${res.status}`);
  return res.json() as Promise<GlossaryTerm[]>;
}

/* ——— Indicator relationships (Wider Context + future search / AI) ——— */
export type IndicatorRelationship = {
  relationship_id: string;
  source_indicator_id: string;
  target_indicator_id: string;
  relationship_type: string;
  direction: string;
  explanation: string;
  geo_compatibility: string;
  temporal_compatibility: string;
  dimension_compatibility: string;
  limitations: string;
  preferred_visualisation: string;
  editorial_priority: number;
  status: string;
  destination_pathname: string;
  destination_domain: string;
  destination_view: string;
  retain: string[];
  observation_params: Record<string, string>;
  sector_label: string;
  question: string;
  unit_label: string;
  /** comparison | derived | context */
  presentation_band?: string;
  measure_title?: string;
  /** May include `{value}` for the formatted figure. */
  value_reading?: string;
  coverage_place?: string;
  owner_agent: string;
};

export async function fetchRelationships(params: {
  source_indicator_id?: string;
  target_indicator_id?: string;
  status?: string;
  limit?: number;
} = {}): Promise<IndicatorRelationship[]> {
  const qs = new URLSearchParams();
  if (params.source_indicator_id) qs.set("source_indicator_id", params.source_indicator_id);
  if (params.target_indicator_id) qs.set("target_indicator_id", params.target_indicator_id);
  if (params.status != null) qs.set("status", params.status);
  if (params.limit != null) qs.set("limit", String(params.limit));
  const res = await fetch(`${apiBase()}/relationships?${qs}`, apiInit());
  if (!res.ok) throw new Error(`Failed to load relationships: ${res.status}`);
  return res.json() as Promise<IndicatorRelationship[]>;
}
