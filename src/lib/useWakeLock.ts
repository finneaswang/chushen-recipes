import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * 屏幕常亮（Screen Wake Lock API）。
 * - unsupported：浏览器不支持（旧版 iOS、部分 App 内置浏览器）
 * - active：已开启
 * - released：被系统收回（切到后台、低电量等），回到前台会自动重新申请
 * - error：申请失败（如省电模式），可手动重试
 */
export type WakeLockStatus = 'pending' | 'active' | 'released' | 'error' | 'unsupported';

export function useWakeLock(enabled: boolean) {
  const supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const [status, setStatus] = useState<WakeLockStatus>(supported ? 'pending' : 'unsupported');
  const sentinel = useRef<WakeLockSentinel | null>(null);
  const wanted = useRef(enabled);
  wanted.current = enabled;

  const request = useCallback(async () => {
    if (!('wakeLock' in navigator)) {
      setStatus('unsupported');
      return;
    }
    if (sentinel.current) return;
    try {
      const s = await navigator.wakeLock.request('screen');
      if (!wanted.current) {
        void s.release();
        return;
      }
      sentinel.current = s;
      setStatus('active');
      s.addEventListener('release', () => {
        if (sentinel.current === s) {
          sentinel.current = null;
          setStatus('released');
        }
      });
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    if (!enabled || !supported) return;
    void request();
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !sentinel.current) void request();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      const s = sentinel.current;
      sentinel.current = null;
      s?.release().catch(() => {});
    };
  }, [enabled, supported, request]);

  return { status, retry: request };
}
