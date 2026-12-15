import type { Metadata } from "next";

import { Contribute } from "@/components/contribute";
import { api, requireUser } from "@/lib/api";
import type { Topic } from "@/lib/types";

export const metadata: Metadata = { title: "Add a question", robots: { index: false } };

export default async function ContributePage({ searchParams }: PageProps<"/contribute">) {
  const p = await searchParams;
  const topic = typeof p.topic === "string" ? p.topic : "";
  const level = typeof p.level === "string" ? p.level : "";
  await requireUser(`/contribute?${new URLSearchParams({ topic, level })}`);
  const { topics } = await api<{ topics: Topic[] }>("/api/catalog");
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-3xl font-bold">Add a question</h1>
      <p className="text-muted">It is published straight away. Search first so it is not a duplicate.</p>
      <Contribute topics={topics.map(({ slug, title }) => ({ slug, title }))} topic={topic} level={level} />
    </div>
  );
}
