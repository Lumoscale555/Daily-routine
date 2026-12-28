import type { CSSProperties } from "react";
import { Bars, ChartCard, Columns, Tile } from "../charts";
import { GeminiReport } from "../report";
import { useStore } from "../store";
import { useSummary } from "../summary";
import { Reasons } from "../tasks";
import { firstDate, fmt, range, streaks } from "../../shared/stats";

export default function Analysis() {
  const { habits, entries, today } = useStore();
  const daily = habits.filter((h) => h.cadence === "daily");
  const from = firstDate(habits, entries, today);
  const s = useSummary(range(from, today));
  const ranked = [...s.byHabit].sort((a, b) => b.missed - a.missed);
  const best = daily.map((h) => ({ name: h.name, n: streaks(h, entries, today).best })).sort((a, b) => b.n - a.n)[0];
  const worstDay = [...s.byWeekday].filter((d) => d.missed).sort((a, b) => a.rate! - b.rate!)[0];
  return (
    <>
      <header className="page-head" style={{ "--title": "linear-gradient(to right, #d97706, #ec4899)" } as CSSProperties}>
        <div><h1>Analysis</h1><p className="muted">All your data since {fmt(from, { day: "numeric", month: "long", year: "numeric" })}</p></div>
      </header>
      <div className="tiles">
        <Tile label="Completed" value={s.total.rate === null ? "–" : `${s.total.rate}%`} sub={`${s.total.done} of ${s.total.total}`} tone="info" />
        <Tile label="Best streak" value={best?.n ? `${best.n} days` : "–"} sub={best?.n ? best.name : undefined} tone={best?.n ? "good" : undefined} />
        <Tile label="Missed most" value={ranked[0]?.missed ? ranked[0].title : "–"} sub={ranked[0]?.missed ? `${ranked[0].missed} ${ranked[0].missed === 1 ? "time" : "times"}` : undefined} tone={ranked[0]?.missed ? "bad" : undefined} />
        <Tile label="Hardest weekday" value={worstDay?.title ?? "–"} sub={worstDay ? `${worstDay.rate}% done` : undefined} tone={worstDay ? "warn" : undefined} />
      </div>
      <GeminiReport period="all" />
      <div className="two">
        <ChartCard title="What you miss most" sub="Times missed, highest first" rows={ranked} first="Task"><Bars rows={ranked} show="missed" /></ChartCard>
        <ChartCard title="By weekday" sub="All tasks done and missed" rows={s.byWeekday} first="Weekday" legend><Columns rows={s.byWeekday} /></ChartCard>
      </div>
      <Reasons from={from} to={today} title="All your reasons" />
    </>
  );
}
