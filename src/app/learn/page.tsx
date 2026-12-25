import { BookOpen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Filter } from "@/components/filter";
import { Meter, PageHeader } from "@/components/ui";
import { api, getMe } from "@/lib/api";
import { trackStyle } from "@/lib/tracks";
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
        <PageHeader icon={BookOpen} title="Learn">
          Pick one topic. Each has its own page, from Basic to FAANG.
        </PageHeader>
        <nav aria-label="Tracks" className="mt-4 flex flex-wrap gap-2">
          {tracks.map(([slug, list]) => (
            <a key={slug} href={`#${slug}`} className="chip">
              {list[0].trackTitle}
            </a>
          ))}
        </nav>
      </header>
      <Filter label="Find a topic">
        {tracks.map(([slug, list]) => {
          const { icon: Icon, hue } = trackStyle(slug);
          return (
            <section key={slug} id={slug} data-filter-group className="scroll-mt-20">
              <h2 className="flex items-center gap-3 text-xl font-semibold">
                <span className="hue hue-chip" style={{ "--h": hue } as React.CSSProperties}>
                  <Icon aria-hidden className="size-5" />
                </span>
                {list[0].trackTitle}
              </h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((t) => (
                  <li key={t.slug} data-filter={`${t.title} ${t.summary} ${t.trackTitle}`} className="rise">
                    <Link prefetch={false} href={`/learn/${t.slug}`} className="card spot flex h-full flex-col gap-2">
                      <h3 className="font-semibold">{t.title}</h3>
                      <p className="text-sm text-muted">{t.summary}</p>
                      <p className="mt-auto pt-2 font-mono text-xs text-muted">
                        {me.user ? `${t.known}/${t.total} known` : `${t.total} questions`}
                      </p>
                      {me.user && <Meter value={t.known} total={t.total} label={`${t.title} progress`} />}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </Filter>
    </div>
  );
}
