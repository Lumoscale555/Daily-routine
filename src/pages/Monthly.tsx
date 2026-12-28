import type { CSSProperties } from "react";
import { useState } from "react";
import { Bars, ChartCard, Columns, Trend } from "../charts";
import { GeminiReport } from "../report";
import { useStore } from "../store";
import { lastPeriods, PeriodTiles, useSummary } from "../summary";
import { AddTask, PeriodTasks, Reasons, Stepper } from "../tasks";
import { addMonths, fmt, monthDays, monthStart } from "../../shared/stats";

export default function Monthly() {
  const { today } = useStore();
  const [picked, setPicked] = useState<string | null>(null);
  const month = picked ?? monthStart(today);
  const days = monthDays(month);
  const s = useSummary(days);
  const trend = lastPeriods("monthly", month, 6).map((m) => ({ ...s.tallyDays(monthDays(m)), label: fmt(m, { month: "short" }), title: fmt(m, { month: "long", year: "numeric" }) }));
  return (
    <>
      <header className="page-head" style={{ "--title": "linear-gradient(to right, #ec4899, #8b5cf6)" } as CSSProperties}>
        <div><h1>Monthly</h1><p className="muted">{fmt(month, { month: "long", year: "numeric" })}</p></div>
        <div className="head-actions">
          <Stepper cadence="monthly" date={month} onChange={(d) => setPicked(d === monthStart(today) ? null : d)} />
          <AddTask cadence="monthly" />
        </div>
      </header>
      <PeriodTiles total={s.total} before={s.tallyDays(monthDays(addMonths(month, -1)))} byHabit={s.byHabit} unit="month" />
      <GeminiReport period="month" start={month} />
      <PeriodTasks cadence="monthly" date={month} />
      <ChartCard title="Every day this month" sub="Tasks done and missed each day" rows={s.byDay} first="Day" legend><Columns rows={s.byDay} every={5} /></ChartCard>
      <div className="two">
        <ChartCard title="By task" sub="How often each task was done" rows={s.byHabit} first="Task"><Bars rows={s.byHabit} /></ChartCard>
        <ChartCard title="By weekday" sub="Which weekdays go well or badly" rows={s.byWeekday} first="Weekday" legend><Columns rows={s.byWeekday} /></ChartCard>
        <ChartCard title="Last 6 months" sub="Share of tasks done each month" rows={trend} first="Month"><Trend rows={trend} /></ChartCard>
        <Reasons from={days[0]} to={days[days.length - 1]} />
      </div>
    </>
  );
}
