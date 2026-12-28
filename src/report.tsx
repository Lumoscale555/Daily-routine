import { useState } from "react";
import type { Period } from "../server/gemini";
import { useStore } from "./store";

const List = ({ title, items, tone }: { title: string; items: string[]; tone: string }) => (
  <div className={`insight ${tone}`}><h3>{title}</h3><ul>{items.map((t, i) => <li key={i}>{t}</li>)}</ul></div>
);
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const RESULT = { yes: "Done", partly: "Partly", no: "Not done", unclear: "Can't tell" };
const NAMES = { all: "Gemini insights", week: "Gemini weekly report", month: "Gemini monthly report" };

/** Gemini's report on one week, one month or all data. */
export function GeminiReport({ period, start = "" }: { period: Period; start?: string }) {
  const { insights, analyse } = useStore();
  const [busy, setBusy] = useState(false);
  const [id, setId] = useState<number | null>(null);
  const saved = insights.filter((i) => i.kind === `routine:${period}:${start}`);
  const shown = saved.find((i) => i.id === id) ?? saved[0];
  const c = shown?.content;
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>{NAMES[period]}</h2>
          <p className="muted">{shown ? `Written ${when(shown.created_at)}` : "Reads your ticks and reasons, then tells you what went well, what went badly and what to change."}</p>
        </div>
        <button className="btn primary" disabled={busy} onClick={async () => { setBusy(true); if (await analyse(period, start)) setId(null); setBusy(false); }}>
          {busy ? "Writing…" : c ? "Write again" : period === "all" ? "Analyse my data" : "Write report"}
        </button>
      </div>
      {c && (
        <>
          <p className="lead">{c.summary}</p>
          <div className="insights">
            {!!c.last_advice?.length && (
              <div className="insight advice"><h3>Did you follow the last advice?</h3><ul>{c.last_advice.map((a, i) => <li key={i}><b className={`result ${a.result}`}>{RESULT[a.result]}</b><span>{a.advice}<small>{a.why}</small></span></li>)}</ul></div>
            )}
            <List title="What went well" items={c.good} tone="good" />
            <List title="What went badly" items={c.bad} tone="bad" />
            <div className="insight warn"><h3>Missed most: {c.most_missed.habit}</h3><p>{c.most_missed.why}</p></div>
            <List title="Patterns" items={c.patterns} tone="violet" />
            <List title={period === "month" ? "Next month" : "Next 7 days"} items={c.next_steps} tone="info" />
          </div>
        </>
      )}
      {saved.length > 1 && (
        <label className="past">Earlier reports{" "}
          <select value={shown.id} onChange={(e) => setId(Number(e.target.value))}>
            {saved.map((i) => <option key={i.id} value={i.id}>{when(i.created_at)}</option>)}
          </select>
        </label>
      )}
    </section>
  );
}
