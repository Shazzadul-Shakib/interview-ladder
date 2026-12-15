import { Fragment } from "react";

import { LEVELS } from "@/lib/types";

/** Question titles use `backticks` for code. */
export function Title({ text }: { text: string }) {
  return text.split(/(`[^`]+`)/).map((part, i) =>
    part.startsWith("`") && part.endsWith("`") ? (
      <code key={i} className="rounded bg-soft px-1.5 font-mono text-[0.85em]">
        {part.slice(1, -1)}
      </code>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

/** Four rungs, filled up to the question's level. */
export function Level({ level }: { level: number }) {
  return (
    <span className="tag gap-1.5">
      <span aria-hidden className="flex items-end gap-px">
        {["h-1", "h-1.5", "h-2", "h-2.5"].map((h, i) => (
          <span key={h} className={`w-0.5 ${h} ${i < level ? "bg-accent" : "bg-border"}`} />
        ))}
      </span>
      {LEVELS[level - 1]}
    </span>
  );
}

export function Meter({ value, total, label }: { value: number; total: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={value}
      className="h-1 overflow-hidden rounded-full bg-soft"
    >
      <div className="h-full bg-accent" style={{ width: `${total ? (value / total) * 100 : 0}%` }} />
    </div>
  );
}

export function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="border-t border-border pt-3">
      <b className="block font-mono text-2xl leading-tight font-medium tabular-nums">{value}</b>
      <span className="text-sm text-muted">{label}</span>
    </div>
  );
}

export function Avatar({ name, url }: { name: string; url: string | null }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element -- remote avatars, already small
    <img src={url} alt="" referrerPolicy="no-referrer" className="size-9 rounded-full" />
  ) : (
    <span
      aria-hidden
      className="grid size-9 shrink-0 place-items-center rounded-full bg-accent font-bold text-accent-foreground"
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
