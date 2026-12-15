"use client";

import { Layers, Monitor, Play, Server, SlidersHorizontal, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { errorText, send } from "@/lib/client";
import { LEVELS, type Preset, type Topic } from "@/lib/types";

const ROLE_ICONS: Record<string, LucideIcon> = { frontend: Monitor, backend: Server, fullstack: Layers };
const TIMES = [10, 20, 30, 45, 60, 90];
const AUTO_MINUTES_PER_QUESTION = 2;

/** Build your own interview: a role or topics, levels, how many questions and how long. */
export function ExamBuilder({ presets, topics }: { presets: Preset[]; topics: Topic[] }) {
  const router = useRouter();
  const [role, setRole] = useState<string>(presets[0]?.key ?? "custom");
  const [chosen, setChosen] = useState<string[]>([]);
  const [levels, setLevels] = useState<number[]>([1, 2, 3, 4]);
  const [count, setCount] = useState(10);
  const [minutes, setMinutes] = useState<number | "auto">("auto");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const custom = role === "custom";
  const minutesNow = minutes === "auto" ? count * AUTO_MINUTES_PER_QUESTION : minutes;
  const preset = presets.find((p) => p.key === role);
  const pool = custom ? chosen : (preset?.topics ?? []);
  const available = topics
    .filter((t) => pool.includes(t.slug))
    .reduce((sum, t) => sum + levels.reduce((n, l) => n + [t.basic, t.mid, t.advanced, t.faang][l - 1], 0), 0);
  const asked = Math.min(count, available);
  const tracks = [...new Set(topics.map((t) => t.track))].map((slug) => ({
    slug,
    title: topics.find((t) => t.track === slug)!.trackTitle,
    topics: topics.filter((t) => t.track === slug),
  }));

  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  const ready = !busy && asked > 0 && levels.length > 0;

  async function start() {
    setBusy(true);
    setError("");
    try {
      const { id } = await send<{ id: string }>("POST", "/api/exams", {
        preset: custom ? "" : role,
        topics: custom ? chosen : [],
        levels,
        count,
        minutes: minutes === "auto" ? count * AUTO_MINUTES_PER_QUESTION : minutes,
      });
      router.push(`/practice/exam/${id}`);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  }

  return (
    <section className="card space-y-7 sm:p-8" aria-labelledby="build">
      <div>
        <h2 id="build" className="text-2xl font-semibold">
          Build your own interview
        </h2>
        <p className="mt-1 text-muted">Pick what you want to be asked, how many questions and how long you get.</p>
      </div>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">1. What are you interviewing for?</legend>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ...presets.map((p) => ({ key: p.key, title: p.title, text: p.summary })),
            { key: "custom", title: "Pick topics", text: "Choose one topic or a mix of your own." },
          ].map((o) => {
            const Icon = ROLE_ICONS[o.key] ?? SlidersHorizontal;
            return (
              <label key={o.key} className="choice">
                <input
                  type="radio"
                  name="role"
                  checked={role === o.key}
                  onChange={() => setRole(o.key)}
                  className="sr-only"
                />
                <Icon aria-hidden className="size-5 text-accent" />
                <b>{o.title}</b>
                <span className="text-sm text-muted">{o.text}</span>
              </label>
            );
          })}
        </div>
        {custom && (
          <div className="space-y-4 rounded-xl border border-border p-4">
            {tracks.map((tr) => (
              <div key={tr.slug}>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <b className="text-sm">{tr.title}</b>
                  <button
                    type="button"
                    className="min-h-8 text-xs text-muted underline underline-offset-4"
                    onClick={() => {
                      const all = tr.topics.map((t) => t.slug);
                      setChosen(
                        all.every((s) => chosen.includes(s))
                          ? chosen.filter((s) => !all.includes(s))
                          : [...new Set([...chosen, ...all])],
                      );
                    }}
                  >
                    All / none
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {tr.topics.map((t) => (
                    <button
                      key={t.slug}
                      type="button"
                      aria-pressed={chosen.includes(t.slug)}
                      className="chip"
                      onClick={() => setChosen(toggle(chosen, t.slug))}
                    >
                      {t.title}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">2. How hard?</legend>
        <div className="flex flex-wrap gap-2">
          {LEVELS.map((name, i) => (
            <button
              key={name}
              type="button"
              aria-pressed={levels.includes(i + 1)}
              className="chip"
              onClick={() => setLevels(toggle(levels, i + 1))}
            >
              {name}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-7 sm:grid-cols-2">
        <div className="space-y-3">
          <label htmlFor="count" className="flex justify-between text-sm font-semibold">
            3. How many questions?
            <output className="font-mono">{count}</output>
          </label>
          <input
            id="count"
            type="range"
            min={5}
            max={50}
            step={1}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            className="w-full accent-[var(--accent)]"
          />
        </div>
        <fieldset className="space-y-3">
          <legend className="flex w-full justify-between text-sm font-semibold">
            4. How much time?
            <span className="font-mono">{minutesNow ? `${minutesNow} min` : "No limit"}</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={minutes === "auto"} className="chip" onClick={() => setMinutes("auto")}>
              Match questions
            </button>
            {TIMES.map((m) => (
              <button key={m} type="button" aria-pressed={minutes === m} className="chip" onClick={() => setMinutes(m)}>
                {m} min
              </button>
            ))}
            <button type="button" aria-pressed={minutes === 0} className="chip" onClick={() => setMinutes(0)}>
              No limit
            </button>
          </div>
        </fieldset>
      </div>

      <div className="flex flex-wrap items-center gap-4 border-t border-border pt-5">
        <button className="btn btn-primary" onClick={start} disabled={!ready}>
          <Play aria-hidden className="size-4" />
          {busy ? "Starting…" : "Start interview"}
        </button>
        <p className="text-sm text-muted" aria-live="polite">
          {available === 0
            ? custom && chosen.length === 0
              ? "Choose at least one topic."
              : "No questions match. Pick more levels or topics."
            : `${asked} question${asked === 1 ? "" : "s"}${asked < count ? ` (all there are)` : ""} · ${minutesNow ? `${minutesNow} minutes` : "no time limit"}`}
        </p>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
