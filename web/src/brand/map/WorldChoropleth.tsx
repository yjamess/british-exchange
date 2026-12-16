"use client";

/**
 * World-country choropleth — Natural Earth 110m paths, same grammar as InkMap RegionMap
 * (engraved sea, stepped solid tones, paper borders, paper name tabs, ink selection).
 * Stays SVG: the InkMap basemap is UK-only. Prefer `size="wide"` on explorer stages.
 */

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { BandScreenDefs } from "./BandScreen";
import { MapLegend } from "./MapLegend";
import { band, equalBreaks } from "./model";
import s from "./map.module.css";
import display from "./world-countries-display.json";

export type WorldCountryShape = {
  id: string;
  name: string;
  path: string;
  bounds: [number, number, number, number];
  label: [number, number];
};

export type WorldCountryDatum = { id: string; value: number | null; display: string };

/**
 * One arc runs from `id` (an ISO3 country) to the United Kingdom.
 * Only draw arcs where the published series is a flow from that country to the UK.
 */
export type WorldArc = { id: string; value: number };

const UK_ID = "GBR";

export const WORLD_COUNTRY_SHAPES = display.shapes as WorldCountryShape[];

const VB_W = (display.viewBox as number[])[2] ?? 960;
const VB_H = (display.viewBox as number[])[3] ?? 480;
const HOME = { x: 0, y: 0, z: 1 };
const CX = VB_W / 2;
const CY = VB_H / 2;

/** Reading size on screen (CSS px under counter-scale) — mono tab size matches areaNames. */
const LABEL_PX = 11;
const LABEL_VALUE_PX = 11;

/** Max partner name tabs on the idle map — denser than this becomes unreadable. */
const LABEL_CAP = 10;

/**
 * Centroids that land in the ocean / on a neighbour / across the dateline.
 * Keep the tag on the country people mean.
 */
const LABEL_AT: Record<string, [number, number]> = {
  RUS: [580, 70],
  USA: [200, 128],
  CAN: [220, 80],
  FRA: [478, 118],
  NOR: [510, 52],
  NLD: [493.5, 104.5],
  BEL: [488, 116],
  GBR: [470, 100],
  IRL: [456, 105],
  QAT: [622, 202],
  ARE: [622, 200],
  KWT: [608, 185],
  BHR: [612, 192],
  OMN: [630, 215],
  SAU: [600, 200],
  DZA: [480, 175],
  LBY: [520, 175],
  EGY: [555, 185],
  NGA: [505, 248],
  AGO: [512, 290],
  COD: [530, 265],
  COG: [518, 260],
  IDN: [740, 265],
  AUS: [800, 320],
  CHN: [720, 155],
  IND: [665, 200],
  BRA: [320, 280],
  VEN: [300, 230],
  COL: [285, 240],
  MEX: [195, 175],
  PER: [275, 280],
  TTO: [305, 230],
  ESP: [465, 140],
  PRT: [448, 145],
  ITA: [510, 140],
  DEU: [505, 110],
  POL: [530, 105],
  TUR: [565, 145],
  IRN: [600, 165],
  IRQ: [585, 170],
  KAZ: [640, 110],
  AZE: [590, 140],
};

/** Sentence-case short names for the paper tags. */
const SHORT_NAME: Record<string, string> = {
  USA: "United States",
  RUS: "Russia",
  GBR: "United Kingdom",
  ARE: "UAE",
  COD: "DR Congo",
  COG: "Congo",
  DOM: "Dominican Rep.",
  PNG: "Papua N.G.",
  TTO: "Trinidad & Tobago",
  BIH: "Bosnia",
  CZE: "Czechia",
  SVK: "Slovakia",
  GNQ: "Eq. Guinea",
  KOR: "South Korea",
  IRN: "Iran",
  VEN: "Venezuela",
  TWN: "Taiwan",
};

function shortName(shape: WorldCountryShape): string {
  return SHORT_NAME[shape.id] ?? shape.name;
}

function unionBounds(shapes: WorldCountryShape[]): [number, number, number, number] | null {
  if (!shapes.length) return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const sh of shapes) {
    const [a, b, c, d] = sh.bounds;
    // Skip pathological wrap (Russia spans the full frame).
    if (c - a > VB_W * 0.85) continue;
    x0 = Math.min(x0, a);
    y0 = Math.min(y0, b);
    x1 = Math.max(x1, c);
    y1 = Math.max(y1, d);
  }
  if (!Number.isFinite(x0) || x1 <= x0) return null;
  // Pad so labels have room.
  const padX = Math.max(28, (x1 - x0) * 0.12);
  const padY = Math.max(24, (y1 - y0) * 0.14);
  return [
    Math.max(0, x0 - padX),
    Math.max(0, y0 - padY),
    Math.min(VB_W, x1 + padX),
    Math.min(VB_H, y1 + padY),
  ];
}

function viewForBounds(
  bounds: [number, number, number, number],
  { maxZ = 4.5, fill = 0.78 }: { maxZ?: number; fill?: number } = {},
): typeof HOME {
  const [x0, y0, x1, y1] = bounds;
  const w = Math.max(40, x1 - x0);
  const h = Math.max(30, y1 - y0);
  const z = Math.min(maxZ, Math.max(1, Math.min((VB_W * fill) / w, (VB_H * fill) / h)));
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return { x: CX - cx * z, y: CY - cy * z, z };
}

/** Focus box for selection — overseas fragments (FRA) and dateline wraps (RUS) spoil raw bounds. */
function focusBounds(shape: WorldCountryShape): [number, number, number, number] {
  const [x0, y0, x1, y1] = shape.bounds;
  const wide = x1 - x0 > VB_W * 0.45 || y1 - y0 > VB_H * 0.45;
  if (!wide) return shape.bounds;
  const [lx, ly] = LABEL_AT[shape.id] ?? shape.label;
  const rw = Math.min(90, Math.max(48, (x1 - x0) * 0.08));
  const rh = Math.min(70, Math.max(36, (y1 - y0) * 0.08));
  return [
    Math.max(0, lx - rw),
    Math.max(0, ly - rh),
    Math.min(VB_W, lx + rw),
    Math.min(VB_H, ly + rh),
  ];
}

/** Paper tab + mono name — same reading as InkMap `placeNames` / `areaNames`. */
function CountryTag({
  name,
  value,
  fontSize,
  valueSize,
  emphasis,
}: {
  name: string;
  value?: string;
  fontSize: number;
  valueSize: number;
  emphasis?: boolean;
}) {
  const lines = value ? [name, value] : [name];
  const lineHeight = fontSize * 1.2;
  const longest = Math.max(...lines.map((l) => l.length), 1);
  const tagW = longest * fontSize * 0.62 + (value ? 16 : 12);
  const tagH = lines.length * lineHeight + (value ? 10 : 8);
  return (
    <g pointerEvents="none">
      <rect
        x={-tagW / 2}
        y={-tagH / 2}
        width={tagW}
        height={tagH}
        rx={0}
        fill="var(--bo-paper)"
        stroke={emphasis ? "var(--bo-ink)" : "var(--bo-ink-20)"}
        strokeWidth={emphasis ? 1.25 : 1}
      />
      <text
        x={0}
        y={value ? -lineHeight * 0.3 + fontSize * 0.35 : fontSize * 0.35}
        textAnchor="middle"
        fill="var(--bo-ink)"
        className={s.worldPlaceLabel}
        style={{ fontSize }}
      >
        {name}
      </text>
      {value ? (
        <text
          x={0}
          y={lineHeight * 0.55 + valueSize * 0.35}
          textAnchor="middle"
          fill="var(--bo-ink)"
          className={s.worldValueLabel}
          style={{ fontSize: valueSize }}
        >
          {value}
        </text>
      ) : null}
    </g>
  );
}

export function WorldChoropleth({
  data,
  selected,
  onSelect,
  label,
  legendFormat,
  legendUnit,
  size = "wide",
  emptyCaption = "Select a country",
  arcs,
}: {
  data: WorldCountryDatum[];
  selected: string | null;
  onSelect: (id: string) => void;
  label: string;
  legendFormat: (v: number) => string;
  legendUnit?: string;
  /** `wide` for explorer stages; `panel` / `stage` keep a shorter frame. */
  size?: "panel" | "stage" | "wide";
  emptyCaption?: string;
  /** Optional flows from each country to the United Kingdom, drawn as ink arcs. */
  arcs?: WorldArc[];
}) {
  const uid = useId().replace(/:/g, "");
  const svg = useRef<SVGSVGElement>(null);
  const [view, setView] = useState(HOME);
  const [hover, setHover] = useState("");
  /** Screen-pixel drag origin — avoids CTM drift while the SVG is letterboxed. */
  const drag = useRef<{ cx: number; cy: number; origin: typeof HOME; moved: boolean } | null>(null);
  const panMoved = useRef(false);
  const viewRef = useRef(view);
  viewRef.current = view;

  const byId = useMemo(() => new Map(data.map((d) => [d.id, d])), [data]);
  const valuedShapes = useMemo(
    () =>
      WORLD_COUNTRY_SHAPES.filter((sh) => {
        const d = byId.get(sh.id);
        return d != null && d.value != null && Number.isFinite(d.value);
      }),
    [byId],
  );

  const dataHome = useMemo(() => {
    const bounds = unionBounds(valuedShapes);
    return bounds ? viewForBounds(bounds, { maxZ: 2.4, fill: 0.86 }) : HOME;
  }, [valuedShapes]);
  const dataHomeRef = useRef(dataHome);
  dataHomeRef.current = dataHome;
  /** Stable key so year/flow remounts reframe without resetting mid-pan on new object identity. */
  const partnerExtentKey = useMemo(
    () => valuedShapes.map((sh) => sh.id).sort().join(","),
    [valuedShapes],
  );

  const thresholds = useMemo(
    () => equalBreaks(data.map((d) => d.value).filter((v): v is number => v != null && Number.isFinite(v))),
    [data],
  );
  const bands = useMemo(
    () => WORLD_COUNTRY_SHAPES.map((sh) => band(byId.get(sh.id)?.value ?? null, thresholds)),
    [byId, thresholds],
  );

  const labelIds = useMemo(() => {
    const ranked = [...valuedShapes].sort(
      (a, b) => Math.abs(byId.get(b.id)!.value!) - Math.abs(byId.get(a.id)!.value!),
    );
    const ids = new Set(ranked.slice(0, LABEL_CAP).map((sh) => sh.id));
    if (selected) ids.add(selected);
    if (hover) ids.add(hover);
    return ids;
  }, [valuedShapes, byId, selected, hover]);

  /** viewBox units per CSS pixel, accounting for preserveAspectRatio meet letterboxing. */
  const screenToVb = (svgEl: SVGSVGElement) => {
    const rect = svgEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return 1;
    const elAspect = rect.width / rect.height;
    const vbAspect = VB_W / VB_H;
    return elAspect > vbAspect ? VB_H / rect.height : VB_W / rect.width;
  };

  const zoom = (factor: number) =>
    setView((v) => {
      const z = Math.min(10, Math.max(1, v.z * factor));
      if (z <= 1.02) return dataHomeRef.current;
      return { x: CX - ((CX - v.x) * z) / v.z, y: CY - ((CY - v.y) * z) / v.z, z };
    });

  const goHome = () => setView(dataHomeRef.current);

  // Zoom to selection only when the selected country changes.
  useEffect(() => {
    if (!selected) {
      setView(dataHomeRef.current);
      return;
    }
    const shape = WORLD_COUNTRY_SHAPES.find((sh) => sh.id === selected);
    if (!shape) {
      setView(dataHomeRef.current);
      return;
    }
    setView(viewForBounds(focusBounds(shape), { maxZ: 5.5, fill: 0.55 }));
  }, [selected]);

  // Reframe to partner extent when the valued set changes and nothing is selected.
  useEffect(() => {
    if (selected) return;
    setView(dataHomeRef.current);
  }, [partnerExtentKey, selected]);

  /** Arc geometry in viewBox units. Widths are set in screen pixels (non-scaling stroke). */
  const arcGeom = useMemo(() => {
    if (!arcs || arcs.length === 0) return [];
    const uk = WORLD_COUNTRY_SHAPES.find((sh) => sh.id === UK_ID);
    if (!uk) return [];
    const max = Math.max(...arcs.map((a) => a.value), 1);
    const [ux, uy] = uk.label;
    return arcs.flatMap((arc) => {
      const origin = WORLD_COUNTRY_SHAPES.find((sh) => sh.id === arc.id);
      if (!origin || arc.value <= 0) return [];
      const [x1, y1] = origin.label;
      const mx = (x1 + ux) / 2;
      const my = (y1 + uy) / 2;
      // Lift the control point above the chord so the arc reads as a flow, not a straight line.
      const lift = Math.hypot(ux - x1, uy - y1) * 0.3;
      return [
        {
          id: arc.id,
          x1,
          y1,
          d: `M${x1} ${y1} Q${mx} ${my - lift} ${ux} ${uy}`,
          width: 1.5 + 5 * Math.sqrt(arc.value / max),
        },
      ];
    });
  }, [arcs]);

  const hoverShape = hover ? WORLD_COUNTRY_SHAPES.find((sh) => sh.id === hover) : undefined;
  const selectShape = selected ? WORLD_COUNTRY_SHAPES.find((sh) => sh.id === selected) : undefined;
  const hoverData = hover ? byId.get(hover) : undefined;
  const selectData = selectShape ? byId.get(selectShape.id) : undefined;

  const focusShape = hoverShape ?? selectShape;
  const focusData = hoverShape ? hoverData : selectData;
  // RegionMap grammar: name – formatted value (never name – name – value).
  const caption = focusShape
    ? `${shortName(focusShape)} – ${
        focusData?.value != null && Number.isFinite(focusData.value)
          ? legendFormat(focusData.value)
          : "no data"
      }`
    : valuedShapes.length
      ? `${valuedShapes.length} partner countr${valuedShapes.length === 1 ? "y" : "ies"}`
      : emptyCaption;

  return (
    <div
      className={`${s.mapSurfaceRegion} ${s.mapSurfaceWorld} ${size === "stage" ? s.mapSurfaceStage : ""} ${size === "wide" ? s.mapSurfaceWide : ""}`}
    >
      <div className={s.mapCaption}>
        <span>{caption}</span>
      </div>

      <div className={s.mapFrame}>
        <div className={s.mapTools} role="group" aria-label="Map controls">
          <button type="button" className={s.toolBtn} onClick={() => zoom(1.35)} aria-label="Zoom in">
            +
          </button>
          <button type="button" className={s.toolBtn} onClick={() => zoom(1 / 1.35)} aria-label="Zoom out">
            −
          </button>
          <button type="button" className={s.toolBtn} onClick={goHome} aria-label="Reset view">
            ⌂
          </button>
        </div>

        <svg
          ref={svg}
          className={`${s.mapSvg} ${s.worldSvg}`}
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          preserveAspectRatio="xMidYMid meet"
          role="group"
          aria-label={label}
          tabIndex={0}
          onKeyDown={(e) => {
            if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "=", "-", "Home"].includes(e.key)) {
              e.preventDefault();
            }
            if (e.key === "+" || e.key === "=") zoom(1.35);
            else if (e.key === "-") zoom(1 / 1.35);
            else if (e.key === "Home") goHome();
            else if (e.key.startsWith("Arrow"))
              setView((v) => ({
                ...v,
                x: v.x + (e.key === "ArrowLeft" ? 36 : e.key === "ArrowRight" ? -36 : 0),
                y: v.y + (e.key === "ArrowUp" ? 36 : e.key === "ArrowDown" ? -36 : 0),
              }));
          }}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            drag.current = {
              cx: e.clientX,
              cy: e.clientY,
              origin: viewRef.current,
              moved: false,
            };
            panMoved.current = false;
          }}
          onPointerMove={(e) => {
            if (!drag.current || !svg.current) return;
            const d = drag.current;
            const screenDx = e.clientX - d.cx;
            const screenDy = e.clientY - d.cy;
            if (Math.hypot(screenDx, screenDy) > 6) {
              d.moved = true;
              panMoved.current = true;
              svg.current.setPointerCapture(e.pointerId);
            }
            if (!d.moved) return;
            const scale = screenToVb(svg.current);
            setView({
              ...d.origin,
              x: d.origin.x + screenDx * scale,
              y: d.origin.y + screenDy * scale,
            });
          }}
          onPointerUp={(e) => {
            drag.current = null;
            if (svg.current?.hasPointerCapture(e.pointerId)) svg.current.releasePointerCapture(e.pointerId);
          }}
          onPointerCancel={() => {
            drag.current = null;
          }}
          onPointerLeave={() => {
            // Clear only when leaving the SVG. Clearing on each path's mouseLeave
            // blanked hover for a frame between neighbours and made the outline flicker.
            setHover("");
          }}
        >
          <defs>
            {/* Engraved sea — same print idea as InkMap `sea` (horizontal hairlines). */}
            <pattern id={`${uid}-sea`} width={4} height={4} patternUnits="userSpaceOnUse">
              <rect width={4} height={4} fill="var(--bo-paper)" />
              <line
                x1={0}
                y1={1}
                x2={4}
                y2={1}
                stroke="var(--bo-ink)"
                strokeWidth={0.45}
                strokeOpacity={0.22}
              />
            </pattern>
          </defs>
          <rect x={0} y={0} width={VB_W} height={VB_H} fill={`url(#${uid}-sea)`} />
          <BandScreenDefs idPrefix={uid} zoom={view.z} />
          <g transform={`translate(${view.x} ${view.y}) scale(${view.z})`}>
            {WORLD_COUNTRY_SHAPES.map((shape, i) => {
              const bucket = bands[i]!;
              const d = byId.get(shape.id);
              const hasData = d != null && d.value != null;
              return (
                <path
                  key={shape.id}
                  d={shape.path}
                  // Tones for partners; other countries stay paper (context, not missing-slash).
                  fill={bucket === null ? "var(--bo-paper)" : `url(#${uid}-band-${bucket})`}
                  fillRule="evenodd"
                  stroke={hasData ? "var(--bo-paper)" : "var(--bo-ink-20)"}
                  strokeWidth={hasData ? 0.9 : 0.4}
                  vectorEffect="non-scaling-stroke"
                  className={hasData ? s.area : undefined}
                  style={hasData ? undefined : { cursor: "default", pointerEvents: "none" }}
                  onPointerEnter={() => {
                    if (hasData) setHover(shape.id);
                  }}
                  onClick={() => {
                    if (!panMoved.current && hasData) onSelect(shape.id);
                  }}
                >
                  <title>
                    {`${shortName(shape)}: ${
                      d?.value != null ? legendFormat(d.value) : d?.display ?? "no data"
                    }`}
                  </title>
                </path>
              );
            })}

            {hoverShape && (
              <path
                d={hoverShape.path}
                fill="none"
                stroke="var(--bo-ink)"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />
            )}
            {selectShape && (
              <g pointerEvents="none">
                <path
                  d={selectShape.path}
                  fill="none"
                  stroke="var(--bo-paper)"
                  strokeWidth="4"
                  vectorEffect="non-scaling-stroke"
                />
                <path
                  d={selectShape.path}
                  fill="none"
                  stroke="var(--bo-ink)"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            )}

            {arcGeom.length > 0 && (
              <g pointerEvents="none" aria-hidden="true">
                {arcGeom.map((arc) => (
                  <g key={`arc-${arc.id}`}>
                    <path
                      d={arc.d}
                      fill="none"
                      stroke="var(--bo-paper)"
                      strokeWidth={arc.width + 2.5}
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                    <path
                      d={arc.d}
                      fill="none"
                      stroke="var(--bo-ink)"
                      strokeWidth={arc.width}
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                    <circle cx={arc.x1} cy={arc.y1} r={2.4 / view.z} fill="var(--bo-ink)" />
                  </g>
                ))}
              </g>
            )}

            {[...labelIds].map((id) => {
              const shape = WORLD_COUNTRY_SHAPES.find((sh) => sh.id === id);
              if (!shape) return null;
              const d = byId.get(id);
              const [lx, ly] = LABEL_AT[id] ?? shape.label;
              const emphasis = id === selected || id === hover;
              const showValue = emphasis && d?.value != null;
              return (
                <g key={`label-${id}`} transform={`translate(${lx} ${ly}) scale(${1 / view.z})`}>
                  <CountryTag
                    name={shortName(shape)}
                    value={showValue ? legendFormat(d!.value!) : undefined}
                    fontSize={LABEL_PX}
                    valueSize={LABEL_VALUE_PX}
                    emphasis={emphasis}
                  />
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      <MapLegend
        className={s.worldLegend}
        title={legendUnit}
        thresholds={thresholds}
        format={legendFormat}
      />
    </div>
  );
}
