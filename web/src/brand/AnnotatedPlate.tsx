"use client";

/**
 * Annotated plate — specimen with numbered tags and a key.
 * Click a tag or key row to open that part: siblings hide, the open row shows a
 * function gloss. Ready figures stay in `aside` (not invented part-level MW).
 * Motion mirrors Housing Types (GSAP slide; reduced motion snaps).
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import gsap from "gsap";
import s from "./annotatedPlate.module.css";

export type PlatePart = {
  key: string;
  label: string;
  /** Plain-English what this part does — form language, not a statistic. */
  gloss: string;
};

export function AnnotatedPlate({
  src,
  anchors,
  parts,
  alt,
  aside,
}: {
  src: string;
  /** URL of the anchors JSON ({ anchors: { part: [x, y] } }, fractions of the image). */
  anchors: string;
  /** Parts to tag, in reading order; parts missing from the anchors file are skipped. */
  parts: PlatePart[];
  alt: string;
  /** Ready technology figures (e.g. ReadoutCard) — not part-level invented MW. */
  aside?: ReactNode;
}) {
  const [at, setAt] = useState<Record<string, [number, number]> | null>(null);
  const [openPart, setOpenPart] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const glossRef = useRef<HTMLParagraphElement>(null);
  const asideRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    fetch(anchors)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { anchors?: Record<string, [number, number]> } | null) =>
        live ? setAt(j?.anchors ?? null) : undefined,
      )
      .catch(() => {
        if (live) setAt(null);
      });
    return () => {
      live = false;
    };
  }, [anchors]);

  // New plate → clear part focus.
  useEffect(() => {
    setOpenPart(null);
    setHover(null);
  }, [src, anchors]);

  const shown = at ? parts.filter((p) => at[p.key]) : [];
  const open = openPart && shown.some((p) => p.key === openPart) ? openPart : null;
  const openMeta = open ? shown.find((p) => p.key === open) : null;
  const active = open ?? hover;

  // Housing Types-style slide when a part opens or the aside first appears with focus.
  useEffect(() => {
    const glossEl = glossRef.current;
    const asideEl = asideRef.current;
    if (!open || (!glossEl && !asideEl)) return;

    const mm = gsap.matchMedia();
    mm.add(
      {
        reduce: "(prefers-reduced-motion: reduce)",
        motion: "(prefers-reduced-motion: no-preference)",
      },
      (ctx) => {
        const { reduce } = ctx.conditions as { reduce: boolean };
        const targets = [glossEl, asideEl].filter(Boolean) as HTMLElement[];
        if (reduce) {
          gsap.set(targets, { autoAlpha: 1, x: 0 });
          return;
        }
        gsap.fromTo(
          targets,
          { autoAlpha: 0, x: 24 },
          { autoAlpha: 1, x: 0, duration: 0.45, ease: "power3.out", stagger: 0.06 },
        );
      },
    );
    return () => mm.revert();
  }, [open]);

  function togglePart(key: string) {
    setOpenPart((prev) => (prev === key ? null : key));
  }

  return (
    <figure className={s.figure} data-part-open={open ? "true" : undefined}>
      <div className={s.plate} role="img" aria-label={alt}>
        <span
          aria-hidden="true"
          className={s.mask}
          style={{ maskImage: `url(${src})`, WebkitMaskImage: `url(${src})` }}
        />
        {shown.map((p, k) => {
          const isOpen = open === p.key;
          const dimmed = open != null && !isOpen;
          return (
            <button
              key={p.key}
              type="button"
              className={s.tag}
              data-on={active === p.key || undefined}
              data-open={isOpen || undefined}
              data-dimmed={dimmed || undefined}
              style={{ left: `${at![p.key]![0] * 100}%`, top: `${at![p.key]![1] * 100}%` }}
              aria-pressed={isOpen}
              aria-label={`${k + 1}. ${p.label}${isOpen ? ". Click to close." : ". Click to read what this part does."}`}
              onClick={() => togglePart(p.key)}
              onPointerEnter={() => setHover(p.key)}
              onPointerLeave={() => setHover(null)}
            >
              {k + 1}
            </button>
          );
        })}
      </div>
      <figcaption className={s.side}>
        {shown.length > 0 && (
          <ol className={s.key} data-part-open={open ? "true" : undefined}>
            {shown.map((p, k) => {
              const isOpen = open === p.key;
              const dimmed = open != null && !isOpen;
              return (
                <li
                  key={p.key}
                  data-on={active === p.key || undefined}
                  data-open={isOpen || undefined}
                  data-dimmed={dimmed || undefined}
                >
                  <button
                    type="button"
                    className={s.keyBtn}
                    aria-pressed={isOpen}
                    onClick={() => togglePart(p.key)}
                    onPointerEnter={() => setHover(p.key)}
                    onPointerLeave={() => setHover(null)}
                  >
                    <b>{k + 1}</b>
                    <span className={s.keyLabel}>{p.label}</span>
                  </button>
                  {isOpen && openMeta ? (
                    <p ref={glossRef} className={s.gloss}>
                      {openMeta.gloss}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}
        {aside ? (
          <div ref={asideRef} className={s.aside}>
            {aside}
          </div>
        ) : null}
        {open ? (
          <button type="button" className={s.clearPart} onClick={() => setOpenPart(null)}>
            Show all parts
          </button>
        ) : null}
      </figcaption>
    </figure>
  );
}
