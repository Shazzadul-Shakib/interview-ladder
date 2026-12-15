import { Award, Flag, Layers, Monitor, Mountain, Route, Server, Sparkles, Zap, type LucideIcon } from "lucide-react";

import type { Badge } from "@/lib/types";

const ICONS: Record<string, LucideIcon> = {
  award: Award,
  flag: Flag,
  layers: Layers,
  monitor: Monitor,
  mountain: Mountain,
  route: Route,
  server: Server,
  sparkles: Sparkles,
  zap: Zap,
};

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Badges earned by finishing mock interviews. `fresh` ones glow, for the result screen. */
export function BadgeGrid({ badges, fresh = [] }: { badges: Badge[]; fresh?: string[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {badges.map((b) => {
        const Icon = ICONS[b.icon] ?? Award;
        const isNew = fresh.includes(b.key);
        return (
          <li key={b.key} className={`card flex items-start gap-3 p-4 ${isNew ? "badge-new" : ""}`}>
            <span className="icon-tile size-11 shrink-0">
              <Icon aria-hidden className="size-5" />
            </span>
            <span className="min-w-0">
              <b className="block">{b.title}</b>
              <span className="block text-sm text-muted">{b.text}</span>
              <span className="mt-1 block font-mono text-xs text-muted">{isNew ? "Just earned" : day(b.earnedAt)}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
