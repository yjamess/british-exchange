"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useTerm, useTermScope } from "./GlossaryProvider";
import { isCodeShort, termListTitle } from "./title";
import s from "./term.module.css";

/**
 * Term — the info marker behind an acronym or term of art.
 *
 *   <Term slug="hhsrs">HHSRS</Term>
 *
 * Renders the children (or a plain list title from the registry) followed by a superscript SVG "i"
 * in a hairline circle (vector so it stays sharp when raised). Click or keyboard opens
 * a paper popover: short form, full name, one sentence, "More" to the glossary. Not
 * hover-only, so it works on touch.
 *
 * Rules (docs/work-plan.md › GLOSS-02): labels, menus, figure strip, stage meta and the Notes
 * foot only; never inside a plot; first occurrence per stage. More than three on one stage
 * means the copy is wrong. If the registry has no such term, the text renders plain.
 */
export function Term({ slug, children, as: Tag = "span" }: { slug: string; children?: ReactNode; as?: "span" | "b" }) {
  const term = useTerm(slug);
  const scope = useTermScope();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [align, setAlign] = useState<"start" | "end">("start");
  const rootRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const register = scope?.register;

  useEffect(() => {
    if (!term || !register) return;
    return register(slug);
  }, [term, register, slug]);

  // Keep the panel on the sheet: flip to end-aligned when it would overflow the right edge.
  useLayoutEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const root = rootRef.current;
    if (!panel || !root) return;
    const r = root.getBoundingClientRect();
    const w = panel.getBoundingClientRect().width;
    setAlign(r.left + w > window.innerWidth - 16 ? "end" : "start");
    panel.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  // Prefer plain words when no children — acronyms stay available in the popover.
  const text = children ?? (term ? termListTitle(term) : null) ?? term?.short ?? slug;
  if (!term) return <Tag>{text}</Tag>;
  const title = termListTitle(term);
  const codeBeside = isCodeShort(term.short) && title !== term.short;

  return (
    <Tag ref={rootRef as never} className={s.term} data-open={open ? "true" : undefined}>
      {text}
      <button
        ref={buttonRef}
        type="button"
        className={s.mark}
        aria-label={`What ${title} means`}
        aria-expanded={open}
        aria-controls={id}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        {/* Drawn as shapes, not a font glyph — tiny "i" letters pixelate at this size. */}
        <svg className={s.markIcon} viewBox="0 0 12 12" aria-hidden="true" focusable="false">
          <circle cx="6" cy="3.25" r="1.15" />
          <rect x="5.1" y="5.35" width="1.8" height="4.4" rx="0.55" />
        </svg>
      </button>
      {open && (
        <div ref={panelRef} id={id} role="dialog" aria-labelledby={`${id}-name`} tabIndex={-1} className={s.panel} data-align={align}>
          <p className={s.name}>
            <b id={`${id}-name`}>{title}</b>
            {codeBeside ? <span className={s.full}>{term.short}</span> : term.full_name !== term.short && title === term.short ? (
              <span className={s.full}>{term.full_name}</span>
            ) : null}
          </p>
          <p className={s.definition}>{term.definition}</p>
          <a className={s.more} href={`/glossary#${term.slug}`}>
            More <span aria-hidden="true">→</span>
          </a>
        </div>
      )}
    </Tag>
  );
}
