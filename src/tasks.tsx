import { useEffect, useRef, useState } from "react";
import { fmt, key, nextPeriod, periodStart, stateOf, streaks, type Cadence, type Habit, type Status } from "../shared/stats";
import { Icon } from "./icons";
import { Badge } from "./look";
import { useStore } from "./store";

const UNIT = { daily: "day", weekly: "week", monthly: "month" };

/** Saves by itself shortly after typing stops, and when you leave the box. */
function NoteField({ value, onSave, label }: { value: string; onSave: (v: string) => void; label: string }) {
  const [text, setText] = useState(value);
  const latest = useRef({ text, value, onSave });
  latest.current = { text, value, onSave };
  const focused = useRef(false);
  const flush = () => {
    const l = latest.current;
    if (l.text.trim() !== l.value) l.onSave(l.text.trim());
  };
  useEffect(() => {
    if (!focused.current) setText(value);
  }, [value]);
  useEffect(() => {
    const t = setTimeout(flush, 900);
    return () => clearTimeout(t);
  }, [text]);
  useEffect(() => flush, []);
  return (
    <textarea
      className="note" rows={2} maxLength={1000} value={text} placeholder={label} aria-label={label}
      onChange={(e) => setText(e.target.value)}
      onFocus={() => (focused.current = true)}
      onBlur={() => { focused.current = false; flush(); }}
    />
  );
}

export function TaskCard({ habit, date }: { habit: Habit; date: string }) {
  const { map, entries, today, mark } = useStore();
  const entry = map.get(key(habit.id, date));
  const state = stateOf(habit, date, map, today);
  const streak = streaks(habit, entries, today).current;
  const set = (s: Status) => {
    const clear = entry?.status === s;
    if (clear && entry.note && !confirm("Clear this mark? Your note will be deleted too.")) return;
    mark(habit, date, clear ? null : s, entry?.note);
  };
  return (
    <article className={`task ${state}`}>
      <div className="task-top">
        <Badge habit={habit} />
        <div>
        <h3>{habit.name}</h3>
        <p>{state === "unticked" ? "Not ticked" : streak > 0 ? `${streak} ${UNIT[habit.cadence]} streak` : "No streak yet"}</p>
        </div>
      </div>
      <div className="task-actions">
        <button className="mark-done" aria-pressed={entry?.status === "done"} onClick={() => set("done")}>
          <Icon name="check" size={16} /> Done
        </button>
        <button className="mark-missed" aria-pressed={entry?.status === "missed"} onClick={() => set("missed")}>
          <Icon name="cross" size={16} /> Missed
        </button>
      </div>
      {entry && (entry.status === "missed" || entry.note) && (
        <NoteField
          key={date} value={entry.note}
          label={entry.status === "missed" ? "Why did you miss it?" : "Note"}
          onSave={(note) => mark(habit, date, entry.status, note)}
        />
      )}
    </article>
  );
}

/** Weekly or monthly tasks for one period, with a box to add more. */
export function PeriodTasks({ cadence, date }: { cadence: Exclude<Cadence, "daily">; date: string }) {
  const { habits, map, today } = useStore();
  const all = habits.filter((h) => h.cadence === cadence);
  const shown = all.filter((h) => stateOf(h, date, map, today) !== "none");
  return (
    <section>
      <h2>{cadence === "weekly" ? "Weekly tasks" : "Monthly tasks"}</h2>
      {shown.length > 0 && <div className="tasks">{shown.map((h) => <TaskCard key={h.id} habit={h} date={date} />)}</div>}
      {shown.length === 0 && (
        <p className="muted">
          {all.length ? `No tasks were set for this ${UNIT[cadence]}.` : `Use Add task at the top to add something you want to do once a ${UNIT[cadence]}.`}
        </p>
      )}
    </section>
  );
}

/** "Add task" button for the top of a page. Opens a small form, set to that page's kind of task. */
export function AddTask({ cadence }: { cadence: Cadence }) {
  const { addHabit, toast } = useStore();
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("");
  const [repeat, setRepeat] = useState(cadence);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button className="btn primary" onClick={() => { setName(""); setRepeat(cadence); ref.current?.showModal(); }}>
        <Icon name="plus" size={16} /> Add task
      </button>
      <dialog ref={ref} onClick={(e) => e.target === ref.current && ref.current.close()} aria-labelledby="add-title">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim() || busy) return;
            setBusy(true);
            if (await addHabit(name, repeat)) {
              ref.current?.close();
              toast(`Added to your ${repeat} tasks.`);
            }
            setBusy(false);
          }}
        >
          <h2 id="add-title">Add task</h2>
          <input value={name} maxLength={60} autoFocus onChange={(e) => setName(e.target.value)} placeholder="Task name" aria-label="Task name" />
          <div className="choice" role="group" aria-label="How often">
            {(["daily", "weekly", "monthly"] as const).map((c) => (
              <button key={c} type="button" aria-pressed={repeat === c} onClick={() => setRepeat(c)}>{c[0].toUpperCase() + c.slice(1)}</button>
            ))}
          </div>
          <div className="dialog-foot">
            <button type="button" className="btn" onClick={() => ref.current?.close()}>Cancel</button>
            <button className="btn primary" disabled={busy || !name.trim()}>Add</button>
          </div>
        </form>
      </dialog>
    </>
  );
}

export function Stepper({ cadence, date, onChange }: { cadence: Cadence; date: string; onChange: (d: string) => void }) {
  const { today } = useStore();
  const now = periodStart(cadence, today);
  return (
    <div className="stepper">
      <button className="icon-btn" aria-label={`Previous ${UNIT[cadence]}`} onClick={() => onChange(nextPeriod(cadence, date, -1))}><Icon name="left" /></button>
      <button className="btn" disabled={date === now} onClick={() => onChange(now)}>{cadence === "daily" ? "Today" : `This ${UNIT[cadence]}`}</button>
      <button className="icon-btn" aria-label={`Next ${UNIT[cadence]}`} disabled={date >= now} onClick={() => onChange(nextPeriod(cadence, date))}><Icon name="right" /></button>
    </div>
  );
}

/** Every reason written between two dates, newest first. */
export function Reasons({ from, to, title = "Your reasons" }: { from: string; to: string; title?: string }) {
  const { entries, habits } = useStore();
  const names = new Map(habits.map((h) => [h.id, h.name]));
  const rows = entries
    .filter((e) => e.status === "missed" && e.note && e.date >= from && e.date <= to)
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <section className="card">
      <h2>{title}</h2>
      {rows.length === 0 && <p className="muted">No reasons written for this period.</p>}
      <ul className="reasons">
        {rows.slice(0, 60).map((e) => (
          <li key={key(e.habit_id, e.date)}>
            <span className="muted">{fmt(e.date, { day: "numeric", month: "short" })}</span>
            <div><b className="with-badge"><Badge small habit={{ name: names.get(e.habit_id) ?? "" }} />{names.get(e.habit_id)}</b><p>{e.note}</p></div>
          </li>
        ))}
      </ul>
    </section>
  );
}
