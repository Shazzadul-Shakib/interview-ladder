import {
  ArrowRight,
  ChartColumn,
  CheckCheck,
  Eye,
  FileText,
  Flame,
  NotebookPen,
  Repeat,
  Search,
  Target,
  Timer,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Heatmap } from "@/components/heatmap";
import { JsonLd } from "@/components/json-ld";
import { LadderArt } from "@/components/ladder-art";
import { TopicDeck } from "@/components/topic-deck";

import { Level, Meter, RUNGS, Title } from "@/components/ui";
import { api, getMe } from "@/lib/api";
import { SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/site";
import { trackStyle } from "@/lib/tracks";
import { type Answer, type Day, type Topic } from "@/lib/types";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const STEPS = [
  ["Pick a topic", "Start at Basic and climb to FAANG."],
  ["Answer before you look", "Say it out loud or type it, then open the model answer."],
  ["Mark it honestly", "What you miss comes back soon; what you know comes back later."],
  ["Keep the streak", "A few questions a day fills in your activity calendar."],
];

const FEATURES = [
  ["Model answers", "Every question comes with one, in plain words with examples."],
  ["Spaced review", "Marked questions return on a schedule, so you do not forget them."],
  ["Mock rounds", "Timed practice sets, including a FAANG-level round."],
  ["Private notes", "Write your own version of an answer, with code blocks and highlights."],
  ["Progress and streaks", "See what you know in each topic and how often you practise."],
  ["Community", "Add questions and better answers, and like the ones that helped."],
];

const STEP_ICONS = [Target, Eye, CheckCheck, Flame];
const FEATURE_ICONS = [FileText, Repeat, Timer, NotebookPen, ChartColumn, Users];

export default async function Home() {
  const [me, { topics }] = await Promise.all([getMe(), api<{ topics: Topic[] }>("/api/catalog")]);
  const total = topics.reduce((n, t) => n + t.total, 0);
  const tracks = [...Map.groupBy(topics, (t) => t.track).values()];
  const example = topics.find((t) => t.slug === "javascript") ?? topics[0];
  const resume = topics
    .filter((t) => t.lastAt && t.known < t.total)
    .sort((a, b) => b.lastAt!.localeCompare(a.lastAt!))[0];
  const goal = me.user?.dailyGoal ?? 0;
  const activity = me.user ? await api<{ heatmap: Day[]; today: string }>("/api/dashboard") : null;
  // A real question and its model answer from several topics, so the page shows the product itself.
  const DECK = [
    "javascript",
    "dsa",
    "react",
    "nodejs",
    "sql-postgres",
    "system-design",
    "docker-cicd",
    "ai-engineering",
  ];
  const deckTopics = DECK.map((slug) => topics.find((t) => t.slug === slug)).filter((t) => t?.samples[0]);
  const deck = (
    await Promise.all(
      deckTopics.map(async (t) => {
        const q = t!.samples[0];
        const { answers } = await api<{ answers: Answer[] }>(`/api/questions/${encodeURIComponent(q.slug)}`);
        const answer = answers.find((a) => a.editorial)?.body;
        return answer ? { topic: t!.title, level: q.level, title: q.title, href: `/q/${q.slug}`, answer } : null;
      }),
    )
  ).filter((c) => c !== null);

  return (
    <div className="space-y-28 sm:space-y-36">
      <JsonLd data={{ "@type": "WebSite", name: SITE_NAME, description: SITE_TAGLINE, url: SITE_URL }} />

      <section className="pt-4 text-center sm:pt-8">
        <LadderArt className="rise mx-auto mb-6 w-56 sm:w-72" />
        <h1 className="mx-auto max-w-3xl text-4xl leading-[1.05] font-semibold tracking-[-0.035em] sm:text-6xl">
          {SITE_TAGLINE}
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-lg text-muted">
          {total.toLocaleString("en")} questions with model answers across {topics.length} topics. Free to read
          {me.user ? "" : "; sign in to track what you know"}.
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Link prefetch={false} href={resume ? `/learn/${resume.slug}` : "/learn"} className="btn btn-accent cta min-h-12! px-6!">
            {resume ? `Continue ${resume.title}` : "Start learning"}
            <ArrowRight aria-hidden className="size-4" />
          </Link>
          <Link prefetch={false} href="/learn" className="btn min-h-12! px-6!">
            Browse topics
          </Link>
        </div>
        <form action="/search" role="search" className="relative mx-auto mt-6 max-w-xl">
          <Search aria-hidden className="pointer-events-none absolute top-4.5 left-4 size-5 text-muted" />
          <input
            name="q"
            type="search"
            required
            aria-label="Search questions"
            placeholder="Search closures, indexes, rate limit…"
            className="field min-h-14! rounded-2xl! pr-4 pl-12!"
          />
        </form>

        {deck.length > 0 && <TopicDeck cards={deck} />}
      </section>

      {me.stats && (
        <section aria-labelledby="today" className="card grid gap-6 p-6! sm:p-8! md:grid-cols-[1.4fr_1fr]">
          <div>
            <h2 id="today" className="text-xl font-semibold">
              Today
            </h2>
            <p className="mt-1 mb-3 text-muted">
              {me.stats.today} of {goal} done toward your daily goal.
            </p>
            <Meter value={Math.min(me.stats.today, goal)} total={goal} label="Daily goal" />
            <Link prefetch={false} href="/practice?scope=due" className="btn btn-primary mt-5">
              Review {me.stats.due} due
            </Link>
          </div>
          <dl className="grid grid-cols-3 gap-3 self-center">
            {(
              [
                [me.stats.streak, "day streak"],
                [me.stats.known, "known"],
                [me.stats.points, "points"],
              ] as const
            ).map(([value, label]) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="font-mono text-3xl tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {activity && (
        <section aria-labelledby="activity" className="-mt-16 sm:-mt-24">
          <h2 id="activity" className="mb-4 text-xl font-semibold">
            Your activity
          </h2>
          <Heatmap days={activity.heatmap} today={activity.today} />
        </section>
      )}

      {example && (
        <section>
          <h2 className="text-center text-3xl font-semibold sm:text-4xl">Climb four levels</h2>
          <p className="mt-3 text-center text-muted">Every topic goes from Basic to FAANG.</p>
          <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
            {example.samples.map((q) => (
              <li key={q.slug}>
                {/* Each card stands a step taller than the one before. */}
                <Link prefetch={false}
                  href={`/q/${q.slug}`}
                  className="card spot flex flex-col lg:min-h-[var(--h)]"
                  style={{ "--h": `${13 + q.level * 2.25}rem` } as React.CSSProperties}
                >
                  <span className="self-start">
                    <Level level={q.level} />
                  </span>
                  <span className="mt-3 text-sm text-muted">{RUNGS[q.level - 1]}</span>
                  <span className="mt-auto pt-6 leading-snug font-medium">
                    <Title text={q.title} />
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section>
        <h2 className="text-center text-3xl font-semibold sm:text-4xl">Choose your track</h2>
        <p className="mt-3 text-center text-muted">Pick a subject, then climb it one level at a time.</p>
        <ul className="mt-12 grid gap-4 md:grid-cols-6">
          {tracks.map((list, i) => {
            const t = list[0];
            const count = list.reduce((n, x) => n + x.total, 0);
            const known = list.reduce((n, x) => n + x.known, 0);
            const { icon: Icon } = trackStyle(t.track);
            // One row of two, then rows of three.
            const span = i < 2 ? "md:col-span-3" : "md:col-span-2";
            return (
              <li key={t.track} className={`card spot flex flex-col gap-4 p-6! ${span}`}>
                <div className="flex items-start justify-between gap-3">
                  <span className="grid size-11 place-items-center rounded-xl border border-border bg-soft text-accent">
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <span className="font-mono text-xs text-muted">
                    {me.user ? `${known}/${count} known` : `${count} questions`}
                  </span>
                </div>
                <div>
                  <h3 className="text-lg font-semibold">
                    <Link prefetch={false} href={`/learn#${t.track}`} className="underline-offset-4 hover:underline">
                      {t.trackTitle}
                    </Link>
                  </h3>
                  <p className="mt-1 text-sm text-muted">{t.trackSummary}</p>
                </div>
                <ul className="mt-auto flex flex-wrap gap-x-4 text-sm">
                  {list.map((x) => (
                    <li key={x.slug}>
                      <Link prefetch={false}
                        href={`/learn/${x.slug}`}
                        className="inline-flex min-h-8 items-center text-muted underline-offset-4 hover:text-accent hover:underline"
                      >
                        {x.title}
                        <span className="sr-only"> interview questions</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {me.user && <Meter value={known} total={count} label={`${t.trackTitle} progress`} />}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card p-6! sm:p-10!">
        <h2 className="text-2xl font-semibold sm:text-3xl">How it works</h2>
        <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([title, text], i) => {
            const Icon = STEP_ICONS[i];
            return (
              <li key={title}>
                <span className="icon-tile">
                  <Icon aria-hidden className="size-5" />
                </span>
                <b className="mt-4 block font-medium">
                  {i + 1}. {title}
                </b>
                <span className="text-sm text-muted">{text}</span>
              </li>
            );
          })}
        </ol>
        <h2 className="mt-14 text-2xl font-semibold sm:text-3xl">What you get</h2>
        <dl className="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(([title, text], i) => {
            const Icon = FEATURE_ICONS[i];
            return (
              <div key={title} className="border-t border-border pt-4">
                <dt className="flex items-center gap-2.5 font-medium">
                  <Icon aria-hidden className="size-5 text-accent" />
                  {title}
                </dt>
                <dd className="text-sm text-muted">{text}</dd>
              </div>
            );
          })}
        </dl>
      </section>
    </div>
  );
}
