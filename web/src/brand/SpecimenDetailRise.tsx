"use client";

/**
 * Isolate-wall detail rise — shared choreography for Economy jobs, Energy Field Guide,
 * and later Manufacturing plates. After a specimen is isolated, the detail stack slides
 * up into the space the wall freed. One ink; reduced motion snaps.
 *
 * Compose with HalftoneMotion on the selected tile (imagery), not inside this wrapper.
 * Children that should stagger: direct `section` elements.
 *
 * GSAP matchMedia: https://gsap.com/docs/v3/GSAP/gsap.matchMedia/
 */

import { useLayoutEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import s from "./SpecimenDetailRise.module.css";

export type SpecimenDetailRiseProps = {
  /** Replay the rise when the chosen specimen changes. */
  replayKey: string;
  children: ReactNode;
  className?: string;
};

export function SpecimenDetailRise({ replayKey, children, className }: SpecimenDetailRiseProps) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const panels = root.querySelectorAll<HTMLElement>(":scope > section");
    const targets = panels.length > 0 ? panels : null;

    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const tl = gsap.timeline();
      tl.fromTo(
        root,
        { y: 56 },
        { y: 0, duration: 0.55, ease: "power2.out", clearProps: "transform" },
        0,
      );
      if (targets) {
        tl.fromTo(
          targets,
          { y: 36 },
          {
            y: 0,
            duration: 0.5,
            stagger: 0.1,
            ease: "power2.out",
            clearProps: "transform",
          },
          0.06,
        );
      }
      return () => {
        tl.kill();
      };
    });
    mm.add("(prefers-reduced-motion: reduce)", () => {
      gsap.set(targets ? [root, ...targets] : root, { clearProps: "transform" });
    });

    return () => mm.revert();
  }, [replayKey]);

  return (
    <div
      ref={ref}
      className={className ? `${s.root} ${className}` : s.root}
      data-specimen={replayKey}
    >
      {children}
    </div>
  );
}
