"use client";

/**
 * Round 2 (2026-12-09) — Households as a whole, after the owner's Isotype references (mood, not spec).
 * Built only from shared kit parts: Plate, GlyphRows / GlyphRun, ToneGrid. Lab only; nothing wired.
 *   08  How full is a home — flagship sketch: one house per region, residents counted out to the published average.
 *   09  The same figures as plain GlyphRows (kit baseline for 08).
 *   10  Families by number of children — GlyphRows, the group gains a child per row (new plates at preview size).
 *   11  Household size make-up by region — ToneGrid, Census shares.
 */

import { DWELLING_PLATES, PEOPLE_GLYPH_PLATES, Plate } from "@/brand/Plate";
import { GlyphRows, GlyphRun, type GlyphKey, type GlyphRow } from "@/brand/instrument/GlyphRows";
import { ToneGrid } from "@/brand/instrument/ToneGrid";
import { Missing, Study } from "../economy-anatomy/parts";
import { CENSUS_SIZES, CHILD_COUNT, type LabData } from "./data";
import k from "./studiesC.module.css";

type P = { data: LabData };

const RESIDENT: GlyphKey = { id: "resident", label: "Person", src: PEOPLE_GLYPH_PLATES.resident.src };
const avg = (v: number) => v.toFixed(2);

/* ——— 08 · How full is a home (flagship sketch) ——— */

export function FullHome({ data }: P) {
  const rows = data.averages;
  if (!rows.length) return <Missing what="Average household size by region" />;
  const year = rows[0]!.year;
  return (
    <Study
      n="08"
      tab="Households › Household size"
      title={`How full is a home – regions and nations – ${year} – average people per household, LFS estimate`}
      register="illustrated"
      from={
        <>
          Flagship sketch after the 1929 Vienna density plates: one house per region, its residents counted out in front of it to the published
          average (2.36 shows two people and a cut third). ONS LFS regional tables (Q2 {year}), England split into its regions; Northern Ireland is not
          in this table. The house is the same plate in every tile; only the count changes.
        </>
      }
    >
      <ul className={k.homes} aria-label={`Average household size by region, ${year}`}>
        {rows.map((r) => (
          <li key={r.code} className={k.home}>
            <Plate src={DWELLING_PLATES["semi-detached"].src} fit="contain" position="center bottom" className={k.house} />
            <GlyphRun glyph={RESIDENT} count={r.average} size={52} />
            <span className={`bo-label ${k.name}`}>{r.name}</span>
            <span className={`bo-fig ${k.fig}`}>{avg(r.average)}</span>
          </li>
        ))}
      </ul>
    </Study>
  );
}

/* ——— 09 · the same figures as plain GlyphRows ——— */

export function FullHomeRows({ data }: P) {
  const rows = data.averages;
  if (!rows.length) return <Missing what="Average household size by region" />;
  const year = rows[0]!.year;
  const glyphRows: GlyphRow[] = rows.map((r) => ({
    key: r.code,
    label: r.name,
    counts: { resident: r.average },
    value: avg(r.average),
    detail: [
      { label: `Average – ${r.year}`, value: `${avg(r.average)} people` },
      { label: "Quality", value: r.quality ? `class ${r.quality}` : "—" },
    ],
  }));
  return (
    <Study
      n="09"
      tab="Households › Household size"
      title={`Average household size – regions and nations – ${year} – LFS estimate`}
      register="quiet"
      from={<>Kit baseline for 08: the same published averages in GlyphRows, one person per glyph, no house.</>}
    >
      <GlyphRows label={`Average household size by region, ${year}`} labels="name" size={30} unit="Each figure – 1 person" glyphs={[RESIDENT]} rows={glyphRows} />
    </Study>
  );
}

/* ——— 10 · families by number of children ——— */

const FAMILIES_PER_GLYPH = 250_000;
const lab = (file: string) => `/brand/plates/households-lab/f-household-${file}.png`;
const wide = { aspect: 480 / 320, fit: "cover" as const };
const CHILD_GLYPHS: GlyphKey[] = [
  { id: "couple-one", label: "Couple, one child", src: lab("couple1"), ...wide },
  { id: "lone-one", label: "Lone parent, one child", src: "/brand/plates/f-household-lone.png", ...wide },
  { id: "couple-two", label: "Couple, two children", src: "/brand/plates/f-household-children.png", ...wide },
  { id: "lone-two", label: "Lone parent, two children", src: lab("lone2"), ...wide },
  { id: "couple-three_plus", label: "Couple, three or more", src: lab("couple3"), ...wide },
  { id: "lone-three_plus", label: "Lone parent, three or more", src: lab("lone3"), ...wide },
];
const CHILD_LABEL: Record<string, string> = { one: "One child", two: "Two children", three_plus: "Three or more" };
const fmtFamilies = (v: number) => `${(v / 1e6).toFixed(2)}m`;

export function ChildrenRows({ data }: P) {
  const fc = data.familyCounts;
  if (!fc) return <Missing what="Families with dependent children by number of children" />;
  const rows: GlyphRow[] = CHILD_COUNT.map((c) => {
    const couple = (fc.cells.married_couple?.[c] ?? 0) + (fc.cells.cohabiting_opposite_sex?.[c] ?? 0);
    const lone = fc.cells.lone_parent?.[c] ?? 0;
    return {
      key: c,
      label: CHILD_LABEL[c]!,
      counts: { [`couple-${c}`]: couple / FAMILIES_PER_GLYPH, [`lone-${c}`]: lone / FAMILIES_PER_GLYPH },
      value: fmtFamilies(couple + lone),
      detail: [
        { label: "Married and cohabiting couples", value: fmtFamilies(couple) },
        { label: "Lone parents", value: fmtFamilies(lone) },
      ],
    };
  });
  return (
    <Study
      n="10"
      tab="Families › Number of children"
      title={`Families with dependent children – United Kingdom – ${fc.year} – by number of children, LFS estimate`}
      register="illustrated"
      from={
        <>
          After the 1930 Dutch family groups: one row per number of children, the group gains a child each row; couples first, then lone parents.
          Couples = married + opposite-sex cohabiting (civil-partner and same-sex couples have no split by number of children). New plates (couple +1,
          +3; lone parent +2, +3) are low-resolution previews for approval.
        </>
      }
    >
      <GlyphRows
        label={`Families with dependent children by number of children, ${fc.year}`}
        labels="name"
        size={40}
        unit="Each group – 250,000 families"
        glyphs={CHILD_GLYPHS}
        rows={rows}
      />
    </Study>
  );
}

/* ——— 11 · household size make-up by region ——— */

const SIZE_LABEL: Record<string, string> = { "1": "1", "2": "2", "3": "3", "4": "4", "5": "5", "6": "6", "7": "7", "8_plus": "8+" };

export function SizeGrid({ data }: P) {
  // Regions and nations only: England and England-and-Wales are totals of the rows below them.
  const rows = [...data.regions].filter((r) => r.code !== "E92000001" && r.code !== "K04000001").sort((a, b) => b.sizes[0]! / b.total - a.sizes[0]! / a.total);
  if (!rows.length) return <Missing what="Census household size by region" />;
  const share = (r: number, c: number) => (100 * rows[r]!.sizes[c]!) / rows[r]!.total;
  return (
    <Study
      n="11"
      tab="Households › Map (companion)"
      title="Household size – regions and nations – Census 2021 (Scotland 2022) – share of households"
      register="dense"
      from={
        <>
          After the composition bars by country: one row per region, one column per household size, each cell the published share of that
          region&apos;s households, in the map tones. Census counts, not LFS. Ordered by one-person share.
        </>
      }
    >
      <ToneGrid
        label="Share of households by size, regions and nations"
        rowLabel="Region"
        rows={rows.map((r) => ({ key: r.code, label: r.census === "2021" ? r.name : `${r.name} (${r.census})` }))}
        cols={CENSUS_SIZES.map((c) => ({ key: c, label: `${SIZE_LABEL[c]} ${c === "1" ? "person" : "people"}`, short: SIZE_LABEL[c] }))}
        cell={(r, c) => ({ v: share(r, c) })}
        thresholds={[1, 3, 10, 15, 25, 32]}
        format={(v) => `${v}%`}
        cellFormat={(v) => v.toFixed(0)}
        legendTitle="Share of households – %"
        describe={(r, c, cell) => `${rows[r]!.name}, ${SIZE_LABEL[CENSUS_SIZES[c]!]} people: ${cell ? cell.v.toFixed(1) : "—"}%`}
        readout={(r, c, cell) =>
          cell
            ? {
                head: `${rows[r]!.name} – Census ${rows[r]!.census}`,
                rows: [
                  { label: `${SIZE_LABEL[CENSUS_SIZES[c]!]} people`, value: `${cell.v.toFixed(1)}%` },
                  { label: "Households", value: rows[r]!.sizes[c]!.toLocaleString("en-GB") },
                ],
              }
            : null
        }
      />
    </Study>
  );
}
