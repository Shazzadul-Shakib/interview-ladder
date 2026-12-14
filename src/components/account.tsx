"use client";

import { ArrowRight, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";

import { Editor } from "@/components/editor";
import { Select } from "@/components/select";
import { errorText, send } from "@/lib/client";
import { LEVELS, type User } from "@/lib/types";

/** Submit state shared by the forms below. */
function useSubmit() {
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

export function DevLogin({ next }: { next: string }) {
  const { busy, message, submit } = useSubmit();
  return (
    <form className="space-y-3 border-t border-border pt-4" onSubmit={(e) => {
      e.preventDefault();
      const name = new FormData(e.currentTarget).get("name");
      submit(async () => {
        const { created } = await send<{ created: boolean }>("POST", "/api/auth/dev", { name });
        location.assign(created ? `/settings?${new URLSearchParams({ welcome: "1", next })}` : next);
      });
    }}>
      <label className="block text-sm font-medium">Local development sign-in
        <span className="relative mt-1.5 block">
          <UserRound aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
          <input name="name" required maxLength={40} placeholder="Your name" className="field pl-10 font-normal" />
        </span>
      </label>
      <button className="btn btn-primary w-full" disabled={busy}>Continue<ArrowRight aria-hidden className="size-4" /></button>
      <p role="status" className="text-sm text-danger">{message}</p>
    </form>
  );
}

export function SignOut() {
  const { busy, submit } = useSubmit();
  return <button className="btn" disabled={busy} onClick={() => submit(async () => { await send("POST", "/api/auth/logout"); location.assign("/"); })}>Sign out</button>;
}

const noop = () => () => {};

export function Settings({ user, then }: { user: User; then?: string }) {
  const router = useRouter();
  const { busy, message, submit } = useSubmit();
  const detected = useSyncExternalStore(noop, () => Intl.DateTimeFormat().resolvedOptions().timeZone, () => user.timezone);
  const zone = user.timezone === "UTC" ? detected : user.timezone;
  return (
    <div className="space-y-6">
      <form className="card space-y-4" onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        submit(async () => {
          await send("PATCH", "/api/me", {
            username: f.get("username"), displayName: f.get("displayName"), bio: f.get("bio"), timezone: f.get("timezone"),
            dailyGoal: Number(f.get("dailyGoal")), profilePublic: f.has("profilePublic"), onLeaderboard: f.has("onLeaderboard"),
          });
          if (then) router.push(then);
          router.refresh();
          return "Saved.";
        });
      }}>
        <label className="block font-bold">Display name<input name="displayName" defaultValue={user.displayName} required maxLength={60} className="field mt-1 font-normal" /></label>
        <label className="block font-bold">Username<input name="username" defaultValue={user.username} required pattern="[a-z0-9][a-z0-9\-]{2,29}" className="field mt-1 font-normal" /></label>
        <label className="block font-bold">Bio<textarea name="bio" defaultValue={user.bio} maxLength={300} rows={3} className="field mt-1 py-2 font-normal" /></label>
        <label className="block font-bold">Time zone (streak days follow it)<input key={zone} name="timezone" defaultValue={zone} required className="field mt-1 font-normal" /></label>
        <label className="block font-bold">Daily goal (answers)<input name="dailyGoal" type="number" min={1} max={200} defaultValue={user.dailyGoal} className="field mt-1 font-normal" /></label>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="profilePublic" defaultChecked={user.profilePublic} className="size-5" />Public profile</label>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="onLeaderboard" defaultChecked={user.onLeaderboard} className="size-5" />Show me on the leaderboard</label>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn btn-primary" disabled={busy}>{then ? "Save and continue" : "Save"}</button>
          {then && <Link href={then} className="btn btn-quiet">Skip for now</Link>}
        </div>
        <p role="status" className="text-sm text-muted">{message}</p>
      </form>
      <div className="flex flex-wrap gap-3">
        <SignOut />
        <button className="btn text-danger" disabled={busy} onClick={() => confirm("Delete your account and progress? This cannot be undone.") && submit(async () => { await send("DELETE", "/api/me"); location.assign("/"); })}>Delete account</button>
      </div>
    </div>
  );
}

export function Contribute({ topics, topic, level }: { topics: { slug: string; title: string }[]; topic: string; level: string }) {
  const router = useRouter();
  const { busy, message, submit } = useSubmit();
  const [body, setBody] = useState("");
  const [answer, setAnswer] = useState("");
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      submit(async () => {
        const r = await send<{ slug: string }>("POST", "/api/questions", { topic: f.get("topic"), level: Number(f.get("level")), title: f.get("title"), body, answer });
        router.push(`/q/${r.slug}`);
      });
    }}>
      <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
        <div className="font-bold">Topic
          <Select name="topic" label="Topic" defaultValue={topic} className="mt-1" options={[{ value: "", label: "Choose a topic" }, ...topics.map((t) => ({ value: t.slug, label: t.title }))]} />
        </div>
        <div className="font-bold">Level
          <Select name="level" label="Level" defaultValue={level} className="mt-1" options={[{ value: "", label: "Choose" }, ...LEVELS.map((n, i) => ({ value: String(i + 1), label: n }))]} />
        </div>
      </div>
      <label className="block font-bold">Question<input name="title" required minLength={10} maxLength={250} className="field mt-1 font-normal" /></label>
      <div className="space-y-1"><p className="font-bold">Details (optional)</p><Editor label="Question details" onChange={setBody} /></div>
      <div className="space-y-1"><p className="font-bold">Your answer (optional)</p><Editor label="Answer" onChange={setAnswer} /></div>
      <button className="btn btn-primary" disabled={busy}>Publish question</button>
      <p role="alert" className="text-danger">{message}</p>
    </form>
  );
}

export function Follow({ username, following, signedIn }: { username: string; following: boolean; signedIn: boolean }) {
  const router = useRouter();
  const { busy, message, submit } = useSubmit();
  return (
    <>
      <button className={`btn ${following ? "" : "btn-primary"}`} disabled={busy} onClick={() => {
        if (!signedIn) return router.push(`/signin?next=/u/${username}`);
        submit(async () => { await send("POST", `/api/users/${username}/follow`); router.refresh(); });
      }}>{following ? "Following" : "Follow"}</button>
      <p role="status" className="text-sm text-danger">{message}</p>
    </>
  );
}

export function Resolve({ id }: { id: string }) {
  const router = useRouter();
  const { busy, message, submit } = useSubmit();
  const act = (action: string) => submit(async () => { await send("POST", `/api/moderation/${id}`, { action }); router.refresh(); });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className="btn text-danger" disabled={busy} onClick={() => act("hide")}>Hide content</button>
      <button className="btn" disabled={busy} onClick={() => act("dismiss")}>Dismiss</button>
      <p role="status" className="text-sm text-danger">{message}</p>
    </div>
  );
}
