"use client";

import { useRouter } from "next/navigation";

import { useOptimisticAction } from "@/components/use-optimistic-action";
import { send } from "@/lib/client";

export function Follow({ username, following, signedIn }: { username: string; following: boolean; signedIn: boolean }) {
  const router = useRouter();
  const { shown, message, act } = useOptimisticAction(following);
  return (
    <>
      <button
        className={`btn ${shown ? "" : "btn-primary"}`}
        onClick={() => {
          if (!signedIn) return router.push(`/signin?next=/u/${username}`);
          act(!shown, async () => {
            await send("POST", `/api/users/${username}/follow`);
          });
        }}
      >
        {shown ? "Following" : "Follow"}
      </button>
      <p role="status" className="text-sm text-danger">
        {message}
      </p>
    </>
  );
}
