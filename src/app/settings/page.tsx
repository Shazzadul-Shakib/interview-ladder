import type { Metadata } from "next";

import { Settings } from "@/components/settings";
import { requireUser } from "@/lib/api";

export const metadata: Metadata = { title: "Settings", robots: { index: false } };

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const [p, me] = await Promise.all([searchParams, requireUser("/settings")]);
  const welcome = p.welcome === "1";
  const next =
    typeof p.next === "string" && p.next.startsWith("/") && !p.next.startsWith("//") && !p.next.includes("\\")
      ? p.next
      : "/me";
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">{welcome ? `Welcome, ${me.user.displayName}` : "Settings"}</h1>
        <p className="text-muted">
          {welcome ? "Check your details and set a daily goal before you start." : `Signed in as ${me.user.email}`}
        </p>
      </header>
      <Settings user={me.user} then={welcome ? next : undefined} />
    </div>
  );
}
