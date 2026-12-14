import type { MetadataRoute } from "next";
import { connection } from "next/server";

import { api } from "@/lib/api";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection(); // the question list lives in the database
  const base = process.env.APP_ORIGIN || "http://localhost:3000";
  const { topics, questions } = await api<{ topics: { slug: string }[]; questions: { slug: string }[] }>("/api/sitemap");
  return [
    { url: base },
    { url: `${base}/learn` },
    ...topics.map((t) => ({ url: `${base}/learn/${t.slug}` })),
    ...questions.map((q) => ({ url: `${base}/q/${q.slug}` })),
  ];
}
