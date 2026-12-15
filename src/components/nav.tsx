"use client";

import { BookOpen, Dumbbell, Flame, Search, Trophy } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import { SITE_NAME } from "@/lib/site";
import type { Me } from "@/lib/types";

const LINKS = [
  { href: "/learn", label: "Learn", icon: BookOpen },
  { href: "/practice", label: "Practice", icon: Dumbbell, private: true },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy, private: true },
];

const linksFor = (signedIn: boolean) => LINKS.filter((l) => signedIn || !l.private);

/** Pressing "/" outside a text field opens search. */
function useSearchShortcut() {
  const router = useRouter();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (
        e.key !== "/" ||
        e.metaKey ||
        e.ctrlKey ||
        el.isContentEditable ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)
      )
        return;
      e.preventDefault();
      router.push("/search");
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [router]);
}

function useCurrent() {
  const path = usePathname();
  return (href: string) => path === href || path.startsWith(`${href}/`);
}

export function TopBar({ me }: { me: Me }) {
  const isCurrent = useCurrent();
  useSearchShortcut();
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-4">
        <Link href="/" className="mr-auto flex min-h-11 items-center gap-2.5 font-semibold tracking-tight md:mr-6">
          <span aria-hidden className="flex items-end gap-0.5">
            {["h-1.5", "h-2.5", "h-3.5"].map((h) => (
              <span key={h} className={`w-1 rounded-[1px] bg-accent ${h}`} />
            ))}
          </span>
          <span className="max-[420px]:sr-only">{SITE_NAME}</span>
        </Link>
        <nav aria-label="Main" className={`mr-auto gap-1 ${me.user ? "hidden md:flex" : "flex"}`}>
          {linksFor(me.user !== null).map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={isCurrent(href) ? "page" : undefined}
              className="flex min-h-9 items-center rounded-lg px-3 text-sm text-muted transition-colors hover:text-foreground aria-[current=page]:bg-soft aria-[current=page]:text-foreground"
            >
              {label}
            </Link>
          ))}
        </nav>
        <Link
          href="/search"
          aria-label="Search questions"
          className="flex size-11 items-center justify-center gap-2 rounded-lg border border-border text-sm text-muted hover:text-foreground sm:w-48 sm:justify-start sm:px-3"
        >
          <Search aria-hidden className="size-4" />
          <span aria-hidden className="mr-auto max-sm:hidden">
            Search
          </span>
          <kbd aria-hidden className="kbd max-sm:hidden">
            /
          </kbd>
        </Link>
        <ThemeToggle />
        {me.user ? (
          <>
            <Link
              href="/me"
              title="Current streak. Open my progress"
              className="flex min-h-11 items-center gap-1 px-1 font-bold tabular-nums"
            >
              <Flame aria-hidden className="size-5" />
              <span className="sr-only">Streak: </span>
              {me.stats?.streak ?? 0}
            </Link>
            <UserMenu user={me.user} />
          </>
        ) : (
          <Link href="/signin" className="btn btn-primary">
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}

export function BottomNav({ signedIn }: { signedIn: boolean }) {
  const isCurrent = useCurrent();
  // Signed out there is only Learn, which the top bar holds.
  if (!signedIn) return null;
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 grid auto-cols-fr grid-flow-col border-t border-border bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {linksFor(signedIn).map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isCurrent(href) ? "page" : undefined}
          className="group flex min-h-16 flex-col items-center justify-center gap-1 text-sm"
        >
          <span className="rounded-full px-4 py-0.5 group-aria-[current=page]:bg-accent-soft group-aria-[current=page]:text-accent">
            <Icon aria-hidden className="size-5" />
          </span>
          {label}
        </Link>
      ))}
    </nav>
  );
}
