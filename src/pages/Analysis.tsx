import { useState } from "react";
import { Bars, ChartCard, Columns, Tile } from "../charts";
import { useStore } from "../store";
import { useSummary } from "../summary";
import { Reasons } from "../tasks";
import { firstDate, fmt, range, streaks } from "../../shared/stats";

const List = ({ title, items, tone }: { title: string; items: string[]; tone?: string }) => (
  <div className={`insight ${tone ?? ""}`}><h3>{title}</h3><ul>{items.map((t, i) => <li key={i}>{t}</li>)}</ul></div>
);

export default function Analysis() {
  const { habits, entries, today, insights, analyse } = useStore();
  const [busy, setBusy] = useState(false);
  const [id, setId] = useState<number | null>(null);
  const daily = habits.filter((h) => h.cadence === "daily");
  const from = firstDate(habits, entries, today);
  const s = useSummary(range(from, today));
  const ranked = [...s.byHabit].sort((a, b) => b.missed - a.missed);
  const best = daily.map((h) => ({ name: h.name, n: streaks(h, entries, today).best })).sort((a, b) => b.n - a.n)[0];
  const worstDay = [...s.byWeekday].filter((d) => d.missed).sort((a, b) => a.rate! - b.rate!)[0];
  const shown = insights.find((i) => i.id === id) ?? insights[0];
  const c = shown?.content;
  return (
    <>
      <header className="page-head">
        <div><h1>Analysis</h1><p className="muted">All your data since {fmt(from, { day: "numeric", month: "long", year: "numeric" })}</p></div>
      </header>
      <div className="tiles">
        <Tile label="Completed" value={s.total.rate === null ? "–" : `${s.total.rate}%`} sub={`${s.total.done} of ${s.total.total}`} tone="info" />
        <Tile label="Best streak" value={best?.n ? `${best.n} days` : "–"} sub={best?.n ? best.name : undefined} tone={best?.n ? "good" : undefined} />
        <Tile label="Missed most" value={ranked[0]?.missed ? ranked[0].title : "–"} sub={ranked[0]?.missed ? `${ranked[0].missed} ${ranked[0].missed === 1 ? "time" : "times"}` : undefined} tone={ranked[0]?.missed ? "bad" : undefined} />
        <Tile label="Hardest weekday" value={worstDay?.title ?? "–"} sub={worstDay ? `${worstDay.rate}% done` : undefined} tone={worstDay ? "warn" : undefined} />
      </div>
      <section className="card">
        <div className="card-head">
          <div>
            <h2>Gemini insights</h2>
            <p className="muted">{shown ? `Written ${new Date(shown.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : "Reads all your ticks and reasons, then tells you what went well, what went badly and what to change."}</p>
          </div>
          <button className="btn primary" disabled={busy} onClick={async () => { setBusy(true); if (await analyse()) setId(null); setBusy(false); }}>
            {busy ? "Analysing…" : c ? "Analyse again" : "Analyse my data"}
          </button>
        </div>
        {c && (
          <>
            <p className="lead">{c.summary}</p>
            <div className="insights">
              <List title="What went well" items={c.good} tone="good" />
              <List title="What went badly" items={c.bad} tone="bad" />
              <div className="insight warn"><h3>Missed most: {c.most_missed.habit}</h3><p>{c.most_missed.why}</p></div>
              <List title="Patterns" items={c.patterns} tone="violet" />
              <List title="Next 7 days" items={c.next_steps} tone="info" />
            </div>
          </>
        )}
        {insights.length > 1 && (
          <label className="past">Earlier insights{" "}
            <select value={shown.id} onChange={(e) => setId(Number(e.target.value))}>
              {insights.map((i) => <option key={i.id} value={i.id}>{new Date(i.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</option>)}
            </select>
          </label>
        )}
      </section>
      <div className="two">
        <ChartCard title="What you miss most" sub="Times missed, highest first" rows={ranked} first="Task"><Bars rows={ranked} show="missed" /></ChartCard>
        <ChartCard title="By weekday" sub="All tasks done and missed" rows={s.byWeekday} first="Weekday" legend><Columns rows={s.byWeekday} /></ChartCard>
      </div>
      <Reasons from={from} to={today} title="All your reasons" />
    </>
  );
}
