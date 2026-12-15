"use client";

import { ArrowRight, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";

import { useSubmit } from "@/components/use-submit";
import { send } from "@/lib/client";

export function DevLogin({ next }: { next: string }) {
  const router = useRouter();
  const { busy, message, submit } = useSubmit();
  return (
    <form
      className="space-y-3 border-t border-border pt-4"
      onSubmit={(e) => {
        e.preventDefault();
        const name = new FormData(e.currentTarget).get("name");
        submit(async () => {
          const { created } = await send<{ created: boolean }>("POST", "/api/auth/dev", { name });
          router.push(created ? `/settings?${new URLSearchParams({ welcome: "1", next })}` : next);
          router.refresh();
        });
      }}
    >
      <label className="block text-sm font-medium">
        Local development sign-in
        <span className="relative mt-1.5 block">
          <UserRound
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
          />
          <input name="name" required maxLength={40} placeholder="Your name" className="field pl-10 font-normal" />
        </span>
      </label>
      <button className="btn btn-primary w-full" disabled={busy}>
        Continue
        <ArrowRight aria-hidden className="size-4" />
      </button>
      <p role="status" className="text-sm text-danger">
        {message}
      </p>
    </form>
  );
}

export function SignOut() {
  const router = useRouter();
  const { busy, submit } = useSubmit();
  return (
    <button
      className="btn"
      disabled={busy}
      onClick={() =>
        submit(async () => {
          await send("POST", "/api/auth/logout");
          router.push("/");
          router.refresh();
        })
      }
    >
      Sign out
    </button>
  );
}
