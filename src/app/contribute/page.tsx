import { PenLine } from "lucide-react";
import type { Metadata } from "next";

import { Contribute } from "@/components/contribute";
import { api, requireUser } from "@/lib/api";
import type { Topic } from "@/lib/types";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Add a question", robots: { index: false } };

export default async function ContributePage({ searchParams }: PageProps<"/contribute">) {
  const p = await searchParams;
  const topic = typeof p.topic === "string" ? p.topic : "";
  const level = typeof p.level === "string" ? p.level : "";
  await requireUser(`/contribute?${new URLSearchParams({ topic, level })}`);
  const { topics } = await api<{ topics: Topic[] }>("/api/catalog");
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader icon={PenLine} title="Add a question">
        It is published straight away. Search first so it is not a duplicate.
      </PageHeader>
      <Contribute topics={topics.map(({ slug, title }) => ({ slug, title }))} topic={topic} level={level} />
    </div>
  );
}
