import { ArrowLeft, Check, Heart, RotateCcw } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { cache, Fragment } from "react";

import { Filter } from "@/components/filter";
import { Breadcrumbs } from "@/components/json-ld";
import { LevelTabs } from "@/components/level-tabs";
import { PageHeader, Title } from "@/components/ui";
import { api, getMe } from "@/lib/api";
import { trackStyle } from "@/lib/tracks";
import { LEVELS, type QuestionRow, type TopicDetail } from "@/lib/types";

type Data = { topic: TopicDetail; questions: QuestionRow[] };

// Shared by generateMetadata and the page, so one request serves both.
const load = cache((slug: string) => api<Data>(`/api/topics/${encodeURIComponent(slug)}`));

export async function generateMetadata({ params }: PageProps<"/learn/[slug]">): Promise<Metadata> {
  const { topic } = await load((await params).slug);
  // One address for every level filter.
  return {
    title: `${topic.title} interview questions`,
    description: topic.summary,
    alternates: { canonical: `/learn/${topic.slug}` },
  };
}

export default async function TopicPage({ params }: PageProps<"/learn/[slug]">) {
  const { slug } = await params;
  const [{ topic, questions }, me] = await Promise.all([load(slug), getMe()]);
  const trackIcon = trackStyle(topic.track).icon;
  const levels = LEVELS.map((name, i) => {
    const list = questions.filter((q) => q.level === i + 1);
    return { level: i + 1, name, list, known: list.filter((q) => q.state === "known").length };
  });
  // Without a choice in the address, open the first level that still has work.
  const start = levels.find((l) => l.known < l.list.length) ?? levels[0];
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
        <Link prefetch={false}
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

      <LevelTabs
        slug={topic.slug}
        levels={levels.map((l) => ({ level: l.level, name: l.name, known: l.known, total: l.list.length }))}
        start={start.level}
        signedIn={!!me.user}
        panels={levels.map((l) => (
          <Fragment key={l.level}>
          {l.list.length === 0 ? (
            <p className="text-muted">No questions at this level yet.</p>
          ) : (
            <Filter key={l.level} label={`Find in ${l.name} questions`}>
              <ol className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
                {l.list.map((q) => (
                  <li key={q.id} data-filter={`${q.title} ${q.kind}`}>
                    <Link prefetch={false}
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
          </Fragment>
        ))}
      />
    </div>
  );
}
