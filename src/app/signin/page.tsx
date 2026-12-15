import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { DevLogin } from "@/components/auth";
import { GitHubIcon, GoogleIcon } from "@/components/brand-icons";
import { api, getMe } from "@/lib/api";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function SignIn({ searchParams }: PageProps<"/signin">) {
  const p = await searchParams;
  const next =
    typeof p.next === "string" && p.next.startsWith("/") && !p.next.startsWith("//") && !p.next.includes("\\")
      ? p.next
      : "/me";
  const [me, providers] = await Promise.all([
    getMe(),
    api<{ google: boolean; github: boolean; dev: boolean }>("/api/auth/providers"),
  ]);
  if (me.user) redirect(next);
  const missing = !providers.google && !providers.github;
  return (
    <div className="grid min-h-[calc(100dvh-10rem)] place-items-center">
      <div className="lit w-full max-w-sm space-y-6 p-7 sm:p-9">
        <header className="flex flex-col items-center text-center">
          <span
            aria-hidden
            className="mb-4 flex size-14 items-end justify-center gap-1 rounded-2xl border border-border bg-accent-soft p-3.5"
          >
            {["h-2.5", "h-4", "h-6"].map((h) => (
              <span key={h} className={`w-1.5 rounded-[2px] bg-accent ${h}`} />
            ))}
          </span>
          <h1 className="text-2xl font-semibold">Sign in</h1>
          <p className="mt-1 text-sm text-muted">Track progress, keep a streak and add questions. Free.</p>
        </header>
        {p.error && (
          <p role="alert" className="text-center text-sm text-danger">
            Sign-in did not complete. Try again.
          </p>
        )}
        <div className="space-y-3">
          {(
            [
              ["google", "Google", GoogleIcon],
              ["github", "GitHub", GitHubIcon],
            ] as const
          ).map(([name, label, Icon]) =>
            providers[name] ? (
              // A full navigation: this leaves the app for the provider.
              <a key={name} href={`/api/auth/${name}/start?next=${encodeURIComponent(next)}`} className="btn w-full">
                <Icon />
                Continue with {label}
              </a>
            ) : providers.dev ? (
              // Local development only: show where the button will be.
              <button key={name} type="button" disabled className="btn w-full">
                <Icon />
                Continue with {label}
              </button>
            ) : null,
          )}
          {providers.dev && missing && (
            <p className="text-center font-mono text-xs text-muted">Add the OAuth keys to .env to enable these.</p>
          )}
        </div>
        {missing && !providers.dev && <p className="text-center text-muted">Sign-in is not configured yet.</p>}
        {providers.dev && <DevLogin next={next} />}
      </div>
    </div>
  );
}
