import type { Day } from "@/lib/types";

/** A year of activity, one column per week, ending on `today` (YYYY-MM-DD). */
export function Heatmap({ days, today }: { days: Day[]; today: string }) {
  const byDay = new Map(days.map((d) => [d.day, d]));
  const end = new Date(`${today}T00:00:00Z`);
  const start = new Date(end);
  start.setUTCDate(end.getUTCDate() - 52 * 7 - end.getUTCDay());
  const cells: { day: string; actions: number }[] = [];
  for (const d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const day = d.toISOString().slice(0, 10);
    cells.push({ day, actions: byDay.get(day)?.actions ?? 0 });
  }
  const shade = (n: number) => (n === 0 ? "var(--soft)" : `var(--heat-${n < 5 ? 1 : n < 10 ? 2 : n < 20 ? 3 : 4})`);
  const total = days.reduce((sum, d) => sum + d.actions, 0);
  const summary = `${total} answer${total === 1 ? "" : "s"} in the last year`;
  return (
    <figure className="card">
      {/* Right-to-left so the latest weeks are visible first on narrow screens. */}
      <div className="overflow-x-auto" dir="rtl" tabIndex={0} aria-label="Activity calendar">
        <div
          dir="ltr"
          role="img"
          aria-label={summary}
          className="mx-auto grid w-max grid-flow-col grid-rows-7 gap-[3px]"
        >
          {cells.map((c) => (
            <span
              key={c.day}
              title={`${c.actions} on ${c.day}`}
              className="size-[11px] rounded-[3px]"
              style={{ background: shade(c.actions) }}
            />
          ))}
        </div>
      </div>
      <figcaption className="mt-3 text-sm text-muted">{summary}</figcaption>
    </figure>
  );
}
