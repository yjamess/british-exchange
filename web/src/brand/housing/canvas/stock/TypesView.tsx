"use client";

/**
 * Domain 04 — An Anatomy of British Homes.
 * Census 2021 TS044 accommodation type — HOUSEHOLDS, not dwellings.
 * Selecting a type opens a side panel of regional prevalence (share by English region).
 * Place control lives in HousingExplorer.
 */

import { useEffect, useMemo, useRef } from "react";
import gsap from "gsap";
import { EmptyStage, explorerClasses as t } from "../../..";
import { fmt } from "../../../data";
import { RankBars } from "../../../instrument/TimeChart";
import { DWELLING_PLATES, Plate } from "../../../Plate";
import type { HousingV1 } from "../../load";
import s from "./stock.module.css";

type Place = HousingV1["dwellingTypes"]["places"][number];

type Props = {
  types: HousingV1["dwellingTypes"];
  placeId: string | null;
  /** Selected dwelling-type id (URL `stype`), or null when none. */
  typeId: string | null;
  onType: (id: string | null) => void;
  /** RankBars region row → Place control. */
  onPlace: (id: string) => void;
};

const TYPE_STYLE: Record<string, string> = {
  detached: "detached",
  "semi-detached": "semi",
  terraced: "terraced",
  "purpose-built-flat": "flat",
  other: "other",
};

const ENGLAND = "E92000001";

function shareOf(place: Place, typeId: string): number | null {
  const part = place.parts.find((p) => p.id === typeId);
  const sum = place.parts.reduce((a, p) => a + p.count, 0);
  if (!part || !(sum > 0)) return null;
  // Same denominator as the specimen cards (sum of drawn parts), not a silent mix with all-households.
  return part.count / sum;
}

function countOf(place: Place, typeId: string): number {
  return place.parts.find((p) => p.id === typeId)?.count ?? 0;
}

export function typesPlaceOptions(
  types: HousingV1["dwellingTypes"],
): { value: string; label: string }[] {
  return types.places.map((p) => ({ value: p.id, label: p.label }));
}

export function typesFoot(
  types: HousingV1["dwellingTypes"],
  placeId: string | null,
  typeId: string | null,
): {
  definition: string;
  method: string[];
  source: string;
  dataHref: string;
} {
  const place =
    types.places.find((p) => p.id === placeId) ?? types.places[0] ?? null;
  const focused =
    typeId != null
      ? place?.parts.find((p) => p.id === typeId) ??
        types.places[0]?.parts.find((p) => p.id === typeId)
      : null;
  return {
    definition:
      "How households live — detached, semi-detached, terraced, flats and other — Census 2021. Counts are households on Census Day, not MHCLG dwelling stock.",
    method: [
      place ? `Geography. ${place.label}.` : "",
      focused
        ? `Selected type. ${focused.label} — regional prevalence is that type’s share of households in each English region.`
        : "Select a type to see its share across English regions.",
      "Drawn to one scale: the same camera, ground and light for every type. Bars compare shares on a common scale.",
      "Do not compare household counts directly to Live Table 104 dwellings.",
    ].filter(Boolean),
    source: place
      ? `ONS – Census 2021 – TS044 – ${place.label} – 21 March 2021`
      : "ONS – Census 2021 – TS044 – England and Wales",
    dataHref: "/data#dwelling-types",
  };
}

export function TypesView({ types, placeId, typeId, onType, onPlace }: Props) {
  const places = types.places;
  const panelRef = useRef<HTMLElement>(null);

  const place = places.find((p) => p.id === placeId) ?? places[0] ?? null;
  const england = places.find((p) => p.id === ENGLAND) ?? null;

  const slices = useMemo(() => {
    if (!place) return [];
    const sum = place.parts.reduce((a, p) => a + p.count, 0);
    if (!(sum > 0)) return [];
    return place.parts.map((p) => ({
      ...p,
      share: p.count / sum,
      style: TYPE_STYLE[p.id] ?? "other",
    }));
  }, [place]);

  const focus =
    typeId && places.some((p) => p.parts.some((x) => x.id === typeId)) ? typeId : null;
  const focusLabel =
    places.flatMap((p) => p.parts).find((p) => p.id === focus)?.label ?? null;

  const regionRows = useMemo(() => {
    if (!focus) return [];
    return places
      .filter((p) => p.id.startsWith("E12"))
      .map((p) => {
        const share = shareOf(p, focus);
        return share == null
          ? null
          : {
              id: p.id,
              label: p.label.replace(/^Yorkshire and The Humber$/i, "Yorkshire & Humber"),
              v: share,
              active: place?.id === p.id,
            };
      })
      .filter((r): r is { id: string; label: string; v: number; active: boolean } => r != null)
      .sort((a, b) => b.v - a.v);
  }, [places, focus, place?.id]);

  const englandShare = focus && england ? shareOf(england, focus) : null;
  const placeShare = focus && place ? shareOf(place, focus) : null;
  const placeCount = focus && place ? countOf(place, focus) : 0;

  // Side panel slides in when a type is selected (instant under reduced motion).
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

  if (places.length === 0) {
    return (
      <EmptyStage label="In preparation">
        Census accommodation-type series is not loaded yet. No estimated figures.
      </EmptyStage>
    );
  }

  return (
    <div className={s.root}>
      <div className={s.typesLayout} data-open={focus ? "true" : undefined}>
        <ul
          className={s.specimens}
          aria-label={
            place
              ? `Household accommodation type, ${place.label}, Census 2021`
              : "Household accommodation type"
          }
        >
          {slices.map((slice) => {
            const plate = DWELLING_PLATES[slice.id as keyof typeof DWELLING_PLATES];
            const maxShare = Math.max(...slices.map((x) => x.share));
            const on = focus === slice.id;
            return (
              <li key={slice.id}>
                <button
                  type="button"
                  className={s.specimen}
                  data-active={focus == null || on ? "true" : "false"}
                  data-selected={on ? "true" : undefined}
                  onClick={() => onType(on ? null : slice.id)}
                  aria-pressed={on}
                  aria-label={`${slice.label}: ${fmt.pct(slice.share * 100, 1)} of households, ${fmt.count(slice.count)}`}
                >
                  {plate ? (
                    <Plate src={plate.src} fit="contain" className={s.specimenPlate} />
                  ) : (
                    <span className={s.specimenPlate} aria-hidden="true" />
                  )}
                  <span className={`bo-label ${s.specimenName}`}>{slice.label}</span>
                  <span className={`bo-fig ${s.specimenShare}`}>{fmt.pct(slice.share * 100, 1)}</span>
                  <span className={s.specimenBar} aria-hidden="true">
                    <i style={{ width: `${(slice.share / maxShare) * 100}%` }} />
                  </span>
                  <span className={s.specimenCount}>{fmt.countCompact(slice.count)} households</span>
                </button>
              </li>
            );
          })}
        </ul>

        {focus && focusLabel && (
          <aside
            ref={panelRef}
            className={s.typesPanel}
            aria-label={`${focusLabel} – regional prevalence`}
          >
            <button type="button" className={t.textButton} onClick={() => onType(null)}>
              Clear type
            </button>
            <h3 className={t.stageTitle}>
              {focusLabel} – share of households by region – Census 2021
            </h3>
            {place && placeShare != null && (
              <p className={s.typesPanelLead}>
                <span className="bo-fig">{fmt.pct(placeShare * 100, 1)}</span>
                <span className={s.typesPanelLeadMeta}>
                  {" "}
                  in {place.label}
                  {placeCount > 0 ? ` – ${fmt.countCompact(placeCount)} households` : ""}
                </span>
              </p>
            )}
            {regionRows.length === 0 ? (
              <EmptyStage label="No regional figures">Regional shares are not loaded for this type.</EmptyStage>
            ) : (
              <RankBars
                label={`${focusLabel} share of households by English region, Census 2021`}
                rows={regionRows}
                format={(v) => fmt.pct(v * 100, 1)}
                reference={
                  englandShare != null
                    ? { label: "England", v: englandShare }
                    : undefined
                }
                onSelect={(id) => onPlace(id)}
              />
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
