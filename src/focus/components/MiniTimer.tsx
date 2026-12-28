import { Pause, Play } from 'lucide-react';
import { cn } from '@/lib/utils';
import { clock, useTimer } from '@/lib/timer';
import { timerColor } from './CountdownTimer';
import { Button } from './ui/button';

/** The small always-on-top window. */
export function MiniTimer() {
  const { timer, status, seconds, pause, resume } = useTimer();
  return (
    <div className="flex flex-col items-center justify-center gap-2 h-screen bg-background text-foreground p-4 border-t-4 border-primary/50 text-center">
      {!timer ? <p className="text-muted-foreground">No timer running</p> : (
        <>
          <div className={cn('text-5xl font-mono font-bold tracking-tighter tabular-nums', timerColor(seconds, timer.minutes * 60))}>{clock(seconds)}</div>
          <h2 className="font-semibold text-lg line-clamp-1">{status === 'ended' ? "Time's up!" : timer.name}</h2>
          {status !== 'ended' && (
            <Button size="sm" variant="ghost" className="gap-2" onClick={status === 'running' ? pause : resume}>
              {status === 'running' ? <><Pause className="w-4 h-4" />Pause</> : <><Play className="w-4 h-4" />Resume</>}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
