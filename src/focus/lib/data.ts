import { useSyncExternalStore } from 'react';
import { toast } from '@/hooks/use-toast';
import { localToday } from '../../../shared/stats';

// All Daily Focus data, kept in the same database as the habit tracker.
// Keys: tasks, timer, goals:<week or month>, ticks:<day>, log:<day> (focus sessions), review:<day>
type Docs = Record<string, unknown>;
type State = { docs: Docs | null; error: string };

let state: State = { docs: null, error: '' };
const listeners = new Set<() => void>();
const emit = (next: State) => {
  state = next;
  listeners.forEach((l) => l());
};
const timers = new Map<string, ReturnType<typeof setTimeout>>();
let saving = 0;
let version = 0;
let queue: Promise<void> = Promise.resolve();

export async function loadData() {
  if (timers.size || saving) return; // a change made here is newer than the server's copy
  const v = version;
  try {
    const res = await fetch('/api/focus', { cache: 'no-store' });
    if (res.status === 401) return void (location.href = '/login');
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || 'Something went wrong.');
    if (v === version) emit({ docs: json, error: '' });
  } catch (e) {
    const offline = e instanceof TypeError;
    emit({ ...state, error: offline ? 'No connection. Check your internet and try again.' : (e as Error).message });
  }
}

const send = (key: string, keepalive = false) =>
  fetch('/api/focus', {
    method: 'PUT',
    keepalive,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ key, value: state.docs?.[key] ?? null }),
  });

function save(key: string) {
  timers.delete(key);
  saving++;
  queue = queue.then(async () => {
    let ok = false;
    try {
      const res = await send(key);
      if (res.status === 401) location.href = '/login';
      ok = res.ok;
    } catch { /* offline */ }
    saving--;
    if (!ok) {
      toast({ title: 'Not saved', description: 'Check your internet and try again.', variant: 'destructive' });
      loadData();
    }
  });
}

/** Shows the change at once and saves it shortly after, so typing sends one request. */
export function setDoc<T>(key: string, change: (old: T | undefined) => T | null) {
  if (!state.docs) return;
  version++;
  emit({ ...state, docs: { ...state.docs, [key]: change((state.docs[key] ?? undefined) as T | undefined) } });
  clearTimeout(timers.get(key));
  timers.set(key, setTimeout(() => save(key), 400));
}

const onVisibility = () => {
  if (document.visibilityState === 'visible') return void loadData();
  for (const [key, t] of timers) {
    clearTimeout(t);
    send(key, true).catch(() => {});
  }
  timers.clear();
};
document.addEventListener('visibilitychange', onVisibility);
window.addEventListener('focus', () => loadData());

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useData = () => useSyncExternalStore(subscribe, () => state);
export const useDoc = <T,>(key: string) => useData().docs?.[key] as T | null | undefined;

/** The day work belongs to. It changes at 4 AM, so work after midnight counts for the evening before. */
export function focusDay(daysAgo = 0, at = Date.now()) {
  const d = new Date(at);
  d.setHours(d.getHours() - 4);
  d.setDate(d.getDate() - daysAgo);
  return localToday(d);
}
export const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
