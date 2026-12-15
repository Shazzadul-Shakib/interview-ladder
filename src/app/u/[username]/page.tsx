import type { Metadata } from "next";

import { BadgeGrid } from "@/components/badges";
import { Follow } from "@/components/follow";
import { Heatmap } from "@/components/heatmap";
import { Avatar, Stat } from "@/components/ui";
import { api, getMe } from "@/lib/api";
import type { Badge, Day, ProfileStats, ProfileUser } from "@/lib/types";

type Data = {
  user: ProfileUser;
  stats: ProfileStats;
  heatmap: Day[];
  badges: Badge[];
  mine: boolean;
  today: string;
};

export async function generateMetadata({ params }: PageProps<"/u/[username]">): Promise<Metadata> {
  return { title: (await params).username, robots: { index: false } };
}

export default async function Profile({ params }: PageProps<"/u/[username]">) {
  const [{ username }, me] = await Promise.all([params, getMe()]);
  const { user, stats, heatmap, badges, mine, today } = await api<Data>(`/api/users/${encodeURIComponent(username)}`);
  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-center gap-4">
        <Avatar name={user.displayName} url={user.avatarUrl} />
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-bold">{user.displayName}</h1>
          <p className="text-muted">
            @{user.username} · {user.followers} follower{user.followers === 1 ? "" : "s"}
          </p>
        </div>
        {me.user && !mine && <Follow username={user.username} following={user.following} signedIn />}
      </header>
      {user.bio && <p className="max-w-prose">{user.bio}</p>}
      <section aria-label="Summary" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat value={stats.points} label="points" />
        <Stat value={stats.streak} label="day streak" />
        <Stat value={stats.known} label="known" />
        <Stat value={user.questions} label="questions added" />
        <Stat value={user.answers} label="answers" />
      </section>
      {badges.length > 0 && (
        <section className="space-y-3" aria-labelledby="badges">
          <h2 id="badges" className="text-xl font-semibold">
            Badges
          </h2>
          <BadgeGrid badges={badges} />
        </section>
      )}
      <Heatmap days={heatmap} today={today} />
    </div>
  );
}
