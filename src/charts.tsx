import { useState, type ReactNode } from "react";
import type { Tally } from "../shared/stats";
import { Badge } from "./look";

export type Row = Tally & { label: string; title: string; id?: number };
const pct = (r: number | null) => (r === null ? "–" : `${r}%`);

/** Card with a Chart / Table switch, so every number can also be read as text. */
export function ChartCard({ title, sub, rows, first, legend, children }: { title: string; sub: string; rows: Row[]; first: string; legend?: boolean; children: ReactNode }) {
  const [table, setTable] = useState(false);
  const empty = rows.every((r) => !r.total);
  return (
    <section className="card">
      <div className="card-head">
        <div><h2>{title}</h2><p className="muted">{sub}</p></div>
        {!empty && <button className="link" onClick={() => setTable(!table)}>{table ? "Chart" : "Table"}</button>}
      </div>
      {empty ? (
        <p className="muted empty">Nothing to show yet. It fills in as you tick your tasks.</p>
      ) : table ? (
        <div className="table-box">
          <table className="data">
            <thead><tr><th>{first}</th><th>Done</th><th>Missed</th><th>Rate</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.title}><td>{r.title}</td><td>{r.done}</td><td>{r.missed}</td><td>{pct(r.rate)}</td></tr>)}</tbody>
          </table>
        </div>
      ) : (
        <>
          {children}
          {legend && <div className="legend"><span><i className="key good" /> Done</span><span><i className="key bad" /> Missed</span></div>}
        </>
      )}
    </section>
  );
}

const Tip = ({ r, i, n }: { r: Row; i: number; n: number }) => (
  <span className={"tip" + (i < n * 0.2 ? " start" : i >= n * 0.8 ? " stop" : "")}>
    <b>{r.title}</b>{r.total ? `${r.done} done, ${r.missed} missed (${pct(r.rate)})` : "No data"}
  </span>
);

/** Done stacked under missed, one column per day or period. */
export function Columns({ rows, every = 1 }: { rows: Row[]; every?: number }) {
  const max = Math.max(1, ...rows.map((r) => r.total));
  const mid = max % 2 === 0 ? max / 2 : null;
  return (
    <div className="plot">
      <div className="y"><span style={{ bottom: "100%" }}>{max}</span>{mid && <span style={{ bottom: "50%" }}>{mid}</span>}<span style={{ bottom: 0 }}>0</span></div>
      <div className="cols">
        <i className="grid" style={{ bottom: "100%" }} />{mid && <i className="grid" style={{ bottom: "50%" }} />}
        {rows.map((r, i) => (
          <div className="col" key={r.title} tabIndex={0} role="img" aria-label={`${r.title}: ${r.done} done, ${r.missed} missed`}>
            <div className="stack">
              {r.missed > 0 && <i className="bad" style={{ height: `${(r.missed / max) * 100}%` }} />}
              {r.done > 0 && <i className={r.missed ? "good flat" : "good"} style={{ height: `${(r.done / max) * 100}%` }} />}
            </div>
            <span className="x">{i % every === 0 ? r.label : ""}</span>
            <Tip r={r} i={i} n={rows.length} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** One bar per task. `show` picks the measure: percent done, or number missed. */
export function Bars({ rows, show = "rate" }: { rows: Row[]; show?: "rate" | "missed" }) {
  const max = show === "rate" ? 100 : Math.max(1, ...rows.map((r) => r.missed));
  return (
    <div className="bars">
      {rows.map((r) => {
        const v = show === "rate" ? r.rate : r.missed;
        return (
          <div className="bar" key={r.title} tabIndex={0} role="img" aria-label={`${r.title}: ${r.done} done, ${r.missed} missed`}>
            <span className="bar-name with-badge">{r.id && <Badge small habit={{ name: r.title }} />}{r.title}</span>
            <span className="track">
              <i className={show === "missed" ? "bad" : "good"} style={{ width: `${((v ?? 0) / max) * 100}%` }} />
              <b>{show === "rate" ? pct(v) : v}</b>
            </span>
            <Tip r={r} i={1} n={2} />
          </div>
        );
      })}
    </div>
  );
}

/** Percent done over time. Periods without data leave a gap. */
export function Trend({ rows }: { rows: Row[] }) {
  const n = rows.length;
  const x = (i: number) => ((i + 0.5) / n) * 100;
  let path = "";
  rows.forEach((r, i) => {
    if (r.rate !== null) path += `${i && rows[i - 1].rate !== null ? "L" : "M"}${x(i)} ${100 - r.rate}`;
  });
  const last = rows.findLastIndex((r) => r.rate !== null);
  return (
    <div className="plot">
      <div className="y"><span style={{ bottom: "100%" }}>100%</span><span style={{ bottom: "50%" }}>50%</span><span style={{ bottom: 0 }}>0%</span></div>
      <div className="cols">
        <i className="grid" style={{ bottom: "100%" }} /><i className="grid" style={{ bottom: "50%" }} />
        <svg className="line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={path} /></svg>
        {rows.map((r, i) => (
          <div className="col" key={r.title} tabIndex={0} role="img" aria-label={`${r.title}: ${pct(r.rate)} done`}>
            {r.rate !== null && <i className="pt" style={{ bottom: `${r.rate}%` }}>{i === last && <b className={r.rate > 85 ? "under" : ""}>{r.rate}%</b>}</i>}
            <span className="x">{r.label}</span>
            <Tip r={r} i={i} n={n} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function Tile({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "good" | "bad" | "warn" | "info" }) {
  return (
    <div className={`tile ${tone ?? ""}`}>
      <p>{label}</p>
      <strong>{value}</strong>
      {sub && <span>{sub}</span>}
    </div>
  );
}
