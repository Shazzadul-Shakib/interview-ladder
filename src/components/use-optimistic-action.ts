"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";

import { errorText } from "@/lib/client";

/**
 * Shows the new value at once, then saves it. If the save fails, React drops the
 * optimistic value and the old one returns, with the reason in `message`.
 */
export function useOptimisticAction<T>(value: T) {
  const router = useRouter();
  const [shown, setShown] = useOptimistic(value);
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");

  function act(next: T, save: () => Promise<string | void>) {
    // The API toggles, so a second click waits for the first to land.
    if (pending) return;
    setMessage("");
    start(async () => {
      setShown(next);
      try {
        const done = await save();
        start(() => {
          setMessage(done ?? "");
          router.refresh();
        });
      } catch (e) {
        start(() => setMessage(errorText(e)));
      }
    });
  }

  return { shown, pending, message, act };
}
