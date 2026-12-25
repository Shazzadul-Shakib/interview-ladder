"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";

import { SignOut } from "@/components/auth";
import { useSubmit } from "@/components/use-submit";
import { send } from "@/lib/client";
import type { User } from "@/lib/types";

const noop = () => () => {};

export function Settings({ user, then }: { user: User; then?: string }) {
  const router = useRouter();
  const { busy, message, submit } = useSubmit();
  const detected = useSyncExternalStore(
    noop,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => user.timezone,
  );
  const zone = user.timezone === "UTC" ? detected : user.timezone;
  return (
    <div className="space-y-6">
      <form
        className="card space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          submit(async () => {
            await send("PATCH", "/api/me", {
              username: f.get("username"),
              displayName: f.get("displayName"),
              bio: f.get("bio"),
              timezone: f.get("timezone"),
              dailyGoal: Number(f.get("dailyGoal")),
              profilePublic: f.has("profilePublic"),
              onLeaderboard: f.has("onLeaderboard"),
            });
            if (then) router.push(then);
            router.refresh();
            return "Saved.";
          });
        }}
      >
        <label className="block font-bold">
          Display name
          <input
            name="displayName"
            defaultValue={user.displayName}
            required
            maxLength={60}
            className="field mt-1 font-normal"
          />
        </label>
        <label className="block font-bold">
          Username
          <input
            name="username"
            defaultValue={user.username}
            required
            pattern="[a-z0-9][a-z0-9\-]{2,29}"
            className="field mt-1 font-normal"
          />
        </label>
        <label className="block font-bold">
          Bio
          <textarea
            name="bio"
            defaultValue={user.bio}
            maxLength={300}
            rows={3}
            className="field mt-1 py-2 font-normal"
          />
        </label>
        <label className="block font-bold">
          Time zone (streak days follow it)
          <input key={zone} name="timezone" defaultValue={zone} required className="field mt-1 font-normal" />
        </label>
        <label className="block font-bold">
          Daily goal (answers)
          <input
            name="dailyGoal"
            type="number"
            min={1}
            max={200}
            defaultValue={user.dailyGoal}
            className="field mt-1 font-normal"
          />
        </label>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" name="profilePublic" defaultChecked={user.profilePublic} className="size-5" />
          Public profile
        </label>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" name="onLeaderboard" defaultChecked={user.onLeaderboard} className="size-5" />
          Show me on the leaderboard
        </label>
        <div className="actions">
          {then && (
            <Link prefetch={false} href={then} className="btn btn-quiet">
              Skip for now
            </Link>
          )}
          <button className="btn btn-primary" disabled={busy}>
            {then ? "Save and continue" : "Save"}
          </button>
        </div>
        <p role="status" className="text-right text-sm text-muted">
          {message}
        </p>
      </form>
      <div className="actions">
        <button
          className="btn text-danger"
          disabled={busy}
          onClick={() =>
            confirm("Delete your account and progress? This cannot be undone.") &&
            submit(async () => {
              await send("DELETE", "/api/me");
              router.push("/");
              router.refresh();
            })
          }
        >
          Delete account
        </button>
        <SignOut />
      </div>
    </div>
  );
}
