import { fmt, nextPeriod, tallyFor, weekday, type Tally } from "../shared/stats";
import type { Row } from "./charts";
import { Tile } from "./charts";
import { useStore } from "./store";

export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** All chart rows for a set of days, from daily tasks. */
export function useSummary(days: string[]) {
  const { habits, map, today } = useStore();
  const daily = habits.filter((h) => h.cadence === "daily");
  const byDay: Row[] = days.map((d) => ({
    ...tallyFor(daily, [d], map, today),
    label: days.length > 7 ? String(Number(d.slice(8))) : fmt(d, { weekday: "short" }),
    title: fmt(d, { weekday: "short", day: "numeric", month: "short" }),
  }));
  const byHabit: Row[] = daily.map((h) => ({ ...tallyFor([h], days, map, today), label: h.name, title: h.name, id: h.id }));
  const byWeekday: Row[] = DAY_NAMES.map((n, i) => ({
    ...tallyFor(daily, days.filter((d) => weekday(d) === i), map, today), label: n.slice(0, 3), title: n,
  }));
  return { total: tallyFor(daily, days, map, today), byDay, byHabit, byWeekday, tallyDays: (d: string[]) => tallyFor(daily, d, map, today) };
}

/** Headline numbers for a week or month, compared with the one before. */
export function PeriodTiles({ total, before, byHabit, unit }: { total: Tally; before: Tally; byHabit: Row[]; unit: "week" | "month" }) {
  const ranked = byHabit.filter((h) => h.total);
  const best = [...ranked].sort((a, b) => b.rate! - a.rate!)[0];
  const worst = [...ranked].sort((a, b) => b.missed - a.missed)[0];
  const diff = total.rate !== null && before.rate !== null ? total.rate - before.rate : null;
  return (
    <div className="tiles">
      <Tile label="Completed" value={total.rate === null ? "–" : `${total.rate}%`} sub={`${total.done} of ${total.total}`} tone="info" />
      <Tile label={`Against last ${unit}`} value={diff === null ? "–" : `${diff > 0 ? "+" : ""}${diff}`} sub={diff === null ? `No data last ${unit}` : `points, was ${before.rate}%`} tone={diff === null || !diff ? undefined : diff > 0 ? "good" : "bad"} />
      <Tile label="Best task" value={best?.done ? best.title : "–"} sub={best?.done ? `${best.rate}% done` : undefined} tone={best?.done ? "good" : undefined} />
      <Tile label="Missed most" value={worst?.missed ? worst.title : "–"} sub={worst?.missed ? `${worst.missed} ${worst.missed === 1 ? "time" : "times"}` : undefined} tone={worst?.missed ? "bad" : undefined} />
    </div>
  );
}
export const lastPeriods = (cadence: "weekly" | "monthly", date: string, n: number) =>
  Array.from({ length: n }, (_, i) => nextPeriod(cadence, date, i - n + 1));
