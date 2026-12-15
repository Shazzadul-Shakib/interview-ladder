"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

const ORDER = ["system", "light", "dark"] as const;
const ICONS = { system: Monitor, light: Sun, dark: Moon };
const noop = () => () => {};

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  // The stored theme is only known in the browser; render "system" until hydrated.
  const hydrated = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const current = ORDER.find((t) => hydrated && t === theme) ?? "system";
  const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];
  const Icon = ICONS[current];
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={`Theme: ${current}. Switch to ${next}.`}
      className="grid size-11 cursor-pointer place-items-center rounded-lg border border-border text-muted hover:text-foreground"
    >
      <Icon aria-hidden className="size-4" />
    </button>
  );
}
