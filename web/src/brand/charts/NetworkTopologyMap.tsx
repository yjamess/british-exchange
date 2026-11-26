"use client";

/**
 * Invisible Grid pilot map — SSEN SEPD + SHEPD substations and EHV/EHV+ overhead lines
 * on InkMap (same basemap + place-name tabs as stations / fields). One electric ink:
 * hairline routes + open square substations. Not spare capacity. Not a national DNO atlas.
 */

import type * as MapLibre from "maplibre-gl";
import type { MapboxOverlay } from "@deck.gl/mapbox";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ReadoutCard } from "../instrument/ReadoutCard";
import type { SsenLine, SsenSubstation } from "../energy/networks-model";
import { InkMap, type InkMapHandle } from "../map/InkMap";
import { MAP_FONT, placeNames, type Ink } from "../map/ink";
import { loadDeck, siteIcons, type Deck, type SiteIcons } from "../map/sites";
import s from "./station-map.module.css";

/** Rough licence split for overhead lines (no owner field on the pin). */
const SHEPD_LAT_MIN = 54;

/**
 * Licence-area tabs so the dual SEPD/SHEPD pilot reads at national zoom.
 * Anchored just off the densest substation clusters so the deck overlay does not bury them.
 */
const LICENCE_LABELS: Record<"SEPD" | "SHEPD", { label: string; lon: number; lat: number }> = {
  SEPD: { label: "Southern England · SEPD", lon: 1.1, lat: 50.55 },
  SHEPD: { label: "North of Scotland · SHEPD", lon: -6.8, lat: 58.55 },
};

type Bounds = [[number, number], [number, number]];

export type NetworkTopologyMapProps = {
  substations: SsenSubstation[];
  lines: SsenLine[];
  label: string;
  /** Which SSEN licence areas are in view — drives the area tabs on the map. */
  area?: "all" | "SEPD" | "SHEPD";
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  /** @deprecated SVG coastline; coast comes from shared tiles. Ignored. */
  outline?: string;
};

function coord(lat: number, lon: number): string {
  return `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? "N" : "S"} ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? "E" : "W"}`;
}

export function lineInArea(line: SsenLine, area: "all" | "SEPD" | "SHEPD"): boolean {
  if (area === "all") return true;
  const mid = line.coordinates[Math.floor(line.coordinates.length / 2)];
  if (!mid) return false;
  const lat = mid[1]!;
  return area === "SHEPD" ? lat >= SHEPD_LAT_MIN : lat < SHEPD_LAT_MIN;
}

function lineFeatures(lines: SsenLine[], network: "EHV" | "EHV+"): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: lines
      .filter((line) => line.network_type === network && line.coordinates.length >= 2)
      .map((line) => ({
        type: "Feature" as const,
        properties: { id: line.id },
        geometry: { type: "LineString" as const, coordinates: line.coordinates },
      })),
  };
}

function featureBounds(subs: SsenSubstation[], lines: SsenLine[]): Bounds | null {
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;
  const push = (lon: number, lat: number) => {
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) return;
    minLon = Math.min(minLon, lon);
    minLat = Math.min(minLat, lat);
    maxLon = Math.max(maxLon, lon);
    maxLat = Math.max(maxLat, lat);
  };
  for (const p of subs) push(p.lon, p.lat);
  for (const line of lines) for (const [lon, lat] of line.coordinates) push(lon, lat);
  if (!Number.isFinite(minLon)) return null;
  const padLon = Math.max(0.35, (maxLon - minLon) * 0.08);
  const padLat = Math.max(0.25, (maxLat - minLat) * 0.08);
  return [
    [minLon - padLon, minLat - padLat],
    [maxLon + padLon, maxLat + padLat],
  ];
}

function around(p: SsenSubstation): Bounds {
  const d = 0.2;
  return [
    [p.lon - d, p.lat - d],
    [p.lon + d, p.lat + d],
  ];
}

function cardAt(el: HTMLElement | null, x: number, y: number): CSSProperties {
  const w = el?.clientWidth ?? 0;
  const h = el?.clientHeight ?? 0;
  const dx = x > w / 2 ? "calc(-100% - 14px)" : "14px";
  const dy = y > h / 2 ? "calc(-100% - 14px)" : "14px";
  return {
    left: x,
    top: y,
    right: "auto",
    bottom: "auto",
    transform: `translate(${dx}, ${dy})`,
    maxWidth: 300,
  };
}

const SIDE = 8;

function licenceFeatures(area: "all" | "SEPD" | "SHEPD"): GeoJSON.FeatureCollection {
  const keys = area === "all" ? (["SEPD", "SHEPD"] as const) : ([area] as const);
  return {
    type: "FeatureCollection",
    features: keys.map((k) => {
      const p = LICENCE_LABELS[k];
      return {
        type: "Feature" as const,
        properties: { label: p.label },
        geometry: { type: "Point" as const, coordinates: [p.lon, p.lat] },
      };
    }),
  };
}

export function NetworkTopologyMap({
  substations,
  lines,
  label,
  area = "all",
  selectedId,
  onSelect,
}: NetworkTopologyMapProps) {
  const handle = useRef<InkMapHandle>(null);
  const overlay = useRef<MapboxOverlay | null>(null);
  const deck = useRef<Deck | null>(null);
  const icons = useRef<SiteIcons | null>(null);
  const alive = useRef(true);
  const [ready, setReady] = useState(false);
  const [hover, setHover] = useState<{ site: SsenSubstation; x: number; y: number } | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const byId = useMemo(() => new Map(substations.map((p) => [p.id, p])), [substations]);
  const selected = selectedId ? byId.get(selectedId) : undefined;
  const home = useMemo(() => featureBounds(substations, lines), [substations, lines]);
  const ehv = useMemo(() => lineFeatures(lines, "EHV"), [lines]);
  const ehvPlus = useMemo(() => lineFeatures(lines, "EHV+"), [lines]);
  const showLines = lines.length > 0;
  const showSubs = substations.length > 0;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const licences = useMemo(() => licenceFeatures(area), [area]);

  const onLoad = (map: MapLibre.Map, ink: Ink) => {
    // Towns/cities from the basemap (same tabs as stations). Licence tabs sit above them.
    map.addLayer(placeNames(ink));
    map.addSource("ssen-licences", { type: "geojson", data: licences });
    // Larger than ordinary place tabs — these are the two reading anchors for the pilot.
    map.addLayer({
      id: "ssen-licences-names",
      source: "ssen-licences",
      type: "symbol",
      layout: {
        "text-field": ["get", "label"],
        "text-font": [MAP_FONT],
        "text-size": 12,
        "text-letter-spacing": 0.06,
        "text-transform": "uppercase",
        "text-allow-overlap": true,
        "icon-allow-overlap": true,
        "icon-image": "tab",
        "icon-text-fit": "both",
        "icon-text-fit-padding": [2, 6, 1, 6],
      },
      paint: { "text-color": ink.ink },
    });
    map.addSource("ssen-ehv", { type: "geojson", data: ehv });
    map.addSource("ssen-ehv-plus", { type: "geojson", data: ehvPlus });
    map.addLayer({
      id: "ssen-ehv",
      type: "line",
      source: "ssen-ehv",
      paint: {
        "line-color": ink.mix(0.4),
        "line-width": 1.1,
        "line-opacity": 0.95,
      },
    });
    map.addLayer({
      id: "ssen-ehv-plus",
      type: "line",
      source: "ssen-ehv-plus",
      paint: {
        "line-color": ink.ink,
        "line-width": 1.6,
        "line-opacity": 1,
      },
    });
    icons.current = siteIcons(ink.ink, ink.paper);
    void loadDeck().then((d) => {
      if (!alive.current || handle.current?.map() !== map) return;
      deck.current = d;
      overlay.current = new d.MapboxOverlay({ interleaved: false, layers: [] });
      map.addControl(overlay.current);
      setReady(true);
    });
  };

  useEffect(() => {
    const map = handle.current?.map();
    if (!ready || !map) return;
    const ehvSrc = map.getSource("ssen-ehv") as MapLibre.GeoJSONSource | undefined;
    const plusSrc = map.getSource("ssen-ehv-plus") as MapLibre.GeoJSONSource | undefined;
    const licSrc = map.getSource("ssen-licences") as MapLibre.GeoJSONSource | undefined;
    ehvSrc?.setData(ehv);
    plusSrc?.setData(ehvPlus);
    licSrc?.setData(licences);
  }, [ready, ehv, ehvPlus, licences]);

  useEffect(() => {
    const o = overlay.current;
    const d = deck.current;
    const ic = icons.current;
    if (!ready || !o || !d || !ic) return;
    const atlas = ic.atlas as unknown as string;
    const common = {
      iconAtlas: atlas,
      iconMapping: ic.mapping,
      getPosition: (p: SsenSubstation) => [p.lon, p.lat] as [number, number],
      sizeUnits: "pixels" as const,
      getSize: () => SIDE,
    };
    o.setProps({
      layers: [
        new d.IconLayer<SsenSubstation>({
          ...common,
          id: "ssen-subs",
          data: substations,
          getIcon: () => "open",
          pickable: true,
          onHover: (info) => {
            const canvas = handle.current?.map()?.getCanvas();
            if (canvas) canvas.style.cursor = info.object ? "pointer" : "";
            setHover(info.object ? { site: info.object, x: info.x, y: info.y } : null);
          },
          onClick: (info) => {
            if (info.object) onSelectRef.current?.(info.object.id);
          },
        }),
        new d.IconLayer<SsenSubstation>({
          ...common,
          id: "ssen-selected",
          data: selected ? [selected] : [],
          getIcon: () => "solid",
        }),
        new d.IconLayer<SsenSubstation>({
          ...common,
          id: "ssen-frame",
          data: selected ? [selected] : [],
          getIcon: () => "frame",
          getSize: () => SIDE + 12,
        }),
      ],
    });
  }, [ready, substations, selected]);

  // Fit the licence area when the filter set changes (not on every selection).
  const extentKey = useMemo(
    () =>
      `${substations.length}:${lines.length}:${substations[0]?.id ?? ""}:${lines[0]?.id ?? ""}`,
    [substations, lines],
  );
  useEffect(() => {
    if (!ready || !home || selectedId) return;
    handle.current?.fit(home, 8);
  }, [ready, extentKey, home, selectedId]);

  const flown = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !selected || !selectedId) return;
    if (flown.current === selectedId) return;
    flown.current = selectedId;
    handle.current?.fit(around(selected), 10);
  }, [ready, selected, selectedId]);
  useEffect(() => {
    if (!selectedId) flown.current = null;
  }, [selectedId]);

  const focus = hover?.site;
  const wellEl = handle.current?.map()?.getContainer() ?? null;

  return (
    <div className={s.wrap}>
      <div className={s.surface}>
        <div className={s.tools} role="group" aria-label="Map controls">
          <button type="button" className={s.toolBtn} onClick={() => handle.current?.zoomBy(1.5)} aria-label="Zoom in">
            +
          </button>
          <button type="button" className={s.toolBtn} onClick={() => handle.current?.zoomBy(1 / 1.5)} aria-label="Zoom out">
            −
          </button>
          <button
            type="button"
            className={s.toolBtn}
            onClick={() => (home ? handle.current?.fit(home, 8) : handle.current?.home())}
            aria-label="Reset view"
          >
            ⌂
          </button>
          <button
            type="button"
            className={s.toolBtnWide}
            onClick={() => selected && handle.current?.fit(around(selected), 10)}
            disabled={!selected}
          >
            Find
          </button>
        </div>
        <InkMap
          ref={handle}
          label={`${label}. Drag to pan, plus and minus to zoom, Home to reset, Find to centre the selected substation.`}
          className={s.inkPlot}
          bounds={home ?? undefined}
          roads="hair"
          onLoad={onLoad}
        >
          {focus && hover ? (
            <ReadoutCard
              head={focus.locality || focus.number || focus.id}
              style={cardAt(wellEl, hover.x, hover.y)}
              rows={[
                { label: "Type", value: focus.type },
                { label: "Owner", value: focus.owner },
                { label: "Coordinates", value: coord(focus.lat, focus.lon) },
              ]}
            />
          ) : null}
        </InkMap>
      </div>

      <div className={s.keyRow} aria-label="Network map key">
        <ul className={s.key}>
          {showLines ? (
            <>
              <li className={s.keyItem}>
                <span className={s.lineSwatch} data-weight="heavy" aria-hidden="true" />
                EHV+ overhead
              </li>
              <li className={s.keyItem}>
                <span className={s.lineSwatch} data-weight="light" aria-hidden="true" />
                EHV overhead
              </li>
            </>
          ) : null}
          {showSubs ? (
            <li className={s.keyItem}>
              <span className={s.swatch} data-kind="storage" aria-hidden="true" />
              Substation
            </li>
          ) : null}
        </ul>
      </div>
    </div>
  );
}
