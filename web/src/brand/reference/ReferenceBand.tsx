"use client";

import { useStageNotes } from "./StageRecord";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { termListTitle, useGlossary } from "../term";
import type { ExplorerSource } from "../template/Explorer";
import s from "./referenceBand.module.css";

/**
 * Reference band — the Union section at the foot of a sector page, under the explorer
 * and the evidence band: what to know, definitions, sources, cite and reuse.
 *
 * Content only; the layout is fixed. On a sector page the open stage's notes (FigureRecord)
 * arrive through StageRecord and lead "What to know" and "Definitions". Definitions come from the shared glossary registry
 * (data/glossary/terms.yaml → /glossary) by slug — never written here. Sections with no
 * content are left out, and the side index lists only the sections shown.
 * Lab: /design-lab/beneath – docs/visual-identity.md › Composition › Reference band.
 */
export type ReferenceBandProps = {
  /** Section heading. */
  title?: string;
  /** Plain sentences a reader needs before trusting the figure, after the stage's own notes. */
  know?: string[];
  /** Glossary slugs, in reading order. Unknown slugs are skipped. */
  terms?: string[];
  /** One row per publication: publisher – title – release, linked to the original. */
  sources?: ExplorerSource[];
  /** One sentence on what the Exchange did to the sources (derived measures). */
  sourcesNote?: string;
  /** The sector's Data view, which holds coverage and method in full. */
  dataHref?: string;
  /** Plain-text citation offered with a Copy button. */
  citation?: string;
  /** Download of the series shown, when one exists. */
  csvHref?: string;
  licence?: string;
};

const OGL = "Free to reuse under the Open Government Licence v3.0.";

export function ReferenceBand({
  title = "About this data",
  know: knowCopy = [],
  terms: termCopy = [],
  sources = [],
  sourcesNote,
  dataHref,
  citation,
  csvHref,
  licence = OGL,
}: ReferenceBandProps) {
  const uid = useId().replace(/:/g, "");
  const glossary = useGlossary();
  // The open view's stage notes (What this shows – How it is counted – Terms) lead each section.
  const stage = useStageNotes();
  const know = [...new Set([...stage.definition, ...stage.method, ...knowCopy])];
  const terms = [...new Set([...stage.terms, ...termCopy])];
  const [copied, setCopied] = useState(false);
  const defs = terms.map((slug) => glossary.get(slug)).filter((t): t is NonNullable<typeof t> => !!t);

  const sections = [
    know.length > 0 && { id: "know", label: "What to know" },
    defs.length > 0 && { id: "terms", label: "Definitions" },
    (sources.length > 0 || dataHref) && { id: "sources", label: "Sources" },
    (citation || csvHref || dataHref) && { id: "reuse", label: "Cite and reuse" },
  ].filter(Boolean) as { id: string; label: string }[];
  const sectionKey = sections.map((x) => x.id).join("|");
  const [active, setActive] = useState(sections[0]?.id ?? "");
  const anchor = (id: string) => `${uid}-${id}`;

  // Thin band when there is little to show — keeps Union from looking hollow.
  const compact =
    sections.length <= 3 && know.length <= 4 && defs.length <= 2 && sources.length <= 4;

  // Scrollspy: which section sits in the reading band. See
  // https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API
  // Hooks stay above any early return (Rules of Hooks):
  // https://react.dev/reference/rules/rules-of-hooks
  useEffect(() => {
    if (sections.length === 0) return;
    const nodes = sections
      .map((x) => document.getElementById(anchor(x.id)))
      .filter((el): el is HTMLElement => Boolean(el));
    if (nodes.length === 0) return;

    const visible = new Map<string, number>();
    const pick = () => {
      let bestId = sections[0]!.id;
      let bestTop = Number.POSITIVE_INFINITY;
      for (const [id, ratio] of visible) {
        if (ratio <= 0) continue;
        const el = document.getElementById(anchor(id));
        if (!el) continue;
        const top = Math.abs(el.getBoundingClientRect().top - 96);
        if (top < bestTop) {
          bestTop = top;
          bestId = id;
        }
      }
      setActive(bestId);
    };

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.id.replace(`${uid}-`, "");
          if (entry.isIntersecting) visible.set(id, entry.intersectionRatio);
          else visible.delete(id);
        }
        pick();
      },
      { rootMargin: "-12% 0px -55% 0px", threshold: [0, 0.2, 0.5, 0.8] },
    );
    for (const node of nodes) io.observe(node);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sectionKey captures the open set
  }, [uid, sectionKey]);

  useEffect(() => {
    setCopied(false);
  }, [citation]);

  useEffect(() => {
    setActive(sections[0]?.id ?? "");
  }, [sectionKey]); // reset when the open domain changes which sections exist

  if (sections.length === 0) return null;

  return (
    <section
      className={s.band}
      data-compact={compact ? "true" : undefined}
      aria-labelledby={anchor("title")}
    >
      <div className={s.inner}>
        <header className={s.head}>
          <span className={s.label}>Reference</span>
          <h2 id={anchor("title")} className={s.title}>
            {title}
          </h2>
          <nav className={s.nav} aria-label={`${title}: sections`}>
            {sections.map((x) => (
              <a
                key={x.id}
                href={`#${anchor(x.id)}`}
                aria-current={active === x.id ? "true" : undefined}
                data-active={active === x.id ? "true" : undefined}
              >
                {x.label}
              </a>
            ))}
          </nav>
        </header>

        <div className={s.body}>
          {know.length > 0 && (
            <section id={anchor("know")} className={s.section}>
              <h3 className={s.h}>What to know about this figure</h3>
              <ul className={s.know}>
                {know.map((k) => (
                  <li key={k}>{k}</li>
                ))}
              </ul>
            </section>
          )}

          {defs.length > 0 && (
            <section id={anchor("terms")} className={s.section}>
              <h3 className={s.h}>Definitions</h3>
              <dl className={s.terms}>
                {defs.map((t) => {
                  const title = termListTitle(t);
                  return (
                    <div key={t.slug}>
                      <dt>
                        {title}
                        {title !== t.short ? <span className={s.termCode}> ({t.short})</span> : null}
                      </dt>
                      <dd>{t.definition}</dd>
                    </div>
                  );
                })}
              </dl>
              <Link className={s.link} href="/glossary">
                All definitions →
              </Link>
            </section>
          )}

          {(sources.length > 0 || dataHref) && (
            <section id={anchor("sources")} className={s.section}>
              <h3 className={s.h}>Sources</h3>
              {sources.length > 0 && (
                <ul className={s.sources}>
                  {sources.map((src) => (
                    <SourceRow key={src.id} src={src} />
                  ))}
                </ul>
              )}
              {(sourcesNote || dataHref) && (
                <p className={s.sourcesFoot}>
                  {sourcesNote ? <span>{sourcesNote}</span> : <span />}
                  {dataHref && <Link href={dataHref}>Coverage and method on the data page →</Link>}
                </p>
              )}
            </section>
          )}

          {(citation || csvHref || dataHref) && (
            <section id={anchor("reuse")} className={s.section}>
              <h3 className={s.h}>Cite and reuse</h3>
              {citation && (
                <div className={s.cite}>
                  <p>{citation}</p>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(citation).then(
                        () => setCopied(true),
                        () => {},
                      );
                    }}
                  >
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              )}
              {/* Same 1fr / auto grid as the cite box so “Data page” sits under Copy’s right edge. */}
              <div className={s.reuse}>
                <p className={s.licence}>
                  {licence}
                  {csvHref && <a href={csvHref}>Data as CSV</a>}
                </p>
                {dataHref && (
                  <Link className={s.dataPage} href={dataHref}>
                    Data page
                  </Link>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </section>
  );
}

/** Publisher · linked title · release — the title is the link, not a generic “Source”. */
function SourceRow({ src }: { src: ExplorerSource }) {
  return (
    <li>
      <span className={s.sourceLine}>
        {src.publisher ? <span className={s.sourcePub}>{src.publisher}</span> : null}
        {src.publisher && src.title ? <span className={s.sourceSep} aria-hidden="true"> – </span> : null}
        {src.href ? (
          <a href={src.href} target="_blank" rel="noreferrer">
            {src.title}
            <span aria-hidden="true"> ↗</span>
          </a>
        ) : (
          <span>{src.title}</span>
        )}
      </span>
      {src.release ? <span className={s.sourceRelease}>{src.release}</span> : null}
    </li>
  );
}
