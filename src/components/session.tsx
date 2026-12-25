"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { Level, Meter, Title } from "@/components/ui";
import { errorText, send } from "@/lib/client";
import type { Card } from "@/lib/types";

/** One card at a time: answer aloud, reveal, mark. */
export function Session({
  cards,
  mode,
  again,
}: {
  cards: Card[];
  mode: "flashcards" | "review" | "mock";
  again: string;
}) {
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(false);
  const [got, setGot] = useState(0);
  const [points, setPoints] = useState(0);
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);
  const card = cards[index];

  useEffect(() => {
    if (mode !== "mock" || !card) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [mode, card]);

  const next = useCallback(() => {
    setIndex((i) => i + 1);
    setShown(false);
    setSeconds(0);
  }, []);

  // Move on at once and save behind: the learner should not wait for the network.
  const mark = useCallback(
    (result: "got" | "again") => {
      if (!card) return;
      if (result === "got") setGot((n) => n + 1);
      next();
      send<{ points: number }>("POST", "/api/reviews", { questionId: card.id, result, mode })
        .then((r) => setPoints((n) => n + r.points))
        .catch((e) => setError(`One answer was not saved. ${errorText(e)}`));
    },
    [card, mode, next],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest("input,select,textarea")) return;
      const key = e.key.toLowerCase();
      if (key === " " && !(e.target as HTMLElement).closest("button,a")) {
        e.preventDefault();
        setShown(true);
      } else if (key === "a") setShown(true);
      else if (key === "g" && shown) mark("got");
      else if (key === "r" && shown) mark("again");
      else if (key === "n" && card) next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shown, mark, next, card]);

  if (!card)
    return (
      <div className="card space-y-4 text-center" role="status">
        <p className="text-2xl font-bold">{cards.length ? "Session complete" : "Nothing to practise here"}</p>
        <p className="text-muted">
          {cards.length
            ? `${got} of ${cards.length} known · +${points} points`
            : "Pick another set, or come back when reviews are due."}
        </p>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-center gap-3">
          <a href={again} className="btn btn-primary">
            Another round
          </a>
          <Link prefetch={false} href="/me" className="btn">
            See my progress
          </Link>
        </div>
      </div>
    );

  return (
    <div className="space-y-4">
      <Meter value={index} total={cards.length} label="Session progress" />
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <div className="card flex min-h-80 flex-col gap-4 sm:p-8">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <span>
            {index + 1} of {cards.length}
          </span>
          <Level level={card.level} />
          <span>{card.topic}</span>
          {mode === "mock" && (
            <span className="ml-auto tabular-nums">
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
            </span>
          )}
        </div>
        <h2 className="text-2xl leading-snug font-bold">
          <Title text={card.title} />
        </h2>
        {card.body && <div className="prose" dangerouslySetInnerHTML={{ __html: card.body }} />}
        {shown && (
          <div className="border-t border-border pt-4" aria-live="polite">
            {card.answer ? (
              <div className="prose" dangerouslySetInnerHTML={{ __html: card.answer }} />
            ) : (
              <p className="text-muted">No answer yet.</p>
            )}
            <Link prefetch={false}
              href={`/q/${card.slug}`}
              className="mt-3 inline-flex min-h-11 items-center text-sm underline underline-offset-4"
            >
              Open question
            </Link>
          </div>
        )}
        <div className="actions mt-auto">
          <button className="btn border-transparent bg-transparent" onClick={next}>
            Skip
          </button>
          {shown ? (
            <>
              <button className="btn" onClick={() => mark("again")}>
                Review again
              </button>
              <button className="btn btn-primary" onClick={() => mark("got")}>
                Got it
              </button>
            </>
          ) : (
            <button className="btn btn-accent" onClick={() => setShown(true)}>
              Show answer
            </button>
          )}
        </div>
      </div>
      <p className="hidden text-sm text-muted sm:block">
        Keyboard: Space shows the answer · G got it · R review again · N skip
      </p>
    </div>
  );
}
