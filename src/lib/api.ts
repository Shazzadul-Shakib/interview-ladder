import "server-only";

import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import type { Me } from "@/lib/types";

// Pages read data through the Go API. The origin comes from the environment, never
// from request headers, so a forged Host cannot redirect the cookie elsewhere.
// On Vercel nothing listens on a local port, so fall back to the deployment's own address.
const origin = () =>
  process.env.INTERNAL_ORIGIN ??
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : `http://127.0.0.1:${process.env.PORT ?? 3000}`);

// Lets the page reach the API on a deployment behind Vercel's protection (previews).
const bypass: Record<string, string> = process.env.VERCEL_AUTOMATION_BYPASS_SECRET
  ? { "x-vercel-protection-bypass": process.env.VERCEL_AUTOMATION_BYPASS_SECRET }
  : {};

// Visitors without a session (readers and crawlers) all see the same data, so those
// responses are shared for a few minutes instead of hitting the Go function and database
// each time. Signed-in requests carry their cookie and are never cached.
const SHARED_SECONDS = 300;
const signedInCookie = /(?:^|;\s*)session=/;

export async function api<T>(path: string): Promise<T> {
  const cookie = (await headers()).get("cookie") ?? "";
  const shared = !signedInCookie.test(cookie) && !path.startsWith("/api/search");
  const res = await fetch(
    `${origin()}${path}`,
    shared
      ? { headers: bypass, next: { revalidate: SHARED_SECONDS } }
      : { headers: { cookie, ...bypass }, cache: "no-store" },
  );
  if (res.status === 404) notFound();
  if (res.status === 401) redirect("/signin");
  if (!res.ok) throw new Error(`${path} returned ${res.status}`);
  return res.json() as Promise<T>;
}

export const getMe = cache(() => api<Me>("/api/me"));

export async function requireUser(next: string) {
  const me = await getMe();
  if (!me.user) redirect(`/signin?next=${encodeURIComponent(next)}`);
  return me as Required<Me> & { user: NonNullable<Me["user"]> };
}
