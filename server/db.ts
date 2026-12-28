import { neon } from "@neondatabase/serverless";
import type { Entry, Habit } from "../shared/stats.js";

type Query = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS habits (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    cadence TEXT NOT NULL CHECK (cadence IN ('daily','weekly','monthly')),
    start_date TEXT NOT NULL,
    archived BOOLEAN NOT NULL DEFAULT FALSE)`,
  `CREATE TABLE IF NOT EXISTS entries (
    habit_id INTEGER NOT NULL REFERENCES habits(id),
    date TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('done','missed')),
    note TEXT NOT NULL DEFAULT '',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (habit_id, date))`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS push_subs (endpoint TEXT PRIMARY KEY, sub TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS reminder_log (day TEXT NOT NULL, time TEXT NOT NULL, PRIMARY KEY (day, time))`,
  `CREATE TABLE IF NOT EXISTS insights (
    id SERIAL PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    content TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS focus_data (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `ALTER TABLE insights ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'routine:all:'`,
  `CREATE TABLE IF NOT EXISTS login_fails (at TIMESTAMPTZ NOT NULL DEFAULT now())`,
];

async function connect(): Promise<Query> {
  let run: Query;
  if (process.env.DATABASE_URL) {
    const sql = neon(process.env.DATABASE_URL);
    run = (text, params = []) => sql.query(text, params) as never;
  } else if (!process.env.LOCAL_DEV) {
    throw new Error("DATABASE_URL is missing. Connect Neon in the Vercel project's Storage tab.");
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    const { mkdirSync } = await import("node:fs");
    const dir = process.env.LOCAL_DB_DIR || ".data/pg";
    mkdirSync(dir, { recursive: true });
    const pg = new PGlite(dir);
    run = async (text, params = []) => (await pg.query(text, params)).rows as never;
  }
  for (const s of SCHEMA) await run(s);
  return run;
}

// Kept on globalThis so hot reload does not open the file database twice.
const g = globalThis as unknown as { __db?: Promise<Query>; __dbUrl?: string };
export const q: Query = async (sql, params) => {
  const url = process.env.DATABASE_URL || undefined;
  if (g.__dbUrl !== url) g.__db = undefined; // .env was changed to another database
  g.__dbUrl = url;
  g.__db ??= connect().catch((e) => {
    g.__db = undefined;
    throw e;
  });
  return (await g.__db)(sql, params);
};

/** First run only: adds the starting daily habits. One statement, so it cannot run twice. */
export const seed = (today: string) =>
  q(
    `WITH s AS (INSERT INTO settings (key, value) VALUES ('seeded', '1') ON CONFLICT DO NOTHING RETURNING 1)
     INSERT INTO habits (name, cadence, start_date)
     SELECT v.name, 'daily', $1::text FROM s, (VALUES
       (1,'No porn'),(2,'No sugar'),(3,'Gym'),(4,'Content reel'),(5,'Outreach to clients'),(6,'Meditation')
     ) AS v(n, name) ORDER BY v.n`,
    [today],
  );

export const getHabits = () =>
  q<Habit>(`SELECT id, name, cadence, start_date FROM habits WHERE NOT archived ORDER BY id`);
export const getEntries = () =>
  q<Entry>(
    `SELECT e.habit_id, e.date, e.status, e.note FROM entries e
     JOIN habits h ON h.id = e.habit_id WHERE NOT h.archived ORDER BY e.date, e.habit_id`,
  );

export const getFocus = async () =>
  Object.fromEntries((await q<{ key: string; value: string }>(`SELECT key, value FROM focus_data`)).map((r) => [r.key, JSON.parse(r.value) as unknown]));

/** The newest reports of one app: "routine" or "focus". */
export const getInsights = async (app: string) =>
  (await q<{ id: number; created_at: string; kind: string; content: string }>(
    `SELECT id, created_at, kind, content FROM insights WHERE kind LIKE $1 ORDER BY id DESC LIMIT 100`, [app + ":%"],
  )).map((i) => ({ ...i, content: JSON.parse(i.content) }));

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const [row] = await q<{ value: string }>(`SELECT value FROM settings WHERE key = $1`, [key]);
  return row ? JSON.parse(row.value) : fallback;
}
export const setSetting = (key: string, value: unknown) =>
  q(`INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [
    key,
    JSON.stringify(value),
  ]);

export type Prefs = { times: string[]; timezone: string; showNames: boolean };
export const getPrefs = () => getSetting<Prefs>("prefs", { times: ["23:00"], timezone: "Asia/Kolkata", showNames: false });
