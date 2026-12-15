"use client";

import { Bookmark, Check, Flag, Heart, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Editor } from "@/components/editor";
import { Select } from "@/components/select";
import { useOptimisticAction } from "@/components/use-optimistic-action";
import { errorText, send } from "@/lib/client";

/** Runs a mutation, then re-reads the page. Only rendered for signed-in users. */
function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function run(action: () => Promise<string | void>) {
    setBusy(true);
    setMessage("");
    try {
      setMessage((await action()) ?? "");
      router.refresh();
    } catch (e) {
      setMessage(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return { busy, message, run };
}

const Status = ({ text }: { text: string }) => (
  <p role="status" className="text-right text-sm text-muted empty:absolute">
    {text}
  </p>
);

export function Reveal({
  id,
  state,
  signedIn,
  children,
  after,
}: {
  id: string;
  state: string | null;
  signedIn: boolean;
  children: React.ReactNode;
  after?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { shown, pending, message, act } = useOptimisticAction(state);
  const mark = (result: "got" | "again") =>
    act(result === "got" ? "known" : "learning", async () => {
      const r = await send<{ points: number; dueInDays: number }>("POST", "/api/reviews", {
        questionId: id,
        result,
        mode: "study",
      });
      if (result === "again") return "Saved. It will be back in about 10 minutes.";
      return `${r.points ? `+${r.points} points. ` : ""}Next review in ${r.dueInDays} day${r.dueInDays > 1 ? "s" : ""}.`;
    });
  const clear = () =>
    act(null, async () => {
      await send("DELETE", `/api/progress/${id}`);
    });
  return (
    <div className="space-y-4">
      {!open && (
        <div className="actions">
          <button className="btn btn-accent" onClick={() => setOpen(true)}>
            Show answer
          </button>
        </div>
      )}
      {/* Always in the HTML, so search engines can read it. */}
      <div hidden={!open} className="space-y-4">
        {children}
        <div className="actions">
          <button className="btn btn-quiet" onClick={() => setOpen(false)}>
            Hide answer
          </button>
          {signedIn && (
            <>
              {shown && (
                <button className="btn btn-quiet" onClick={clear}>
                  Clear mark
                </button>
              )}
              <button className="btn" aria-pressed={shown === "learning"} onClick={() => mark("again")}>
                <RotateCcw aria-hidden className="size-4" />
                Review again
              </button>
              <button
                className={`btn ${shown === "known" ? "" : "btn-primary"}`}
                aria-pressed={shown === "known"}
                onClick={() => mark("got")}
              >
                <Check aria-hidden className="size-4" />
                Got it
              </button>
            </>
          )}
        </div>
        {after}
      </div>
      <Status text={message || (pending ? "Saving…" : "")} />
    </div>
  );
}

export function Like({
  type,
  id,
  likes,
  liked,
}: {
  type: "question" | "answer";
  id: string;
  likes: number;
  liked: boolean;
}) {
  const { shown, message, act } = useOptimisticAction({ likes, liked });
  return (
    <>
      <button
        className="btn"
        aria-pressed={shown.liked}
        onClick={() =>
          act({ liked: !shown.liked, likes: shown.likes + (shown.liked ? -1 : 1) }, async () => {
            await send("POST", "/api/likes", { type, id });
          })
        }
      >
        <Heart aria-hidden className={`size-4 ${shown.liked ? "fill-current text-danger" : ""}`} />
        {shown.likes}
        <span className="sr-only">{shown.liked ? "likes, including yours" : "likes. Like this"}</span>
      </button>
      <Status text={message} />
    </>
  );
}

export function BookmarkButton({ id, bookmarked }: { id: string; bookmarked: boolean }) {
  const { shown, message, act } = useOptimisticAction(bookmarked);
  return (
    <>
      <button
        className="btn"
        aria-pressed={shown}
        onClick={() =>
          act(!shown, async () => {
            await send("POST", `/api/questions/${id}/bookmark`);
          })
        }
      >
        <Bookmark aria-hidden className={`size-4 ${shown ? "fill-current" : ""}`} />
        {shown ? "Saved" : "Save"}
      </button>
      <Status text={message} />
    </>
  );
}

export function Report({ type, id }: { type: "question" | "answer"; id: string }) {
  const { busy, message, run } = useAction();
  return (
    <details className="text-sm">
      <summary className="flex min-h-11 cursor-pointer items-center gap-1 text-muted">
        <Flag aria-hidden className="size-4" />
        Report
      </summary>
      <form
        className="actions mt-2"
        onSubmit={(e) => {
          e.preventDefault();
          const reason = new FormData(e.currentTarget).get("reason");
          run(async () => {
            await send("POST", "/api/reports", { type, id, reason });
            return "Thanks. A moderator will look.";
          });
        }}
      >
        <Select
          name="reason"
          label="Reason"
          defaultValue="wrong"
          className="w-56"
          options={[
            { value: "wrong", label: "Wrong or outdated" },
            { value: "spam", label: "Spam" },
            { value: "duplicate", label: "Duplicate" },
            { value: "offensive", label: "Offensive" },
            { value: "other", label: "Other" },
          ]}
        />
        <button className="btn" disabled={busy}>
          Send report
        </button>
      </form>
      <Status text={message} />
    </details>
  );
}

export function Note({ questionId, initial }: { questionId: string; initial: string }) {
  const [body, setBody] = useState(initial);
  const { busy, message, run } = useAction();
  return (
    <details className="card" open={initial !== ""}>
      <summary className="min-h-8 cursor-pointer font-bold">My private note</summary>
      <div className="mt-3 space-y-3">
        <Editor label="Private note" initial={initial} onChange={setBody} />
        <div className="actions">
          <button
            className="btn"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await send("PUT", `/api/questions/${questionId}/note`, { body });
                return "Note saved.";
              })
            }
          >
            Save note
          </button>
        </div>
        <Status text={message} />
      </div>
    </details>
  );
}

export function AnswerForm({ questionId, initial }: { questionId: string; initial: string }) {
  const [body, setBody] = useState(initial);
  const { busy, message, run } = useAction();
  return (
    <details className="card">
      <summary className="min-h-8 cursor-pointer font-bold">{initial ? "Edit your answer" : "Add your answer"}</summary>
      <div className="mt-3 space-y-3">
        <Editor label="Your answer" initial={initial} onChange={setBody} />
        <div className="actions">
          <button
            className="btn btn-primary"
            disabled={busy || !body}
            onClick={() =>
              run(async () => {
                await send("PUT", `/api/questions/${questionId}/answer`, { body });
                return "Your answer is published.";
              })
            }
          >
            Publish answer
          </button>
        </div>
        <Status text={message} />
      </div>
    </details>
  );
}

export function Remove({ path, label, to }: { path: string; label: string; to?: string }) {
  const router = useRouter();
  const { busy, message, run } = useAction();
  return (
    <>
      <button
        className="btn text-danger"
        disabled={busy}
        onClick={() =>
          confirm(`${label}?`) &&
          run(async () => {
            await send("DELETE", path);
            if (to) router.push(to);
          })
        }
      >
        {label}
      </button>
      <Status text={message} />
    </>
  );
}
