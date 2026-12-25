import { Search as SearchIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { LadderArt } from "@/components/ladder-art";
import { Select } from "@/components/select";
import { Level, PageHeader, Title } from "@/components/ui";
import { api } from "@/lib/api";
import { LEVELS, type QuestionRow } from "@/lib/types";

export const metadata: Metadata = { title: "Search", robots: { index: false } };

export default async function Search({ searchParams }: PageProps<"/search">) {
  const p = await searchParams;
  const q = typeof p.q === "string" ? p.q : "";
  const level = typeof p.level === "string" ? p.level : "";
  const { questions } = q
    ? await api<{ questions: QuestionRow[] }>(`/api/search?${new URLSearchParams({ q, level })}`)
    : { questions: [] as QuestionRow[] };
  return (
    <div className="space-y-6">
      <PageHeader icon={SearchIcon} title="Search">
        Find any question by a word or an idea.
      </PageHeader>
      <form role="search" className="flex flex-col gap-3 sm:flex-row">
        <input
          name="q"
          type="search"
          autoFocus={!q}
          defaultValue={q}
          aria-label="Search questions"
          placeholder="closures, indexes, rate limit…"
          className="field flex-1"
        />
        <Select
          key={level}
          name="level"
          label="Level"
          defaultValue={level}
          className="sm:w-44"
          options={[{ value: "", label: "Any level" }, ...LEVELS.map((n, i) => ({ value: String(i + 1), label: n }))]}
        />
        <button className="btn btn-primary">Search</button>
      </form>
      {q && (
        <p className="text-muted" role="status">
          {questions.length
            ? `${questions.length} result${questions.length > 1 ? "s" : ""}`
            : "Nothing matched. Try fewer words."}
        </p>
      )}
      {(!q || questions.length === 0) && <LadderArt className="mx-auto w-64 opacity-80" />}
      <ul className="rows empty:hidden">
        {questions.map((r) => (
          <li key={r.id}>
            <Link prefetch={false} href={`/q/${r.slug}`} className="block px-1 py-4 hover:bg-soft">
              <b>
                <Title text={r.title} />
              </b>
              <span className="mt-2 flex flex-wrap gap-2 text-sm text-muted">
                <Level level={r.level} />
                {r.topic}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
