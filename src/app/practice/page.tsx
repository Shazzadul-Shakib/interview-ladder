import { Dumbbell } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { BadgeGrid } from "@/components/badges";
import { ExamBuilder } from "@/components/exam-builder";
import { Select } from "@/components/select";
import { Session } from "@/components/session";
import { api, requireUser } from "@/lib/api";
import { LEVELS, type Badge, type Card, type ExamSummary, type Preset, type Topic } from "@/lib/types";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Practice", robots: { index: false } };

const MODES = [
  { href: "/practice?scope=due", title: "Review due", text: "Spaced repetition: what you are about to forget." },
  { href: "/practice?scope=new", title: "Learn new", text: "Questions you have not seen, easiest first." },
  { href: "/practice?scope=bookmarked", title: "Saved", text: "Questions you bookmarked." },
];

const when = (iso: string) =>
  new Date(iso).toLocaleDateString("en", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function Practice({ searchParams }: PageProps<"/practice">) {
  const p = await searchParams;
  const get = (k: string) => (typeof p[k] === "string" ? (p[k] as string) : "");
  const [topic, level, scope, mode] = [get("topic"), get("level"), get("scope"), get("mode")];
  const query = new URLSearchParams({ topic, level, scope, mode }).toString();
  const here = `/practice?${query}`;
  const me = await requireUser(here);
  const running = topic || level || scope || mode;

  if (running) {
    const params = new URLSearchParams({ topic, level, scope, limit: mode === "mock" ? "10" : "20" });
    const { cards } = await api<{ cards: Card[] }>(`/api/practice?${params}`);
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Link prefetch={false} href="/practice" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">
          All practice modes
        </Link>
        <h1 className="sr-only">Practice session</h1>
        {/* The key restarts the session when the set changes. */}
        <Session
          key={cards.map((c) => c.id).join()}
          cards={cards}
          again={here}
          mode={mode === "mock" ? "mock" : scope === "due" ? "review" : "flashcards"}
        />
      </div>
    );
  }

  const [{ topics }, { presets }, { exams }, dash] = await Promise.all([
    api<{ topics: Topic[] }>("/api/catalog"),
    api<{ presets: Preset[] }>("/api/exams/options"),
    api<{ exams: ExamSummary[] }>("/api/exams"),
    api<{ badges: Badge[] }>("/api/dashboard"),
  ]);
  const active = exams.find((e) => e.status === "active");
  const history = exams.filter((e) => e.status === "finished");
  return (
    <div className="space-y-8">
      <PageHeader icon={Dumbbell} title="Practice">
        {me.stats.due} question{me.stats.due === 1 ? "" : "s"} due for review.
      </PageHeader>
      {active && (
        <Link prefetch={false}
          href={`/practice/exam/${active.id}`}
          className="card flex flex-wrap items-center gap-3 hover:border-foreground"
        >
          <span className="min-w-0 flex-1">
            <b className="block">Resume: {active.title}</b>
            <span className="text-sm text-muted">
              {active.total} questions, started {when(active.startedAt)}
            </span>
          </span>
          <span className="btn btn-primary">Continue</span>
        </Link>
      )}
      <ExamBuilder presets={presets} topics={topics} />
      {history.length > 0 && (
        <section className="space-y-3" aria-labelledby="history">
          <h2 id="history" className="text-xl font-semibold">
            Your interviews
          </h2>
          <ul className="rows">
            {history.map((e) => {
              const percent = Math.round((e.got * 100) / e.total);
              return (
                <li key={e.id}>
                  <Link prefetch={false} href={`/practice/exam/${e.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-3">
                    <b className={`w-12 font-mono tabular-nums ${percent >= 70 ? "text-accent" : "text-muted"}`}>
                      {percent}%
                    </b>
                    <span className="min-w-0 flex-1 truncate">{e.title}</span>
                    <span className="text-sm text-muted">
                      {e.got}/{e.total} ·{" "}
                      {e.seconds != null
                        ? `${Math.floor(e.seconds / 60)}:${String(e.seconds % 60).padStart(2, "0")}`
                        : ""}{" "}
                      · {when(e.startedAt)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {dash.badges.length > 0 && (
        <section className="space-y-3" aria-labelledby="badges">
          <h2 id="badges" className="text-xl font-semibold">
            Your badges
          </h2>
          <BadgeGrid badges={dash.badges} />
        </section>
      )}
      <h2 className="text-xl font-semibold">Quick practice</h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MODES.map((m) => (
          <li key={m.href}>
            <Link prefetch={false} href={m.href} className="card block h-full hover:border-foreground">
              <b className="block text-lg">{m.title}</b>
              <span className="text-[15px] text-muted">{m.text}</span>
            </Link>
          </li>
        ))}
      </ul>
      <form className="card grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
        <input type="hidden" name="scope" value="all" />
        <div className="font-bold">
          Topic
          <Select
            name="topic"
            label="Topic"
            className="mt-1"
            options={[{ value: "", label: "All topics" }, ...topics.map((t) => ({ value: t.slug, label: t.title }))]}
          />
        </div>
        <div className="font-bold">
          Level
          <Select
            name="level"
            label="Level"
            className="mt-1"
            options={[
              { value: "", label: "Every level" },
              ...LEVELS.map((n, i) => ({ value: String(i + 1), label: n })),
            ]}
          />
        </div>
        <button className="btn btn-primary">Start</button>
      </form>
    </div>
  );
}
