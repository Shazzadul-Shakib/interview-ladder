"use client";

import { BookOpen, Dumbbell, Trophy, User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { ThemeToggle } from "@/components/theme-toggle";
import { SITE_NAME } from "@/lib/site";

const LINKS = [
  { href: "/learn", label: "Learn", icon: BookOpen },
  { href: "/practice", label: "Practice", icon: Dumbbell },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/me", label: "Me", icon: User },
];

function useCurrent() {
  const path = usePathname();
  return (href: string) => path === href || path.startsWith(`${href}/`);
}

export function TopBar() {
  const isCurrent = useCurrent();
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex h-16 max-w-5xl items-center gap-2 px-4">
        <Link href="/" className="mr-auto flex min-h-11 items-center font-bold">
          {SITE_NAME}
        </Link>
        <nav aria-label="Main" className="hidden gap-1 sm:flex">
          {LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={isCurrent(href) ? "page" : undefined}
              className="flex min-h-11 items-center rounded-full px-4 aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground"
            >
              {label}
            </Link>
          ))}
        </nav>
        <ThemeToggle />
      </div>
    </header>
  );
}

export function BottomNav() {
  const isCurrent = useCurrent();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 grid grid-cols-4 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] sm:hidden">
      {LINKS.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isCurrent(href) ? "page" : undefined}
          className="group flex min-h-16 flex-col items-center justify-center gap-1 text-sm"
        >
          <span className="rounded-full px-4 py-0.5 group-aria-[current=page]:bg-accent group-aria-[current=page]:text-accent-foreground">
            <Icon aria-hidden className="size-5" />
          </span>
          {label}
        </Link>
      ))}
    </nav>
  );
}
