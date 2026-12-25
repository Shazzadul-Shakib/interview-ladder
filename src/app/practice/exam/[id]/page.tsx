import type { Metadata } from "next";
import Link from "next/link";

import { ExamRunner } from "@/components/exam-runner";
import { api, requireUser } from "@/lib/api";
import type { Badge, ExamCard, ExamSummary } from "@/lib/types";

export const metadata: Metadata = { title: "Mock interview", robots: { index: false } };

export default async function Exam({ params }: PageProps<"/practice/exam/[id]">) {
  const { id } = await params;
  await requireUser(`/practice/exam/${id}`);
  const data = await api<{ exam: ExamSummary; cards: ExamCard[]; badges: Badge[] }>(
    `/api/exams/${encodeURIComponent(id)}`,
  );
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link prefetch={false} href="/practice" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">
        All practice
      </Link>
      <ExamRunner key={data.exam.id} {...data} />
    </div>
  );
}
