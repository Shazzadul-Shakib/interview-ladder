"use client";

import { useEffect, useRef } from "react";

/** Graph paper and two lights behind every page. Both move as the page scrolls. */
export function Backdrop() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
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
  }, []);
  return (
    <div ref={ref} aria-hidden className="backdrop">
      <div className="backdrop-grid" />
      <div className="backdrop-light" />
      <div className="backdrop-light backdrop-light-2" />
      <div className="backdrop-light backdrop-light-3" />
    </div>
  );
}
