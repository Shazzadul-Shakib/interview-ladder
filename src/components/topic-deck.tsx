"use client";

import { ArrowLeft, ArrowRight, Check, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Title } from "@/components/ui";
import { LEVELS } from "@/lib/types";

export type DeckCard = {
  topic: string;
  level: number;
  title: string;
  href: string;
  answer: string; // trusted editorial HTML, sanitised on the server
};

const FLY_MS = 170;
const SWIPE_PX = 90;

/**
 * A stack of cards, one per topic, with the next two peeking out behind. Swipe, drag, use the
 * arrows or the keyboard: the front card flies off and goes to the back.
 */
export function TopicDeck({ cards }: { cards: DeckCard[] }) {
  const n = cards.length;
  const [front, setFront] = useState(0);
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState(0); // -1 left, 1 right
  const [dragging, setDragging] = useState(false);
  const [jump, setJump] = useState(-1); // the card that just moved to the back, without animating
  const start = useRef<{ x: number; moved: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function next(direction = 1) {
    if (leaving || n < 2) return;
    setLeaving(direction);
    timer.current = setTimeout(() => {
      setJump(front);
      setFront((f) => (f + 1) % n);
      setLeaving(0);
      setDx(0);
      requestAnimationFrame(() => requestAnimationFrame(() => setJump(-1)));
    }, FLY_MS);
  }

  function transform(offset: number) {
    if (offset === 0) {
      if (leaving) return `translateX(${leaving * 125}%) rotate(${leaving * 10}deg)`;
      return `translateX(${dx}px) rotate(${dx / 30}deg)`;
    }
    const k = Math.min(offset, 3);
    // Pulling the front card away lifts the next ones a little.
    const lift = offset <= 2 && (dragging || leaving) ? Math.min(1, Math.abs(leaving ? 120 : dx) / 120) : 0;
    const level = Math.max(0, k - lift);
    return `translateY(${level * 24}px) scale(${1 - level * 0.06})`;
  }

  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label="Sample questions from each topic"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") next(1);
        if (e.key === "ArrowLeft") next(-1);
      }}
      className="mt-16 rounded-3xl outline-offset-8"
    >
      <div className="grid pb-16">
        {cards.map((c, i) => {
          const offset = (i - front + n) % n;
          const active = offset === 0;
          return (
            <figure
              key={c.href}
              aria-hidden={!active}
              inert={!active}
              onPointerDown={(e) => {
                if (!active || leaving) return;
                start.current = { x: e.clientX, moved: false };
              }}
              onPointerMove={(e) => {
                const s = start.current;
                if (!s) return;
                const d = e.clientX - s.x;
                if (!s.moved && Math.abs(d) > 6) {
                  s.moved = true;
                  setDragging(true);
                  e.currentTarget.setPointerCapture(e.pointerId);
                }
                if (s.moved) setDx(d);
              }}
              onPointerUp={() => {
                const s = start.current;
                start.current = null;
                setDragging(false);
                if (s?.moved && Math.abs(dx) > SWIPE_PX) next(Math.sign(dx));
                else setDx(0);
              }}
              onPointerCancel={() => {
                start.current = null;
                setDragging(false);
                setDx(0);
              }}
              onClickCapture={(e) => {
                // A drag that ended on a link must not open it.
                if (Math.abs(dx) > 6) e.preventDefault();
              }}
              style={{
                gridArea: "1 / 1",
                transform: transform(offset),
                transformOrigin: "50% 100%",
                // The card that just left starts invisible at the back and fades in; cards behind stay solid.
                opacity: i === jump || offset > 2 ? 0 : 1,
                zIndex: n - offset,
                transition:
                  dragging || i === jump
                    ? "none"
                    : `transform ${FLY_MS}ms cubic-bezier(0.4,0,0.2,1), opacity ${FLY_MS}ms`,
                touchAction: "pan-y",
                pointerEvents: active ? "auto" : "none",
              }}
              className={`card flex h-[34rem] cursor-grab flex-col overflow-hidden p-0! text-left select-none active:cursor-grabbing md:h-[26rem] *:transition-opacity *:duration-150 ${active ? "" : "*:opacity-0"}`}
            >
              <figcaption className="flex items-center justify-between gap-4 border-b border-border px-5 py-3 text-sm sm:px-8">
                <span className="font-medium">{c.topic}</span>
                <span className="tag">{LEVELS[c.level - 1]}</span>
              </figcaption>
              <div className="grid min-h-0 flex-1 gap-x-10 gap-y-4 p-5 sm:p-8 md:grid-cols-[1fr_1.4fr]">
                <div className="flex flex-col gap-5">
                  <p className="text-xl leading-snug font-semibold tracking-tight sm:text-2xl">
                    <Title text={c.title} />
                  </p>
                  <p className="flex flex-wrap gap-2 text-sm text-muted" aria-hidden>
                    <span className="tag gap-1.5 py-1.5!">
                      <RotateCcw className="size-3.5" /> Review again
                    </span>
                    <span className="tag gap-1.5 py-1.5! text-accent!">
                      <Check className="size-3.5" /> Got it
                    </span>
                  </p>
                  <Link href={c.href} draggable={false} className="btn mt-auto self-start">
                    Read the full answer
                    <ArrowRight aria-hidden className="size-4" />
                  </Link>
                </div>
                {/* A glimpse: it fades out, and the link opens the rest. */}
                <div
                  inert
                  className="prose min-h-0 overflow-hidden [mask-image:linear-gradient(#000_60%,transparent)] text-[15px] text-muted"
                  dangerouslySetInnerHTML={{ __html: c.answer }}
                />
              </div>
            </figure>
          );
        })}
      </div>
      <div className="flex items-center justify-center gap-4">
        <button
          type="button"
          className="btn size-11 p-0!"
          onClick={() => next(-1)}
          aria-label="Next card, sliding left"
        >
          <ArrowLeft aria-hidden className="size-4" />
        </button>
        <p role="status" className="min-w-16 text-center font-mono text-sm text-muted">
          {front + 1} / {n}
        </p>
        <button
          type="button"
          className="btn size-11 p-0!"
          onClick={() => next(1)}
          aria-label="Next card, sliding right"
        >
          <ArrowRight aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}
