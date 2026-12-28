import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { focusDay, newId, setDoc, useDoc } from '@/lib/data';
import { startAlarm, stopAlarm, unlockSound } from '@/lib/sound';
import type { Log } from '../../../shared/focus';

/** The running timer. It is saved, so it keeps going after a refresh or on another device. */
interface Timer {
  id: string;
  taskId: string;
  name: string;
  minutes: number;
  endsAt: number | null; // null while paused
  left: number; // milliseconds left when paused
  at?: string; // local start time, HH:MM
}

const KEY = 'timer';
const saveSession = (t: Timer, minutes: number, end: number) =>
  setDoc<Log>(`log:${focusDay(0, end)}`, (l) => ({ ...l, [t.id]: { taskId: t.taskId, name: t.name, minutes, at: t.at } }));

async function notify(title: string, body: string) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const options = { body, icon: '/icon-192.png', tag: 'daily-focus', requireInteraction: true, data: { url: '/focus' } };
  try {
    const sw = await navigator.serviceWorker?.getRegistration();
    if (sw) await sw.showNotification(title, options);
    else new Notification(title, options);
  } catch { /* not supported here; the alarm still rings */ }
}

function useTimerState() {
  const timer = useDoc<Timer>(KEY) ?? null;
  const [now, setNow] = useState(Date.now);
  const running = !!timer?.endsAt;

  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    // A worker keeps ticking every second even when this tab is in the background.
    const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 1000)'], { type: 'text/javascript' }));
    const worker = new Worker(url);
    worker.onmessage = () => setNow(Date.now());
    return () => {
      worker.terminate();
      URL.revokeObjectURL(url);
    };
  }, [running]);

  const left = !timer ? 0 : timer.endsAt ? Math.max(0, timer.endsAt - now) : timer.left;
  const ended = running && left === 0;
  const status = !timer ? 'idle' : ended ? 'ended' : running ? 'running' : 'paused';

  const rung = useRef('');
  useEffect(() => {
    if (!ended || !timer) return stopAlarm();
    if (rung.current === timer.id) return;
    rung.current = timer.id;
    saveSession(timer, timer.minutes, timer.endsAt!);
    startAlarm();
    notify("Time's up!", timer.name);
  }, [ended, timer]);

  const seconds = Math.ceil(left / 1000);
  useEffect(() => {
    document.title = status === 'running' || status === 'paused' ? `${clock(seconds)} · ${timer!.name}` : status === 'ended' ? "Time's up!" : 'Daily Focus';
  }, [status, seconds, timer]);

  const start = (task: { id: string; text: string }, minutes: number) => {
    unlockSound();
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    setNow(Date.now());
    setDoc<Timer>(KEY, () => ({ id: newId(), taskId: task.id, name: task.text, minutes, endsAt: Date.now() + minutes * 60000, left: 0, at: new Date().toTimeString().slice(0, 5) }));
  };
  const clear = () => {
    stopAlarm();
    setDoc<Timer>(KEY, () => null);
  };
  return {
    timer, status, seconds, start, clear,
    pause: () => timer && setDoc<Timer>(KEY, () => ({ ...timer, endsAt: null, left: Math.max(1000, timer.endsAt! - Date.now()) })),
    resume: () => {
      if (!timer) return;
      unlockSound();
      setNow(Date.now());
      setDoc<Timer>(KEY, () => ({ ...timer, endsAt: Date.now() + timer.left }));
    },
    /** Ends early and keeps the minutes already worked. */
    stop: () => {
      if (!timer) return;
      const done = Math.floor(timer.minutes - left / 60000);
      if (done > 0) saveSession(timer, done, Date.now());
      clear();
    },
  };
}
export const clock = (s: number) => {
  const p = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  return `${h ? p(h) + ':' : ''}${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
};

const Ctx = createContext<ReturnType<typeof useTimerState> | null>(null);
export const useTimer = () => useContext(Ctx)!;
export const TimerProvider = ({ children }: { children: ReactNode }) => <Ctx.Provider value={useTimerState()}>{children}</Ctx.Provider>;
