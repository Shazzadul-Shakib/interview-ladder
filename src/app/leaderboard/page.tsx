import type { Metadata } from "next";

import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Leaderboard" };

export default function Page() {
  return <ComingSoon title="Leaderboard">Points and rankings are not built yet.</ComingSoon>;
}
