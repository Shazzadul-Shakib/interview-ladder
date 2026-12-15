"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

export type Option = { value: string; label: string };

/** A styled dropdown that posts like a <select>: the value sits in a hidden input. */
export function Select({
  name,
  label,
  options,
  defaultValue = "",
  className = "",
}: {
  name: string;
  label: string;
  options: Option[];
  defaultValue?: string;
  className?: string;
}) {
  const id = useId();
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const selected = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    addEventListener("pointerdown", outside);
    return () => removeEventListener("pointerdown", outside);
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, id]);

  const show = () => {
    setActive(Math.max(0, options.indexOf(selected)));
    setOpen(true);
  };
  const choose = (i: number) => {
    setValue(options[i].value);
    setOpen(false);
  };

  function onKeyDown(e: React.KeyboardEvent) {
    const move = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: options.length - 1 }[e.key];
    if (e.key === "Escape") setOpen(false);
    else if (e.key === "Tab") setOpen(false);
    else if (move !== undefined) {
      e.preventDefault();
      if (!open) show();
      else setActive(Math.min(options.length - 1, Math.max(0, move)));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (open) choose(active);
      else show();
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      // Type the first letters of an option to jump to it.
      const now = e.timeStamp;
      typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : "") + e.key.toLowerCase(), at: now };
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text));
      if (i < 0) return;
      if (!open) setValue(options[i].value);
      else setActive(i);
    }
  }

  return (
    <div ref={root} className={`relative font-normal ${className}`}>
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        className="field flex cursor-pointer items-center justify-between gap-3 text-left text-sm hover:border-muted"
      >
        <span className="truncate">{selected?.label}</span>
        <ChevronDown
          aria-hidden
          className={`size-4 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      <ul
        id={`${id}-list`}
        role="listbox"
        aria-label={label}
        hidden={!open}
        className="menu max-h-72 w-full min-w-48 overflow-y-auto"
      >
        {options.map((o, i) => (
          <li
            key={o.value}
            id={`${id}-${i}`}
            role="option"
            aria-selected={o === selected}
            data-active={i === active}
            onPointerMove={() => setActive(i)}
            onClick={() => choose(i)}
            className="menu-item justify-between"
          >
            <span className="truncate">{o.label}</span>
            {o === selected && <Check aria-hidden className="size-4 shrink-0 text-accent" />}
          </li>
        ))}
      </ul>
    </div>
  );
}
