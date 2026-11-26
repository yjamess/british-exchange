"use client";

/**
 * Domain 04 — Changing Housing Fabric (flagship).
 * Specimen cards for owner-occupied, private rented and social rented
 * dwelling stock in England. Year control lives in HousingExplorer.
 * Selecting a tenure opens a side panel: regional prevalence (Table 109)
 * plus England share over time (Table 104).
 */

import { useEffect, useMemo, useRef } from "react";
import gsap from "gsap";
import { EmptyStage, explorerClasses as t } from "../../..";
import { fmt } from "../../../data";
import { RankBars, TimeChart } from "../../../instrument/TimeChart";
import { Plate, TENURE_PLATES } from "../../../Plate";
import type { HousingV1 } from "../../load";
import s from "./stock.module.css";

export type FabricTenureId = keyof typeof TENURE_PLATES;

type RegionPack = {
  owner: number;
  privateRented: number;
  social: number;
  total: number;
};

type Props = {
  tenure: HousingV1["tenure"];
  geography: HousingV1["stockGeography"];
  year: number | null;
  /** Selected tenure id (URL `stenure`), or null when none. */
  tenureId: FabricTenureId | null;
  onTenure: (id: FabricTenureId | null) => void;
};

type Slice = {
  id: FabricTenureId;
  label: string;
  count: number;
  share: number;
  plate: (typeof TENURE_PLATES)[FabricTenureId];
};

const LABELS: Record<FabricTenureId, string> = {
  owner: "Owner-occupied",
  private: "Private rented",
  social: "Social rented",
};

function tenureCount(pack: RegionPack, id: FabricTenureId): number {
  if (id === "owner") return pack.owner;
  if (id === "private") return pack.privateRented;
  return pack.social;
}

function threeSum(pack: RegionPack): number {
  return pack.owner + pack.privateRented + pack.social;
}

function tenureShare(pack: RegionPack, id: FabricTenureId): number | null {
  const sum = threeSum(pack);
  if (!(sum > 0)) return null;
  return tenureCount(pack, id) / sum;
}

/** Closest Table 109 year at or before the Composition year (same 31 March vintage when possible). */
function geoSliceForYear(
  geography: HousingV1["stockGeography"],
  year: number | null,
): HousingV1["stockGeography"]["byYear"][number] | null {
  if (geography.byYear.length === 0) return null;
  if (year == null) return geography.byYear[geography.byYear.length - 1] ?? null;
  const exact = geography.byYear.find((p) => p.year === year);
  if (exact) return exact;
  const earlier = [...geography.byYear].reverse().find((p) => p.year <= year);
  return earlier ?? geography.byYear[geography.byYear.length - 1] ?? null;
}

export function fabricYearOptions(tenure: HousingV1["tenure"]): { value: string; label: string }[] {
  return [...tenure.years].reverse().map((y) => ({ value: String(y), label: String(y) }));
}

export function parseFabricTenure(raw: string | null): FabricTenureId | null {
  if (raw === "owner" || raw === "private" || raw === "social") return raw;
  return null;
}

export function fabricFoot(
  tenure: HousingV1["tenure"],
  geography: HousingV1["stockGeography"],
  year: number | null,
  tenureId: FabricTenureId | null,
): {
  definition: string;
  method: string[];
  source: string;
  dataHref: string;
} {
  const years = tenure.years;
  const idx =
    year != null && years.includes(year) ? years.indexOf(year) : Math.max(0, years.length - 1);
  const y = years[idx] ?? null;
  const owner = tenure.owner[idx] ?? 0;
  const privateRented = tenure.privateRented[idx] ?? 0;
  const social = tenure.social[idx] ?? 0;
  const parts = owner + privateRented + social;
  const total = tenure.total[idx] ?? null;
  const first = years[0];
  const last = years[years.length - 1];
  const geo = geoSliceForYear(geography, y);
  return {
    definition:
      "England’s dwellings by tenure — owner-occupied, private rented, and social rented. Shares are of these three groups.",
    method: [
      y != null ? `As at 31 March ${y}.` : "",
      "Unit = dwellings, not households or people.",
      tenureId
        ? `Selected tenure. ${LABELS[tenureId]} — regional shares are Live Table 109; the line is England’s share from Live Table 104${first != null && last != null ? ` (${first}–${last})` : ""}.`
        : "Select a tenure to see its share across English regions and England over time.",
      tenureId && geo != null && y != null && geo.year !== y
        ? `Regional bars use 31 March ${geo.year}, the nearest Table 109 year to ${y}.`
        : "",
      total != null && Math.abs(total - parts) > 1
        ? `Official all-dwellings total ${fmt.count(total)}; three-group sum ${fmt.count(parts)} (rounding / residual).`
        : "The official all-dwellings total sits beside the three-group sum when they differ by rounding.",
    ].filter(Boolean),
    source: y != null ? `MHCLG – Live Table 104 – England – 31 March ${y}` : "MHCLG – Live Table 104 – England",
    dataHref: "/data#dwelling-stock-by-tenure",
  };
}

export function ChangingHousingFabric({ tenure, geography, year, tenureId, onTenure }: Props) {
  const years = tenure.years;
  const panelRef = useRef<HTMLElement>(null);

  const idx =
    year != null && years.includes(year) ? years.indexOf(year) : Math.max(0, years.length - 1);
  const y = years[idx] ?? null;

  const slices: Slice[] = useMemo(() => {
    if (y == null || years.length === 0) return [];
    const owner = tenure.owner[idx] ?? 0;
    const privateRented = tenure.privateRented[idx] ?? 0;
    const social = tenure.social[idx] ?? 0;
    const sum = owner + privateRented + social;
    if (!(sum > 0)) return [];
    return [
      { id: "owner", label: LABELS.owner, count: owner, share: owner / sum, plate: TENURE_PLATES.owner },
      {
        id: "private",
        label: LABELS.private,
        count: privateRented,
        share: privateRented / sum,
        plate: TENURE_PLATES.private,
      },
      { id: "social", label: LABELS.social, count: social, share: social / sum, plate: TENURE_PLATES.social },
    ];
  }, [tenure, idx, y, years.length]);

  const focus: FabricTenureId | null =
    tenureId && slices.some((x) => x.id === tenureId) ? tenureId : null;
  const focusSlice = slices.find((x) => x.id === focus) ?? null;
  const maxShare = Math.max(...slices.map((x) => x.share), 0);

  const geoSlice = useMemo(() => geoSliceForYear(geography, y), [geography, y]);

  const regionRows = useMemo(() => {
    if (!focus || !geoSlice) return [];
    return geoSlice.regions
      .map((r) => {
        const share = tenureShare(r, focus);
        return share == null
          ? null
          : {
              id: r.id,
              label: r.label.replace(/^Yorkshire and The Humber$/i, "Yorkshire & Humber"),
              v: share,
            };
      })
      .filter((r): r is { id: string; label: string; v: number } => r != null)
      .sort((a, b) => b.v - a.v);
  }, [geoSlice, focus]);

  const englandShare =
    focus && geoSlice?.england ? tenureShare(geoSlice.england, focus) : null;

  const historySeries = useMemo(() => {
    if (!focus) return [];
    const points = years
      .map((yr, i) => {
        const owner = tenure.owner[i] ?? 0;
        const privateRented = tenure.privateRented[i] ?? 0;
        const social = tenure.social[i] ?? 0;
        const sum = owner + privateRented + social;
        if (!(sum > 0)) return null;
        const v =
          focus === "owner" ? owner / sum : focus === "private" ? privateRented / sum : social / sum;
        return { t: yr, v };
      })
      .filter((p): p is { t: number; v: number } => p != null);
    return [{ id: focus, label: LABELS[focus], points }];
  }, [focus, tenure, years]);

  // Side panel slides in when a tenure is selected (instant under reduced motion).
  // https://gsap.com/docs/v3/GSAP/gsap.matchMedia()/
  useEffect(() => {
    const el = panelRef.current;
    if (!el || !focus) return;
    const mm = gsap.matchMedia();
    mm.add(
      {
        reduce: "(prefers-reduced-motion: reduce)",
        motion: "(prefers-reduced-motion: no-preference)",
      },
      (ctx) => {
        const { reduce } = ctx.conditions as { reduce: boolean };
        if (reduce) {
          gsap.set(el, { autoAlpha: 1, x: 0 });
          return;
        }
        gsap.fromTo(
          el,
          { autoAlpha: 0, x: 24 },
          { autoAlpha: 1, x: 0, duration: 0.45, ease: "power3.out" },
        );
      },
    );
    return () => mm.revert();
  }, [focus]);

  if (years.length === 0) {
    return (
      <EmptyStage label="In preparation">
        Dwelling stock by tenure is not loaded yet. No estimated figures.
      </EmptyStage>
    );
  }

  return (
    <div className={s.root}>
      <div className={s.typesLayout} data-open={focus ? "true" : undefined}>
        <ul
          className={`${s.specimens} ${s.specimensTenure}`}
          aria-label={
            y != null
              ? `Dwelling tenure composition, England, 31 March ${y}`
              : "Dwelling tenure composition"
          }
        >
          {slices.map((slice) => {
            const on = focus === slice.id;
            return (
              <li key={slice.id}>
                <button
                  type="button"
                  className={s.specimen}
                  data-active={focus == null || on ? "true" : "false"}
                  data-selected={on ? "true" : undefined}
                  onClick={() => onTenure(on ? null : slice.id)}
                  aria-pressed={on}
                  aria-label={`${slice.label}: ${fmt.pct(slice.share * 100, 1)} of dwellings, ${fmt.count(slice.count)}`}
                >
                  <Plate src={slice.plate.src} fit="contain" className={s.specimenPlate} />
                  <span className={`bo-label ${s.specimenName}`}>{slice.label}</span>
                  <span className={`bo-fig ${s.specimenShare}`}>{fmt.pct(slice.share * 100, 1)}</span>
                  <span className={s.specimenBar} aria-hidden="true">
                    <i style={{ width: `${maxShare > 0 ? (slice.share / maxShare) * 100 : 0}%` }} />
                  </span>
                  <span className={s.specimenCount}>{fmt.countCompact(slice.count)} dwellings</span>
                </button>
              </li>
            );
          })}
        </ul>

        {focus && focusSlice && (
          <aside
            ref={panelRef}
            className={s.typesPanel}
            aria-label={`${focusSlice.label} – regional prevalence and history`}
          >
            <button type="button" className={t.textButton} onClick={() => onTenure(null)}>
              Clear tenure
            </button>
            <p className={s.typesPanelLead}>
              <span className="bo-fig">{fmt.pct(focusSlice.share * 100, 1)}</span>
              <span className={s.typesPanelLeadMeta}>
                {" "}
                of England dwellings
                {y != null ? ` – 31 March ${y}` : ""}
                {focusSlice.count > 0 ? ` – ${fmt.countCompact(focusSlice.count)}` : ""}
              </span>
            </p>

            <h3 className={t.stageTitle}>
              {focusSlice.label} – share of dwellings by region
              {geoSlice != null ? ` – ${geoSlice.year}` : ""}
            </h3>
            {regionRows.length === 0 ? (
              <EmptyStage label="No regional figures">
                Regional tenure shares are not loaded for this year.
              </EmptyStage>
            ) : (
              <RankBars
                label={`${focusSlice.label} share of dwellings by English region`}
                rows={regionRows}
                format={(v) => fmt.pct(v * 100, 1)}
                reference={
                  englandShare != null ? { label: "England", v: englandShare } : undefined
                }
              />
            )}
            <h3 className={t.stageTitle}>
              {focusSlice.label} – England – share over time
            </h3>
            {historySeries[0] && historySeries[0].points.length >= 2 ? (
              <TimeChart
                series={historySeries}
                cadence="annual"
                format={(v) => fmt.pct(v * 100, 1)}
                axisFormat={(v) => fmt.pct(v * 100, 0)}
                height={200}
                label={`${focusSlice.label} share of England dwellings over time`}
                showTable={false}
                rules={y != null ? [{ id: "year", t: y, label: String(y), active: true }] : undefined}
              />
            ) : (
              <EmptyStage label="No history">England tenure history is not loaded yet.</EmptyStage>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
