import type { Metadata } from "next";

import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Me" };

export default function Page() {
  return <ComingSoon title="Me">Sign-in and profiles are not built yet.</ComingSoon>;
}
