"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { Meter, RUNGS } from "@/components/ui";

export type LevelInfo = { level: number; name: string; known: number; total: number };

/**
 * Level switching happens here, in the browser. The server sends every level's list once,
 * so a tab click or back/forward between levels never waits on a render.
 */
export function LevelTabs({
  slug,
  levels,
  start,
  signedIn,
  panels,
}: {
  slug: string;
  levels: LevelInfo[];
  start: number;
  signedIn: boolean;
  panels: React.ReactNode[];
}) {
  const asked = Number(useSearchParams().get("level"));
  const current = levels.find((l) => l.level === asked) ?? levels[start - 1];
  const following = levels.slice(current.level).find((l) => l.total > 0);
  const select = (level: number) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    window.history.pushState(null, "", `?level=${level}`); // Next syncs useSearchParams with this
  };

  return (
    <>
      <nav aria-label="Level" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {levels.map((l) => (
          <Link prefetch={false}
            key={l.level}
            href={`?level=${l.level}`}
            scroll={false}
            onClick={select(l.level)}
            aria-current={l === current}
            className="chip flex-col items-stretch! justify-start gap-2! p-4"
          >
            <span className="flex items-baseline justify-between gap-2">
              <b className="text-base text-foreground">{l.name}</b>
              <span className="font-mono text-xs">{signedIn ? `${l.known}/${l.total}` : l.total}</span>
            </span>
            <span className="text-sm leading-snug">{RUNGS[l.level - 1]}</span>
            {signedIn && (
              <span className="mt-auto block">
                <Meter value={l.known} total={l.total} label={`${l.name} progress`} />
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
          {signedIn && (
            <div className="flex flex-wrap gap-2">
              <Link prefetch={false} href={`/practice?topic=${slug}`} className="btn btn-quiet">
                Practise all levels
              </Link>
              <Link prefetch={false} href={`/contribute?topic=${slug}&level=${current.level}`} className="btn">
                Add a question
              </Link>
              {current.total > 0 && (
                <Link prefetch={false} href={`/practice?topic=${slug}&level=${current.level}`} className="btn btn-primary">
                  Practise {current.name}
                </Link>
              )}
            </div>
          )}
        </div>
        {panels[current.level - 1]}
        {following && (
          <div className="flex justify-end">
            <Link prefetch={false} href={`?level=${following.level}`} scroll={false} onClick={select(following.level)} className="btn">
              Next level: {following.name}
              <ArrowRight aria-hidden className="size-4" />
            </Link>
          </div>
        )}
      </section>
    </>
  );
}
