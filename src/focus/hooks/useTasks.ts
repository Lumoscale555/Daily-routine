import { focusDay, newId, setDoc, useDoc } from '@/lib/data';
import { DEFAULT_TASKS, type FocusTask, type Ticks } from '../../../shared/focus';

export interface Task extends FocusTask { done: boolean; note: string }

/** Tasks stay in the list. Ticks and notes belong to one day, so every day starts fresh. */
export function useTasks() {
  const items = useDoc<FocusTask[]>('tasks') ?? DEFAULT_TASKS;
  const key = `ticks:${focusDay()}`;
  const ticks = useDoc<Ticks>(key) ?? {};
  const change = (fn: (t: FocusTask[]) => FocusTask[]) => setDoc<FocusTask[]>('tasks', (t) => fn(t ?? DEFAULT_TASKS));
  const tick = (id: string, part: Ticks[string]) => setDoc<Ticks>(key, (t) => ({ ...t, [id]: { ...t?.[id], ...part } }));
  return {
    tasks: items.map((t): Task => ({ ...t, done: !!ticks[t.id]?.done, note: ticks[t.id]?.note ?? '' })),
    setDone: (id: string, done: boolean) => tick(id, { done }),
    setNote: (id: string, note: string) => tick(id, { note }),
    addTask: (text: string) => {
      const task = { id: newId(), text: text.trim() };
      change((t) => [...t, task]);
      return task.id;
    },
    editTask: (id: string, text: string) => change((t) => t.map((x) => (x.id === id ? { ...x, text: text.trim() } : x))),
    deleteTask: (id: string) => change((t) => t.filter((x) => x.id !== id)),
  };
}
