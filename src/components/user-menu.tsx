"use client";

import { ChartNoAxesColumn, LogOut, Settings, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Avatar } from "@/components/ui";
import { send } from "@/lib/client";
import type { User } from "@/lib/types";

export function UserMenu({ user }: { user: User }) {
  const path = usePathname();
  const router = useRouter();
  // The menu belongs to the page it was opened on, so navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpenOn(null);
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    addEventListener("pointerdown", outside);
    addEventListener("keydown", escape);
    return () => {
      removeEventListener("pointerdown", outside);
      removeEventListener("keydown", escape);
    };
  }, [open]);

  const links = [
    { href: "/me", label: "My progress", icon: ChartNoAxesColumn },
    { href: `/u/${user.username}`, label: "Public profile", icon: UserRound },
    { href: "/settings", label: "Settings", icon: Settings },
    ...(user.role === "user" ? [] : [{ href: "/moderation", label: "Moderation", icon: ShieldCheck }]),
  ];

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label="Account menu"
        aria-expanded={open}
        onClick={() => setOpenOn(open ? null : path)}
        className="grid size-11 cursor-pointer place-items-center rounded-full hover:bg-soft"
      >
        <Avatar name={user.displayName} url={user.avatarUrl} />
      </button>
      {open && (
        <div className="menu right-0 w-64">
          <div className="border-b border-border px-2.5 pt-1 pb-3">
            <p className="truncate font-medium">{user.displayName}</p>
            <p className="truncate font-mono text-xs text-muted">{user.email}</p>
          </div>
          <ul className="py-1.5">
            {links.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link prefetch={false} href={href} onClick={() => setOpenOn(null)} className="menu-item">
                  <Icon aria-hidden className="size-4 text-muted" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="border-t border-border pt-1.5">
            <button
              type="button"
              className="menu-item text-danger"
              onClick={async () => {
                await send("POST", "/api/auth/logout");
                router.push("/");
                router.refresh();
              }}
            >
              <LogOut aria-hidden className="size-4" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
