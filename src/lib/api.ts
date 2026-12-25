import "server-only";

import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import type { Me } from "@/lib/types";

// Pages read data through the Go API. The origin comes from the environment, never
// from request headers, so a forged Host cannot redirect the cookie elsewhere.
const origin = () => process.env.INTERNAL_ORIGIN ?? `http://127.0.0.1:${process.env.PORT ?? 3000}`;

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
    shared ? { next: { revalidate: SHARED_SECONDS } } : { headers: { cookie }, cache: "no-store" },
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
