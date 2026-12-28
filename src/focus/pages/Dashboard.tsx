import { useState } from 'react';
import { ClipboardList, Clock, Pause, PictureInPicture2, Play, Square } from 'lucide-react';
import { AppLayout } from '@/components/AppLayout';
import { CountdownTimer } from '@/components/CountdownTimer';
import { DailyReviewModal } from '@/components/DailyReviewModal';
import { MiniTimer } from '@/components/MiniTimer';
import { ModeToggle } from '@/components/mode-toggle';
import { TaskList } from '@/components/TaskList';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { useReviewPrompt } from '@/hooks/useDailyReview';
import { usePiP } from '@/hooks/usePiP';
import { useTasks } from '@/hooks/useTasks';
import { focusDay, useDoc } from '@/lib/data';
import { useTimer } from '@/lib/timer';
import { cn } from '@/lib/utils';
import { duration, type Log } from '../../../shared/focus';

const SLOTS = [5, 10, 15, 20, 25, 30, 45, 60, 90, 120, 180, 240];
const MINUTES_KEY = 'daily-focus-minutes';
const valid = (n: number) => Number.isInteger(n) && n >= 1 && n <= 720;

export default function Dashboard() {
  const { tasks } = useTasks();
  const { timer, status, seconds, start, pause, resume, stop } = useTimer();
  const { isSupported, pipWindow, requestPiP, PiPContent } = usePiP();
  const review = useReviewPrompt();
  const [picked, setPicked] = useState('');
  const [minutes, setMinutes] = useState(() => {
    const n = Number(localStorage.getItem(MINUTES_KEY));
    return valid(n) ? n : 25;
  });
  const [custom, setCustom] = useState(() => (SLOTS.includes(minutes) ? '' : String(minutes)));

  const task = tasks.find((t) => t.id === picked) ?? tasks.find((t) => !t.done) ?? tasks[0];
  const total = Object.values(useDoc<Log>(`log:${focusDay()}`) ?? {}).reduce((n, s) => n + s.minutes, 0);
  const choose = (n: number) => {
    setMinutes(n);
    if (valid(n)) localStorage.setItem(MINUTES_KEY, String(n));
  };

  return (
    <AppLayout>
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/20 via-background to-background pointer-events-none" />
      {review.isOpen && <DailyReviewModal onClose={() => review.setIsOpen(false)} />}
      <PiPContent><MiniTimer /></PiPContent>

      <header className="relative z-10 border-b border-border/50 bg-background/60 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex w-10 h-10 rounded-2xl bg-gradient-to-br from-primary to-primary/80 items-center justify-center shadow-lg shadow-primary/20">
              <Clock className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="font-bold text-lg tracking-tight">Focus on one task</h1>
              <p className="text-sm text-muted-foreground font-medium">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            </div>
          </div>
          <div className="flex items-center gap-1 sm:gap-3">
            <div className="text-right mr-1 sm:mr-3">
              <p className="text-xs text-muted-foreground whitespace-nowrap">Focused today</p>
              <p className="text-lg font-bold leading-tight tabular-nums">{duration(total)}</p>
            </div>
            <ModeToggle />
            <Button variant="ghost" className="gap-2" aria-label="Daily Review" onClick={() => review.setIsOpen(true)}><ClipboardList className="w-4 h-4" /><span className="hidden sm:inline">Daily Review</span></Button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 md:px-6 py-6 md:py-8 relative z-10 grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-6 items-start">
          <section className="glass rounded-3xl p-6 md:p-8 text-center relative min-w-0" aria-label="Timer">
            {timer && status !== 'ended' ? (
              <div className="space-y-6 animate-fade-in">
                {isSupported && !pipWindow && (
                  <Button variant="ghost" size="icon" title="Keep the timer on top of other windows" aria-label="Keep the timer on top of other windows" className="absolute top-4 right-4 text-muted-foreground" onClick={() => requestPiP(320, 200)}>
                    <PictureInPicture2 className="w-5 h-5" />
                  </Button>
                )}
                <p className="text-xl font-semibold break-words px-8">{timer.name}</p>
                <CountdownTimer seconds={seconds} total={timer.minutes * 60} paused={status === 'paused'} />
                <Progress value={100 - (seconds / (timer.minutes * 60)) * 100} className="h-2 max-w-md mx-auto" indicatorClassName="bg-gradient-to-r from-cyan-500 to-blue-500" />
                <p className="text-muted-foreground">
                  {status === 'paused' ? 'Paused' : `Ends at ${new Date(timer.endsAt!).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`}
                </p>
                <div className="flex justify-center gap-3">
                  <Button size="lg" className="gap-2 rounded-full px-8" onClick={status === 'running' ? pause : resume}>
                    {status === 'running' ? <><Pause className="w-5 h-5" />Pause</> : <><Play className="w-5 h-5" />Resume</>}
                  </Button>
                  <Button size="lg" variant="outline" className="gap-2 rounded-full px-8" onClick={stop}><Square className="w-4 h-4" />Stop</Button>
                </div>
              </div>
            ) : (
              <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); if (task && valid(minutes)) start(task, minutes); }}>
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Working on</p>
                  <h2 className="hidden lg:block text-3xl font-bold tracking-tight break-words">{task?.text ?? 'Add a task first'}</h2>
                  {/* On a phone the list is further down, so the task can be picked here too. */}
                  {task ? (
                    <select aria-label="Task" value={task.id} onChange={(e) => setPicked(e.target.value)} className="lg:hidden w-full h-12 px-3 rounded-xl border border-border bg-card text-lg font-semibold text-center">
                      {tasks.map((t) => <option key={t.id} value={t.id}>{t.done ? '✓ ' : ''}{t.text}</option>)}
                    </select>
                  ) : <p className="lg:hidden text-lg font-semibold">Add a task first</p>}
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 md:gap-3" role="group" aria-label="Timer length">
                  {SLOTS.map((n) => (
                    <Button key={n} type="button" variant="outline" aria-pressed={minutes === n && !custom} onClick={() => { setCustom(''); choose(n); }}
                      className={cn('h-12 text-base', minutes === n && !custom && 'bg-primary text-primary-foreground border-primary hover:bg-primary/90 hover:text-primary-foreground')}>
                      {n < 60 ? `${n} min` : n === 60 ? '1 hour' : `${n / 60} hours`}
                    </Button>
                  ))}
                </div>
                <label className="flex items-center justify-center gap-3 text-sm text-muted-foreground">
                  Or type your own
                  <Input type="number" inputMode="numeric" min={1} max={720} placeholder="40" value={custom} className="w-24 text-center text-foreground"
                    onChange={(e) => { setCustom(e.target.value); choose(e.target.value ? Number(e.target.value) : 25); }} />
                  minutes
                </label>
                <Button type="submit" size="lg" disabled={!task || !valid(minutes)} className="gap-2 rounded-full px-10 h-14 text-base shadow-lg shadow-primary/20">
                  <Play className="w-5 h-5" />Start {valid(minutes) ? duration(minutes) : ''}
                </Button>
              </form>
            )}
          </section>
          <section className="glass rounded-3xl p-4 md:p-6 min-w-0 lg:max-h-[calc(100vh-8.5rem)] lg:overflow-y-auto scrollbar-thin">
            <TaskList selected={timer?.taskId ?? task?.id ?? ''} onSelect={setPicked} locked={!!timer} />
          </section>
      </div>
    </AppLayout>
  );
}
