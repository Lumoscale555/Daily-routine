import type { CSSProperties } from "react";
import { useEffect, useState } from "react";
import { api, useStore } from "../store";
import { Badge } from "../look";
import type { Cadence, Habit } from "../../shared/stats";

function HabitRow({ habit }: { habit: Habit }) {
  const { editHabit } = useStore();
  const [name, setName] = useState(habit.name);
  const save = async () => {
    const n = name.trim();
    if (!n) return setName(habit.name);
    if (n !== habit.name && !(await editHabit(habit.id, { name: n }))) setName(habit.name);
  };
  return (
    <li>
      <Badge habit={habit} />
      <input value={name} maxLength={60} aria-label={`Name of ${habit.name}`} onChange={(e) => setName(e.target.value)} onBlur={save} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
      <button className="btn quiet" onClick={() => confirm(`Remove "${habit.name}"? It will disappear from every page and chart.`) && editHabit(habit.id, { archived: true })}>Remove</button>
    </li>
  );
}

function Notifications() {
  const { prefs, savePrefs, toast } = useStore();
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [time, setTime] = useState("");
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return setSupported(false);
    navigator.serviceWorker.register("/sw.js").then((r) => r.pushManager.getSubscription()).then((s) => setOn(!!s && Notification.permission === "granted")).catch(() => setSupported(false));
  }, []);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); } catch (e) { toast((e as Error).message); }
    setBusy(false);
  };
  const enable = () => run(async () => {
    if ((await Notification.requestPermission()) !== "granted") throw new Error("Notifications are blocked. Allow them for this site in your browser settings.");
    const { publicKey } = await api<{ publicKey: string }>("push");
    const reg = await navigator.serviceWorker.ready;
    await (await reg.pushManager.getSubscription())?.unsubscribe();
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
    await api("push", "POST", { sub });
    setOn(true);
  });
  const disable = () => run(async () => {
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (sub) { await api("push", "DELETE", { endpoint: sub.endpoint }); await sub.unsubscribe(); }
    setOn(false);
  });
  const test = () => run(async () => {
    const r = await api<{ sent: number; devices: number }>("push", "PUT");
    toast(r.sent ? `Sent to ${r.sent} device${r.sent > 1 ? "s" : ""}.` : "It could not be sent to any device.");
  });
  const save = (change: Partial<typeof prefs>) => savePrefs({ ...prefs, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, ...change });

  return (
    <section className="card">
      <h2>Reminders</h2>
      <p className="muted">A popup appears at these times if a daily task is still unticked.</p>
      <div className="chips">
        {prefs.times.map((t) => <button key={t} className="chip" aria-label={`Remove ${t}`} onClick={() => save({ times: prefs.times.filter((x) => x !== t) })}>{t} ×</button>)}
        {!prefs.times.length && <span className="muted">No times set, so no reminders are sent.</span>}
      </div>
      <form className="add" onSubmit={async (e) => { e.preventDefault(); if (time && (await save({ times: [...prefs.times, time] }))) setTime(""); }}>
        <input type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Reminder time" />
        <button className="btn" disabled={!time}>Add time</button>
      </form>
      <label className="check">
        <input type="checkbox" checked={prefs.showNames} onChange={(e) => save({ showNames: e.target.checked })} />
        <span>Show task names in the popup<small>Off: it only says how many are left, so nobody near your screen can read them.</small></span>
      </label>
      <h3>This device</h3>
      {!supported ? (
        <p className="muted">This browser cannot show popups. On iPhone, first use Share, then Add to Home Screen, and open the app from there.</p>
      ) : (
        <div className="row">
          {on ? <button className="btn" disabled={busy} onClick={disable}>Turn off</button> : <button className="btn primary" disabled={busy || on === null} onClick={enable}>Turn on notifications</button>}
          {on && <button className="btn" disabled={busy} onClick={test}>Send a test</button>}
        </div>
      )}
    </section>
  );
}

export default function Settings() {
  const { habits } = useStore();
  return (
    <>
      <header className="page-head" style={{ "--title": "linear-gradient(to right, #64748b, #2563eb)" } as CSSProperties}><h1>Settings</h1></header>
      <Notifications />
      {(["daily", "weekly", "monthly"] as Cadence[]).map((c) => (
        <section className="card" key={c}>
          <h2>{c[0].toUpperCase() + c.slice(1)} tasks</h2>
          <ul className="edit">{habits.filter((h) => h.cadence === c).map((h) => <HabitRow key={h.id} habit={h} />)}</ul>
          {!habits.some((h) => h.cadence === c) && <p className="muted">None yet. Use Add task on the {c[0].toUpperCase() + c.slice(1)} page.</p>}
        </section>
      ))}
      <button className="btn quiet" onClick={() => api("login", "DELETE").then(() => (location.href = "/login"), () => {})}>Log out</button>
    </>
  );
}
