"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

// Study pages stay plain, so nothing competes with the question.
const STUDY = /^\/(learn\/|q\/|practice)/;

/** Graph paper and lights behind the browsing pages. Both move as the page scrolls. */
export function Backdrop() {
  const ref = useRef<HTMLDivElement>(null);
  const study = STUDY.test(usePathname());
  useEffect(() => {
    if (study) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - innerHeight;
      ref.current?.style.setProperty("--y", String(scrollY));
      ref.current?.style.setProperty("--p", String(max > 0 ? Math.min(1, scrollY / max) : 0));
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [study]);
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const card = (e.target as Element).closest?.<HTMLElement>(".spot");
      if (!card) return;
      const box = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - box.left}px`);
      card.style.setProperty("--my", `${e.clientY - box.top}px`);
    };
    addEventListener("pointermove", onMove, { passive: true });
    return () => removeEventListener("pointermove", onMove);
  }, []);
  if (study) return null;
  return (
    <div ref={ref} aria-hidden className="backdrop">
      <div className="backdrop-grid" />
      <div className="backdrop-light" />
      <div className="backdrop-light backdrop-light-2" />
      <div className="backdrop-light backdrop-light-3" />
    </div>
  );
}
