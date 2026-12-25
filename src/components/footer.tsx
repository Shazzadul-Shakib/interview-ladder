import Link from "next/link";

import { LadderArt } from "@/components/ladder-art";
import { SITE_NAME } from "@/lib/site";

export function Footer() {
  return (
    <footer className="mt-24 border-t border-border">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted sm:flex-row">
        <Link prefetch={false} href="/" className="flex min-h-11 items-center gap-2.5 font-medium text-foreground">
          <LadderArt bold className="h-7 w-auto" />
          {SITE_NAME}
        </Link>
        <p>© {new Date().getFullYear()} Astro. All rights reserved.</p>
      </div>
    </footer>
  );
}
