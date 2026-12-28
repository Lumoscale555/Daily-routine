import { cn } from '@/lib/utils';
import { clock } from '@/lib/timer';

/** Green, then amber for the last fifth, then red for the last minute. */
export const timerColor = (seconds: number, total: number) =>
  seconds <= Math.min(60, total / 10) ? 'text-timer-urgent' : seconds <= total / 5 ? 'text-timer-warning' : 'text-timer-active';

export function CountdownTimer({ seconds, total, paused }: { seconds: number; total: number; paused?: boolean }) {
  const long = seconds >= 3600;
  return (
    <div role="timer" className={cn(
      'timer-display font-light tracking-tighter tabular-nums transition-colors duration-500',
      long ? 'text-6xl sm:text-7xl xl:text-8xl' : 'text-8xl xl:text-9xl',
      paused ? 'text-muted-foreground' : timerColor(seconds, total),
    )}>
      {clock(seconds)}
    </div>
  );
}
