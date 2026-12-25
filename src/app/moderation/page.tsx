import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Resolve } from "@/components/resolve";
import { PageHeader, Title } from "@/components/ui";
import { api, requireUser } from "@/lib/api";
import type { Report } from "@/lib/types";

export const metadata: Metadata = { title: "Moderation", robots: { index: false } };

export default async function Moderation() {
  const me = await requireUser("/moderation");
  if (me.user.role === "user") notFound();
  const { reports } = await api<{ reports: Report[] }>("/api/moderation");
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader icon={ShieldCheck} title="Open reports" />
      {reports.length === 0 && <p className="text-muted">Nothing to review.</p>}
      {reports.map((r) => (
        <section key={r.id} className="card space-y-3">
          <p className="text-sm text-muted">
            {r.type} · {r.reason}
            {r.details && ` · ${r.details}`}
          </p>
          <Link prefetch={false} href={`/q/${r.slug}`} className="block font-bold underline">
            <Title text={r.title} />
          </Link>
          {/* Sanitised by the API when it was saved. */}
          {r.answer && <div className="prose" dangerouslySetInnerHTML={{ __html: r.answer }} />}
          <Resolve id={r.id} />
        </section>
      ))}
    </div>
  );
}
