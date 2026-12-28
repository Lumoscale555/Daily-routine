import type { CSSProperties } from "react";
import { useState } from "react";
import { Sheet } from "../sheet";
import { useStore } from "../store";
import { AddTask, Stepper, TaskCard } from "../tasks";
import { fmt, monthDays, monthStart, tallyFor } from "../../shared/stats";

export default function Daily() {
  const { habits, map, today } = useStore();
  const [picked, setPicked] = useState<string | null>(null);
  const [pickedMonth, setPickedMonth] = useState<string | null>(null);
  const date = picked ?? today;
  const month = pickedMonth ?? monthStart(today);
  const daily = habits.filter((h) => h.cadence === "daily");
  const done = tallyFor(daily, [date], map, today).done;
  return (
    <>
      <header className="page-head" style={{ "--title": "linear-gradient(to right, #0ea5e9, #2563eb)" } as CSSProperties}>
        <div>
          <h1>{date === today ? "Today" : fmt(date, { weekday: "long" })}</h1>
          <p className="muted">{fmt(date, { weekday: "long", day: "numeric", month: "long" })} · {done} of {daily.length} done</p>
        </div>
        <div className="head-actions">
          <Stepper cadence="daily" date={date} onChange={(d) => setPicked(d === today ? null : d)} />
          <AddTask cadence="daily" />
        </div>
      </header>
      <div className="progress" role="progressbar" aria-label="Tasks done" aria-valuenow={done} aria-valuemin={0} aria-valuemax={daily.length}>
        {daily.map((h, i) => <i key={h.id} className={i < done ? "on" : ""} />)}
      </div>
      <div className="tasks">{daily.map((h) => <TaskCard key={h.id} habit={h} date={date} />)}</div>
      <section className="card">
        <div className="card-head">
          <div><h2>{fmt(month, { month: "long", year: "numeric" })}</h2><p className="muted">Click any day to mark it or add a note.</p></div>
          <Stepper cadence="monthly" date={month} onChange={(d) => setPickedMonth(d === monthStart(today) ? null : d)} />
        </div>
        <Sheet days={monthDays(month)} />
      </section>
    </>
  );
}
