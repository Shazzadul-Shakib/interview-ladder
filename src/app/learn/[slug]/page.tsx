import { ArrowLeft, ArrowRight, Check, Heart, RotateCcw } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Filter } from "@/components/filter";
import { Breadcrumbs } from "@/components/json-ld";
import { Meter, PageHeader, RUNGS, Title } from "@/components/ui";
import { api, getMe } from "@/lib/api";
import { trackStyle } from "@/lib/tracks";
import { LEVELS, type QuestionRow, type Topic, type TopicDetail } from "@/lib/types";

type Data = { topic: TopicDetail; questions: QuestionRow[] };

const load = (slug: string) => api<Data>(`/api/topics/${encodeURIComponent(slug)}`);

export async function generateMetadata({ params }: PageProps<"/learn/[slug]">): Promise<Metadata> {
  const { topic } = await load((await params).slug);
  // One address for every level filter.
  return {
    title: `${topic.title} interview questions`,
    description: topic.summary,
    alternates: { canonical: `/learn/${topic.slug}` },
  };
}

export default async function TopicPage({ params, searchParams }: PageProps<"/learn/[slug]">) {
  const [{ slug }, query, me] = await Promise.all([params, searchParams, getMe()]);
  const { topic, questions } = await load(slug);
  const { topics } = await api<{ topics: Topic[] }>("/api/catalog");
  const trackIcon = trackStyle(topics.find((t) => t.slug === topic.slug)?.track ?? "").icon;
  const levels = LEVELS.map((name, i) => {
    const list = questions.filter((q) => q.level === i + 1);
    return { level: i + 1, name, list, known: list.filter((q) => q.state === "known").length };
  });
  // Without a choice in the address, open the first level that still has work.
  const start = levels.find((l) => l.known < l.list.length) ?? levels[0];
  const current = levels[Number(query.level) - 1] ?? start;
  const following = levels.slice(current.level).find((l) => l.list.length > 0);
  const known = levels.reduce((n, l) => n + l.known, 0);

  return (
    <div className="space-y-8">
      <Breadcrumbs
        trail={[
          ["Learn", "/learn"],
          [topic.title, `/learn/${topic.slug}`],
        ]}
      />
      <header>
        <Link
          href="/learn"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-foreground"
        >
          <ArrowLeft aria-hidden className="size-4" />
          All topics
        </Link>
        <div className="mt-2">
          <PageHeader icon={trackIcon} title={topic.title}>
            {topic.summary}
          </PageHeader>
        </div>
        {me.user && (
          <p className="mt-2 font-mono text-sm text-muted">
            {known}/{questions.length} known
          </p>
        )}
      </header>

      <nav aria-label="Level" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {levels.map((l) => (
          <Link
            key={l.level}
            href={`?level=${l.level}`}
            scroll={false}
            aria-current={l === current}
            className="chip flex-col items-stretch! justify-start gap-2! p-4"
          >
            <span className="flex items-baseline justify-between gap-2">
              <b className="text-base text-foreground">{l.name}</b>
              <span className="font-mono text-xs">{me.user ? `${l.known}/${l.list.length}` : l.list.length}</span>
            </span>
            <span className="text-sm leading-snug">{RUNGS[l.level - 1]}</span>
            {me.user && (
              <span className="mt-auto block">
                <Meter value={l.known} total={l.list.length} label={`${l.name} progress`} />
              </span>
            )}
          </Link>
        ))}
      </nav>

      <section aria-labelledby="level-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="level-heading" className="text-xl font-semibold">
            {current.name} questions
          </h2>
          {me.user && (
            <div className="flex flex-wrap gap-2">
              <Link href={`/practice?topic=${topic.slug}`} className="btn btn-quiet">
                Practise all levels
              </Link>
              <Link href={`/contribute?topic=${topic.slug}&level=${current.level}`} className="btn">
                Add a question
              </Link>
              {current.list.length > 0 && (
                <Link href={`/practice?topic=${topic.slug}&level=${current.level}`} className="btn btn-primary">
                  Practise {current.name}
                </Link>
              )}
            </div>
          )}
        </div>
        {current.list.length === 0 ? (
          <p className="text-muted">No questions at this level yet.</p>
        ) : (
          <Filter key={current.level} label={`Find in ${current.name} questions`}>
            <ol className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
              {current.list.map((q) => (
                <li key={q.id} data-filter={`${q.title} ${q.kind}`}>
                  <Link
                    href={`/q/${q.slug}`}
                    className="flex items-center gap-4 px-4 py-4 hover:bg-soft focus-visible:-outline-offset-2"
                  >
                    {me.user && (
                      <span
                        className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${q.state === "known" ? "border-foreground bg-foreground text-background" : q.state ? "border-danger text-danger" : "border-border"}`}
                      >
                        {q.state === "known" && <Check aria-label="Known" className="size-3.5" />}
                        {q.state === "learning" && <RotateCcw aria-label="Review again" className="size-3.5" />}
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">
                        <Title text={q.title} />
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                        <span>{q.kind}</span>
                        {q.source === "community" && <span className="tag">community</span>}
                        {q.likes > 0 && (
                          <span className="flex items-center gap-1">
                            <Heart aria-hidden className="size-3.5" />
                            {q.likes}
                            <span className="sr-only">likes</span>
                          </span>
                        )}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </Filter>
        )}
        {following && (
          <div className="flex justify-end">
            <Link href={`?level=${following.level}`} className="btn">
              Next level: {following.name}
              <ArrowRight aria-hidden className="size-4" />
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
