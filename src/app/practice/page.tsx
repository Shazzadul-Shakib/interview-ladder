import type { Metadata } from "next";

import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Practice" };

export default function Page() {
  return <ComingSoon title="Practice">Flashcards, quizzes and mock interviews are not built yet.</ComingSoon>;
}
