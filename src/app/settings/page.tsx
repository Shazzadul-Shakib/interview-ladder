import { Settings as SettingsIcon } from "lucide-react";
import type { Metadata } from "next";

import { Settings } from "@/components/settings";
import { requireUser } from "@/lib/api";
import { PageHeader } from "@/components/ui";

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
      <PageHeader icon={SettingsIcon} title={welcome ? `Welcome, ${me.user.displayName}` : "Settings"}>
        {welcome ? "Check your details and set a daily goal before you start." : `Signed in as ${me.user.email}`}
      </PageHeader>
      <Settings user={me.user} then={welcome ? next : undefined} />
    </div>
  );
}
