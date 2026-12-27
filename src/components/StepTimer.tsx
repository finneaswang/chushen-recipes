import { BellRing, Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { useTimers } from '../timers';
import { cn, formatClock, formatDuration } from '../lib/utils';

export function StepTimer({
  timerKey,
  duration,
  label,
  size = 'md',
}: {
  timerKey: string;
  duration: number;
  label: string;
  size?: 'md' | 'lg';
}) {
  const { timers, remainingOf, toggle, reset } = useTimers();
  const t = timers[timerKey];
  const running = !!t && t.endAt !== null;
  const done = !!t && t.done;
  const remaining = t ? remainingOf(t) : duration;
  const progress = t ? 1 - remaining / t.total : 0;

  if (size === 'lg') {
    const R = 54;
    const C = 2 * Math.PI * R;
    return (
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-6">
        <button
          onClick={() => toggle(timerKey, duration, label)}
          className="relative h-44 w-44 shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-terracotta/30 sm:h-40 sm:w-40"
          aria-label={running ? '暂停计时' : '开始计时'}
        >
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
            <circle cx="60" cy="60" r={R} fill="white" stroke="#ECE5DA" strokeWidth="8" />
            <circle
              cx="60"
              cy="60"
              r={R}
              fill="none"
              stroke={done ? '#7C9A7E' : '#D9532F'}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - (done ? 1 : progress))}
              className="transition-[stroke-dashoffset] duration-300"
            />
          </svg>
          <span className="absolute inset-0 flex flex-col items-center justify-center">
            {done ? (
              <>
                <BellRing className="h-7 w-7 animate-wobble text-sage-dark" />
                <span className="mt-1 text-lg font-bold text-sage-dark">时间到</span>
              </>
            ) : (
              <>
                <span className="font-mono text-3xl font-bold tabular-nums text-charcoal sm:text-4xl">{formatClock(remaining)}</span>
                <span className="mt-1 text-xs font-medium text-charcoal-muted">{running ? '点击暂停' : t ? '已暂停 · 点击继续' : '点击开始'}</span>
              </>
            )}
          </span>
        </button>
        <div className="flex gap-2">
          <button className="btn-primary h-16 px-7 text-lg" onClick={() => toggle(timerKey, duration, label)}>
            {running ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
            {running ? '暂停' : done ? '再计一次' : t ? '继续' : '开始计时'}
          </button>
          {t && (
            <button className="btn-secondary h-16 px-6 text-lg" onClick={() => reset(timerKey)}>
              <RotateCcw className="h-5 w-5" />
              重置
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'inline-flex h-12 items-center overflow-hidden rounded-full border-2 text-base font-semibold transition-colors',
        done ? 'border-sage bg-sage-light text-sage-dark' : running ? 'border-terracotta bg-terracotta text-white' : t ? 'border-terracotta/40 bg-terracotta-light text-terracotta-dark' : 'border-line bg-white text-charcoal-soft hover:border-terracotta/40 hover:text-terracotta',
      )}
    >
      <button
        onClick={() => toggle(timerKey, duration, label)}
        className="relative inline-flex h-full items-center gap-2 pl-4 pr-4"
        title={running ? '暂停' : '开始计时'}
      >
        {running && (
          <span className="absolute inset-y-0 left-0 bg-white/20" style={{ width: `${progress * 100}%` }} aria-hidden />
        )}
        {done ? <BellRing className="h-5 w-5 animate-wobble" /> : running ? <Pause className="h-5 w-5" /> : t ? <Play className="h-5 w-5" /> : <Timer className="h-5 w-5" />}
        <span className="relative tabular-nums">{done ? '时间到！' : t ? formatClock(remaining) : `计时 ${formatDuration(duration)}`}</span>
      </button>
      {t && (
        <button
          onClick={() => reset(timerKey)}
          className={cn('flex h-full w-12 items-center justify-center border-l-2', running ? 'border-white/30' : 'border-terracotta/20')}
          title="重置"
          aria-label="重置计时"
        >
          <RotateCcw className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}

export function TimerDock({ onOpen }: { onOpen: (recipeId: string) => void }) {
  const { timers, remainingOf, toggle, reset } = useTimers();
  const list = Object.values(timers);
  if (list.length === 0) return null;
  return (
    <div className="fixed bottom-4 left-4 z-40 flex max-w-[calc(100vw-2rem)] flex-col gap-2">
      {list.map((t) => {
        const running = t.endAt !== null;
        const recipeId = t.key.split('::')[0];
        return (
          <div
            key={t.key}
            className={cn(
              'flex animate-slide-up items-center gap-2 rounded-full py-1.5 pl-4 pr-1.5 text-base shadow-lift',
              t.done ? 'bg-sage text-white' : 'bg-charcoal text-white',
            )}
          >
            <button className="flex min-h-11 min-w-0 items-center gap-2" onClick={() => onOpen(recipeId)} title="查看菜谱">
              {t.done ? <BellRing className="h-4 w-4 animate-wobble" /> : <Timer className="h-4 w-4" />}
              <span className="max-w-[9rem] truncate sm:max-w-[14rem]">{t.label}</span>
              <span className="font-mono font-bold tabular-nums">{t.done ? '时间到' : formatClock(remainingOf(t))}</span>
            </button>
            {!t.done && (
              <button className="btn-icon h-11 w-11 text-white hover:bg-white/15 hover:text-white" onClick={() => toggle(t.key, t.total, t.label)} aria-label={running ? '暂停' : '继续'}>
                {running ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
              </button>
            )}
            <button className="btn-icon h-11 w-11 text-white hover:bg-white/15 hover:text-white" onClick={() => reset(t.key)} aria-label="关闭计时">
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
