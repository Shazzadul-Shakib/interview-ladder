"use client";

import { useRouter } from "next/navigation";

import { useSubmit } from "@/components/use-submit";
import { send } from "@/lib/client";

export function Resolve({ id }: { id: string }) {
  const router = useRouter();
  const { busy, message, submit } = useSubmit();
  const act = (action: string) =>
    submit(async () => {
      await send("POST", `/api/moderation/${id}`, { action });
      router.refresh();
    });
  return (
    <div className="actions">
      <button className="btn text-danger" disabled={busy} onClick={() => act("hide")}>
        Hide content
      </button>
      <button className="btn" disabled={busy} onClick={() => act("dismiss")}>
        Dismiss
      </button>
      <p role="status" className="text-sm text-danger">
        {message}
      </p>
    </div>
  );
}
