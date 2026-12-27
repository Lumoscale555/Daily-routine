import * as webpush from "web-push";
import { getEntries, getHabits, getPrefs, getSetting, q, setSetting } from "./db.js";
import { clockIn, dueTimes, stateOf, toMap } from "../shared/stats.js";

type Keys = { publicKey: string; privateKey: string };

/** Notification keys are created once and kept in the database, so there is nothing to set up. */
export async function vapid(): Promise<Keys> {
  const found = await getSetting<Keys | null>("vapid", null);
  if (found) return found;
  await q(`INSERT INTO settings (key, value) VALUES ('vapid', $1) ON CONFLICT DO NOTHING`, [
    JSON.stringify(webpush.generateVAPIDKeys()),
  ]);
  return (await getSetting<Keys | null>("vapid", null))!;
}

export async function sendAll(title: string, message: string) {
  const keys = await vapid();
  const site = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const vapidDetails = { subject: site ? `https://${site}` : "mailto:noreply@example.com", ...keys };
  const subs = await q<{ endpoint: string; sub: string }>(`SELECT endpoint, sub FROM push_subs`);
  let sent = 0;
  await Promise.all(
    subs.map(async ({ endpoint, sub }) => {
      try {
        await webpush.sendNotification(JSON.parse(sub), JSON.stringify({ title, body: message }), {
          vapidDetails, TTL: 3600, urgency: "high", timeout: 10000,
        });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await q(`DELETE FROM push_subs WHERE endpoint = $1`, [endpoint]);
        else console.error("Push failed", code ?? e);
      }
    }),
  );
  return { sent, devices: subs.length };
}

/** Sends a reminder if a chosen time has come and something is unticked. Safe to call as often as you like. */
export async function runReminders(now = new Date()) {
  const prefs = await getPrefs();
  const { date, time } = clockIn(prefs.timezone, now);
  const due = dueTimes(prefs.times, time);
  if (!due.length) return { sent: 0, reason: "No reminder is due." };

  const [habits, entries] = await Promise.all([getHabits(), getEntries()]);
  const map = toMap(entries);
  const left = habits.filter((h) => h.cadence === "daily" && stateOf(h, date, map, date) === "open");

  // Claim each time first, so two callers cannot send the same reminder.
  let claimed = 0;
  for (const t of due) {
    claimed += (await q(`INSERT INTO reminder_log (day, time) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING day`, [date, t])).length;
  }
  if (!claimed) return { sent: 0, reason: "Already sent." };
  if (!left.length) return { sent: 0, reason: "Everything is ticked." };
  return sendAll(
    left.length === 1 ? "1 task left today" : `${left.length} tasks left today`,
    prefs.showNames ? left.map((h) => h.name).join(", ") : "Tick them off, or note why you missed them.",
  );
}
