import { Check, Heart, RotateCcw } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Breadcrumbs } from "@/components/json-ld";
import { Level, Meter, Title } from "@/components/ui";
import { api, getMe } from "@/lib/api";
import { LEVELS, type QuestionRow, type TopicDetail } from "@/lib/types";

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
  const level = Math.min(4, Math.max(0, Number(query.level) || 0));
  const shown = level ? questions.filter((q) => q.level === level) : questions;
  const known = questions.filter((q) => q.state === "known").length;
  const practice = `/practice?topic=${topic.slug}${level ? `&level=${level}` : ""}`;

  return (
    <div className="space-y-6">
      <Breadcrumbs
        trail={[
          ["Learn", "/learn"],
          [topic.title, `/learn/${topic.slug}`],
        ]}
      />
      <header>
        <p className="text-sm text-muted">
          <Link href="/learn" className="underline underline-offset-4">
            Learn
          </Link>{" "}
          · {topic.track}
        </p>
        <h1 className="mt-1 text-3xl font-bold sm:text-4xl">{topic.title}</h1>
        <p className="mt-2 max-w-prose text-muted">{topic.summary}</p>
      </header>
      {me.user && (
        <div className="max-w-md space-y-2">
          <Meter value={known} total={questions.length} label="Topic progress" />
          <p className="text-sm text-muted">
            {known} of {questions.length} known
          </p>
        </div>
      )}
      {me.user && (
        <div className="flex flex-wrap gap-3">
          <Link href={practice} className="btn btn-primary">
            Practise {level ? LEVELS[level - 1] : "this topic"}
          </Link>
          <Link href={`/contribute?topic=${topic.slug}${level ? `&level=${level}` : ""}`} className="btn">
            Add a question
          </Link>
        </div>
      )}
      <nav aria-label="Level" className="flex flex-wrap gap-2">
        {["All", ...LEVELS].map((name, i) => (
          <Link
            key={name}
            href={i ? `?level=${i}` : `/learn/${topic.slug}`}
            scroll={false}
            aria-current={level === i}
            className="chip"
          >
            {name} <b>{i ? questions.filter((q) => q.level === i).length : questions.length}</b>
          </Link>
        ))}
      </nav>
      {shown.length === 0 ? (
        <p className="text-muted">No questions at this level yet.</p>
      ) : (
        <ol className="rows">
          {shown.map((q) => (
            <li key={q.id}>
              <Link href={`/q/${q.slug}`} className="flex items-center gap-3 px-1 py-4 hover:bg-soft">
                {me.user && (
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${q.state === "known" ? "border-foreground bg-foreground text-background" : q.state ? "border-danger text-danger" : "border-border"}`}
                  >
                    {q.state === "known" && <Check aria-label="Known" className="size-3.5" />}
                    {q.state === "learning" && <RotateCcw aria-label="Review again" className="size-3.5" />}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">
                    <Title text={q.title} />
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                    <Level level={q.level} />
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
      )}
    </div>
  );
}
