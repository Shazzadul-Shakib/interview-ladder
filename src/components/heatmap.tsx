import type { Day } from "@/lib/types";

const CELL = 12;
const GAP = 3;
const SHADES = ["var(--soft)", "var(--heat-1)", "var(--heat-2)", "var(--heat-3)", "var(--heat-4)"];
const level = (n: number) => (n === 0 ? 0 : n < 5 ? 1 : n < 10 ? 2 : n < 20 ? 3 : 4);

const month = (d: Date) => d.toLocaleString("en", { month: "short", timeZone: "UTC" });
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** A year of activity in the style of a contribution graph: a column per week, ending on `today` (YYYY-MM-DD). */
export function Heatmap({ days, today }: { days: Day[]; today: string }) {
  const byDay = new Map(days.map((d) => [d.day, d.actions]));
  const end = new Date(`${today}T00:00:00Z`);
  const start = new Date(end);
  start.setUTCDate(end.getUTCDate() - 52 * 7 - end.getUTCDay());

  const cells: { day: string; actions: number; date: Date }[] = [];
  for (const d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const day = d.toISOString().slice(0, 10);
    cells.push({ day, actions: byDay.get(day) ?? 0, date: new Date(d) });
  }

  // A month's name sits over the first week that starts in it, if there is room before the next one.
  const labels: { col: number; text: string }[] = [];
  for (let col = 0; col * 7 < cells.length; col++) {
    const first = cells[col * 7].date;
    if (col > 0 && first.getUTCMonth() === cells[(col - 1) * 7].date.getUTCMonth()) continue;
    if (labels.length && col - labels[labels.length - 1].col < 3) labels.pop();
    labels.push({ col, text: month(first) });
  }

  const total = cells.reduce((sum, c) => sum + c.actions, 0);
  const active = cells.filter((c) => c.actions > 0).length;
  const summary = `${plural(total, "answer")} in the last year, on ${plural(active, "day")}`;
  const weeks = Math.ceil(cells.length / 7);

  return (
    <figure className="card">
      {/* Right-to-left so the latest weeks are visible first on narrow screens. */}
      <div className="overflow-x-auto pb-1" dir="rtl" tabIndex={0} aria-label="Activity calendar">
        <div
          dir="ltr"
          role="img"
          aria-label={summary}
          className="mx-auto grid w-max text-[11px] leading-none text-muted"
          style={{
            gridTemplateColumns: `1.75rem repeat(${weeks}, ${CELL}px)`,
            gridTemplateRows: `1rem repeat(7, ${CELL}px)`,
            gap: GAP,
          }}
        >
          {labels.map((l) => (
            <span key={l.col} aria-hidden className="whitespace-nowrap" style={{ gridRow: 1, gridColumn: l.col + 2 }}>
              {l.text}
            </span>
          ))}
          {["Mon", "Wed", "Fri"].map((name, i) => (
            <span key={name} aria-hidden className="flex items-center" style={{ gridRow: 3 + i * 2, gridColumn: 1 }}>
              {name}
            </span>
          ))}
          {cells.map((c, i) => (
            <span
              key={c.day}
              title={`${plural(c.actions, "answer")} on ${c.day}`}
              className="rounded-[3px] outline-offset-1"
              style={{
                gridColumn: Math.floor(i / 7) + 2,
                gridRow: (i % 7) + 2,
                background: SHADES[level(c.actions)],
                outline: c.day === today ? "1.5px solid var(--accent)" : undefined,
              }}
            />
          ))}
        </div>
      </div>
      <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm text-muted">
        <span>{summary}</span>
        <span aria-hidden className="flex items-center gap-1.5 text-xs">
          Less
          {SHADES.map((s) => (
            <span key={s} className="size-3 rounded-[3px]" style={{ background: s }} />
          ))}
          More
        </span>
      </figcaption>
    </figure>
  );
}
