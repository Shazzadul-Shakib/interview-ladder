"use client";

import { useState } from "react";

import { errorText } from "@/lib/client";

/** Submit state shared by the account and community forms. */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(action: () => Promise<string | void>) {
    setBusy(true);
    setMessage("");
    try {
      setMessage((await action()) ?? "");
    } catch (e) {
      setMessage(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return { busy, message, submit };
}
