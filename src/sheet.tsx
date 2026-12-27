import { useEffect, useRef, useState } from "react";
import { fmt, key, stateOf, tallyFor, weekday, type CellState, type Habit, type Status } from "../shared/stats";
import { Icon } from "./icons";
import { Badge } from "./look";
import { useStore } from "./store";

const LABEL: Record<CellState, string> = { done: "done", missed: "missed", unticked: "not ticked", open: "not marked yet", none: "no mark" };
const CellMark = ({ s }: { s: CellState }) =>
  s === "done" ? <Icon name="check" size={15} /> : s === "missed" ? <Icon name="cross" size={15} /> : s === "unticked" ? <Icon name="dash" size={12} /> : null;

/** Grid of daily tasks by day. Click any cell to mark it or write a note. */
export function Sheet({ days }: { days: string[] }) {
  const { habits, map, today } = useStore();
  const [cell, setCell] = useState<{ habit: Habit; date: string } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const daily = habits.filter((h) => h.cadence === "daily");
  const wide = days.length > 7;

  useEffect(() => {
    const el = box.current;
    const col = el?.querySelector<HTMLElement>("th.now");
    if (el && col) el.scrollLeft = col.offsetLeft - el.clientWidth + 90;
  }, [days[0]]);

  return (
    <>
      <div className="sheet-box" ref={box}>
        <table className={wide ? "sheet" : "sheet week"}>
          <thead>
            <tr>
              <th scope="col">Task</th>
              {days.map((d) => (
                <th key={d} scope="col" className={d === today ? "now" : weekday(d) > 4 ? "end" : ""}>
                  <span>{fmt(d, { weekday: wide ? "narrow" : "short" })}</span>
                  {Number(d.slice(8))}
                </th>
              ))}
              <th scope="col">Done</th>
            </tr>
          </thead>
          <tbody>
            {daily.map((h) => (
              <tr key={h.id}>
                <th scope="row"><span className="with-badge"><Badge small habit={h} />{h.name}</span></th>
                {days.map((d) => {
                  const s = stateOf(h, d, map, today);
                  const note = map.get(key(h.id, d))?.note;
                  return (
                    <td key={d}>
                      <button
                        className={`cell ${s}`} disabled={d > today} title={note || undefined}
                        aria-label={`${h.name}, ${fmt(d, { day: "numeric", month: "long" })}: ${LABEL[s]}${note ? ", has a note" : ""}`}
                        onClick={() => setCell({ habit: h, date: d })}
                      >
                        <CellMark s={s} />
                        {note && <i className="has-note" />}
                      </button>
                    </td>
                  );
                })}
                <td className="num">{tallyFor([h], days, map, today).rate ?? "–"}{tallyFor([h], days, map, today).rate !== null && "%"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="legend">
        <span><i className="cell done"><CellMark s="done" /></i> Done</span>
        <span><i className="cell missed"><CellMark s="missed" /></i> Missed</span>
        <span><i className="cell unticked"><CellMark s="unticked" /></i> Not ticked (counts as missed)</span>
        <span><i className="dot-note" /> Has a note</span>
      </div>
      {cell && <CellDialog {...cell} onClose={() => setCell(null)} />}
    </>
  );
}

function CellDialog({ habit, date, onClose }: { habit: Habit; date: string; onClose: () => void }) {
  const { map, mark } = useStore();
  const entry = map.get(key(habit.id, date));
  const [status, setStatus] = useState<Status | null>(entry?.status ?? null);
  const [note, setNote] = useState(entry?.note ?? "");
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()} aria-labelledby="cell-title">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          mark(habit, date, status, note.trim());
          ref.current?.close();
        }}
      >
        <h2 id="cell-title" className="with-badge"><Badge small habit={habit} />{habit.name}</h2>
        <p className="muted">{fmt(date, { weekday: "long", day: "numeric", month: "long" })}</p>
        <div className="task-actions">
          <button type="button" className="mark-done" aria-pressed={status === "done"} onClick={() => setStatus("done")}><Icon name="check" size={16} /> Done</button>
          <button type="button" className="mark-missed" aria-pressed={status === "missed"} onClick={() => setStatus("missed")}><Icon name="cross" size={16} /> Missed</button>
        </div>
        {status && (
          <textarea className="note" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)}
            placeholder={status === "missed" ? "Why did you miss it?" : "Note (optional)"} aria-label="Note" />
        )}
        <div className="dialog-foot">
          {entry && <button type="button" className="btn quiet" onClick={() => { mark(habit, date, null); ref.current?.close(); }}>Clear mark</button>}
          <button type="button" className="btn" onClick={() => ref.current?.close()}>Cancel</button>
          <button className="btn primary" disabled={!status}>Save</button>
        </div>
      </form>
    </dialog>
  );
}
