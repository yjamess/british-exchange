/**
 * Health › Map: age-standardised death rate (England and Wales) or period life expectancy at
 * birth by local area (UK), on the shared AreaMap, with a ranked list below.
 *
 * Death map: Cornwall and the Isles of Scilly are one area in Series DR. Life map: counties are
 * never drawn (they overlap districts); City of London and Isles of Scilly stay absent if unpublished.
 */

import { RankBars } from "../instrument/TimeChart";
import { ReadoutCard } from "../instrument/ReadoutCard";
import { FigureRecord, EmptyStage, explorerClasses as t, formatSource } from "../template";
import { Term } from "../term";
import { AreaMap } from "../housing/atlas/AreaMap";
import { breaks, type MapShape } from "../housing/atlas/model";
import { MapLegend } from "../map";
import s from "../energy/generation.module.css";
import {
  CORNWALL_COMBINED,
  CORNWALL_PARTS,
  areaRates,
  fmtPlain,
  fmtRate,
  fmtYears,
  localLeRates,
  mapAreas,
  mapShapes,
  mapShapesUk,
  publishedCode,
  ranked,
  sexLabel,
  type DeathSex,
  type LifeSex,
  type MapMeasure,
} from "./health-model";
import { gateRows, type LoadedRows, type StageParts } from "./health-shared";
import { peopleTerms } from "./terms";

const DEATH_MEASURE = "health-asmr";
/** Reuse the death choropleth scale for life expectancy until a dedicated life scale exists. */
const LIFE_MEASURE = "health-asmr";

export function mapStage({
  shapes,
  data,
  measure,
  sex,
  year,
  boundaries,
  selected,
  onSelect,
}: {
  shapes: MapShape[] | null;
  data: LoadedRows;
  measure: MapMeasure;
  /** Deaths: all / female / male. Life: female / male only (caller coerces). */
  sex: DeathSex | LifeSex;
  year: number;
  boundaries: string;
  selected: string | null;
  onSelect: (code: string | null) => void;
}): StageParts {
  const life = measure === "life";
  const rates = life
    ? localLeRates(data.rows, sex === "male" ? "male" : "female", year)
    : areaRates(data.rows, sex as DeathSex, year);
  const areas = mapAreas(rates);
  const rows = ranked(rates);
  const hi = rows[0];
  const lo = rows.at(-1);
  const focus = selected ? rates.find((r) => r.code === selected) : undefined;
  const focusRank = focus ? rows.findIndex((r) => r.id === focus.code) + 1 : 0;
  const placeWord = life ? "Local areas" : "Local authorities";
  const geoNote = life ? "United Kingdom" : "England and Wales";

  const figures = [
    { label: placeWord, value: rows.length ? String(rows.length) : "—", note: geoNote },
    {
      label: life ? "Highest life expectancy" : "Highest rate",
      value: hi ? (life ? fmtYears(hi.v) : fmtRate(hi.v)) : "—",
      note: hi ? hi.label : "",
    },
    {
      label: life ? "Lowest life expectancy" : "Lowest rate",
      value: lo ? (life ? fmtYears(lo.v) : fmtRate(lo.v)) : "—",
      note: lo ? lo.label : "",
    },
  ];

  const foot = (
    <FigureRecord
      source={
        life
          ? formatSource(
              "ONS",
              "Life expectancy for local areas of the UK (abridged)",
              `Boundaries: ONS local authority districts, ${boundaries}`,
              "United Kingdom local areas",
              windowSpan(year),
            )
          : formatSource(
              "ONS",
              "Deaths registered in England and Wales (Table 2), age-standardised rate",
              `Boundaries: ONS local authority districts, ${boundaries}`,
              "England and Wales local authorities",
              String(year),
            )
      }
      definition={
        life
          ? "How long a newborn in each area would live if that area's death rates stayed the same."
          : "Deaths registered per 100,000 people in each area, adjusted so areas with older or younger populations can be compared fairly."
      }
      method={
        life
          ? [
              "Each figure covers three years, so neighbouring periods overlap by two.",
              "Local figures use a shorter life table than the national ones and can differ from them by about 0.1 year.",
            ]
          : [
              "Cornwall and the Isles of Scilly are published as one area with one value.",
              "Rates for small areas can jump from year to year.",
              "Scotland and Northern Ireland are not in this release.",
            ]
      }
      terms={peopleTerms("health", life ? "map-life" : "map")}
      dataHref="/data#people-society"
    />
  );

  const gate = gateRows(data, life ? "Life expectancy by local area" : "Deaths registered by local authority");
  if (gate) return { figures, foot, body: gate };
  if (rates.length === 0) {
    return {
      figures,
      foot,
      body: (
        <EmptyStage label="Not available">
          {life
            ? "No local-area life expectancy figures are published for this selection."
            : "No local-authority rates are published for this selection."}
        </EmptyStage>
      ),
    };
  }

  const mapCodes = (code: string | null): string | string[] =>
    !life && code === CORNWALL_COMBINED ? CORNWALL_PARTS : (code ?? "");
  const drawn = shapes ? (life ? mapShapesUk(shapes) : mapShapes(shapes)) : [];
  const painted = new Set(areas.map((a) => a.code));
  const unpainted = drawn.filter((sh) => !painted.has(sh.code)).length;
  const board = (list: typeof rows) =>
    list.map((r) => ({ id: r.id, label: r.label, v: r.v, active: r.id === selected }));
  const choropleth = life ? LIFE_MEASURE : DEATH_MEASURE;

  return {
    figures,
    foot,
    body: (
      <div className={s.stack}>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            {life ? (
              "Life expectancy at birth – years"
            ) : (
              <>
                <Term slug="age-standardised-rate">Age-standardised death rate</Term> – per 100,000
              </>
            )}
          </h3>
          {shapes ? (
            <AreaMap
              shapes={drawn}
              areas={areas}
              month={0}
              measure={choropleth}
              mode="price"
              selected={mapCodes(selected)}
              comparison=""
              onSelect={(code) => {
                const published = life ? code : publishedCode(code);
                onSelect(published === selected ? null : published);
              }}
              compact
              hoverOnly
              coverage={
                life
                  ? `Local areas – United Kingdom – ${boundaries}`
                  : `Local authorities – England and Wales – ${boundaries}`
              }
              mapLabel={
                life
                  ? `Map of UK local areas, shaded by period life expectancy at birth for ${sexLabel(sex)} in ${windowSpan(year)}.`
                  : `Map of England and Wales local authorities, shaded by age-standardised death rate for ${sexLabel(sex)} in ${year}.`
              }
            />
          ) : (
            <EmptyStage label="Map unavailable">
              Local-authority boundaries did not load with this domain. Refresh the page; the ranked lists below still read from
              the same figures.
            </EmptyStage>
          )}
          <MapLegend
            title={life ? "Life expectancy at birth, years" : "Deaths per 100,000, age-standardised"}
            thresholds={breaks(choropleth, "price")}
            format={life ? (v) => v.toFixed(1) : fmtPlain}
            extras={unpainted > 0 ? [{ mark: "missing", label: "No figure" }] : []}
          />
        </section>
        {focus ? (
          <aside className={s.stationRecord} aria-live="polite" aria-label="Area record">
            <div className={s.geoPanelHead}>
              <p className="bo-label">In focus</p>
              <button type="button" className={t.textButton} onClick={() => onSelect(null)}>
                Clear
              </button>
            </div>
            <ReadoutCard
              placement="inline"
              head={`${focus.name} – ${life ? windowSpan(year) : year}`}
              rows={[
                ...(focusRank > 0 ? [{ label: "Rank", value: `${focusRank} of ${rows.length}` }] : []),
                {
                  label: life ? "Life expectancy" : "Rate per 100,000",
                  value: life ? fmtYears(focus.value) : fmtRate(focus.value).replace(" per 100,000", ""),
                },
                ...(focus.limits
                  ? [{ label: "95% interval", value: `${fmtPlain(focus.limits[0])} to ${fmtPlain(focus.limits[1])}` }]
                  : []),
                ...(focus.flag ? [{ label: "Reliability", value: "Low reliability (marked u by ONS)" }] : []),
              ]}
            />
          </aside>
        ) : null}
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            {life ? "Highest life expectancy – years" : "Highest rates – per 100,000"}
          </h3>
          <RankBars
            label={
              life
                ? `Local areas with the highest life expectancy at birth, ${sexLabel(sex)}, ${windowSpan(year)}`
                : `Local authorities with the highest age-standardised death rate, ${sexLabel(sex)}, ${year}`
            }
            rows={board(rows.slice(0, 10))}
            format={life ? (v) => v.toFixed(1) : fmtPlain}
            onSelect={(id) => onSelect(id === selected ? null : id)}
          />
        </section>
        <section className={s.panel}>
          <h3 className={t.stageTitle}>
            {life ? "Lowest life expectancy – years" : "Lowest rates – per 100,000"}
          </h3>
          <RankBars
            label={
              life
                ? `Local areas with the lowest life expectancy at birth, ${sexLabel(sex)}, ${windowSpan(year)}`
                : `Local authorities with the lowest age-standardised death rate, ${sexLabel(sex)}, ${year}`
            }
            rows={board(rows.slice(-10).reverse())}
            format={life ? (v) => v.toFixed(1) : fmtPlain}
            onSelect={(id) => onSelect(id === selected ? null : id)}
          />
        </section>
      </div>
    ),
  };
}

function windowSpan(endYear: number): string {
  const start = endYear - 2;
  return `${start}–${String(endYear).slice(2)}`;
}
