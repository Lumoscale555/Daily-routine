import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { AppLayout } from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';
import { focusDay, useData } from '@/lib/data';
import { cn } from '@/lib/utils';
import type { Insight, Period } from '../../../server/gemini';
import { byTimeOfDay, duration, firstFocusDay, summarize, written } from '../../../shared/focus';
import { addDays, addMonths, fmt, monthDays, monthStart, range, weekDays, weekStart } from '../../../shared/stats';

interface Report { id: number; created_at: string; kind: string; content: Insight }
interface Bar { key: string; label: string; title: string; minutes: number }

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch('/api/' + path, { cache: 'no-store', ...init });
  } catch {
    throw new Error('No connection. Check your internet and try again.');
  }
  if (res.status === 401) location.href = '/login';
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || 'Something went wrong.');
  return json;
}
const day = { day: 'numeric', month: 'short' } as const;
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { ...day, hour: '2-digit', minute: '2-digit' });

const Tile = ({ label, value, sub }: { label: string; value: string; sub?: string }) => (
  <div className="rounded-2xl border border-border bg-card p-4 min-w-0">
    <p className="text-sm text-muted-foreground">{label}</p>
    <p className="text-2xl font-bold tracking-tight break-words">{value}</p>
    {sub && <p className="text-sm text-muted-foreground">{sub}</p>}
  </div>
);

function Columns({ rows }: { rows: Bar[] }) {
  const top = Math.max(60, ...rows.map((r) => r.minutes));
  const step = [30, 60, 120, 180, 240, 360, 600, 1200, 2400, 4800].find((s) => top / s <= 4) ?? Math.ceil(top / 4);
  const max = Math.ceil(top / step) * step;
  const every = Math.ceil(rows.length / 8);
  return (
    <div className="pl-12 pb-7 pt-6">
      <div className="relative h-48 flex border-b border-muted-foreground/40">
        {range0(max / step).map((i) => (
          <div key={i} className={cn('absolute inset-x-0', i && 'border-t border-border')} style={{ bottom: `${(i * step * 100) / max}%` }}>
            <span className="absolute right-full mr-2 -translate-y-1/2 text-xs text-muted-foreground whitespace-nowrap">{i ? duration(i * step) : '0'}</span>
          </div>
        ))}
        {rows.map((r, i) => (
          <div key={r.key} tabIndex={0} aria-label={`${r.title}: ${duration(r.minutes)}`} className="group relative flex-1 min-w-0 flex justify-center items-end hover:bg-muted-foreground/10 focus-visible:outline-none focus-visible:bg-muted-foreground/10">
            <div className="w-[70%] max-w-6 rounded-t bg-blue-600 dark:bg-[#5b8def]" style={{ height: `${(r.minutes * 100) / max}%` }} />
            {i % every === 0 && <span className="absolute top-full mt-1.5 text-xs text-muted-foreground whitespace-nowrap">{r.label}</span>}
            <div className={cn('hidden group-hover:block group-focus-visible:block absolute bottom-full mb-1 z-10 rounded-lg bg-foreground text-background px-2.5 py-1.5 text-xs whitespace-nowrap pointer-events-none',
              i < rows.length / 4 ? 'left-0' : i >= (rows.length * 3) / 4 ? 'right-0' : '')}><b>{duration(r.minutes)}</b><br />{r.title}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
const range0 = (n: number) => Array.from({ length: Math.round(n) + 1 }, (_, i) => i);

const TONES = {
  good: 'bg-green-500/10 border-green-500/30', bad: 'bg-red-500/10 border-red-500/30', warn: 'bg-amber-400/15 border-amber-500/40',
  violet: 'bg-violet-500/10 border-violet-500/30', info: 'bg-blue-500/10 border-blue-500/30',
};
const Box = ({ title, tone, items, className }: { title: string; tone: keyof typeof TONES; items: string[]; className?: string }) => (
  <div className={cn('rounded-xl border p-4', TONES[tone], className)}>
    <h3 className="font-semibold mb-2">{title}</h3>
    <ul className={cn('space-y-1.5', items.length > 1 && 'list-disc pl-4')}>{items.map((t, i) => <li key={i}>{t}</li>)}</ul>
  </div>
);

const RESULTS = {
  yes: ['Done', 'bg-green-500/15 text-green-800 dark:text-green-300'], partly: ['Partly', 'bg-amber-400/25'],
  no: ['Not done', 'bg-red-500/15 text-red-800 dark:text-red-300'], unclear: ["Can't tell", 'bg-muted'],
} as const;

export default function Reports() {
  const docs = useData().docs!;
  const today = focusDay();
  const [period, setPeriod] = useState<Period>('week');
  const [picked, setPicked] = useState<string | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [chosen, setChosen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const fail = (e: Error) => { toast({ title: e.message, variant: 'destructive' }); };
  useEffect(() => void call<Report[]>('reports').then(setReports, fail), []);

  const now = period === 'week' ? weekStart(today) : monthStart(today);
  const start = period === 'all' ? '' : picked ?? now;
  const move = (n: number) => {
    const next = period === 'week' ? addDays(start, 7 * n) : addMonths(start, n);
    setPicked(next === now ? null : next);
    setChosen(null);
  };
  const first = firstFocusDay(docs, today);
  const days = period === 'week' ? weekDays(start) : period === 'month' ? monthDays(start) : range(first, today);
  const s = summarize(docs, days);
  const back = period === 'week' ? weekDays(addDays(start, -7)) : period === 'month' ? monthDays(addMonths(start, -1)) : [];
  const before = summarize(docs, back).minutes;
  const best = [...s.byDay].sort((a, b) => b.minutes - a.minutes)[0];
  const worked = s.byTask.filter((t) => t.minutes || t.days_done);
  const most = Math.max(1, ...worked.map((t) => t.minutes));

  const parts = byTimeOfDay(docs, days);
  const partMost = Math.max(1, ...parts.map((p) => p.minutes));

  const notes = written(docs, days).filter((n) => n.notes.length || n.review?.improvement).reverse();

  const months = new Map<string, number>();
  s.byDay.forEach((d) => months.set(monthStart(d.date), (months.get(monthStart(d.date)) ?? 0) + d.minutes));
  const byMonth = period === 'all' && days.length > 62;
  const bars: Bar[] = byMonth
    ? [...months].map(([m, minutes]) => ({ key: m, minutes, label: fmt(m, { month: 'short' }), title: fmt(m, { month: 'long', year: 'numeric' }) }))
    : s.byDay.map((d) => ({ key: d.date, minutes: d.minutes, title: fmt(d.date, { weekday: 'short', ...day }), label: period === 'week' ? fmt(d.date, { weekday: 'short' }) : period === 'month' ? String(+d.date.slice(8)) : fmt(d.date, day) }));

  const saved = reports.filter((r) => r.kind === `focus:${period}:${start}`);
  const shown = saved.find((r) => r.id === chosen) ?? saved[0];
  const c = shown?.content;
  const write = async () => {
    setBusy(true);
    try {
      const r = await call<Report>('insights', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ app: 'focus', period, start, today }),
      });
      setReports((old) => [r, ...old]);
      setChosen(null);
    } catch (e) {
      fail(e as Error);
    }
    setBusy(false);
  };
  const diff = s.minutes - before;
  const span = period === 'week' ? `${fmt(days[0], day)} to ${fmt(days[6], { ...day, year: 'numeric' })}` : period === 'month' ? fmt(start, { month: 'long', year: 'numeric' }) : `Since ${fmt(first, { ...day, year: 'numeric' })}`;

  return (
    <AppLayout>
      <div className="container max-w-5xl mx-auto p-4 md:p-8 space-y-6 animate-fade-in pb-24">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-3xl font-bold tracking-tight w-fit bg-clip-text text-transparent bg-gradient-to-r from-amber-600 to-pink-500">Reports</h1>
            <p className="text-muted-foreground font-medium">{span}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {period !== 'all' && <>
              <Button variant="outline" size="icon" aria-label={`Previous ${period}`} onClick={() => move(-1)}><ChevronLeft className="w-5 h-5" /></Button>
              <Button variant="outline" size="icon" aria-label={`Next ${period}`} disabled={start >= now} onClick={() => move(1)}><ChevronRight className="w-5 h-5" /></Button>
            </>}
            <div className="flex rounded-xl border border-border bg-card p-1" role="group" aria-label="Period">
              {([['week', 'Week'], ['month', 'Month'], ['all', 'All']] as const).map(([p, label]) => (
                <Button key={p} size="sm" variant={p === period ? 'default' : 'ghost'} aria-pressed={p === period} onClick={() => { setPeriod(p); setPicked(null); setChosen(null); }}>{label}</Button>
              ))}
            </div>
          </div>
        </header>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Tile label="Focus time" value={duration(s.minutes)} sub={back.length ? (before ? `${diff < 0 ? '−' : '+'}${duration(Math.abs(diff))} against last ${period}` : `No data last ${period}`) : undefined} />
          <Tile label="Tasks done" value={String(s.done)} />
          <Tile label="Timers" value={String(s.timers)} sub={s.timers ? `${duration(Math.round(s.minutes / s.timers))} each on average` : undefined} />
          <Tile label="Best day" value={best?.minutes ? fmt(best.date, { weekday: 'long' }) : '–'} sub={best?.minutes ? `${duration(best.minutes)} on ${fmt(best.date, day)}` : undefined} />
        </div>

        <Card>
          <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0">
            <div className="space-y-1.5">
              <CardTitle className="flex items-center gap-2 text-xl"><Sparkles className="w-5 h-5 text-violet-500" />Gemini {period === 'week' ? 'weekly report' : period === 'month' ? 'monthly report' : 'full report'}</CardTitle>
              <CardDescription>{shown ? `Written ${when(shown.created_at)}` : 'Reads your timers, tasks, goals, notes and daily reviews.'}</CardDescription>
            </div>
            <Button onClick={write} disabled={busy}>{busy ? 'Writing…' : c ? 'Write again' : 'Write report'}</Button>
          </CardHeader>
          {c && (
            <CardContent className="space-y-4">
              <p className="text-lg max-w-[70ch]">{c.summary}</p>
              {!!c.last_advice?.length && (
                <div className="rounded-xl border border-border p-4">
                  <h3 className="font-semibold mb-2">Did you follow the last advice?</h3>
                  <ul className="space-y-3">
                    {c.last_advice.map((a, i) => (
                      <li key={i} className="flex gap-3">
                        <span className={cn('shrink-0 self-start w-20 text-center rounded-full py-0.5 text-sm font-semibold', RESULTS[a.result][1])}>{RESULTS[a.result][0]}</span>
                        <span className="min-w-0">{a.advice}<span className="block text-sm text-muted-foreground">{a.why}</span></span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="grid md:grid-cols-2 gap-3">
                <Box title="What went well" tone="good" items={c.good} />
                <Box title="What didn't get done" tone="bad" items={c.bad} />
                <Box title={`Needs more time: ${c.most_missed.habit}`} tone="warn" items={[c.most_missed.why]} />
                <Box title="Patterns" tone="violet" items={c.patterns} />
                <Box title={period === 'month' ? 'Next month' : 'Next 7 days'} tone="info" items={c.next_steps} className="md:col-span-2" />
              </div>
              {saved.length > 1 && (
                <label className="text-sm text-muted-foreground">Earlier reports{' '}
                  <select className="ml-1 h-9 rounded-lg border border-border bg-card px-2" value={shown.id} onChange={(e) => setChosen(+e.target.value)}>
                    {saved.map((r) => <option key={r.id} value={r.id}>{when(r.created_at)}</option>)}
                  </select>
                </label>
              )}
            </CardContent>
          )}
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-xl">Focus time by {byMonth ? 'month' : 'day'}</CardTitle></CardHeader>
          <CardContent><Columns rows={bars} /></CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-xl">When you work</CardTitle><CardDescription>Focus time by when each timer started</CardDescription></CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {parts.map((p) => (
                <li key={p.part} className="grid grid-cols-[5.5rem_minmax(0,1fr)_4.5rem] items-center gap-3 text-sm">
                  <span className="font-medium">{p.part}</span>
                  <span className="h-3 rounded-r bg-blue-600 dark:bg-[#5b8def]" style={{ width: `${(p.minutes * 100) / partMost}%` }} />
                  <span className="text-right tabular-nums">{duration(p.minutes)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <div className="grid lg:grid-cols-2 gap-6 items-start">
          <Card>
            <CardHeader><CardTitle className="text-xl">What you worked on</CardTitle></CardHeader>
            <CardContent>
              {!worked.length && <p className="text-muted-foreground">Nothing yet in this period.</p>}
              <ul className="space-y-4">
                {worked.map((t) => (
                  <li key={t.id}>
                    <div className="flex justify-between gap-3 text-sm mb-1"><span className="font-medium min-w-0 break-words">{t.name}</span><span className="shrink-0 tabular-nums">{duration(t.minutes)}</span></div>
                    <div className="h-3 rounded-r bg-blue-600 dark:bg-[#5b8def]" style={{ width: `${(t.minutes * 100) / most}%` }} />
                    <p className="text-xs text-muted-foreground mt-1">{t.timers} {t.timers === 1 ? 'timer' : 'timers'} · done on {t.days_done} {t.days_done === 1 ? 'day' : 'days'}</p>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-xl">What you didn't work on</CardTitle></CardHeader>
            <CardContent>
              {s.untouched.length
                ? <ul className="space-y-2">{s.untouched.map((t) => <li key={t.id} className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5">{t.name}</li>)}</ul>
                : <p className="text-muted-foreground">You worked on every task.</p>}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader><CardTitle className="text-xl">Your notes</CardTitle><CardDescription>What you wrote each day, newest first</CardDescription></CardHeader>
          <CardContent>
            {!notes.length && <p className="text-muted-foreground">No notes in this period. Write them under a task on the Today page.</p>}
            <ul className="divide-y divide-border">
              {notes.map((n) => (
                <li key={n.date} className="py-4 first:pt-0 grid sm:grid-cols-[7rem_minmax(0,1fr)] gap-2">
                  <span className="text-sm text-muted-foreground">{fmt(n.date.slice(0, 10), { weekday: 'short', ...day })}</span>
                  <div className="space-y-3 min-w-0">
                    {n.notes.map((x) => <div key={x.task}><p className="font-semibold">{x.task}</p><p className="whitespace-pre-wrap break-words">{x.note}</p></div>)}
                    {n.review?.improvement && <div><p className="font-semibold">To improve</p><p className="whitespace-pre-wrap break-words">{n.review.improvement}</p></div>}
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
