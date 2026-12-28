import { useState } from 'react';
import { Check, Edit2, MessageSquare, Plus, Timer, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useTasks } from '@/hooks/useTasks';
import { cn } from '@/lib/utils';

interface Props { selected: string; onSelect: (id: string) => void; locked: boolean }

export function TaskList({ selected, onSelect, locked }: Props) {
  const { tasks, setDone, setNote, addTask, editTask, deleteTask } = useTasks();
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [noteFor, setNoteFor] = useState<string | null>(null);

  const add = () => {
    if (!text.trim()) return;
    const id = addTask(text);
    if (!locked) onSelect(id);
    setText('');
    setAdding(false);
  };
  const saveEdit = (id: string, value: string) => {
    if (value.trim()) editTask(id, value);
    setEditing(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h3 className="font-semibold">Tasks</h3>
          <span className="text-sm text-muted-foreground">{tasks.filter((t) => t.done).length}/{tasks.length} done today</span>
        </div>
        <Button size="sm" className="gap-1" onClick={() => setAdding(true)}><Plus className="w-4 h-4" />Add task</Button>
      </div>

      {adding && (
        <form className="flex gap-2 animate-fade-in" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <Input placeholder="What do you want to work on?" aria-label="New task" value={text} maxLength={200} autoFocus className="flex-1 min-w-0"
            onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setAdding(false)} />
          <Button type="submit" disabled={!text.trim()}>Add</Button>
          <Button type="button" variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
        </form>
      )}

      {!tasks.length && <p className="text-center py-10 border-2 border-dashed border-muted rounded-xl text-muted-foreground">No tasks yet. Add your first one.</p>}
      <ul className="space-y-2">
        {tasks.map((task) => {
          const active = selected === task.id;
          return (
            <li key={task.id} className={cn('rounded-xl border transition-all duration-200',
              active ? 'border-primary bg-primary/5 active-block-glow' : task.done ? 'border-border bg-muted/30' : 'border-border bg-card hover:border-primary/40')}>
              <div className="flex items-center gap-3 pl-4 pr-2 py-1.5 min-h-14">
                <button role="checkbox" aria-checked={task.done} aria-label={`${task.text} done`} onClick={() => setDone(task.id, !task.done)}
                  className={cn('w-6 h-6 rounded-md border-2 flex items-center justify-center shrink-0', task.done ? 'bg-timer-active border-timer-active' : 'border-muted-foreground/40 hover:border-primary')}>
                  {task.done && <Check className="w-4 h-4 text-white" />}
                </button>
                {editing === task.id ? (
                  <Input defaultValue={task.text} autoFocus maxLength={200} aria-label="Task name" className="h-9 flex-1 min-w-0"
                    onBlur={(e) => saveEdit(task.id, e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.currentTarget.value = ''; e.currentTarget.blur(); } }} />
                ) : (
                  <button disabled={locked} aria-pressed={active} onClick={() => onSelect(task.id)}
                    className={cn('flex-1 min-w-0 min-h-10 text-left break-words font-medium', task.done && 'line-through text-muted-foreground')}>
                    {task.text}
                  </button>
                )}
                {active && <Timer className="w-4 h-4 text-primary shrink-0" aria-hidden />}
                <div className="flex items-center shrink-0 text-muted-foreground">
                  {!active && <Button variant="ghost" size="icon" className={cn('h-8 w-8', task.note && 'text-primary')} aria-label={`Note for ${task.text}`} onClick={() => setNoteFor(noteFor === task.id ? null : task.id)}><MessageSquare className="w-4 h-4" /></Button>}
                  <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Rename ${task.text}`} onClick={() => setEditing(task.id)}><Edit2 className="w-4 h-4" /></Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 hover:text-destructive" aria-label={`Delete ${task.text}`} disabled={locked && active}
                    onClick={() => window.confirm(`Delete "${task.text}"?`) && deleteTask(task.id)}><Trash2 className="w-4 h-4" /></Button>
                </div>
              </div>
              {(active || noteFor === task.id) && (
                <div className="px-4 pb-4"><Textarea aria-label={`Notes for ${task.text}`} placeholder="Notes for today: what did you do, find or learn?" value={task.note} maxLength={5000} rows={4} autoFocus={!active} className="bg-background resize-y" onChange={(e) => setNote(task.id, e.target.value)} /></div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
