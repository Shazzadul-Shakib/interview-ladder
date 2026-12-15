"use client";

import { useRouter } from "next/navigation";

import { useSubmit } from "@/components/use-submit";
import { send } from "@/lib/client";

export function Follow({ username, following, signedIn }: { username: string; following: boolean; signedIn: boolean }) {
  const router = useRouter();
  const { busy, message, submit } = useSubmit();
  return (
    <>
      <button
        className={`btn ${following ? "" : "btn-primary"}`}
        disabled={busy}
        onClick={() => {
          if (!signedIn) return router.push(`/signin?next=/u/${username}`);
          submit(async () => {
            await send("POST", `/api/users/${username}/follow`);
            router.refresh();
          });
        }}
      >
        {following ? "Following" : "Follow"}
      </button>
      <p role="status" className="text-sm text-danger">
        {message}
      </p>
    </>
  );
}
