import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useToast } from './components/Toast';
import { playChime } from './lib/utils';

export interface TimerState {
  key: string;
  label: string;
  total: number;
  /** 暂停时保存的剩余秒数 */
  remaining: number;
  /** 运行中时的结束时间戳 */
  endAt: number | null;
  done: boolean;
}

interface TimerApi {
  timers: Record<string, TimerState>;
  now: number;
  remainingOf: (t: TimerState) => number;
  toggle: (key: string, total: number, label: string) => void;
  reset: (key: string) => void;
  dismiss: (key: string) => void;
}

const TimerContext = createContext<TimerApi | null>(null);

export function TimerProvider({ children }: { children: ReactNode }) {
  const [timers, setTimers] = useState<Record<string, TimerState>>({});
  const [now, setNow] = useState(() => Date.now());
  const toast = useToast();
  const timersRef = useRef(timers);
  timersRef.current = timers;

  const anyRunning = Object.values(timers).some((t) => t.endAt !== null);

  useEffect(() => {
    if (!anyRunning) return;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      const finished = Object.values(timersRef.current).filter((x) => x.endAt !== null && x.endAt <= t);
      if (finished.length) {
        setTimers((prev) => {
          const next = { ...prev };
          for (const f of finished) next[f.key] = { ...f, endAt: null, remaining: 0, done: true };
          return next;
        });
        playChime();
        finished.forEach((f) => toast(`⏰ 时间到！${f.label}`, 'alarm'));
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [anyRunning, toast]);

  const remainingOf = useCallback(
    (t: TimerState) => (t.endAt !== null ? Math.max(0, (t.endAt - now) / 1000) : t.remaining),
    [now],
  );

  const toggle = useCallback((key: string, total: number, label: string) => {
    const t = Date.now();
    setNow(t);
    setTimers((prev) => {
      const cur = prev[key];
      if (!cur || cur.done) {
        return { ...prev, [key]: { key, label, total, remaining: total, endAt: t + total * 1000, done: false } };
      }
      if (cur.endAt !== null) {
        return { ...prev, [key]: { ...cur, remaining: Math.max(0, (cur.endAt - t) / 1000), endAt: null } };
      }
      return { ...prev, [key]: { ...cur, endAt: t + cur.remaining * 1000 } };
    });
  }, []);

  const reset = useCallback((key: string) => {
    setTimers((prev) => {
      const { [key]: _removed, ...rest } = prev;
      return rest;
    });
  }, []);

  const value = useMemo(
    () => ({ timers, now, remainingOf, toggle, reset, dismiss: reset }),
    [timers, now, remainingOf, toggle, reset],
  );

  return <TimerContext.Provider value={value}>{children}</TimerContext.Provider>;
}

export function useTimers(): TimerApi {
  const ctx = useContext(TimerContext);
  if (!ctx) throw new Error('useTimers must be used within TimerProvider');
  return ctx;
}
