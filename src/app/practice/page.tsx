import type { Metadata } from "next";
import Link from "next/link";

import { Select } from "@/components/select";
import { Session } from "@/components/session";
import { api, requireUser } from "@/lib/api";
import { LEVELS, type Card, type Topic } from "@/lib/types";

export const metadata: Metadata = { title: "Practice", robots: { index: false } };

const MODES = [
  { href: "/practice?scope=due", title: "Review due", text: "Spaced repetition: what you are about to forget." },
  { href: "/practice?scope=new", title: "Learn new", text: "Questions you have not seen, easiest first." },
  { href: "/practice?mode=mock&level=3", title: "Mock interview", text: "Ten Advanced questions against the clock." },
  { href: "/practice?mode=mock&level=4", title: "FAANG round", text: "Ten big-tech-bar questions, timed." },
  { href: "/practice?scope=bookmarked", title: "Saved", text: "Questions you bookmarked." },
];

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
        <Link href="/practice" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">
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

  const { topics } = await api<{ topics: Topic[] }>("/api/catalog");
  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-3xl font-bold">Practice</h1>
        <p className="mt-2 text-muted">
          {me.stats.due} question{me.stats.due === 1 ? "" : "s"} due for review.
        </p>
      </header>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MODES.map((m) => (
          <li key={m.href}>
            <Link href={m.href} className="card block h-full hover:border-foreground">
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
