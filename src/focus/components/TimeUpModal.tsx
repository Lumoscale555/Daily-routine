import { Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTasks } from '@/hooks/useTasks';
import { useTimer } from '@/lib/timer';
import { duration } from '../../../shared/focus';

export function TimeUpModal() {
  const { timer, status, start, clear } = useTimer();
  const { setDone } = useTasks();
  if (status !== 'ended' || !timer) return null;
  return (
    <div role="alertdialog" aria-label="Time's up" className="fixed inset-0 z-50 flex items-center justify-center alert-overlay">
      <div className="bg-card rounded-2xl shadow-2xl max-w-lg w-full mx-4 alert-enter overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-primary to-purple-400 dark:from-blue-600 flex items-center gap-3 text-white">
          <Bell className="w-6 h-6 animate-bounce" />
          <span className="font-semibold text-lg">Time's up!</span>
        </div>
        <div className="px-6 py-8 text-center">
          <h2 className="text-2xl font-bold mb-2">{timer.name}</h2>
          <p className="text-lg text-muted-foreground">You focused for {duration(timer.minutes)}. Is it finished?</p>
        </div>
        <div className="px-6 py-4 bg-muted/30 border-t border-border grid sm:grid-cols-3 gap-3">
          <Button autoFocus onClick={() => { setDone(timer.taskId, true); clear(); }}>Yes, done</Button>
          <Button variant="outline" onClick={() => start({ id: timer.taskId, text: timer.name }, 10)}>10 more minutes</Button>
          <Button variant="ghost" onClick={clear}>Not yet</Button>
        </div>
      </div>
    </div>
  );
}
