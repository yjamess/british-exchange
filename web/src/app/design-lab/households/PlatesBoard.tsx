/**
 * People › Households & family life — plate round 1 (2026-12-09). Lab record.
 *
 * Direction A (household groups, round heads) picked 2026-12-09; B (coats by the door) dropped. Drawn by
 * household-glyphs.py (observatory-imprint). Each is shown as a specimen and at counting-row size (~56px),
 * the size an Isotype row would print it. Approved 2026-12-09 and wired into Households › Household type.
 */

import p from "./plates.module.css";

const TYPES = [
  { id: "one", label: "One person" },
  { id: "couple", label: "Couple, no children" },
  { id: "children", label: "Couple with children" },
  { id: "lone", label: "Lone parent" },
  { id: "sharers", label: "Unrelated adults sharing" },
  { id: "generations", label: "More than one family" },
] as const;

const DIRECTIONS = [
  {
    key: "A",
    prefix: "hh",
    title: "Household groups",
    note: "Picked 2026-12-09, now with round heads to match the population map figure. Families hold hands; children are smaller with larger heads; sharers stand apart, each turned their own way; an older relative wears a cap and carries a stick. (Direction B, coats by the front door, was dropped.)",
  },
] as const;

// Approved set lives with the people figures (HOUSEHOLD_PLATES); the dropped door studies stay in households-lab/.
const src = (prefix: string, id: string) => (prefix === "hh" ? `/brand/plates/f-household-${id}.png` : `/brand/plates/households-lab/${prefix}-${id}.png`);

function Mask({ file, className }: { file: string; className: string }) {
  return <i aria-hidden="true" className={className} style={{ maskImage: `url(${file})`, WebkitMaskImage: `url(${file})` }} />;
}

export function PlatesBoard() {
  return (
    <section className={p.board} aria-labelledby="plates-round-1">
      <p className={p.section} id="plates-round-1">Plates · round 1 · 2026-12-09</p>
      <p className={p.lede}>
        Household groups for household and family life, one plate per household type. Approved and wired into Households ›
        Household type.
      </p>

      {DIRECTIONS.map((d) => (
        <article key={d.key} className={p.direction}>
          <header className={p.head}>
            <span className={p.key}>{d.key}</span>
            <h2>{d.title}</h2>
            <p>{d.note}</p>
          </header>
          <ol className={p.grid}>
            {TYPES.map((t) => (
              <li key={t.id} className={p.cell}>
                <Mask file={src(d.prefix, t.id)} className={p.specimen} />
                <span className={p.label}>{t.label}</span>
                <span className={p.id}>{`${d.prefix}-${t.id}`}</span>
              </li>
            ))}
          </ol>
          <div className={p.row} aria-hidden="true">
            <span className={p.rowLabel}>At counting-row size</span>
            {TYPES.map((t) => (
              <Mask key={t.id} file={src(d.prefix, t.id)} className={p.small} />
            ))}
          </div>
        </article>
      ))}
    </section>
  );
}
