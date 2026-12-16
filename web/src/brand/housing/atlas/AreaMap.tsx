"use client";

import type * as MapLibre from "maplibre-gl";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { InkMap, type InkMapHandle } from "../../map/InkMap";
import { BEFORE_DATA, placeNames, tilesUrl, toneMatch, type Ink } from "../../map/ink";
import { PLACES, type Place } from "../../map/places";
import type { Area, MapShape, Mode } from "./model";
import { band, breaks, formatValue, valueAt } from "./model";
import s from "./atlas.module.css";

/**
 * Choropleth of local authorities on InkMap: ONS December 2025 full-resolution boundaries
 * (or the set passed as `boundaries`),
 * stepped solid tones by band, borders knocked out in paper, town names on paper tabs.
 * Ink outline = selection; Union dash = compare. Only the councils in `shapes` are drawn.
 */

type Bounds = [[number, number], [number, number]];

/**
 * An alternative set of council boundaries for one map. Leave it out and AreaMap draws the shared
 * December 2025 set (Housing, Regions and the other People domains). Pass it and the map draws
 * these tiles instead, and looks up each council's bounds in `places`.
 */
export type AreaBoundaries = {
  /** Tile file (layer `lad`, with `code` on each feature), for example "boundaries-2021". */
  tiles: "boundaries-2021";
  /** Council code → bounds and label point, same shape as the shared places file. */
  places: Record<string, Place>;
};

function boundsOf(codes: string[], places: Record<string, Place>): Bounds | undefined {
  let w = 180, so = 90, e = -180, n = -90;
  for (const code of codes) {
    const p = places[code];
    if (!p) continue;
    w = Math.min(w, p.bounds[0]);
    so = Math.min(so, p.bounds[1]);
    e = Math.max(e, p.bounds[2]);
    n = Math.max(n, p.bounds[3]);
  }
  return w < e ? [[w, so], [e, n]] : undefined;
}

const none = ["==", ["get", "code"], ""] as const;
const one = (code: string) => ["==", ["get", "code"], code] as unknown as MapLibre.FilterSpecification;
const inCodes = (codes: string[]) => ["in", ["get", "code"], ["literal", codes]] as unknown as MapLibre.FilterSpecification;

export function AreaMap({
  shapes,
  areas,
  month,
  measure,
  mode,
  selected,
  comparison,
  onSelect,
  compact = false,
  flow = false,
  coverage = "Local authorities – UK",
  mapLabel = "Interactive map of UK local-authority housing data",
  hoverOnly = false,
  boundaries,
}: {
  shapes: MapShape[];
  areas: Area[];
  month: number;
  measure: string;
  mode: Mode;
  /** One council code, or several that are one place on the map (Cornwall and the Isles of Scilly on People › Health). */
  selected: string | string[];
  comparison: string;
  onSelect: (code: string) => void;
  /** Shorter surface for embedding in the housing explorer stage. */
  compact?: boolean;
  /** Size the map from its drawing, in normal flow. Use this inside a column that also has a legend. */
  flow?: boolean;
  /** Caption for the places actually drawn. Displacement is England, not the UK. */
  coverage?: string;
  /** Accessible name of the map. */
  mapLabel?: string;
  /**
   * Stage rule: map chrome is the OSM credit only; geography and measure sit on the Stage title.
   * When true, the caption shows only while a place is hovered (its name and value), never the
   * fixed coverage line or instruction. Housing keeps the default until it is brought into line.
   */
  hoverOnly?: boolean;
  /**
   * Draw a different boundary set (the Census 2021 councils on People › Households) instead of the
   * shared December 2025 one. Optional: when omitted nothing changes. Like the map style, it is read
   * once when the map is created, so it must stay the same for the life of the map.
   */
  boundaries?: AreaBoundaries;
}) {
  const uid = useId().replace(/:/g, "");
  const handle = useRef<InkMapHandle>(null);
  const inkRef = useRef<Ink | null>(null);
  const [ready, setReady] = useState(false);
  const [hover, setHover] = useState("");
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // A string stays a single code; a list is the several shapes of one place. `selectedKey` is the stable form.
  const selectedKey = Array.isArray(selected) ? selected.join("|") : selected;
  const selectedCodes = useMemo(() => selectedKey.split("|"), [selectedKey]);
  const codes = useMemo(() => shapes.map((sh) => sh.code), [shapes]);
  const names = useMemo(() => new Map(shapes.map((sh) => [sh.code, sh.name])), [shapes]);
  const places = boundaries?.places ?? PLACES;
  const home = useMemo(() => boundsOf(codes, places), [codes, places]);
  const byCode = useMemo(() => new Map(areas.map((area) => [area.code, area])), [areas]);
  const thresholds = useMemo(() => breaks(measure, mode), [measure, mode]);
  const bands = useMemo(() => {
    const out: Record<string, number | null> = {};
    for (const code of codes) out[code] = band(valueAt(byCode.get(code), month, mode), thresholds);
    return out;
  }, [codes, byCode, month, mode, thresholds]);

  const onLoad = (map: MapLibre.Map, ink: Ink) => {
    inkRef.current = ink;
    const union = getComputedStyle(map.getContainer()).getPropertyValue("--bo-union").trim() || "#012169";
    // Default: the shared "areas" source (December 2025 tiles, already in the base style).
    // With `boundaries`: add the 2021 tiles as their own source and draw from that. The base style's
    // "areas" source stays for the dashed nation borders, which did not change between 2021 and 2025.
    const source = boundaries ? "areas-2021" : "areas";
    if (boundaries) {
      map.addSource(source, { type: "vector", url: tilesUrl(boundaries.tiles), promoteId: { lad: "code" } });
    }
    const layer = { source, "source-layer": "lad" } as const;
    map.addLayer({ id: "area-fill", type: "fill", ...layer, filter: none as unknown as MapLibre.FilterSpecification, paint: { "fill-color": ink.paper } }, BEFORE_DATA);
    map.addLayer({ id: "area-missing", type: "fill", ...layer, filter: none as unknown as MapLibre.FilterSpecification, paint: { "fill-pattern": "missing" } }, BEFORE_DATA);
    map.addLayer(
      {
        id: "area-line",
        type: "line",
        ...layer,
        filter: none as unknown as MapLibre.FilterSpecification,
        paint: { "line-color": ink.paper, "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.4, 9, 1.2] },
      },
      BEFORE_DATA,
    );
    map.addLayer({ id: "area-hover", type: "line", ...layer, filter: one(""), paint: { "line-color": ink.ink, "line-width": 1.5 } });
    map.addLayer({ id: "area-compare-halo", type: "line", ...layer, filter: one(""), paint: { "line-color": ink.paper, "line-width": 4 } });
    map.addLayer({ id: "area-compare", type: "line", ...layer, filter: one(""), paint: { "line-color": union, "line-width": 1.75, "line-dasharray": [2.5, 1.5] } });
    map.addLayer({ id: "area-select-halo", type: "line", ...layer, filter: one(""), paint: { "line-color": ink.paper, "line-width": 4 } });
    map.addLayer({ id: "area-select", type: "line", ...layer, filter: one(""), paint: { "line-color": ink.ink, "line-width": 2 } });
    map.addLayer(placeNames(ink));
    map.on("mousemove", "area-fill", (e) => {
      const code = String(e.features?.[0]?.properties?.code ?? "");
      map.getCanvas().style.cursor = code ? "pointer" : "";
      setHover(code);
    });
    map.on("mouseleave", "area-fill", () => {
      map.getCanvas().style.cursor = "";
      setHover("");
    });
    map.on("click", "area-fill", (e) => {
      const code = String(e.features?.[0]?.properties?.code ?? "");
      if (code) onSelectRef.current(code);
    });
    setReady(true);
  };

  // Which councils this instrument draws.
  useEffect(() => {
    const map = handle.current?.map();
    if (!ready || !map) return;
    const inSet = ["in", ["get", "code"], ["literal", codes]] as unknown as MapLibre.FilterSpecification;
    map.setFilter("area-fill", inSet);
    map.setFilter("area-line", inSet);
  }, [ready, codes]);

  // Tones (play path only swaps one paint expression).
  useEffect(() => {
    const map = handle.current?.map();
    const ink = inkRef.current;
    if (!ready || !map || !ink) return;
    map.setPaintProperty("area-fill", "fill-color", toneMatch(bands, ink));
    const missing = Object.entries(bands)
      .filter(([, b]) => b == null)
      .map(([c]) => c);
    map.setFilter("area-missing", ["in", ["get", "code"], ["literal", missing]] as unknown as MapLibre.FilterSpecification);
  }, [ready, bands]);

  useEffect(() => {
    const map = handle.current?.map();
    if (!ready || !map) return;
    map.setFilter("area-hover", one(hover && !selectedCodes.includes(hover) ? hover : ""));
    const cmp = comparison && !selectedCodes.includes(comparison) ? comparison : "";
    map.setFilter("area-compare-halo", one(cmp));
    map.setFilter("area-compare", one(cmp));
    // One code keeps the original single-code filter; several outline every part.
    const outline = selectedCodes.length === 1 ? one(selectedCodes[0]!) : inCodes(selectedCodes);
    map.setFilter("area-select-halo", outline);
    map.setFilter("area-select", outline);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `selectedKey` stands in for `selectedCodes`
  }, [ready, hover, selectedKey, comparison]);

  const focusPlace = () => {
    const box = boundsOf(selectedCodes, places);
    if (box) handle.current?.fit(box);
  };

  const highlightedName = hover ? names.get(hover) : undefined;

  return (
    <div className={`${s.mapSurface} ${compact ? s.mapSurfaceCompact : ""} ${flow ? s.mapSurfaceFlow : ""}`}>
      {hoverOnly ? (
        highlightedName ? (
          <div className={s.mapCaption}>
            <span>{`${highlightedName} – ${formatValue(valueAt(byCode.get(hover), month, mode), measure, mode)}`}</span>
          </div>
        ) : null
      ) : (
        <div className={s.mapCaption}>
          <span className="bo-label">{coverage}</span>
          <span>
            {highlightedName
              ? `${highlightedName} – ${formatValue(valueAt(byCode.get(hover), month, mode), measure, mode)}`
              : "Select a place to update the record"}
          </span>
        </div>
      )}

      <div className={s.mapTools} role="group" aria-label="Map controls">
        <button type="button" className={s.toolBtn} onClick={() => handle.current?.zoomBy(1.5)} aria-label="Zoom in">
          +
        </button>
        <button type="button" className={s.toolBtn} onClick={() => handle.current?.zoomBy(1 / 1.5)} aria-label="Zoom out">
          −
        </button>
        <button type="button" className={s.toolBtn} onClick={() => handle.current?.home()} aria-label="Reset view">
          ⌂
        </button>
        <button type="button" className={s.toolBtnWide} onClick={focusPlace} disabled={!selectedCodes.some((c) => codes.includes(c))}>
          Find
        </button>
      </div>

      <InkMap ref={handle} label={mapLabel} className={s.mapSvg} bounds={home} onLoad={onLoad} />
      <p id={`${uid}-instructions`} className={s.mapFoot}>
        Drag to pan – + / − or two fingers to zoom – click a place to update focus. Home resets the view.
      </p>
    </div>
  );
}
