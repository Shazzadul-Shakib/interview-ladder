"use client";

import { Check, Clock, RotateCcw, SkipForward, Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { BadgeGrid } from "@/components/badges";
import { Level, Meter, Title } from "@/components/ui";
import { errorText, send } from "@/lib/client";
import type { Badge, ExamCard, ExamSummary } from "@/lib/types";

type Result = "got" | "again" | "skipped" | null;

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** A timed interview: one question at a time, the clock for the whole set, saved as you go. */
export function ExamRunner({ exam, cards, badges }: { exam: ExamSummary; cards: ExamCard[]; badges: Badge[] }) {
  const [done, setDone] = useState<{ exam: ExamSummary; badges: Badge[]; fresh: string[] } | null>(
    exam.status === "finished" ? { exam, badges, fresh: [] } : null,
  );
  const [results, setResults] = useState<Result[]>(cards.map((c) => c.result));
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState("");
  const [shown, setShown] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  const saving = useRef(new Set<Promise<unknown>>());
  const autoTried = useRef(false);
  const firstOpen = results.indexOf(null);
  const index = firstOpen === -1 ? cards.length : firstOpen;
  const card = cards[index];
  const deadline = exam.minutes ? new Date(exam.startedAt).getTime() + exam.minutes * 60_000 : null;
  const left = deadline && now ? Math.max(0, Math.ceil((deadline - now) / 1000)) : null;
  const finished = !!done;

  const finish = useCallback(async () => {
    if (finishing) return;
    setFinishing(true);
    setError("");
    await Promise.allSettled([...saving.current]);
    try {
      const out = await send<{ exam: ExamSummary; badges: Badge[] }>("POST", `/api/exams/${exam.id}/finish`);
      setDone({ ...out, fresh: out.badges.map((b) => b.key) });
    } catch (e) {
      setError(`Could not finish. ${errorText(e)}`);
      setFinishing(false);
    }
  }, [exam.id, finishing]);

  useEffect(() => {
    if (finished) return;
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [finished]);

  // Time is up, or every question is answered: the interview ends on its own.
  useEffect(() => {
    if (finished) return;
    if ((left === 0 || (!card && cards.length > 0)) && !autoTried.current) {
      autoTried.current = true; // one try; if it fails, the End now button is still there
      void finish();
    }
  }, [left, card, cards.length, finished, finish]);

  function mark(result: "got" | "again" | "skipped") {
    if (!card) return;
    const at = index;
    setResults((r) => r.map((v, i) => (i === at ? result : v)));
    setShown(false);
    const track = (p: Promise<unknown>) => {
      saving.current.add(p);
      p.finally(() => saving.current.delete(p));
    };
    track(
      send("POST", `/api/exams/${exam.id}/answer`, { questionId: card.id, result }).catch((e) => {
        setResults((r) => r.map((v, i) => (i === at ? null : v)));
        setError(`That answer was not saved. ${errorText(e)}`);
      }),
    );
    if (result !== "skipped") {
      track(send("POST", "/api/reviews", { questionId: card.id, result, mode: "mock" }).catch(() => undefined));
    }
  }

  useEffect(() => {
    if (finished) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest("input,select,textarea")) return;
      const key = e.key.toLowerCase();
      if (key === " " && !(e.target as HTMLElement).closest("button,a")) {
        e.preventDefault();
        setShown(true);
      } else if (key === "g" && shown) mark("got");
      else if (key === "r" && shown) mark("again");
      else if (key === "n") mark("skipped");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (done) return <Result {...done} cards={cards} results={results} />;

  const answered = results.filter((r) => r !== null).length;
  const urgent = left !== null && left <= 60;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <b className="text-base">{exam.title}</b>
        <span className="text-muted">
          {Math.min(index + 1, cards.length)} of {cards.length}
        </span>
        <span
          className={`ml-auto inline-flex items-center gap-1.5 font-mono tabular-nums ${urgent ? "text-danger" : "text-muted"}`}
          role="timer"
          aria-label="Time left"
        >
          <Clock aria-hidden className="size-4" />
          {deadline ? (left === null ? "–:––" : clock(left)) : "No limit"}
        </span>
        <button className="btn min-h-9" onClick={() => void finish()} disabled={finishing}>
          {finishing ? "Finishing…" : "End now"}
        </button>
      </div>
      <Meter value={answered} total={cards.length} label="Interview progress" />
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      {card && (
        <div className="card flex min-h-80 flex-col gap-4 sm:p-8">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
            <Level level={card.level} />
            <span>{card.topic}</span>
          </div>
          <h2 className="text-2xl leading-snug font-bold">
            <Title text={card.title} />
          </h2>
          {card.body && <div className="prose" dangerouslySetInnerHTML={{ __html: card.body }} />}
          {shown && (
            <div className="border-t border-border pt-4" aria-live="polite">
              {card.answer ? (
                <div className="prose reading" dangerouslySetInnerHTML={{ __html: card.answer }} />
              ) : (
                <p className="text-muted">No answer yet.</p>
              )}
            </div>
          )}
          <div className="actions mt-auto">
            <button className="btn border-transparent bg-transparent" onClick={() => mark("skipped")}>
              <SkipForward aria-hidden className="size-4" />
              Skip
            </button>
            {shown ? (
              <>
                <button className="btn" onClick={() => mark("again")}>
                  <RotateCcw aria-hidden className="size-4" />
                  Missed it
                </button>
                <button className="btn btn-primary" onClick={() => mark("got")}>
                  <Check aria-hidden className="size-4" />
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
      )}
      <p className="hidden text-sm text-muted sm:block">
        Keyboard: Space shows the answer · G got it · R missed it · N skip
      </p>
    </div>
  );
}

function Result({
  exam,
  badges,
  fresh,
  cards,
  results,
}: {
  exam: ExamSummary;
  badges: Badge[];
  fresh: string[];
  cards: ExamCard[];
  results: Result[];
}) {
  const router = useRouter();
  const [again, setAgain] = useState(false);
  const [error, setError] = useState("");
  const percent = Math.round((exam.got * 100) / exam.total);
  const passed = percent >= 70;
  const rows = useMemo(() => cards.map((c, i) => ({ ...c, result: results[i] ?? c.result })), [cards, results]);
  const mine = badges.filter((b) => fresh.includes(b.key));

  async function retake() {
    setAgain(true);
    try {
      const { id } = await send<{ id: string }>("POST", "/api/exams", {
        preset: exam.preset ?? "",
        topics: exam.preset ? [] : exam.topics,
        levels: exam.levels,
        count: exam.total,
        minutes: exam.minutes,
      });
      router.push(`/practice/exam/${id}`);
    } catch (e) {
      setError(errorText(e));
      setAgain(false);
    }
  }

  return (
    <div className="space-y-8">
      <section className="card space-y-5 text-center sm:p-10" role="status">
        <span className="icon-tile mx-auto size-14">
          <Trophy aria-hidden className="size-7" />
        </span>
        <h1 className="text-3xl font-semibold">{passed ? "Interview passed" : "Interview finished"}</h1>
        <p className="font-mono text-6xl font-medium tabular-nums">{percent}%</p>
        <p className="text-muted">
          {exam.got} of {exam.total} known · {exam.seconds != null ? clock(exam.seconds) : "–"}
          {exam.minutes ? ` of ${exam.minutes}:00` : ""} · {exam.title}
        </p>
        {!passed && <p className="text-muted">Pass mark is 70%. Review the missed ones below and try again.</p>}
        <div className="flex flex-wrap justify-center gap-3">
          <button className="btn btn-primary" onClick={retake} disabled={again}>
            {again ? "Starting…" : "Retake this interview"}
          </button>
          <Link prefetch={false} href="/practice" className="btn">
            Build another
          </Link>
        </div>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
      </section>

      {mine.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">New {mine.length === 1 ? "badge" : "badges"}</h2>
          <BadgeGrid badges={mine} fresh={fresh} />
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Your answers</h2>
        <ul className="rows">
          {rows.map((c) => (
            <li key={c.id}>
              <Link prefetch={false} href={`/q/${c.slug}`} className="flex items-center gap-3 p-3">
                <span
                  className={`tag shrink-0 ${c.result === "got" ? "text-accent" : c.result === "again" ? "text-danger" : "text-muted"}`}
                >
                  {c.result === "got" ? "Known" : c.result === "again" ? "Missed" : "Skipped"}
                </span>
                <span className="min-w-0 flex-1">
                  <Title text={c.title} />
                </span>
                <span className="hidden text-sm text-muted sm:block">{c.topic}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
