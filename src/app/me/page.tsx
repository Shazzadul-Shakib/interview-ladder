import type { Metadata } from "next";
import Link from "next/link";

import { BadgeGrid } from "@/components/badges";
import { Heatmap } from "@/components/heatmap";
import { Avatar, Meter, Stat, Title } from "@/components/ui";
import { api, requireUser } from "@/lib/api";
import type { Badge, Bookmark, Day, Friend, Stats, TopicProgress } from "@/lib/types";

export const metadata: Metadata = { title: "My progress", robots: { index: false } };

type Data = {
  stats: Stats;
  heatmap: Day[];
  badges: Badge[];
  topics: TopicProgress[];
  friends: Friend[];
  bookmarks: Bookmark[];
  today: string;
};

export default async function Dashboard() {
  const me = await requireUser("/me");
  const d = await api<Data>("/api/dashboard");
  const started = d.topics.filter((t) => t.seen > 0).sort((a, b) => b.lastAt!.localeCompare(a.lastAt!));
  const resume = started.find((t) => t.known < t.total);
  const nextUp = resume ?? d.topics.find((t) => t.seen === 0 && t.total > 0);
  const goal = Math.min(d.stats.today, me.user.dailyGoal);

  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Hi, {me.user.displayName}</h1>
      </header>

      {nextUp && (
        <section className="card sm:p-8">
          <p className="text-sm text-muted">{resume ? "Pick up where you left off" : "Start here"}</p>
          <h2 className="mt-1 text-2xl font-semibold">{nextUp.title}</h2>
          <p className="mt-1 font-mono text-xs text-muted">
            {nextUp.known} of {nextUp.total} known
          </p>
          <div className="actions mt-5">
            {d.stats.due > 0 && (
              <Link prefetch={false} href="/practice?scope=due" className="btn">
                Review {d.stats.due} due
              </Link>
            )}
            <Link prefetch={false} href={`/learn/${nextUp.slug}`} className="btn btn-primary">
              Continue
            </Link>
          </div>
        </section>
      )}

      <section aria-label="Summary" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat value={d.stats.streak} label={`day streak · best ${d.stats.longest}`} />
        <Stat value={d.stats.points} label="points" />
        <Stat value={d.stats.known} label="questions known" />
        <Stat value={d.stats.due} label="due for review" />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">
          Today&apos;s goal: {goal} of {me.user.dailyGoal}
        </h2>
        <Meter value={goal} total={me.user.dailyGoal} label="Daily goal" />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Activity</h2>
        <Heatmap days={d.heatmap} today={d.today} />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Badges</h2>
        {d.badges.length === 0 ? (
          <p className="text-muted">
            Finish a{" "}
            <Link prefetch={false} href="/practice" className="underline">
              mock interview
            </Link>{" "}
            to earn your first badge.
          </p>
        ) : (
          <BadgeGrid badges={d.badges} />
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Topics</h2>
        <ul className="card grid gap-x-10 sm:grid-cols-2">
          {d.topics.map((t) => (
            <li key={t.slug}>
              <Link prefetch={false} href={`/learn/${t.slug}`} className="block py-3">
                <span className="mb-2 flex justify-between gap-3">
                  <span>{t.title}</span>
                  <span className="shrink-0 text-sm text-muted">
                    {t.known}/{t.total}
                  </span>
                </span>
                <Meter value={t.known} total={t.total} label={`${t.title} progress`} />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-10 md:grid-cols-2">
        <section className="space-y-3">
          <h2 className="text-xl font-bold">People you follow</h2>
          {d.friends.length === 0 ? (
            <p className="text-muted">
              Follow people from the{" "}
              <Link prefetch={false} href="/leaderboard" className="underline">
                leaderboard
              </Link>{" "}
              to compare progress.
            </p>
          ) : (
            <ul className="space-y-2">
              {d.friends.map((f) => (
                <li key={f.username}>
                  <Link prefetch={false} href={`/u/${f.username}`} className="card flex items-center gap-3 p-3">
                    <Avatar name={f.displayName} url={f.avatarUrl} />
                    <span className="min-w-0 flex-1 truncate font-bold">{f.displayName}</span>
                    <span className="text-sm text-muted">
                      {f.points} pts · {f.known} known · {f.streak} day streak
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="space-y-3">
          <h2 className="text-xl font-bold">Saved questions</h2>
          {d.bookmarks.length === 0 ? (
            <p className="text-muted">Press Save on any question to keep it here.</p>
          ) : (
            <ul className="space-y-2">
              {d.bookmarks.map((b) => (
                <li key={b.slug}>
                  <Link prefetch={false} href={`/q/${b.slug}`} className="card block p-3">
                    <Title text={b.title} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
