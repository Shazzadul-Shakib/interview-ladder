import type { Metadata } from "next";

import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Learn" };

export default function Page() {
  return <ComingSoon title="Learn">Topics and questions are not built yet. They arrive with the learning core.</ComingSoon>;
}
