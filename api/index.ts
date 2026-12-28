import { isAuthed, loginCookie, logoutCookie, same } from "../server/auth.js";
import { getEntries, getFocus, getHabits, getInsights, getPrefs, q, seed, setSetting } from "../server/db.js";
import { autoReports, createInsight } from "../server/gemini.js";
import { body, HttpError, text } from "../server/http.js";
import { runReminders, sendAll, vapid } from "../server/push.js";
import { clockIn, isDate, monthStart, periodStart, weekStart, type Cadence, type Habit } from "../shared/stats.js";

// The whole backend. It keeps the database and Gemini keys out of the browser.

function name(v: unknown) {
  const n = text(v, 60, "The name");
  if (!n) throw new HttpError(400, "Please type a name.");
  return n;
}

/** These work without logging in. The scheduler's "GET remind" checks CRON_SECRET instead. */
const PUBLIC = ["GET remind", "POST login", "DELETE login"];

const FOCUS_KEY = /^(tasks|timer|goals:\d{4}-(W\d\d|\d\d)|(ticks|log|review):\d{4}-\d\d-\d\d)$/;

const routes: Record<string, (req: Request) => Promise<unknown>> = {
  "GET state": async (req) => {
    const today = new URL(req.url).searchParams.get("today");
    if (!isDate(today)) throw new HttpError(400, "Invalid date.");
    await seed(today);
    const [habits, entries, prefs, insights] = await Promise.all([
      getHabits(),
      getEntries(),
      getPrefs(),
      getInsights("routine"),
    ]);
    return { habits, entries, prefs, insights };
  },

  "PUT entries": async (req) => {
    const b = await body(req);
    if (!Number.isInteger(b.habitId) || !isDate(b.date)) throw new HttpError(400, "Invalid task or date.");
    const [habit] = await q<{ cadence: Cadence }>(`SELECT cadence FROM habits WHERE id = $1 AND NOT archived`, [b.habitId]);
    if (!habit) throw new HttpError(404, "That task no longer exists.");
    const date = periodStart(habit.cadence, b.date);

    if (b.status === null) {
      await q(`DELETE FROM entries WHERE habit_id = $1 AND date = $2`, [b.habitId, date]);
      return;
    }
    if (b.status !== "done" && b.status !== "missed") throw new HttpError(400, "Invalid status.");
    await q(
      `INSERT INTO entries (habit_id, date, status, note) VALUES ($1, $2, $3, $4)
       ON CONFLICT (habit_id, date) DO UPDATE SET status = EXCLUDED.status, note = EXCLUDED.note, updated_at = now()`,
      [b.habitId, date, b.status, text(b.note ?? "", 1000, "The note")],
    );
  },

  "POST habits": async (req) => {
    const b = await body(req);
    if (!["daily", "weekly", "monthly"].includes(b.cadence as string) || !isDate(b.startDate))
      throw new HttpError(400, "Invalid task.");
    const [row] = await q<Habit>(
      `INSERT INTO habits (name, cadence, start_date) VALUES ($1, $2, $3) RETURNING id, name, cadence, start_date`,
      [name(b.name), b.cadence, b.startDate],
    );
    return row;
  },

  "PATCH habits": async (req) => {
    const b = await body(req);
    if (!Number.isInteger(b.id)) throw new HttpError(400, "Invalid task.");
    if (b.archived === true) await q(`UPDATE habits SET archived = TRUE WHERE id = $1`, [b.id]);
    else await q(`UPDATE habits SET name = $2 WHERE id = $1`, [b.id, name(b.name)]);
  },

  "PUT settings": async (req) => {
    const b = await body(req);
    const times = b.times;
    if (!Array.isArray(times) || times.length > 12 || !times.every((t) => typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)))
      throw new HttpError(400, "Invalid reminder time.");
    try {
      new Intl.DateTimeFormat("en", { timeZone: String(b.timezone) });
    } catch {
      throw new HttpError(400, "Invalid timezone.");
    }
    const prefs = { times: [...new Set(times)].sort(), timezone: String(b.timezone), showNames: b.showNames === true };
    await setSetting("prefs", prefs);
    return prefs;
  },

  /** Tells the home page whether the code was entered. */
  "GET session": async () => ({ ok: true }),

  /** Daily Focus: tasks, the running timer, goals, ticks, timers and reviews. */
  "GET focus": getFocus,

  "GET reports": () => getInsights("focus"),

  "PUT focus": async (req) => {
    const b = await body(req);
    if (typeof b.key !== "string" || !FOCUS_KEY.test(b.key) || typeof b.value !== "object") throw new HttpError(400, "Invalid data.");
    if (b.value === null) return void (await q(`DELETE FROM focus_data WHERE key = $1`, [b.key]));
    const value = JSON.stringify(b.value);
    if (value.length > 100_000) throw new HttpError(400, "That is too much text to save.");
    await q(`INSERT INTO focus_data (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [b.key, value]);
  },

  "GET push": async () => ({ publicKey: (await vapid()).publicKey }),

  "POST push": async (req) => {
    const { sub } = (await body(req)) as { sub?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } } };
    if (!sub?.endpoint?.startsWith("https://") || !sub.keys?.p256dh || !sub.keys.auth)
      throw new HttpError(400, "This browser did not give a valid notification address.");
    await q(`INSERT INTO push_subs (endpoint, sub) VALUES ($1, $2) ON CONFLICT (endpoint) DO UPDATE SET sub = EXCLUDED.sub`, [
      sub.endpoint,
      JSON.stringify(sub),
    ]);
  },

  "PUT push": () => sendAll("Daily Routine", "Notifications are working."),

  "DELETE push": async (req) => {
    await q(`DELETE FROM push_subs WHERE endpoint = $1`, [String((await body(req)).endpoint)]);
  },

  "GET remind": async (req) => {
    const secret = process.env.CRON_SECRET;
    if (!secret || !same(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) throw new HttpError(401, "Not allowed.");
    const result = await runReminders();
    await autoReports(clockIn((await getPrefs()).timezone).date);
    return result;
  },

  "POST remind": () => runReminders(),

  "POST insights": async (req) => {
    const { today, app, period, start } = await body(req);
    if (!isDate(today) || (app !== "routine" && app !== "focus")) throw new HttpError(400, "Invalid report.");
    if (period === "all") return createInsight(app, period, "", today);
    if (period !== "week" && period !== "month") throw new HttpError(400, "Invalid report.");
    if (!isDate(start) || start > today || start !== (period === "week" ? weekStart : monthStart)(start)) throw new HttpError(400, "Invalid date.");
    return createInsight(app, period, start, today);
  },

  "POST login": async (req) => {
    const password = process.env.APP_PASSWORD;
    if (!password) throw new HttpError(503, "APP_PASSWORD is not set on the server yet.");
    const b = await body(req);
    const [{ n }] = await q<{ n: number }>(
      `SELECT count(*)::int AS n FROM login_fails WHERE at > now() - interval '15 minutes'`,
    );
    if (n >= 20) throw new HttpError(429, "Too many wrong codes. Try again in 15 minutes.");
    if (typeof b.password !== "string" || !same(b.password, password)) {
      await q(`INSERT INTO login_fails DEFAULT VALUES`);
      throw new HttpError(401, "Wrong code.");
    }
    await q(`DELETE FROM login_fails`);
    return Response.json({ ok: true }, { headers: { "set-cookie": loginCookie() } });
  },

  "DELETE login": async () => Response.json({ ok: true }, { headers: { "set-cookie": logoutCookie() } }),
};

async function handle(req: Request) {
  try {
    const url = new URL(req.url);
    // On Vercel, vercel.json passes the part after /api/ as ?path=
    const path = url.searchParams.get("path") ?? url.pathname.replace(/^\/api\/?/, "");
    const id = `${req.method} ${path}`;
    if (!Object.hasOwn(routes, id)) throw new HttpError(404, "Not found.");
    if (!PUBLIC.includes(id) && !isAuthed(req)) throw new HttpError(401, "Please log in again.");
    const out = await routes[id](req);
    return out instanceof Response ? out : Response.json(out ?? { ok: true });
  } catch (e) {
    if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: "Something went wrong on the server." }, { status: 500 });
  }
}
export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
