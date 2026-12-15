import type { Metadata } from "next";
import Link from "next/link";

import { Level, Meter, Title } from "@/components/ui";
import { api, getMe } from "@/lib/api";
import type { Topic } from "@/lib/types";

export const metadata: Metadata = {
  title: "Learn",
  description: "Interview questions by topic, from Basic to FAANG.",
  alternates: { canonical: "/learn" },
};

export default async function Learn() {
  const [me, { topics }] = await Promise.all([getMe(), api<{ topics: Topic[] }>("/api/catalog")]);
  const tracks = [...Map.groupBy(topics, (t) => t.track)];
  return (
    <div className="space-y-12">
      <header>
        <h1 className="text-3xl font-bold">Learn</h1>
        <p className="mt-2 text-muted">
          The questions you will solve, topic by topic. Each topic climbs from Basic to FAANG; here is one from every
          level.
        </p>
        <nav aria-label="Tracks" className="mt-4 flex flex-wrap gap-2">
          {tracks.map(([slug, list]) => (
            <a key={slug} href={`#${slug}`} className="chip">
              {list[0].trackTitle}
            </a>
          ))}
        </nav>
      </header>
      {tracks.map(([slug, list]) => (
        <section key={slug} id={slug} className="scroll-mt-20">
          <h2 className="text-2xl font-bold">{list[0].trackTitle}</h2>
          <ul className="rows mt-3">
            {list.map((t) => (
              <li key={t.slug} className="grid gap-x-10 gap-y-3 py-6 md:grid-cols-[18rem_1fr]">
                <div className="space-y-2">
                  <h3 className="font-semibold">
                    <Link href={`/learn/${t.slug}`} className="underline-offset-4 hover:text-accent hover:underline">
                      {t.title}
                    </Link>
                  </h3>
                  <p className="text-sm text-muted">{t.summary}</p>
                  <p className="font-mono text-xs text-muted">
                    {me.user ? `${t.known}/${t.total} known` : `${t.total} questions`}
                  </p>
                  {me.user && <Meter value={t.known} total={t.total} label={`${t.title} progress`} />}
                </div>
                <div>
                  <ul>
                    {t.samples.map((q) => (
                      <li key={q.slug}>
                        <Link
                          href={`/q/${q.slug}`}
                          className="flex min-h-11 items-center gap-3 py-1 text-sm hover:text-accent"
                        >
                          <span className="w-28 shrink-0">
                            <Level level={q.level} />
                          </span>
                          <span className="min-w-0">
                            <Title text={q.title} />
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={`/learn/${t.slug}`}
                    className="inline-flex min-h-11 items-center text-sm text-muted underline underline-offset-4 hover:text-foreground"
                  >
                    All {t.total} {t.title} questions
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
