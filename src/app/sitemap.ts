import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { api } from "@/lib/api";
import { SITE_URL } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection(); // the question list lives in the database
  const { topics, questions } = await api<{ topics: { slug: string }[]; questions: { slug: string }[] }>(
    "/api/sitemap",
  );
  return [
    { url: SITE_URL },
    { url: `${SITE_URL}/learn` },
    ...topics.map((t) => ({ url: `${SITE_URL}/learn/${t.slug}` })),
    ...questions.map((q) => ({ url: `${SITE_URL}/q/${q.slug}` })),
  ];
}
