import { Trophy } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Avatar, PageHeader } from "@/components/ui";
import { api, requireUser } from "@/lib/api";
import type { Ranking } from "@/lib/types";

export const metadata: Metadata = {
  title: "Leaderboard",
  description: "Top learners by points.",
  robots: { index: false },
};

const PERIODS = [
  ["all", "All time"],
  ["month", "30 days"],
  ["week", "7 days"],
  ["friends", "Following"],
] as const;

export default async function Leaderboard({ searchParams }: PageProps<"/leaderboard">) {
  await requireUser("/leaderboard");
  const p = await searchParams;
  const period = PERIODS.find(([v]) => v === p.period)?.[0] ?? "all";
  const { rows } = await api<{ rows: Ranking[] }>(`/api/leaderboard?period=${period}`);
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader icon={Trophy} title="Leaderboard" />
      <nav aria-label="Period" className="flex flex-wrap gap-2">
        {PERIODS.map(([v, label]) => (
          <Link prefetch={false} key={v} href={`?period=${v}`} aria-current={v === period} className="chip">
            {label}
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <p className="text-muted">No points here yet. Answer a question to take the top spot.</p>
      ) : (
        <ol className="rows">
          {rows.map((r) => (
            <li key={r.username}>
              <Link prefetch={false}
                href={`/u/${r.username}`}
                className={`flex items-center gap-3 px-2 py-3 hover:bg-soft ${r.me ? "bg-accent-soft" : ""}`}
              >
                <b className="w-8 text-center tabular-nums">{r.rank}</b>
                <Avatar name={r.displayName} url={r.avatarUrl} />
                <span className="min-w-0 flex-1 truncate font-bold">
                  {r.displayName}
                  {r.me && " (you)"}
                </span>
                <span className="text-right text-sm text-muted">
                  <b className="block text-foreground tabular-nums">{r.points} pts</b>
                  {r.streak} day streak
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
