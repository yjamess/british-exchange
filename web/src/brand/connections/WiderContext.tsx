"use client";

/**
 * Wider Context — Shared clock under an explorer.
 * Bands: direct comparison – derived – wider context (never causation).
 */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  apiBase,
  apiInit,
  fetchObservations,
  type IndicatorRelationship,
} from "@/lib/api";
import { toT, type Pt } from "../data";
import s from "./widerContext.module.css";

export type WiderPlaceKind = "uk" | "england" | "region" | "place";

export type WiderContextProps = {
  sourceIndicatorIds: readonly string[];
  /** Primary explorer series — required for comparison-band dual charts. */
  primarySeries?: { label: string; points: Pt[] };
  placeLabel: string;
  placeKind: WiderPlaceKind;
  periodFrom?: number | null;
  periodTo?: number | null;
  searchParams?: URLSearchParams | { get: (k: string) => string | null };
  limit?: number;
  /** How many cards before “Show more”. */
  initiallyVisible?: number;
  title?: string;
  lead?: string;
};

type PresentationBand = "comparison" | "derived" | "context";

type CoverageState = "exact" | "nearest" | "national";

type Card = IndicatorRelationship & {
  points: Pt[];
  primaryIndexed?: Pt[];
  targetIndexed?: Pt[];
  coverage: CoverageState;
  coverageLabel: string;
  href: string | null;
  error?: string;
};

const BAND_ORDER: PresentationBand[] = ["comparison", "derived", "context"];

const BAND_COPY: Record<PresentationBand, { label: string; note: string }> = {
  comparison: {
    label: "Direct comparison",
    note: "Two series on one shared scale. The rebase is presentation only — not causation.",
  },
  derived: {
    label: "Derived from house prices",
    note: "Calculated from the price series and a published earnings or rent input.",
  },
  context: {
    label: "Wider context",
    note: "Background that situates the reading. Not a claim that house prices drove these figures.",
  },
};

function bandOf(rel: IndicatorRelationship): PresentationBand {
  const raw = (rel.presentation_band || "").trim();
  if (raw === "comparison" || raw === "derived" || raw === "context") return raw;
  if (rel.preferred_visualisation === "pair") return "comparison";
  if (rel.relationship_type === "derived" || rel.relationship_type === "comparative") return "derived";
  return "context";
}

function coverageFor(
  geo: string,
  placeKind: WiderPlaceKind,
  _placeLabel: string,
  coveragePlace: string,
): { state: CoverageState; label: string } {
  // Plain geography name only — the explorer header already states the selection.
  const place =
    coveragePlace ||
    (geo === "england_only" ? "England" : geo === "gb_only" ? "Great Britain" : "United Kingdom");
  if (geo === "england_only") {
    return {
      state: placeKind === "england" ? "exact" : placeKind === "uk" ? "national" : "nearest",
      label: place,
    };
  }
  if (geo === "gb_only") {
    return { state: placeKind === "uk" ? "national" : "nearest", label: place };
  }
  if (geo === "national_only") {
    return { state: placeKind === "uk" ? "exact" : "national", label: place };
  }
  return { state: "exact", label: place };
}

function withinYears(pts: Pt[], from?: number | null, to?: number | null): Pt[] {
  let out = pts;
  if (from != null && Number.isFinite(from)) out = out.filter((p) => p.t >= from - 1e-6);
  if (to != null && Number.isFinite(to)) out = out.filter((p) => p.t <= to + 1 - 1e-6);
  return out;
}

/** Rebase both series to 100 at the first overlapping observation. */
function indexPair(primary: Pt[], target: Pt[]): { a: Pt[]; b: Pt[] } | null {
  if (primary.length < 2 || target.length < 2) return null;
  const tMap = new Map(target.map((p) => [Math.round(p.t * 12), p]));
  const paired: { t: number; a: number; b: number }[] = [];
  for (const p of primary) {
    const q = tMap.get(Math.round(p.t * 12));
    if (q && p.v > 0 && q.v > 0) paired.push({ t: p.t, a: p.v, b: q.v });
  }
  if (paired.length < 2) return null;
  const a0 = paired[0]!.a;
  const b0 = paired[0]!.b;
  return {
    a: paired.map((p) => ({ t: p.t, v: (p.a / a0) * 100 })),
    b: paired.map((p) => ({ t: p.t, v: (p.b / b0) * 100 })),
  };
}

function formatValue(rel: IndicatorRelationship, v: number): string {
  const unit = `${rel.unit_label} ${rel.measure_title}`.toLowerCase();
  // Rent-to-earnings is stored as a ratio (~0.3); show as a percent of pay.
  if (unit.includes("% of") || (unit.includes("rent to earnings") && v > 0 && v < 2)) {
    const pct = v <= 1.5 ? v * 100 : v;
    return `${pct.toFixed(0)}%`;
  }
  if (unit.includes("%")) return `${v.toFixed(2)}%`;
  if (unit.includes("times") || unit.includes("×") || unit.includes("price to earnings")) {
    return `${v.toFixed(1)}×`;
  }
  if (unit.includes("index")) return v.toFixed(0);
  if (unit.includes("£") || unit.includes("week") || unit.includes("month")) {
    return `£${Math.round(v).toLocaleString("en-GB")}`;
  }
  if (Math.abs(v) >= 100) return Math.round(v).toLocaleString("en-GB");
  return v.toFixed(1);
}

function yearLabel(t: number): string {
  return String(Math.floor(t + 1e-6));
}

function openLabel(rel: IndicatorRelationship): string {
  const domain = rel.destination_domain;
  if (domain === "affordability") return "Open affordability";
  if (domain === "renting") return "Open renting";
  if (domain === "inflation") return "Open inflation";
  if (domain === "wages") return "Open wages";
  return domain ? `Open ${domain}` : "Open explorer";
}

function buildHref(
  rel: IndicatorRelationship,
  searchParams?: WiderContextProps["searchParams"],
): string | null {
  if (!rel.destination_pathname || !rel.destination_domain) return null;
  const params = new URLSearchParams();
  params.set("domain", rel.destination_domain);
  if (rel.destination_view) params.set("view", rel.destination_view);
  if (searchParams) {
    for (const key of rel.retain) {
      const value = searchParams.get(key);
      if (value != null && value !== "") params.set(key, value);
    }
  }
  const q = params.toString();
  return q ? `${rel.destination_pathname}?${q}` : rel.destination_pathname;
}

async function fetchRelationshipsForSources(
  sourceIds: readonly string[],
  limit: number,
): Promise<IndicatorRelationship[]> {
  const byId = new Map<string, IndicatorRelationship>();
  await Promise.all(
    sourceIds.map(async (id) => {
      const qs = new URLSearchParams({
        source_indicator_id: id,
        status: "ready",
        limit: String(limit),
      });
      const res = await fetch(`${apiBase()}/relationships?${qs}`, apiInit());
      if (!res.ok) return;
      const rows = (await res.json()) as IndicatorRelationship[];
      for (const row of rows) byId.set(row.relationship_id, row);
    }),
  );
  return [...byId.values()]
    .sort(
      (a, b) =>
        a.editorial_priority - b.editorial_priority ||
        a.relationship_id.localeCompare(b.relationship_id),
    )
    .slice(0, limit);
}

function Mini({
  lines,
  t0,
  t1,
  height = 72,
  hoverT,
  onHoverT,
}: {
  lines: { pts: Pt[]; secondary?: boolean }[];
  t0: number;
  t1: number;
  height?: number;
  hoverT: number | null;
  onHoverT: (t: number | null) => void;
}) {
  const pts = lines.flatMap((l) => l.pts);
  if (pts.length < 2) {
    return <div className={s.emptyPlot}>Not enough points in this period</div>;
  }
  const vs = pts.map((p) => p.v);
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  const pad = (hi - lo) * 0.12 || 1;
  const y0 = lo - pad;
  const y1 = hi + pad;
  const W = 600;
  const span = Math.max(t1 - t0, 1e-6);
  const x = (t: number) => ((t - t0) / span) * W;
  const y = (v: number) => height - ((v - y0) / (y1 - y0)) * height;
  return (
    <svg
      className={s.mini}
      viewBox={`0 0 ${W} ${height}`}
      preserveAspectRatio="none"
      style={{ height }}
      aria-hidden="true"
      onPointerMove={(ev) => {
        const r = (ev.currentTarget as SVGSVGElement).getBoundingClientRect();
        onHoverT(t0 + ((ev.clientX - r.left) / r.width) * span);
      }}
      onPointerLeave={() => onHoverT(null)}
    >
      <line x1={0} x2={W} y1={height - 0.5} y2={height - 0.5} className={s.miniBase} />
      {lines.map((line, i) => (
        <polyline
          key={i}
          points={line.pts.map((p) => `${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ")}
          className={line.secondary ? s.miniLine2 : s.miniLine}
        />
      ))}
      {hoverT != null && hoverT >= t0 && hoverT <= t1 && (
        <line x1={x(hoverT)} x2={x(hoverT)} y1={0} y2={height} className={s.miniGuide} />
      )}
    </svg>
  );
}

function valueAt(points: Pt[], hoverT: number | null): Pt | null {
  if (points.length === 0) return null;
  if (hoverT == null) return points[points.length - 1]!;
  let best = points[0]!;
  let bestD = Math.abs(best.t - hoverT);
  for (const p of points) {
    const d = Math.abs(p.t - hoverT);
    if (d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

function CardRow({
  card,
  span,
  hoverT,
  onHoverT,
  primaryLabel,
}: {
  card: Card;
  span: { t0: number; t1: number } | null;
  hoverT: number | null;
  onHoverT: (t: number | null) => void;
  primaryLabel: string;
}) {
  const band = bandOf(card);
  const isPair = band === "comparison" && card.primaryIndexed && card.targetIndexed;
  const plotPts = isPair ? card.primaryIndexed! : card.points;
  const point = valueAt(plotPts, hoverT);
  const formatted = point ? formatValue(card, point.v) : "—";
  const reading = (card.value_reading || "").replace("{value}", formatted);
  const title = card.measure_title || card.question || card.target_indicator_id;
  const place = card.coverage_place || "Published geography";

  return (
    <article className={s.clockRow} data-band={band}>
      <header className={s.clockHead}>
        <h3 className={s.q}>{card.question || title}</h3>
        <p className={s.sub}>{card.explanation}</p>
        <span className={s.coverage} data-state={card.coverage}>
          <i aria-hidden="true" />
          {card.coverageLabel}
        </span>
      </header>

      <div className={s.clockPlot}>
        {card.error ? (
          <div className={s.emptyPlot}>{card.error}</div>
        ) : span ? (
          <>
            <Mini
              lines={
                isPair
                  ? [
                      { pts: card.primaryIndexed! },
                      { pts: card.targetIndexed!, secondary: true },
                    ]
                  : [{ pts: card.points }]
              }
              t0={span.t0}
              t1={span.t1}
              hoverT={hoverT}
              onHoverT={onHoverT}
            />
            {isPair ? (
              <span className={s.legend}>
                <span className={s.key}>
                  <i />
                  {primaryLabel}
                </span>
                <span className={s.key}>
                  <i data-second />
                  Consumer prices
                </span>
                <span className={s.unit}>{card.unit_label}</span>
              </span>
            ) : (
              <span className={s.unit}>{card.unit_label}</span>
            )}
          </>
        ) : (
          <div className={s.emptyPlot}>No observations in this period</div>
        )}
      </div>

      <footer className={s.clockSide}>
        <div className={s.readout}>
          <span className={`bo-label ${s.readoutTitle}`}>{title}</span>
          <span className={`bo-fig ${s.readoutFig}`}>{formatted}</span>
          <span className={s.readoutMeta}>
            {place}
            {point ? ` – ${yearLabel(point.t)}` : ""}
          </span>
          {reading ? <p className={s.readoutGloss}>{reading}</p> : null}
        </div>
        {card.href ? (
          <Link className={s.open} href={card.href}>
            {openLabel(card)}&nbsp;<span aria-hidden="true">→</span>
          </Link>
        ) : null}
      </footer>
    </article>
  );
}

/**
 * Shared-clock evidence band under an explorer stage.
 */
export function WiderContext({
  sourceIndicatorIds,
  primarySeries,
  placeLabel,
  placeKind,
  periodFrom = null,
  periodTo = null,
  searchParams,
  limit = 6,
  initiallyVisible = 3,
  title = "How does this sit beside related measures?",
  lead = "Comparisons use a shared scale. Derived figures combine the primary series with a published input. Wider context is background — not a claim that one series drove another.",
}: WiderContextProps) {
  const [cards, setCards] = useState<Card[] | null>(null);
  const [error, setError] = useState("");
  const [hoverT, setHoverT] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);

  const sourceKey = sourceIndicatorIds.join(",");
  const primaryKey = primarySeries
    ? `${primarySeries.label}:${primarySeries.points.length}:${primarySeries.points[0]?.t ?? ""}:${primarySeries.points.at(-1)?.t ?? ""}`
    : "";

  useEffect(() => {
    let cancelled = false;
    setCards(null);
    setError("");
    setExpanded(false);

    (async () => {
      try {
        const rels = await fetchRelationshipsForSources(sourceIndicatorIds, limit);
        if (cancelled) return;
        if (rels.length === 0) {
          setCards([]);
          return;
        }
        const primaryPts = withinYears(primarySeries?.points ?? [], periodFrom, periodTo);
        const loaded = await Promise.all(
          rels.map(async (rel) => {
            const cov = coverageFor(
              rel.geo_compatibility,
              placeKind,
              placeLabel,
              rel.coverage_place || "",
            );
            const href = buildHref(rel, searchParams);
            try {
              const obs = await fetchObservations(rel.target_indicator_id, {
                ...rel.observation_params,
                limit: "5000",
              });
              const points = withinYears(
                obs.observations
                  .filter((o) => o.value != null && Number.isFinite(o.value))
                  .map((o) => ({ t: toT(o.period_start), v: o.value as number })),
                periodFrom,
                periodTo,
              );
              const card: Card = {
                ...rel,
                points,
                coverage: cov.state,
                coverageLabel: cov.label,
                href,
              };
              if (bandOf(rel) === "comparison" && primaryPts.length >= 2) {
                const indexed = indexPair(primaryPts, points);
                if (indexed) {
                  card.primaryIndexed = indexed.a;
                  card.targetIndexed = indexed.b;
                }
              }
              return card;
            } catch {
              return {
                ...rel,
                points: [],
                coverage: cov.state,
                coverageLabel: cov.label,
                href,
                error: "Series unavailable",
              } satisfies Card;
            }
          }),
        );
        if (!cancelled) setCards(loaded);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load related evidence");
          setCards([]);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- searchParams read inside; primaryKey summarises series
  }, [sourceKey, primaryKey, placeKind, placeLabel, periodFrom, periodTo, limit]);

  const span = useMemo(() => {
    if (!cards || cards.length === 0) return null;
    const all = cards.flatMap((c) => c.primaryIndexed ?? c.points);
    if (all.length === 0) return null;
    const t0 = periodFrom ?? Math.floor(Math.min(...all.map((p) => p.t)));
    const t1 = periodTo ?? Math.ceil(Math.max(...all.map((p) => p.t)));
    return { t0, t1 };
  }, [cards, periodFrom, periodTo]);

  const visible = useMemo(() => {
    if (!cards) return [];
    return expanded ? cards : cards.slice(0, initiallyVisible);
  }, [cards, expanded, initiallyVisible]);

  const grouped = useMemo(() => {
    const map = new Map<PresentationBand, Card[]>();
    for (const band of BAND_ORDER) map.set(band, []);
    for (const card of visible) {
      const band = bandOf(card);
      map.get(band)!.push(card);
    }
    return BAND_ORDER.map((band) => ({ band, cards: map.get(band)! })).filter((g) => g.cards.length > 0);
  }, [visible]);

  if (cards === null && !error) {
    return (
      <section className={s.evidence} aria-busy="true" aria-labelledby="wider-context-title">
        <header className={s.evHead}>
          <span className="bo-label">Related evidence</span>
          <h2 id="wider-context-title" className={s.evTitle}>
            {title}
          </h2>
          <p className={s.status}>Loading related evidence…</p>
        </header>
      </section>
    );
  }

  if (error || !cards || cards.length === 0) {
    return null;
  }

  const periodNote =
    periodFrom != null && periodTo != null
      ? `${periodFrom}–${periodTo}`
      : periodFrom != null
        ? `from ${periodFrom}`
        : span
          ? `${yearLabel(span.t0)}–${yearLabel(span.t1)}`
          : "full published span";

  const hidden = Math.max(0, cards.length - initiallyVisible);
  const primaryLabel = primarySeries?.label ?? "Primary series";

  return (
    <section className={s.evidence} aria-labelledby="wider-context-title">
      <header className={s.evHead}>
        <span className="bo-label">Related evidence</span>
        <h2 id="wider-context-title" className={s.evTitle}>
          {title}
        </h2>
        <p className={s.lead}>{lead}</p>
        <p className={s.evContext}>
          Explorer selection <b>{placeLabel}</b> <b>{periodNote}</b>
        </p>
      </header>

      <div className={s.clock}>
        {span && (
          <div className={s.clockAxis} aria-hidden="true">
            <span />
            <span className={s.clockTicks}>
              <span>{yearLabel(span.t0)}</span>
              <span>{hoverT != null ? yearLabel(hoverT) : ""}</span>
              <span>{yearLabel(span.t1)}</span>
            </span>
            <span />
          </div>
        )}

        {grouped.map(({ band, cards: bandCards }) => (
          <div key={band} className={s.bandBlock}>
            <header className={s.bandHead}>
              <h3 className={s.bandTitle}>{BAND_COPY[band].label}</h3>
              <p className={s.bandNote}>{BAND_COPY[band].note}</p>
            </header>
            {bandCards.map((card) => (
              <CardRow
                key={card.relationship_id}
                card={card}
                span={span}
                hoverT={hoverT}
                onHoverT={setHoverT}
                primaryLabel={primaryLabel}
              />
            ))}
          </div>
        ))}
      </div>

      {hidden > 0 ? (
        <div className={s.more}>
          <button
            type="button"
            className={s.moreBtn}
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? "Show fewer readings" : `Show ${hidden} more reading${hidden === 1 ? "" : "s"}`}
          </button>
        </div>
      ) : null}
    </section>
  );
}
