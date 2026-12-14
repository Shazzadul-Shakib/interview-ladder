import Link from "next/link";

import { SITE_TAGLINE } from "@/lib/site";

export default function Home() {
  return (
    <section className="max-w-prose space-y-6 py-8">
      <h1 className="text-4xl font-bold text-balance">{SITE_TAGLINE}</h1>
      <p className="text-muted">Free to read. Sign in to track what you know and what to review next.</p>
      <Link
        href="/learn"
        className="inline-flex min-h-11 items-center rounded-full bg-accent px-6 font-bold text-accent-foreground"
      >
        Start learning
      </Link>
    </section>
  );
}
