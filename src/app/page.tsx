import type { Metadata } from "next";
import Link from "next/link";

import { JsonLd } from "@/components/json-ld";

import { Level, Meter, Stat, Title } from "@/components/ui";
import { api, getMe } from "@/lib/api";
import { SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/site";
import { type Topic } from "@/lib/types";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const STEPS = [
  ["Pick a topic", "Start at Basic and climb to FAANG."],
  ["Answer before you look", "Say it out loud or type it, then open the model answer."],
  ["Mark it honestly", "What you miss comes back soon; what you know comes back later."],
  ["Keep the streak", "A few questions a day fills in your activity calendar."],
];

const FEATURES = [
  ["Model answers", "Every question comes with one, short enough to say in an interview."],
  ["Spaced review", "Marked questions return on a schedule, so you do not forget them."],
  ["Mock rounds", "Timed practice sets, including a FAANG-level round."],
  ["Private notes", "Write your own version of an answer, with code blocks and highlights."],
  ["Progress and streaks", "See what you know in each topic and how often you practise."],
  ["Community", "Add questions and better answers, and like the ones that helped."],
];

const RUNGS = [
  "Definitions and the everyday basics.",
  "How it works, and when to use what.",
  "Trade-offs, failure modes and debugging.",
  "Design and depth at the big-tech bar.",
];

export default async function Home() {
  const [me, { topics }] = await Promise.all([getMe(), api<{ topics: Topic[] }>("/api/catalog")]);
  const total = topics.reduce((n, t) => n + t.total, 0);
  const tracks = [...Map.groupBy(topics, (t) => t.track).values()];
  const example = topics.find((t) => t.slug === "javascript") ?? topics[0];
  const resume = topics
    .filter((t) => t.lastAt && t.known < t.total)
    .sort((a, b) => b.lastAt!.localeCompare(a.lastAt!))[0];

  return (
    <div className="space-y-20">
      <JsonLd data={{ "@type": "WebSite", name: SITE_NAME, description: SITE_TAGLINE, url: SITE_URL }} />
      <section className="pt-6 sm:pt-14">
        <h1 className="max-w-3xl text-4xl leading-[1.1] font-semibold sm:text-6xl">{SITE_TAGLINE}</h1>
        <p className="mt-5 max-w-xl text-lg text-muted">
          {total.toLocaleString("en")} questions with model answers across {topics.length} topics. Free to read
          {me.user ? "" : "; sign in to track what you know"}.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={resume ? `/learn/${resume.slug}` : "/learn"} className="btn btn-primary">
            {resume ? `Continue ${resume.title}` : "Start learning"}
          </Link>
          {me.user && (
            <Link href="/practice?scope=due" className="btn">
              Review {me.stats?.due ?? 0} due
            </Link>
          )}
        </div>
      </section>

      {me.stats && (
        <section aria-label="Your progress" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat value={me.stats.streak} label="day streak" />
          <Stat value={me.stats.points} label="points" />
          <Stat value={me.stats.known} label="questions known" />
          <Stat value={`${me.stats.today}/${me.user!.dailyGoal}`} label="today's goal" />
        </section>
      )}

      {example && (
        <section>
          <h2 className="text-xl font-semibold">What you will solve</h2>
          <p className="mt-1 mb-4 text-muted">Four rungs in every topic. A {example.title} example of each:</p>
          <ol className="rows">
            {example.samples.map((q) => (
              <li key={q.slug}>
                <Link href={`/q/${q.slug}`} className="group grid gap-x-8 gap-y-1 py-4 md:grid-cols-[16rem_1fr]">
                  <span className="space-y-1">
                    <Level level={q.level} />
                    <span className="block text-sm text-muted">{RUNGS[q.level - 1]}</span>
                  </span>
                  <span className="self-center font-medium group-hover:text-accent">
                    <Title text={q.title} />
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section>
        <h2 className="mb-4 text-xl font-semibold">What you get</h2>
        <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(([title, text]) => (
            <div key={title} className="border-t border-border pt-4">
              <dt className="font-medium">{title}</dt>
              <dd className="text-sm text-muted">{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold">Tracks</h2>
        <ul className="rows">
          {tracks.map((list) => {
            const t = list[0];
            const count = list.reduce((n, x) => n + x.total, 0);
            const known = list.reduce((n, x) => n + x.known, 0);
            return (
              <li key={t.track} className="grid gap-x-8 gap-y-2 py-5 md:grid-cols-[16rem_1fr]">
                <div className="space-y-1">
                  <Link href={`/learn#${t.track}`} className="font-semibold underline-offset-4 hover:underline">
                    {t.trackTitle}
                  </Link>
                  <p className="font-mono text-xs text-muted">
                    {count} questions{me.user ? ` · ${known} known` : ""}
                  </p>
                  {me.user && <Meter value={known} total={count} label={`${t.trackTitle} progress`} />}
                </div>
                <div>
                  <p className="text-sm text-muted">{t.trackSummary}</p>
                  <ul className="mt-1 flex flex-wrap gap-x-4">
                    {list.map((x) => (
                      <li key={x.slug}>
                        <Link
                          href={`/learn/${x.slug}`}
                          className="inline-flex min-h-9 items-center text-sm underline-offset-4 hover:text-accent hover:underline"
                        >
                          {x.title}
                          <span className="sr-only"> interview questions</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold">How it works</h2>
        <ol className="grid gap-6 sm:grid-cols-4">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="border-t border-border pt-4">
              <b className="block font-medium">
                {i + 1}. {title}
              </b>
              <span className="text-sm text-muted">{text}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
