import { addDays, fmt } from "./stats.js";

// Daily Focus data and its totals. Used by the pages and by the Gemini reports.
export type FocusTask = { id: string; text: string };
export type Session = { taskId: string; name: string; minutes: number; at?: string }; // at: local start time, HH:MM
export type Log = Record<string, Session>; // one day's timers, by timer id
export type Ticks = Record<string, { done?: boolean; note?: string }>; // one day's ticks, by task id
export type Review = { finished: boolean | null; missed: string[]; improvement: string; submittedAt: string | null };
export type Goal = { id: string; title: string; completed: boolean };
export type Docs = Record<string, unknown>;

const named = (names: string[]): FocusTask[] => names.map((text) => ({ id: text.toLowerCase().replace(/ /g, "-"), text }));
export const DEFAULT_TASKS = named(["Deep research", "Cold outreach to clients", "Finding leads", "Content creation", "Learning new skill"]);
const OLD_DEFAULTS = named(["Deep agency work", "Cold outreach to prospects", "Content creation", "Instagram reel", "Trading learning", "Trading practice", "Team meeting"]);
/** The new starting tasks, then every task that is not an untouched old starting task. */
export const withNewDefaults = (tasks: FocusTask[]) => [
  ...DEFAULT_TASKS,
  ...tasks.filter((t) => ![...OLD_DEFAULTS, ...DEFAULT_TASKS].some((d) => d.text.toLowerCase() === t.text.toLowerCase()))
    .map((t) => (DEFAULT_TASKS.some((d) => d.id === t.id) ? { ...t, id: t.id + "-2" } : t)),
];
export const tasksOf = (docs: Docs) => (docs.tasks as FocusTask[] | undefined) ?? DEFAULT_TASKS;

/** The calendar (ISO) week of a date, like 2026-W53. Weeks run Monday to Sunday. */
export function weekOf(date: string) {
  const day = (new Date(date + "T00:00:00Z").getUTCDay() + 6) % 7;
  const thursday = addDays(date, 3 - day);
  const n = Math.floor((Date.parse(thursday) - Date.parse(thursday.slice(0, 4) + "-01-01")) / 864e5 / 7) + 1;
  return `${thursday.slice(0, 4)}-W${String(n).padStart(2, "0")}`;
}
export const duration = (min: number) => {
  const h = Math.floor(min / 60);
  return [h ? `${h}h` : "", min % 60 || !h ? `${min % 60}m` : ""].filter(Boolean).join(" ");
};
/** First day with any work, or `today` when there is none. */
export const firstFocusDay = (docs: Docs, today: string) =>
  Object.keys(docs).filter((k) => /^(log|ticks|review):/.test(k)).map((k) => k.slice(k.indexOf(":") + 1)).reduce((a, b) => (b < a ? b : a), today);

const PARTS: [string, number][] = [["Morning", 5], ["Afternoon", 12], ["Evening", 17], ["Night", 21]];
/** Focus time by when each timer started. Morning is 5 AM to noon, afternoon to 5 PM, evening to 9 PM, then night. */
export function byTimeOfDay(docs: Docs, days: string[]) {
  const parts = PARTS.map(([part]) => ({ part, minutes: 0, timers: 0 }));
  for (const date of days)
    for (const s of Object.values((docs[`log:${date}`] ?? {}) as Log)) {
      if (!s.at) continue; // saved before start times were kept
      const h = Number(s.at.slice(0, 2));
      const p = parts[h < 5 ? 3 : PARTS.filter(([, from]) => h >= from).length - 1];
      p.minutes += s.minutes;
      p.timers++;
    }
  return parts;
}

export function summarize(docs: Docs, days: string[]) {
  const tasks = tasksOf(docs);
  const rows = new Map(tasks.map((t) => [t.id, { id: t.id, name: t.text, minutes: 0, timers: 0, days_worked: 0, days_done: 0 }]));
  const row = (id: string, name: string) => {
    if (!rows.has(id)) rows.set(id, { id, name, minutes: 0, timers: 0, days_worked: 0, days_done: 0 }); // deleted since
    return rows.get(id)!;
  };
  const byDay = days.map((date) => {
    const log = Object.values((docs[`log:${date}`] ?? {}) as Log);
    const ticks = (docs[`ticks:${date}`] ?? {}) as Ticks;
    for (const s of log) {
      const r = row(s.taskId, s.name);
      r.minutes += s.minutes;
      r.timers++;
    }
    new Set(log.map((s) => s.taskId)).forEach((id) => rows.get(id)!.days_worked++);
    let done = 0;
    for (const [id, t] of Object.entries(ticks)) {
      if (!t.done) continue;
      done++;
      if (rows.has(id)) rows.get(id)!.days_done++;
    }
    return { date, minutes: log.reduce((n, s) => n + s.minutes, 0), timers: log.length, done };
  });
  const sum = (k: "minutes" | "timers" | "done") => byDay.reduce((n, d) => n + d[k], 0);
  const byTask = [...rows.values()].sort((a, b) => b.minutes - a.minutes || b.days_done - a.days_done);
  return { minutes: sum("minutes"), timers: sum("timers"), done: sum("done"), byDay, byTask, untouched: byTask.filter((t) => !t.minutes && !t.days_done) };
}

/** Everything the person wrote on these days: notes and evening reviews. */
export function written(docs: Docs, days: string[]) {
  const names = new Map(tasksOf(docs).map((t) => [t.id, t.text]));
  return days.flatMap((date) => {
    const ticks = Object.entries((docs[`ticks:${date}`] ?? {}) as Ticks);
    const r = docs[`review:${date}`] as Review | undefined;
    const notes = ticks.filter(([, t]) => t.note).map(([id, t]) => ({ task: names.get(id) ?? "Deleted task", note: t.note! }));
    if (!notes.length && !r) return [];
    return [{
      date: `${date} ${fmt(date, { weekday: "short" })}`, notes,
      ...(r && { review: { finished_all: r.finished, missed: r.missed.map((id) => names.get(id) ?? "Deleted task"), improvement: r.improvement } }),
    }];
  });
}
