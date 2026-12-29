import { useEffect, useState } from 'react';

const PREFIX = 'chushen:v1:';

export function readStorage<T>(key: string, fallback: T, validate?: (v: unknown) => v is T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (validate && !validate(parsed)) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* 存储已满或被禁用时静默失败 */
  }
}

export function usePersistentState<T>(key: string, fallback: () => T, validate?: (v: unknown) => v is T, migrate?: (v: T) => T) {
  const [state, setState] = useState<T>(() => {
    const v = readStorage(key, fallback(), validate);
    return migrate ? migrate(v) : v;
  });
  useEffect(() => {
    writeStorage(key, state);
  }, [key, state]);
  return [state, setState] as const;
}
