"use client";

/**
 * Residents › Birthplace: the largest named countries of birth (Census 2021, TS012), as cards.
 * With nothing chosen it shows England and Wales (six); a chosen region or local authority shows its three.
 * Uses the shared specimen list (Energy › Manufacturing, `generation.module.css`) in its column layout:
 * the country relief plate (c-birth-<iso3>, birth-countries.py) is the plate, then name, share of all usual residents, a bar against the
 * largest share, and the number of residents.
 */

import { WORLD_COUNTRY_SHAPES, type WorldCountryShape } from "../map/WorldChoropleth";
import { BIRTH_COUNTRY_PLATES, Plate } from "../Plate";
import { EmptyStage, explorerClasses as t } from "../template";
import s from "../energy/generation.module.css";
import { fmtPeople } from "./migration-model";
import type { BirthPlaceTop } from "./types";
import type { SliceStatus } from "./useIndicatorSlice";

const SHAPES = new Map<string, WorldCountryShape>(WORLD_COUNTRY_SHAPES.map((shape) => [shape.id, shape]));
const PAD = 2;

/**
 * Halftone relief plate of the country (observatory-imprint `birth-countries.py`). A country
 * with no plate drawn yet falls back to a solid ink silhouette from the world map.
 */
function CountryPlate({ iso3, country }: { iso3: string; country: string }) {
  const plate = BIRTH_COUNTRY_PLATES[iso3];
  if (plate) {
    return <Plate src={plate.src} fit="contain" className={s.specimenPlate} label={`Relief drawing of ${country}`} />;
  }
  const shape = SHAPES.get(iso3);
  if (!shape) {
    // Territories too small for the 110m world map keep an empty plate so the column lines up.
    return <span className={s.specimenPlate} aria-hidden="true" />;
  }
  const [x0, y0, x1, y1] = shape.bounds;
  return (
    <svg
      className={s.specimenPlate}
      viewBox={`${x0 - PAD} ${y0 - PAD} ${x1 - x0 + PAD * 2} ${y1 - y0 + PAD * 2}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`Outline of ${country}`}
    >
      <path d={shape.path} style={{ fill: "var(--bo-ink)" }} />
    </svg>
  );
}

/** "Top six", "Top three": the count written out, as the rest of the page writes numbers. */
const COUNT_WORD: Record<number, string> = { 1: "one", 2: "two", 3: "three", 4: "four", 5: "five", 6: "six" };

export function BirthplaceTopCountries({
  place,
  status,
  chosen,
  unit,
}: {
  /** The place to show: England and Wales until one is chosen, then that region or authority. */
  place: BirthPlaceTop | null;
  /** "loading" while a chosen local authority is being read; "error" if that read failed. */
  status: SliceStatus;
  /** Whether the reader has chosen a place yet (false shows England and Wales and a hint). */
  chosen: boolean;
  /** What the reader chooses from, for the hint: "region" or "local authority". */
  unit: string;
}) {
  if (status === "error") {
    return <EmptyStage label="Not available">The countries of birth for this place could not be loaded.</EmptyStage>;
  }
  if (status === "loading") {
    return <EmptyStage label="Loading">Loading the countries of birth for this place.</EmptyStage>;
  }
  if (!place || place.top.length === 0) {
    return (
      <EmptyStage label="Not published">
        No named country of birth is published for this place in Census 2021.
      </EmptyStage>
    );
  }
  const largest = Math.max(...place.top.map((c) => c.share), 1e-9);
  const count = COUNT_WORD[place.top.length] ?? String(place.top.length);
  return (
    <>
      <h3 className={t.stageTitle}>
        Top {count} countries of birth – {place.name} – Census Day 2021 – share of people born outside the UK
      </h3>
      <ul className={s.specimens} aria-label={`Top ${count} countries of birth – ${place.name}`}>
        {place.top.map((c) => (
          <li key={c.iso3 || c.country}>
            <div className={s.specimen}>
              <CountryPlate iso3={c.iso3} country={c.country} />
              <span className={`bo-label ${s.specimenName}`}>{c.country}</span>
              <span className={`bo-fig ${s.specimenShare}`}>{(c.share * 100).toFixed(1)}%</span>
              <span className={s.specimenBar} aria-hidden="true">
                <i style={{ width: `${(c.share / largest) * 100}%` }} />
              </span>
              <span className={s.specimenCount}>{fmtPeople(c.n)} residents</span>
            </div>
          </li>
        ))}
      </ul>
      {chosen ? null : (
        <p className="bo-label">Choose a {unit} above to see its three largest countries of birth.</p>
      )}
    </>
  );
}
