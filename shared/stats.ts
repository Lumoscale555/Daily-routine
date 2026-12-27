// Pure date and habit maths, shared by the pages, the API and the tests.
// Dates are always "YYYY-MM-DD" strings in the user's own timezone.

export type Cadence = "daily" | "weekly" | "monthly";
export type Status = "done" | "missed";
export type Habit = { id: number; name: string; cadence: Cadence; start_date: string };
export type Entry = { habit_id: number; date: string; status: Status; note: string };
/** done / missed = marked by the user, unticked = the day passed with no mark, open = still can be ticked */
export type CellState = "done" | "missed" | "unticked" | "open" | "none";

const pad = (n: number) => String(n).padStart(2, "0");
const utc = (d: string) => new Date(d + "T00:00:00Z");
const iso = (d: Date) => d.toISOString().slice(0, 10);

export function isDate(v: unknown): v is string {
  if (typeof v !== "string" || !/^20\d{2}-\d{2}-\d{2}$/.test(v)) return false;
  const d = utc(v);
  return !isNaN(d.getTime()) && iso(d) === v;
}
export function localToday(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
export function addDays(date: string, n: number) {
  const d = utc(date);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
}
/** 0 = Monday ... 6 = Sunday */
export const weekday = (date: string) => (utc(date).getUTCDay() + 6) % 7;
export const weekStart = (date: string) => addDays(date, -weekday(date));
export const monthStart = (date: string) => date.slice(0, 7) + "-01";
export function addMonths(date: string, n: number) {
  const [y, m] = date.split("-").map(Number);
  return iso(new Date(Date.UTC(y, m - 1 + n, 1)));
}
export function range(from: string, to: string) {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}
export const weekDays = (start: string) => range(start, addDays(start, 6));
export const monthDays = (start: string) => range(start, addDays(addMonths(start, 1), -1));
export function periodStart(cadence: Cadence, date: string) {
  return cadence === "weekly" ? weekStart(date) : cadence === "monthly" ? monthStart(date) : date;
}
export const nextPeriod = (c: Cadence, d: string, n = 1) =>
  c === "weekly" ? addDays(d, 7 * n) : c === "monthly" ? addMonths(d, n) : addDays(d, n);

export function fmt(date: string, opts: Intl.DateTimeFormatOptions) {
  return utc(date).toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });
}

export type EntryMap = Map<string, Entry>;
export const key = (habitId: number, date: string) => `${habitId}|${date}`;
export const toMap = (entries: Entry[]): EntryMap => new Map(entries.map((e) => [key(e.habit_id, e.date), e]));

export function stateOf(h: Habit, date: string, map: EntryMap, today: string): CellState {
  const e = map.get(key(h.id, date));
  if (e) return e.status;
  const current = periodStart(h.cadence, today);
  if (date > current || date < periodStart(h.cadence, h.start_date)) return "none";
  return date === current ? "open" : "unticked";
}

export type Tally = { done: number; missed: number; total: number; rate: number | null };
export function tally(states: CellState[]): Tally {
  const done = states.filter((s) => s === "done").length;
  const missed = states.filter((s) => s === "missed" || s === "unticked").length;
  const total = done + missed;
  return { done, missed, total, rate: total ? Math.round((done / total) * 100) : null };
}
export function tallyFor(habits: Habit[], dates: string[], map: EntryMap, today: string) {
  return tally(habits.flatMap((h) => dates.map((d) => stateOf(h, d, map, today))));
}

/** Current and best run of done periods. A still-open period does not break the current run. */
export function streaks(h: Habit, entries: Entry[], today: string) {
  const done = new Set(entries.filter((e) => e.habit_id === h.id && e.status === "done").map((e) => e.date));
  let best = 0;
  for (const d of done) {
    if (done.has(nextPeriod(h.cadence, d, -1))) continue;
    let n = 0;
    for (let x = d; done.has(x); x = nextPeriod(h.cadence, x)) n++;
    best = Math.max(best, n);
  }
  const now = periodStart(h.cadence, today);
  const markedNow = entries.some((e) => e.habit_id === h.id && e.date === now);
  let current = 0;
  for (let x = markedNow ? now : nextPeriod(h.cadence, now, -1); done.has(x); x = nextPeriod(h.cadence, x, -1)) current++;
  return { current, best };
}

export function firstDate(habits: Habit[], entries: Entry[], today: string) {
  return [...habits.map((h) => h.start_date), ...entries.map((e) => e.date)].reduce((a, b) => (b < a ? b : a), today);
}

/** Local date and HH:MM for a timezone. */
export function clockIn(timezone: string, now = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(now).map((x) => [x.type, x.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
/** Reminder times that came due in the last `windowMin` minutes. */
export function dueTimes(times: string[], time: string, windowMin = 90) {
  const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  return times.filter((t) => min(t) <= min(time) && min(time) - min(t) <= windowMin);
}
