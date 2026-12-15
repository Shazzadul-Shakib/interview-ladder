"use client";

import { Search } from "lucide-react";
import { useRef, useState } from "react";

/** Narrows the items below as you type. An item opts in with data-filter="its searchable text". */
export function Filter({ label, children }: { label: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [empty, setEmpty] = useState(false);

  function apply(value: string) {
    const words = value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    ref.current?.querySelectorAll<HTMLElement>("[data-filter]").forEach((el) => {
      const text = el.dataset.filter!.toLowerCase();
      el.hidden = !words.every((w) => text.includes(w));
      if (!el.hidden) shown++;
    });
    // A group with nothing left in it goes too.
    ref.current?.querySelectorAll<HTMLElement>("[data-filter-group]").forEach((el) => {
      el.hidden = !el.querySelector("[data-filter]:not([hidden])");
    });
    setEmpty(shown === 0);
  }

  return (
    <div className="space-y-8">
      <label className="relative block max-w-md">
        <Search aria-hidden className="pointer-events-none absolute top-3.5 left-3.5 size-4 text-muted" />
        <input
          type="search"
          aria-label={label}
          placeholder={label}
          onChange={(e) => apply(e.target.value)}
          className="field pl-10!"
        />
      </label>
      <p role="status" className="text-muted empty:hidden">
        {empty && "Nothing matched. Try fewer words."}
      </p>
      <div ref={ref} className="space-y-12">
        {children}
      </div>
    </div>
  );
}
