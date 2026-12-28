import { newId, setDoc, useDoc } from '@/lib/data';
import { weekOf, type Goal } from '../../../shared/focus';
import { localToday } from '../../../shared/stats';

export type { Goal };

export function useGoals(type: 'weekly' | 'monthly') {
  const currentPeriod = type === 'weekly' ? weekOf(localToday()) : localToday().slice(0, 7);
  const key = `goals:${currentPeriod}`;
  const goals = useDoc<Goal[]>(key) ?? [];
  const change = (fn: (g: Goal[]) => Goal[]) => setDoc<Goal[]>(key, (g) => fn(g ?? []));
  const edit = (id: string, part: Partial<Goal>) => change((g) => g.map((x) => (x.id === id ? { ...x, ...part } : x)));

  return {
    goals,
    loading: false,
    currentPeriod,
    addGoal: (title: string) => change((g) => [...g, { id: newId(), title: title.trim(), completed: false }]),
    toggleGoal: (id: string, completed: boolean) => edit(id, { completed }),
    updateGoal: (id: string, title: string) => edit(id, { title: title.trim() }),
    deleteGoal: (id: string) => change((g) => g.filter((x) => x.id !== id)),
  };
}
