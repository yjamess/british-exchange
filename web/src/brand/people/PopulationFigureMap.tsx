"use client";

/**
 * Where people live — The Changing Population. One standing figure per 10,000 usually resident
 * people, printed inside each local authority on InkMap (deck.gl IconLayer, people glyph plate,
 * one ink). Crowded places print dark, empty places light. Figures never travel: each area has a
 * fixed list of evenly spread spots (`people.population-figures`) and a year shows the first n,
 * n = round(population ÷ 10,000) from the Ready LA estimates. Spots are illustrative, not where
 * people live. Areas with no estimate on the boundary vintage print the "missing" hatch.
 * Parts reused: InkMap + station-map tools/key, Prices map timeline, ReadoutCard.
 */

import type * as MapLibre from "maplibre-gl";
import { useEffect, useMemo, useRef, useState } from "react";
import { PEOPLE_GLYPH_PLATES } from "../Plate";
import { ReadoutCard } from "../instrument/ReadoutCard";
import { InkMap, type InkMapHandle } from "../map/InkMap";
import { BEFORE_DATA, placeNames, type Ink } from "../map/ink";
import { PLACES, placeBounds } from "../map/places";
import { loadDeck, type Deck } from "../map/sites";
import m from "../charts/station-map.module.css";
import tl from "../housing/canvas/pricesMap.module.css";
import g from "../instrument/glyphRows.module.css";
import { explorerClasses as t } from "../template";
import type { PopulationAtlasPack, PopulationFiguresPack } from "./types";

type Overlay = InstanceType<Deck["MapboxOverlay"]>;
type Spot = { p: [number, number] };

const SRC = PEOPLE_GLYPH_PLATES.resident.src;
/** Ink bounds of the 192px glyph plate: the icon is the figure, not the plate. */
const BOX = { x: 64, y: 49, w: 64, h: 132 };
const MAPPING = { person: { x: BOX.x, y: BOX.y, width: BOX.w, height: BOX.h, anchorY: BOX.h, mask: true } };
/** Figure height on the ground; clamped so the whole UK still prints and close zooms stay legible. */
const FIGURE_M = 2400;
const MIN_PX = 4;
const MAX_PX = 34;
const PLAY_STEP_MS = 600;

const one = (code: string): MapLibre.FilterSpecification =>
  ["==", ["get", "code"], code] as unknown as MapLibre.FilterSpecification;

function rgb(css: string): [number, number, number] {
  const n = css.match(/\d+/g)?.map(Number) ?? [6, 24, 245];
  return [n[0]!, n[1]!, n[2]!];
}

function cardAt(el: HTMLElement | null, x: number, y: number) {
  const w = el?.clientWidth ?? 0;
  const h = el?.clientHeight ?? 0;
  return {
    left: x,
    top: y,
    right: "auto",
    bottom: "auto",
    transform: `translate(${x > w / 2 ? "calc(-100% - 14px)" : "14px"}, ${y > h / 2 ? "calc(-100% - 14px)" : "14px"})`,
    maxWidth: 300,
  };
}

export function figuresFor(population: number | undefined, per: number, spots: number): number {
  if (population == null || !Number.isFinite(population)) return 0;
  return Math.min(spots, Math.round(population / per));
}

export function PopulationFigureMap({
  figures,
  atlas,
  year,
  onYear,
  label,
  selected = "",
  onSelect,
}: {
  figures: PopulationFiguresPack;
  atlas: PopulationAtlasPack;
  year: number;
  onYear: (year: number) => void;
  label: string;
  /** LAD code from Find a place / table — map zooms and outlines it (RegionMap grammar). */
  selected?: string;
  onSelect?: (code: string | null) => void;
}) {
  const handle = useRef<InkMapHandle>(null);
  const overlay = useRef<Overlay | null>(null);
  const deck = useRef<Deck | null>(null);
  const inkRef = useRef<Ink | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const [ready, setReady] = useState(false);
  const [hover, setHover] = useState<{ code: string; x: number; y: number } | null>(null);

  const years = atlas.years;
  const [shown, setShown] = useState(year);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) setShown(year);
  }, [year, playing]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      const next = years[years.indexOf(shown) + 1];
      if (next == null) {
        setPlaying(false);
        onYear(shown);
      } else {
        setShown(next);
      }
    }, PLAY_STEP_MS);
    return () => window.clearTimeout(timer);
  }, [playing, shown, years, onYear]);

  const places = useMemo(() => new Map(atlas.places.map((p) => [p.code, p])), [atlas]);
  const noData = useMemo(() => figures.no_data.map((s) => s.split(" ")[0]!), [figures]);

  const data = useMemo(() => {
    const out: Spot[] = [];
    for (const [code, spots] of Object.entries(figures.areas)) {
      const n = figuresFor(places.get(code)?.population[String(shown)], figures.per_figure, spots.length);
      for (let k = 0; k < n; k += 1) out.push({ p: spots[k]! });
    }
    return out;
  }, [figures, places, shown]);

  const onLoad = (map: MapLibre.Map, ink: Ink) => {
    inkRef.current = ink;
    const layer = { source: "areas", "source-layer": "lad" } as const;
    const missing = ["in", ["get", "code"], ["literal", noData]] as unknown as MapLibre.FilterSpecification;
    map.addLayer({ id: "fig-hit", type: "fill", ...layer, paint: { "fill-color": ink.paper } }, BEFORE_DATA);
    map.addLayer({ id: "fig-missing", type: "fill", ...layer, filter: missing, paint: { "fill-pattern": "missing" } }, BEFORE_DATA);
    map.addLayer(
      { id: "fig-line", type: "line", ...layer, paint: { "line-color": ink.mix(0.18), "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.3, 9, 0.9] } },
      BEFORE_DATA,
    );
    map.addLayer({ id: "fig-hover", type: "line", ...layer, filter: one(""), paint: { "line-color": ink.ink, "line-width": 1.5 } });
    map.addLayer({ id: "fig-select-halo", type: "line", ...layer, filter: one(""), paint: { "line-color": ink.paper, "line-width": 4 } });
    map.addLayer({ id: "fig-select", type: "line", ...layer, filter: one(""), paint: { "line-color": ink.ink, "line-width": 2 } });
    map.addLayer(placeNames(ink));
    map.on("mousemove", "fig-hit", (e) => {
      const code = String(e.features?.[0]?.properties?.code ?? "");
      map.getCanvas().style.cursor = code ? "pointer" : "";
      setHover(code ? { code, x: e.point.x, y: e.point.y } : null);
    });
    map.on("mouseleave", "fig-hit", () => {
      map.getCanvas().style.cursor = "";
      setHover(null);
    });
    map.on("click", "fig-hit", (e) => {
      const code = String(e.features?.[0]?.properties?.code ?? "");
      if (!code) return;
      const choose = onSelectRef.current;
      if (!choose) return;
      choose(code === selectedRef.current ? null : code);
    });
    void loadDeck().then((d) => {
      if (handle.current?.map() !== map) return;
      deck.current = d;
      overlay.current = new d.MapboxOverlay({ interleaved: false, layers: [] });
      map.addControl(overlay.current as unknown as MapLibre.IControl);
      setReady(true);
    });
  };

  useEffect(() => {
    const d = deck.current;
    const o = overlay.current;
    const ink = inkRef.current;
    if (!ready || !d || !o || !ink) return;
    const color = rgb(ink.ink);
    o.setProps({
      layers: [
        new d.IconLayer<Spot>({
          id: "people",
          data,
          iconAtlas: SRC,
          iconMapping: MAPPING,
          getIcon: () => "person",
          getPosition: (s) => s.p,
          getColor: () => color,
          getSize: FIGURE_M,
          sizeUnits: "meters",
          sizeMinPixels: MIN_PX,
          sizeMaxPixels: MAX_PX,
        }),
      ],
    });
  }, [ready, data]);

  // Outline the chosen place (hover never replaces selection).
  useEffect(() => {
    const map = handle.current?.map();
    if (!ready || !map) return;
    const hoverCode = hover && hover.code !== selected ? hover.code : "";
    map.setFilter("fig-hover", one(hoverCode));
    map.setFilter("fig-select-halo", one(selected));
    map.setFilter("fig-select", one(selected));
  }, [ready, hover, selected]);

  // Zoom to the selected LA; home when cleared — same as RegionMap / AreaMap Find.
  useEffect(() => {
    if (!ready) return;
    const box = selected ? placeBounds(selected) : null;
    if (box) handle.current?.fit(box, 10);
    else handle.current?.home();
  }, [ready, selected]);

  const focus = hover ? places.get(hover.code) : undefined;
  const focusPop = focus?.population[String(shown)];
  const focusName = focus?.label ?? (hover && noData.includes(hover.code) ? "No estimate for this boundary" : "");
  const i = years.indexOf(shown);
  const canFind = Boolean(selected && PLACES[selected]);

  return (
    <div className={m.wrap}>
      <div className={m.surface}>
        <div className={m.tools} role="group" aria-label="Map controls">
          <button type="button" className={m.toolBtn} onClick={() => handle.current?.zoomBy(1.5)} aria-label="Zoom in">
            +
          </button>
          <button type="button" className={m.toolBtn} onClick={() => handle.current?.zoomBy(1 / 1.5)} aria-label="Zoom out">
            −
          </button>
          <button type="button" className={m.toolBtn} onClick={() => handle.current?.home()} aria-label="Reset view">
            ⌂
          </button>
          <button
            type="button"
            className={m.toolBtnWide}
            disabled={!canFind}
            onClick={() => {
              const box = placeBounds(selected);
              if (box) handle.current?.fit(box, 10);
            }}
          >
            Find
          </button>
        </div>
        <InkMap
          ref={handle}
          label={label}
          className={m.inkPlot}
          // Tall enough for Shetland to the Channel at home view.
          style={{ height: "min(92vh, 64rem)", minHeight: "min(80vh, 40rem)" }}
          roads="hair"
          onLoad={onLoad}
        >
          {hover && focusName ? (
            <ReadoutCard
              head={focusName}
              style={cardAt(handle.current?.map()?.getContainer() ?? null, hover.x, hover.y)}
              rows={
                focus && focusPop != null
                  ? [{ label: `People – ${shown}`, value: Math.round(focusPop).toLocaleString("en-GB") }]
                  : [{ label: "People", value: "Not published" }]
              }
            />
          ) : null}
        </InkMap>
      </div>

      <div className={tl.timeline} role="group" aria-label="Year">
        <div className={tl.timelineControls}>
          <button
            type="button"
            aria-label={playing ? "Pause" : "Play through the years"}
            onClick={() => {
              if (playing) {
                setPlaying(false);
                onYear(shown);
                return;
              }
              if (i >= years.length - 1) setShown(years[0]!);
              setPlaying(true);
            }}
          >
            {playing ? "Ⅱ" : "▷"}
          </button>
          <button type="button" disabled={i <= 0} onClick={() => onYear(years[i - 1]!)} aria-label="Previous year">
            ←
          </button>
          <output>{shown}</output>
          <button type="button" disabled={i >= years.length - 1} onClick={() => onYear(years[i + 1]!)} aria-label="Next year">
            →
          </button>
        </div>
        <input
          type="range"
          min={0}
          max={years.length - 1}
          value={Math.max(0, i)}
          aria-label="Year"
          aria-valuetext={String(shown)}
          onChange={(e) => {
            setPlaying(false);
            onYear(years[Number(e.target.value)]!);
          }}
        />
        <div className={tl.timeEnds}>
          <span>{years[0]}</span>
          <span>{years[years.length - 1]}</span>
        </div>
      </div>

      <div className={m.keyRow}>
        <ul className={m.key}>
          <li className={m.keyItem}>
            <i aria-hidden="true" className={g.cell} style={{ width: 9, height: 18, position: "relative" }}>
              <i
                className={g.glyph}
                style={{
                  position: "absolute",
                  left: -BOX.x * (18 / BOX.h),
                  top: -BOX.y * (18 / BOX.h),
                  width: 192 * (18 / BOX.h),
                  height: 192 * (18 / BOX.h),
                  maskImage: `url(${SRC})`,
                  WebkitMaskImage: `url(${SRC})`,
                }}
              />
            </i>
            Each figure – {figures.per_figure.toLocaleString("en-GB")} people
          </li>
          {noData.length > 0 && (
            <li className={m.keyItem}>
              <span className={m.swatch} data-kind="fossil" aria-hidden="true" />
              No estimate for this boundary
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}

/** Table side of Map | Table — areas and people; row click focuses the mid-year chart. */
export function PopulationFigureTable({
  figures,
  atlas,
  year,
  query = "",
  selected = "",
  onSelect,
}: {
  figures: PopulationFiguresPack;
  atlas: PopulationAtlasPack;
  year: number;
  query?: string;
  selected?: string;
  onSelect?: (code: string | null) => void;
}) {
  const first = atlas.years[0]!;
  const q = query.trim().toLowerCase();
  const rows = Object.entries(figures.areas)
    .map(([code]) => {
      const place = atlas.places.find((p) => p.code === code);
      const then = place?.population[String(first)];
      const now = place?.population[String(year)];
      return {
        code,
        name: place?.label ?? code,
        then,
        now,
        change: then && now != null ? ((now - then) / then) * 100 : null,
      };
    })
    .filter((r) => {
      // Chosen place collapses the list to that one row so the chart can rise.
      if (selected) return r.code === selected;
      if (!q) return true;
      return r.name.toLowerCase().includes(q) || r.code.toLowerCase() === q;
    })
    .sort((a, b) => (b.now ?? 0) - (a.now ?? 0));
  const n = (v: number | undefined) => (v == null ? "Not published" : Math.round(v).toLocaleString("en-GB"));
  const choose = (code: string) => onSelect?.(code === selected ? null : code);
  return (
    <div className={t.tableWrap}>
      <table className={t.table}>
        <thead>
          <tr>
            <th scope="col">Area</th>
            <th scope="col">People – {first}</th>
            <th scope="col">People – {year}</th>
            <th scope="col">Change</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.code}
              aria-selected={r.code === selected}
              data-active={r.code === selected ? "true" : undefined}
              style={
                r.code === selected
                  ? { boxShadow: "inset 3px 0 0 var(--bo-ink)" }
                  : undefined
              }
            >
              <th scope="row">
                {onSelect ? (
                  <button type="button" className={t.textButton} onClick={() => choose(r.code)}>
                    {r.name}
                  </button>
                ) : (
                  r.name
                )}
              </th>
              <td>{n(r.then)}</td>
              <td>{n(r.now)}</td>
              <td>{r.change == null ? "—" : `${r.change > 0 ? "+" : r.change < 0 ? "−" : ""}${Math.abs(r.change).toFixed(1)}%`}</td>
            </tr>
          ))}
          {!selected &&
            !q &&
            figures.no_data.map((s) => (
              <tr key={s}>
                <th scope="row">{s.split(" ").slice(1).join(" ")}</th>
                <td colSpan={3}>No estimate for this boundary yet</td>
              </tr>
            ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={4}>No local authorities match that search.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
