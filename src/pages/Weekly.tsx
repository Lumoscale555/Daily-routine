import type { CSSProperties } from "react";
import { useState } from "react";
import { Bars, ChartCard, Columns, Trend } from "../charts";
import { GeminiReport } from "../report";
import { Sheet } from "../sheet";
import { useStore } from "../store";
import { lastPeriods, PeriodTiles, useSummary } from "../summary";
import { AddTask, PeriodTasks, Reasons, Stepper } from "../tasks";
import { addDays, fmt, weekDays, weekStart } from "../../shared/stats";

export default function Weekly() {
  const { today } = useStore();
  const [picked, setPicked] = useState<string | null>(null);
  const week = picked ?? weekStart(today);
  const days = weekDays(week);
  const s = useSummary(days);
  const short = { day: "numeric", month: "short" } as const;
  const trend = lastPeriods("weekly", week, 8).map((w) => ({ ...s.tallyDays(weekDays(w)), label: fmt(w, short), title: `Week of ${fmt(w, short)}` }));
  return (
    <>
      <header className="page-head" style={{ "--title": "linear-gradient(to right, #8b5cf6, #2563eb)" } as CSSProperties}>
        <div><h1>Weekly</h1><p className="muted">{fmt(days[0], short)} to {fmt(days[6], { ...short, year: "numeric" })}</p></div>
        <div className="head-actions">
          <Stepper cadence="weekly" date={week} onChange={(d) => setPicked(d === weekStart(today) ? null : d)} />
          <AddTask cadence="weekly" />
        </div>
      </header>
      <PeriodTiles total={s.total} before={s.tallyDays(weekDays(addDays(week, -7)))} byHabit={s.byHabit} unit="week" />
      <GeminiReport period="week" start={week} />
      <PeriodTasks cadence="weekly" date={week} />
      <section className="card"><h2>Daily tasks</h2><Sheet days={days} /></section>
      <div className="two">
        <ChartCard title="Day by day" sub="Tasks done and missed each day" rows={s.byDay} first="Day" legend><Columns rows={s.byDay} /></ChartCard>
        <ChartCard title="By task" sub="How often each task was done" rows={s.byHabit} first="Task"><Bars rows={s.byHabit} /></ChartCard>
        <ChartCard title="Last 8 weeks" sub="Share of tasks done, by week start" rows={trend} first="Week"><Trend rows={trend} /></ChartCard>
        <Reasons from={days[0]} to={days[6]} />
      </div>
    </>
  );
}
