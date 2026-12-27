import assert from "node:assert/strict";
import { test } from "node:test";
import * as s from "../shared/stats.ts";

const h: s.Habit = { id: 1, name: "Gym", cadence: "daily", start_date: "2026-12-01" };
const e = (date: string, status: s.Status = "done", habit_id = 1): s.Entry => ({ habit_id, date, status, note: "" });

test("dates cross month, year and leap boundaries", () => {
  assert.equal(s.addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(s.weekStart("2026-12-27"), "2026-12-21");
  assert.equal(s.weekStart("2026-12-28"), "2026-12-28");
  assert.equal(s.addMonths("2026-12-15", 1), "2027-01-01");
  assert.equal(s.monthDays("2028-02-01").length, 29);
  assert.equal(s.isDate("2026-02-30"), false);
  assert.equal(s.isDate("2026-02-28"), true);
});
test("cell states: marks win, past blanks are misses, today stays open", () => {
  const m = s.toMap([e("2026-12-02"), e("2026-12-03", "missed"), e("2026-11-30")]);
  const st = (d: string) => s.stateOf(h, d, m, "2026-12-05");
  assert.deepEqual(["2026-11-29", "2026-11-30", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"].map(st),
    ["none", "done", "done", "missed", "unticked", "open", "none"]);
});
test("tally ignores open and unstarted days", () => {
  assert.deepEqual(s.tally(["done", "missed", "unticked", "open", "none"]), { done: 1, missed: 2, total: 3, rate: 33 });
  assert.equal(s.tally(["open"]).rate, null);
});
test("streak survives an open today, breaks on a miss", () => {
  const run = [e("2026-12-02"), e("2026-12-03"), e("2026-12-04")];
  assert.deepEqual(s.streaks(h, run, "2026-12-05"), { current: 3, best: 3 });
  assert.deepEqual(s.streaks(h, [...run, e("2026-12-05", "missed")], "2026-12-05"), { current: 0, best: 3 });
  assert.deepEqual(s.streaks(h, [...run, e("2026-12-05")], "2026-12-05"), { current: 4, best: 4 });
  assert.equal(s.streaks(h, run, "2026-12-07").current, 0);
});
test("weekly tasks are open for the whole week", () => {
  const w: s.Habit = { ...h, cadence: "weekly", start_date: "2026-12-10" };
  assert.equal(s.stateOf(w, "2026-12-07", s.toMap([]), "2026-12-13"), "open");
  assert.equal(s.stateOf(w, "2026-12-07", s.toMap([]), "2026-12-14"), "unticked");
  assert.deepEqual(s.streaks(w, [e("2026-12-07"), e("2026-12-14")], "2026-12-23"), { current: 2, best: 2 });
});
test("reminders use the user's timezone and a 90 minute window", () => {
  assert.deepEqual(s.clockIn("Asia/Kolkata", new Date("2026-12-28T19:00:00Z")), { date: "2026-12-29", time: "00:30" });
  assert.deepEqual(s.dueTimes(["13:00", "18:00", "21:30"], "18:45"), ["18:00"]);
  assert.deepEqual(s.dueTimes(["18:00"], "17:59"), []);
});
test("11 PM India reminder is due whenever the scheduler starts, up to 15 minutes late", () => {
  for (const utc of ["17:30:00", "17:37:00", "17:45:59"]) {
    const c = s.clockIn("Asia/Kolkata", new Date(`2026-12-28T${utc}Z`));
    assert.equal(c.date, "2026-12-28");
    assert.deepEqual(s.dueTimes(["23:00"], c.time), ["23:00"]);
  }
});
