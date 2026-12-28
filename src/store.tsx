import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Insight, Period } from "../server/gemini";
import type { Prefs } from "../server/db";
import { localToday, toMap, type Cadence, type Entry, type EntryMap, type Habit, type Status } from "../shared/stats";

export type SavedInsight = { id: number; created_at: string; kind: string; content: Insight };
type Data = { habits: Habit[]; entries: Entry[]; prefs: Prefs; insights: SavedInsight[] };

export async function api<T = unknown>(path: string, method = "GET", data?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch("/api/" + path, {
      method,
      cache: "no-store",
      ...(data !== undefined && { headers: { "content-type": "application/json" }, body: JSON.stringify(data) }),
    });
  } catch {
    throw new Error("No connection. Check your internet and try again.");
  }
  const json = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== "login") location.href = "/login";
  if (!res.ok) throw new Error(json.error || "Something went wrong.");
  return json;
}

type Store = Data & {
  today: string;
  map: EntryMap;
  mark: (h: Habit, date: string, status: Status | null, note?: string) => void;
  addHabit: (name: string, cadence: Cadence) => Promise<boolean>;
  editHabit: (id: number, change: { name: string } | { archived: true }) => Promise<boolean>;
  savePrefs: (p: Prefs) => Promise<boolean>;
  analyse: (period: Period, start: string) => Promise<boolean>;
  toast: (message: string) => void;
};
const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data | null>(null);
  const [today, setToday] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);
  const version = useRef(0);

  const toast = useCallback((m: string) => setMessage(m), []);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 5000);
    return () => clearTimeout(t);
  }, [message]);

  const load = useCallback(async () => {
    if (pending.current) return;
    const v = version.current;
    const now = localToday();
    setToday(now);
    try {
      const d = await api<Data>("state?today=" + now);
      // A tick made while loading is newer than this answer, so keep it.
      if (v === version.current) setData(d);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
    const onShow = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    return () => {
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("focus", onShow);
    };
  }, [load]);

  const hasTimes = !!data?.prefs.times.length;
  useEffect(() => {
    const t = setInterval(() => {
      setToday(localToday());
      if (hasTimes) fetch("/api/remind", { method: "POST" }).catch(() => {});
    }, 60000);
    return () => clearInterval(t);
  }, [hasTimes]);

  /** Runs changes one after another, so quick clicks reach the database in order. */
  const enqueue = useCallback(
    async (job: () => Promise<void>) => {
      pending.current++;
      version.current++;
      let ok = true;
      queue.current = queue.current.then(job).catch((e: Error) => {
        ok = false;
        toast(e.message);
      });
      await queue.current;
      pending.current--;
      if (!ok) load();
      return ok;
    },
    [load, toast],
  );
  const patch = (fn: (d: Data) => Partial<Data>) => setData((d) => d && { ...d, ...fn(d) });

  const actions = useMemo(
    () => ({
      mark(h: Habit, date: string, status: Status | null, note = "") {
        patch((d) => {
          const rest = d.entries.filter((e) => e.habit_id !== h.id || e.date !== date);
          return { entries: status ? [...rest, { habit_id: h.id, date, status, note }] : rest };
        });
        enqueue(() => api("entries", "PUT", { habitId: h.id, date, status, note }));
      },
      addHabit: (name: string, cadence: Cadence) =>
        enqueue(async () => {
          const h = await api<Habit>("habits", "POST", { name, cadence, startDate: localToday() });
          patch((d) => ({ habits: [...d.habits, h] }));
        }),
      editHabit: (id: number, change: { name: string } | { archived: true }) =>
        enqueue(async () => {
          await api("habits", "PATCH", { id, ...change });
          patch((d) =>
            "archived" in change
              ? { habits: d.habits.filter((h) => h.id !== id), entries: d.entries.filter((e) => e.habit_id !== id) }
              : { habits: d.habits.map((h) => (h.id === id ? { ...h, name: change.name } : h)) },
          );
        }),
      savePrefs: (p: Prefs) =>
        enqueue(async () => {
          const prefs = await api<Prefs>("settings", "PUT", p);
          patch(() => ({ prefs }));
        }),
      analyse: (period: Period, start: string) =>
        enqueue(async () => {
          const i = await api<SavedInsight>("insights", "POST", { app: "routine", period, start, today: localToday() });
          patch((d) => ({ insights: [i, ...d.insights] }));
        }),
    }),
    [enqueue],
  );

  const map = useMemo(() => toMap(data?.entries ?? []), [data?.entries]);
  if (!data)
    return (
      <div className="loading">
        {error ? (
          <>
            <p>{error}</p>
            <button className="btn" onClick={load}>Try again</button>
          </>
        ) : (
          <p>Loading…</p>
        )}
      </div>
    );
  return (
    <Ctx.Provider value={{ ...data, today, map, toast, ...actions }}>
      {children}
      <div role="status" className={message ? "toast show" : "toast"}>{message}</div>
    </Ctx.Provider>
  );
}
